import type { L10n, Look } from '../schema';

/** Everything you can wear. The 3D shapes live in game/assets/chibi.ts and wear.ts under the same ids. */
export interface WearItem { id: string; name: L10n; /** The colour it comes in; you can repaint it. */ c: string }
const w = (id: string, en: string, th: string, c = '#ee6f86'): WearItem => ({ id, name: { en, th }, c });
const NONE = w('none', 'None', 'ไม่ใส่');

export const SKINS = ['#ffe8da', '#ffe2cd', '#ffdcc2', '#f3c7a3', '#e6b48c', '#d9a27a', '#b57c58', '#8f5d42', '#6b4331', '#cfe6c4', '#d5cdf0'];
export const HAIR_COLORS = ['#2a2020', '#3a2a2a', '#5a3a2e', '#7a4a35', '#a8553b', '#c96a3c', '#d9a441', '#f3d78f', '#fff3dc', '#b9b2ab', '#f0b7a4', '#ff9fb8', '#d64a5c', '#7a5cc0', '#8fb7dd', '#4d7fae', '#79c29b'];
export const EYES = ['#4a352c', '#2a2020', '#3f6b57', '#4a6ea8', '#8a5a2e', '#7a4fa3', '#b5485a', '#5f6670'];
export const CLOTH_COLORS = ['#ffb3c7', '#ee6f86', '#d6412f', '#f08a6e', '#ffd66e', '#fff0b8', '#9ad3b4', '#5a9a7c', '#8fb7dd', '#4d6bb0', '#c9b3ea', '#8a63b8', '#d9a273', '#7a4b38', '#3f3638', '#b9b2ab', '#fffaf0'];

export const HAIRS: WearItem[] = [
  w('bob', 'Bob', 'บ๊อบ'), w('long', 'Long', 'ยาวตรง'), w('hime', 'Straight fringe', 'หน้าม้าตรง'), w('wavy', 'Wavy', 'ยาวลอน'), w('short', 'Short', 'สั้น'), w('pixie', 'Pixie', 'ซอยสั้น'), w('spiky', 'Spiky', 'ตั้งแหลม'), w('curly', 'Curly', 'หยิก'),
  w('afro', 'Afro', 'แอฟโฟร'), w('bun', 'Bun', 'มวย'), w('buns', 'Two buns', 'มวยคู่'), w('pony', 'Ponytail', 'หางม้า'), w('side', 'Side tail', 'หางม้าข้าง'), w('twin', 'Pigtails', 'แกละสอง'), w('braids', 'Braids', 'เปียคู่'),
  w('curtain', 'Curtains', 'แสกกลางโอปป้า'), w('twoblock', 'Two block', 'ทูบล็อก'), w('undercut', 'Undercut', 'อันเดอร์คัต'), w('quiff', 'Quiff', 'เซ็ตตั้ง'), w('parted', 'Side part', 'แสกข้าง'), w('slick', 'Slicked back', 'เสยหลัง'), w('messy', 'Bedhead', 'ยุ่ง ๆ เท่ ๆ'), w('buzz', 'Buzz cut', 'สกินเฮด'), w('mullet', 'Mullet', 'มัลเล็ต'), w('manbun', 'Man bun', 'มวยผู้ชาย'), w('bald', 'No hair', 'ไม่มีผม'),
];
export const EYE_STYLES: WearItem[] = [w('round', 'Round', 'กลม'), w('big', 'Big', 'โต'), w('sparkle', 'Sparkly', 'วิ้งวับ'), w('lash', 'Lashes', 'ขนตางอน'), w('sleepy', 'Sleepy', 'ง่วง'), w('dot', 'Dots', 'จุด'), w('smile', 'Smiling', 'ยิ้มหยี')];
export const FACES: WearItem[] = [
  NONE, w('freckles', 'Freckles', 'กระ'), w('hearts', 'Heart cheeks', 'แก้มหัวใจ'), w('stars', 'Star cheeks', 'แก้มดาว'), w('flour', 'Flour smudge', 'เปื้อนแป้ง'), w('plaster', 'Plaster', 'พลาสเตอร์'),
  w('whiskers', 'Whiskers', 'หนวดแมว'), w('mole', 'Beauty spot', 'ไฝเสน่ห์'), w('moustache', 'Moustache', 'หนวด'), w('beard', 'Beard', 'เครา'), w('goatee', 'Goatee', 'เคราแพะ'), w('stubble', 'Stubble', 'ตอหนวด'),
];
export const CLIPS: WearItem[] = [NONE, w('pins', 'Hair pins', 'กิ๊บคู่', '#ffd97d'), w('ribbon', 'Little ribbon', 'โบว์เล็ก'), w('flower', 'Flower', 'ดอกไม้', '#fffaf0'), w('star', 'Star', 'ดาว', '#ffd97d'), w('berry', 'Strawberry', 'สตรอว์เบอร์รี', '#e5485d'), w('cherry', 'Cherries', 'เชอร์รี', '#d6412f')];
export const TOPS: WearItem[] = [
  w('tee', 'Buttons', 'เสื้อกระดุม', '#ffb3c7'), w('stripes', 'Stripes', 'ลายทาง', '#8fb7dd'), w('dots', 'Polka dots', 'ลายจุด', '#ffd66e'), w('dress', 'Dress', 'เดรส', '#ffb3c7'), w('tutu', 'Tutu', 'กระโปรงฟู', '#c9b3ea'),
  w('overalls', 'Dungarees', 'เอี๊ยม', '#8fb7dd'), w('hoodie', 'Hoodie', 'ฮู้ด', '#9ad3b4'), w('sailor', 'Sailor', 'กะลาสี', '#fffaf0'), w('cardigan', 'Cardigan', 'คาร์ดิแกน', '#d9a273'), w('suit', 'Suit', 'สูท', '#4d6bb0'),
  w('raincoat', 'Raincoat', 'เสื้อกันฝน', '#ffd66e'), w('kimono', 'Kimono', 'กิโมโน', '#f08a6e'), w('puffer', 'Puffer vest', 'เสื้อกั๊กพอง', '#ee6f86'),
  w('chefcoat', 'Chef coat', 'เสื้อเชฟ', '#fffaf0'), w('shirt', 'Shirt', 'เชิ้ต', '#8fb7dd'), w('polo', 'Polo', 'โปโล', '#5a9a7c'), w('varsity', 'Varsity jacket', 'แจ็กเก็ตเบสบอล', '#4d6bb0'), w('waistcoat', 'Waistcoat', 'เสื้อกั๊กสูท', '#3f3638'), w('flannel', 'Checked shirt', 'เชิ้ตลายสก็อต', '#d6412f'),
];
export const BOTTOMS: WearItem[] = [NONE, w('trousers', 'Trousers', 'ขายาว', '#5f6f8f'), w('jeans', 'Rolled jeans', 'ยีนส์พับขา', '#4d6bb0'), w('shorts', 'Shorts', 'ขาสั้น', '#d9a273'), w('joggers', 'Joggers', 'จ็อกเกอร์', '#3f3638')];
export const APRONS = ['none', '#fffaf0', '#ee6f86', '#ffb9c9', '#7fc3a3', '#8fb7dd', '#ffd97d', '#7a4b38', '#3f3638'];
export const HATS: WearItem[] = [
  NONE, w('chef', 'Chef', 'เชฟ', '#fffaf2'), w('beret', 'Beret', 'เบเรต์'), w('bow', 'Big bow', 'โบว์ใหญ่'), w('cap', 'Cap', 'แก๊ป', '#8fb7dd'), w('bucket', 'Bucket', 'บักเก็ต', '#ffd97d'), w('straw', 'Straw hat', 'หมวกสาน'), w('beanie', 'Beanie', 'ไหมพรม', '#c9b3ea'),
  w('kerchief', 'Kerchief', 'ผ้าโพกผม'), w('cat', 'Cat ears', 'หูแมว', '#3f3638'), w('bunny', 'Bunny ears', 'หูกระต่าย', '#fffaf0'), w('bear', 'Bear ears', 'หูหมี', '#a8714b'), w('frog', 'Frog', 'กบ', '#8cc97a'), w('mushroom', 'Mushroom', 'เห็ด', '#e5485d'), w('berry', 'Strawberry', 'สตรอว์เบอร์รี', '#ee5d73'),
  w('flowers', 'Flower crown', 'มงกุฎดอกไม้', '#ffb3c7'), w('crown', 'Crown', 'มงกุฎ', '#ee6f86'), w('sprout', 'Sprout', 'ต้นอ่อน', '#79c29b'), w('halo', 'Halo', 'วงแหวนนางฟ้า', '#ffe38a'), w('witch', 'Witch', 'แม่มด', '#5b4a78'), w('party', 'Party', 'ปาร์ตี้', '#ffd97d'), w('santa', 'Santa', 'ซานต้า', '#d6412f'), w('headphones', 'Headphones', 'หูฟัง', '#ffb9c9'),
];
export const GLASSES: WearItem[] = [NONE, w('round', 'Round', 'กลม', '#7a4b38'), w('square', 'Square', 'เหลี่ยม', '#3f3638'), w('sun', 'Sunglasses', 'กันแดด', '#3f3638'), w('heart', 'Hearts', 'หัวใจ', '#ee6f86'), w('star', 'Stars', 'ดาว', '#ffd97d'), w('monocle', 'Monocle', 'ข้างเดียว', '#d9a441')];
export const EARS: WearItem[] = [NONE, w('studs', 'Studs', 'หมุด', '#ffd97d'), w('hoops', 'Hoops', 'ห่วง', '#e0b04a'), w('pearls', 'Pearls', 'มุก', '#fffaf0'), w('berry', 'Strawberries', 'สตรอว์เบอร์รี', '#e5485d'), w('flower', 'Flowers', 'ดอกไม้', '#fffaf0'), w('star', 'Stars', 'ดาว', '#ffd97d')];
export const NECKS: WearItem[] = [NONE, w('scarf', 'Scarf', 'ผ้าพันคอ'), w('bandana', 'Neckerchief', 'ผ้าผูกคอ'), w('bowtie', 'Bow tie', 'หูกระต่าย'), w('tie', 'Tie', 'เนกไท', '#4d6bb0'), w('pearls', 'Pearls', 'สร้อยมุก', '#fffaf0'), w('heart', 'Heart pendant', 'จี้หัวใจ'), w('bell', 'Cat bell', 'กระดิ่งแมว'), w('lei', 'Flower garland', 'พวงดอกไม้', '#ffb3c7')];
export const HANDS: WearItem[] = [NONE, w('bracelet', 'Bangle', 'กำไล', '#e0b04a'), w('beads', 'Beads', 'ลูกปัด', '#8fb7dd'), w('ribbon', 'Wrist bows', 'โบว์ข้อมือ'), w('gloves', 'Gloves', 'ถุงมือ', '#fffaf0'), w('mitts', 'Oven mitts', 'ถุงมือเตาอบ')];
export const BACKS: WearItem[] = [
  NONE, w('backpack', 'Backpack', 'เป้', '#d9a273'), w('basket', 'Bread basket', 'ตะกร้าขนมปัง', '#c99a5f'), w('ribbon', 'Giant bow', 'โบว์ยักษ์'), w('cape', 'Cape', 'ผ้าคลุม', '#d6412f'), w('wings', 'Angel wings', 'ปีกนางฟ้า', '#fffaf0'), w('butterfly', 'Butterfly wings', 'ปีกผีเสื้อ', '#c9b3ea'),
  w('cattail', 'Cat tail', 'หางแมว', '#3f3638'), w('bunnytail', 'Bunny tail', 'หางกระต่าย', '#fffaf0'), w('foxtail', 'Fox tail', 'หางจิ้งจอก', '#e88a4a'), w('balloon', 'Balloon', 'ลูกโป่ง', '#ee6f86'),
];
export const SHOE_STYLES: WearItem[] = [w('shoes', 'Shoes', 'รองเท้า', '#b5705a'), w('sneakers', 'Trainers', 'ผ้าใบ', '#ee6f86'), w('mary', 'Mary Janes', 'คัทชูสายคาด', '#3f3638'), w('boots', 'Boots', 'บูต', '#7a4b38'), w('wellies', 'Wellies', 'บูตกันฝน', '#ffd66e'), w('sandals', 'Sandals', 'แตะ', '#d9a273'), w('bunny', 'Bunny slippers', 'สลิปเปอร์กระต่าย', '#ffb9c9')];
export const SOCKS = ['none', ...CLOTH_COLORS];

export const DEFAULT_LOOK: Look = {
  body: 'girl', bottom: 'none', bottomColor: '#5f6f8f',
  skin: '#ffdcc2', eyes: '#4a352c', eyeStyle: 'round', face: 'none', hair: 'bob', hairColor: '#7a4a35', clip: 'none', clipColor: '#ffd97d',
  top: 'tee', outfit: '#ffb3c7', outfit2: '#fffaf0', apron: '#fffaf0', hat: 'chef', hatColor: '#fffaf2', glasses: 'none', glassesColor: '#7a4b38', ears: 'none', earsColor: '#ffd97d',
  neck: 'none', neckColor: '#ee6f86', hands: 'none', handsColor: '#e0b04a', back: 'none', backColor: '#d9a273', shoeStyle: 'shoes', shoes: '#b5705a', socks: 'none',
};
/** Where a boy starts from. Skin, eyes and hair colour stay whatever they were. */
export const BOY_LOOK: Look = {
  ...DEFAULT_LOOK, body: 'boy', hair: 'curtain', hairColor: '#3a2a2a', top: 'chefcoat', outfit: '#fffaf0', outfit2: '#4d6bb0', apron: 'none', bottom: 'trousers', bottomColor: '#4d5a78',
  hat: 'none', neck: 'bandana', neckColor: '#4d6bb0', shoeStyle: 'sneakers', shoes: '#d6412f',
};
const worn: Partial<Record<Look['body'], Look>> = {};
/** Changing between girl and boy keeps the face you chose, and brings back what that one was last wearing. */
export function asBody(l: Look, body: Look['body']): Look {
  if (l.body === body) return l;
  worn[l.body] = l;
  return { ...(worn[body] ?? (body === 'boy' ? BOY_LOOK : { ...DEFAULT_LOOK, body })), skin: l.skin, eyes: l.eyes, hairColor: l.hairColor };
}
/** Fills in what an older save, or a short description of a customer, leaves out. */
export const fullLook = (l: Partial<Look>): Look => ({ ...DEFAULT_LOOK, hatColor: HATS.find((h) => h.id === l.hat)?.c ?? '#ee6f86', ...l });

type Worn = 'hair' | 'eyeStyle' | 'face' | 'clip' | 'top' | 'bottom' | 'hat' | 'glasses' | 'ears' | 'neck' | 'hands' | 'back' | 'shoeStyle';
/** A kind of thing to wear: which field holds the shape, and which holds its colour. */
export interface WearPart { key: Worn; items: WearItem[]; color?: keyof Look; palette?: string[]; view: 'head' | 'body' | 'back' | 'feet' }
export const PARTS: Record<Worn, WearPart> = {
  eyeStyle: { key: 'eyeStyle', items: EYE_STYLES, color: 'eyes', palette: EYES, view: 'head' }, face: { key: 'face', items: FACES, view: 'head' },
  hair: { key: 'hair', items: HAIRS, color: 'hairColor', palette: HAIR_COLORS, view: 'head' }, clip: { key: 'clip', items: CLIPS, color: 'clipColor', view: 'head' },
  top: { key: 'top', items: TOPS, color: 'outfit', view: 'body' }, bottom: { key: 'bottom', items: BOTTOMS, color: 'bottomColor', view: 'feet' }, hat: { key: 'hat', items: HATS, color: 'hatColor', view: 'head' },
  glasses: { key: 'glasses', items: GLASSES, color: 'glassesColor', view: 'head' }, ears: { key: 'ears', items: EARS, color: 'earsColor', view: 'head' },
  neck: { key: 'neck', items: NECKS, color: 'neckColor', view: 'body' }, hands: { key: 'hands', items: HANDS, color: 'handsColor', view: 'body' }, back: { key: 'back', items: BACKS, color: 'backColor', view: 'back' },
  shoeStyle: { key: 'shoeStyle', items: SHOE_STYLES, color: 'shoes', view: 'feet' },
};
/** Picking a shape brings its own colour with it, except hair and eyes, which keep yours. New clothes come out from behind the apron. */
export const wear = (l: Look, key: Worn, id: string): Look => {
  const p = PARTS[key], it = p.items.find((i) => i.id === id)!;
  return { ...l, [key]: id, ...(p.color && id !== 'none' && key !== 'hair' && key !== 'eyeStyle' ? { [p.color]: it.c } : {}), ...(key === 'top' ? { apron: 'none' } : {}) };
};

const bare: Partial<Look> = { hat: 'none', clip: 'none', glasses: 'none', ears: 'none', neck: 'none', hands: 'none', back: 'none', face: 'none', apron: 'none', socks: 'none', bottom: 'none' };
/** Whole outfits. They change clothes and accessories, never your face or hair. */
export interface Outfit { id: string; name: L10n; wear: Partial<Look>; body?: Look['body'] }
export const SETS: Outfit[] = [
  { id: 'baker', name: { en: 'Head baker', th: 'หัวหน้าเชฟ' }, wear: { ...bare, top: 'stripes', outfit: '#fffaf0', outfit2: '#ee6f86', apron: '#ee6f86', hat: 'chef', hatColor: '#fffaf2', neck: 'bandana', neckColor: '#ee6f86', hands: 'mitts', handsColor: '#ee6f86', shoeStyle: 'shoes', shoes: '#7a4b38' } },
  { id: 'berry', name: { en: 'Strawberry', th: 'สตรอว์เบอร์รี' }, wear: { ...bare, top: 'dots', outfit: '#ee5d73', outfit2: '#fff0b8', hat: 'berry', hatColor: '#ee5d73', ears: 'berry', earsColor: '#e5485d', shoeStyle: 'mary', shoes: '#5a9a7c', socks: '#fffaf0' } },
  { id: 'cat', name: { en: 'Café cat', th: 'แมวคาเฟ่' }, wear: { ...bare, top: 'dress', outfit: '#3f3638', outfit2: '#fffaf0', apron: '#fffaf0', hat: 'cat', hatColor: '#3f3638', neck: 'bell', neckColor: '#ee6f86', back: 'cattail', backColor: '#3f3638', face: 'whiskers', shoeStyle: 'mary', shoes: '#3f3638', socks: '#fffaf0' } },
  { id: 'bunny', name: { en: 'Sleepy bunny', th: 'กระต่ายง่วง' }, wear: { ...bare, top: 'hoodie', outfit: '#ffd9e2', outfit2: '#fffaf0', hat: 'bunny', hatColor: '#fffaf0', back: 'bunnytail', backColor: '#fffaf0', shoeStyle: 'bunny', shoes: '#ffb9c9' } },
  { id: 'frog', name: { en: 'Rainy frog', th: 'กบหน้าฝน' }, wear: { ...bare, top: 'raincoat', outfit: '#ffd66e', outfit2: '#8cc97a', hat: 'frog', hatColor: '#8cc97a', shoeStyle: 'wellies', shoes: '#8cc97a' } },
  { id: 'picnic', name: { en: 'Picnic day', th: 'วันปิกนิก' }, wear: { ...bare, top: 'overalls', outfit: '#8fb7dd', outfit2: '#fff0b8', hat: 'straw', hatColor: '#ee6f86', back: 'basket', backColor: '#c99a5f', shoeStyle: 'sneakers', shoes: '#ee6f86', socks: '#fffaf0' } },
  { id: 'fairy', name: { en: 'Sugar fairy', th: 'นางฟ้าน้ำตาล' }, wear: { ...bare, top: 'tutu', outfit: '#c9b3ea', outfit2: '#ffd9e2', hat: 'flowers', hatColor: '#ffb3c7', back: 'butterfly', backColor: '#c9b3ea', ears: 'pearls', earsColor: '#fffaf0', face: 'stars', shoeStyle: 'mary', shoes: '#c9b3ea', socks: '#fffaf0' } },
  { id: 'witch', name: { en: 'Potion baker', th: 'แม่มดนักอบ' }, wear: { ...bare, top: 'dress', outfit: '#5b4a78', outfit2: '#ffd97d', hat: 'witch', hatColor: '#5b4a78', back: 'cape', backColor: '#3f3638', neck: 'heart', neckColor: '#ffd97d', shoeStyle: 'boots', shoes: '#3f3638' } },
  { id: 'dapper', name: { en: 'Café owner', th: 'เจ้าของคาเฟ่' }, wear: { ...bare, top: 'suit', outfit: '#4d6bb0', outfit2: '#fffaf0', hat: 'beret', hatColor: '#4d6bb0', glasses: 'round', glassesColor: '#d9a441', neck: 'bowtie', neckColor: '#ee6f86', shoeStyle: 'shoes', shoes: '#7a4b38' } },
  { id: 'santa', name: { en: 'Winter treat', th: 'ฤดูหนาว' }, wear: { ...bare, top: 'puffer', outfit: '#d6412f', outfit2: '#fffaf0', hat: 'santa', hatColor: '#d6412f', neck: 'scarf', neckColor: '#5a9a7c', hands: 'gloves', handsColor: '#fffaf0', shoeStyle: 'boots', shoes: '#7a4b38' } },
  { id: 'chef', body: 'boy', name: { en: 'Pastry chef', th: 'เชฟขนมอบ' }, wear: { ...bare, top: 'chefcoat', outfit: '#fffaf0', outfit2: '#d6412f', bottom: 'trousers', bottomColor: '#3f3638', hat: 'chef', hatColor: '#fffaf2', neck: 'bandana', neckColor: '#d6412f', shoeStyle: 'shoes', shoes: '#3f3638' } },
  { id: 'barista', body: 'boy', name: { en: 'Barista', th: 'บาริสต้า' }, wear: { ...bare, top: 'shirt', outfit: '#fffaf0', outfit2: '#3f3638', apron: '#7a4b38', bottom: 'jeans', bottomColor: '#3f3638', glasses: 'round', glassesColor: '#3f3638', shoeStyle: 'sneakers', shoes: '#fffaf0' } },
  { id: 'varsity', body: 'boy', name: { en: 'Campus', th: 'หนุ่มมหาลัย' }, wear: { ...bare, top: 'varsity', outfit: '#4d6bb0', outfit2: '#fffaf0', bottom: 'jeans', bottomColor: '#6f8fc4', back: 'backpack', backColor: '#d9a273', shoeStyle: 'sneakers', shoes: '#d6412f' } },
  { id: 'oppa', body: 'boy', name: { en: 'Soft cardigan', th: 'โอปป้าคาร์ดิแกน' }, wear: { ...bare, top: 'cardigan', outfit: '#d9b48c', outfit2: '#fffaf0', bottom: 'trousers', bottomColor: '#7a6a5c', neck: 'scarf', neckColor: '#fff0b8', shoeStyle: 'shoes', shoes: '#7a4b38' } },
  { id: 'lumber', body: 'boy', name: { en: 'Woodcutter', th: 'หนุ่มบ้านไร่' }, wear: { ...bare, top: 'flannel', outfit: '#d6412f', outfit2: '#3f3638', bottom: 'jeans', bottomColor: '#4d6bb0', hat: 'beanie', hatColor: '#5a9a7c', face: 'beard', shoeStyle: 'boots', shoes: '#a8714b' } },
  { id: 'street', body: 'boy', name: { en: 'Street style', th: 'สายสตรีท' }, wear: { ...bare, top: 'hoodie', outfit: '#3f3638', outfit2: '#ffd66e', bottom: 'joggers', bottomColor: '#5f6670', hat: 'cap', hatColor: '#ffd66e', shoeStyle: 'sneakers', shoes: '#ffd66e' } },
  { id: 'butler', body: 'boy', name: { en: 'Butler', th: 'พ่อบ้านคาเฟ่' }, wear: { ...bare, top: 'waistcoat', outfit: '#3f3638', outfit2: '#fffaf0', bottom: 'trousers', bottomColor: '#3f3638', neck: 'bowtie', neckColor: '#d6412f', hands: 'gloves', handsColor: '#fffaf0', glasses: 'monocle', shoeStyle: 'shoes', shoes: '#3f3638' } },
  { id: 'summer', body: 'boy', name: { en: 'Seaside', th: 'เที่ยวทะเล' }, wear: { ...bare, top: 'polo', outfit: '#6fb7b2', outfit2: '#fffaf0', bottom: 'shorts', bottomColor: '#f3d78f', hat: 'straw', hatColor: '#6fb7b2', glasses: 'sun', glassesColor: '#3f3638', shoeStyle: 'sandals', shoes: '#a8714b' } },
];
/** Hair and clothes a boy is given when a look is put together by chance. Anyone can still wear anything. */
const BOY_HAIR = ['curtain', 'twoblock', 'undercut', 'quiff', 'parted', 'slick', 'messy', 'buzz', 'mullet', 'manbun', 'short', 'spiky', 'curly', 'afro'];
const BOY_TOPS = ['chefcoat', 'shirt', 'polo', 'varsity', 'waistcoat', 'flannel', 'tee', 'stripes', 'overalls', 'hoodie', 'cardigan', 'suit', 'puffer'];
const BOY_HATS = ['chef', 'beret', 'cap', 'bucket', 'straw', 'beanie', 'cat', 'bear', 'frog', 'party', 'headphones'];
const GIRL_HAIR = HAIRS.map((h) => h.id).filter((h) => h !== 'bald' && !['twoblock', 'undercut', 'quiff', 'slick', 'buzz', 'manbun', 'parted'].includes(h));

/** A look put together by chance. Most people wear one or two extras, not all of them. */
export function randomLook(r: () => number = Math.random, body: Look['body'] = r() < 0.5 ? 'boy' : 'girl'): Look {
  const boy = body === 'boy', from = (l: WearItem[], ids: string[]) => (boy ? l.filter((i) => ids.includes(i.id)) : l);
  const any = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)]!;
  const extra = (l: WearItem[], chance: number) => (r() < chance ? any(l.filter((i) => i.id !== 'none')) : NONE);
  const top = any(from(TOPS, BOY_TOPS)), hat = extra(from(HATS, BOY_HATS), boy ? 0.4 : 0.6), clip = !boy && hat.id === 'none' ? extra(CLIPS, 0.5) : NONE, glasses = extra(GLASSES, 0.25), ears = extra(EARS.filter((e) => !boy || ['studs', 'hoops'].includes(e.id)), boy ? 0.15 : 0.3), neck = extra(from(NECKS, ['scarf', 'bandana', 'bowtie', 'tie']), 0.35), hands = extra(HANDS, 0.2), back = extra(from(BACKS, ['backpack', 'basket', 'cape', 'cattail', 'foxtail', 'balloon']), boy ? 0.18 : 0.25), shoe = any(from(SHOE_STYLES, ['shoes', 'sneakers', 'boots', 'wellies', 'sandals'])), bottom = boy ? extra(BOTTOMS, 1) : extra(BOTTOMS, ['dress', 'tutu', 'kimono', 'raincoat'].includes(top.id) ? 0 : 0.35);
  const paint = (i: WearItem) => (r() < 0.55 ? i.c : any(CLOTH_COLORS));
  return {
    body, bottom: bottom.id, bottomColor: bottom.id === 'none' ? '#5f6f8f' : bottom.c,
    skin: any(SKINS.slice(0, 9)), eyes: any(EYES), eyeStyle: any(EYE_STYLES.filter((e) => !boy || e.id !== 'lash')).id, face: extra(FACES.filter((f) => (boy ? !['hearts', 'mole'].includes(f.id) : !['beard', 'moustache', 'goatee', 'stubble'].includes(f.id))), 0.25).id, hair: any(boy ? BOY_HAIR : GIRL_HAIR), hairColor: any(HAIR_COLORS), clip: clip.id, clipColor: clip.c,
    top: top.id, outfit: paint(top), outfit2: any(['#fffaf0', '#fff0b8', '#ffd9e2', '#4d6bb0', '#7a4b38']), apron: r() < 0.3 ? any(APRONS.slice(1)) : 'none', hat: hat.id, hatColor: hat.id === 'none' ? '#ee6f86' : paint(hat), glasses: glasses.id, glassesColor: glasses.c, ears: ears.id, earsColor: ears.c,
    neck: neck.id, neckColor: paint(neck), hands: hands.id, handsColor: hands.c, back: back.id, backColor: paint(back), shoeStyle: shoe.id, shoes: paint(shoe), socks: r() < 0.45 ? any(CLOTH_COLORS) : 'none',
  };
}
