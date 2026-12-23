import { describe, expect, it } from 'vitest';
import { available, BAKE_PACE, displayCount, DEFAULT_LOOK, execute, inHands, newGame, stageOf, stockOf, type CommandArgs, type CommandName } from '../src/core/game';
import { latest, fairPrice } from '../src/core/recipe';
import { decodeRecipe, decodeSave, encodeRecipe, encodeSave, parseSave } from '../src/core/save';
import { CustomerSim, takenCakes } from '../src/core/customers';
import { cookerOf } from '../src/core/data/machines';
import { CAKE_DOORS, placeProblem, reachable, roomOf } from '../src/core/layout';
import { DIFFICULTY, pressure } from '../src/core/data/difficulty';
import { FURNITURE } from '../src/core/data/furniture';
import { MOODS } from '../src/core/data/mood';
import { commandSchemas } from '../src/core/protocol';
import { readFileSync } from 'node:fs';
import { rng } from '../src/core/rng';
import type { GameState } from '../src/core/schema';

class Game {
  s: GameState = newGame('Test', DEFAULT_LOOK, 7);
  events: string[] = [];
  do<N extends CommandName>(n: N, a: CommandArgs<N>, who = 'host') {
    const r = execute(this.s, n, a, who);
    if (!r.ok) throw new Error(`${n}: ${r.code} ${r.detail ?? ''}`);
    this.s = r.state;
    this.events.push(...r.events.map((e) => e.type));
  }
  no<N extends CommandName>(n: N, a: CommandArgs<N>) {
    const before = this.s;
    const r = execute(this.s, n, a);
    expect(this.s).toBe(before);
    return r.ok ? 'ok' : r.code;
  }
  /** Oven minutes. */
  ticks(min: number) { for (let m = 0; m < min / BAKE_PACE; m += 0.5) this.do('tick', { minutes: 0.5 }); }
  bake(recipeId: string) {
    const v = latest(this.s.recipes.find((r) => r.id === recipeId)!);
    this.do('startWork', { recipeId, measured: Object.fromEntries(v.ingredients.map((l) => [l.id, l.qty])) });
    const id = this.s.work[this.s.work.length - 1]!.id;
    const w = () => this.s.work.find((x) => x.id === id)!;
    for (const st of ['mix', 'knead', 'shape'] as const) if (stageOf(this.s, w()) === st) this.do('completeStage', { workId: id, stage: st, score: 0.95 });
    expect(w().loc).toBe('hands:host');
    this.do('moveWork', { workId: id, to: cookerOf(v.category) });
    this.ticks(v.minutes);
    this.do('moveWork', { workId: id, to: 'hands' });
    if (stageOf(this.s, w()) === 'decorate') {
      this.do('moveWork', { workId: id, to: 'decor' });
      this.do('decorate', { workId: id, frost: { base: '#ffb9c9', drip: null }, deco: Array.from({ length: 12 }, (_, i) => ({ id: ['whip', 'strawberry', 'bear'][i % 3]!, p: [0.13 * Math.cos(i * 0.52), 0.23, 0.13 * Math.sin(i * 0.52)] as [number, number, number], n: [0, 1, 0] as [number, number, number], r: 0, s: 1 })) });
    }
    return w();
  }
}

describe('baking loop', () => {
  it('bakes cookies from pantry to till', () => {
    const g = new Game();
    const flour = stockOf(g.s, 'flour');
    const w = g.bake('buttercookie');
    expect(stockOf(g.s, 'flour')).toBe(flour - 200);
    expect(w.result!.stars).toBeGreaterThanOrEqual(4);
    g.do('stockDisplay', { workId: w.id, price: fairPrice(latest(g.s.recipes[0]!), w.result!.overall) });
    expect(inHands(g.s)).toBeUndefined();
    g.do('openShop', {});
    g.do('createOrder', { customer: 'mali', items: [{ recipeId: 'buttercookie', qty: 2 }], special: false });
    const o = g.s.orders[0]!;
    expect(o.status).toBe('ready');
    const coins = g.s.coins;
    g.do('serveOrder', { id: o.id });
    expect(g.s.coins).toBeGreaterThan(coins);
    expect(available(g.s, 'buttercookie')).toBe(6);
    expect(g.no('serveOrder', { id: o.id })).toBe('wrong_status');
    g.do('completeOrder', { id: o.id });
    expect(g.s.reviews).toHaveLength(1);
  });
  it('bakes bread and a decorated cake', () => {
    const g = new Game();
    g.s = { ...g.s, equipment: { ...g.s.equipment, display: 5 } };
    const bread = g.bake('honeybread');
    expect(bread.result!.stars).toBeGreaterThanOrEqual(4);
    g.do('stockDisplay', { workId: bread.id, price: 20 });
    const cake = g.bake('strawberrycake');
    expect(cake.result!.stars).toBeGreaterThanOrEqual(4);
    expect(cake.deco.length).toBe(12);
  });
  it('burns what is forgotten', () => {
    const g = new Game();
    g.do('startWork', { recipeId: 'buttercookie', measured: { flour: 200, sugar: 90, butter: 120, egg: 1, vanilla: 4 } });
    const id = g.s.work[0]!.id;
    g.do('completeStage', { workId: id, stage: 'mix', score: 1 });
    g.do('completeStage', { workId: id, stage: 'shape', score: 1 });
    g.do('moveWork', { workId: id, to: 'oven' });
    g.ticks(60);
    g.do('moveWork', { workId: id, to: 'hands' });
    expect(g.s.work[0]!.result!.doneness).toBe('burnt');
    expect(g.events).toContain('oven_burning');
  });
});

describe('rules that must never bend', () => {
  it('never lets stock go negative, and refuses the whole command', () => {
    const g = new Game();
    g.s = { ...g.s, inventory: g.s.inventory.filter((l) => l.id !== 'egg') };
    expect(g.no('startWork', { recipeId: 'buttercookie', measured: { flour: 200, egg: 1 } })).toBe('not_enough_stock');
    expect(stockOf(g.s, 'flour')).toBe(800);
  });
  it('never lets coins go negative', () => {
    const g = new Game();
    expect(g.no('buy', { lines: [{ id: 'strawberry', packs: 40 }] })).toBe('not_enough_coins');
    expect(g.no('buy', { lines: [{ id: 'flour', packs: -4 }] })).toBe('bad_quantity');
  });
  it('will not serve what is not on the shelf', () => {
    const g = new Game();
    g.do('openShop', {});
    g.do('createOrder', { customer: 'uncle', items: [{ recipeId: 'honeybread', qty: 1 }], special: true });
    expect(g.no('serveOrder', { id: g.s.orders[0]!.id })).toBe('not_in_display');
  });
  it('will not skip stages or places', () => {
    const g = new Game();
    g.do('startWork', { recipeId: 'honeybread', measured: { breadflour: 300, milk: 150, yeast: 5 } });
    const id = g.s.work[0]!.id;
    expect(g.no('completeStage', { workId: id, stage: 'shape', score: 1 })).toBe('wrong_stage');
    expect(g.no('stockDisplay', { workId: id, price: 5 })).toBe('not_finished');
  });
  it('keeps old recipe versions when a recipe is edited', () => {
    const g = new Game();
    const { v: _v, ...draft } = latest(g.s.recipes[0]!);
    g.do('saveRecipe', { recipeId: null, recipe: { ...draft, name: { en: 'Mine', th: '' } } });
    const mine = g.s.recipes[g.s.recipes.length - 1]!;
    const w = g.bake(mine.id);
    g.do('saveRecipe', { recipeId: mine.id, recipe: { ...draft, name: { en: 'Mine 2', th: '' }, temp: 190 } });
    const after = g.s.recipes[g.s.recipes.length - 1]!;
    expect(after.versions.map((x) => x.temp)).toEqual([175, 190]);
    expect(g.s.work.find((x) => x.id === w.id)!.v).toBe(1);
    expect(g.no('deleteRecipe', { id: mine.id })).toBe('recipe_in_use');
    expect(g.no('saveRecipe', { recipeId: 'buttercookie', recipe: draft })).toBe('not_yours');
  });
  it('upgrades change real numbers', () => {
    const g = new Game();
    g.s = { ...g.s, coins: 1000 };
    g.do('upgrade', { id: 'oven' });
    expect(g.s.equipment.oven).toBe(2);
    expect(g.s.coins).toBe(740);
  });
  it('rescues a broke bakery', () => {
    const g = new Game();
    g.s = { ...g.s, coins: 3, inventory: [], phase: 'closed' };
    g.do('nextDay', {});
    expect(g.events).toContain('gift');
    expect(stockOf(g.s, 'flour')).toBe(400);
  });
});

describe('saves', () => {
  it('survives a round trip, and rejects damage', () => {
    const g = new Game();
    g.bake('buttercookie');
    const back = decodeSave(encodeSave(g.s));
    expect(back.ok && back.state).toEqual(g.s);
    expect(decodeSave('LOSAVE1-zzzz').ok).toBe(false);
    expect(parseSave({ ...g.s, coins: -5 }).ok).toBe(false);
    expect(parseSave({ ...g.s, version: 99 })).toEqual({ ok: false, error: 'save_too_new' });
  });
  it('shares recipes as codes', () => {
    const { v: _v, ...draft } = latest(newGame('a', DEFAULT_LOOK, 1).recipes[2]!);
    expect(decodeRecipe(encodeRecipe(draft))).toEqual(draft);
    expect(decodeRecipe('LO1-nope')).toBeNull();
  });
});

describe('customers', () => {
  it('can walk to every spot in the shop', () => {
    const g = new Game();
    const sim = new CustomerSim(g.s, rng(1)), SHOP = sim.layout;
    const targets = [...SHOP.browse, ...SHOP.queue, ...SHOP.waiting, ...SHOP.seats, SHOP.door];
    for (const from of SHOP.spawns) for (const to of targets) {
      const path = sim.grid.find(from, to);
      expect(path, `${JSON.stringify(from)} to ${JSON.stringify(to)}`).not.toBeNull();
      const end = path![path!.length - 1]!;
      expect(Math.hypot(end.x - to.x, end.z - to.z)).toBeLessThan(0.6);
      let p = from;
      for (const q of path!) { expect(sim.grid.lineClear(p, q) || p === from || q === to).toBe(true); p = q; }
    }
  });
  it.each([1, 2, 3, 4, 5])('run a whole day without getting stuck (seed %i)', (seed) => {
    const g = new Game();
    g.s = { ...g.s, seed, coins: 2000, equipment: { ...g.s.equipment, display: 5, fridge: 5 } };
    g.do('buy', { lines: [{ id: 'flour', packs: 10 }, { id: 'butter', packs: 10 }, { id: 'sugar', packs: 5 }, { id: 'egg', packs: 5 }] });
    for (const id of ['buttercookie', 'buttercookie', 'honeybread', 'strawberrycake']) {
      const w = g.bake(id);
      g.do('stockDisplay', { workId: w.id, price: fairPrice(latest(g.s.recipes.find((r) => r.id === id)!), w.result!.overall) });
    }
    const sim = new CustomerSim(g.s, rng(seed));
    const api = { get: () => g.s, run: <N extends CommandName>(n: N, a: CommandArgs<N>) => { const r = execute(g.s, n, a); if (r.ok) g.s = r.state; return r; } };
    g.do('openShop', {});
    const coins = g.s.coins;
    let sec = 0;
    const seen = new Set<string>();
    for (; sec < 1100 && g.s.phase !== 'closed'; sec += 0.1) {
      sim.step(0.1, api);
      sim.agents.forEach((a) => seen.add(a.state));
      g.do('tick', { minutes: 0.1 / 0.75 });
      if (Math.floor(sec * 10) % 40 === 0) for (const o of g.s.orders) {
        if (o.status === 'ready') g.do('serveOrder', { id: o.id });
        else if (o.status === 'pending') g.do(seed % 2 ? 'acceptOrder' : 'declineOrder', { id: o.id });
      }
    }
    if (g.s.phase !== 'closed') console.log(JSON.stringify(sim.agents.map((a) => [a.state, a.moving, a.t, a.pos, a.goal, a.orderId, g.s.orders.find((o) => o.id === a.orderId)?.status])));
    expect(g.s.phase).toBe('closed');
    expect(g.s.today.served).toBeGreaterThan(5);
    expect(g.s.coins).toBeGreaterThan(coins + 60);
    expect(seen.has('EAT') && seen.has('REVIEW')).toBe(true);
    console.log(`seed ${seed}: served ${g.s.today.served}, lost ${g.s.today.lost}, earned ${g.s.coins - coins}, rating ${g.s.today.rating.toFixed(2)}, fame ${g.s.reputation}`);
  });
});

describe('several players', () => {
  it('gives each person their own hands', () => {
    const g = new Game();
    for (const who of ['host', 'a', 'b']) {
      g.do('startWork', { recipeId: 'buttercookie', measured: { flour: 200, sugar: 90, butter: 120, egg: 1, vanilla: 4 } }, who);
    }
    expect(g.s.work.map((w) => [w.by, w.loc])).toEqual([['host', 'prep:0'], ['a', 'prep:1'], ['b', 'prep:2']]);
    const ids = g.s.work.map((w) => w.id);
    g.do('completeStage', { workId: ids[1]!, stage: 'mix', score: 1 }, 'a');
    g.do('completeStage', { workId: ids[1]!, stage: 'shape', score: 1 }, 'a');
    expect(inHands(g.s, 'a')?.id).toBe(ids[1]);
    const steal = execute(g.s, 'moveWork', { workId: ids[1]!, to: 'hands' }, 'b');
    expect(steal.ok).toBe(false);
    g.do('dropHands', { actor: 'a' });
    expect(inHands(g.s, 'host')?.id).toBe(ids[1]);
  });
  it('gets harder with more people and with higher difficulty', () => {
    const s = new Game().s;
    const at = (crew: number, difficulty: keyof typeof DIFFICULTY) => pressure({ ...s, crew, difficulty });
    expect(at(3, 'normal').rate).toBeGreaterThan(at(2, 'normal').rate);
    expect(at(2, 'normal').rate).toBeGreaterThan(at(1, 'normal').rate);
    expect(at(3, 'normal').patience).toBeLessThan(at(1, 'normal').patience);
    expect(at(1, 'hard').rate).toBeGreaterThan(at(1, 'easy').rate);
    expect(at(1, 'hard').expects).toBeGreaterThan(at(1, 'easy').expects);
  });
});

describe('a shop that grows', () => {
  const rich = () => { const g = new Game(); g.s = { ...g.s, coins: 20000 }; return g; };
  it('starts with everything in a valid place', () => {
    const s = new Game().s;
    expect(reachable(s)).toBe(true);
    for (const f of s.furniture) expect([f.kind, placeProblem(s, f)]).toEqual([f.kind, null]);
  });
  it('expands three times, brings more guests, and keeps everyone able to walk in', () => {
    const g = rich();
    const before = pressure(g.s).rate;
    for (let i = 0; i < 3; i++) g.do('expandShop', {});
    expect(g.s.shop.level).toBe(4);
    expect(roomOf(4).maxX).toBeGreaterThan(17);
    expect(pressure(g.s).rate).toBeGreaterThan(before * 1.8);
    expect(reachable(g.s)).toBe(true);
    expect(g.no('expandShop', {})).toBe('max_level');
  });
  it('every piece of furniture fits somewhere', () => {
    const g = rich();
    for (let i = 0; i < 3; i++) g.do('expandShop', {});
    for (const f of FURNITURE) {
      const item = f.kind === 'wall' ? { x: 12, y: 1.6, z: -5, turn: 0 } : { x: 12.5, y: 0, z: 0, turn: 0.4 };
      const s = { ...g.s, furniture: g.s.furniture.filter((x) => x.x < 8) };
      const r = execute(s, 'buyFurniture', { item: { kind: f.id, s: 1, a: f.colors[0], b: f.colors[1], ...item } });
      expect([f.id, r.ok ? 'ok' : r.code]).toEqual([f.id, 'ok']);
    }
  });
  it('refuses to block the door, overlap, or hang in mid-air', () => {
    const g = rich();
    const item = (kind: string, x: number, z: number) => ({ item: { kind, x, y: 0, z, turn: 0, s: 1, a: '#ffffff', b: '#ffffff' } });
    expect(g.no('buyFurniture', item('piano', 0, 4.6))).toBe('blocks_way');
    expect(g.no('buyFurniture', item('plant_leafy', -5.2, 3))).toBe('place_blocked');
    expect(g.no('buyFurniture', item('plant_leafy', -1.4, -2.2))).toBe('place_blocked');
    expect(g.no('buyFurniture', item('wall_clock', 0, 0))).toBe('needs_wall');
    expect(g.no('buyFurniture', item('plant_leafy', 60, 0))).toBe('place_outside');
    const coins = g.s.coins;
    g.do('buyFurniture', item('plant_leafy', 2.4, 3.4));
    expect(g.s.coins).toBe(coins - 25);
  });
});

it('opens a save from the first version', () => {
  const old = JSON.parse(readFileSync('tests/fixtures/save-v1.json', 'utf8'));
  const r = parseSave(old);
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(r.state.version).toBe(5);
  expect(r.state.player.look).toMatchObject({ hair: 'bob', glasses: 'none', shoeStyle: 'shoes' });
  expect(r.state.shop.mood.preset).toBe('natural');
  expect(r.state.player.name).toBe('เก่า');
  expect(inHands(r.state)?.deco).toHaveLength(2);
  expect(r.state.recipes.length).toBeGreaterThan(20);
  expect(decodeSave(encodeSave(r.state)).ok).toBe(true);
});

it('opens a save from the second version with the same clothes and shop', () => {
  const s = newGame('Two', DEFAULT_LOOK, 3), { mood: _m, ...shop } = s.shop;
  const old = { ...s, version: 2, coins: 777, shop: { ...shop, level: 3 }, player: { name: 'สอง', look: { skin: '#f3c7a3', hair: 'curly', hairColor: '#3a2a2a', eyes: '#3f6b57', outfit: '#8fb7dd', apron: 'none', hat: 'beret', shoes: '#fffaf0' } } };
  const r = parseSave(JSON.parse(JSON.stringify(old)));
  if (!r.ok) throw new Error(r.error);
  expect(r.state).toMatchObject({ version: 5, coins: 777, shop: { level: 3, mood: { sky: 'clock' } }, player: { name: 'สอง', look: { hair: 'curly', outfit: '#8fb7dd', hat: 'beret', hatColor: '#ee6f86', back: 'none' } } });
});

it('opens a save from the third version, dressed exactly as it was', () => {
  const s = newGame('Three', { ...DEFAULT_LOOK, hat: 'berry', top: 'dots' }, 3), { body: _b, bottom: _t, bottomColor: _c, ...look } = s.player.look;
  const r = parseSave(JSON.parse(JSON.stringify({ ...s, version: 3, coins: 321, player: { ...s.player, look } })));
  if (!r.ok) throw new Error(r.error);
  expect(r.state).toMatchObject({ version: 5, coins: 321, player: { look: { ...look, body: 'girl', bottom: 'none' } } });
});

describe('while a window is open', () => {
  it('people keep moving, but nobody new comes and the day cannot end', () => {
    const g = new Game();
    g.do('openShop', {});
    const sim = new CustomerSim(g.s, rng(4));
    const api = { get: () => g.s, run: <N extends CommandName>(n: N, a: CommandArgs<N>) => { const r = execute(g.s, n, a); if (r.ok) g.s = r.state; return r; } };
    while (!sim.agents.some((a) => a.moving && a.state === 'ENTER_SHOP')) sim.step(0.1, api);
    const n = sim.agents.length, at = sim.agents.map((a) => ({ ...a.pos })), clock = g.s.clock;
    for (let i = 0; i < 10; i++) sim.step(0.1, { ...api, clock: false });
    expect(sim.agents.some((a, i) => Math.hypot(a.pos.x - at[i]!.x, a.pos.z - at[i]!.z) > 1)).toBe(true);
    for (let i = 0; i < 1200; i++) sim.step(0.1, { ...api, clock: false });
    expect(sim.agents.length).toBeLessThanOrEqual(n);
    expect(g.s.clock).toBe(clock);
    expect(g.s.phase).toBe('open');
  });
});

describe('the mood of the shop', () => {
  it('is kept with the shop, and every preset is valid', () => {
    const g = new Game();
    for (const m of MOODS) { g.do('setMood', { mood: m.mood }); const r = decodeSave(encodeSave(g.s)); expect(r.ok && r.state.shop.mood).toEqual(m.mood); }
    expect(commandSchemas.setMood!.safeParse({ mood: { ...MOODS[0]!.mood, bright: 50 } }).success).toBe(false);
    expect(commandSchemas.setMood!.safeParse({ mood: { ...MOODS[0]!.mood, tone: 'url(x)' } }).success).toBe(false);
  });
});

it('names the shop, tidily', () => {
  expect(newGame('A', DEFAULT_LOOK, 1).shop.name).toBe('Little Oven');
  expect(newGame('A', DEFAULT_LOOK, 1, 'easy', '   ').shop.name).toBe('Little Oven');
  const g = new Game();
  g.s = newGame('A', DEFAULT_LOOK, 1, 'easy', `  ${'ก'.repeat(40)} `);
  expect(g.s.shop.name).toHaveLength(30);
  g.do('renameShop', { name: ' บ้าน   ขนม ' });
  expect(g.s.shop.name).toBe('บ้าน ขนม');
  expect(g.no('renameShop', { name: '  ' })).toBe('no_name');
  const r = decodeSave(encodeSave(g.s)); expect(r.ok && r.state.shop.name).toBe('บ้าน ขนม');
});

describe('a kitchen for several people', () => {
  const dough = { flour: 100, sugar: 45, butter: 60, egg: 1, vanilla: 2 };
  const begin = (g: Game, who: string, spot: number, tag: string) => { g.do('claimSpot', { kind: 'prep', spot }, who); g.do('startWork', { recipeId: 'buttercookie', measured: dough, spot, tag }, who); };
  it('gives each cook a place of their own, and nobody can touch it', () => {
    const g = new Game();
    g.do('claimSpot', { kind: 'prep', spot: 0 }, 'a');
    expect(() => g.do('claimSpot', { kind: 'prep', spot: 0 }, 'b')).toThrow('table_busy');
    g.do('claimSpot', { kind: 'prep', spot: 1 }, 'b');
    // Without asking for a spot, people are put where there's really room, even before a bowl is out.
    g.do('startWork', { recipeId: 'buttercookie', measured: dough }, 'c');
    expect(g.s.work[0]!.loc).toBe('prep:2');
    begin(g, 'a', 0, 'aaaa1');
    const w = g.s.work.find((x) => x.id === 'w-aaaa1')!;
    expect(w.loc).toBe('prep:0');
    expect(() => g.do('completeStage', { workId: w.id, stage: 'mix', score: 1 }, 'b')).toThrow('wrong_place');
    expect(() => g.do('moveWork', { workId: w.id, to: 'hands' }, 'b')).toThrow('someone_has_it');
    expect(() => g.do('startWork', { recipeId: 'buttercookie', measured: dough, tag: 'aaaa1' }, 'b')).toThrow('duplicate_transaction');
    // Once they step away, a friend can take over.
    g.do('releaseSpot', {}, 'a');
    g.do('completeStage', { workId: w.id, stage: 'mix', score: 1 }, 'b');
  });
  it('frees the place of someone who leaves, and two people can decorate', () => {
    const g = new Game();
    g.do('claimSpot', { kind: 'decor', spot: 1 }, 'a');
    expect(() => g.do('claimSpot', { kind: 'decor', spot: 1 }, 'b')).toThrow('table_busy');
    g.do('claimSpot', { kind: 'decor', spot: 0 }, 'b');
    g.do('dropHands', { actor: 'a' });
    g.do('claimSpot', { kind: 'decor', spot: 1 }, 'c');
    expect(Object.keys(g.s.claims).sort()).toEqual(['b', 'c']);
    expect(() => g.do('claimSpot', { kind: 'prep', spot: 9 }, 'b')).toThrow('table_busy');
  });
});

describe('machines', () => {
  const start = (g: Game, id: string) => { const v = latest(g.s.recipes.find((r) => r.id === id)!); g.s = { ...g.s, inventory: v.ingredients.map((l) => ({ id: l.id, qty: l.qty * 3, quality: 0.85, expires: 9 })) }; g.do('startWork', { recipeId: id, measured: Object.fromEntries(v.ingredients.map((l) => [l.id, l.qty])), tag: 'test1' }); return 'w-test1'; };
  const w = (g: Game) => g.s.work[0]!;
  it('mix, knead and roll for you, then fry, all the way to the warm case', () => {
    const g = new Game(), id = start(g, 'patongko');
    g.do('moveWork', { workId: id, to: 'mixer' });
    g.ticks(4);
    expect(() => g.do('moveWork', { workId: id, to: 'hands' })).toThrow('still_running');
    g.ticks(9);
    expect(g.events).toContain('machine_done');
    g.do('moveWork', { workId: id, to: 'hands' });
    expect(stageOf(g.s, w(g))).toBe('shape');
    expect(w(g).scores.mix).toBeGreaterThan(0.9); expect(w(g).scores.knead).toBeGreaterThan(0.9);
    expect(g.no('moveWork', { workId: id, to: 'fryer' })).toBe('not_ready_for_oven');
    g.do('moveWork', { workId: id, to: 'sheeter' }); g.ticks(7); g.do('moveWork', { workId: id, to: 'hands' });
    expect(g.no('moveWork', { workId: id, to: 'oven' })).toBe('wrong_machine');
    g.do('moveWork', { workId: id, to: 'fryer' }); g.ticks(10); g.do('moveWork', { workId: id, to: 'hands' });
    expect(w(g).result!.stars).toBeGreaterThanOrEqual(4);
    g.do('stockDisplay', { workId: id, price: 12 });
    expect(displayCount(g.s, 'display')).toBeGreaterThan(0); expect(displayCount(g.s, 'cakes')).toBe(0);
  });
  it.each(['honeywaffle', 'custardbao', 'churros', 'pandanwaffle', 'pandanbao'])('%s comes out well', (id) => {
    const g = new Game(), v = latest(g.s.recipes.find((r) => r.id === id)!);
    g.s = { ...g.s, recipes: g.s.recipes.map((r) => ({ ...r, unlocked: true })), inventory: v.ingredients.map((l) => ({ id: l.id, qty: l.qty, quality: 0.85, expires: 9 })) };
    const made = g.bake(id);
    expect(made.result!.stars).toBeGreaterThanOrEqual(4);
    expect(inHands(g.s)!.id).toBe(made.id);
  });
  it('left running far too long, the mixer overworks it', () => { const g = new Game(), id = start(g, 'patongko'); g.do('moveWork', { workId: id, to: 'mixer' }); g.ticks(60); g.do('moveWork', { workId: id, to: 'hands' }); expect(w(g).scores.mix).toBeLessThan(0.6); });
  it('only hold so much', () => {
    const g = new Game(); const id = start(g, 'patongko');
    g.do('moveWork', { workId: id, to: 'mixer' });
    g.do('startWork', { recipeId: 'patongko', measured: { breadflour: 280, milk: 190 }, tag: 'test2' });
    expect(g.no('moveWork', { workId: 'w-test2', to: 'mixer' })).toBe('machine_busy');
  });
});

describe('two places to sell from', () => {
  const product = (recipeId: string, qty: number) => ({ id: `p-${recipeId}`, recipeId, v: 1, qty, price: 12, quality: { taste: 85, texture: 85, moisture: 85, sweetness: 85, appearance: 85, baking: 85, overall: 85, stars: 4 as const, doneness: 'perfect' as const, notes: [], discoveries: [], lucky: false }, madeDay: 1, deco: [], frost: { base: null, drip: null } });
  it('keeps cakes and warm bakes apart, each with its own room', () => {
    const g = new Game();
    g.s = { ...g.s, display: [product('buttercookie', 24)] as never };
    const cake = g.bake('strawberrycake');
    expect(cake.loc).toBe('hands:host');
    g.do('stockDisplay', { workId: cake.id, price: 20 });
    expect(displayCount(g.s, 'cakes')).toBeGreaterThan(0);
  });
  it('lets a cake be sold without decorating it', () => {
    const g = new Game(), v = latest(g.s.recipes.find((r) => r.id === 'strawberrycake')!);
    g.do('startWork', { recipeId: 'strawberrycake', measured: Object.fromEntries(v.ingredients.map((l) => [l.id, l.qty])), tag: 'cake1' });
    g.do('completeStage', { workId: 'w-cake1', stage: 'mix', score: 1 }); g.do('moveWork', { workId: 'w-cake1', to: 'oven' }); g.ticks(v.minutes); g.do('moveWork', { workId: 'w-cake1', to: 'hands' });
    g.do('leavePlain', { workId: 'w-cake1' });
    expect(g.s.work[0]!.result!.overall).toBeGreaterThan(40);
    g.do('stockDisplay', { workId: 'w-cake1', price: 9 });
  });
  it('guests open the fridge, take a cake themselves, then queue and pay', () => {
    const g = new Game();
    g.s = { ...g.s, display: [product('strawberrycake', 16)] as never };
    g.do('openShop', {});
    const sim = new CustomerSim(g.s, rng(3)), seen = new Set<string>(), carried = new Set<string>();
    let most = 0;
    for (let i = 0; i < 9000; i++) {
      sim.step(0.05, { get: () => g.s, run: (n, a) => { const r = execute(g.s, n, a); if (r.ok) g.s = r.state; return r; } });
      const o = g.s.orders.find((x) => x.status === 'ready');
      if (o && i % 60 === 0) g.do('serveOrder', { id: o.id });
      for (const a of sim.agents) { seen.add(a.state); if (a.state === 'PICK' && !a.moving) { expect(Math.min(...CAKE_DOORS.map((d) => Math.hypot(d.x - a.pos.x, d.z - a.pos.z)))).toBeLessThan(0.1); if (a.food) carried.add(a.id); } if (a.state === 'QUEUE' || a.state === 'ORDER') if (a.wish) expect(a.food).not.toBeNull(); }
      most = Math.max(most, [...takenCakes(sim.agents, g.s).values()].reduce((a, b) => a + b, 0));
      expect(most).toBeLessThanOrEqual(16);
    }
    expect(seen.has('PICK')).toBe(true);
    expect(carried.size).toBeGreaterThan(2);
    expect(g.s.today.served).toBeGreaterThan(2);
  });
});

it('opens a save from 0.5: cooling is gone, nothing is lost, and furniture in the way is put aside', () => {
  const g = new Game(), cookie = g.bake('buttercookie');
  const done = { ...cookie, loc: 'rack:0', result: null, qty: 0, stageIdx: 4, coolMin: 3 } as Record<string, unknown>; delete done.runMin;
  const old = { ...structuredClone(g.s), version: 4 } as any;
  delete old.claims;
  old.recipes = old.recipes.filter((r: any) => !['fried', 'waffle', 'steamed'].includes(r.versions[0].category));
  for (const c of ['fried', 'waffle', 'steamed']) delete old.skill[c];
  for (const r of old.recipes) for (const v of r.versions) { const i = v.stages.indexOf('bake'); v.stages.splice(i + 1, 0, 'cool'); }
  old.work = [done, { ...done, id: 'w9', recipeId: 'strawberrycake', stageIdx: 4, loc: 'decor' }, { ...done, id: 'w8', loc: 'prep:1', stageIdx: 1 }];
  old.furniture.push({ ...old.furniture[0], id: 'fx', x: 5, z: 0.4, boxed: false });
  const read = parseSave(old);
  if (!read.ok) throw new Error(read.error);
  const s = read.state, w = (id: string) => s.work.find((x) => x.id === id)!;
  expect(s.recipes.some((r) => r.versions.some((v) => (v.stages as string[]).includes('cool')))).toBe(false);
  expect(s.recipes.some((r) => r.id === 'patongko')).toBe(true);
  expect(stageOf(s, w(cookie.id))).toBe('done'); expect(w(cookie.id).result).not.toBeNull(); expect(w(cookie.id).loc).toMatch(/^prep:/);
  expect(w('w9').loc).toBe('decor:0'); expect(stageOf(s, w('w9'))).toBe('decorate');
  expect(stageOf(s, w('w8'))).toBe('mix'); expect(w('w8').loc).toBe('prep:1');
  expect(s.furniture.find((f) => f.id === 'fx')!.boxed).toBe(true);
  expect(s.furniture.filter((f) => !f.boxed).length).toBeGreaterThan(8);
});
