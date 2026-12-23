import * as THREE from 'three';
import { ingredient } from '../../core/data/ingredients';
import { ball, box, build, cone, custom, cyl, inside, ring, type Part } from './build';

/** How something behaves when it's poured and once it's in the bowl. */
export type Pour = 'powder' | 'liquid' | 'chunk' | 'egg';
const LIQUID = ['milk', 'cream', 'coconut', 'lemon', 'vanilla', 'pandan', 'honey'];
const CHUNK = ['butter', 'creamcheese', 'strawberry', 'banana', 'blueberry', 'mango', 'chocchip', 'whitechoc', 'almond', 'cashew', 'rosepetal'];
export const pourKind = (id: string): Pour => (id === 'egg' ? 'egg' : LIQUID.includes(id) ? 'liquid' : CHUNK.includes(id) ? 'chunk' : 'powder');

const WOOD = '#d9a273', CREAM = '#fffaf0', ROSE = '#ee6f86';
/** The thing in your hand: about 20 cm tall, standing on y = 0, mouth at the top. */
export function containerParts(id: string): Part[] {
  const i = ingredient(id), c = i.color, d = `#${new THREE.Color(c).multiplyScalar(0.78).getHexString()}`;
  const label = (y: number, z: number, w = 0.1, h = 0.075) => [box(w, h, 0.008, 0, y, z, CREAM, 0.003), ball(0.022, 0, y, z + 0.004, c, [1, 1, 0.3], undefined, 10)];
  switch (id) {
    case 'flour': case 'breadflour': case 'almondflour': return [box(0.17, 0.2, 0.11, 0, 0.1, 0, id === 'breadflour' ? '#e8cfa0' : id === 'almondflour' ? '#d8b98a' : '#fff1d8', 0.035), box(0.16, 0.035, 0.085, 0, 0.21, 0, CREAM, 0.015), box(0.13, 0.012, 0.055, 0, 0.226, 0, c, 0.005), box(0.17, 0.018, 0.114, 0, 0.175, 0, ROSE, 0.005), ...label(0.09, 0.055)];
    case 'milk': return [box(0.11, 0.17, 0.11, 0, 0.085, 0, CREAM, 0.012), custom(() => new THREE.CylinderGeometry(0.02, 0.078, 0.05, 4, 1), 0, 0.192, 0, '#8fb7dd', [0, Math.PI / 4, 0]), box(0.111, 0.05, 0.111, 0, 0.05, 0, '#8fb7dd', 0.01), cyl(0.022, 0.022, 0.03, 0, 0.225, 0, ROSE, undefined, 12), box(0.05, 0.04, 0.004, 0, 0.12, 0.056, '#8fb7dd', 0.002)];
    case 'butter': case 'creamcheese': return [box(0.22, 0.018, 0.13, 0, 0.009, 0, CREAM, 0.008), box(0.17, 0.065, 0.085, 0, 0.052, 0, c, 0.012), box(0.07, 0.068, 0.088, -0.05, 0.052, 0, id === 'butter' ? '#fff6d8' : '#e4eef5', 0.012)];
    case 'egg': return [ball(0.05, 0, 0.055, 0, c, [0.86, 1.12, 0.86], undefined, 18)];
    case 'strawberry': case 'blueberry': case 'mango': case 'almond': case 'cashew': case 'chocchip': case 'whitechoc': case 'rosepetal': return [cyl(0.1, 0.07, 0.08, 0, 0.04, 0, '#a9dcc0', undefined, 20), ring(0.1, 0.008, 0, 0.08, 0, CREAM, [Math.PI / 2, 0, 0]), ...Array.from({ length: 12 }, (_, k) => { const a = k * 2.4, r = 0.075 * Math.sqrt((k + 0.4) / 12), s = id === 'strawberry' || id === 'mango' ? 0.03 : id === 'blueberry' ? 0.022 : 0.017; return ball(s, Math.cos(a) * r, 0.092 - r * 0.2, Math.sin(a) * r, k % 3 ? c : d, id === 'almond' ? [0.7, 0.5, 1.2] : undefined, [0, k, 0], 8); })];
    case 'banana': return [ring(0.12, 0.028, 0, 0.13, 0, c, [0, 0, Math.PI + 0.45], 2.2, 16), ball(0.02, -0.1, 0.075, 0, '#8a6a3a'), ball(0.018, 0.112, 0.085, 0, '#8a6a3a'), ring(0.12, 0.026, 0.01, 0.13, 0.045, d, [0, 0.15, Math.PI + 0.45], 2.1, 16)];
    case 'vanilla': case 'pandan': case 'lemon': return [cyl(0.042, 0.045, 0.11, 0, 0.055, 0, c, undefined, 16), cyl(0.018, 0.04, 0.03, 0, 0.125, 0, c, undefined, 14), cyl(0.02, 0.02, 0.03, 0, 0.15, 0, id === 'vanilla' ? '#4b322b' : CREAM, undefined, 12), ...label(0.055, 0.045, 0.06, 0.055)];
    case 'cream': case 'coconut': return [cyl(0.05, 0.055, 0.12, 0, 0.06, 0, c, undefined, 18), cyl(0.026, 0.048, 0.04, 0, 0.14, 0, c, undefined, 16), cyl(0.03, 0.03, 0.02, 0, 0.168, 0, id === 'cream' ? '#ffb9c9' : '#8a5a3a', undefined, 14), ...label(0.06, 0.054, 0.075, 0.06)];
    default: return [cyl(0.062, 0.062, 0.13, 0, 0.066, 0, '#eef4f2', undefined, 20), cyl(0.057, 0.057, 0.105, 0, 0.056, 0, c, undefined, 20), cyl(0.05, 0.062, 0.02, 0, 0.14, 0, '#eef4f2', undefined, 20), ring(0.05, 0.007, 0, 0.152, 0, WOOD, [Math.PI / 2, 0, 0]), ...label(0.062, 0.062, 0.075, 0.05)];
  }
}
/** What falls out: sized for the bowl. */
export function bitParts(id: string): Part[] {
  const c = ingredient(id).color, d = `#${new THREE.Color(c).multiplyScalar(0.85).getHexString()}`;
  switch (id) {
    case 'butter': case 'creamcheese': return [box(0.055, 0.04, 0.045, 0, 0, 0, c, 0.01)];
    case 'strawberry': return [ball(0.028, 0, 0, 0, c, undefined, undefined, 10), cone(0.026, 0.035, 0, 0.022, 0, c, undefined, 10), ball(0.012, 0, -0.026, 0, '#7fc36f', [1.4, 0.4, 1.4], undefined, 6)];
    case 'banana': return [cyl(0.032, 0.032, 0.014, 0, 0, 0, '#fff0b3', undefined, 14), cyl(0.033, 0.033, 0.009, 0, 0, 0, c, undefined, 14)];
    case 'mango': return [box(0.035, 0.03, 0.035, 0, 0, 0, c, 0.007)];
    case 'whitechoc': return [box(0.03, 0.012, 0.024, 0, 0, 0, c, 0.003)];
    case 'chocchip': return [cone(0.015, 0.02, 0, 0, 0, c, undefined, 8)];
    case 'almond': return [ball(0.018, 0, 0, 0, c, [0.7, 0.4, 1.2], undefined, 8)];
    case 'cashew': return [ring(0.013, 0.007, 0, 0, 0, c, undefined, 3.5, 10)];
    case 'rosepetal': return [ball(0.02, 0, 0, 0, c, [1, 0.25, 0.8], undefined, 8)];
    case 'egg': return [ball(0.03, 0, 0.004, 0, '#ffb52e', [1, 0.72, 1], undefined, 14), cyl(0.06, 0.066, 0.008, 0, -0.012, 0, '#fff8ea', undefined, 18)];
    default: return [ball(0.02, 0, 0, 0, c, undefined, undefined, 8), ball(0.008, 0.01, 0.01, 0.005, d, undefined, undefined, 6)];
  }
}
const cache = new Map<string, THREE.BufferGeometry>();
const once = (key: string, parts: () => Part[]) => { let g = cache.get(key); if (!g) { g = build(parts()); cache.set(key, g); } return g; };
export const containerGeometry = (id: string) => once(`c:${id}`, () => containerParts(id));
export const bitGeometry = (id: string) => once(`b:${id}`, () => bitParts(id));
export const bigBowl = () => once('bowl', () => [
  custom(() => new THREE.SphereGeometry(0.3, 32, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0, 0.27, 0, '#a9dcc0', undefined, [1, 0.88, 1]), custom(() => inside(new THREE.SphereGeometry(0.285, 36, 18, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), 0, 0.272, 0, '#cfeadb', undefined, [1, 0.87, 1]),
  ring(0.293, 0.014, 0, 0.27, 0, CREAM, [Math.PI / 2, 0, 0], undefined, 36), cyl(0.13, 0.14, 0.02, 0, 0.01, 0, CREAM, undefined, 24),
]);
export const whisk = () => once('whisk', () => [cyl(0.016, 0.02, 0.2, 0, 0.36, 0, '#a8714b', undefined, 12), cyl(0.012, 0.016, 0.05, 0, 0.24, 0, '#aab2b8', undefined, 10), ...[0, 1, 2, 3].map((i) => custom(() => new THREE.TorusGeometry(0.055, 0.0035, 6, 22), 0, 0.12, 0, '#c3cacf', [0, (i * Math.PI) / 4, 0], [1, 2.1, 1]))]);
export const boardModel = () => once('board', () => [box(0.86, 0.03, 0.62, 0, 0.015, 0, '#ecc194', 0.014), box(0.8, 0.004, 0.56, 0, 0.031, 0, '#f3d3ad', 0.002), ...Array.from({ length: 16 }, (_, i) => ball(0.02 + (i % 3) * 0.012, Math.cos(i * 2.4) * (0.12 + i * 0.016), 0.033, Math.sin(i * 2.4) * (0.1 + i * 0.01), '#fffaf0', [1, 0.08, 1], undefined, 8))]);
export const stepStool = () => once('stool', () => [box(0.56, 0.05, 0.4, 0, 0.235, 0, '#ffb9c9', 0.02), box(0.06, 0.22, 0.34, -0.21, 0.11, 0, WOOD, 0.015), box(0.06, 0.22, 0.34, 0.21, 0.11, 0, WOOD, 0.015), custom(() => new THREE.TorusGeometry(0.03, 0.01, 6, 12), 0, 0.262, 0, CREAM, [Math.PI / 2, 0, 0])]);
