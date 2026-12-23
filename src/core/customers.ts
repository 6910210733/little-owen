import { CUSTOMERS, TYPES, type CustomerProfile } from './data/customers';
import { NavGrid, type Point, type Rect } from './pathfinding';
import { CLOSE_AT, fameLevel, type CommandArgs, type CommandName, type Result } from './game';
import { caseOf } from './data/machines';
import { fairPrice, latest, versionOf } from './recipe';
import { pressure } from './data/difficulty';
import { shopLayout } from './layout';
import { pick } from './rng';
import type { GameState, Order } from './schema';

export type CustomerState =
  | 'SPAWN' | 'ENTER_SHOP' | 'LOOK_AROUND' | 'PICK' | 'QUEUE' | 'ORDER' | 'WAIT_FOR_FOOD' | 'RECEIVE_FOOD' | 'EAT' | 'LEAVE' | 'REVIEW';

export interface Seat extends Point { face: number }
export interface ShopLayout {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  obstacles: Rect[];
  spawns: Point[];
  door: Point;
  browse: Point[];
  queue: Point[];
  waiting: Point[];
  /** In front of each door of the cake fridge. */
  cakes: Point[];
  seats: Seat[];
}

export interface Agent {
  id: string;
  profile: CustomerProfile;
  state: CustomerState;
  pos: Point;
  heading: number;
  moving: boolean;
  mood: 'ok' | 'happy' | 'sad' | 'hungry';
  /** Seconds spent in the current state. */
  t: number;
  orderId: string | null;
  seat: number;
  spot: number;
  /** Recipe they carry or eat, for the 3D view. */
  food: string | null;
  bubble: string | null;
  path: Point[];
  goal: Point | null;
  /** Order of joining the queue. */
  joined: number;
  /** What they've helped themselves to and still have to pay for. */
  wish: Wish | null;
}

export interface Wish { items: { recipeId: string; qty: number }[]; special: boolean }

/** What someone wants, given what's on the shelf, the prices and who they are. */
export function chooseOrder(s: GameState, who: CustomerProfile, r: () => number, held: ReadonlyMap<string, number> = new Map()): Wish | null {
  const t = TYPES[who.type];
  const tried = (id: string) => s.orders.some((o) => o.customer === who.id && o.items.some((i) => i.recipeId === id));
  const shown = new Map<string, number>();
  const options: { id: string; score: number; qty: number; cold: boolean }[] = [];
  for (const p of s.display) shown.set(p.recipeId, (shown.get(p.recipeId) ?? 0) + p.qty);
  const promised = new Map(held);
  for (const o of s.orders) if (['accepted', 'preparing', 'ready'].includes(o.status)) for (const i of o.items) promised.set(i.recipeId, (promised.get(i.recipeId) ?? 0) + i.qty);
  for (const [id, count] of shown) {
    const free = count - (promised.get(id) ?? 0);
    if (free < 1) continue;
    const p = s.display.find((x) => x.recipeId === id)!;
    const v = versionOf(s.recipes.find((x) => x.id === id)!, p.v);
    const ratio = p.price / fairPrice(v, p.quality.overall);
    if (ratio > t.budget) continue;
    let score = p.quality.overall / 100 + (who.likes.includes(v.category) ? 0.45 : 0) + (t.budget - ratio) * 0.3 + r() * 0.35;
    if (s.signature === id) score += 0.25;
    if (who.type === 'collector' && !tried(id)) score += 0.5;
    if (who.type === 'premium' && p.quality.overall < 60) score -= 0.5;
    if (p.quality.doneness === 'burnt' || p.quality.doneness === 'raw') score -= 0.6;
    options.push({ id, score, qty: free, cold: caseOf(v.category) === 'cakes' });
  }
  options.sort((a, b) => b.score - a.score);
  const best = options[0];
  const menu = s.recipes.filter((x) => x.unlocked);
  const loved = menu.filter((x) => who.likes.includes(latest(x).category) && !shown.has(x.id) && x.best > 0);
  const love = s.relations[who.id]?.love ?? 0;
  const pendingSpecials = s.orders.filter((o) => o.special && ['pending', 'accepted', 'preparing'].includes(o.status)).length;
  if (loved.length && s.phase === 'open' && s.clock < CLOSE_AT - 90 && pendingSpecials < 2 && r() < (best ? 0.1 + love / 500 : 0.65)) {
    return { special: true, items: [{ recipeId: pick(loved, r).id, qty: 1 + Math.floor(r() * 2) }] };
  }
  if (!best || best.score < 0.3) return null;
  const items = [{ recipeId: best.id, qty: Math.min(best.qty, 1 + Math.floor(r() * (who.type === 'sweet' ? 3 : 2)) + (r() < pressure(s).hunger ? 1 : 0)) }];
  // One trip, one place: cakes from the fridge, or warm things from the counter.
  const second = options.find((o) => o !== best && o.cold === best.cold);
  if (second && second.score > 0.8 && r() < 0.3 + pressure(s).hunger) items.push({ recipeId: second.id, qty: 1 });
  return { special: false, items };
}

const SPEED = 1.6;

/**
 * Everyone in the shop who isn't a player. Runs on seconds, holds no React or Three.js, and only
 * changes the bakery through commands, so it can live on a server unchanged.
 */
export class CustomerSim {
  agents: Agent[] = [];
  layout!: ShopLayout;
  grid!: NavGrid;
  private untilNext = 4;
  private count = 0;
  private builtFor: unknown[] = [];

  constructor(state: Pick<GameState, 'shop' | 'furniture'>, private readonly random: () => number) { this.refit(state); }

  /** Rebuilds the walkable floor when furniture or walls have changed, and re-routes everyone. */
  refit(s: Pick<GameState, 'shop' | 'furniture'>) {
    if (this.builtFor[0] === s.shop.level && this.builtFor[1] === s.furniture) return;
    this.builtFor = [s.shop.level, s.furniture];
    this.layout = shopLayout(s);
    this.grid = new NavGrid(this.layout.bounds, this.layout.obstacles);
    for (const a of this.agents) {
      if (a.state === 'EAT' && !this.layout.seats[a.seat]) { a.seat = -1; a.moving = false; a.path = []; }
      if (a.moving && a.goal) { const goal = a.goal; a.goal = null; this.go(a, goal); }
    }
  }

  reset() { this.agents = []; this.untilNext = 4; }

  /**
   * `clock: false` is for when the shop's time waits, while someone reads a recipe or goes shopping:
   * people keep walking, eating and chatting, but nobody new comes, gives up or ends the day.
   */
  step(dt: number, api: { get: () => GameState; run: <N extends CommandName>(n: N, a: CommandArgs<N>) => Result; clock?: boolean }) {
    const running = api.clock !== false;
    const s = api.get();
    this.refit(s);
    if (s.phase === 'open' && running) {
      this.untilNext -= dt;
      if (this.untilNext <= 0) {
        this.spawn(s);
        const level = fameLevel(s.reputation);
        this.untilNext = ((19 - level * 1.2) * (0.7 + this.random() * 0.6)) / pressure(s).rate;
      }
    }
    for (const a of this.agents) this.think(a, dt, api);
    for (const a of this.agents) this.walk(a, dt);
    this.agents = this.agents.filter((a) => !(a.state === 'REVIEW' && !a.moving && a.t > 0.2));
    if (running && api.get().phase === 'closing' && !this.agents.length) api.run('closeDay', {});
  }

  private spawn(s: GameState) {
    if (this.agents.length >= Math.min(CUSTOMERS.length, pressure(s).guests + Math.floor(fameLevel(s.reputation) / 2))) return;
    const here = new Set(this.agents.map((a) => a.profile.id));
    const free = CUSTOMERS.filter((c) => !here.has(c.id));
    if (!free.length) return;
    // People who like the bakery come back more often.
    const weights = free.map((c) => 1 + (s.relations[c.id]?.love ?? 0) / 40);
    let roll = this.random() * weights.reduce((a, b) => a + b, 0);
    const profile = free.find((_, i) => (roll -= weights[i]!) <= 0) ?? free[0]!;
    const start = pick(this.layout.spawns, this.random);
    this.agents.push({
      id: `c${++this.count}`, profile, state: 'SPAWN', pos: { ...start }, heading: 0, moving: false, mood: 'ok', t: 0,
      orderId: null, seat: -1, spot: -1, food: null, bubble: null, path: [], goal: null, joined: 0, wish: null,
    });
  }

  private go(a: Agent, to: Point) {
    if (!a.moving && Math.hypot(a.pos.x - to.x, a.pos.z - to.z) < 0.08) return;
    if (a.goal && Math.hypot(a.goal.x - to.x, a.goal.z - to.z) < 0.05) return;
    a.goal = { ...to };
    a.path = this.grid.find(a.pos, to) ?? [];
    a.moving = a.path.length > 0;
  }
  private enter(a: Agent, state: CustomerState) { a.state = state; a.t = 0; }
  private leave(a: Agent, mood: Agent['mood']) {
    a.mood = mood;
    a.bubble = mood === 'sad' ? 'sad' : mood === 'happy' ? 'heart' : null;
    a.food = null;
    a.wish = null;
    a.seat = -1;
    this.enter(a, 'LEAVE');
    this.go(a, this.layout.door);
  }

  private lineUp(a: Agent) { a.bubble = null; a.joined = ++this.count; this.enter(a, 'QUEUE'); }
  private queueOf() { return this.agents.filter((a) => a.state === 'QUEUE' || a.state === 'ORDER').sort((x, y) => x.joined - y.joined); }

  /** Pieces people have taken, or are about to, that aren't on an order yet. */
  private held(not: Agent): Map<string, number> {
    const m = new Map<string, number>();
    for (const a of this.agents) if (a !== not && a.wish && !a.orderId) for (const i of a.wish.items) m.set(i.recipeId, (m.get(i.recipeId) ?? 0) + i.qty);
    return m;
  }

  private think(a: Agent, dt: number, api: Parameters<CustomerSim['step']>[1]) {
    const L = this.layout;
    a.t += dt;
    const order: Order | undefined = a.orderId ? api.get().orders.find((o) => o.id === a.orderId) : undefined;
    switch (a.state) {
      case 'SPAWN':
        this.go(a, L.door);
        this.enter(a, 'ENTER_SHOP');
        break;
      case 'ENTER_SHOP':
        if (a.moving) break;
        a.spot = Math.floor(this.random() * L.browse.length);
        this.go(a, L.browse[a.spot]!);
        this.enter(a, 'LOOK_AROUND');
        break;
      case 'LOOK_AROUND': {
        if (a.moving) { a.t = 0; break; }
        a.heading = Math.PI;
        a.bubble = 'look';
        if (a.t < 1.6) break;
        const now = api.get(), wish = chooseOrder(now, a.profile, this.random, this.held(a));
        if (!wish) {
          api.run('leftEmptyHanded', { customer: a.profile.id });
          this.leave(a, 'sad');
          break;
        }
        if (this.queueOf().length >= L.queue.length) { if (a.t > 12 && api.clock !== false) this.leave(a, 'sad'); break; }
        if (!wish.special && wish.items.every((i) => caseOf(latest(now.recipes.find((x) => x.id === i.recipeId)!).category) === 'cakes')) {
          const busy = this.agents.filter((o) => o !== a && o.state === 'PICK').map((o) => o.spot), door = L.cakes.findIndex((_, i) => !busy.includes(i));
          if (door < 0) break;
          a.wish = wish;
          a.spot = door;
          a.bubble = null;
          this.go(a, L.cakes[door]!);
          this.enter(a, 'PICK');
          break;
        }
        this.lineUp(a);
        break;
      }
      // Cakes are self-service: open the door, take what you like, then go and pay.
      case 'PICK': {
        if (a.moving) { a.t = 0; break; }
        a.heading = Math.PI;
        if (a.t < 1.3) break;
        if (!a.food) {
          const s = api.get(), held = this.held(a);
          for (const o of s.orders) if (['accepted', 'preparing', 'ready'].includes(o.status)) for (const i of o.items) held.set(i.recipeId, (held.get(i.recipeId) ?? 0) + i.qty);
          const left = (id: string) => s.display.reduce((n, p) => (p.recipeId === id ? n + p.qty : n), 0) - (held.get(id) ?? 0);
          if (!a.wish || a.wish.items.some((i) => left(i.recipeId) < i.qty)) { a.wish = null; a.spot = 0; this.go(a, L.browse[2]!); this.enter(a, 'LOOK_AROUND'); break; }
          a.food = a.wish.items[0]!.recipeId;
        }
        if (a.t > 2.2) this.lineUp(a);
        break;
      }
      case 'QUEUE': {
        const place = this.queueOf().indexOf(a);
        this.go(a, L.queue[Math.min(place, L.queue.length - 1)]!);
        if (a.moving) break;
        a.heading = Math.PI;
        if (place === 0) this.enter(a, 'ORDER');
        break;
      }
      case 'ORDER': {
        if (!a.orderId) {
          if (a.t < 0.5) break;
          const wish = a.wish ?? chooseOrder(api.get(), a.profile, this.random, this.held(a));
          const before = api.get().orders.length ? api.get().orders[api.get().orders.length - 1]!.id : '';
          const res = wish && api.run('createOrder', { customer: a.profile.id, ...wish });
          const made = api.get().orders[api.get().orders.length - 1];
          if (!res || !res.ok || !made || made.id === before) { this.leave(a, 'sad'); break; }
          a.orderId = made.id;
          a.bubble = made.items[0]!.recipeId;
          break;
        }
        a.heading = Math.PI;
        if (!order || order.status === 'cancelled') { this.leave(a, order?.reason === 'too_slow' ? 'sad' : 'ok'); break; }
        if (order.status === 'served') { this.enter(a, 'RECEIVE_FOOD'); break; }
        // A special request that was accepted: step aside so the queue keeps moving.
        if (order.special && order.status !== 'pending') this.enter(a, 'WAIT_FOR_FOOD');
        break;
      }
      case 'WAIT_FOR_FOOD': {
        if (a.spot < 100) {
          const used = new Set(this.agents.filter((o) => o !== a && o.state === 'WAIT_FOR_FOOD').map((o) => o.spot));
          const i = L.waiting.findIndex((_, k) => !used.has(100 + k));
          a.spot = 100 + Math.max(0, i);
          this.go(a, L.waiting[a.spot - 100]!);
        }
        if (!order || order.status === 'cancelled') { this.leave(a, 'sad'); break; }
        a.mood = order.waited > order.patience * 0.7 ? 'hungry' : 'ok';
        if (order.status === 'served') this.enter(a, 'RECEIVE_FOOD');
        break;
      }
      case 'RECEIVE_FOOD': {
        a.food = order?.items[0]?.recipeId ?? null;
        a.bubble = null;
        a.mood = 'happy';
        if (a.t < 0.9) break;
        const taken = new Set(this.agents.map((o) => o.seat));
        const free = L.seats.map((_, i) => i).filter((i) => !taken.has(i));
        if (!free.length) { this.finish(a, api, order); break; }
        a.seat = pick(free, this.random);
        this.go(a, L.seats[a.seat]!);
        this.enter(a, 'EAT');
        break;
      }
      case 'EAT':
        if (a.moving) { a.t = 0; break; }
        if (L.seats[a.seat]) { a.pos = { x: L.seats[a.seat]!.x, z: L.seats[a.seat]!.z }; a.heading = L.seats[a.seat]!.face; }
        a.mood = (order?.satisfaction ?? 60) >= 70 ? 'happy' : (order?.satisfaction ?? 60) >= 45 ? 'ok' : 'sad';
        if (a.t > 7) this.finish(a, api, order);
        break;
      case 'LEAVE':
        if (a.moving) break;
        this.go(a, pick(L.spawns, this.random));
        this.enter(a, 'REVIEW');
        break;
      case 'REVIEW':
        break;
    }
  }

  private finish(a: Agent, api: Parameters<CustomerSim['step']>[1], order: Order | undefined) {
    if (order?.status === 'served') api.run('completeOrder', { id: order.id });
    const sat = order?.satisfaction ?? 60;
    this.leave(a, sat >= 70 ? 'happy' : sat >= 45 ? 'ok' : 'sad');
  }

  private walk(a: Agent, dt: number) {
    if (!a.moving) return;
    let left = SPEED * (a.profile.type === 'impatient' ? 1.3 : 1) * dt;
    while (left > 0 && a.path.length) {
      const next = a.path[0]!;
      const dx = next.x - a.pos.x, dz = next.z - a.pos.z, dist = Math.hypot(dx, dz);
      if (dist > 0.001) {
        const want = Math.atan2(dx, dz);
        let turn = ((want - a.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        turn = Math.max(-9 * dt, Math.min(9 * dt, turn));
        a.heading += turn;
      }
      if (dist <= left) { a.pos.x = next.x; a.pos.z = next.z; a.path.shift(); left -= dist; } else { a.pos.x += (dx / dist) * left; a.pos.z += (dz / dist) * left; left = 0; }
    }
    if (!a.path.length) { a.moving = false; a.goal = null; }
  }
}

/** Pieces guests have already taken out of the cake fridge, so it can look like it. */
export function takenCakes(agents: Agent[], s: Pick<GameState, 'orders'>): Map<string, number> {
  const m = new Map<string, number>();
  for (const a of agents) {
    if (!a.food || !['PICK', 'QUEUE', 'ORDER'].includes(a.state)) continue;
    for (const i of s.orders.find((o) => o.id === a.orderId)?.items ?? a.wish?.items ?? [{ recipeId: a.food, qty: 1 }]) m.set(i.recipeId, (m.get(i.recipeId) ?? 0) + i.qty);
  }
  return m;
}
