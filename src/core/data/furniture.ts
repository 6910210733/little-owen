import type { L10n } from '../schema';

export type FurnitureGroup = 'table' | 'seat' | 'plant' | 'light' | 'shelf' | 'rug' | 'wall' | 'fun' | 'outdoor';
export interface Furniture {
  id: string; name: L10n; group: FurnitureGroup; price: number; charm: number;
  /** Footprint in metres. Wall items: width, and height as `d`. */
  w: number; d: number; h: number;
  /** wall: hangs up. flat: walked over. solid: walked around. */
  kind: 'solid' | 'flat' | 'wall';
  /** Offsets of places to sit, in the item's own space, facing +Z. */
  seats?: number[];
  colors: [string, string];
}
const f = (id: string, group: FurnitureGroup, en: string, th: string, price: number, charm: number, size: [number, number, number], colors: [string, string], extra: Partial<Furniture> = {}): Furniture =>
  ({ id, group, name: { en, th }, price, charm, w: size[0], d: size[1], h: size[2], colors, kind: group === 'rug' ? 'flat' : group === 'wall' ? 'wall' : 'solid', ...extra });

const P = { pink: '#ffb9c9', cream: '#fffaf0', wood: '#d9a273', mint: '#a9dcc0', butter: '#ffd97d', straw: '#ee6f86', leaf: '#8cc98a', sky: '#8fb7dd', cocoa: '#7a4b38', lilac: '#c9b3ea' };

export const FURNITURE: Furniture[] = [
  f('table_round', 'table', 'Round table', 'โต๊ะกลม', 40, 2, [0.9, 0.9, 0.65], [P.cream, P.wood]),
  f('table_square', 'table', 'Square table', 'โต๊ะเหลี่ยม', 40, 2, [0.9, 0.9, 0.65], [P.wood, P.cream]),
  f('table_long', 'table', 'Long table', 'โต๊ะยาว', 75, 3, [1.9, 0.8, 0.65], [P.wood, P.cream]),
  f('table_heart', 'table', 'Heart table', 'โต๊ะหัวใจ', 90, 5, [1.0, 1.0, 0.65], [P.pink, P.cream]),
  f('table_low', 'table', 'Tea table', 'โต๊ะเตี้ย', 45, 2, [1.1, 0.7, 0.4], [P.wood, P.butter]),
  f('chair', 'seat', 'Café chair', 'เก้าอี้คาเฟ่', 20, 1, [0.48, 0.48, 0.8], [P.pink, P.wood], { seats: [0] }),
  f('stool', 'seat', 'Stool', 'สตูล', 15, 1, [0.42, 0.42, 0.4], [P.mint, P.wood], { seats: [0] }),
  f('armchair', 'seat', 'Armchair', 'อาร์มแชร์', 60, 4, [0.85, 0.8, 0.85], [P.butter, P.wood], { seats: [0] }),
  f('sofa', 'seat', 'Sofa', 'โซฟา', 110, 6, [1.75, 0.82, 0.85], [P.pink, P.cream], { seats: [-0.4, 0.4] }),
  f('beanbag', 'seat', 'Bean bag', 'บีนแบ็ก', 35, 3, [0.75, 0.75, 0.55], [P.lilac, P.cream], { seats: [0] }),
  f('benchseat', 'seat', 'Padded bench', 'ม้านั่งบุนวม', 65, 3, [1.7, 0.5, 0.42], [P.straw, P.wood], { seats: [-0.45, 0.45] }),
  f('plant_leafy', 'plant', 'Leafy plant', 'ไม้ใบ', 25, 3, [0.5, 0.5, 1.0], [P.pink, P.leaf]),
  f('plant_cactus', 'plant', 'Cactus', 'กระบองเพชร', 22, 3, [0.45, 0.45, 0.9], [P.butter, '#6fb07c']),
  f('plant_palm', 'plant', 'Palm', 'ปาล์ม', 40, 4, [0.6, 0.6, 1.7], [P.cream, P.leaf]),
  f('plant_flower', 'plant', 'Flower pot', 'กระถางดอกไม้', 24, 3, [0.45, 0.45, 0.7], [P.mint, P.straw]),
  f('plant_sun', 'plant', 'Sunflowers', 'ทานตะวัน', 30, 4, [0.5, 0.5, 1.2], [P.wood, '#ffcf4a']),
  f('plant_bonsai', 'plant', 'Blossom bonsai', 'บอนไซซากุระ', 55, 5, [0.6, 0.6, 0.9], [P.sky, '#ffc4d2']),
  f('lamp_floor', 'light', 'Floor lamp', 'โคมตั้งพื้น', 35, 3, [0.45, 0.45, 1.7], [P.butter, P.wood]),
  f('lamp_moon', 'light', 'Moon lamp', 'โคมพระจันทร์', 60, 5, [0.6, 0.6, 1.2], ['#ffe38a', P.cream]),
  f('lamp_mushroom', 'light', 'Mushroom lamp', 'โคมเห็ด', 45, 4, [0.55, 0.55, 0.8], [P.straw, P.cream]),
  f('lamp_candles', 'light', 'Candle stand', 'เชิงเทียน', 30, 3, [0.45, 0.45, 1.2], [P.cream, P.cocoa]),
  f('shelf_books', 'shelf', 'Bookshelf', 'ชั้นหนังสือ', 70, 4, [1.2, 0.4, 1.7], [P.wood, P.straw]),
  f('shelf_low', 'shelf', 'Low shelf', 'ชั้นเตี้ย', 45, 3, [1.3, 0.4, 0.75], [P.cream, P.mint]),
  f('cabinet', 'shelf', 'Tea cabinet', 'ตู้ถ้วยชา', 85, 5, [1.1, 0.45, 1.6], [P.mint, P.cream]),
  f('divider', 'shelf', 'Room divider', 'ฉากกั้น', 40, 2, [1.6, 0.2, 1.3], [P.wood, P.pink]),
  f('lowfence', 'shelf', 'Low fence', 'รั้วเตี้ย', 18, 1, [1.2, 0.12, 0.55], [P.cream, P.wood]),
  f('rug_welcome', 'rug', 'Welcome rug', 'พรมต้อนรับ', 20, 2, [2.3, 1.3, 0.02], [P.pink, P.straw]),
  f('rug_round', 'rug', 'Round rug', 'พรมกลม', 30, 2, [2.0, 2.0, 0.02], [P.mint, P.cream]),
  f('rug_rect', 'rug', 'Striped rug', 'พรมลายทาง', 32, 2, [2.6, 1.7, 0.02], [P.pink, P.cream]),
  f('rug_check', 'rug', 'Checked rug', 'พรมตาราง', 36, 3, [2.2, 2.2, 0.02], [P.butter, P.cream]),
  f('rug_heart', 'rug', 'Heart rug', 'พรมหัวใจ', 40, 4, [1.7, 1.6, 0.02], [P.straw, P.pink]),
  f('rug_flower', 'rug', 'Flower rug', 'พรมดอกไม้', 40, 4, [1.8, 1.8, 0.02], [P.lilac, P.butter]),
  f('wall_frame', 'wall', 'Picture', 'กรอบรูป', 15, 2, [0.5, 0.42, 0.05], [P.wood, P.pink]),
  f('wall_big', 'wall', 'Big painting', 'ภาพวาดใหญ่', 45, 4, [1.2, 0.8, 0.05], [P.cream, P.sky]),
  f('wall_clock', 'wall', 'Clock', 'นาฬิกา', 25, 3, [0.5, 0.5, 0.06], [P.mint, P.cream]),
  f('wall_mirror', 'wall', 'Mirror', 'กระจก', 35, 3, [0.6, 0.85, 0.05], [P.butter, '#d5eef0']),
  f('wall_shelf', 'wall', 'Wall shelf', 'ชั้นติดผนัง', 30, 3, [1.1, 0.4, 0.26], [P.wood, P.leaf]),
  f('wall_neon', 'wall', 'Neon heart', 'หัวใจนีออน', 60, 6, [0.7, 0.6, 0.06], ['#ff7fa8', P.cream]),
  f('wall_star', 'wall', 'Neon star', 'ดาวนีออน', 60, 6, [0.7, 0.7, 0.06], ['#ffd34d', P.cream]),
  f('wall_ivy', 'wall', 'Hanging ivy', 'ไม้เลื้อยแขวน', 28, 3, [0.7, 0.8, 0.2], [P.cream, P.leaf]),
  f('wall_lights', 'wall', 'Fairy lights', 'ไฟระย้า', 40, 5, [2.4, 0.4, 0.06], ['#ffe08a', P.cocoa]),
  f('piano', 'fun', 'Piano', 'เปียโน', 240, 12, [1.5, 0.7, 1.15], [P.cocoa, P.cream]),
  f('jukebox', 'fun', 'Jukebox', 'ตู้เพลง', 180, 10, [0.85, 0.6, 1.4], [P.straw, P.butter]),
  f('aquarium', 'fun', 'Aquarium', 'ตู้ปลา', 160, 10, [1.3, 0.5, 1.2], [P.wood, '#7fd0e0']),
  f('gumball', 'fun', 'Gumball machine', 'ตู้หมากฝรั่ง', 90, 7, [0.5, 0.5, 1.2], [P.straw, P.cream]),
  f('arcade', 'fun', 'Arcade machine', 'ตู้เกม', 200, 11, [0.75, 0.75, 1.6], [P.lilac, P.mint]),
  f('teddy', 'fun', 'Giant teddy', 'ตุ๊กตาหมียักษ์', 120, 9, [0.9, 0.8, 1.15], ['#c98f62', P.straw]),
  f('gramophone', 'fun', 'Gramophone', 'เครื่องเล่นแผ่นเสียง', 110, 8, [0.6, 0.6, 1.15], [P.wood, P.butter]),
  f('balloons', 'fun', 'Balloons', 'ลูกโป่ง', 25, 4, [0.5, 0.5, 1.8], [P.pink, P.butter]),
  f('cakestatue', 'fun', 'Giant cake', 'เค้กยักษ์', 150, 10, [0.95, 0.95, 1.5], [P.pink, P.cream]),
  f('xmastree', 'fun', 'Holiday tree', 'ต้นคริสต์มาส', 95, 8, [0.9, 0.9, 1.9], ['#5f9f6e', P.straw]),
  f('gifts', 'fun', 'Gift pile', 'กองของขวัญ', 35, 4, [0.8, 0.6, 0.6], [P.straw, P.mint]),
  f('parasol', 'outdoor', 'Parasol table', 'โต๊ะร่ม', 95, 6, [1.0, 1.0, 2.1], [P.straw, P.cream]),
  f('gardenbench', 'outdoor', 'Garden bench', 'ม้านั่งสวน', 45, 3, [1.8, 0.65, 0.85], [P.mint, P.cream], { seats: [-0.42, 0.42] }),
  f('flowerbed', 'outdoor', 'Flower bed', 'แปลงดอกไม้', 35, 4, [1.8, 0.6, 0.55], [P.wood, P.pink]),
  f('lamppost', 'outdoor', 'Lamp post', 'เสาไฟ', 50, 3, [0.4, 0.4, 2.5], ['#7fc3a3', '#fff2c4']),
  f('fountain', 'outdoor', 'Fountain', 'น้ำพุ', 220, 12, [1.6, 1.6, 1.3], [P.cream, '#8fd6e6']),
  f('gnome', 'outdoor', 'Garden gnome', 'คนแคระในสวน', 30, 4, [0.4, 0.4, 0.8], [P.straw, P.sky]),
  f('swing', 'outdoor', 'Garden swing', 'ชิงช้า', 130, 8, [1.9, 0.9, 1.9], [P.wood, P.pink], { seats: [-0.35, 0.35] }),
  f('birdbath', 'outdoor', 'Bird bath', 'อ่างน้ำนก', 40, 4, [0.7, 0.7, 0.9], [P.cream, '#9adbe8']),
];
export const FURNITURE_BY_ID = new Map(FURNITURE.map((x) => [x.id, x]));

export const WALL_STYLES = ['stripes', 'dots', 'flowers', 'checks', 'hearts', 'plain'] as const;
export const FLOOR_STYLES = ['planks', 'checker', 'herringbone', 'tiles', 'hex', 'carpet'] as const;
