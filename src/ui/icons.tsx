import { useLookThumb } from './thumbs';
import type { ReactNode } from 'react';
import { ingredient } from '../core/data/ingredients';
import type { Deco, Doneness, Look, RecipeVersion } from '../core/schema';
import { crumbColor, TOPPING_COLORS } from '../game/assets/food';

const ink = '#573628';
const PATHS = {
  coin: <><circle cx="12" cy="12" r="9.5" fill="#f5b83d" /><circle cx="12" cy="12" r="6.7" fill="#ffd97d" /><path d="M12 8.2c2-1.8 4.6.6 2.8 2.8L12 14.6l-2.8-3.6C7.4 8.8 10 6.4 12 8.2z" fill="#e09a22" /></>,
  heart: <path d="M12 20.5 4.2 12.6C.6 8.7 6 2.5 12 7.4c6-4.9 11.4 1.3 7.8 5.2z" fill="#ee6f86" />,
  spark: <path d="m12 2 2.4 6.7 6.9.3-5.4 4.3 1.9 6.7L12 16.1 6.2 20l1.9-6.7L2.7 9l6.9-.3z" fill="#9a7fd1" />,
  star: <path d="m12 2.5 2.7 6 6.6.7-4.9 4.4 1.4 6.5L12 16.8l-5.8 3.3 1.4-6.5-4.9-4.4 6.6-.7z" />,
  bag: <><path d="M5 9h14l1.2 10.2a2 2 0 0 1-2 2.3H5.8a2 2 0 0 1-2-2.3z" fill="#ecc194" /><path d="M8 11V7.5a4 4 0 0 1 8 0V11" fill="none" stroke={ink} strokeWidth="1.8" strokeLinecap="round" /><path d="M9 15.5h6" stroke="#fff" strokeWidth="2" strokeLinecap="round" /></>,
  book: <><path d="M12 6C9.5 4 6 3.8 3 4.6v14c3-.8 6.5-.6 9 1.4 2.5-2 6-2.2 9-1.4v-14c-3-.8-6.5-.6-9 1.4z" fill="#fff" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" /><path d="M12 6v14" stroke={ink} strokeWidth="1.6" /><path d="M6 8.5c1.3-.2 2.5-.1 3.6.4M6 12c1.3-.2 2.5-.1 3.6.4M14.4 8.9c1.1-.5 2.3-.6 3.6-.4" stroke="#ee6f86" strokeWidth="1.6" strokeLinecap="round" fill="none" /></>,
  bell: <><path d="M4.5 17h15c-1-1.2-1.6-2.7-1.6-5a5.9 5.9 0 0 0-11.8 0c0 2.3-.6 3.8-1.6 5z" fill="#ffd97d" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" /><circle cx="12" cy="19.5" r="1.9" fill={ink} /><circle cx="12" cy="4.8" r="1.4" fill={ink} /></>,
  menu: <path d="M5 7h14M5 12h14M5 17h14" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />,
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />,
  back: <path d="M14.5 5.5 8 12l6.5 6.5" stroke={ink} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
  plus: <path d="M12 5.5v13M5.5 12h13" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />,
  minus: <path d="M5.5 12h13" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />,
  undo: <path d="M8 5 4 9l4 4M4.5 9H14a5 5 0 0 1 0 10h-3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
  clock: <><circle cx="12" cy="12" r="9" fill="#fff" stroke={ink} strokeWidth="1.8" /><path d="M12 7v5.2l3.3 2" stroke="#cf4562" strokeWidth="2" strokeLinecap="round" fill="none" /></>,
  flame: <path d="M12.5 2.5c.6 3.6 5.7 5.3 5.7 11a6.2 6.2 0 0 1-12.4 0c0-2.6 1.3-4.1 2.5-5.5.4 1.5 1 2.3 2 2.7-.3-3 .4-6 2.2-8.2z" fill="#f08a4b" />,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="3" fill="#b9a08e" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" stroke="#b9a08e" strokeWidth="2.4" fill="none" /><circle cx="12" cy="15.5" r="1.7" fill="#fff" /></>,
  jump: <path d="m6 13.5 6-7 6 7M6 19l6-7 6 7" stroke={ink} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
  hand: <path d="M8 12.5V6.2a1.5 1.5 0 0 1 3 0V11 4.6a1.5 1.5 0 0 1 3 0V11 6.2a1.5 1.5 0 0 1 3 0v7.6c0 4-2 7.2-5.6 7.2-3.2 0-4.6-1.6-6.3-4.6l-1.6-2.9c-.8-1.5 1.2-2.7 2.2-1.5z" fill="currentColor" />,
  pencil: <path d="m4 20 1-4.5L15.5 5l3.5 3.5L8.5 19z" fill="#ffd97d" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />,
  camera: <><rect x="3" y="7" width="18" height="12.5" rx="3.5" fill="#fff" stroke={ink} strokeWidth="1.7" /><circle cx="12" cy="13.2" r="3.6" fill="#c5e9d6" stroke={ink} strokeWidth="1.7" /><path d="M8.5 7 10 4.5h4L15.5 7" stroke={ink} strokeWidth="1.7" fill="none" strokeLinejoin="round" /></>,
  check: <path d="m5.5 12.5 4.2 4.2 9-9.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
  warn: <><path d="M12 3.5 21.5 20h-19z" fill="#ffd97d" stroke={ink} strokeWidth="1.5" strokeLinejoin="round" /><path d="M12 9.5v5" stroke={ink} strokeWidth="2.2" strokeLinecap="round" /><circle cx="12" cy="17.3" r="1.2" fill={ink} /></>,
  gear: <><path d="M10.4 2.8h3.2l.5 2.6 2 .9 2.3-1.5 2.2 2.3-1.4 2.2.8 2 2.6.5v3.2l-2.6.5-.8 2 1.4 2.2-2.2 2.3-2.3-1.5-2 .9-.5 2.6h-3.2l-.5-2.6-2-.9-2.3 1.5-2.2-2.3 1.4-2.2-.8-2-2.6-.5v-3.2l2.6-.5.8-2-1.4-2.2 2.2-2.3 2.3 1.5 2-.9z" transform="translate(1.1 .4) scale(.9)" fill="#d9dde0" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" /><circle cx="12" cy="12" r="3.4" fill="#ee6f86" stroke={ink} strokeWidth="1.6" /></>,
  lamp: <><path d="M12 2.5v3" stroke={ink} strokeWidth="1.8" strokeLinecap="round" /><path d="M4.5 13c0-4.6 3.3-7.8 7.5-7.8s7.5 3.2 7.5 7.8z" fill="#d98a63" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" /><path d="M9 13.4a3 3 0 0 0 6 0z" fill="#ffd97d" stroke={ink} strokeWidth="1.4" /><path d="M7 18.2l-1.4 2.6M12 18.6v3M17 18.2l1.4 2.6" stroke="#f0a23c" strokeWidth="2" strokeLinecap="round" /></>,
  snow: <path d="M12 2.8v18.4M4 7.4l16 9.2M20 7.4 4 16.6M9.4 4.4 12 6.8l2.6-2.4M9.4 19.6l2.6-2.4 2.6 2.4M4.2 11l3.4-.9L6.8 6.7M19.8 13l-3.4.9.8 3.4M4.2 13l3.4.9-.8 3.4M19.8 11l-3.4-.9.8-3.4" stroke="#4d93bd" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
  smile: <><circle cx="12" cy="12" r="9.3" fill="#ffd97d" stroke={ink} strokeWidth="1.7" /><path d="M7.6 13.4a4.7 4.7 0 0 0 8.8 0z" fill="#cf4562" /><path d="M8.6 8.4v1.8M15.4 8.4v1.8" stroke={ink} strokeWidth="2.2" strokeLinecap="round" /></>,
  dice: <><rect x="4" y="4" width="16" height="16" rx="4.5" fill="#fff" stroke={ink} strokeWidth="1.6" />{[[8.5, 8.5], [15.5, 8.5], [12, 12], [8.5, 15.5], [15.5, 15.5]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.5" fill="#cf4562" />)}</>,
} satisfies Record<string, ReactNode>;
export type IconId = keyof typeof PATHS;
export const Icon = ({ id, size = 22, className = '' }: { id: IconId; size?: number; className?: string }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${className}`} fill="currentColor">{PATHS[id]}</svg>;

export const Stars = ({ n, size = 18 }: { n: number; size?: number }) => (
  <span className="inline-flex" role="img" aria-label={`${n} / 5`}>{[1, 2, 3, 4, 5].map((i) => <Icon key={i} id="star" size={size} className={i <= n ? 'text-[#f5b83d]' : 'text-[#eddcc9]'} />)}</span>
);

const shade = (hex: string, k: number) => { const n = parseInt(hex.slice(1), 16); const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)} ${f((n >> 8) & 255)} ${f(n & 255)})`; };

/** Hand-drawn ingredient pictures: a container or a fruit, tinted with the ingredient's colour. */
export function IngredientIcon({ id, size = 40 }: { id: string; size?: number }) {
  const i = ingredient(id), c = i.color, d = shade(c, 0.84);
  const s = { stroke: ink, strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const sack = <><path d="M11 13c-5 6-6 23 1 24h16c7-1 6-18 1-24z" fill="#fff6e4" {...s} /><path d="M12 12c2-4-1-6 1-7 3 1 11 1 14 0 2 1-1 3 1 7z" fill="#fff6e4" {...s} /><path d="M12 13h16" stroke="#ee6f86" strokeWidth="2.6" strokeLinecap="round" /><ellipse cx="20" cy="26" rx="6.5" ry="5.5" fill={c} stroke={d} strokeWidth="1.4" /></>;
  const jar = <><rect x="9" y="12" width="22" height="24" rx="6" fill="#ffffffcc" {...s} /><path d="M10.5 20h19v11a4 4 0 0 1-4 4h-11a4 4 0 0 1-4-4z" fill={c} /><rect x="11" y="6" width="18" height="7" rx="3" fill="#d9a273" {...s} /><path d="M14 23v7" stroke="#fff" strokeOpacity=".7" strokeWidth="2.2" strokeLinecap="round" /></>;
  const bottle = <><path d="M15 5h10v7c5 3 5 6 5 10v11a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V22c0-4 0-7 5-10z" fill={c} {...s} /><rect x="14" y="3.5" width="12" height="5" rx="2" fill="#ee6f86" {...s} /><rect x="12.5" y="22" width="15" height="8" rx="2.5" fill="#ffffffd9" stroke={d} strokeWidth="1.2" /></>;
  const vial = <><path d="M16 11h8v5c3.5 2 4 4.5 4 8v8a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4v-8c0-3.5.5-6 4-8z" fill={c} {...s} /><rect x="15.5" y="5" width="9" height="7" rx="2.5" fill="#573628" /><path d="M16 24v6" stroke="#fff" strokeOpacity=".6" strokeWidth="2.2" strokeLinecap="round" /></>;
  const art: Record<string, ReactNode> = {
    flour: sack, breadflour: sack, almondflour: sack, sugar: jar, brownsugar: jar, honey: jar, cocoa: jar, matcha: jar, cinnamon: jar, thaitea: jar, salt: jar, bakingpowder: jar, yeast: jar, chili: jar, sprinkles: jar, icing: jar, rosepetal: jar,
    milk: bottle, cream: bottle, coconut: bottle, vanilla: vial, pandan: vial,
    butter: <><path d="M5 20 27 13l8 6-22 8z" fill="#ffedb0" {...s} /><path d="M5 20v8l8 7v-8zM13 27l22-8v8l-22 8z" fill={c} {...s} /></>,
    creamcheese: <><path d="M5 19 26 12l9 6-21 8z" fill="#fffdf4" {...s} /><path d="M5 19v9l9 6v-8zM14 26l21-8v9l-21 7z" fill={c} {...s} /></>,
    egg: <><ellipse cx="24" cy="23" rx="9" ry="11.5" fill="#fff6e8" {...s} transform="rotate(12 24 23)" /><ellipse cx="15" cy="24" rx="9" ry="11.5" fill={c} {...s} transform="rotate(-10 15 24)" /></>,
    strawberry: <><path d="M20 36C10 31 6 22 9 16c3-5 19-5 22 0 3 6-1 15-11 20z" fill={c} {...s} /><path d="M20 13c-4 4-7 2-10 2 2-4 6-4 9-4l1-5 1 5c3 0 7 0 9 4-3 0-6 2-10-2z" fill="#7fc36f" {...s} /><g fill="#ffe7a8"><circle cx="15" cy="21" r="1.1" /><circle cx="20" cy="24" r="1.1" /><circle cx="25" cy="21" r="1.1" /><circle cx="17.5" cy="28" r="1.1" /><circle cx="22.5" cy="28" r="1.1" /></g></>,
    banana: <path d="M9 7c1 12 9 20 24 20 1 3-3 7-10 7C12 34 4 22 6 8z" fill={c} {...s} />,
    blueberry: <><circle cx="14" cy="24" r="8" fill={c} {...s} /><circle cx="26" cy="25" r="8" fill={d} {...s} /><circle cx="20" cy="15" r="8" fill={c} {...s} /><path d="m17.5 13 2.5 2 2.5-2-1 3h-3z" fill="#3d4c93" /></>,
    lemon: <><path d="M5 21c2-1 3-9 13-11s15 5 15 9 2 3 2 5-3 1-5 5-10 7-16 4-7-9-9-12z" fill={c} {...s} /><path d="M14 17c2-2 5-3 8-3" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" /></>,
    mango: <><path d="M9 30C3 21 11 8 23 8c10 0 13 9 8 17S15 38 9 30z" fill={c} {...s} /><path d="M23 8c1-3 4-4 7-3-1 3-4 4-7 3z" fill="#7fc36f" {...s} /></>,
    chocchip: <>{[[12, 27], [27, 28], [20, 16]].map(([x, y]) => <path key={x} d={`M${x! - 7} ${y! + 5}c0-3 5-5 6-12 4 3 8 8 8 12z`} fill={c} {...s} />)}</>,
    whitechoc: <><rect x="7" y="8" width="26" height="25" rx="3" fill={c} {...s} /><path d="M20 8v25M7 20.5h26" stroke={d} strokeWidth="2" /></>,
    almond: <>{[[13, 15, -20], [27, 18, 25], [18, 28, 70]].map(([x, y, a]) => <ellipse key={x} cx={x} cy={y} rx="5.5" ry="9" fill={c} {...s} transform={`rotate(${a} ${x} ${y})`} />)}</>,
    cashew: <><path d="M9 11c-4 10 5 19 15 15 3-1 2-6-1-6-6 1-9-3-8-8 0-3-5-4-6-1z" fill={c} {...s} /><path d="M22 23c-2 8 5 13 12 9 2-1 1-5-1-5-4 0-6-2-6-5s-4-2-5 1z" fill={c} {...s} /></>,
    whip: <path d="M20 5c0 5 8 6 8 11 5 1 6 6 3 9 4 2 3 9-2 9H11c-5 0-6-7-2-9-3-3-2-8 3-9 0-4 6-5 8-11z" fill={c} {...s} />,
  };
  return <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="shrink-0">{art[id] ?? jar}</svg>;
}

/** Draws a recipe from what's in it, so custom recipes get their own picture. */
export function FoodIcon({ recipe: r, size = 64, state = 'perfect', deco }: { recipe: Pick<RecipeVersion, 'category' | 'ingredients' | 'toppings'>; size?: number; state?: Doneness | 'dough'; deco?: Deco[] | undefined }) {
  const c = crumbColor(r as RecipeVersion, r.category === 'steamed' && state !== 'burnt' ? 'dough' : state), s = { stroke: ink, strokeWidth: 1.8, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const has = (id: string) => r.ingredients.some((l) => l.id === id);
  const bits = ['chocchip', 'whitechoc', 'almond', 'cashew', 'blueberry', 'strawberry'].filter(has).map((b) => TOPPING_COLORS[b]!);
  const tops = r.toppings.map((t) => TOPPING_COLORS[t.id] ?? '#ffb3c7');
  const dot = (list: string[], pts: number[][], rad: number) => list.length ? pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={rad} fill={list[i % list.length]} stroke={ink} strokeWidth="1" />) : null;
  const wash = 'rgb(255 255 255 / .35)';
  const art = {
    cookie: <><circle cx="24" cy="38" r="16" fill={c} {...s} /><circle cx="41" cy="27" r="17" fill={c} {...s} /><path d="M31 19c3-4 8-6 13-5" stroke={wash} strokeWidth="3" fill="none" strokeLinecap="round" />{dot(tops.length ? tops : bits, [[35, 24], [44, 20], [49, 30], [40, 34], [17, 34], [23, 45]], 2.9)}{!bits.length && !tops.length && <circle cx="41" cy="27" r="9" fill="none" stroke="rgb(140 83 44 / .45)" strokeWidth="1.8" />}</>,
    bread: <><path d="M8 32c-3-10 5-15 11-12 3-6 13-6 16 0 3-5 12-5 15 0 7-2 11 6 7 12v14a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4z" fill={c} {...s} /><path d="M19 21c2 3 2 6 1 9M35 21c2 3 2 6 1 9M50 21c1 2 1 5 0 8" stroke="rgb(140 83 44 / .5)" strokeWidth="2" fill="none" strokeLinecap="round" /><path d="M12 28c1-3 3-4 5-4" stroke={wash} strokeWidth="3" fill="none" strokeLinecap="round" />{dot(tops.length ? tops : bits, [[15, 38], [27, 35], [38, 39], [50, 36]], 2.6)}</>,
    cake: <><ellipse cx="32" cy="50" rx="26" ry="6" fill="#fff" {...s} /><path d="M10 30v15c0 4 10 7 22 7s22-3 22-7V30z" fill={c} {...s} />{tops.length > 0 && <path d="M10 38c6 4 38 4 44 0v4c-6 4-38 4-44 0z" fill="#fff8ef" />}<path d="M10 28c0-5 10-8 22-8s22 3 22 8c0 3-2 7-4 3-2 6-5 5-6 1-2 5-6 5-8 1-2 6-6 5-8 0-2 4-6 4-8-1-2 4-5 3-6-1-2 2-4 0-4-3z" fill={tops.length ? '#fffaf2' : c} {...s} />{dot(tops, [[32, 17], [20, 21], [44, 21], [26, 25], [38, 25]], 4)}</>,
    muffin: <><path d="M15 34h34l-5 19a3 3 0 0 1-3 2H23a3 3 0 0 1-3-2z" fill="#ffc9d4" {...s} /><path d="M23 36l3 18M32 36v18M41 36l-3 18" stroke="#ee8aa0" strokeWidth="1.8" /><path d="M12 35c-4-6 1-11 6-11 1-9 27-9 28 0 5 0 10 5 6 11-6 4-34 4-40 0z" fill={c} {...s} /><path d="M22 23c2-3 6-4 9-4" stroke={wash} strokeWidth="3" fill="none" strokeLinecap="round" />{has('banana') && !tops.length && <circle cx="32" cy="19" r="5" fill="#ffe07a" stroke={ink} strokeWidth="1.4" />}{dot(tops.length ? tops : bits, [[24, 28], [34, 26], [43, 30], [30, 33]], 2.9)}</>,
    tart: <><path d="M9 32h46l-6 17a4 4 0 0 1-4 3H19a4 4 0 0 1-4-3z" fill={c} {...s} /><path d="M20 35l3 15M32 35v16M44 35l-3 15" stroke="rgb(140 83 44 / .4)" strokeWidth="1.8" /><ellipse cx="32" cy="31" rx="24" ry="8" fill={c} {...s} /><ellipse cx="32" cy="30" rx="18" ry="5.3" fill={has('lemon') ? '#ffe36e' : has('mango') ? '#ffbe48' : has('cocoa') ? '#6d4230' : has('strawberry') ? '#f0707f' : has('matcha') || has('pandan') ? '#a6cc77' : '#ffe9b8'} />{dot(tops, [[24, 28], [32, 26], [40, 28], [32, 32]], 3.6)}</>,
    pastry: <><path d="M7 43c1-13 12-24 25-24s24 11 25 24c0 4-6 5-8 1-3-6-9-9-17-9s-14 3-17 9c-2 4-8 3-8-1z" fill={c} {...s} /><path d="M16 27c4 3 6 6 7 10M25 20c3 4 4 9 4 15M39 20c-3 4-4 9-4 15M48 27c-4 3-6 6-7 10" stroke="rgb(140 83 44 / .55)" strokeWidth="2" fill="none" strokeLinecap="round" />{dot(tops.length ? tops : bits, [[20, 31], [32, 26], [44, 31]], 2.6)}</>,
    cupcake: <><path d="M16 36h32l-5 18a3 3 0 0 1-3 2H24a3 3 0 0 1-3-2z" fill="#a9dcc0" {...s} /><path d="M24 38l2 17M32 38v17M40 38l-2 17" stroke="#6fb394" strokeWidth="1.8" /><path d="M13 37c-3-6 2-9 6-9-1-6 5-9 8-8 0-5 4-9 7-10 0 4 4 6 4 10 5 0 8 4 7 8 5 0 9 4 6 9z" fill={tops[0] && tops.length ? '#fffaf2' : c} {...s} />{dot(tops, [[25, 29], [35, 24], [43, 32], [31, 17], [19, 33]], 2.8)}</>,
    donut: <><circle cx="32" cy="33" r="23" fill={c} {...s} /><path d="M32 12c12 0 20 8 20 19 0 5-4 4-6 8s-6 3-8 6-8 4-11 1-6 0-9-4-6-5-6-11c0-11 8-19 20-19z" fill={has('cocoa') ? '#6d4230' : tops[0] ?? '#ffb3c7'} {...s} /><circle cx="32" cy="33" r="8" fill="#fff4e2" {...s} />{[[20, 26, 20], [29, 18, 70], [42, 22, -30], [46, 33, 60], [19, 37, -50], [38, 44, 10]].map(([x, y, a], i) => <rect key={i} x={x! - 3} y={y! - 1.2} width="6" height="2.4" rx="1.2" fill={['#fff', '#ffd66e', '#8fd3c0', '#8fb7dd'][i % 4]} transform={`rotate(${a} ${x} ${y})`} />)}</>,
    macaron: (() => { const k = has('matcha') ? '#b5d383' : has('cocoa') ? '#8a5a44' : has('strawberry') ? '#ffb3c4' : has('thaitea') ? '#f3b27a' : has('pandan') ? '#b8dd9a' : c; return <><path d="M10 28c0-11 10-16 22-16s22 5 22 16z" fill={k} {...s} /><path d="M9 28h46c0 4-3 5-5 4s-4 2-6 0-4 2-6 0-4 2-6 0-4 2-6 0-4 2-6 0-4 2-6 0-5 0-5-4z" fill={k} {...s} /><rect x="13" y="33" width="38" height="7" rx="3.5" fill="#fff8ec" {...s} /><path d="M10 41h44c0 8-9 12-22 12S10 49 10 41z" fill={k} {...s} /><path d="M18 20c4-3 8-4 12-4" stroke={wash} strokeWidth="3" fill="none" strokeLinecap="round" /></>; })(),
    brownie: <><path d="M8 28 34 16l22 9-26 13z" fill={tops.length ? tops[0] : c} {...s} /><path d="M8 28v14l22 11V38zM30 38v15l26-13V25z" fill={c} {...s} /><path d="M14 36v6M22 40v6M40 38v7M48 34v7" stroke="rgb(60 30 20 / .35)" strokeWidth="2" strokeLinecap="round" />{dot(tops.length ? tops : bits, [[24, 27], [34, 22], [36, 30], [46, 26]], 2.5)}</>,
    pie: <><path d="M6 30h52l-8 18a5 5 0 0 1-5 3H19a5 5 0 0 1-5-3z" fill="#c9cfd4" {...s} /><ellipse cx="32" cy="29" rx="27" ry="10" fill={c} {...s} /><ellipse cx="32" cy="28" rx="21" ry="7" fill={has('blueberry') ? '#6a63b8' : has('mango') ? '#ffbe48' : has('strawberry') ? '#f0707f' : has('banana') ? '#ffeaa8' : '#ffe9b8'} /><path d="M14 26l30 9M22 22.5l28 7M50 25l-30 10M42 22 14 29.5" stroke={c} strokeWidth="3.6" /></>,
    roll: <><path d="M20 18h28c7 0 9 7 9 15s-2 15-9 15H20z" fill={c} {...s} />{tops.length > 0 && <path d="M20 18h28c3 0 5 1.5 6.5 4-3 3-6-1-9 1.5s-6-1-9 1-7-2-10 0-4-2-6.5-1z" fill="#fffaf2" />}<ellipse cx="20" cy="33" rx="12" ry="15" fill={c} {...s} /><path d="M20 24c-6 0-8 5-8 9s3 10 8 10 8-4 8-9-3-7-7-7-6 3-5 7 5 4 6 1" stroke="#fff8ec" strokeWidth="3.6" fill="none" strokeLinecap="round" />{dot(tops, [[36, 17], [45, 17]], 3.4)}</>,
    bun: <><path d="M8 40c-2-14 10-24 24-24s26 10 24 24c-1 8-10 10-24 10S9 48 8 40z" fill={c} {...s} />{has('pandan') || has('matcha') ? <path d="M12 28c14 4 28 4 40 0M9 38c16 5 32 5 46 0M22 18c-4 10-4 22 0 31M42 18c4 10 4 22 0 31M32 16v34" stroke="rgb(90 60 30 / .4)" strokeWidth="2" fill="none" /> : <><path d="M18 27c3-4 7-6 12-6" stroke={wash} strokeWidth="4" fill="none" strokeLinecap="round" /><circle cx="35" cy="24" r="5" fill="#fff8ec" stroke={ink} strokeWidth="1.3" /></>}</>,
    fried: has('cinnamon') || has('cocoa')
      ? <>{[[18, -18], [32, 4], [46, 22]].map(([x, a]) => <g key={x} transform={`rotate(${a} ${x} 33)`}><rect x={x! - 6} y="9" width="12" height="47" rx="6" fill={c} {...s} /><path d={`M${x! - 2} 14v37M${x! + 2} 14v37`} stroke="rgb(140 83 44 / .5)" strokeWidth="1.5" strokeLinecap="round" />{[16, 24, 33, 42].map((y, i) => <circle key={y} cx={x! + (i % 2 ? 2.5 : -2.5)} cy={y} r="1.1" fill="#fffaf0" />)}</g>)}</>
      : <><g transform="rotate(-32 32 33)"><path d="M22 9c7-3 9 2 9 6 0 9-1 24 0 34 0 6-6 9-10 6-4-2-3-8-2-13 1-10 0-18-1-25 0-4 1-6 4-8z" fill={c} {...s} /><path d="M42 9c-7-3-9 2-9 6 0 9 1 24 0 34 0 6 6 9 10 6 4-2 3-8 2-13-1-10 0-18 1-25 0-4-1-6-4-8z" fill={c} {...s} /><path d="M24 17c-1 8 0 20-1 28M40 17c1 8 0 20 1 28" stroke={wash} strokeWidth="3" strokeLinecap="round" fill="none" /></g></>,
    waffle: <><rect x="8" y="10" width="48" height="46" rx="11" fill={c} {...s} />{[18, 29, 40].map((x) => [17, 28, 39].map((y) => <rect key={`${x}${y}`} x={x - 3} y={y} width="9" height="9" rx="2.4" fill="rgb(140 83 44 / .38)" />))}{tops.length ? <><path d="M21 34c-3-7 5-9 7-14 4 1 5 5 8 5 6 1 9 6 6 10 1 5-17 6-21-1z" fill="#fffaf2" {...s} />{dot(tops.slice(1).length ? tops.slice(1) : tops, [[30, 24], [38, 33]], 4)}</> : <><path d="M22 30c0-6 21-7 22 0 1 4-2 5-3 9-1 3-4 2-4-1-1-3-4 1-7 0s-8-2-8-8z" fill="#f2ad3c" opacity=".85" /><rect x="26" y="22" width="13" height="10" rx="2.5" fill="#ffe58a" {...s} transform="rotate(-12 32 27)" /></>}</>,
    steamed: <><path d="M10 47c-4-15 9-27 22-27s26 12 22 27c-1 5-10 7-22 7s-21-2-22-7z" fill={c} {...s} /><path d="M32 20c-2 5-7 8-13 9M32 20c-1 5-3 9-5 13M32 20c1 5 3 9 5 13M32 20c2 5 7 8 13 9" stroke="rgb(140 83 44 / .45)" strokeWidth="2" fill="none" strokeLinecap="round" /><circle cx="32" cy="20" r="3.6" fill={has('cocoa') ? '#5c3524' : has('pandan') ? '#8cc46f' : '#ffc94d'} {...s} strokeWidth="1.4" /><path d="M22 12c-3-3 2-4 0-8M32 11c-3-3 2-4 0-8M42 12c-3-3 2-4 0-8" stroke="#c9b9aa" strokeWidth="2.2" fill="none" strokeLinecap="round" /></>,
  }[r.category];
  void deco;
  return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">{art}</svg>;
}

/** A photograph of someone's face, with everything they're wearing. */
export function Portrait({ look, size = 48, mood = 'ok' }: { look: Look; size?: number; mood?: 'ok' | 'happy' | 'sad' }) {
  const url = useLookThumb(look, 'face', mood === 'ok' ? 'normal' : mood);
  return <span aria-hidden="true" className="block shrink-0 overflow-hidden rounded-full" style={{ width: size, height: size, background: `${look.outfit}66` }}>{url && <img src={url} alt="" width={size} height={size} draggable={false} />}</span>;
}
