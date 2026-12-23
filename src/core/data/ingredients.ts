import type { Category, L10n } from '../schema';

export type IngredientGroup =
  | 'flour' | 'sweetener' | 'dairy' | 'egg' | 'fruit' | 'chocolate' | 'flavoring' | 'nut' | 'topping' | 'special';

export interface Ingredient {
  id: string;
  name: L10n;
  group: IngredientGroup;
  unit: 'g' | 'ml' | 'pc';
  /** Coins per `pack` units. */
  price: number;
  pack: number;
  /** Slider step in the recipe creator. */
  step: number;
  quality: number;
  shelfLife: number;
  storage: 'pantry' | 'fridge';
  /** Grams per unit, then what each gram is made of (0-1). This drives sweetness, moisture and texture. */
  grams: number;
  flour: number; gluten: number; sugar: number; fat: number; water: number; leaven: number;
  flavor?: { tag: string; power: number };
  color: string;
  compat: Category[] | 'all';
  /** Days (day % 7) it shows up at the market. Missing = always. */
  rare?: number[];
}

type Row = Omit<Ingredient, 'flour' | 'gluten' | 'sugar' | 'fat' | 'water' | 'leaven' | 'grams' | 'quality' | 'compat'> &
  Partial<Pick<Ingredient, 'flour' | 'gluten' | 'sugar' | 'fat' | 'water' | 'leaven' | 'grams' | 'quality' | 'compat'>>;

const def = (r: Row): Ingredient => ({
  grams: 1, flour: 0, gluten: 0, sugar: 0, fat: 0, water: 0, leaven: 0, quality: 0.8, compat: 'all', ...r,
});

export const INGREDIENTS: Ingredient[] = [
  def({ id: 'flour', name: { en: 'Soft flour', th: 'แป้งเค้ก' }, group: 'flour', unit: 'g', price: 8, pack: 200, step: 10, shelfLife: 60, storage: 'pantry', flour: 0.88, gluten: 0.6, water: 0.02, color: '#fbf1dc' }),
  def({ id: 'breadflour', name: { en: 'Bread flour', th: 'แป้งขนมปัง' }, group: 'flour', unit: 'g', price: 10, pack: 200, step: 10, shelfLife: 60, storage: 'pantry', flour: 0.9, gluten: 1, water: 0.02, color: '#f3e2bd' }),
  def({ id: 'almondflour', name: { en: 'Almond flour', th: 'แป้งอัลมอนด์' }, group: 'flour', unit: 'g', price: 18, pack: 100, step: 10, shelfLife: 30, storage: 'pantry', flour: 0.55, gluten: 0, fat: 0.4, color: '#ecd3a4', flavor: { tag: 'nut', power: 0.8 } }),
  def({ id: 'sugar', name: { en: 'Sugar', th: 'น้ำตาลทราย' }, group: 'sweetener', unit: 'g', price: 8, pack: 200, step: 5, shelfLife: 120, storage: 'pantry', sugar: 1, color: '#ffffff' }),
  def({ id: 'brownsugar', name: { en: 'Brown sugar', th: 'น้ำตาลทรายแดง' }, group: 'sweetener', unit: 'g', price: 10, pack: 200, step: 5, shelfLife: 120, storage: 'pantry', sugar: 0.95, water: 0.04, color: '#c98f55', flavor: { tag: 'caramel', power: 0.5 } }),
  def({ id: 'honey', name: { en: 'Honey', th: 'น้ำผึ้ง' }, group: 'sweetener', unit: 'g', price: 16, pack: 100, step: 5, shelfLife: 200, storage: 'pantry', sugar: 0.82, water: 0.17, color: '#f2ad3c', flavor: { tag: 'honey', power: 1.1 } }),
  def({ id: 'butter', name: { en: 'Butter', th: 'เนย' }, group: 'dairy', unit: 'g', price: 14, pack: 100, step: 5, shelfLife: 14, storage: 'fridge', fat: 0.81, water: 0.16, color: '#ffdf7e', flavor: { tag: 'butter', power: 0.3 } }),
  def({ id: 'milk', name: { en: 'Milk', th: 'นม' }, group: 'dairy', unit: 'ml', price: 8, pack: 200, step: 10, shelfLife: 6, storage: 'fridge', fat: 0.035, sugar: 0.03, water: 0.88, color: '#ffffff' }),
  def({ id: 'cream', name: { en: 'Fresh cream', th: 'วิปปิ้งครีม' }, group: 'dairy', unit: 'ml', price: 14, pack: 100, step: 10, shelfLife: 6, storage: 'fridge', fat: 0.35, sugar: 0.03, water: 0.58, color: '#fff7ea', flavor: { tag: 'cream', power: 0.25 } }),
  def({ id: 'creamcheese', name: { en: 'Cream cheese', th: 'ครีมชีส' }, group: 'dairy', unit: 'g', price: 18, pack: 100, step: 10, shelfLife: 10, storage: 'fridge', fat: 0.34, sugar: 0.04, water: 0.54, color: '#fff3d6', flavor: { tag: 'cheese', power: 0.9 }, compat: ['cake', 'muffin', 'tart', 'pastry'] }),
  def({ id: 'egg', name: { en: 'Egg', th: 'ไข่ไก่' }, group: 'egg', unit: 'pc', price: 18, pack: 6, step: 1, shelfLife: 14, storage: 'fridge', grams: 50, fat: 0.1, water: 0.75, color: '#f0c08d' }),
  def({ id: 'strawberry', name: { en: 'Strawberry', th: 'สตรอว์เบอร์รี' }, group: 'fruit', unit: 'g', price: 14, pack: 100, step: 10, shelfLife: 5, storage: 'fridge', sugar: 0.07, water: 0.9, color: '#ee5a6f', flavor: { tag: 'strawberry', power: 1.2 } }),
  def({ id: 'banana', name: { en: 'Banana', th: 'กล้วยหอม' }, group: 'fruit', unit: 'g', price: 7, pack: 100, step: 10, shelfLife: 6, storage: 'pantry', sugar: 0.16, water: 0.75, color: '#ffd95a', flavor: { tag: 'banana', power: 0.9 } }),
  def({ id: 'blueberry', name: { en: 'Blueberry', th: 'บลูเบอร์รี' }, group: 'fruit', unit: 'g', price: 18, pack: 100, step: 10, shelfLife: 6, storage: 'fridge', sugar: 0.1, water: 0.85, color: '#5b6fc4', flavor: { tag: 'blueberry', power: 1.1 } }),
  def({ id: 'lemon', name: { en: 'Lemon juice', th: 'น้ำเลมอน' }, group: 'fruit', unit: 'ml', price: 12, pack: 100, step: 5, shelfLife: 10, storage: 'fridge', sugar: 0.02, water: 0.92, color: '#ffe95e', flavor: { tag: 'lemon', power: 2 } }),
  def({ id: 'mango', name: { en: 'Mango', th: 'มะม่วงสุก' }, group: 'fruit', unit: 'g', price: 13, pack: 100, step: 10, shelfLife: 5, storage: 'fridge', sugar: 0.14, water: 0.83, color: '#ffb52e', flavor: { tag: 'mango', power: 1.1 } }),
  def({ id: 'coconut', name: { en: 'Coconut milk', th: 'กะทิ' }, group: 'fruit', unit: 'ml', price: 10, pack: 100, step: 10, shelfLife: 7, storage: 'fridge', fat: 0.2, sugar: 0.03, water: 0.72, color: '#fdfaf0', flavor: { tag: 'coconut', power: 0.8 } }),
  def({ id: 'cocoa', name: { en: 'Cocoa powder', th: 'ผงโกโก้' }, group: 'chocolate', unit: 'g', price: 14, pack: 50, step: 5, shelfLife: 90, storage: 'pantry', flour: 0.5, fat: 0.14, color: '#6d4230', flavor: { tag: 'chocolate', power: 3.5 } }),
  def({ id: 'chocchip', name: { en: 'Chocolate chips', th: 'ช็อกโกแลตชิพ' }, group: 'chocolate', unit: 'g', price: 15, pack: 100, step: 10, shelfLife: 60, storage: 'pantry', sugar: 0.5, fat: 0.3, color: '#5c3524', flavor: { tag: 'chocolate', power: 1.5 } }),
  def({ id: 'whitechoc', name: { en: 'White chocolate', th: 'ไวท์ช็อกโกแลต' }, group: 'chocolate', unit: 'g', price: 17, pack: 100, step: 10, shelfLife: 60, storage: 'pantry', sugar: 0.55, fat: 0.33, color: '#fff0cf', flavor: { tag: 'whitechoc', power: 1.2 } }),
  def({ id: 'vanilla', name: { en: 'Vanilla', th: 'วานิลลา' }, group: 'flavoring', unit: 'ml', price: 12, pack: 20, step: 1, shelfLife: 200, storage: 'pantry', water: 0.6, color: '#8a5a3a', flavor: { tag: 'vanilla', power: 12 } }),
  def({ id: 'matcha', name: { en: 'Matcha', th: 'มัทฉะ' }, group: 'flavoring', unit: 'g', price: 20, pack: 20, step: 1, shelfLife: 60, storage: 'pantry', flour: 0.3, color: '#8db255', flavor: { tag: 'matcha', power: 9 } }),
  def({ id: 'cinnamon', name: { en: 'Cinnamon', th: 'อบเชย' }, group: 'flavoring', unit: 'g', price: 10, pack: 20, step: 1, shelfLife: 120, storage: 'pantry', color: '#b0703c', flavor: { tag: 'cinnamon', power: 12 } }),
  def({ id: 'pandan', name: { en: 'Pandan juice', th: 'น้ำใบเตย' }, group: 'flavoring', unit: 'ml', price: 10, pack: 50, step: 5, shelfLife: 6, storage: 'fridge', water: 0.95, color: '#6fb765', flavor: { tag: 'pandan', power: 3 } }),
  def({ id: 'thaitea', name: { en: 'Thai tea', th: 'ชาไทย' }, group: 'flavoring', unit: 'g', price: 12, pack: 20, step: 1, shelfLife: 90, storage: 'pantry', color: '#e8833a', flavor: { tag: 'thaitea', power: 8 } }),
  def({ id: 'salt', name: { en: 'Sea salt', th: 'เกลือทะเล' }, group: 'flavoring', unit: 'g', price: 4, pack: 50, step: 1, shelfLife: 400, storage: 'pantry', color: '#f2f5f7', flavor: { tag: 'salt', power: 4 } }),
  def({ id: 'almond', name: { en: 'Almond flakes', th: 'อัลมอนด์สไลซ์' }, group: 'nut', unit: 'g', price: 18, pack: 100, step: 5, shelfLife: 40, storage: 'pantry', fat: 0.5, color: '#e3b678', flavor: { tag: 'nut', power: 1.1 } }),
  def({ id: 'cashew', name: { en: 'Cashews', th: 'เม็ดมะม่วงหิมพานต์' }, group: 'nut', unit: 'g', price: 16, pack: 100, step: 5, shelfLife: 40, storage: 'pantry', fat: 0.45, color: '#f0d5a0', flavor: { tag: 'nut', power: 1 } }),
  def({ id: 'sprinkles', name: { en: 'Sprinkles', th: 'เกล็ดน้ำตาลสี' }, group: 'topping', unit: 'g', price: 8, pack: 50, step: 5, shelfLife: 200, storage: 'pantry', sugar: 0.9, color: '#ff8fb1' }),
  def({ id: 'icing', name: { en: 'Pink icing', th: 'ไอซิ่งสีชมพู' }, group: 'topping', unit: 'g', price: 10, pack: 100, step: 5, shelfLife: 30, storage: 'pantry', sugar: 0.8, water: 0.12, color: '#ffb3c7' }),
  def({ id: 'whip', name: { en: 'Whipped cream', th: 'วิปครีม' }, group: 'topping', unit: 'g', price: 12, pack: 100, step: 5, shelfLife: 5, storage: 'fridge', fat: 0.3, sugar: 0.12, water: 0.5, color: '#fffaf0', flavor: { tag: 'cream', power: 0.3 } }),
  def({ id: 'bakingpowder', name: { en: 'Baking powder', th: 'ผงฟู' }, group: 'special', unit: 'g', price: 6, pack: 50, step: 1, shelfLife: 200, storage: 'pantry', leaven: 1, color: '#f7f3ea', compat: ['cookie', 'cake', 'muffin', 'tart'] }),
  def({ id: 'yeast', name: { en: 'Yeast', th: 'ยีสต์' }, group: 'special', unit: 'g', price: 6, pack: 25, step: 1, shelfLife: 60, storage: 'pantry', leaven: 1, color: '#d9b98a', compat: ['bread', 'pastry'] }),
  def({ id: 'chili', name: { en: 'Chili powder', th: 'พริกป่น' }, group: 'special', unit: 'g', price: 8, pack: 20, step: 1, shelfLife: 120, storage: 'pantry', color: '#d6412f', flavor: { tag: 'chili', power: 14 } }),
  def({ id: 'rosepetal', name: { en: 'Candied rose', th: 'กลีบกุหลาบเชื่อม' }, group: 'special', unit: 'g', price: 26, pack: 20, step: 1, shelfLife: 60, storage: 'pantry', quality: 1, sugar: 0.6, color: '#f48aa6', flavor: { tag: 'rose', power: 7 }, rare: [3, 6] }),
];

const byId = new Map(INGREDIENTS.map((i) => [i.id, i]));
export const findIngredient = (id: string) => byId.get(id);
export function ingredient(id: string): Ingredient {
  const i = byId.get(id);
  if (!i) throw new Error(`Unknown ingredient: ${id}`);
  return i;
}
export const canTop = (i: Ingredient) => ['topping', 'fruit', 'nut', 'chocolate', 'special'].includes(i.group) && i.leaven === 0 && !['lemon', 'coconut', 'cocoa', 'chili'].includes(i.id);

/** How two flavours get along, from -1 (clash) to 1 (made for each other). `secret` pairs count as discoveries. */
export const PAIRS: { a: string; b: string; v: number; secret?: string }[] = [
  { a: 'chocolate', b: 'strawberry', v: 0.8 }, { a: 'chocolate', b: 'banana', v: 0.8 }, { a: 'chocolate', b: 'nut', v: 0.9 },
  { a: 'lemon', b: 'blueberry', v: 0.9 }, { a: 'strawberry', b: 'cheese', v: 0.9 }, { a: 'strawberry', b: 'cream', v: 0.8 },
  { a: 'blueberry', b: 'cheese', v: 0.8 }, { a: 'banana', b: 'cinnamon', v: 0.8 }, { a: 'banana', b: 'nut', v: 0.7 },
  { a: 'banana', b: 'caramel', v: 0.8 }, { a: 'honey', b: 'nut', v: 0.8 }, { a: 'cinnamon', b: 'caramel', v: 0.8 },
  { a: 'strawberry', b: 'lemon', v: 0.5 }, { a: 'chocolate', b: 'caramel', v: 0.6 }, { a: 'chocolate', b: 'cream', v: 0.6 },
  { a: 'matcha', b: 'whitechoc', v: 1, secret: 'snowleaf' }, { a: 'chocolate', b: 'chili', v: 0.95, secret: 'warmheart' },
  { a: 'mango', b: 'coconut', v: 1, secret: 'sunnyisland' }, { a: 'pandan', b: 'coconut', v: 1, secret: 'grandmasgarden' },
  { a: 'thaitea', b: 'whitechoc', v: 0.9, secret: 'orangecloud' }, { a: 'honey', b: 'cheese', v: 0.85, secret: 'beepicnic' },
  { a: 'chocolate', b: 'salt', v: 0.8, secret: 'seasidecocoa' }, { a: 'strawberry', b: 'rose', v: 1, secret: 'springletter' },
  { a: 'mango', b: 'chili', v: 0.7, secret: 'streetfruit' }, { a: 'strawberry', b: 'matcha', v: 0.7, secret: 'berryleaf' },
  { a: 'lemon', b: 'chocolate', v: -0.5 }, { a: 'chili', b: 'matcha', v: -0.8 }, { a: 'lemon', b: 'thaitea', v: -0.6 },
  { a: 'matcha', b: 'cinnamon', v: -0.5 }, { a: 'mango', b: 'chocolate', v: -0.4 }, { a: 'banana', b: 'lemon', v: -0.3 },
  { a: 'pandan', b: 'chocolate', v: -0.3 }, { a: 'cheese', b: 'thaitea', v: -0.3 }, { a: 'chili', b: 'banana', v: -0.6 },
  { a: 'lemon', b: 'cream', v: -0.1 }, { a: 'chili', b: 'cheese', v: -0.4 }, { a: 'blueberry', b: 'pandan', v: -0.4 },
];

export const DISCOVERIES: Record<string, L10n> = {
  snowleaf: { en: 'Snow Leaf', th: 'ใบไม้กลางหิมะ' }, warmheart: { en: 'Warm Heart', th: 'หัวใจอุ่น' },
  sunnyisland: { en: 'Sunny Island', th: 'เกาะแดดอุ่น' }, grandmasgarden: { en: "Grandma's Garden", th: 'สวนคุณยาย' },
  orangecloud: { en: 'Orange Cloud', th: 'เมฆสีส้ม' }, beepicnic: { en: 'Bee Picnic', th: 'ปิกนิกผึ้งน้อย' },
  seasidecocoa: { en: 'Seaside Cocoa', th: 'โกโก้ริมทะเล' }, springletter: { en: 'Spring Letter', th: 'จดหมายฤดูใบไม้ผลิ' },
  streetfruit: { en: 'Street Fruit', th: 'ผลไม้รถเข็น' }, berryleaf: { en: 'Berry Leaf', th: 'เบอร์รีใบชา' },
};
