import type { BaseType, Category, L10n, Recipe, RecipeVersion, Stage } from '../schema';

export interface Band { ideal: number; tol: number }
export interface CategoryRule {
  name: L10n;
  /** Share of the bowl's weight that should be flour, sugar, fat, water and leavening. */
  flour: Band; sugar: Band; fat: Band; water: Band; leaven: Band;
  /** 0-1: how much strong flour and kneading matter. */
  gluten: number;
  /** What actually bakes it through, whatever the recipe card says. */
  temp: number; minutes: number;
  pieceGrams: number; basePrice: number;
  bases: BaseType[]; stages: Stage[];
  required: ('flour' | 'fat' | 'sugar' | 'water' | 'leaven')[];
  /** How finished it looks without decoration. */
  plain: number;
  /** What cooks it, if not the oven. */
  cooker?: 'fryer' | 'waffle' | 'steamer';
  /** Kept in the cake fridge instead of under the warm lamps. */
  cold?: boolean;
}

export const CATEGORIES: Record<Category, CategoryRule> = {
  cookie: { name: { en: 'Cookies', th: 'คุกกี้' }, flour: { ideal: 0.38, tol: 0.08 }, sugar: { ideal: 0.2, tol: 0.07 }, fat: { ideal: 0.22, tol: 0.06 }, water: { ideal: 0.12, tol: 0.06 }, leaven: { ideal: 0.003, tol: 0.008 }, gluten: 0, temp: 175, minutes: 12, pieceGrams: 58, basePrice: 7, bases: ['dough'], stages: ['measure', 'mix', 'shape', 'bake'], required: ['flour', 'fat', 'sugar'], plain: 0.86 },
  bread: { name: { en: 'Bread', th: 'ขนมปัง' }, flour: { ideal: 0.48, tol: 0.08 }, sugar: { ideal: 0.05, tol: 0.05 }, fat: { ideal: 0.06, tol: 0.06 }, water: { ideal: 0.33, tol: 0.07 }, leaven: { ideal: 0.009, tol: 0.006 }, gluten: 1, temp: 210, minutes: 24, pieceGrams: 145, basePrice: 13, bases: ['dough'], stages: ['measure', 'mix', 'knead', 'shape', 'bake'], required: ['flour', 'water', 'leaven'], plain: 0.9 },
  cake: { cold: true, name: { en: 'Cake', th: 'เค้ก' }, flour: { ideal: 0.21, tol: 0.07 }, sugar: { ideal: 0.24, tol: 0.07 }, fat: { ideal: 0.13, tol: 0.06 }, water: { ideal: 0.35, tol: 0.08 }, leaven: { ideal: 0.01, tol: 0.007 }, gluten: 0, temp: 175, minutes: 30, pieceGrams: 88, basePrice: 18, bases: ['batter'], stages: ['measure', 'mix', 'bake', 'decorate'], required: ['flour', 'sugar', 'water'], plain: 0.55 },
  muffin: { name: { en: 'Muffins', th: 'มัฟฟิน' }, flour: { ideal: 0.26, tol: 0.07 }, sugar: { ideal: 0.18, tol: 0.07 }, fat: { ideal: 0.12, tol: 0.06 }, water: { ideal: 0.36, tol: 0.08 }, leaven: { ideal: 0.011, tol: 0.007 }, gluten: 0, temp: 190, minutes: 20, pieceGrams: 115, basePrice: 11, bases: ['batter'], stages: ['measure', 'mix', 'bake'], required: ['flour', 'sugar', 'leaven'], plain: 0.82 },
  tart: { cold: true, name: { en: 'Tarts', th: 'ทาร์ต' }, flour: { ideal: 0.27, tol: 0.08 }, sugar: { ideal: 0.16, tol: 0.07 }, fat: { ideal: 0.2, tol: 0.07 }, water: { ideal: 0.3, tol: 0.09 }, leaven: { ideal: 0, tol: 0.008 }, gluten: 0, temp: 180, minutes: 25, pieceGrams: 105, basePrice: 16, bases: ['crust'], stages: ['measure', 'mix', 'shape', 'bake', 'decorate'], required: ['flour', 'fat'], plain: 0.65 },
  pastry: { name: { en: 'Pastries', th: 'เพสตรี' }, flour: { ideal: 0.42, tol: 0.08 }, sugar: { ideal: 0.07, tol: 0.05 }, fat: { ideal: 0.2, tol: 0.06 }, water: { ideal: 0.25, tol: 0.07 }, leaven: { ideal: 0.009, tol: 0.006 }, gluten: 0.7, temp: 200, minutes: 18, pieceGrams: 92, basePrice: 13, bases: ['dough', 'crust'], stages: ['measure', 'mix', 'knead', 'shape', 'bake'], required: ['flour', 'fat', 'water'], plain: 0.9 },
  cupcake: { cold: true, name: { en: 'Cupcakes', th: 'คัพเค้ก' }, flour: { ideal: 0.24, tol: 0.07 }, sugar: { ideal: 0.23, tol: 0.07 }, fat: { ideal: 0.16, tol: 0.06 }, water: { ideal: 0.32, tol: 0.08 }, leaven: { ideal: 0.01, tol: 0.007 }, gluten: 0, temp: 180, minutes: 20, pieceGrams: 82, basePrice: 15, bases: ['batter'], stages: ['measure', 'mix', 'bake', 'decorate'], required: ['flour', 'sugar', 'water'], plain: 0.6 },
  donut: { cooker: 'fryer', name: { en: 'Donuts', th: 'โดนัท' }, flour: { ideal: 0.45, tol: 0.08 }, sugar: { ideal: 0.12, tol: 0.06 }, fat: { ideal: 0.11, tol: 0.06 }, water: { ideal: 0.29, tol: 0.07 }, leaven: { ideal: 0.01, tol: 0.007 }, gluten: 0.7, temp: 185, minutes: 14, pieceGrams: 75, basePrice: 13, bases: ['dough'], stages: ['measure', 'mix', 'knead', 'shape', 'bake', 'decorate'], required: ['flour', 'sugar', 'leaven'], plain: 0.66 },
  macaron: { name: { en: 'Macarons', th: 'มาการอง' }, flour: { ideal: 0.2, tol: 0.07 }, sugar: { ideal: 0.42, tol: 0.08 }, fat: { ideal: 0.16, tol: 0.07 }, water: { ideal: 0.2, tol: 0.07 }, leaven: { ideal: 0, tol: 0.007 }, gluten: 0, temp: 150, minutes: 15, pieceGrams: 42, basePrice: 11, bases: ['batter'], stages: ['measure', 'mix', 'shape', 'bake'], required: ['flour', 'sugar', 'water'], plain: 0.88 },
  brownie: { name: { en: 'Brownies', th: 'บราวนี่' }, flour: { ideal: 0.17, tol: 0.07 }, sugar: { ideal: 0.32, tol: 0.08 }, fat: { ideal: 0.23, tol: 0.07 }, water: { ideal: 0.21, tol: 0.08 }, leaven: { ideal: 0.002, tol: 0.008 }, gluten: 0, temp: 175, minutes: 26, pieceGrams: 88, basePrice: 14, bases: ['batter'], stages: ['measure', 'mix', 'bake'], required: ['flour', 'sugar', 'fat'], plain: 0.86 },
  pie: { name: { en: 'Pies', th: 'พาย' }, flour: { ideal: 0.28, tol: 0.08 }, sugar: { ideal: 0.14, tol: 0.06 }, fat: { ideal: 0.16, tol: 0.06 }, water: { ideal: 0.38, tol: 0.09 }, leaven: { ideal: 0, tol: 0.008 }, gluten: 0, temp: 190, minutes: 32, pieceGrams: 125, basePrice: 20, bases: ['crust'], stages: ['measure', 'mix', 'shape', 'bake'], required: ['flour', 'fat', 'water'], plain: 0.9 },
  roll: { cold: true, name: { en: 'Swiss rolls', th: 'โรลเค้ก' }, flour: { ideal: 0.2, tol: 0.07 }, sugar: { ideal: 0.21, tol: 0.07 }, fat: { ideal: 0.13, tol: 0.06 }, water: { ideal: 0.42, tol: 0.09 }, leaven: { ideal: 0.006, tol: 0.008 }, gluten: 0, temp: 180, minutes: 16, pieceGrams: 80, basePrice: 18, bases: ['batter'], stages: ['measure', 'mix', 'bake', 'decorate'], required: ['flour', 'sugar', 'water'], plain: 0.7 },
  bun: { name: { en: 'Sweet buns', th: 'ขนมปังไส้หวาน' }, flour: { ideal: 0.43, tol: 0.08 }, sugar: { ideal: 0.13, tol: 0.06 }, fat: { ideal: 0.09, tol: 0.06 }, water: { ideal: 0.31, tol: 0.08 }, leaven: { ideal: 0.009, tol: 0.006 }, gluten: 0.8, temp: 190, minutes: 18, pieceGrams: 98, basePrice: 14, bases: ['dough'], stages: ['measure', 'mix', 'knead', 'shape', 'bake'], required: ['flour', 'water', 'leaven'], plain: 0.9 },
  fried: { cooker: 'fryer', name: { en: 'Fried sticks', th: 'ปาท่องโก๋และชูโรส' }, flour: { ideal: 0.43, tol: 0.09 }, sugar: { ideal: 0.07, tol: 0.06 }, fat: { ideal: 0.08, tol: 0.06 }, water: { ideal: 0.36, tol: 0.08 }, leaven: { ideal: 0.009, tol: 0.008 }, gluten: 0.6, temp: 185, minutes: 10, pieceGrams: 62, basePrice: 10, bases: ['dough'], stages: ['measure', 'mix', 'knead', 'shape', 'bake'], required: ['flour', 'water'], plain: 0.86 },
  waffle: { cooker: 'waffle', name: { en: 'Waffles', th: 'วาฟเฟิล' }, flour: { ideal: 0.31, tol: 0.08 }, sugar: { ideal: 0.13, tol: 0.06 }, fat: { ideal: 0.13, tol: 0.06 }, water: { ideal: 0.4, tol: 0.09 }, leaven: { ideal: 0.012, tol: 0.007 }, gluten: 0, temp: 190, minutes: 9, pieceGrams: 96, basePrice: 14, bases: ['batter'], stages: ['measure', 'mix', 'bake', 'decorate'], required: ['flour', 'water', 'leaven'], plain: 0.82 },
  steamed: { cooker: 'steamer', name: { en: 'Steamed buns', th: 'ซาลาเปาและขนมนึ่ง' }, flour: { ideal: 0.43, tol: 0.08 }, sugar: { ideal: 0.14, tol: 0.06 }, fat: { ideal: 0.06, tol: 0.05 }, water: { ideal: 0.33, tol: 0.08 }, leaven: { ideal: 0.009, tol: 0.006 }, gluten: 0.6, temp: 100, minutes: 13, pieceGrams: 82, basePrice: 13, bases: ['dough'], stages: ['measure', 'mix', 'knead', 'shape', 'bake'], required: ['flour', 'water', 'leaven'], plain: 0.86 },
};

export const CATEGORY_IDS = Object.keys(CATEGORIES) as Category[];
export const STAGE_ORDER: Stage[] = ['measure', 'mix', 'knead', 'shape', 'bake', 'decorate'];
export const BOWL_GRAMS = 1200;

type Lines = Record<string, number>;
const seed = (
  id: string, en: string, th: string, category: Category, unlockCost: number, ing: Lines, top: Lines, stages?: Stage[],
): Recipe => {
  const c = CATEGORIES[category];
  const version: RecipeVersion = {
    v: 1, name: { en, th }, category, base: c.bases[0]!, temp: c.temp, minutes: c.minutes, stages: stages ?? c.stages,
    ingredients: Object.entries(ing).map(([i, qty]) => ({ id: i, qty })),
    toppings: Object.entries(top).map(([i, qty]) => ({ id: i, qty })),
  };
  return { id, custom: false, unlocked: unlockCost === 0, unlockCost, favorite: false, versions: [version], best: 0, history: [] };
};

/** Starting recipe book. Seed content only: everything after this comes from play. */
export const seedRecipes = (): Recipe[] => [
  seed('buttercookie', 'Butter Cookies', 'คุกกี้เนยสด', 'cookie', 0, { flour: 200, sugar: 90, butter: 120, egg: 1, vanilla: 4 }, {}),
  seed('honeybread', 'Honey Milk Bread', 'ขนมปังนมน้ำผึ้ง', 'bread', 0, { breadflour: 300, milk: 150, honey: 35, butter: 30, egg: 1, yeast: 5 }, {}),
  seed('strawberrycake', 'Strawberry Cream Cake', 'เค้กครีมสตรอว์เบอร์รี', 'cake', 0, { flour: 120, sugar: 115, egg: 3, butter: 60, milk: 60, bakingpowder: 5, vanilla: 4 }, { whip: 60, strawberry: 80 }),
  seed('bananamuffin', 'Banana Muffins', 'มัฟฟินกล้วยหอม', 'muffin', 3, { flour: 200, sugar: 100, egg: 2, butter: 85, milk: 90, banana: 120, bakingpowder: 8 }, {}),
  seed('chocchipcookie', 'Chocolate Chip Cookies', 'คุกกี้ช็อกชิพ', 'cookie', 3, { flour: 200, brownsugar: 60, butter: 110, egg: 1, chocchip: 90, vanilla: 3 }, {}),
  seed('lemontart', 'Lemon Tart', 'ทาร์ตเลมอน', 'tart', 5, { flour: 180, butter: 110, sugar: 95, egg: 2, cream: 80, lemon: 60 }, { whip: 40, blueberry: 40 }),
  seed('croissant', 'Butter Croissant', 'ครัวซองต์เนยสด', 'pastry', 6, { breadflour: 250, butter: 130, milk: 130, sugar: 35, yeast: 5 }, {}),
  seed('vanillacupcake', 'Vanilla Cupcakes', 'คัพเค้กวานิลลา', 'cupcake', 0, { flour: 120, sugar: 110, butter: 80, egg: 2, milk: 70, bakingpowder: 5, vanilla: 5 }, { icing: 60, sprinkles: 15 }),
  seed('sugardonut', 'Rainbow Donuts', 'โดนัทสายรุ้ง', 'donut', 2, { breadflour: 260, sugar: 60, butter: 60, egg: 1, milk: 120, yeast: 6, vanilla: 4 }, { icing: 60, sprinkles: 15 }),
  seed('chocdonut', 'Chocolate Donuts', 'โดนัทช็อกโกแลต', 'donut', 4, { breadflour: 240, cocoa: 20, sugar: 65, butter: 60, egg: 1, milk: 130, yeast: 6 }, { chocchip: 40, almond: 20 }),
  seed('pinkmacaron', 'Strawberry Macarons', 'มาการองสตรอว์เบอร์รี', 'macaron', 5, { almondflour: 130, sugar: 160, egg: 1, strawberry: 30, vanilla: 2 }, {}),
  seed('matchamacaron', 'Matcha White Macarons', 'มาการองมัทฉะไวท์ช็อก', 'macaron', 7, { almondflour: 130, sugar: 130, egg: 2, matcha: 7, whitechoc: 50 }, {}),
  seed('fudgebrownie', 'Fudge Brownies', 'บราวนี่หนึบ', 'brownie', 2, { flour: 80, cocoa: 35, sugar: 150, butter: 130, egg: 2, chocchip: 60, vanilla: 3 }, {}),
  seed('nutbrownie', 'Cashew Brownies', 'บราวนี่เม็ดมะม่วง', 'brownie', 4, { flour: 85, cocoa: 30, brownsugar: 160, butter: 110, egg: 2, cashew: 60, chocchip: 30 }, {}),
  seed('bananapie', 'Banana Cream Pie', 'พายกล้วยครีม', 'pie', 4, { flour: 200, butter: 110, sugar: 65, egg: 1, milk: 80, banana: 150 }, {}),
  seed('blueberrypie', 'Blueberry Lemon Pie', 'พายบลูเบอร์รีเลมอน', 'pie', 5, { flour: 210, butter: 125, sugar: 85, blueberry: 200, lemon: 25, egg: 1 }, {}),
  seed('pandanroll', 'Pandan Coconut Roll', 'โรลใบเตยกะทิ', 'roll', 4, { flour: 110, sugar: 105, egg: 3, butter: 30, coconut: 120, pandan: 35, bakingpowder: 3 }, { whip: 40 }),
  seed('teacake', 'Thai Tea Roll', 'โรลชาไทย', 'roll', 5, { flour: 110, sugar: 95, egg: 3, butter: 50, milk: 110, thaitea: 9, whitechoc: 40, bakingpowder: 3 }, { whip: 40 }),
  seed('creambun', 'Cream Buns', 'ขนมปังไส้ครีม', 'bun', 2, { breadflour: 280, sugar: 75, butter: 35, egg: 1, milk: 120, cream: 50, yeast: 6, vanilla: 4 }, {}),
  seed('melonbun', 'Pandan Melon Buns', 'เมลอนปังใบเตย', 'bun', 4, { breadflour: 280, sugar: 80, butter: 50, egg: 1, coconut: 90, pandan: 40, yeast: 6 }, {}),
  seed('chocolatecake', 'Double Chocolate Cake', 'เค้กช็อกโกแลตเข้มข้น', 'cake', 4, { flour: 95, cocoa: 30, sugar: 125, egg: 3, butter: 60, milk: 100, bakingpowder: 6 }, { chocchip: 50, strawberry: 60 }),
  seed('thaiteacake', 'Thai Tea Cloud Cake', 'เค้กชาไทยก้อนเมฆ', 'cake', 6, { flour: 120, sugar: 110, egg: 3, butter: 55, milk: 80, thaitea: 9, whitechoc: 40, bakingpowder: 5 }, { whip: 70 }),
  seed('mangotart', 'Mango Coconut Tart', 'ทาร์ตมะม่วงกะทิ', 'tart', 6, { flour: 180, butter: 105, sugar: 85, egg: 1, coconut: 80, mango: 110 }, { mango: 50, whip: 30 }),
  seed('blueberrymuffin', 'Blueberry Muffins', 'มัฟฟินบลูเบอร์รี', 'muffin', 3, { flour: 200, sugar: 125, egg: 2, butter: 85, milk: 120, blueberry: 110, bakingpowder: 8, vanilla: 3 }, {}),
  seed('almondcroissant', 'Almond Croissants', 'ครัวซองต์อัลมอนด์', 'pastry', 7, { breadflour: 250, butter: 110, milk: 140, sugar: 45, almond: 40, yeast: 5, honey: 10 }, {}),
  seed('chilicookie', 'Warm Heart Cookies', 'คุกกี้ช็อกพริกอุ่นใจ', 'cookie', 5, { flour: 190, cocoa: 20, sugar: 95, butter: 120, egg: 1, chocchip: 40, chili: 4 }, {}),
  seed('honeycheese', 'Honey Cheese Pastry', 'เพสตรีชีสน้ำผึ้ง', 'pastry', 5, { breadflour: 260, creamcheese: 80, honey: 35, butter: 80, milk: 90, yeast: 5 }, {}),
  seed('patongko', 'Patongko', 'ปาท่องโก๋', 'fried', 0, { breadflour: 290, sugar: 40, butter: 40, egg: 1, milk: 190, yeast: 5, vanilla: 3 }, {}),
  seed('churros', 'Cinnamon Churros', 'ชูโรสอบเชย', 'fried', 3, { breadflour: 260, brownsugar: 50, butter: 50, egg: 1, milk: 170, cinnamon: 4, bakingpowder: 5 }, {}),
  seed('honeywaffle', 'Honey Butter Waffles', 'วาฟเฟิลเนยน้ำผึ้ง', 'waffle', 0, { flour: 210, sugar: 60, honey: 30, egg: 2, butter: 80, milk: 170, bakingpowder: 8, vanilla: 4 }, {}, ['measure', 'mix', 'bake']),
  seed('pandanwaffle', 'Pandan Coconut Waffles', 'วาฟเฟิลใบเตยกะทิ', 'waffle', 4, { flour: 210, sugar: 80, egg: 1, butter: 40, coconut: 170, pandan: 60, bakingpowder: 7 }, {}, ['measure', 'mix', 'bake']),
  seed('berrywaffle', 'Strawberry Cream Waffles', 'วาฟเฟิลสตรอว์เบอร์รีครีม', 'waffle', 4, { flour: 210, sugar: 80, egg: 2, butter: 80, milk: 170, bakingpowder: 8, vanilla: 4 }, { whip: 60, strawberry: 60 }),
  seed('custardbao', 'Custard Steamed Buns', 'ซาลาเปาไส้ครีม', 'steamed', 2, { breadflour: 280, sugar: 85, egg: 1, milk: 130, cream: 50, butter: 20, yeast: 5, vanilla: 4 }, {}),
  seed('pandanbao', 'Pandan Steamed Buns', 'ซาลาเปาใบเตยกะทิ', 'steamed', 3, { breadflour: 280, sugar: 90, egg: 1, coconut: 120, pandan: 50, yeast: 5 }, {}),
  seed('chocbao', 'Lava Chocolate Buns', 'ซาลาเปาช็อกลาวา', 'steamed', 5, { breadflour: 260, sugar: 60, egg: 1, milk: 150, cocoa: 14, chocchip: 60, yeast: 5 }, {}),
];
