import { Room, ServerError, type Client } from '@colyseus/core';
import { randomInt } from 'node:crypto';
import { CustomerSim } from '../src/core/customers';
import { MAX_PLAYERS } from '../src/core/data/difficulty';
import { executePatched, HOST, type CommandArgs, type CommandName, type Patch, type GameEvent } from '../src/core/game';
import { chatMessage, commandMessage, commandSchemas, joinSchema, mayRun, moveMessage, packAgent, type PlayerInfo, type ServerMessages } from '../src/core/protocol';
import { rng } from '../src/core/rng';
import { parseSave } from '../src/core/save';
import { lookSchema, type GameState } from '../src/core/schema';

const SECONDS_PER_MINUTE = 0.75, STEP = 100, WAIT_FOR_RETURN = 90;
const taken = new Set<string>();
/** Six digits, never starting with 0, never one that's in use. */
function newCode(): string {
  for (;;) { const code = String(randomInt(100000, 1000000)); if (!taken.has(code)) { taken.add(code); return code; } }
}

/**
 * One bakery with up to three people in it. It runs exactly the same rules as playing alone, and
 * it is the only thing that decides what happened: players send requests, never results.
 */
export class BakeryRoom extends Room {
  override maxClients = MAX_PLAYERS;
  override maxMessagesPerSecond = 80;
  private game: GameState | null = null;
  private sim: CustomerSim | null = null;
  private players = new Map<string, PlayerInfo>();
  private where: ServerMessages['pos'] = {};
  private moved = false;
  private hostSession = '';
  private sinceTick = 0;
  private beat = 0;

  override onCreate() {
    this.roomId = newCode();
    void this.setPrivate(true);
    this.onMessage('open', (client, raw: unknown) => this.open(client, raw));
    this.onMessage('cmd', (client, raw: unknown) => this.command(client, raw));
    this.onMessage('move', (client, raw: unknown) => {
      const m = moveMessage.safeParse(raw);
      if (m.success) { this.where[this.idOf(client)] = m.data; this.moved = true; }
    });
    this.onMessage('look', (client, raw: unknown) => {
      const look = lookSchema.safeParse(raw), p = this.players.get(this.idOf(client));
      if (look.success && p) { p.look = look.data; this.tell('players', [...this.players.values()]); }
    });
    this.onMessage('chat', (client, raw: unknown) => {
      const text = chatMessage.safeParse(raw), from = this.idOf(client);
      if (text.success) this.tell('chat', { from, name: this.players.get(from)?.name ?? '', text: text.data });
    });
    this.setSimulationInterval((ms) => this.step(Math.min(ms, 250) / 1000), STEP);
  }

  private idOf(c: Client) { return c.sessionId === this.hostSession ? HOST : c.sessionId; }
  private tell<K extends keyof ServerMessages>(type: K, message: ServerMessages[K], except?: Client) { this.broadcast(type, message, except ? { except } : undefined); }
  private tellOne<K extends keyof ServerMessages>(c: Client, type: K, message: ServerMessages[K]) { c.send(type, message); }

  override onJoin(client: Client, options: unknown) {
    const who = joinSchema.safeParse(options);
    if (!who.success) throw new ServerError(4000, 'version');
    if (!this.hostSession) this.hostSession = client.sessionId;
    else if (!this.game) throw new ServerError(4001, 'not_ready');
    const id = this.idOf(client);
    this.players.set(id, { id, name: who.data.name, look: who.data.look, host: id === HOST, here: true });
    if (this.game) this.welcome(client);
  }
  private welcome(client: Client) {
    const id = this.idOf(client);
    this.count();
    this.tellOne(client, 'sync', { state: this.game!, me: id, ack: 0 });
    this.tell('players', [...this.players.values()]);
    if (id !== HOST) this.tell('patch', { p: [], ev: [{ type: 'joined', name: this.players.get(id)!.name }] }, client);
  }
  /** The host brings their own bakery. It is checked like any save file before it's used. */
  private open(client: Client, raw: unknown) {
    if (this.idOf(client) !== HOST || this.game) return;
    const save = parseSave(raw);
    if (!save.ok) { this.tell('closed', save.error); this.disconnect(); return; }
    this.game = save.state;
    this.sim = new CustomerSim(this.game, rng(randomInt(2 ** 31)));
    this.welcome(client);
  }

  override async onLeave(client: Client, code?: number) {
    const id = this.idOf(client), p = this.players.get(id);
    if (!p) return;
    const meant = code === 1000 || code === 4000;
    if (!meant) {
      p.here = false;
      this.tell('players', [...this.players.values()]);
      this.count();
      try {
        const back = await this.allowReconnection(client, WAIT_FOR_RETURN);
        p.here = true;
        this.count();
        if (this.game) this.tellOne(back, 'sync', { state: this.game, me: id, ack: 0 });
        this.tell('players', [...this.players.values()]);
        return;
      } catch { /* They didn't come back in time. */ }
    }
    this.players.delete(id);
    delete this.where[id];
    if (id === HOST) { this.tell('closed', 'host_left'); this.disconnect(); return; }
    this.run('dropHands', { actor: id });
    this.count();
    this.tell('players', [...this.players.values()]);
    this.tell('patch', { p: [], ev: [{ type: 'left', name: p.name }] });
  }
  override onDispose() { taken.delete(this.roomId); }
  private count() { if (this.game) this.run('setCrew', { crew: Math.max(1, [...this.players.values()].filter((p) => p.here).length) }); }

  private run<N extends CommandName>(name: N, args: CommandArgs<N>, actor = HOST, from?: { by: string; ack: number }) {
    if (!this.game) return { ok: false as const, code: 'not_ready' };
    const r = executePatched(this.game, name, args, actor);
    if (!r.ok) return r;
    this.game = r.state;
    if (r.patches.length || r.events.length || from) this.queue(r.patches, r.events, from);
    return r;
  }
  private queue(p: Patch[], ev: GameEvent[], from?: { by: string; ack: number }) { this.tell('patch', { p, ev, ...(from ?? {}) }); }

  private command(client: Client, raw: unknown) {
    const m = commandMessage.safeParse(raw), id = this.idOf(client);
    if (!m.success || !this.game) return;
    const { seq, n, a } = m.data;
    const refuse = (code: string, detail?: string) => this.tellOne(client, 'no', { ack: seq, code, ...(detail ? { detail } : {}) });
    if (!mayRun(n, id === HOST)) { refuse('host_only'); return; }
    const args = commandSchemas[n]!.safeParse(a);
    if (!args.success) { refuse('unknown'); return; }
    try {
      const r = this.run(n, args.data as never, id, { by: id, ack: seq });
      if (!r.ok) refuse(r.code, 'detail' in r ? r.detail : undefined);
      else if (n === 'closeDay') this.sim?.reset();
    } catch (e) { console.error(`Command ${n} failed`, e); refuse('unknown'); }
  }

  private step(dt: number) {
    if (!this.game || !this.sim || ![...this.players.values()].some((p) => p.here)) return;
    const before = this.game.phase;
    this.sim.step(dt, { get: () => this.game!, run: (n, a) => { const r = this.run(n, a); return r.ok ? r : { ok: false, code: r.code }; } });
    if (before !== 'closed' && (this.game as GameState).phase === 'closed') this.sim.reset();
    this.sinceTick += dt;
    if (this.sinceTick >= 0.25) { this.run('tick', { minutes: this.sinceTick / SECONDS_PER_MINUTE }); this.sinceTick = 0; }
    this.beat++;
    if (this.sim.agents.length || this.beat % 10 === 0) this.tell('agents', this.sim.agents.map(packAgent));
    if (this.moved) { this.tell('pos', this.where); this.moved = false; }
  }
}
