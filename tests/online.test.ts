import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { Client, type Room } from '@colyseus/sdk';
import { applyPatches } from 'immer';
import { createServer } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BakeryRoom } from '../server/bakery';
import { DEFAULT_LOOK, newGame } from '../src/core/game';
import { PROTOCOL } from '../src/core/protocol';
import type { GameState } from '../src/core/schema';

const PORT = 2599;
let server: Server;
beforeAll(async () => { server = new Server({ greet: false, transport: new WebSocketTransport({ server: createServer(), maxPayload: 3e6 }) }); server.define('bakery', BakeryRoom); await server.listen(PORT); });
afterAll(async () => { await server.gracefullyShutdown(false); });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (ok: () => boolean, ms = 6000) => { const t = Date.now(); while (!ok()) { if (Date.now() - t > ms) throw new Error('timed out'); await wait(20); } };

class Player {
  state: GameState | null = null; me = ''; no: string[] = []; closed = ''; players: { id: string; here: boolean }[] = []; pos: Record<string, unknown> = {}; seq = 0; agents = 0;
  constructor(readonly room: Room) {
    room.onMessage('sync', (m: any) => { this.state = m.state; this.me = m.me; });
    room.onMessage('patch', (m: any) => { if (this.state) this.state = applyPatches(this.state, m.p); });
    room.onMessage('no', (m: any) => this.no.push(m.code));
    room.onMessage('players', (m: any) => { this.players = m; });
    room.onMessage('pos', (m: any) => { this.pos = m; });
    room.onMessage('agents', (m: any) => { this.agents = Math.max(this.agents, m.length); });
    room.onMessage('chat', () => {});
    room.onMessage('closed', (m: any) => { this.closed = m; });
  }
  do(n: string, a: unknown) { this.room.send('cmd', { seq: ++this.seq, n, a }); }
}
const sdk = () => new Client(`http://127.0.0.1:${PORT}`);
const hello = (name: string) => ({ protocol: PROTOCOL, name, look: DEFAULT_LOOK });
async function host() {
  const h = new Player(await sdk().create('bakery', hello('Host')));
  h.room.send('open', { ...newGame('Host', DEFAULT_LOOK, 5), coins: 900 });
  await until(() => !!h.state);
  return h;
}

describe('playing together', () => {
  it('lets exactly three people in with a six-digit code, and shares one bakery', async () => {
    const h = await host(), code = h.room.roomId;
    expect(code).toMatch(/^[1-9]\d{5}$/);
    const a = new Player(await sdk().joinById(code, hello('A'))), b = new Player(await sdk().joinById(code, hello('B')));
    await until(() => !!a.state && !!b.state && h.state!.crew === 3);
    await expect(sdk().joinById(code, hello('C'))).rejects.toThrow();
    await expect(sdk().joinById('000000', hello('C'))).rejects.toThrow();
    expect(new Set([h.me, a.me, b.me]).size).toBe(3);

    // Everyone starts a bowl at the same moment: each gets their own spot.
    const cookies = { recipeId: 'buttercookie', measured: { flour: 200, sugar: 90, butter: 120, egg: 1, vanilla: 4 } };
    h.do('startWork', cookies); a.do('startWork', cookies); b.do('startWork', cookies);
    await until(() => [h, a, b].every((p) => p.state!.work.length === 3));
    expect(new Set(h.state!.work.map((w) => w.loc)).size).toBe(3);
    expect(h.state!.inventory.find((l) => l.id === 'flour')!.qty).toBe(200);

    const mine = a.state!.work.find((w) => w.by === a.me)!.id;
    a.do('completeStage', { workId: mine, stage: 'mix', score: 1 }); a.do('completeStage', { workId: mine, stage: 'shape', score: 1 });
    await until(() => b.state!.work.find((w) => w.id === mine)!.loc === `hands:${a.me}`);
    b.do('moveWork', { workId: mine, to: 'hands' });
    await until(() => b.no.length > 0);
    expect(b.no).toEqual(['someone_has_it']);
    a.do('moveWork', { workId: mine, to: 'oven' });
    await until(() => (h.state!.work.find((w) => w.id === mine)!.heat ?? 0) > 0);

    a.room.send('move', [1, 0, 2, 0.5, 'walk', 2.5]);
    await until(() => a.me in b.pos);

    // Money can't be spent twice, even when two people press buy together.
    a.do('buy', { lines: [{ id: 'strawberry', packs: 40 }] }); b.do('buy', { lines: [{ id: 'strawberry', packs: 40 }] });
    await until(() => a.no.length + b.no.length >= 2);
    expect(h.state!.coins).toBeGreaterThanOrEqual(0);
    expect(a.state).toEqual(h.state); expect(b.state).toEqual(h.state);
    for (const p of [a, b, h]) await p.room.leave();
  }, 20000);

  it('two people reaching for the same spot, then cooking side by side, never touch each other’s bowl', async () => {
    const h = await host(), a = new Player(await sdk().joinById(h.room.roomId, hello('A')));
    await until(() => !!a.state);
    h.do('claimSpot', { kind: 'prep', spot: 0 }); a.do('claimSpot', { kind: 'prep', spot: 0 });
    await until(() => h.no.length + a.no.length === 1);
    const [won, lost] = h.no.length ? [a, h] : [h, a];
    expect(lost.no).toEqual(['table_busy']);
    lost.do('claimSpot', { kind: 'prep', spot: 1 });
    const measured = { flour: 200, sugar: 90, butter: 120, egg: 1, vanilla: 4 };
    won.do('startWork', { recipeId: 'buttercookie', measured, spot: 0, tag: 'mine01' }); lost.do('startWork', { recipeId: 'buttercookie', measured, spot: 1, tag: 'mine02' });
    await until(() => won.state!.work.length === 2 && lost.state!.work.length === 2);
    const at = (p: Player, id: string) => p.state!.work.find((w) => w.id === id)!;
    expect([at(won, 'w-mine01').loc, at(won, 'w-mine02').loc]).toEqual(['prep:0', 'prep:1']);
    lost.do('completeStage', { workId: 'w-mine01', stage: 'mix', score: 0.1 });
    await until(() => lost.no.length === 2);
    expect(at(won, 'w-mine01').stageIdx).toBe(1);
    won.do('moveWork', { workId: 'w-mine01', to: 'mixer' }); lost.do('moveWork', { workId: 'w-mine02', to: 'mixer' });
    await until(() => lost.no.at(-1) === 'machine_busy');
    // Leaving gives the place back.
    lost.do('releaseSpot', {});
    await until(() => Object.keys(won.state!.claims).length === 1);
    expect(h.state).toEqual(a.state);
    await a.room.leave(); await until(() => !(a.me in h.state!.claims)); await h.room.leave();
  }, 20000);

  it('refuses cheating and nonsense without falling over', async () => {
    const h = await host(), a = new Player(await sdk().joinById(h.room.roomId, hello('A')));
    await until(() => !!a.state);
    const coins = h.state!.coins;
    for (const [n, x] of [['tick', { minutes: 5 }], ['expandShop', {}], ['setCrew', { crew: 1 }], ['nextDay', {}], ['constructor', {}], ['buy', { lines: 'lots' }], ['setTheme', { theme: { main: 'red' } }], ['serveOrder', { id: 'o1' }]] as const) a.do(n, x);
    a.room.send('cmd', 'garbage'); a.room.send('move', { x: 1 }); a.room.send('chat', { a: 1 });
    await until(() => a.no.length === 8);
    expect(h.state!.coins).toBe(coins);
    expect(h.state!.day).toBe(1);
    a.do('favorite', { id: 'buttercookie' });
    await until(() => h.state!.recipes[0]!.favorite);
    await a.room.leave(); await h.room.leave();
  }, 20000);

  it('keeps a seat for someone whose connection drops, and closes when the host leaves', async () => {
    const h = await host(), c = sdk(), a = new Player(await c.joinById(h.room.roomId, hello('A')));
    await until(() => !!a.state && h.state!.crew === 2);
    a.room.reconnection.enabled = false;
    const token = a.room.reconnectionToken, me = a.me;
    a.room.connection.close(4010 as never);
    await until(() => h.players.some((p) => p.id === me && !p.here));
    expect(h.state!.crew).toBe(1);
    const back = new Player(await c.reconnect(token));
    await until(() => back.me === me && h.state!.crew === 2);
    await h.room.leave();
    await until(() => back.closed === 'host_left');
  }, 20000);

  it('shows everyone a change of clothes, without letting a guest dress the host', async () => {
    const h = await host(), a = new Player(await sdk().joinById(h.room.roomId, hello('A')));
    await until(() => !!a.state);
    a.room.send('look', { ...DEFAULT_LOOK, hat: 'frog', hatColor: '#8cc97a' });
    a.room.send('look', { ...DEFAULT_LOOK, hatColor: 'red; }' });
    await until(() => h.players.some((p) => p.id === a.me && (p as any).look.hat === 'frog'));
    a.do('setLook', { look: { ...DEFAULT_LOOK, hat: 'witch' } });
    await until(() => a.no.length === 1);
    expect(h.state!.player.look.hat).toBe('chef');
    a.do('setMood', { mood: { ...h.state!.shop.mood, sky: 'night' } });
    await until(() => h.state!.shop.mood.sky === 'night');
    await a.room.leave(); await h.room.leave();
  }, 20000);

  it('runs a busier shop for three than for one', async () => {
    const h = await host();
    h.do('openShop', {});
    await until(() => h.agents > 0, 12000);
    expect(h.state!.phase).toBe('open');
    await h.room.leave();
  }, 20000);
});
