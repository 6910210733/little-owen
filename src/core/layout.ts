import type { Seat, ShopLayout } from './customers';
import { FURNITURE_BY_ID } from './data/furniture';
import { NavGrid, type Point, type Rect } from './pathfinding';
import type { GameState, PlacedItem } from './schema';

/**
 * One place that says where everything is. The 3D models, the physics colliders, the customers'
 * pathfinding, build mode and the interaction prompts all read this. X is right, Z is towards the street.
 */
export const WALL_H = 2.7;
export const YARD = { minX: -22, maxX: 26, minZ: -8, maxZ: 16 };
export const DOOR = { x: 0, z: 5, width: 1.7 };
export const LANE_Z = 13.2;

/** The shop grows to the right each time it is expanded. */
const EAST = [7, 10.5, 14, 17.5];
export interface Room { minX: number; maxX: number; minZ: number; maxZ: number }
export const roomOf = (level: number): Room => ({ minX: -7, maxX: EAST[Math.min(EAST.length, Math.max(1, level)) - 1]!, minZ: -5, maxZ: 5 });
/** The tiled part. Guests stay out of it. */
export const KITCHEN = { minX: -7, maxX: 7, minZ: -5, maxZ: -0.45 };

export type StationId = 'prep' | 'prep2' | 'oven' | 'mixer' | 'sheeter' | 'fryer' | 'waffle' | 'steamer' | 'decor' | 'display' | 'cakes' | 'counter' | 'fridge' | 'pantry' | 'recipes' | 'sign' | 'market' | 'bin' | 'computer';
export interface Station extends Point { id: StationId; w: number; d: number; h: number; radius: number; mark: number }
const st = (id: StationId, x: number, z: number, w: number, d: number, h: number, radius: number, mark: number): Station => ({ id, x, z, w, d, h, radius, mark });

export const STATIONS: Station[] = [
  st('fridge', -6.2, -4.4, 1.1, 0.9, 1.9, 1.25, 2.25),
  st('pantry', -4.5, -4.55, 1.8, 0.6, 1.7, 1.25, 2.1),
  st('oven', -1.4, -4.4, 1.9, 1.0, 1.25, 1.4, 1.75),
  st('mixer', -2.98, -4.5, 0.8, 0.75, 1.5, 1.2, 1.95),
  st('fryer', 0.2, -4.5, 0.88, 0.75, 1.2, 1.2, 1.75),
  st('waffle', 1.1, -4.5, 0.88, 0.75, 1.2, 1.2, 1.75),
  st('steamer', 2.0, -4.5, 0.88, 0.75, 1.4, 1.2, 1.95),
  st('sheeter', 5.35, -4.5, 1.3, 0.75, 1.2, 1.25, 1.8),
  st('bin', 6.45, -4.4, 0.6, 0.6, 0.7, 0.95, 1.1),
  st('prep', -3.55, -2.2, 2.9, 1.05, 0.88, 1.35, 1.95),
  st('prep2', 0.05, -2.2, 2.9, 1.05, 0.88, 1.35, 1.95),
  st('decor', 3.6, -2.2, 2.6, 1.05, 0.88, 1.25, 1.75),
  st('recipes', 6.3, -2.2, 0.9, 1.3, 1.0, 1.25, 1.75),
  st('computer', -6.35, -1.7, 0.95, 1.5, 1.2, 1.3, 1.9),
  st('counter', -2.0, 0, 2.4, 0.75, 0.95, 1.35, 1.75),
  st('display', 1.6, 0, 4.4, 0.8, 1.25, 1.5, 1.75),
  st('cakes', 4.98, 0, 1.7, 0.8, 1.8, 1.4, 2.35),
  st('sign', 1.75, 6.0, 0.6, 0.4, 0.95, 1.25, 1.35),
  st('market', -14.5, 9.6, 2.6, 1.3, 1.3, 1.75, 2.75),
];
export const station = (id: StationId): Station => STATIONS.find((s) => s.id === id)!;
/** Four places to bake, two to a table, far enough apart for everyone's jars. Work remembers its spot by number. */
export const PREP_SPOTS = [-0.65, 0.8, -4.25, -2.85].map((x) => ({ x, z: -2.14 }));
/** Which table a spot is on. */
export const benchOf = (spot: number): 'prep' | 'prep2' => (spot < 2 ? 'prep2' : 'prep');
export const COOK_Z = -3.1;
export const DECOR_SPOTS = [2.98, 4.24].map((x) => ({ x, z: -2.15 }));
/** Where guests stand to help themselves from the cake fridge, one in front of each door. */
export const CAKE_DOORS = [{ x: 4.56, z: 0.98 }, { x: 5.4, z: 0.98 }];

/** Fixed things that aren't stations. */
export const FIXED: Rect[] = [
  { x: -3.75, z: 0, w: 1.1, d: 0.75 }, { x: 3.6, z: -4.55, w: 2.2, d: 0.7 },
  { x: -4.4, z: 5.65, w: 4.4, d: 0.7 }, { x: 5.1, z: 5.65, w: 3.4, d: 0.7 },
  { x: -11.2, z: 6.2, w: 0.7, d: 0.7 }, { x: -17.8, z: 7.0, w: 0.7, d: 0.7 }, { x: -10.6, z: 0.6, w: 0.7, d: 0.7 }, { x: 21.5, z: 8.2, w: 0.7, d: 0.7 }, { x: 21.8, z: -1.6, w: 0.7, d: 0.7 }, { x: 14.6, z: 9.4, w: 0.7, d: 0.7 },
  { x: 3.2, z: 11.2, w: 0.35, d: 0.35 }, { x: -3.4, z: 11.2, w: 0.35, d: 0.35 }, { x: -11, z: 11.2, w: 0.35, d: 0.35 }, { x: 11, z: 11.2, w: 0.35, d: 0.35 },
];

const T = 0.25;
export type Side = 'n' | 's' | 'e' | 'w';
export const wallsOf = (r: Room): (Rect & { side: Side })[] => {
  const mid = (r.minX + r.maxX) / 2, w = r.maxX - r.minX;
  return [
    { side: 'n', x: mid, z: r.minZ - T / 2, w: w + T * 2, d: T },
    { side: 'w', x: r.minX - T / 2, z: 0, w: T, d: 10 },
    { side: 'e', x: r.maxX + T / 2, z: 0, w: T, d: 10 },
    { side: 's', x: (r.minX - T + DOOR.x - DOOR.width / 2) / 2, z: r.maxZ + T / 2, w: DOOR.x - DOOR.width / 2 - r.minX + T, d: T },
    { side: 's', x: (r.maxX + T + DOOR.x + DOOR.width / 2) / 2, z: r.maxZ + T / 2, w: r.maxX + T - DOOR.x - DOOR.width / 2, d: T },
  ];
};

export interface Box extends Rect { h: number }
/** Room for a turned rectangle, as an upright one. */
export function footprint(i: Pick<PlacedItem, 'kind' | 'x' | 'z' | 'turn' | 's'>): Rect {
  const f = FURNITURE_BY_ID.get(i.kind)!;
  const c = Math.abs(Math.cos(i.turn)), s = Math.abs(Math.sin(i.turn));
  return { x: i.x, z: i.z, w: (f.w * c + f.d * s) * i.s, d: (f.w * s + f.d * c) * i.s };
}
type Placing = Pick<GameState, 'furniture' | 'shop'>;
const standing = (s: Placing) => s.furniture.filter((i) => !i.boxed && FURNITURE_BY_ID.get(i.kind)?.kind === 'solid');
export const furnitureBoxes = (s: Placing): Box[] => standing(s).map((i) => ({ ...footprint(i), h: FURNITURE_BY_ID.get(i.kind)!.h * i.s }));
export const fixedBoxes = (level: number): Box[] => [
  ...STATIONS.map((x) => ({ x: x.x, z: x.z, w: x.w, d: x.d, h: x.h })), ...FIXED.map((p) => ({ ...p, h: 0.8 })), ...wallsOf(roomOf(level)).map((w) => ({ ...w, h: WALL_H })),
];

export function seatsOf(s: Placing): Seat[] {
  return s.furniture.filter((i) => !i.boxed).flatMap((i) => (FURNITURE_BY_ID.get(i.kind)?.seats ?? []).map((off) => ({
    x: i.x + Math.cos(i.turn) * off * i.s, z: i.z - Math.sin(i.turn) * off * i.s, face: i.turn,
  })));
}
const SPAWNS = [{ x: -19, z: LANE_Z }, { x: 20, z: LANE_Z }];
const QUEUE = [0.85, 1.6, 2.35, 3.1, 3.85].map((z) => ({ x: -2.0, z }));
const BROWSE = [{ x: 0.5, z: 0.95 }, { x: 1.6, z: 0.95 }, { x: 2.8, z: 0.95 }];
const WAITING = [{ x: -4.4, z: 1.15 }, { x: -5.4, z: 1.15 }, { x: -6.3, z: 1.15 }];
const OUTSIDE_DOOR = { x: 0, z: 5.9 };

export function shopLayout(s: Placing): ShopLayout {
  return {
    bounds: YARD,
    // Seats don't block: guests have to reach them. The kitchen is closed off with invisible ropes.
    obstacles: [
      ...fixedBoxes(s.shop.level), ...standing(s).filter((i) => !FURNITURE_BY_ID.get(i.kind)!.seats).map(footprint),
      { x: -5.7, z: 0, w: 2.8, d: 0.75 }, { x: 5.5, z: 0, w: 3.4, d: 0.75 }, ...(s.shop.level > 1 ? [{ x: 7.1, z: -2.6, w: 0.3, d: 5.2 }] : []),
    ],
    spawns: SPAWNS, door: OUTSIDE_DOOR, browse: BROWSE, queue: QUEUE, waiting: WAITING, cakes: CAKE_DOORS, seats: seatsOf(s),
  };
}

const overlaps = (a: Rect, b: Rect, gap = 0) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + gap;

/** Turned rectangles, tested properly, so a chair can tuck in beside a diagonal table. */
function cross(a: PlacedItem, b: PlacedItem): boolean {
  const corners = (i: PlacedItem) => { const f = FURNITURE_BY_ID.get(i.kind)!, c = Math.cos(i.turn), s = Math.sin(i.turn), w = (f.w * i.s) / 2 - 0.02, d = (f.d * i.s) / 2 - 0.02; return [[w, d], [-w, d], [-w, -d], [w, -d]].map(([x, z]) => [i.x + x! * c + z! * s, i.z - x! * s + z! * c] as const); };
  const A = corners(a), B = corners(b);
  for (const t of [a.turn, a.turn + Math.PI / 2, b.turn, b.turn + Math.PI / 2]) {
    const ax = Math.cos(t), az = -Math.sin(t), on = (c: readonly (readonly [number, number])[]) => c.map(([x, z]) => x * ax + z * az);
    const p = on(A), q = on(B);
    if (Math.max(...p) <= Math.min(...q) || Math.max(...q) <= Math.min(...p)) return false;
  }
  return true;
}

/** Why something can't stand here, or null when it can. */
export function placeProblem(s: Placing, item: PlacedItem): string | null {
  const f = FURNITURE_BY_ID.get(item.kind);
  if (!f) return 'unknown_furniture';
  const r = roomOf(s.shop.level), box = footprint(item);
  const within = (m: Room, pad: number) => box.x - box.w / 2 >= m.minX + pad && box.x + box.w / 2 <= m.maxX - pad && box.z - box.d / 2 >= m.minZ + pad && box.z + box.d / 2 <= m.maxZ - pad;
  if (f.kind === 'wall') return onWall(r, item) ? null : 'needs_wall';
  const inside = within(r, 0), outside = within({ ...YARD, maxZ: LANE_Z - 1.2 }, 0.3) && !overlaps(box, { x: (r.minX + r.maxX) / 2, z: 0, w: r.maxX - r.minX + 0.5, d: 10.5 });
  if (!inside && !outside) return 'place_outside';
  if (f.kind === 'flat') return null;
  if (fixedBoxes(s.shop.level).some((b) => overlaps(box, b))) return 'place_blocked';
  if (s.furniture.some((o) => o.id !== item.id && !o.boxed && FURNITURE_BY_ID.get(o.kind)?.kind === 'solid' && overlaps(box, footprint(o)) && cross(item, o))) return 'place_blocked';
  if (!f.seats && !reachable({ shop: s.shop, furniture: [...s.furniture.filter((o) => o.id !== item.id), item] })) return 'blocks_way';
  return null;
}
/** Guests must still be able to get in, look at the shelves and reach the till. */
export function reachable(s: Placing): boolean {
  const l = shopLayout(s), grid = new NavGrid(l.bounds, l.obstacles);
  return [...l.browse, ...l.queue, ...l.waiting, ...l.cakes].every((p) => !grid.isBlocked(p) && grid.find(OUTSIDE_DOOR, p) !== null) && l.spawns.every((p) => grid.find(p, OUTSIDE_DOOR) !== null);
}
/** Snaps a wall item to the nearest wall, facing into the room. */
export function snapToWall(level: number, x: number, z: number): { x: number; z: number; turn: number } {
  const r = roomOf(level), c = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  const options = [{ d: Math.abs(z - r.minZ), x: c(x, r.minX, r.maxX), z: r.minZ, turn: 0 }, { d: Math.abs(x - r.minX), x: r.minX, z: c(z, r.minZ, r.maxZ), turn: Math.PI / 2 }, { d: Math.abs(x - r.maxX), x: r.maxX, z: c(z, r.minZ, r.maxZ), turn: -Math.PI / 2 }, { d: Math.abs(z - r.maxZ), x: c(x, r.minX, r.maxX), z: r.maxZ, turn: Math.PI }];
  const { d: _d, ...best } = options.sort((a, b) => a.d - b.d)[0]!;
  return best;
}
const onWall = (r: Room, i: PlacedItem) => i.y >= 0.4 && i.y <= WALL_H - 0.1 && [Math.abs(i.z - r.minZ), Math.abs(i.x - r.minX), Math.abs(i.x - r.maxX), Math.abs(i.z - r.maxZ)].some((d) => d < 0.02) && i.x >= r.minX - 0.01 && i.x <= r.maxX + 0.01 && i.z >= r.minZ - 0.01 && i.z <= r.maxZ + 0.01;

export const START = { x: 0.6, z: -1.05 };
