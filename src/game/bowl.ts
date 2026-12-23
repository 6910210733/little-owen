import { ingredient } from '../core/data/ingredients';
import type { Pour } from './assets/ingredientModels';

/**
 * Where things lie in the mixing bowl. The bowl is a squashed half ball; everything in it is worked
 * out from that same curve, so nothing can come through the sides however much is poured in.
 */
export const BOWL = { r: 0.285, deep: 0.248, y: 0.272, rim: 0.235 };
/** Height of the bowl's inside, this far from the middle. */
export const innerY = (r: number) => BOWL.y - BOWL.deep * Math.sqrt(Math.max(0, 1 - (r / BOWL.r) ** 2));
/** How wide the bowl is inside, at a height. */
export const widthAt = (y: number) => BOWL.r * Math.sqrt(Math.max(0, 1 - Math.min(1, (BOWL.y - y) / BOWL.deep) ** 2));
const FLOOR = innerY(0);

export interface Heap { i: number; x: number; z: number; tall: number; wide: number }
export interface Fill { heaps: Heap[]; /** Surface of whatever liquid there is; 0 for none. */ wet: number; /** Surface once everything is stirred together. */ level: number; mixed: number; angle: number }
interface Pouring { mode: string; lines: { id: string; qty: number }[]; amounts: Record<string, number>; angle: number; progress: number }

/** Each ingredient has its own spot in the bowl, on the side its container is poured from. */
export function spotFor(i: number, n: number): { x: number; z: number } {
  const row = Math.floor(i / 2), rows = Math.ceil(n / 2), side = i % 2 === 0 ? -1 : 1;
  return n === 1 ? { x: 0, z: 0 } : { x: side * (0.052 + (row % 2) * 0.022), z: rows === 1 ? 0 : -0.085 + (row * 0.17) / (rows - 1) };
}
const rise = (share: number) => 0.15 * Math.min(1.5, share) ** 0.6;
export function fillOf(c: Pouring, kind: (id: string) => Pour): Fill {
  const all = c.lines.reduce((n, l) => n + l.qty * ingredient(l.id).grams, 0) || 1, heaps: Heap[] = [];
  let wet = 0, any = 0;
  c.lines.forEach((l, i) => {
    const g = (c.amounts[l.id] ?? 0) * ingredient(l.id).grams, share = g / all;
    any += g;
    if (kind(l.id) === 'liquid') wet += g;
    if (kind(l.id) === 'powder' && share > 0.0005) { const s = Math.cbrt(share); heaps.push({ i, ...spotFor(i, c.lines.length), tall: 0.03 + 0.19 * s, wide: 0.03 + 0.092 * s }); }
  });
  return { heaps, wet: wet ? FLOOR + 0.006 + rise(wet / all) : 0, level: FLOOR + rise(any / all), mixed: c.mode === 'measure' ? 0 : Math.min(1, Math.max(0, c.progress)), angle: c.angle };
}
/** Top of the powders at a point, and which one it is. Below the bowl's own surface where there's nothing. */
export function heapAt(f: Fill, x: number, z: number): { y: number; i: number } {
  let y = -1, i = f.heaps[0]?.i ?? 0;
  for (const h of f.heaps) {
    const foot = innerY(Math.hypot(h.x, h.z)), v = foot + h.tall * Math.exp(-((x - h.x) ** 2 + (z - h.z) ** 2) / (2 * h.wide ** 2)) - 0.004;
    if (v > y) { y = v; i = h.i; }
  }
  return { y: Math.min(BOWL.rim, y), i };
}
/** The surface you see: heaps while measuring, sinking into a smooth, rippled batter as it's stirred. */
export function surfaceAt(f: Fill, x: number, z: number): { y: number; i: number } {
  const h = heapAt(f, x, z), k = Math.min(1, f.mixed * 1.5);
  if (!k) return h;
  const r = Math.hypot(x, z), ripple = 0.0045 * Math.sin(Math.atan2(z, x) * 2 + r * 42 + f.angle * 1.4) * k;
  return { y: Math.min(BOWL.rim, Math.max(h.y, f.wet, innerY(r)) * (1 - k) + (f.level + ripple) * k), i: h.i };
}
/** Pieces (butter, berries, eggs) rest on whatever is underneath them, clear of the sides. */
export function pieceAt(f: Fill, i: number, n: number, k: number, size: number, spread: number): [number, number, number] {
  const c = spotFor(i, n), a = k * 2.4 + i, d = spread * Math.sqrt(k);
  let x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
  const turn = f.mixed ? -f.angle * 0.55 : 0, cos = Math.cos(turn), sin = Math.sin(turn);
  [x, z] = [x * cos - z * sin, x * sin + z * cos];
  const under = () => Math.max(surfaceAt(f, x, z).y, f.wet, innerY(Math.hypot(x, z)));
  let y = Math.min(BOWL.rim - size, under() + size * 0.55 + Math.floor(k / 5) * size * 0.35);
  // Anything that would touch the side slides in and up instead.
  const r = Math.hypot(x, z), most = Math.max(0.01, widthAt(y) - size);
  if (r > most) { x *= most / r; z *= most / r; }
  y = Math.max(y, innerY(Math.min(BOWL.r, Math.hypot(x, z) + size * 0.8)) + size * 0.35);
  return [x, y, z];
}
