import type { Room } from '@colyseus/sdk';
import { applyPatches } from 'immer';
import type { Agent } from '../core/customers';
import { execute, HOST, type CommandArgs, type CommandName, type GameEvent } from '../core/game';
import { PROTOCOL, SEND_HZ, unpackAgent, type AgentRow, type ServerMessages } from '../core/protocol';
import type { GameState, Look } from '../core/schema';
import { rt, type Anim } from '../game/runtime';
import { useNet } from '../store/net';

/**
 * Playing together. The server decides everything; to keep it feeling instant, your own actions are
 * shown straight away and then replayed on top of what the server says until it has counted them.
 */
interface Pending { seq: number; n: CommandName; a: unknown }
interface Hooks { state: (s: GameState) => void; event: (e: GameEvent) => void; refused: (code: string, detail?: string) => void; closed: (reason: string) => void; entered: (s: GameState) => void }

let room: Room | null = null, truth: GameState | null = null, pending: Pending[] = [], seq = 0, hooks: Hooks | null = null;
let since = 0, lastSent = '';
type Seen = Agent & { tx: number; tz: number; th: number };
const seen = new Map<string, Seen>();

/** While developing, the server is beside the game on port 2567. Once deployed it's the same address. */
export function serverUrl(): string {
  const set = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (set) return set;
  return import.meta.env.DEV || import.meta.env.MODE === 'e2e' ? `${location.protocol}//${location.hostname}:2567` : location.origin;
}
async function client() { const { Client } = await import('@colyseus/sdk'); return new Client(serverUrl()); }

function rebuild() {
  if (!truth) return;
  let s = truth;
  const { me } = useNet.getState();
  pending = pending.filter((c) => { const r = execute(s, c.n, c.a as never, me); if (r.ok) s = r.state; return true; });
  hooks?.state(s);
}

function wire(r: Room, h: Hooks) {
  room = r; hooks = h; pending = []; seq = 0; truth = null; seen.clear(); rt.others.clear();
  let first = true;
  const on = <K extends keyof ServerMessages>(type: K, f: (m: ServerMessages[K]) => void) => r.onMessage(type as string, f as (m: unknown) => void);
  on('sync', (m) => {
    truth = m.state; pending = [];
    useNet.setState({ me: m.me, status: 'online', code: r.roomId });
    if (first) { first = false; h.entered(m.state); } else h.state(m.state);
  });
  on('patch', (m) => {
    if (!truth) return;
    if (m.p.length) truth = applyPatches(truth, m.p);
    const mine = m.by === useNet.getState().me;
    if (mine) pending = pending.filter((c) => c.seq > (m.ack ?? 0));
    if (m.p.length || mine) rebuild();
    // What you did yourself has already been shown.
    if (!mine) m.ev.filter((e) => !personal(e)).forEach(h.event);
  });
  // Two people reaching for the same spot: the slower one is simply moved along to the next.
  on('no', (m) => { const lost = pending.find((c) => c.seq === m.ack); pending = pending.filter((c) => c.seq !== m.ack); rebuild(); if (!lost || !['claimSpot', 'releaseSpot'].includes(lost.n)) h.refused(m.code, m.detail); });
  on('players', (list) => {
    const { me } = useNet.getState();
    for (const p of list) if (p.id !== me && !rt.others.has(p.id)) rt.others.set(p.id, { id: p.id, name: p.name, look: p.look, x: 0.6, y: 0, z: -1, heading: 0, anim: 'idle', speed: 0, tx: 0.6, ty: 0, tz: -1, th: 0 });
    for (const id of [...rt.others.keys()]) if (!list.some((p) => p.id === id)) rt.others.delete(id);
    for (const p of list) { const o = rt.others.get(p.id); if (o) o.look = p.look; }
    useNet.setState({ friends: list.map(({ id, name, host, here }) => ({ id, name, host, here })) });
  });
  on('pos', (all) => { for (const [id, [x, y, z, h2, anim, speed]] of Object.entries(all)) { const o = rt.others.get(id); if (o) { if (Math.hypot(o.x - x, o.z - z) > 6) { o.x = x; o.z = z; } o.tx = x; o.ty = y; o.tz = z; o.th = h2; o.anim = anim as Anim; o.speed = speed; } } });
  on('agents', agents);
  on('chat', (m) => useNet.setState((n) => ({ chat: [...n.chat.slice(-30), { id: (n.chat.at(-1)?.id ?? 0) + 1, name: m.name, text: m.text }] })));
  on('closed', (reason) => finish(reason));
  r.onDrop(() => useNet.setState({ status: 'lost' }));
  r.onReconnect(() => useNet.setState({ status: 'online' }));
  r.onLeave((code) => { if (room === r) finish(code === 1000 ? 'left' : 'connection'); });
}
/** Windows other people opened shouldn't open here. */
const personal = (e: GameEvent) => e.type === 'finished';

function agents(rows: AgentRow[]) {
  const ids = new Set(rows.map((r) => r[0]));
  for (const id of [...seen.keys()]) if (!ids.has(id)) seen.delete(id);
  for (const row of rows) {
    const a = unpackAgent(row), old = seen.get(a.id);
    if (!old) seen.set(a.id, { ...a, tx: a.pos.x, tz: a.pos.z, th: a.heading });
    else Object.assign(old, { state: a.state, moving: a.moving, mood: a.mood, t: a.t, orderId: a.orderId, food: a.food, bubble: a.bubble, tx: a.pos.x, tz: a.pos.z, th: a.heading });
  }
  rt.sim.agents = [...seen.values()];
}

function finish(reason: string) {
  const h = hooks;
  room = null; hooks = null; truth = null; pending = [];
  seen.clear(); rt.others.clear(); rt.sim.reset();
  useNet.setState({ status: 'solo', code: null, me: HOST, friends: [], chat: [] });
  h?.closed(reason);
}

export async function hostRoom(save: GameState, name: string, look: Look, h: Hooks) {
  const r = await (await client()).create('bakery', { protocol: PROTOCOL, name: name || 'Host', look });
  wire(r, h);
  r.send('open', save);
}
export async function joinRoom(code: string, name: string, look: Look, h: Hooks) {
  const r = await (await client()).joinById(code, { protocol: PROTOCOL, name, look });
  wire(r, h);
}
export async function leaveRoom() { const r = room; if (!r) return; finish('left'); await r.leave(true).catch(() => undefined); }
/** You changed clothes: let the others see. */
export const sendLook = (look: Look) => room?.send('look', look);
export const say = (text: string) => room?.send('chat', text);

/** Sends one of your actions. It has already been shown on screen by the time this is called. */
export function sendCommand<N extends CommandName>(n: N, a: CommandArgs<N>) { const c = { seq: ++seq, n, a }; pending.push(c); room?.send('cmd', c); }

/** Every frame while online: tell others where we are, and glide everyone towards where they were last seen. */
export function netFrame(dt: number) {
  const k = 1 - Math.exp(-9 * dt);
  for (const a of seen.values()) { a.pos.x += (a.tx - a.pos.x) * k; a.pos.z += (a.tz - a.pos.z) * k; a.heading += (((a.th - a.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k; if (!a.moving) a.t += dt; }
  since += dt;
  if (since < 1 / SEND_HZ || !room) return;
  since = 0;
  const p = rt.player, r2 = (v: number) => Math.round(v * 100) / 100;
  const msg = [r2(p.x), r2(p.y), r2(p.z), r2(p.heading), p.anim, r2(p.speed)], key = msg.join();
  if (key !== lastSent) { lastSent = key; room.send('move', msg); }
}
/** Why joining failed, as a message key. */
export function joinError(e: unknown): 'net_no_room' | 'net_full' | 'net_version' | 'net_no_server' {
  const err = e as { code?: number; message?: string };
  const m = String(err?.message ?? '');
  if (/not found/i.test(m)) return 'net_no_room';
  if (/locked|full|max/i.test(m)) return 'net_full';
  if (/version/i.test(m)) return 'net_version';
  return err?.code && err.code >= 500 && err.code < 600 && /room/i.test(m) ? 'net_no_room' : 'net_no_server';
}
