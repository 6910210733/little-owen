import * as THREE from 'three';
import { ball, box, cone, cyl, custom, pill, place, ring, slab, type Part, type Placed } from './build';

/** Shared pastel paint box for the world and the characters. */
export const C = {
  cream: '#fff3df', vanilla: '#fffaf0', pink: '#ffb9c9', strawberry: '#ee6f86', butter: '#ffd97d', mint: '#a9dcc0', mintDeep: '#7fc3a3',
  wood: '#d9a273', woodLight: '#ecc194', woodDark: '#a8714b', cocoa: '#7a4b38', copper: '#d98a63', steel: '#d9dde0', steelDark: '#aab2b8',
  leaf: '#8cc98a', leafDark: '#68ad76', leafLight: '#b4dd98', dark: '#4b322b', stone: '#eadccb', sky: '#bfe4f0',
};

const jar = (x: number, y: number, z: number, fill: string, h = 0.2, r = 0.085): Part[] => [
  cyl(r, r, h, x, y + h / 2, z, fill, undefined, 12), cyl(r * 0.92, r * 0.92, 0.04, x, y + h + 0.02, z, C.woodDark, undefined, 12), ball(0.025, x, y + h + 0.055, z, C.woodDark, undefined, undefined, 8),
];
const sack = (x: number, y: number, z: number, color: string, band: string): Part[] => [
  ball(0.19, x, y + 0.17, z, color, [1, 1.05, 0.8]), cyl(0.09, 0.13, 0.08, x, y + 0.37, z, color, undefined, 12), ring(0.1, 0.018, x, y + 0.345, z, band, [Math.PI / 2, 0, 0]),
];
const pot = (x: number, y: number, z: number, color: string, s = 1): Part[] => [
  cyl(0.15 * s, 0.11 * s, 0.22 * s, x, y + 0.11 * s, z, color), cyl(0.165 * s, 0.165 * s, 0.045 * s, x, y + 0.22 * s, z, color),
];
const bloom = (x: number, y: number, z: number, color: string, s = 1): Part[] => [
  cyl(0.008 * s, 0.008 * s, 0.16 * s, x, y + 0.08 * s, z, C.leafDark, undefined, 5),
  ...[0, 1, 2, 3, 4].map((i) => ball(0.036 * s, x + Math.cos(i * 1.257) * 0.04 * s, y + 0.17 * s, z + Math.sin(i * 1.257) * 0.04 * s, color, [1, 0.6, 1], undefined, 8)),
  ball(0.026 * s, x, y + 0.185 * s, z, C.butter, undefined, undefined, 8),
];
const drawers = (w: number, x: number, z: number, y0: number, h: number, n: number, face: string, knob: string): Part[] =>
  Array.from({ length: n }, (_, i) => {
    const dw = w / n;
    const cx = x - w / 2 + dw * (i + 0.5);
    return [box(dw - 0.07, h, 0.03, cx, y0 + h / 2, z, face, 0.025), ball(0.028, cx, y0 + h / 2, z + 0.03, knob, undefined, undefined, 8)];
  }).flat();

/** Where things are on the oven, measured from its middle on the floor. */
export const OVEN = { side: 0.46, open: { w: 0.76, y0: 0.16, y1: 0.8 }, shelf: [0.2, 0.485], back: -0.42, front: 0.475, knob: { x: 0.17, y: 0.955 }, dial: { x: -0.17, y: 0.955 } };
const LINER = '#6d4c44';
/** The oven itself, hollow, so you can see what's baking. Doors, knob and glow are drawn on top. */
export const oven = (): Part[] => [
  slab(1.7, 0.1, 0.8, 0, 0.06, 0, C.cocoa),
  box(1.9, 0.09, 0.95, 0, 0.115, 0, C.pink, 0.03), box(1.9, 0.3, 0.95, 0, 0.95, 0, C.pink, 0.04), slab(1.86, 0.98, 0.04, 0, 0.6, -0.455, C.pink),
  ...[-0.9, 0.9].map((x) => box(0.1, 1.0, 0.95, x, 0.6, 0, C.pink, 0.035)), box(0.16, 0.72, 0.93, 0, 0.48, 0, C.pink, 0.02),
  ...[-OVEN.side, OVEN.side].flatMap((x) => [
    slab(0.78, 0.66, 0.02, x, 0.48, OVEN.back, LINER), slab(0.78, 0.02, 0.86, x, 0.165, 0.01, LINER), slab(0.78, 0.02, 0.86, x, 0.797, 0.01, LINER),
    ...[-1, 1].flatMap((k) => [slab(0.015, 0.66, 0.86, x + k * 0.378, 0.48, 0.01, LINER), ...OVEN.shelf.map((y) => slab(0.02, 0.02, 0.8, x + k * 0.36, y - 0.022, 0.0, C.steelDark))]),
    ...OVEN.shelf.flatMap((y) => [...[-0.32, 0.36].map((z) => pill(0.007, 0.7, x, y - 0.01, z, C.steel, [0, 0, Math.PI / 2])), ...Array.from({ length: 9 }, (_, i) => slab(0.007, 0.007, 0.7, x - 0.32 + i * 0.08, y - 0.01, 0.02, C.steel))]),
  ]),
  box(1.96, 0.09, 1.0, 0, 1.12, 0, C.vanilla, 0.04), box(1.8, 0.012, 0.02, 0, 0.825, 0.474, C.vanilla, 0.005),
  // The two small knobs either side work the hob.
  ...[-0.72, -0.5, 0.5, 0.72].flatMap((x) => [cyl(0.045, 0.05, 0.05, x, 0.955, 0.495, C.butter, [Math.PI / 2, 0, 0], 16), slab(0.01, 0.045, 0.012, x, 0.965, 0.522, C.woodDark)]),
  cyl(0.17, 0.17, 0.02, -0.45, 1.175, 0.05, C.cocoa), cyl(0.17, 0.17, 0.02, 0.45, 1.175, 0.05, C.cocoa),
  // Kettle
  ball(0.16, 0.45, 1.3, 0.05, C.mint, [1, 0.85, 1]), cyl(0.02, 0.035, 0.16, 0.63, 1.33, 0.05, C.mint, [0, 0, -0.9], 8), ring(0.1, 0.014, 0.45, 1.42, 0.05, C.woodDark, undefined, Math.PI), ball(0.025, 0.45, 1.44, 0.05, C.woodDark, undefined, undefined, 8),
  // Hood: a four-sided funnel, squared up before it's flattened.
  custom(() => new THREE.CylinderGeometry(0.4, 1.12, 0.42, 4, 1).rotateY(Math.PI / 4).toNonIndexed(), 0, 2.15, -0.12, C.copper, undefined, [1, 1, 0.57]), box(1.62, 0.09, 0.94, 0, 1.92, -0.12, C.copper, 0.03), box(0.55, 0.6, 0.36, 0, 2.5, -0.14, C.copper, 0.05),
];
/** One door, hinged along its bottom edge. */
export const ovenDoor = (): Part[] => [
  box(0.8, 0.13, 0.05, 0, 0.6, 0, C.vanilla, 0.022), box(0.8, 0.11, 0.05, 0, 0.055, 0, C.vanilla, 0.022), ...[-0.345, 0.345].map((x) => box(0.11, 0.62, 0.05, x, 0.33, 0, C.vanilla, 0.022)),
  pill(0.02, 0.5, 0, 0.6, 0.075, C.copper, [0, 0, Math.PI / 2]), ...[-0.22, 0.22].map((x) => cyl(0.014, 0.014, 0.06, x, 0.6, 0.045, C.copper, [Math.PI / 2, 0, 0], 8)),
  ...[-0.285, 0.285].map((x) => slab(0.012, 0.42, 0.03, x, 0.325, -0.012, C.dark)), ...[0.115, 0.532].map((y) => slab(0.58, 0.012, 0.03, 0, y, -0.012, C.dark)),
];
export const ovenKnob = (): Part[] => [cyl(0.078, 0.088, 0.05, 0, 0, 0.025, C.butter, [Math.PI / 2, 0, 0], 26), box(0.03, 0.15, 0.035, 0, 0, 0.062, '#ffe9ad', 0.012), slab(0.012, 0.05, 0.008, 0, 0.046, 0.082, C.strawberry), ...Array.from({ length: 18 }, (_, i) => ball(0.0085, Math.cos(i * 0.349) * 0.085, Math.sin(i * 0.349) * 0.085, 0.024, '#e8b94c', undefined, undefined, 6))];
/** The heating bars, top and bottom. They glow by temperature. */
export const ovenBars = (): Part[] => [-OVEN.side, OVEN.side].flatMap((x) => [0.183, 0.775].flatMap((y) => [-0.25, -0.08, 0.09, 0.26].map((z) => pill(0.0105, 0.62, x, y, z, '#ffffff', [0, 0, Math.PI / 2]))));

export const fridge = (): Part[] => [
  box(1.05, 1.82, 0.82, 0, 0.98, 0, C.mint, 0.16), box(0.97, 0.62, 0.06, 0, 1.5, 0.4, '#b9e5cd', 0.09), box(0.97, 1.0, 0.06, 0, 0.64, 0.4, '#b9e5cd', 0.09),
  pill(0.022, 0.26, 0.37, 1.42, 0.47, C.vanilla), pill(0.022, 0.4, 0.37, 0.82, 0.47, C.vanilla),
  slab(0.8, 0.08, 0.6, 0, 0.05, 0, C.dark), box(0.18, 0.18, 0.01, -0.16, 1.02, 0.435, C.butter, 0.02, [0, 0, 0.12]), ball(0.028, -0.16, 1.1, 0.445, C.strawberry, undefined, undefined, 8),
  box(0.16, 0.2, 0.01, 0.06, 0.92, 0.435, C.vanilla, 0.02, [0, 0, -0.1]),
];

export const pantry = (): Part[] => [
  slab(1.8, 1.7, 0.05, 0, 0.87, -0.27, C.woodLight), box(0.07, 1.72, 0.56, -0.87, 0.86, 0, C.wood, 0.02), box(0.07, 1.72, 0.56, 0.87, 0.86, 0, C.wood, 0.02),
  ...[0.12, 0.72, 1.22, 1.7].map((y) => box(1.74, 0.05, 0.56, 0, y, 0, C.wood, 0.02)),
  ...sack(-0.55, 0.145, 0, C.cream, C.strawberry), ...sack(-0.1, 0.145, 0.03, '#f1dcb6', C.mintDeep), box(0.44, 0.3, 0.38, 0.5, 0.3, 0, C.woodLight, 0.03), ball(0.09, 0.4, 0.48, 0.05, '#ffd95a'), ball(0.09, 0.56, 0.48, -0.02, '#ffd95a'), ball(0.08, 0.5, 0.5, 0.1, '#f3b34c'),
  ...jar(-0.65, 0.745, 0, '#fff', 0.26), ...jar(-0.42, 0.745, 0, '#c98f55', 0.22), ...jar(-0.19, 0.745, 0, '#6d4230', 0.26), ...jar(0.04, 0.745, 0, '#8db255', 0.2), ...jar(0.27, 0.745, 0, '#f2ad3c', 0.24), ...jar(0.5, 0.745, 0, '#e3b678', 0.2), ...jar(0.7, 0.745, 0, '#ffb3c7', 0.24, 0.075),
  ...pot(-0.6, 1.245, 0, C.strawberry, 0.8), ball(0.17, -0.6, 1.5, 0, C.leaf), box(0.12, 0.3, 0.2, -0.24, 1.4, 0, C.pink, 0.02), box(0.1, 0.34, 0.2, -0.12, 1.415, 0, C.butter, 0.02), box(0.1, 0.27, 0.2, 0, 1.38, 0, C.mint, 0.02), box(0.1, 0.3, 0.2, 0.12, 1.39, 0, C.vanilla, 0.02, [0, 0, -0.18]),
  ...jar(0.42, 1.245, 0, '#ee5a6f', 0.2), ...jar(0.66, 1.245, 0, '#5b6fc4', 0.18),
];

export const rack = (): Part[] => [
  ...[-0.6, 0.6].flatMap((x) => [-0.28, 0.28].map((z) => cyl(0.025, 0.025, 1.5, x, 0.77, z, C.copper, undefined, 8))),
  ...[-0.6, 0.6].flatMap((x) => [-0.28, 0.28].map((z) => ball(0.05, x, 0.04, z, C.dark, undefined, undefined, 8))),
  ...[0.3, 0.72, 1.14].flatMap((y) => [
    slab(1.2, 0.02, 0.03, 0, y, -0.28, C.copper), slab(1.2, 0.02, 0.03, 0, y, 0.28, C.copper),
    ...Array.from({ length: 11 }, (_, i) => slab(0.016, 0.014, 0.56, -0.55 + i * 0.11, y, 0, C.steelDark)),
  ]),
  ball(0.04, -0.6, 1.53, -0.28, C.copper), ball(0.04, 0.6, 1.53, -0.28, C.copper), ball(0.04, -0.6, 1.53, 0.28, C.copper), ball(0.04, 0.6, 1.53, 0.28, C.copper),
];
export const RACK_Y = [0.72, 1.14, 0.3];

export const prep = (): Part[] => [
  box(3.0, 0.74, 0.9, 0, 0.43, 0, C.mint, 0.05), box(3.24, 0.1, 1.08, 0, 0.84, 0, C.woodLight, 0.045),
  ...[-1, 1].flatMap((k) => [...drawers(2.9, 0, 0.455, 0.51, 0.2, 4, C.vanilla, C.copper), ...drawers(2.9, 0, 0.455, 0.12, 0.34, 4, C.vanilla, C.copper)].map((p) => ({ ...p, pos: [p.pos[0], p.pos[1], p.pos[2] * k] as const }))),
];

export const decor = (): Part[] => [
  box(1.55, 0.72, 0.9, 0, 0.42, 0, C.pink, 0.05), box(1.75, 0.1, 1.08, 0, 0.83, 0, C.vanilla, 0.045),
  ...drawers(1.45, 0, 0.455, 0.14, 0.52, 2, C.vanilla, C.copper),
  cyl(0.14, 0.18, 0.05, 0, 0.905, 0.05, C.copper), cyl(0.04, 0.04, 0.08, 0, 0.95, 0.05, C.copper), cyl(0.36, 0.36, 0.03, 0, 1.0, 0.05, C.vanilla, undefined, 32),
  ...jar(-0.62, 0.88, -0.28, '#ff8fb1', 0.15, 0.065), ...jar(-0.45, 0.88, -0.32, '#8fd3c0', 0.15, 0.065), ...jar(-0.28, 0.88, -0.35, '#ffd66e', 0.15, 0.065),
  cone(0.07, 0.24, 0.62, 0.95, 0.2, C.vanilla, [Math.PI / 2, 0, 0.6], 12), cone(0.02, 0.06, 0.55, 0.95, 0.3, C.steel, [Math.PI / 2, 0, 0.6], 8),
  cyl(0.1, 0.075, 0.09, 0.6, 0.925, -0.25, C.mint, undefined, 14), ball(0.05, 0.57, 0.98, -0.25, '#ee5a6f', undefined, undefined, 8), ball(0.05, 0.64, 0.98, -0.22, '#ee5a6f', undefined, undefined, 8), ball(0.05, 0.6, 0.99, -0.3, '#ee5a6f', undefined, undefined, 8),
];

/** Reading stand; faces -X, where the player stands. */
export const recipeStand = (): Part[] => [
  box(0.7, 0.08, 0.7, 0, 0.05, 0, C.woodDark, 0.03), cyl(0.07, 0.1, 0.8, 0, 0.47, 0, C.wood), box(0.62, 0.05, 1.0, -0.02, 0.96, 0, C.wood, 0.03, [0, 0, 0.42]),
  box(0.5, 0.035, 0.43, -0.03, 1.0, -0.22, C.vanilla, 0.015, [0.05, 0, 0.42]), box(0.5, 0.035, 0.43, -0.03, 1.0, 0.22, C.vanilla, 0.015, [-0.05, 0, 0.42]),
  ...[0, 1, 2, 3].map((i) => slab(0.02, 0.006, 0.28, -0.17 + i * 0.09, 0.965 + i * 0.04, -0.22, '#c9b49c', [0.05, 0, 0.42])),
  ball(0.07, -0.02, 1.04, 0.2, C.strawberry, [1, 0.3, 1], [0, 0, 0.42], 10), slab(0.05, 0.01, 0.3, 0.14, 1.09, 0.22, '#c9b49c', [-0.05, 0, 0.42]), slab(0.52, 0.012, 0.04, -0.03, 1.025, 0, C.strawberry, [0, 0, 0.42]),
];

export const counter = (): Part[] => [
  box(3.5, 0.82, 0.62, 0.55 - 1.1, 0.42, 0, C.vanilla, 0.04), box(3.6, 0.09, 0.8, -0.55, 0.88, 0, C.woodLight, 0.04),
  ...Array.from({ length: 6 }, (_, i) => box(0.5, 0.58, 0.03, -2.0 + i * 0.58, 0.43, 0.31, i % 2 ? C.pink : '#ffd0db', 0.03)), slab(3.5, 0.08, 0.66, -0.55, 0.05, 0, C.cocoa),
  // Till
  box(0.46, 0.16, 0.38, 0.1, 1.0, -0.04, C.mint, 0.04), box(0.42, 0.2, 0.05, 0.1, 1.2, 0.08, C.mint, 0.03, [0.35, 0, 0]), box(0.3, 0.12, 0.02, 0.1, 1.21, 0.045, C.dark, 0.01, [0.35, 0, 0]),
  ...[0, 1, 2].flatMap((i) => [0, 1].map((j) => box(0.07, 0.03, 0.06, 0.0 + i * 0.1, 1.09, -0.18 + j * 0.08, [C.butter, C.vanilla, C.strawberry][i]!, 0.012))),
  // Bell and flowers
  ball(0.075, -0.45, 0.935, 0.1, C.butter, [1, 0.75, 1]), ball(0.018, -0.45, 1.0, 0.1, C.copper, undefined, undefined, 8), cyl(0.09, 0.09, 0.015, -0.45, 0.93, 0.1, C.copper),
  ...pot(-1.75, 0.92, 0, C.butter, 0.6), ...bloom(-1.8, 1.04, 0, C.pink, 1.1), ...bloom(-1.7, 1.04, 0.05, C.vanilla, 1.2), ...bloom(-1.74, 1.04, -0.05, C.strawberry, 1), ball(0.08, -1.75, 1.08, 0, C.leaf, [1.1, 0.7, 1.1]),
];

export const displayCase = (): Part[] => [
  box(4.4, 0.46, 0.78, 0, 0.24, 0, C.pink, 0.05), slab(4.36, 0.07, 0.8, 0, 0.05, 0, C.cocoa),
  ...Array.from({ length: 7 }, (_, i) => box(0.52, 0.28, 0.03, -1.86 + i * 0.62, 0.27, 0.39, C.vanilla, 0.03)),
  slab(4.28, 0.03, 0.7, 0, 0.485, 0, C.vanilla), slab(4.24, 0.022, 0.46, 0, 0.84, -0.1, C.vanilla),
  ...[-2.16, 0, 2.16].flatMap((x) => [slab(0.04, 0.74, 0.04, x, 0.85, -0.35, C.copper), slab(0.04, 0.74, 0.04, x, 0.85, 0.35, C.copper)]),
  ...[-0.37, 0.37].map((z) => box(4.42, 0.06, 0.07, 0, 1.22, z, C.woodLight, 0.025)), ...[-2.175, 0, 2.175].map((x) => box(0.07, 0.06, 0.8, x, 1.22, 0, C.woodLight, 0.025)),
];
/** Where trays sit inside the display case. */
export const DISPLAY_SPOTS = [...[-1.62, -0.54, 0.54, 1.62].map((x) => ({ x, y: 0.855, z: -0.1 })), ...[-1.62, -0.54, 0.54, 1.62].map((x) => ({ x, y: 0.505, z: 0.05 }))];

export const bin = (): Part[] => [cyl(0.26, 0.2, 0.55, 0, 0.29, 0, C.mintDeep), cyl(0.28, 0.28, 0.06, 0, 0.59, 0, C.mint), ball(0.05, 0, 0.65, 0, C.vanilla, undefined, undefined, 8), ball(0.05, -0.07, 0.35, 0.215, C.vanilla, [1, 1.3, 0.3], undefined, 8), ball(0.05, 0.07, 0.35, 0.215, C.vanilla, [1, 1.3, 0.3], undefined, 8)];

const sink = (): Part[] => [
  box(2.2, 0.76, 0.66, 0, 0.42, 0, C.mint, 0.05), box(2.26, 0.09, 0.74, 0, 0.85, 0, C.vanilla, 0.04), ...drawers(2.1, 0, 0.34, 0.12, 0.56, 4, C.vanilla, C.copper),
  box(0.7, 0.03, 0.42, -0.45, 0.89, 0.02, C.steelDark, 0.01), cyl(0.02, 0.02, 0.3, -0.45, 1.04, -0.24, C.copper, undefined, 8), ring(0.08, 0.018, -0.45, 1.19, -0.16, C.copper, [0, Math.PI / 2, 0], Math.PI),
  ...pot(0.85, 0.89, -0.05, C.pink, 0.75), ball(0.13, 0.85, 1.12, -0.05, C.leafLight), ball(0.09, 0.93, 1.18, 0, C.leaf), cyl(0.1, 0.1, 0.02, 0.35, 0.91, 0.05, C.pink), cyl(0.1, 0.1, 0.02, 0.35, 0.93, 0.05, C.vanilla), cyl(0.1, 0.1, 0.02, 0.35, 0.95, 0.05, C.butter), cyl(0.05, 0.04, 0.09, 0.35, 1.0, 0.05, C.mint),
];



const tree = (a: string, b: string, blossom?: string): Part[] => [
  cyl(0.13, 0.19, 1.2, 0, 0.6, 0, C.woodDark), cyl(0.05, 0.08, 0.5, 0.2, 1.1, 0, C.woodDark, [0, 0, -0.8], 8),
  ball(0.85, 0, 1.95, 0, a, [1, 0.88, 1]), ball(0.6, 0.55, 1.7, 0.2, b), ball(0.58, -0.5, 1.65, 0.25, a), ball(0.55, 0.05, 2.45, -0.1, b), ball(0.5, -0.1, 1.6, 0.6, b),
  ...(blossom ? Array.from({ length: 16 }, (_, i) => ball(0.07, Math.cos(i * 2.4) * (0.5 + (i % 4) * 0.12), 1.75 + (i % 6) * 0.16, 0.35 + Math.sin(i * 2.4) * 0.6, blossom, undefined, undefined, 6)) : []),
];
const bush = (c: string, f?: string): Part[] => [ball(0.32, 0, 0.22, 0, c, [1.1, 0.85, 1]), ball(0.24, 0.27, 0.18, 0.05, c, [1, 0.9, 1]), ball(0.22, -0.26, 0.17, 0.04, c), ...(f ? [0, 1, 2, 3, 4].map((i) => ball(0.045, -0.3 + i * 0.15, 0.34 + (i % 2) * 0.08, 0.24, f, undefined, undefined, 6)) : [])];

const flowerBed = (w: number, seed: number): Part[] => {
  const colors = [C.pink, C.strawberry, C.butter, C.vanilla, '#c9b3ea'];
  const n = Math.floor(w / 0.22);
  return [
    box(w, 0.22, 0.6, 0, 0.11, 0, C.woodLight, 0.04), box(w - 0.1, 0.06, 0.5, 0, 0.21, 0, '#8d5f48', 0.02),
    ...Array.from({ length: n }, (_, i) => {
      const x = -w / 2 + 0.16 + (i * (w - 0.32)) / (n - 1);
      const k = (i * 7 + seed) % 5;
      return [...bloom(x, 0.2, ((i * 13 + seed) % 5) * 0.08 - 0.16, colors[k]!, 1.35 + (k % 3) * 0.2), ball(0.09, x + 0.08, 0.27, 0.04, i % 2 ? C.leaf : C.leafLight, [1, 0.7, 1], undefined, 8)];
    }).flat(),
  ];
};

const lamp = (): Part[] => [cyl(0.13, 0.17, 0.12, 0, 0.06, 0, C.mintDeep), cyl(0.04, 0.05, 2.0, 0, 1.05, 0, C.mintDeep), cone(0.24, 0.16, 0, 2.42, 0, C.mintDeep), ring(0.2, 0.02, 0, 1.85, 0, C.mintDeep, [Math.PI / 2, 0, 0])];

export const market = (): Part[] => {
  const crate = (x: number, z: number, fruit: string, r: number, n: number): Part[] => [
    box(0.62, 0.2, 0.5, x, 0.94, z, C.woodLight, 0.025, [0.22, 0, 0]), ...Array.from({ length: n }, (_, i) => ball(r, x - 0.22 + (i % 4) * 0.145, 1.06 - Math.floor(i / 4) * 0.035, z - 0.13 + Math.floor(i / 4) * 0.14, fruit, undefined, undefined, 10)),
  ];
  return [
    box(2.5, 0.14, 1.1, 0, 0.72, 0, C.wood, 0.03), box(2.4, 0.34, 0.95, 0, 0.5, 0, C.mint, 0.04), ...[-0.8, 0, 0.8].map((x) => box(0.64, 0.22, 0.03, x, 0.5, 0.49, C.vanilla, 0.03)),
    ...[-0.85, 0.85].flatMap((x) => [0.5, -0.5].flatMap((z) => [ring(0.27, 0.045, x, 0.3, z, C.woodDark, undefined), ball(0.06, x, 0.3, z, C.copper, undefined, undefined, 8), slab(0.5, 0.03, 0.03, x, 0.3, z, C.woodDark), slab(0.03, 0.5, 0.03, x, 0.3, z, C.woodDark)])),
    ...[-1.15, 1.15].flatMap((x) => [0.48, -0.48].map((z) => cyl(0.03, 0.03, 1.4, x, 1.45, z, C.vanilla, undefined, 8))),
    ...Array.from({ length: 8 }, (_, i) => box(0.335, 0.06, 1.65, -1.155 + i * 0.33, 2.17, 0.08, i % 2 ? C.vanilla : C.strawberry, 0.02, [0.24, 0, 0])),
    ...Array.from({ length: 8 }, (_, i) => cyl(0.165, 0.165, 0.05, -1.155 + i * 0.33, 1.95, 0.88, i % 2 ? C.vanilla : C.strawberry, [Math.PI / 2 + 0.1, 0, 0], 16)),
    ...crate(-0.8, 0.22, '#ee5a6f', 0.066, 12), ...crate(0, 0.22, '#ffd95a', 0.07, 12), ...crate(0.8, 0.22, '#5b6fc4', 0.058, 12), ...sack(-0.8, 0.79, -0.3, C.cream, C.strawberry), ...sack(-0.3, 0.79, -0.3, '#f1dcb6', C.mintDeep), ...jar(0.3, 0.79, -0.3, '#f2ad3c', 0.26), ...jar(0.55, 0.79, -0.3, '#fff', 0.26), ...jar(0.85, 0.79, -0.3, '#6d4230', 0.26),
  ];
};

/** Desk and computer against the left wall; the screen faces +X. */
export const computerDesk = (): Part[] => [
  box(0.8, 0.06, 1.5, 0, 0.72, 0, C.woodLight, 0.025), box(0.7, 0.68, 0.36, 0.02, 0.35, 0.52, C.vanilla, 0.03), ...[0.18, 0.4, 0.6].map((y) => box(0.02, 0.17, 0.3, 0.375, y - 0.02, 0.52, C.pink, 0.02)), ...[0.18, 0.4, 0.6].map((y) => ball(0.018, 0.39, y - 0.02, 0.52, C.copper, undefined, undefined, 8)),
  box(0.06, 0.7, 0.06, -0.33, 0.35, -0.68, C.wood, 0.015), box(0.06, 0.7, 0.06, 0.33, 0.35, -0.68, C.wood, 0.015),
  box(0.2, 0.02, 0.28, -0.14, 0.76, -0.12, C.vanilla, 0.01), box(0.05, 0.16, 0.08, -0.18, 0.84, -0.12, C.vanilla, 0.015), box(0.07, 0.5, 0.78, -0.16, 1.16, -0.12, C.vanilla, 0.03),
  box(0.17, 0.02, 0.46, 0.18, 0.765, -0.14, C.pink, 0.01), ...Array.from({ length: 30 }, (_, i) => box(0.032, 0.012, 0.032, 0.13 + Math.floor(i / 10) * 0.045, 0.78, -0.33 + (i % 10) * 0.042, i % 7 ? C.vanilla : C.butter, 0.006)), ball(0.036, 0.2, 0.765, 0.2, C.vanilla, [1.35, 0.55, 0.9]),
  cyl(0.045, 0.04, 0.1, 0.0, 0.8, 0.4, C.mint, undefined, 14), ring(0.026, 0.008, 0.0, 0.8, 0.45, C.mint, [0, Math.PI / 2, 0], undefined, 12), cyl(0.05, 0.04, 0.08, -0.2, 0.79, 0.6, C.strawberry), ball(0.08, -0.2, 0.9, 0.6, C.leaf),
  // Swivel chair
  cyl(0.2, 0.2, 0.07, 0.72, 0.36, -0.12, C.pink), cyl(0.03, 0.03, 0.26, 0.72, 0.2, -0.12, C.steelDark), ...[0, 1, 2, 3, 4].map((i) => pill(0.018, 0.17, 0.72 + Math.cos(i * 1.257) * 0.11, 0.05, -0.12 + Math.sin(i * 1.257) * 0.11, C.steelDark, [0, -i * 1.257, Math.PI / 2])),
];

export const signStand = (): Part[] => [box(0.62, 0.86, 0.05, 0, 0.45, 0.13, C.wood, 0.03, [-0.17, 0, 0]), box(0.62, 0.86, 0.05, 0, 0.45, -0.13, C.wood, 0.03, [0.17, 0, 0]), ball(0.05, 0, 0.9, 0, C.strawberry, [2.6, 0.7, 0.8], undefined, 10)];

const house = (body: string, roof: string): Part[] => [
  box(3.4, 2.6, 2.6, 0, 1.3, 0, body, 0.08), custom(() => new THREE.CylinderGeometry(0.02, 2.75, 1.5, 4, 1), 0, 3.3, 0, roof, [0, Math.PI / 4, 0], [1, 1, 0.82]), box(0.7, 1.25, 0.08, 0, 0.65, 1.3, C.wood, 0.04),
  ...[-1.05, 1.05].flatMap((x) => [box(0.72, 0.8, 0.06, x, 1.45, 1.3, C.vanilla, 0.04), box(0.56, 0.62, 0.06, x, 1.45, 1.32, '#bfe2e6', 0.03), box(0.8, 0.14, 0.2, x, 0.98, 1.38, C.strawberry, 0.04)]), box(0.4, 0.9, 0.4, 0.9, 3.5, -0.2, body, 0.04),
];

const fence = (len: number): Part[] => {
  const n = Math.round(len / 0.42);
  return [box(len, 0.05, 0.04, 0, 0.22, 0, C.vanilla, 0.01), box(len, 0.05, 0.04, 0, 0.44, 0, C.vanilla, 0.01), ...Array.from({ length: n }, (_, i) => [box(0.1, 0.58, 0.035, -len / 2 + (i + 0.5) * (len / n), 0.31, 0.02, C.vanilla, 0.015), ball(0.05, -len / 2 + (i + 0.5) * (len / n), 0.6, 0.02, C.vanilla, [1, 1, 0.4], undefined, 8)]).flat()];
};

/** Scenery that isn't interactive. Interactive furniture comes from the registry. */
export function indoorScenery(): Placed[] {
  return [
    place(sink(), 3.6, 0, -4.55),
  ];
}
export function outdoorScenery(): Placed[] {
  const blossom = () => tree('#ffc4d2', '#ffd6df', '#fff3f5');
  return [
    place(flowerBed(4.4, 1), -4.4, 0, 5.65), place(flowerBed(3.4, 3), 5.1, 0, 5.65),
    place(blossom(), -11.2, 0, 6.2), place(tree(C.leaf, C.leafLight), -17.8, 0, 7.0, 1), place(tree(C.leafLight, C.leaf), -10.6, 0, 0.6, 2, 1.1), place(tree(C.leaf, C.leafLight), 21.5, 0, 8.2, 1), place(blossom(), 21.8, 0, -1.6, 2.4), place(blossom(), 14.6, 0, 9.4, 1.2),
    ...[3.2, -3.4, -11, 11].map((x) => place(lamp(), x, 0, 11.2)),
    place(fence(21), -11.5, 0, 16), place(fence(24), 14, 0, 16), place(fence(23), -22, 0, 4.2, Math.PI / 2), place(fence(23), 26, 0, 4.2, Math.PI / 2),
    ...[[-12.5, 4], [-9, 5.2], [-20.5, 10.8], [-8.8, -6.2], [-13.6, -4], [-19.5, 1.5], [23.6, 5], [24, 11], [20, -6.4], [-16.6, 11.1]].map(([x, z], i) => place(bush([C.leaf, C.leafLight, C.leafDark][i % 3]!, [C.vanilla, C.pink, undefined, C.butter][i % 4]), x!, 0, z!, i, 1.1)),
    // Neighbours across the lane and behind.
    ...[[-17, 23, C.cream, C.strawberry], [-10, 23.6, '#ffe0e6', C.mintDeep], [-3, 23, '#dff2e6', C.copper], [4, 23.7, '#fff0c8', '#c79ac9'], [11, 23, '#e6e2f6', C.strawberry], [18, 23.5, C.cream, C.mintDeep]].map(([x, z, a, b]) => place(house(a as string, b as string), x as number, 0, z as number, Math.PI)),
    place(house('#ffe9d2', C.mintDeep), -27.5, 0, 3, Math.PI / 2), place(house('#e6e2f6', C.strawberry), 31.5, 0, 4, -Math.PI / 2), place(house('#dff2e6', C.copper), -6, 0, -14), place(house(C.cream, '#c79ac9'), 3, 0, -14.5), place(house('#ffe0e6', C.mintDeep), 13, 0, -14),
    ...[[-21, 20], [21.5, 20], [-15, -11], [19, -11], [0, -12], [-25, -3], [29.5, -3], [7.5, 21], [-6.6, 20.8], [9, -12.5]].map(([x, z], i) => place(i % 3 === 1 ? blossom() : tree([C.leaf, '', C.leafLight][i % 3]!, [C.leafLight, '', C.leaf][i % 3]!), x!, 0, z!, i, 1.1 + (i % 3) * 0.15)),
  ];
}
