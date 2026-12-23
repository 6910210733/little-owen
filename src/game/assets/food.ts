import * as THREE from 'three';
import type { Category, Deco, Doneness, Frost, RecipeVersion } from '../../core/schema';
import { inside, ball, box, custom, cyl, pill, ring, slab, type Group, type Part } from './build';
import { decoGroups, decorParts } from './decorModels';

const mixHex = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

/** Colour of the crumb, from what's in the bowl. */
export function crumbColor(r: Pick<RecipeVersion, 'ingredients'>, state: Doneness | 'dough' = 'perfect'): string {
  const has = (id: string) => r.ingredients.find((l) => l.id === id)?.qty ?? 0;
  let c = '#f6dcae';
  const tint = (hex: string, amount: number) => { if (amount > 0) c = mixHex(c, hex, Math.min(0.85, amount)); };
  tint('#7a4a35', has('cocoa') / 45);
  tint('#a9c96a', has('matcha') / 14);
  tint('#a8d58c', has('pandan') / 45);
  tint('#f0a45a', has('thaitea') / 14);
  tint('#f7a9b4', has('strawberry') / 180);
  tint('#c79a62', has('brownsugar') / 260 + has('cinnamon') / 40);
  tint('#ffd98a', (has('banana') + has('mango') + has('honey')) / 420);
  tint('#e8795a', has('chili') / 30);
  if (state === 'dough' || state === 'raw') return mixHex(c, '#fff3da', 0.45);
  if (state === 'under') return mixHex(c, '#ffe9bf', 0.3);
  if (state === 'perfect') return mixHex(c, '#e0a055', 0.3);
  if (state === 'dark') return mixHex(c, '#96592f', 0.62);
  return mixHex(c, '#3a2a26', 0.85);
}

export const TOPPING_COLORS: Record<string, string> = {
  whip: '#fffaf2', strawberry: '#ee5a6f', blueberry: '#5b6fc4', banana: '#ffe07a', mango: '#ffb52e', sprinkles: '#ff8fb1', icing: '#ffb3c7',
  chocchip: '#5c3524', whitechoc: '#fff0cf', almond: '#e3b678', cashew: '#f0d5a0', rosepetal: '#f48aa6',
};

export const PIECES: Record<Category, number> = { cookie: 8, bread: 1, cake: 1, muffin: 6, tart: 6, pastry: 6, cupcake: 6, donut: 6, macaron: 8, brownie: 6, pie: 1, roll: 1, bun: 6, fried: 6, waffle: 6, steamed: 6 };
/** One big thing on a plate, rather than several on a tray. */
export const isWhole = (c: Category) => PIECES[c] === 1;
export const decoLimit = (c: Category) => (isWhole(c) ? 200 : 40);
const at = (parts: Part[], x: number, y: number, z: number): Part[] => parts.map((p) => ({ ...p, pos: [p.pos[0] + x, p.pos[1] + y, p.pos[2] + z] as const }));
const small = (id: string, k = 0.7): Part[] => decorParts(id).map((p) => ({ ...p, pos: [p.pos[0] * k, p.pos[1] * k, p.pos[2] * k] as const, scale: [(p.scale?.[0] ?? 1) * k, (p.scale?.[1] ?? 1) * k, (p.scale?.[2] ?? 1) * k] as const }));
/** Icing running over an edge at radius r. */
const drips = (r: number, y: number, c: string, n: number, size: number): Part[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, l = 0.5 + ((i * 7) % 5) * 0.28; return pill(size, size * 2.2 * l, Math.cos(a) * r, y - size * l * 1.3, Math.sin(a) * r, c); });

export const PLAIN: Frost = { base: null, drip: null };

/** One piece, or one whole cake or loaf, sitting on y = 0. Icing colours come from the decorating studio. */
export function piece(r: RecipeVersion, state: Doneness | 'dough', frost: Frost = PLAIN, decorated = false): Part[] {
  // Steam never browns anything.
  const pale = r.category === 'steamed' && (state === 'perfect' || state === 'under' || state === 'dark');
  const c = pale ? mixHex(crumbColor(r, 'dough'), '#fffaf0', state === 'dark' ? 0.1 : 0.45) : crumbColor(r, state), raw = state === 'dough', burnt = state === 'burnt';
  const dark = mixHex(c, '#8a532c', raw ? 0.08 : 0.32);
  const has = (id: string) => r.ingredients.some((l) => l.id === id);
  const bits = decorated ? [] : ['chocchip', 'whitechoc', 'almond', 'cashew', 'blueberry', 'strawberry', 'mango', 'rosepetal'].filter(has);
  const out: Part[] = [];
  const dots = (radius: number, y: number, n: number) => bits.forEach((b, k) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + k, d = radius * Math.sqrt((i + 0.6) / n); out.push(...at(small(b), Math.cos(a) * d, y, Math.sin(a) * d)); } });
  const { base, drip } = frost;
  const ice = burnt ? null : base;
  switch (r.category) {
    case 'cookie':
      out.push(cyl(raw ? 0.075 : 0.092, raw ? 0.08 : 0.1, raw ? 0.045 : 0.032, 0, 0.018, 0, c, undefined, 18), ball(raw ? 0.075 : 0.092, 0, raw ? 0.04 : 0.032, 0, c, [1, 0.24, 1]));
      if (ice) out.push(ball(0.082, 0, 0.04, 0, ice, [1, 0.24, 1]));
      dots(0.07, raw ? 0.05 : 0.048, 4);
      if (!bits.length && !ice && !decorated) out.push(ring(0.05, 0.007, 0, 0.05, 0, dark, [Math.PI / 2, 0, 0]));
      if (drip) out.push(ring(0.05, 0.007, 0, 0.058, 0, drip, [Math.PI / 2, 0, 0]));
      break;
    case 'bread':
      out.push(box(0.5, 0.17, 0.26, 0, 0.09, 0, dark, 0.07), ...[-0.15, 0, 0.15].map((x) => ball(0.125, x, raw ? 0.15 : 0.19, 0, x ? c : mixHex(c, dark, 0.2), [0.86, raw ? 0.55 : 0.8, 1.02])));
      if (ice) out.push(...[-0.15, 0, 0.15].map((x) => ball(0.118, x, 0.205, 0, ice, [0.86, 0.76, 0.9])));
      if (drip) out.push(...[-0.18, -0.08, 0.02, 0.12, 0.2].map((x, i) => pill(0.009, 0.12, x, 0.29 - Math.abs(i - 2) * 0.004, 0, drip, [Math.PI / 2, 0, 0.35])));
      bits.forEach((b, k) => { for (let i = 0; i < 6; i++) out.push(...at(small(b), -0.19 + i * 0.076, 0.275, ((i * 3 + k) % 3) * 0.05 - 0.05)); });
      break;
    case 'cake': {
      if (raw) { out.push(cyl(0.225, 0.22, 0.13, 0, 0.065, 0, '#c9cfd4', undefined, 28), cyl(0.21, 0.21, 0.02, 0, 0.125, 0, c, undefined, 28)); break; }
      if (ice) {
        // Fully iced: smooth sides, soft shoulder.
        out.push(cyl(0.218, 0.22, 0.2, 0, 0.1, 0, ice, undefined, 40), ring(0.205, 0.014, 0, 0.2, 0, ice, [Math.PI / 2, 0, 0], undefined, 40), cyl(0.206, 0.206, 0.02, 0, 0.205, 0, ice, undefined, 40));
      } else {
        const cream = decorated ? '#fff8ef' : dark;
        out.push(cyl(0.21, 0.215, 0.09, 0, 0.045, 0, c, undefined, 32), cyl(0.213, 0.213, 0.025, 0, 0.102, 0, decorated ? '#fff6ea' : dark, undefined, 32), cyl(0.21, 0.21, 0.08, 0, 0.155, 0, c, undefined, 32), cyl(0.212, 0.216, 0.02, 0, 0.204, 0, cream, undefined, 32));
      }
      if (drip) out.push(cyl(0.21, 0.219, 0.014, 0, 0.215, 0, drip, undefined, 40), ...drips(0.217, 0.207, drip, 20, 0.0125));
      break;
    }
    case 'muffin': case 'cupcake': {
      const cup = r.category === 'cupcake', paper = cup ? '#a9dcc0' : '#ffb9c9';
      out.push(cyl(0.085, 0.06, 0.09, 0, 0.045, 0, paper, undefined, 18), ...Array.from({ length: 12 }, (_, i) => cyl(0.004, 0.003, 0.088, Math.cos(i * 0.5236) * 0.0745, 0.045, Math.sin(i * 0.5236) * 0.0745, '#fffaf0', undefined, 4)), ball(raw ? 0.08 : cup ? 0.09 : 0.1, 0, raw ? 0.085 : cup ? 0.095 : 0.115, 0, raw ? c : mixHex(c, dark, 0.35), [1, raw ? 0.3 : cup ? 0.4 : 0.72, 1]));
      if (ice || (cup && decorated && !raw)) { const k = ice ?? '#fffaf2', y = cup ? 0.122 : 0.17; out.push(cyl(0.062, 0.08, 0.03, 0, y, 0, k, undefined, 20), cyl(0.044, 0.062, 0.028, 0, y + 0.026, 0, k, undefined, 18), cyl(0.024, 0.044, 0.026, 0, y + 0.05, 0, k, undefined, 16), ball(0.024, 0, y + 0.063, 0, k, [1, 0.8, 1], undefined, 12)); }
      if (drip) out.push(...drips(0.06, (cup ? 0.122 : 0.17) + 0.012, drip, 9, 0.0075), cyl(0.05, 0.062, 0.012, 0, (cup ? 0.122 : 0.17) + 0.02, 0, drip, undefined, 18));
      dots(0.06, raw ? 0.1 : 0.17, 4);
      break;
    }
    case 'tart': case 'pie': {
      const k = r.category === 'pie' ? 2.05 : 1;
      const fill = has('lemon') && !has('blueberry') ? '#ffe36e' : has('mango') ? '#ffbe48' : has('cocoa') || has('chocchip') ? '#6d4230' : has('strawberry') ? '#f0707f' : has('blueberry') ? '#6a63b8' : has('pandan') || has('matcha') ? '#a6cc77' : has('banana') ? '#ffeaa8' : '#ffe9b8';
      out.push(cyl(0.105 * k, 0.075 * k, 0.055 * (k > 1 ? 1.5 : 1), 0, 0.028 * (k > 1 ? 1.5 : 1), 0, c, undefined, 28));
      const y = k > 1 ? 0.083 : 0.056;
      out.push(cyl(0.09 * k, 0.09 * k, 0.012, 0, y, 0, burnt ? dark : ice ?? fill, undefined, 28));
      for (let i = 0; i < 12 * (k > 1 ? 2 : 1); i++) { const a = (i / (12 * (k > 1 ? 2 : 1))) * Math.PI * 2; out.push(ball(0.018 * (k > 1 ? 1.35 : 1), Math.cos(a) * 0.099 * k, y, Math.sin(a) * 0.099 * k, dark, undefined, undefined, 7)); }
      if (k > 1 && !ice && !decorated) for (let i = -2; i <= 2; i++) { const l = Math.sqrt(Math.max(0, 0.18 ** 2 - (i * 0.065) ** 2)) * 2; out.push(box(0.026, 0.012, l, i * 0.065, 0.094, 0, c, 0.005), box(l, 0.012, 0.026, 0, 0.1, i * 0.065, c, 0.005)); }
      if (drip) out.push(...[0, 1, 2].map((i) => ring((0.02 + i * 0.024) * k, 0.005, 0, y + 0.008, 0, drip, [Math.PI / 2, 0, i], 5.2, 20)));
      break;
    }
    case 'pastry': {
      const n = 7;
      for (let i = 0; i < n; i++) { const t = (i / (n - 1) - 0.5) * 2, fat = 1 - Math.abs(t) * 0.62; out.push(ball(0.068, t * 0.12, 0.055 * fat + 0.005, t * t * 0.075, i % 2 ? c : dark, [0.62, fat * (raw ? 0.75 : 1), fat * 1.05], [0, -t * 0.6, 0], 12)); if (ice && Math.abs(t) < 0.9) out.push(ball(0.058, t * 0.12, 0.07 * fat + 0.007, t * t * 0.075, ice, [0.64, fat * 0.86, fat * 0.86], [0, -t * 0.6, 0], 10)); }
      if (drip) out.push(...[-0.07, -0.035, 0, 0.035, 0.07].map((x) => pill(0.005, 0.07, x, 0.118 - Math.abs(x) * 0.35, 0.004 + x * x * 5, drip, [Math.PI / 2, 0, 0.3])));
      bits.forEach((b) => { for (let i = 0; i < 4; i++) out.push(...at(small(b), -0.06 + i * 0.04, 0.112 - Math.abs(i - 1.5) * 0.012, 0)); });
      break;
    }
    case 'donut':
      out.push(ring(0.062, raw ? 0.034 : 0.04, 0, 0.038, 0, c, [Math.PI / 2, 0, 0], undefined, 24));
      if (!raw) { const k = ice ?? (has('cocoa') ? '#5c3524' : decorated ? '#ffb3c7' : null); if (k) out.push(custom(() => new THREE.TorusGeometry(0.062, 0.0405, 10, 26), 0, 0.044, 0, k, [Math.PI / 2, 0, 0], [1, 1, 0.94])); if (drip) out.push(...Array.from({ length: 10 }, (_, i) => pill(0.0048, 0.045, Math.cos(i * 0.628) * 0.062, 0.0835, Math.sin(i * 0.628) * 0.062, drip, [Math.PI / 2, 0, i * 0.628 + 0.6]))); }
      break;
    case 'macaron': {
      const k = ice ?? (has('matcha') ? '#b5d383' : has('cocoa') ? '#8a5a44' : has('strawberry') ? '#ffb3c4' : has('thaitea') ? '#f3b27a' : has('pandan') ? '#b8dd9a' : has('mango') ? '#ffd27a' : mixHex(c, '#ffe9d0', 0.4));
      const shell = burnt ? '#5a3f36' : state === 'dark' ? mixHex(k, '#96592f', 0.4) : k;
      if (raw) { out.push(cyl(0.056, 0.058, 0.016, 0, 0.008, 0, shell, undefined, 20)); break; }
      out.push(cyl(0.062, 0.058, 0.024, 0, 0.013, 0, shell, undefined, 22), cyl(0.064, 0.064, 0.01, 0, 0.026, 0, mixHex(shell, '#ffffff', 0.3), undefined, 22), cyl(0.056, 0.056, 0.02, 0, 0.04, 0, drip ?? '#fff8ec', undefined, 22), cyl(0.064, 0.064, 0.01, 0, 0.054, 0, mixHex(shell, '#ffffff', 0.3), undefined, 22), ball(0.0625, 0, 0.058, 0, shell, [1, 0.5, 1], undefined, 20));
      break;
    }
    case 'brownie':
      out.push(box(0.155, 0.06, 0.13, 0, 0.031, 0, c, 0.012), box(0.15, 0.012, 0.125, 0, 0.062, 0, ice ?? mixHex(c, '#caa07a', 0.18), 0.006));
      if (drip) out.push(...[-0.05, -0.018, 0.014, 0.046].map((x) => pill(0.005, 0.1, x, 0.071, 0, drip, [Math.PI / 2, 0, 0.5])));
      dots(0.055, 0.068, 5);
      break;
    case 'roll': {
      if (raw) { out.push(...trayParts().map((p) => ({ ...p, color: '#b9c1c6' })), box(0.5, 0.03, 0.32, 0, 0.035, 0, c, 0.012)); break; }
      out.push(custom(() => new THREE.CapsuleGeometry(0.115, 0.36, 6, 26), 0, 0.115, 0, ice ?? c, [0, 0, Math.PI / 2], [1, 0.9, 1]));
      for (const k of [-1, 1]) out.push(cyl(0.112, 0.112, 0.02, k * 0.235, 0.113, 0, c, [0, 0, Math.PI / 2], 26), ring(0.084, 0.013, k * 0.247, 0.113, 0, '#fff8ec', [0, Math.PI / 2, 0], undefined, 24), ring(0.045, 0.012, k * 0.247, 0.113, 0, '#fff8ec', [0, Math.PI / 2, 0], 5.2, 20), cyl(0.022, 0.022, 0.022, k * 0.236, 0.113, 0, '#fff8ec', [0, 0, Math.PI / 2], 14));
      if (drip) out.push(box(0.42, 0.014, 0.09, 0, 0.214, 0, drip, 0.006), ...Array.from({ length: 8 }, (_, i) => pill(0.012, 0.03 + (i % 3) * 0.014, -0.18 + i * 0.052, 0.198 - (i % 3) * 0.006, (i % 2 ? 1 : -1) * 0.058, drip, [(i % 2 ? 1 : -1) * 0.75, 0, 0])));
      break;
    }
    case 'bun':
      out.push(ball(0.096, 0, raw ? 0.045 : 0.06, 0, c, [1, raw ? 0.6 : 0.8, 1], undefined, 20), cyl(0.082, 0.07, 0.02, 0, 0.012, 0, dark, undefined, 18));
      if (!raw) {
        if (ice) out.push(ball(0.0885, 0, 0.075, 0, ice, [1, 0.72, 1], undefined, 20));
        else if (has('pandan') || has('matcha')) for (let i = -1; i <= 1; i++) out.push(ring(0.096 * Math.cos(i * 0.38), 0.003, i * 0.034, 0.058, 0, dark, [0, Math.PI / 2, 0], Math.PI, 14), ring(0.096 * Math.cos(i * 0.38), 0.003, 0, 0.058, i * 0.034, dark, [0, 0, 0], Math.PI, 14));
        else if (!decorated) out.push(ball(0.02, 0, 0.134, 0, '#fff8ec', [1, 0.6, 1], undefined, 10));
        if (drip) out.push(...drips(0.05, 0.125, drip, 8, 0.008), ball(0.055, 0, 0.115, 0, drip, [1, 0.45, 1], undefined, 14));
      }
      dots(0.05, raw ? 0.09 : 0.128, 4);
      break;
    case 'fried': {
      const churro = has('cinnamon') || has('cocoa'), k = raw ? 0.72 : 1;
      if (churro) {
        // A ridged stick, bent a little, rolled in sugar.
        for (const x of [-0.032, 0.032]) { out.push(pill(0.021 * k, 0.15, x, 0.024, 0, c, [Math.PI / 2, 0, x * 2])); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; out.push(pill(0.008 * k, 0.155, x + Math.cos(a) * 0.017 * k, 0.024 + Math.sin(a) * 0.017 * k, 0, i % 2 ? dark : c, [Math.PI / 2, 0, x * 2])); } }
        if (!raw && !ice) for (let i = 0; i < 16; i++) out.push(ball(0.0042, (i % 2 ? 1 : -1) * (0.03 + (i % 3) * 0.006), 0.047, -0.075 + i * 0.01, '#fffaf0', undefined, undefined, 5));
      } else {
        // Two strips pressed together down the middle, puffed at the ends.
        for (const x of [-0.026, 0.026]) out.push(pill(0.028 * k, 0.12, x, 0.029 * k, 0, x < 0 ? c : mixHex(c, dark, 0.3), [Math.PI / 2, 0, 0]), ball(0.034 * k, x * 1.35, 0.034 * k, 0.07, c, undefined, undefined, 10), ball(0.034 * k, x * 1.35, 0.034 * k, -0.07, c, undefined, undefined, 10));
        out.push(slab(0.006, 0.004, 0.13, 0, 0.05 * k, 0, dark));
      }
      if (ice) out.push(pill(0.03, 0.12, 0, 0.041, 0, ice, [Math.PI / 2, 0, 0]));
      if (drip) out.push(...[-0.05, -0.02, 0.01, 0.04].map((z) => pill(0.005, 0.07, 0, 0.066, z, drip, [0, 0.5, Math.PI / 2])));
      dots(0.04, 0.056, 4);
      break;
    }
    case 'waffle': {
      if (raw) { out.push(cyl(0.07, 0.076, 0.014, 0, 0.008, 0, c, undefined, 18)); break; }
      out.push(box(0.152, 0.024, 0.152, 0, 0.014, 0, dark, 0.012));
      for (let i = 0; i < 5; i++) { const o = -0.064 + i * 0.032; out.push(box(0.01, 0.018, 0.15, o, 0.031, 0, c, 0.004), box(0.15, 0.018, 0.01, 0, 0.0305, o, c, 0.004)); }
      if (ice) out.push(ball(0.06, 0, 0.036, 0, ice, [1, 0.18, 1], undefined, 18));
      else if (!decorated && !burnt) out.push(box(0.034, 0.012, 0.034, 0.012, 0.047, 0.006, '#ffe58a', 0.004, [0, 0.4, 0]), ...(has('honey') ? [ball(0.04, 0, 0.038, 0, '#f2ad3c', [1.3, 0.12, 1], undefined, 14)] : []));
      if (drip) out.push(...[-0.045, -0.015, 0.015, 0.045].map((x) => pill(0.0045, 0.11, x, 0.044, 0, drip, [Math.PI / 2, 0, 0.5])));
      dots(0.05, 0.044, 4);
      break;
    }
    case 'steamed': {
      out.push(cyl(0.07, 0.07, 0.004, 0, 0.002, 0, '#fffaf0', undefined, 16), ball(0.084, 0, raw ? 0.038 : 0.05, 0, ice ?? c, [1, raw ? 0.55 : 0.74, 1], undefined, 20));
      const top = raw ? 0.082 : 0.108;
      // Pleats gathered at the top.
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; out.push(pill(0.0055, 0.034, Math.cos(a) * 0.03, top - 0.009, Math.sin(a) * 0.03, mixHex(ice ?? c, '#c9a882', 0.22), [Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1])); }
      if (!raw && !decorated) out.push(ball(0.012, 0, top + 0.002, 0, has('cocoa') ? '#5c3524' : has('pandan') ? '#8cc46f' : '#ffc94d', [1, 0.6, 1], undefined, 10));
      if (drip) out.push(...drips(0.045, 0.1, drip, 8, 0.007), ball(0.046, 0, 0.094, 0, drip, [1, 0.4, 1], undefined, 14));
      dots(0.045, 0.1, 4);
      break;
    }
  }
  return out;
}

const TRAY = '#c9cfd4';
export const trayParts = (): Part[] => [box(0.62, 0.025, 0.42, 0, 0.012, 0, TRAY, 0.01), box(0.62, 0.04, 0.02, 0, 0.03, 0.205, TRAY, 0.008), box(0.62, 0.04, 0.02, 0, 0.03, -0.205, TRAY, 0.008), box(0.02, 0.04, 0.42, 0.305, 0.03, 0, TRAY, 0.008), box(0.02, 0.04, 0.42, -0.305, 0.03, 0, TRAY, 0.008)];
export const plateParts = (): Part[] => [cyl(0.29, 0.22, 0.025, 0, 0.012, 0, '#fffaf0', undefined, 28), custom(() => new THREE.TorusGeometry(0.285, 0.01, 6, 28), 0, 0.026, 0, '#ffb9c9', [Math.PI / 2, 0, 0])];
export const boardParts = (): Part[] => [box(0.66, 0.026, 0.32, 0, 0.013, 0, '#d9a273', 0.012)];

export const pieceGroups = (r: RecipeVersion, state: Doneness | 'dough', frost: Frost, deco: Deco[]): Group[] => [{ parts: piece(r, state, frost, deco.length > 0) }, ...(state === 'dough' ? [] : decoGroups(deco))];
/** Where each piece goes on its tray. */
export function trayLayout(c: Category, count: number): [number, number, number][] {
  if (isWhole(c)) return [[0, 0.026, 0]];
  const n = Math.max(1, Math.min(count, PIECES[c])), cols = PIECES[c] === 8 ? 4 : 3;
  return Array.from({ length: n }, (_, i) => [(i % cols) * (0.56 / cols) - 0.28 + 0.28 / cols, 0.026, i < cols ? 0.095 : -0.095]);
}

export const bowlParts = (fill: string): Part[] => [
  custom(() => new THREE.SphereGeometry(0.22, 22, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0, 0.22, 0, '#a9dcc0', undefined, [1, 0.95, 1]), custom(() => inside(new THREE.SphereGeometry(0.208, 22, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), 0, 0.222, 0, '#fffaf0', undefined, [1, 0.94, 1]), ring(0.22, 0.014, 0, 0.22, 0, '#fffaf0', [Math.PI / 2, 0, 0]), cyl(0.1, 0.11, 0.02, 0, 0.01, 0, '#fffaf0'), cyl(0.195, 0.19, 0.03, 0, 0.17, 0, fill, undefined, 22), ball(0.12, 0.02, 0.17, 0.01, fill, [1, 0.4, 1]),
];
