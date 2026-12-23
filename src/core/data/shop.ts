import { FURNITURE_BY_ID } from './furniture';
import { DEFAULT_MOOD } from './mood';
import type { GameState, PlacedItem, Theme } from '../schema';

export const DEFAULT_THEME: Theme = {
  wall: { style: 'stripes', a: '#fff3e2', b: '#ffdcd6' }, floor: { style: 'planks', a: '#eec193', b: '#c98f62' }, kitchen: { style: 'checker', a: '#fff7ea', b: '#cfeadb' },
  main: '#ffb9c9', second: '#a9dcc0', accent: '#ee6f86', wood: '#ecc194',
};
export const THEMES: { id: string; en: string; th: string; theme: Theme }[] = [
  { id: 'strawberry', en: 'Strawberry milk', th: 'นมสตรอว์เบอร์รี', theme: DEFAULT_THEME },
  { id: 'matcha', en: 'Matcha garden', th: 'สวนมัทฉะ', theme: { wall: { style: 'plain', a: '#eef4df', b: '#d3e4b8' }, floor: { style: 'herringbone', a: '#d9b48a', b: '#b58558' }, kitchen: { style: 'tiles', a: '#fffdf4', b: '#c4dcaa' }, main: '#b9d49a', second: '#fff3d6', accent: '#6f9b5c', wood: '#dcb588' } },
  { id: 'sky', en: 'Blueberry sky', th: 'ท้องฟ้าบลูเบอร์รี', theme: { wall: { style: 'dots', a: '#eef5fb', b: '#c5daf0' }, floor: { style: 'planks', a: '#f0d9bd', b: '#cfae88' }, kitchen: { style: 'checker', a: '#ffffff', b: '#c9dcf2' }, main: '#a9c6ea', second: '#fff0b8', accent: '#5f86c4', wood: '#ecd0a8' } },
  { id: 'cocoa', en: 'Hot cocoa', th: 'โกโก้อุ่น', theme: { wall: { style: 'checks', a: '#f6e6d2', b: '#e8cdae' }, floor: { style: 'herringbone', a: '#a8714b', b: '#7f5136' }, kitchen: { style: 'hex', a: '#fff4e4', b: '#d8b794' }, main: '#c99a72', second: '#f7dfbb', accent: '#8a4f36', wood: '#b98058' } },
  { id: 'lilac', en: 'Lilac dream', th: 'ฝันสีไลแลค', theme: { wall: { style: 'hearts', a: '#f8f0fb', b: '#dfc8ef' }, floor: { style: 'carpet', a: '#e8d8f3', b: '#d3bce6' }, kitchen: { style: 'checker', a: '#fffaff', b: '#e3d3f1' }, main: '#cdb4e6', second: '#ffd3e0', accent: '#9a7fd1', wood: '#e6c6a6' } },
  { id: 'lemon', en: 'Lemon tart', th: 'ทาร์ตเลมอน', theme: { wall: { style: 'flowers', a: '#fffbe6', b: '#ffe38f' }, floor: { style: 'tiles', a: '#fff4dc', b: '#f2d9a4' }, kitchen: { style: 'checker', a: '#ffffff', b: '#ffe9a0' }, main: '#ffe08a', second: '#bfe6d0', accent: '#ef9a4a', wood: '#efc88f' } },
];

let n = 0;
const put = (kind: string, x: number, z: number, turn = 0, a?: string, b?: string, y = 0): PlacedItem => { const f = FURNITURE_BY_ID.get(kind)!; return { id: `f0_${++n}`, kind, x, y, z, turn, s: 1, a: a ?? f.colors[0], b: b ?? f.colors[1], boxed: false }; };
/** What the bakery comes with. All of it can be moved, recoloured or put away. */
export function starterFurniture(): PlacedItem[] {
  n = 0;
  const set = (x: number, z: number, c: string) => [put('table_round', x, z), put('chair', x - 0.88, z, Math.PI / 2, c), put('chair', x + 0.88, z, -Math.PI / 2, c)];
  return [
    ...set(-5.2, 3.0, '#ffb9c9'), ...set(5.0, 2.0, '#a9dcc0'), ...set(5.0, 4.05, '#ffd97d'), put('plant_leafy', -6.55, 4.5), put('rug_welcome', 0, 3.95),
    put('wall_frame', -7, 0.5, Math.PI / 2, undefined, '#ffb9c9', 1.75), put('wall_frame', -7, -0.1, Math.PI / 2, undefined, '#a9dcc0', 1.5), put('gardenbench', 7.6, 8.6),
  ];
}
export const defaultShop = (): GameState['shop'] => ({ name: 'Little Oven', level: 1, theme: DEFAULT_THEME, mood: DEFAULT_MOOD });
