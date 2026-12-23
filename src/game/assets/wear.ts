import * as THREE from 'three';
import type { Look } from '../../core/schema';
import { ball, box, cone, custom, cyl, pill, ring, slab, type Part, type V3 } from './build';

/**
 * Shapes for everything you can wear. Head pieces are measured from the neck: the head is a ball of
 * radius 0.3 around y = 0.27, eyes at y = 0.255, and hair reaches about y = 0.6. Body pieces are
 * measured from the hips, with the neck at y = 0.4.
 */
export const CREAM = '#fffaf2', GOLD = '#ffd97d', LEAF = '#79c29b', INK = '#3a2c2a', BLUSH = '#ff9fb0';
/** Lighter (up to 1) or darker (down to -1). */
export const shade = (c: string, k: number) => `#${new THREE.Color(c).lerp(new THREE.Color(k > 0 ? '#ffffff' : '#2e1a1a'), Math.abs(k)).getHexString()}`;
const two = <T,>(f: (k: 1 | -1) => T[]): T[] => [...f(-1), ...f(1)];
const times = <T,>(n: number, f: (i: number) => T | T[]): T[] => Array.from({ length: n }, (_, i) => f(i)).flat() as T[];

/** A cap of a sphere sitting on the head, tipped forwards or back. */
const shell = (r: number, theta: number, tilt: number, c: string, scale: V3 = [1.05, 1, 1.04], y = 0.27): Part => custom(() => new THREE.SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, theta), 0, y, -0.012, c, [tilt, 0, 0], scale);
const flat = (draw: (s: THREE.Shape) => void, depth: number) => () => { const s = new THREE.Shape(); draw(s); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: depth * 0.35, bevelThickness: depth * 0.35, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -depth / 2); };
const star = (r: number, d = r * 0.35) => flat((s) => { for (let i = 0; i <= 10; i++) { const a = (i * Math.PI) / 5 + Math.PI / 2, k = i % 2 ? r * 0.5 : r; if (i) s.lineTo(Math.cos(a) * k, Math.sin(a) * k); else s.moveTo(Math.cos(a) * k, Math.sin(a) * k); } }, d);
const heart = (r: number, d = r * 0.35) => flat((s) => { s.moveTo(0, -r * 0.9); s.bezierCurveTo(-r * 1.5, 0, -r * 0.9, r * 1.15, 0, r * 0.45); s.bezierCurveTo(r * 0.9, r * 1.15, r * 1.5, 0, 0, -r * 0.9); }, d);
const bloom = (x: number, y: number, z: number, c: string, r = 0.03, rot?: V3): Part[] => {
  const e = new THREE.Euler(...(rot ?? [0, 0, 0]));
  const at = (dx: number, dy: number, dz: number): V3 => { const v = new THREE.Vector3(dx, dy, dz).applyEuler(e); return [x + v.x, y + v.y, z + v.z]; };
  return [...times(5, (i) => { const [a, b, d] = at(Math.cos(i * 1.257) * r, Math.sin(i * 1.257) * r, 0); return ball(r * 0.78, a, b, d, c, [1, 1, 0.6], rot, 7); }), ((p: V3) => ball(r * 0.62, p[0], p[1], p[2], c === GOLD ? '#a8714b' : GOLD, undefined, undefined, 7))(at(0, 0, r * 0.45))];
};
const knot = (x: number, y: number, z: number, c: string, s = 1, rot: V3 = [0, 0, 0]): Part[] => [cone(0.08 * s, 0.15 * s, x - 0.07 * s, y, z, c, [rot[0], rot[1], -Math.PI / 2], 10), cone(0.08 * s, 0.15 * s, x + 0.07 * s, y, z, c, [rot[0], rot[1], Math.PI / 2], 10), ball(0.036 * s, x, y, z + 0.012 * s, shade(c, 0.3), undefined, undefined, 8)];
/** How far forward the face is at a point. */
const fz = (x: number, y: number) => 0.3 * Math.sqrt(Math.max(0, 1 - (x / 0.315) ** 2 - ((y - 0.27) / 0.285) ** 2));

/** Hats that sit over the crown, so buns and curls tuck away underneath. */
export const COVERS = new Set(['chef', 'beret', 'cap', 'bucket', 'straw', 'beanie', 'kerchief', 'frog', 'mushroom', 'berry', 'witch', 'santa']);

export function hairParts(style: string, c: string, under: boolean): Part[] {
  const cap = shell(0.322, 1.72, -0.5, c), d = shade(c, -0.12);
  // Under a hat the fringe lies flat and peeks out below the brim.
  const tucked = times(7, (i) => { const a = (i - 3) * 0.29; return ball(0.062, Math.sin(a) * 0.285, 0.392 - Math.abs(i - 3) * 0.012, Math.cos(a) * 0.256, c, [0.95, 1.05, 0.5], [0.1, a, (i - 3) * 0.12], 9); });
  const fringe = under ? tucked : [ball(0.13, -0.15, 0.45, 0.2, c, [1.15, 0.62, 0.62], [0.35, 0, 0.42]), ball(0.13, 0.05, 0.475, 0.215, c, [1.25, 0.55, 0.6], [0.4, 0, -0.12]), ball(0.11, 0.2, 0.43, 0.185, c, [1, 0.7, 0.6], [0.3, 0, -0.6])];
  const straight = under ? tucked : [...times(7, (i) => { const a = (i - 3) * 0.27; return ball(0.075, Math.sin(a) * 0.29, 0.415, Math.cos(a) * 0.262, c, [0.85, 1.35, 0.55], [0.1, a, 0], 10); })];
  const side = (x: number, y: number, s: [number, number, number]) => ball(0.11, x, y, 0.06, c, s);
  const top = (parts: Part[]) => (under ? [] : parts);
  const small = [side(-0.31, 0.24, [0.4, 1, 0.6]), side(0.31, 0.24, [0.4, 1, 0.6])];
  // Short back and sides: a neat cap that leaves the nape and ears clear.
  const crop = shell(0.317, 1.56, -0.46, c), stubbly = `#${new THREE.Color(c).lerp(new THREE.Color('#cf9b78'), 0.42).getHexString()}`, faded = shell(0.309, 1.5, -0.44, stubbly);
  const sides = (h: number) => two((k) => [ball(0.07, k * 0.302, 0.315, 0.075, c, [0.42, h, 0.75], undefined, 10)]);
  switch (style) {
    case 'bald': return [];
    case 'curtain': return [crop, ...(under ? tucked : [...two((k) => [ball(0.13, k * 0.12, 0.485, 0.2, c, [1.15, 0.5, 0.62], [0.4, k * 0.35, k * -0.5]), ball(0.085, k * 0.235, 0.4, 0.165, c, [0.62, 1.25, 0.62], [0.1, k * 0.7, k * 0.12])]), ball(0.15, 0, 0.56, 0.02, c, [1.35, 0.5, 1.1])]), ...sides(0.95)];
    case 'twoblock': return [faded, ...(under ? tucked : [...times(6, (i) => ball(0.088, -0.2 + i * 0.08, 0.435 + (i % 2) * 0.014, 0.232 - Math.abs(i - 2.5) * 0.022, c, [0.95, 0.95, 0.55], [0.25, 0, (i - 2.5) * 0.1], 11)), ball(0.27, 0, 0.44, -0.01, c, [1.12, 0.68, 1.08])])];
    case 'undercut': return [faded, ...(under ? tucked : [ball(0.25, 0.02, 0.485, -0.03, c, [0.98, 0.56, 1.08]), ...times(4, (i) => ball(0.105, -0.115 + i * 0.075, 0.51 + i * 0.012, 0.19 - i * 0.012, c, [0.95, 0.72, 0.8], [0.5, 0, -0.35], 12))])];
    case 'quiff': return [faded, ...(under ? tucked : [ball(0.24, 0, 0.49, -0.05, c, [1, 0.55, 1.05]), ...times(5, (i) => pill(0.058, 0.12, -0.14 + i * 0.07, 0.56 - Math.abs(i - 2) * 0.014, 0.165 - Math.abs(i - 2) * 0.016, i % 2 ? shade(c, -0.12) : c, [-0.55, 0, (i - 2) * -0.12]))])];
    case 'parted': return [crop, ...(under ? tucked : [ball(0.16, 0.075, 0.49, 0.175, c, [1.35, 0.5, 0.68], [0.42, 0, -0.26]), ball(0.075, -0.19, 0.465, 0.17, c, [1, 0.7, 0.7], [0.3, 0, 0.55]), ball(0.17, 0.05, 0.57, 0.02, c, [1.2, 0.42, 1.2])]), ...sides(0.8)];
    case 'slick': return [crop, ...(under ? tucked : times(7, (i) => custom(() => new THREE.TorusGeometry(0.318 - Math.abs(i - 3) * 0.014, 0.036, 8, 18, 1.75), (i - 3) * 0.066, 0.258, -0.005, i % 2 ? shade(c, -0.14) : c, [0, -Math.PI / 2, 0.72]))), ...sides(0.7)];
    case 'messy': return [crop, ...(under ? tucked : [...times(6, (i) => cone(0.07, 0.17, -0.19 + i * 0.077, 0.455 + (i % 2) * 0.022, 0.215 - Math.abs(i - 2.5) * 0.024, c, [2.5, 0, (i % 2 ? 0.5 : -0.35)], 8)), ...times(8, (i) => { const a = i * 2.4, q = 0.06 + (i / 8) * 0.16; return ball(0.09, Math.cos(a) * q, 0.575 - q * 0.3, Math.sin(a) * q - 0.03, c, [1.2, 0.7, 0.8], [Math.sin(a) * 0.6, a, Math.cos(a) * -0.6], 10); })]), ...sides(0.9)];
    case 'buzz': return [custom(() => new THREE.SphereGeometry(0.309, 26, 14, 0, Math.PI * 2, 0, 1.4), 0, 0.27, -0.008, stubbly, [-0.42, 0, 0], [1.05, 0.97, 1.02])];
    case 'mullet': return [cap, ...fringe, ball(0.2, 0, 0.08, -0.21, c, [1.15, 1.05, 0.62]), ...times(5, (i) => cone(0.05, 0.14, -0.14 + i * 0.07, -0.075, -0.225, c, [Math.PI + 0.25, 0, (i - 2) * 0.12], 8)), ...sides(0.9)];
    case 'manbun': return [faded, ...(under ? tucked : [ball(0.265, 0, 0.43, -0.025, c, [1.08, 0.66, 1.06]), ball(0.095, 0, 0.56, -0.23, c), ring(0.055, 0.018, 0, 0.525, -0.18, d, [0.9, 0, 0])])];
    case 'long': return [cap, ...fringe, ball(0.3, 0, 0.12, -0.13, c, [1.04, 1.3, 0.62]), side(-0.3, 0.16, [0.6, 1.9, 0.9]), side(0.3, 0.16, [0.6, 1.9, 0.9])];
    case 'hime': return [cap, ...straight, ball(0.3, 0, 0.1, -0.14, c, [1.05, 1.4, 0.6]), ...two((k) => [box(0.1, 0.34, 0.12, k * 0.3, 0.16, 0.08, c, 0.045), ball(0.03, k * 0.3, 0.0, 0.08, d, undefined, undefined, 8)])];
    case 'wavy': return [cap, ...fringe, ball(0.29, 0, 0.12, -0.13, c, [1.02, 1.2, 0.6]), ...two((k) => times(4, (i) => ball(0.1 - i * 0.008, k * (0.31 + (i % 2) * 0.035), 0.3 - i * 0.115, 0.03 - i * 0.012, c, [0.85, 0.85, 0.95], undefined, 10))), ...times(5, (i) => ball(0.1, -0.2 + i * 0.1, -0.16 + (i % 2) * 0.05, -0.2, c, undefined, undefined, 10))];
    case 'short': return [cap, ...fringe, ...top([ball(0.09, -0.05, 0.6, 0.03, c, [1.2, 0.7, 1])]), side(-0.3, 0.3, [0.5, 0.8, 0.9]), side(0.3, 0.3, [0.5, 0.8, 0.9])];
    case 'pixie': return [cap, ...(under ? tucked : [ball(0.15, 0.09, 0.47, 0.2, c, [1.5, 0.55, 0.62], [0.36, 0, -0.34]), ball(0.09, -0.17, 0.46, 0.19, c, [1, 0.7, 0.6], [0.3, 0, 0.5])]), ...two((k) => [cone(0.055, 0.17, k * 0.3, 0.24, 0.1, c, [Math.PI, 0, k * 0.1], 8)]), ball(0.17, 0, 0.13, -0.2, c, [1.2, 0.8, 0.7])];
    case 'spiky': return [cap, ...(under ? tucked : times(5, (i) => cone(0.075, 0.17, -0.18 + i * 0.09, 0.47 - Math.abs(i - 2) * 0.02, 0.22 - Math.abs(i - 2) * 0.025, c, [2.35, 0, (i - 2) * -0.22], 8))), ...top(times(9, (i) => { const a = i * 2.4, r = 0.07 + (i / 9) * 0.17; return cone(0.085, 0.22, Math.cos(a) * r, 0.62 - r * 0.35, Math.sin(a) * r - 0.05, c, [Math.sin(a) * r * 2.6 - 0.1, 0, -Math.cos(a) * r * 2.6], 8); })), ...small];
    case 'curly': return [cap, ...times(15, (i) => { const a = i * 2.4, y = 0.36 + (i / 15) * 0.27; if (under && y > 0.4) return []; const r = Math.sqrt(Math.max(0, 0.34 ** 2 - (y - 0.27) ** 2)); const z = Math.sin(a) * r; return ball(0.1, Math.cos(a) * r, y + (z > 0.12 ? 0.07 : 0), z * (z > 0 ? 0.75 : 1) - 0.02, c, undefined, undefined, 10); }), side(-0.31, 0.26, [0.9, 0.9, 1]), side(0.31, 0.26, [0.9, 0.9, 1])];
    case 'afro': return under ? [cap, ...fringe, ball(0.34, 0, 0.27, -0.12, c, [1.2, 0.85, 0.85]), ...two((k) => [ball(0.13, k * 0.33, 0.3, -0.02, c)])] : [ball(0.44, 0, 0.42, -0.13, c, [1.02, 0.92, 0.9]), ...times(9, (i) => { const a = (i - 4) * 0.36; return ball(0.09, Math.sin(a) * 0.33, 0.5 - Math.abs(i - 4) * 0.035, Math.cos(a) * 0.23, c, undefined, undefined, 10); })];
    case 'bun': return [cap, ...fringe, ...(under ? [ball(0.11, 0, 0.16, -0.32, c)] : [ball(0.14, 0, 0.63, -0.06, c), ring(0.09, 0.022, 0, 0.545, -0.05, '#ee6f86', [Math.PI / 2, 0, 0])]), side(-0.31, 0.22, [0.4, 1.1, 0.6]), side(0.31, 0.22, [0.4, 1.1, 0.6])];
    case 'buns': return [cap, ...fringe, ...two((k) => (under ? [ball(0.11, k * 0.27, 0.13, -0.2, c)] : [ball(0.125, k * 0.22, 0.56, -0.05, c), ring(0.075, 0.018, k * 0.18, 0.49, -0.045, '#ee6f86', [Math.PI / 2, 0, k * -0.5])])), ...small];
    case 'pony': return [cap, ...fringe, ball(0.12, 0, 0.44, -0.35, c), ball(0.13, 0, 0.24, -0.41, c, [0.85, 1.5, 0.8], [0.25, 0, 0]), ring(0.075, 0.024, 0, 0.44, -0.3, GOLD, [0.2, 0, 0]), ...small];
    case 'side': return [cap, ...fringe, ball(0.1, 0.31, 0.4, -0.1, c), ball(0.115, 0.39, 0.22, -0.06, c, [0.85, 1.7, 0.85], [0, 0, 0.18]), ball(0.07, 0.4, 0.04, -0.03, c, [0.8, 1.3, 0.8]), ring(0.062, 0.022, 0.285, 0.42, -0.1, '#ee6f86', [0, 0.4, 0]), side(-0.31, 0.24, [0.4, 1, 0.6])];
    case 'twin': return [cap, ...fringe, ...two((k) => [ball(0.1, k * 0.34, 0.41, -0.08, c), ball(0.12, k * 0.43, 0.23, -0.08, c, [0.82, 1.7, 0.85], [0, 0, k * 0.22]), ball(0.07, k * 0.46, 0.04, -0.07, c, [0.8, 1.2, 0.8]), ring(0.06, 0.022, k * 0.305, 0.42, -0.08, GOLD, [0, k * 1.2, 0])])];
    case 'braids': return [cap, ...fringe, ...two((k) => [...times(5, (i) => ball(0.066 - i * 0.004, k * (0.31 - i * 0.006), 0.17 - i * 0.075, 0.06 + i * 0.024, i % 2 ? d : c, [1.05, 0.85, 1], [0, 0, (i % 2 ? 1 : -1) * 0.4], 9)), ring(0.036, 0.014, k * 0.285, -0.175, 0.18, '#ee6f86', [Math.PI / 2, 0, 0]), ball(0.04, k * 0.285, -0.215, 0.185, c, [0.9, 1.3, 0.9], undefined, 8)])];
    default: return [cap, ...fringe, ball(0.27, 0, 0.17, -0.1, c, [1.12, 0.86, 0.8]), side(-0.295, 0.19, [0.75, 1.5, 1.2]), side(0.295, 0.19, [0.75, 1.5, 1.2])];
  }
}

/** The thin band animal ears are fixed to. */
const band = (c: string) => ring(0.332, 0.014, 0, 0.27, -0.02, c, [0, 0, 0], Math.PI, 26);
export function hatParts(style: string, c: string): Part[] {
  const d = shade(c, -0.18), l = shade(c, 0.45);
  switch (style) {
    case 'chef': { const w = c === '#fffaf0' ? CREAM : c; return [cyl(0.215, 0.22, 0.12, 0, 0.6, -0.04, w, [-0.16, 0, 0], 24), ring(0.218, 0.014, 0, 0.56, -0.033, w === CREAM ? '#ffb9c9' : l, [Math.PI / 2 - 0.16, 0, 0]), ...times(6, (i) => ball(0.13, Math.cos(i * 1.047) * 0.135, 0.73, Math.sin(i * 1.047) * 0.135 - 0.06, w, [1, 0.9, 1], undefined, 12)), ball(0.17, 0, 0.78, -0.065, w, [1, 0.75, 1], undefined, 14)]; }
    case 'beret': return [ball(0.27, 0.03, 0.57, -0.05, c, [1.08, 0.36, 1.02], [-0.15, 0, -0.14]), cyl(0.012, 0.012, 0.06, 0.05, 0.68, -0.06, c, undefined, 6)];
    case 'bow': return [cone(0.1, 0.18, 0.08, 0.59, 0.08, c, [0, 0, Math.PI / 2 + 2.84], 12), cone(0.1, 0.18, 0.28, 0.52, 0.06, c, [0, 0, -Math.PI / 2 - 2.84 + Math.PI * 2], 12), ball(0.045, 0.18, 0.555, 0.09, l, undefined, undefined, 10)];
    case 'cap': return [shell(0.347, 1.32, -0.12, c), ball(0.24, 0, 0.405, 0.3, d, [0.95, 0.12, 0.85], [0.12, 0, 0], 18), ball(0.026, 0, 0.615, -0.05, d, undefined, undefined, 8), ...bloom(0, 0.5, 0.28, CREAM, 0.024, [-0.6, 0, 0])];
    case 'bucket': return [cyl(0.225, 0.325, 0.23, 0, 0.545, -0.03, c, [-0.06, 0, 0], 26), cyl(0.325, 0.46, 0.1, 0, 0.42, -0.02, d, [-0.06, 0, 0], 26), ...bloom(0.16, 0.53, 0.235, CREAM, 0.032, [-0.35, 0.55, 0])];
    case 'straw': return [shell(0.345, 1.28, -0.1, '#edd193'), cyl(0.5, 0.51, 0.025, 0, 0.425, -0.02, '#e6c27f', [-0.1, 0, 0], 32), ring(0.318, 0.026, 0, 0.455, -0.026, c, [Math.PI / 2 - 0.1, 0, 0]), ...knot(0.2, 0.47, 0.25, c, 0.75, [0, 0.6, 0])];
    case 'beanie': return [shell(0.35, 1.3, -0.16, c), ring(0.33, 0.048, 0, 0.4, 0.005, l, [Math.PI / 2 - 0.16, 0, 0], Math.PI * 2, 28), ball(0.085, 0, 0.655, -0.06, l, undefined, undefined, 12)];
    case 'kerchief': return [shell(0.345, 1.36, -0.34, c), ...times(12, (i) => { const a = i * 2.4, r = 0.1 + (i / 12) * 0.2; const y = Math.sqrt(Math.max(0, 0.352 ** 2 - r * r)); return ball(0.018, Math.cos(a) * r * 1.05, 0.27 + y, Math.sin(a) * r - 0.06, CREAM, undefined, undefined, 6); }), ...knot(0, 0.2, -0.36, c, 0.95)];
    case 'cat': return [band(c), ...two((k) => [cone(0.1, 0.17, k * 0.2, 0.585, -0.02, c, [0, 0, k * -0.32], 4), cone(0.06, 0.11, k * 0.2, 0.575, 0.03, BLUSH, [0.1, 0, k * -0.32], 4)])];
    case 'bunny': return [band(c), ...two((k) => [ball(0.062, k * 0.11, 0.76, -0.03, c, [1, 2.9, 0.62], [0, 0, k * -0.16], 12), ball(0.036, k * 0.112, 0.755, 0.006, BLUSH, [1, 3.3, 0.45], [0, 0, k * -0.16], 10)])];
    case 'bear': return [band(c), ...two((k) => [ball(0.092, k * 0.23, 0.56, -0.02, c, [1, 1, 0.62], undefined, 12), ball(0.052, k * 0.23, 0.56, 0.035, shade(c, 0.5), [1, 1, 0.4], undefined, 10)])];
    case 'frog': return [shell(0.352, 1.34, -0.2, c), ...two((k) => [ball(0.092, k * 0.15, 0.62, 0.08, c, undefined, undefined, 12), ball(0.062, k * 0.15, 0.635, 0.125, '#ffffff', undefined, undefined, 10), ball(0.034, k * 0.15, 0.635, 0.172, INK, undefined, undefined, 8), ball(0.032, k * 0.2, 0.49, 0.265, BLUSH, [1, 0.6, 0.4], [0, k * 0.6, 0], 8)]), ring(0.06, 0.008, 0, 0.525, 0.268, shade(c, -0.45), [Math.PI - 0.7, 0, 0], Math.PI, 10)];
    case 'mushroom': return [custom(() => new THREE.SphereGeometry(0.44, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.44, -0.03, c, [-0.1, 0, 0], [1, 0.74, 1]), cyl(0.43, 0.3, 0.06, 0, 0.415, -0.025, '#fff0dc', [-0.1, 0, 0], 28), ...([[0, 0.74, 0.12, 0.062], [0.24, 0.64, 0.16, 0.052], [-0.23, 0.66, 0.14, 0.056], [0.1, 0.55, 0.36, 0.045], [-0.13, 0.54, 0.34, 0.04], [0.32, 0.55, -0.1, 0.05], [-0.34, 0.54, -0.08, 0.05], [0, 0.66, -0.28, 0.06]] as const).map(([x, y, z, r]) => ball(r, x, y, z, CREAM, [1, 0.8, 1], undefined, 9))];
    case 'berry': return [shell(0.352, 1.38, -0.18, c, [1.05, 1.06, 1.04]), ...times(17, (i) => { const a = i * 2.4, r = 0.13 + (i / 17) * 0.2, y = Math.sqrt(Math.max(0, 0.36 ** 2 - r * r)); return ball(0.012, Math.cos(a) * r * 1.04, 0.275 + y, Math.sin(a) * r - 0.05, '#ffe9a8', [0.8, 1.4, 0.8], undefined, 6); }), ...times(6, (i) => ball(0.075, Math.sin(i * 1.047) * 0.075, 0.635, Math.cos(i * 1.047) * 0.075 - 0.06, LEAF, [0.55, 0.22, 1.15], [0.25, i * 1.047, 0], 8)), cyl(0.014, 0.018, 0.09, 0, 0.69, -0.06, '#5a9a7c', [0.2, 0, 0], 6)];
    case 'flowers': return [ring(0.312, 0.018, 0, 0.475, -0.02, LEAF, [Math.PI / 2 - 0.2, 0, 0], Math.PI * 2, 26), ...times(9, (i) => { const a = i * 0.698; return bloom(Math.sin(a) * 0.32, 0.48 + Math.cos(a) * 0.055, Math.cos(a) * 0.31 - 0.02, [c, CREAM, l][i % 3]!, i % 3 === 0 ? 0.042 : 0.032, [0, a, 0]); })];
    case 'crown': return [custom(() => new THREE.CylinderGeometry(0.17, 0.15, 0.08, 20, 1, true), 0, 0.605, -0.03, GOLD), ...times(6, (i) => { const a = i * 1.047; return [cone(0.05, 0.1, Math.sin(a) * 0.165, 0.68, Math.cos(a) * 0.165 - 0.03, GOLD, undefined, 6), ball(0.022, Math.sin(a) * 0.17, 0.74, Math.cos(a) * 0.17 - 0.03, c, undefined, undefined, 8)]; }), ball(0.032, 0, 0.61, 0.13, c, [1, 1, 0.6], undefined, 10)];
    case 'sprout': return [cyl(0.012, 0.016, 0.13, 0, 0.63, -0.02, shade(c, -0.2), undefined, 6), ball(0.075, -0.065, 0.71, -0.02, c, [1, 0.3, 0.6], [0, 0, 0.45], 10), ball(0.075, 0.065, 0.715, -0.02, l, [1, 0.3, 0.6], [0, 0, -0.5], 10)];
    case 'halo': return [ring(0.2, 0.024, 0, 0.8, -0.04, c, [Math.PI / 2 - 0.2, 0, 0], Math.PI * 2, 30)];
    case 'witch': return [cyl(0.5, 0.51, 0.026, 0, 0.44, -0.02, c, [-0.1, 0, 0], 32), cyl(0.17, 0.3, 0.26, 0, 0.56, -0.04, c, [-0.12, 0, 0], 22), cyl(0.07, 0.17, 0.2, 0.02, 0.775, -0.08, c, [-0.25, 0, -0.12], 18), cone(0.07, 0.2, 0.08, 0.93, -0.13, c, [-0.4, 0, -0.75], 14), cyl(0.268, 0.288, 0.05, 0, 0.5, -0.03, GOLD, [-0.12, 0, 0], 22), box(0.08, 0.07, 0.02, 0, 0.505, 0.265, CREAM, 0.012, [-0.4, 0, 0])];
    case 'party': return [cone(0.14, 0.32, 0.07, 0.73, -0.02, c, [0, 0, -0.18], 20), ...[0.03, 0.11, 0.19].map((y) => ring(0.125 - y * 0.42, 0.011, 0.045 + y * 0.18, 0.6 + y, -0.02, '#ee6f86', [Math.PI / 2, 0.18, 0])), ball(0.05, 0.1, 0.895, -0.02, CREAM, undefined, undefined, 10)];
    case 'santa': return [shell(0.346, 1.3, -0.14, c), cone(0.24, 0.3, 0.08, 0.66, -0.06, c, [-0.1, 0, -0.5], 18), ball(0.1, 0.23, 0.72, -0.07, c, [1.2, 0.7, 0.8], [0, 0, -0.9], 10), ring(0.332, 0.05, 0, 0.415, 0.0, CREAM, [Math.PI / 2 - 0.14, 0, 0], Math.PI * 2, 26), ball(0.072, 0.34, 0.64, -0.06, CREAM, undefined, undefined, 12)];
    case 'headphones': return [ring(0.355, 0.024, 0, 0.27, -0.02, shade(c, -0.1), [0, 0, 0], Math.PI, 26), ...two((k) => [cyl(0.1, 0.1, 0.07, k * 0.35, 0.25, -0.01, c, [0, 0, Math.PI / 2], 18), cyl(0.075, 0.075, 0.08, k * 0.36, 0.25, -0.01, l, [0, 0, Math.PI / 2], 16)])];
    default: return [];
  }
}

export function clipParts(style: string, c: string): Part[] {
  const at: V3 = [0.215, 0.425, 0.232], turn: V3 = [-0.35, 0.65, 0];
  switch (style) {
    case 'pins': return [pill(0.013, 0.09, 0.205, 0.44, 0.25, c, [0, 0.5, 1.1]), pill(0.013, 0.09, 0.23, 0.395, 0.245, shade(c, -0.15), [0, 0.5, 1.1])];
    case 'ribbon': return knot(...at, c, 0.72, turn);
    case 'flower': return bloom(...at, c, 0.045, turn);
    case 'star': return [custom(star(0.07), ...at, c, turn)];
    case 'berry': return [ball(0.052, at[0], at[1] - 0.01, at[2], c, [0.95, 1.1, 0.7], turn, 10), ...times(4, (i) => ball(0.026, at[0] + Math.cos(i * 1.57) * 0.026, at[1] + 0.045, at[2] + Math.sin(i * 1.57) * 0.02, LEAF, [1, 0.4, 1], undefined, 6))];
    case 'cherry': return [ball(0.036, 0.19, 0.4, 0.262, c, undefined, undefined, 10), ball(0.036, 0.26, 0.385, 0.222, c, undefined, undefined, 10), pill(0.006, 0.07, 0.205, 0.45, 0.25, '#5a9a7c', [0, 0, -0.4]), pill(0.006, 0.07, 0.24, 0.44, 0.235, '#5a9a7c', [0, 0, 0.35]), ball(0.034, 0.23, 0.488, 0.235, LEAF, [1.2, 0.35, 0.7], [0, 0, 0.3], 8)];
    default: return [];
  }
}

export function glassesParts(style: string, c: string): Part[] {
  const arms = two((k) => [slab(0.012, 0.014, 0.27, k * 0.262, 0.262, 0.155, c, [0, k * -0.42, 0])]), bridge = pill(0.008, 0.05, 0, 0.262, 0.312, c, [0, 0, Math.PI / 2]);
  const lens = (f: (k: 1 | -1, x: number, z: number, rot: V3) => Part[]) => [...two((k) => f(k, k * 0.122, 0.302, [0, k * 0.32, 0])), bridge, ...arms];
  switch (style) {
    case 'round': return lens((_k, x, z, r) => [ring(0.082, 0.01, x, 0.255, z, c, r, Math.PI * 2, 24)]);
    case 'square': return lens((_k, x, z, r) => [custom(() => new THREE.TorusGeometry(0.095, 0.011, 6, 4).rotateZ(Math.PI / 4), x, 0.255, z, c, r, [1.05, 0.88, 1])]);
    case 'sun': return lens((k, x, z, r) => [ball(0.085, x, 0.255, z, c, [1.08, 0.86, 0.22], r, 18), ball(0.024, x - 0.03, 0.285, z + 0.018 - k * 0.006, '#ffffff', [1.4, 0.6, 0.3], [0, k * 0.32, 0.5], 8)]);
    case 'heart': return lens((_k, x, z, r) => [custom(heart(0.09, 0.02), x, 0.258, z, c, r)]);
    case 'star': return lens((_k, x, z, r) => [custom(star(0.105, 0.02), x, 0.258, z, c, r)]);
    case 'monocle': return [ring(0.08, 0.011, 0.122, 0.255, 0.302, c, [0, 0.32, 0], Math.PI * 2, 24), ...times(7, (i) => ball(0.009, 0.2 + i * 0.012, 0.2 - i * 0.03, 0.265 - i * 0.018, c, undefined, undefined, 6))];
    default: return [];
  }
}

/** Hair that falls over the ears; earrings then hang outside it. */
const OVER_EARS = new Set(['bob', 'long', 'hime', 'wavy', 'curly', 'afro']);
export function earParts(style: string, c: string, hair: string): Part[] {
  const out = OVER_EARS.has(hair);
  return two((k): Part[] => {
    const x = k * (out ? 0.392 : 0.325), y = out ? 0.15 : 0.165, z = out ? 0.055 : 0.015;
    switch (style) {
      case 'studs': return [ball(0.022, x, y + 0.01, z + 0.03, c, undefined, undefined, 8)];
      case 'hoops': return [ring(0.05, 0.009, x, y - 0.035, z, c, [0, Math.PI / 2 - k * 0.5, 0])];
      case 'pearls': return [ball(0.018, x, y + 0.01, z + 0.02, GOLD, undefined, undefined, 8), ball(0.034, x, y - 0.04, z + 0.02, c, undefined, undefined, 10)];
      case 'berry': return [pill(0.005, 0.03, x, y, z + 0.02, GOLD), ball(0.036, x, y - 0.055, z + 0.02, c, [0.9, 1.15, 0.9], undefined, 10), ball(0.026, x, y - 0.015, z + 0.02, LEAF, [1.1, 0.35, 1.1], undefined, 8)];
      case 'flower': return bloom(x + k * 0.01, y, z + 0.02, c, 0.028, [0, k * 1.0, 0]);
      case 'star': return [pill(0.005, 0.03, x, y, z + 0.02, GOLD), custom(star(0.042, 0.014), x, y - 0.055, z + 0.02, c, [0, k * 0.6, 0])];
      default: return [];
    }
  });
}

export function faceMarks(style: string, hair: string): Part[] {
  const on = (x: number, y: number, out = 0.004): V3 => [x, y, fz(x, y) + out];
  switch (style) {
    case 'freckles': return two((k) => ([[0.12, 0.2], [0.155, 0.185], [0.19, 0.2], [0.14, 0.168], [0.175, 0.165]] as const).map(([x, y]) => ball(0.01, ...on(k * x, y, x > 0.15 ? 0.026 : 0.012), '#b06a48', [1, 1, 0.5], undefined, 6)));
    case 'hearts': return two((k) => [custom(heart(0.036, 0.01), ...on(k * 0.2, 0.185, 0.03), '#f2607c', [0, k * 0.72, 0])]);
    case 'stars': return two((k) => [custom(star(0.044, 0.01), ...on(k * 0.2, 0.185, 0.03), GOLD, [0, k * 0.72, 0])]);
    case 'flour': return [ball(0.048, ...on(0.17, 0.2, 0.022), '#ffffff', [1.25, 0.6, 0.22], [0, 0.6, 0.4], 10), ball(0.028, ...on(0.215, 0.165, 0.022), '#ffffff', [1, 0.7, 0.25], [0, 0.8, 0], 8), ball(0.024, ...on(0.01, 0.212), '#ffffff', [1.2, 0.8, 0.3], undefined, 8)];
    case 'plaster': return [box(0.11, 0.04, 0.012, ...on(-0.17, 0.195, 0.028), '#f3c79b', 0.012, [0, -0.62, 0.35]), box(0.036, 0.034, 0.016, ...on(-0.17, 0.195, 0.032), '#ffe3c4', 0.006, [0, -0.62, 0.35])];
    case 'whiskers': return [ball(0.02, ...on(0, 0.205), '#f2839a', [1.2, 0.8, 0.6], undefined, 8), ...two((k) => [0.012, -0.022].map((dy, i) => pill(0.005, 0.12, k * 0.235, 0.19 + dy, 0.215, INK, [0, k * 0.85, Math.PI / 2 + k * (i ? -0.14 : 0.1)])))];
    case 'mole': return [ball(0.0125, ...on(0.085, 0.175), INK, [1, 1, 0.5], undefined, 8)];
    case 'moustache': return two((k) => [ball(0.045, k * 0.04, 0.192, 0.292, shade(hair, -0.1), [1.15, 0.52, 0.5], [0, k * 0.25, k * -0.32], 10), ball(0.02, k * 0.088, 0.186, 0.283, shade(hair, -0.1), [1.2, 0.7, 0.6], [0, 0, k * 0.5], 8)]);
    case 'beard': return [...two((k) => [ball(0.045, k * 0.04, 0.198, 0.29, hair, [1.15, 0.45, 0.5], [0, k * 0.25, k * -0.25], 10)]), ...times(9, (i) => { const a = (i - 4) * 0.33, y = 0.062 + Math.abs(i - 4) * 0.024; return ball(0.074, Math.sin(a) * 0.245, y, Math.cos(a) * 0.215, hair, [1, 1, 0.75], undefined, 10); })];
    case 'goatee': return [ball(0.042, 0, 0.082, 0.262, hair, [1, 1.05, 0.7], [0.35, 0, 0], 10), ...two((k) => [ball(0.028, k * 0.03, 0.197, 0.292, hair, [1.2, 0.42, 0.5], [0, k * 0.25, k * -0.25], 8)])];
    case 'stubble': return times(26, (i) => { const a = ((i % 13) - 6) * 0.17 + (i > 12 ? 0.08 : 0), y = 0.085 + (i > 12 ? 0.032 : 0) + Math.abs(a) * 0.075; return ball(0.0085, Math.sin(a) * 0.262, y, Math.cos(a) * 0.243 - (0.09 - Math.min(0.09, y)) * 0.6, shade(hair, 0.12), [1, 1, 0.6], undefined, 5); });
    default: return [];
  }
}

/** Radius of the body at a height. */
const R = (y: number) => 0.225 - (0.1 * (y - 0.015)) / 0.33;
const front = (y: number, out = 0.006): number => R(y) + out;
/** Puts something on the body at a height and an angle round it. */
const round = (y: number, a: number, out = 0.004): V3 => [Math.sin(a) * (R(y) + out), y, Math.cos(a) * (R(y) + out)];
const collar = (c: string) => ring(0.115, 0.02, 0, 0.375, 0, c, [Math.PI / 2, 0, 0]);

/** Clothes: the body, and what colour the sleeves are. */
export function topParts(l: Look): { body: Part[]; sleeve: string } {
  const c = l.outfit, d = l.outfit2, body = [cyl(0.125, 0.225, 0.33, 0, 0.18, 0, c, undefined, 24), ball(0.125, 0, 0.345, 0, c, [1, 0.5, 1])];
  const lapels = (col: string) => [ring(0.118, 0.018, 0, 0.373, -0.004, col, [Math.PI / 2, 0, 0]), ...two((k) => [box(0.07, 0.045, 0.014, k * 0.045, 0.345, 0.128, col, 0.008, [-0.45, k * 0.3, k * 0.55])])];
  const buttons = (col: string, ys = [0.28, 0.2, 0.12]) => ys.map((y) => ball(0.018, 0, y, front(y, 0.002), col, [1, 1, 0.6], undefined, 8));
  switch (l.top) {
    case 'stripes': return { body: [...body, collar(d), ...[0.07, 0.14, 0.21, 0.28].map((y) => ring(R(y) + 0.001, 0.011, 0, y, 0, d, [Math.PI / 2, 0, 0], Math.PI * 2, 26))], sleeve: c };
    case 'dots': return { body: [...body, collar(d), ...times(24, (i) => { const y = 0.06 + ((i * 7) % 24) * 0.0112, a = i * 2.4; return ball(0.019, ...round(y, a, 0), d, [1, 1, 1], undefined, 7); })], sleeve: c };
    case 'dress': return { body: [...body, cyl(0.17, 0.315, 0.2, 0, 0.075, 0, c, undefined, 26), ring(0.31, 0.022, 0, -0.018, 0, d, [Math.PI / 2, 0, 0], Math.PI * 2, 28), ring(0.166, 0.02, 0, 0.185, 0, d, [Math.PI / 2, 0, 0]), collar(d), ...knot(0, 0.19, -0.2, d, 0.9)], sleeve: c };
    case 'tutu': return { body: [...body, ...[0, 1, 2].flatMap((k) => times(12, (i) => { const a = i * 0.524 + k * 0.26; return ball(0.085, Math.sin(a) * (0.22 + k * 0.03), 0.14 - k * 0.05, Math.cos(a) * (0.22 + k * 0.03), k % 2 ? c : d, [1, 0.45, 1], undefined, 8); })), ring(0.17, 0.02, 0, 0.185, 0, c, [Math.PI / 2, 0, 0]), ...bloom(0, 0.3, front(0.3, 0.012), d, 0.024)], sleeve: c };
    case 'overalls': return { body: [cyl(0.125, 0.225, 0.33, 0, 0.18, 0, d, undefined, 24), ball(0.125, 0, 0.345, 0, d, [1, 0.5, 1]), cyl(0.182, 0.237, 0.19, 0, 0.1, 0, c, undefined, 24), custom(() => new THREE.CylinderGeometry(0.144, 0.182, 0.13, 12, 1, true, -0.62, 1.24), 0, 0.26, 0.004, c), ...two((k) => [slab(0.032, 0.17, 0.014, k * 0.07, 0.325, 0.108, c, [-0.62, 0, 0]), slab(0.032, 0.26, 0.014, k * 0.06, 0.29, -0.14, c, [0.42, 0, 0]), ball(0.018, k * 0.068, 0.3, front(0.3, 0.0), GOLD, [1, 1, 0.6], undefined, 8)]), box(0.12, 0.065, 0.016, 0, 0.235, front(0.235, 0.008), shade(c, -0.12), 0.014, [-0.3, 0, 0])], sleeve: d };
    case 'hoodie': return { body: [...body, ball(0.16, 0, 0.36, -0.1, c, [1.25, 0.62, 0.85], [0.35, 0, 0]), ring(0.135, 0.032, 0, 0.365, 0.005, c, [Math.PI / 2 + 0.12, 0, 0]), ...two((k) => [pill(0.007, 0.08, k * 0.04, 0.285, front(0.285, 0.006), d, [-0.25, 0, 0]), ball(0.013, k * 0.042, 0.235, front(0.235, 0.008), d, undefined, undefined, 6)]), box(0.2, 0.09, 0.03, 0, 0.11, front(0.11, -0.012), shade(c, -0.1), 0.02, [-0.3, 0, 0])], sleeve: c };
    case 'sailor': return { body: [...body, box(0.27, 0.16, 0.016, 0, 0.3, -0.162, d, 0.012, [0.32, 0, 0]), ...two((k) => [slab(0.052, 0.2, 0.012, k * 0.058, 0.305, 0.142, d, [-0.32, 0, k * 0.42])]), ring(0.118, 0.022, 0, 0.373, -0.004, d, [Math.PI / 2, 0, 0]), ...knot(0, 0.235, front(0.235, 0.012), '#ee6f86', 0.7), ring(R(0.05) + 0.001, 0.012, 0, 0.05, 0, d, [Math.PI / 2, 0, 0])], sleeve: c };
    case 'cardigan': return { body: [...body, custom(() => new THREE.CylinderGeometry(0.133, 0.231, 0.335, 14, 1, true, -0.42, 0.84), 0, 0.18, 0.0, d), ...two((k) => [slab(0.022, 0.35, 0.02, k * 0.07, 0.19, 0.172, shade(c, -0.16), [-0.29, 0, k * 0.1]), box(0.075, 0.05, 0.014, k * 0.135, 0.1, 0.172, shade(c, -0.12), 0.01, [-0.25, k * 0.66, 0])]), ...[0.26, 0.18, 0.1].map((y) => ball(0.017, 0.075, y, front(y, -0.008), GOLD, undefined, undefined, 8))], sleeve: c };
    case 'suit': return { body: [...body, custom(() => new THREE.CylinderGeometry(0.129, 0.176, 0.17, 10, 1, true, -0.34, 0.68), 0, 0.265, 0.002, d), ...two((k) => [slab(0.05, 0.19, 0.014, k * 0.062, 0.275, 0.148, shade(c, -0.18), [-0.32, k * 0.25, k * 0.3])]), ...buttons(GOLD, [0.155, 0.09]), box(0.05, 0.03, 0.012, -0.1, 0.255, 0.118, d, 0.006, [-0.25, -0.7, 0])], sleeve: c };
    case 'raincoat': return { body: [...body, cyl(0.17, 0.29, 0.22, 0, 0.09, 0, c, undefined, 26), ball(0.16, 0, 0.36, -0.1, c, [1.25, 0.6, 0.85], [0.35, 0, 0]), ring(0.128, 0.026, 0, 0.368, 0, d, [Math.PI / 2, 0, 0]), ring(0.288, 0.014, 0, -0.015, 0, d, [Math.PI / 2, 0, 0], Math.PI * 2, 28), ...[0.27, 0.17, 0.07].map((y, i) => box(0.075, 0.022, 0.02, 0, y, [0.156, 0.197, 0.252][i]!, d, 0.009, [-0.3, 0, 0])), ...two((k) => [box(0.09, 0.06, 0.016, k * 0.15, 0.06, 0.21, shade(c, -0.1), 0.012, [-0.4, k * 0.6, 0])])], sleeve: c };
    case 'kimono': return { body: [...body, cyl(0.175, 0.245, 0.2, 0, 0.08, 0, c, undefined, 24), slab(0.036, 0.27, 0.014, 0.036, 0.285, 0.146, d, [-0.3, 0, 0.5]), slab(0.036, 0.27, 0.014, -0.036, 0.285, 0.15, d, [-0.3, 0, -0.5]), cyl(0.166, 0.196, 0.1, 0, 0.175, 0, d, undefined, 24), ring(0.184, 0.01, 0, 0.175, 0, shade(c, -0.25), [Math.PI / 2, 0, 0]), box(0.2, 0.15, 0.07, 0, 0.21, -0.2, d, 0.03), ...bloom(0.13, 0.06, 0.198, d, 0.024, [0, 0.55, 0]), ...bloom(-0.15, 0.035, 0.188, d, 0.02, [0, -0.65, 0])], sleeve: c };
    case 'puffer': return { body: [cyl(0.125, 0.225, 0.33, 0, 0.18, 0, d, undefined, 24), ...[0.06, 0.13, 0.2, 0.27, 0.33].map((y) => ring(R(y) - 0.012, 0.042, 0, y, 0, c, [Math.PI / 2, 0, 0], Math.PI * 2, 24)), ring(0.12, 0.034, 0, 0.375, 0, c, [Math.PI / 2, 0, 0]), slab(0.014, 0.31, 0.014, 0, 0.19, 0.222, shade(c, 0.5), [-0.3, 0, 0])], sleeve: d };
    case 'chefcoat': return { body: [...body, collar(d), slab(0.012, 0.3, 0.01, -0.062, 0.19, 0.181, shade(c, -0.14), [-0.29, 0, 0.03]), ...two((k) => [0.29, 0.22, 0.15, 0.08].map((y) => ball(0.0165, k * 0.045, y, front(y, -0.004), d, [1, 1, 0.6], undefined, 8))), ring(R(0.03) + 0.001, 0.011, 0, 0.03, 0, d, [Math.PI / 2, 0, 0], Math.PI * 2, 26)], sleeve: c };
    case 'shirt': return { body: [...body, ...lapels(shade(c, 0.35)), slab(0.03, 0.3, 0.01, 0, 0.18, 0.179, shade(c, 0.22), [-0.29, 0, 0]), ...buttons(d, [0.27, 0.2, 0.13, 0.06]).map((b) => ({ ...b, scale: [0.72, 0.72, 0.6] as V3 })), box(0.066, 0.06, 0.012, 0.085, 0.25, 0.128, shade(c, -0.1), 0.008, [-0.28, 0.55, 0])], sleeve: c };
    case 'polo': return { body: [...body, ...lapels(d), slab(0.036, 0.1, 0.01, 0, 0.295, 0.147, d, [-0.29, 0, 0]), ...buttons(shade(c, -0.25), [0.31, 0.27]).map((b) => ({ ...b, scale: [0.6, 0.6, 0.6] as V3 })), ring(R(0.02) + 0.001, 0.01, 0, 0.02, 0, d, [Math.PI / 2, 0, 0], Math.PI * 2, 26), ...bloom(-0.085, 0.255, 0.131, d, 0.013, [-0.25, -0.55, 0])], sleeve: c };
    case 'varsity': return { body: [...body, custom(() => new THREE.CylinderGeometry(0.131, 0.18, 0.18, 10, 1, true, -0.3, 0.6), 0, 0.26, 0.002, '#ffffff'), slab(0.014, 0.18, 0.012, 0, 0.1, 0.206, shade(c, -0.3), [-0.29, 0, 0]), ...[0.035, 0.06].map((y, i) => ring(R(y) + 0.002, 0.012, 0, y, 0, i ? c : d, [Math.PI / 2, 0, 0], Math.PI * 2, 26)), ring(0.128, 0.022, 0, 0.362, 0, d, [Math.PI / 2, 0, 0]), custom(star(0.036, 0.01), 0.092, 0.2, 0.166, GOLD, [-0.28, 0.5, 0])], sleeve: d };
    case 'waistcoat': return { body: [cyl(0.125, 0.225, 0.33, 0, 0.18, 0, d, undefined, 24), ball(0.125, 0, 0.345, 0, d, [1, 0.5, 1]), ...lapels(d), custom(() => new THREE.CylinderGeometry(0.133, 0.229, 0.31, 22, 1, true, 0.42, Math.PI * 2 - 0.84), 0, 0.165, 0, c), custom(() => new THREE.CylinderGeometry(0.17, 0.23, 0.2, 10, 1, true, -0.44, 0.88), 0, 0.11, 0, c), ...buttons(GOLD, [0.18, 0.12, 0.06])], sleeve: d };
    case 'flannel': return { body: [...body, ...lapels(shade(c, -0.15)), ...[0.05, 0.13, 0.21, 0.29].map((y) => ring(R(y) - 0.004, 0.012, 0, y, 0, d, [Math.PI / 2, 0, 0], Math.PI * 2, 26)), ...times(10, (i) => { const a = 0.314 + i * 0.628; return custom(() => new THREE.CylinderGeometry(0.127, 0.227, 0.33, 2, 1, true, a - 0.05, 0.1), 0, 0.18, 0, d); }), ...buttons('#fffaf0', [0.25, 0.17, 0.09])], sleeve: c };
    default: return { body: [...body, collar(d), ...buttons(d, [0.27, 0.19, 0.11])], sleeve: c };
  }
}

export function neckParts(style: string, c: string): Part[] {
  const l = shade(c, 0.4);
  switch (style) {
    case 'scarf': return [ring(0.135, 0.047, 0, 0.362, 0.004, c, [Math.PI / 2, 0, 0], Math.PI * 2, 24), box(0.085, 0.2, 0.035, 0.085, 0.24, 0.168, c, 0.015, [-0.28, 0.2, 0.08]), slab(0.088, 0.02, 0.038, 0.09, 0.19, 0.186, l, [-0.28, 0.2, 0.08]), slab(0.088, 0.02, 0.038, 0.093, 0.16, 0.194, l, [-0.28, 0.2, 0.08])];
    case 'bandana': return [ring(0.125, 0.03, 0, 0.368, 0, c, [Math.PI / 2, 0, 0]), custom(() => new THREE.ConeGeometry(0.13, 0.15, 3).rotateY(Math.PI), 0, 0.295, 0.14, c, [Math.PI - 0.3, 0, 0], [1, 1, 0.22]), ball(0.013, 0, 0.3, 0.182, l, undefined, undefined, 6), ball(0.011, -0.04, 0.325, 0.166, l, undefined, undefined, 6), ball(0.011, 0.04, 0.325, 0.166, l, undefined, undefined, 6)];
    case 'bowtie': return knot(0, 0.33, 0.158, c, 0.78);
    case 'tie': return [ball(0.026, 0, 0.342, 0.146, shade(c, -0.12), [1.1, 0.9, 0.7], undefined, 8), slab(0.044, 0.17, 0.014, 0, 0.245, 0.178, c, [-0.3, 0, 0]), custom(() => new THREE.ConeGeometry(0.034, 0.045, 4).rotateY(Math.PI / 4), 0, 0.146, 0.207, c, [Math.PI - 0.3, 0, 0], [1, 1, 0.35])];
    case 'pearls': return times(20, (i) => { const a = i * 0.314; return ball(0.02, Math.sin(a) * 0.138, 0.352 - Math.max(0, Math.cos(a)) * 0.034, Math.cos(a) * 0.14, c, undefined, undefined, 8); });
    case 'heart': return [ring(0.136, 0.007, 0, 0.345, 0.012, GOLD, [Math.PI / 2 + 0.28, 0, 0], Math.PI * 2, 24), custom(heart(0.04, 0.016), 0, 0.272, 0.166, c, [-0.28, 0, 0])];
    case 'bell': return [ring(0.127, 0.022, 0, 0.368, 0, c, [Math.PI / 2, 0, 0]), ball(0.042, 0, 0.322, 0.158, GOLD, undefined, undefined, 12), slab(0.05, 0.008, 0.02, 0, 0.31, 0.19, '#a8783a')];
    case 'lei': return times(12, (i) => { const a = i * 0.524; return bloom(Math.sin(a) * 0.142, 0.348 - Math.max(0, Math.cos(a)) * 0.05, Math.cos(a) * 0.145, i % 2 ? c : l, 0.026, [-0.3, a, 0]); });
    default: return [];
  }
}

export function backParts(style: string, c: string): Part[] {
  const l = shade(c, 0.4), d = shade(c, -0.16);
  const straps = (k: string) => two((s) => [custom(() => new THREE.TorusGeometry(0.105, 0.014, 6, 18), s * 0.095, 0.275, 0.0, k, [0, Math.PI / 2, 0], [1.55, 1, 1])]);
  const tail = (pts: V3[], r: number, k: string) => custom(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 18, r, 8), 0, 0, 0, k);
  switch (style) {
    case 'backpack': return [box(0.27, 0.29, 0.14, 0, 0.23, -0.255, c, 0.06), box(0.19, 0.11, 0.05, 0, 0.16, -0.335, d, 0.025), box(0.28, 0.1, 0.15, 0, 0.34, -0.255, l, 0.05), ball(0.018, 0, 0.29, -0.34, GOLD, undefined, undefined, 8), ...straps(d)];
    case 'basket': return [cyl(0.15, 0.12, 0.24, 0, 0.17, -0.27, c, undefined, 18), ...[0.09, 0.16, 0.23].map((y) => ring(0.128 + (y - 0.05) * 0.12, 0.012, 0, y, -0.27, d, [Math.PI / 2, 0, 0])), ...([[-0.06, 0.4, -0.27, -0.12], [0.05, 0.43, -0.25, 0.1], [0.0, 0.37, -0.33, 0.02]] as const).flatMap(([x, y, z, t]) => [pill(0.04, 0.26, x, y, z, '#dca25c', [0, 0, t]), ...[0.03, 0.1].map((k) => slab(0.05, 0.01, 0.012, x - t * k, y + k, z + 0.038, '#fbe3b4', [0, 0, 0.5 + t]))]), ...straps(d)];
    case 'ribbon': return [...two((k) => [ball(0.13, k * 0.15, 0.22, -0.23, c, [1.15, 0.78, 0.42], [0, k * 0.3, k * 0.28], 14), box(0.075, 0.22, 0.02, k * 0.075, 0.05, -0.27, d, 0.01, [0.12, 0, k * 0.28])]), ball(0.05, 0, 0.21, -0.25, l, undefined, undefined, 10)];
    case 'cape': return [custom(() => new THREE.CylinderGeometry(0.15, 0.36, 0.42, 22, 1, true, Math.PI - 1.55, 3.1), 0, 0.165, -0.02, c), ring(0.13, 0.026, 0, 0.372, 0, l, [Math.PI / 2, 0, 0]), ball(0.03, 0, 0.36, 0.142, GOLD, undefined, undefined, 10)];
    case 'wings': return two((k) => ([[0.17, 0.35, 0.13, 0.55], [0.255, 0.31, 0.11, 0.25], [0.29, 0.23, 0.09, -0.05], [0.23, 0.17, 0.08, -0.35], [0.16, 0.25, 0.12, 0.1]] as const).map(([x, y, r, t]) => ball(r, k * x, y, -0.225, c, [1.25, 0.6, 0.22], [0, k * 0.35, k * t], 12)));
    case 'butterfly': return [...two((k) => [ball(0.17, k * 0.2, 0.37, -0.23, c, [1, 1.05, 0.12], [0, k * 0.35, k * -0.4], 16), ball(0.12, k * 0.18, 0.13, -0.23, l, [1, 1.05, 0.14], [0, k * 0.35, k * 0.4], 14), ball(0.05, k * 0.25, 0.42, -0.262, CREAM, [1, 1, 0.3], [0, k * 0.35, 0], 10), ball(0.035, k * 0.21, 0.1, -0.255, GOLD, [1, 1, 0.3], [0, k * 0.35, 0], 8)]), pill(0.02, 0.24, 0, 0.25, -0.2, INK, [0.15, 0, 0])];
    case 'cattail': return [tail([[0, 0.05, -0.2], [0.03, 0.02, -0.33], [0.1, 0.14, -0.42], [0.09, 0.31, -0.42], [0.17, 0.4, -0.4]], 0.028, c), ball(0.036, 0.17, 0.4, -0.4, l, undefined, undefined, 10)];
    case 'bunnytail': return [ball(0.08, 0, 0.065, -0.245, c, undefined, undefined, 12), ball(0.045, 0.05, 0.095, -0.27, l, undefined, undefined, 8), ball(0.045, -0.045, 0.04, -0.28, l, undefined, undefined, 8)];
    case 'foxtail': return [ball(0.09, 0, 0.06, -0.28, c, [0.8, 0.8, 1.2], [-0.4, 0, 0], 12), ball(0.13, 0.03, 0.17, -0.38, c, [0.85, 1.35, 0.85], [-0.45, 0, -0.1], 14), ball(0.085, 0.06, 0.33, -0.43, CREAM, [0.8, 1.3, 0.8], [-0.2, 0, -0.2], 12)];
    case 'balloon': return [tail([[0.12, 0.1, -0.19], [0.18, 0.5, -0.32], [0.2, 0.95, -0.3]], 0.0045, '#8a7a72'), ball(0.17, 0.2, 1.13, -0.3, c, [1, 1.16, 1], undefined, 20), cone(0.025, 0.035, 0.2, 0.93, -0.3, c, undefined, 8), ball(0.032, 0.15, 1.2, -0.17, '#ffffff', [0.8, 1.3, 0.5], [-0.5, -0.4, 0.3], 8)];
    default: return [];
  }
}

/** Worn on both wrists: the hand is at y = -0.235. */
export function handParts(style: string, c: string): Part[] {
  const l = shade(c, 0.4);
  switch (style) {
    case 'bracelet': return [ring(0.042, 0.011, 0, -0.195, 0, c, [Math.PI / 2, 0, 0], Math.PI * 2, 16)];
    case 'beads': return times(9, (i) => ball(0.0165, Math.sin(i * 0.698) * 0.045, -0.195, Math.cos(i * 0.698) * 0.045, [c, GOLD, '#ff9fb8'][i % 3]!, undefined, undefined, 7));
    case 'ribbon': return [ring(0.042, 0.011, 0, -0.19, 0, c, [Math.PI / 2, 0, 0]), ...knot(0, -0.19, 0.055, c, 0.48)];
    case 'gloves': return [ball(0.052, 0, -0.235, 0, c, undefined, undefined, 12), cyl(0.046, 0.044, 0.05, 0, -0.19, 0, c, undefined, 14), ring(0.046, 0.009, 0, -0.166, 0, shade(c, -0.12), [Math.PI / 2, 0, 0])];
    case 'mitts': return [ball(0.068, 0, -0.245, 0.004, c, [1, 1.12, 0.85], undefined, 14), ball(0.03, 0.05, -0.215, 0.03, c, undefined, undefined, 9), cyl(0.056, 0.05, 0.055, 0, -0.18, 0, l, undefined, 14), custom(heart(0.026, 0.01), 0, -0.245, 0.062, l)];
    default: return [];
  }
}

/** Shoes and socks: the foot is at y = -0.18. */
export function footParts(l: Look): Part[] {
  const c = l.shoes, foot = (k: string, s: V3 = [0.9, 0.72, 1.3]) => ball(0.075, 0, -0.18, 0.025, k, s), sock = l.socks === 'none' ? [] : [cyl(0.0585, 0.06, 0.09, 0, -0.115, 0, l.socks, undefined, 14), ring(0.056, 0.0085, 0, -0.07, 0, shade(l.socks, 0.35), [Math.PI / 2, 0, 0])];
  switch (l.shoeStyle) {
    case 'sneakers': return [...sock, foot(c), ball(0.08, 0, -0.213, 0.026, CREAM, [0.98, 0.22, 1.34]), ball(0.05, 0, -0.178, 0.082, CREAM, [1, 0.72, 0.8], undefined, 10), ...[0.03, 0.052].map((z) => slab(0.05, 0.007, 0.008, 0, -0.128 - (z - 0.03) * 0.6, z, CREAM))];
    case 'mary': return [...sock, foot(c), ...(l.socks === 'none' ? [] : [ball(0.058, 0, -0.158, 0.012, l.socks, [0.95, 0.7, 1], undefined, 10)]), ring(0.055, 0.0095, 0, -0.142, 0.012, c, [0.25, 0, 0], Math.PI, 12), ball(0.011, 0.05, -0.137, 0.025, GOLD, undefined, undefined, 6)];
    case 'boots': return [...sock, foot(c), cyl(0.066, 0.068, 0.1, 0, -0.13, 0, c, undefined, 16), ring(0.066, 0.014, 0, -0.08, 0, shade(c, 0.35), [Math.PI / 2, 0, 0]), ball(0.08, 0, -0.213, 0.026, shade(c, -0.35), [0.98, 0.22, 1.34])];
    case 'wellies': return [foot(c, [1, 0.82, 1.35]), cyl(0.076, 0.07, 0.13, 0, -0.115, 0, c, undefined, 16), ring(0.075, 0.01, 0, -0.052, 0, shade(c, 0.4), [Math.PI / 2, 0, 0]), ball(0.08, 0, -0.213, 0.026, shade(c, -0.25), [0.98, 0.22, 1.34])];
    case 'sandals': return [...sock, ball(0.066, 0, -0.18, 0.025, l.socks === 'none' ? l.skin : l.socks, [0.9, 0.62, 1.3]), ball(0.08, 0, -0.213, 0.026, shade(c, -0.2), [0.98, 0.22, 1.34]), ring(0.058, 0.0125, 0, -0.19, 0.065, c, [0.15, 0, 0], Math.PI, 12), ring(0.058, 0.0105, 0, -0.18, -0.01, c, [0.1, 0, 0], Math.PI, 12)];
    case 'bunny': return [...sock, ball(0.088, 0, -0.178, 0.03, c, [0.95, 0.72, 1.28], undefined, 14), ...two((k) => [ball(0.024, k * 0.03, -0.095, 0.045, c, [0.8, 2, 0.6], [-0.25, 0, k * -0.2], 8), ball(0.009, k * 0.03, -0.158, 0.13, INK, undefined, undefined, 6)]), ball(0.012, 0, -0.176, 0.142, '#f2607c', undefined, undefined, 6)];
    default: return [...sock, foot(c)];
  }
}

/** Trousers and shorts, measured from the hip like the leg. */
export function legParts(l: Look): Part[] {
  const c = l.bottomColor;
  switch (l.bottom) {
    case 'trousers': return [cyl(0.068, 0.064, 0.15, 0, -0.055, 0, c, undefined, 16), slab(0.008, 0.13, 0.008, 0, -0.055, 0.064, shade(c, -0.16))];
    case 'jeans': return [cyl(0.068, 0.065, 0.115, 0, -0.04, 0, c, undefined, 16), cyl(0.071, 0.071, 0.03, 0, -0.1, 0, shade(c, 0.5), undefined, 16)];
    case 'shorts': return [cyl(0.068, 0.08, 0.09, 0, -0.03, 0, c, undefined, 16), ring(0.079, 0.006, 0, -0.07, 0, shade(c, -0.16), [Math.PI / 2, 0, 0])];
    case 'joggers': return [ball(0.077, 0, -0.045, 0, c, [1, 1.05, 1], undefined, 14), ring(0.056, 0.013, 0, -0.118, 0, shade(c, -0.2), [Math.PI / 2, 0, 0]), slab(0.01, 0.1, 0.012, 0.07, -0.045, 0, '#fffaf0')];
    default: return [];
  }
}
export const hipParts = (l: Look): Part[] => (l.bottom === 'none' ? [] : [cyl(0.15, 0.13, 0.07, 0, 0.0, 0, l.bottomColor, undefined, 20)]);
