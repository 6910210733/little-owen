import type { Category, L10n, Look } from '../schema';
import { fullLook } from './look';

export type CustomerType = 'sweet' | 'budget' | 'premium' | 'regular' | 'impatient' | 'blogger' | 'collector' | 'visitor';

export interface TypeRule {
  name: L10n;
  /** Highest price they accept, as a multiple of the fair price. */
  budget: number;
  /** In-game minutes they are happy to wait. */
  patience: number;
  /** Quality (0-100) they hope for. */
  expects: number;
  tip: number;
  /** How much one good or bad visit moves the bakery's reputation. */
  fame: number;
}

export const TYPES: Record<CustomerType, TypeRule> = {
  sweet: { name: { en: 'Sweet lover', th: 'สายหวาน' }, budget: 1.25, patience: 170, expects: 58, tip: 0.12, fame: 1 },
  budget: { name: { en: 'Budget shopper', th: 'สายประหยัด' }, budget: 0.98, patience: 200, expects: 45, tip: 0.02, fame: 1 },
  premium: { name: { en: 'Premium guest', th: 'ลูกค้าพรีเมียม' }, budget: 1.7, patience: 150, expects: 76, tip: 0.3, fame: 2 },
  regular: { name: { en: 'Regular', th: 'ลูกค้าประจำ' }, budget: 1.2, patience: 210, expects: 55, tip: 0.1, fame: 1 },
  impatient: { name: { en: 'In a hurry', th: 'คนรีบเร่ง' }, budget: 1.25, patience: 95, expects: 48, tip: 0.15, fame: 1 },
  blogger: { name: { en: 'Food blogger', th: 'บล็อกเกอร์สายกิน' }, budget: 1.35, patience: 170, expects: 70, tip: 0.1, fame: 4 },
  collector: { name: { en: 'Flavour collector', th: 'นักสะสมรสชาติ' }, budget: 1.5, patience: 180, expects: 60, tip: 0.18, fame: 1 },
  visitor: { name: { en: 'Passer-by', th: 'ขาจร' }, budget: 1.15, patience: 160, expects: 52, tip: 0.05, fame: 1 },
};

export interface CustomerProfile { id: string; name: L10n; type: CustomerType; likes: Category[]; look: Look }

const look = (skin: string, hair: string, hairColor: string, outfit: string, apron: string, hat = 'none', more: Partial<Look> = {}): Look =>
  fullLook({ skin, hair, hairColor, outfit, apron, hat, shoes: '#8a5f4a', ...more });

export const CUSTOMERS: CustomerProfile[] = [
  { id: 'mali', name: { en: 'Mali', th: 'มะลิ' }, type: 'sweet', likes: ['cake', 'cookie'], look: look('#ffdcc2', 'long', '#5a3a2e', '#ff9fb8', 'none', 'bow', { top: 'dress', socks: '#fffaf0', shoeStyle: 'mary' }) },
  { id: 'tonkla', name: { en: 'Tonkla', th: 'ต้นกล้า' }, type: 'budget', likes: ['bread', 'muffin'], look: look('#eebf98', 'messy', '#2f2622', '#9ad3b4', 'none', 'none', { body: 'boy', bottom: 'jeans', bottomColor: '#4d6bb0', top: 'overalls', outfit2: '#fff0b8', shoeStyle: 'sneakers' }) },
  { id: 'khunying', name: { en: 'Madam Orn', th: 'คุณหญิงอร' }, type: 'premium', likes: ['tart', 'cake'], look: look('#ffe2cd', 'bun', '#8b8290', '#b89ad6', 'none', 'none', { top: 'cardigan', neck: 'pearls', neckColor: '#fffaf0', ears: 'pearls', earsColor: '#fffaf0', eyeStyle: 'lash' }) },
  { id: 'uncle', name: { en: 'Uncle Chai', th: 'ลุงชัย' }, type: 'regular', likes: ['bread', 'pastry'], look: look('#d9a27a', 'parted', '#b9b2ab', '#8fb7dd', 'none', 'beret', { body: 'boy', bottom: 'trousers', bottomColor: '#7a6a5c', hatColor: '#4d6bb0', face: 'moustache', glasses: 'round' }) },
  { id: 'pim', name: { en: 'Pim', th: 'พิม' }, type: 'impatient', likes: ['pastry', 'cookie'], look: look('#ffd8bd', 'pony', '#3a2a2a', '#ffc65c', 'none', 'none', { top: 'stripes', shoeStyle: 'sneakers', shoes: '#ee6f86' }) },
  { id: 'nine', name: { en: 'Nine', th: 'นาย' }, type: 'blogger', likes: ['cake', 'pastry', 'tart'], look: look('#f3c7a3', 'curly', '#a8553b', '#6fb7b2', 'none', 'beret', { body: 'boy', bottom: 'jeans', bottomColor: '#4d6bb0', top: 'hoodie', glasses: 'square', glassesColor: '#3f3638', back: 'backpack', backColor: '#d9a273' }) },
  { id: 'fah', name: { en: 'Fah', th: 'ฟ้า' }, type: 'collector', likes: ['tart', 'muffin'], look: look('#ffdfca', 'bob', '#7a5cc0', '#fff0b8', 'none', 'bow', { top: 'tutu', eyeStyle: 'sparkle', face: 'stars', socks: '#c9b3ea' }) },
  { id: 'leo', name: { en: 'Leo', th: 'ลีโอ' }, type: 'visitor', likes: ['cookie', 'muffin'], look: look('#c98d63', 'curly', '#2d211c', '#f08a6e', 'none', 'none', { body: 'boy', bottom: 'shorts', bottomColor: '#5f86c4', top: 'polo', hat: 'cap', hatColor: '#8fb7dd', shoeStyle: 'sneakers' }) },
  { id: 'june', name: { en: 'June', th: 'จูน' }, type: 'regular', likes: ['muffin', 'cake'], look: look('#f7d0b0', 'bun', '#c06a3e', '#a9cf8f', 'none', 'none', { top: 'dots', clip: 'flower', clipColor: '#fffaf0' }) },
  { id: 'arty', name: { en: 'Arty', th: 'อาร์ตี้' }, type: 'visitor', likes: ['bread', 'cookie'], look: look('#ffdcc2', 'curtain', '#d9a441', '#f4a8c0', 'none', 'none', { body: 'boy', bottom: 'joggers', bottomColor: '#3f3638', hat: 'headphones', hatColor: '#8fb7dd', top: 'puffer' }) },
  { id: 'grandma', name: { en: 'Grandma Bua', th: 'ยายบัว' }, type: 'regular', likes: ['bread', 'tart'], look: look('#f0c6a4', 'bun', '#e6e0da', '#d98aa0', 'none', 'none', { top: 'cardigan', glasses: 'round', glassesColor: '#d9a441', neck: 'scarf', neckColor: '#c9b3ea', eyeStyle: 'smile' }) },
  { id: 'max', name: { en: 'Max', th: 'แม็กซ์' }, type: 'sweet', likes: ['cookie', 'muffin'], look: look('#8f5d42', 'buzz', '#1f1918', '#ffd66e', 'none', 'none', { body: 'boy', bottom: 'shorts', bottomColor: '#4d6bb0', top: 'stripes', outfit2: '#ee6f86', hat: 'beanie', hatColor: '#5a9a7c' }) },
  { id: 'beam', name: { en: 'Beam', th: 'บีม' }, type: 'impatient', likes: ['donut', 'bun'], look: look('#f3c7a3', 'twoblock', '#5a3a2e', '#8fb7dd', 'none', 'none', { body: 'boy', bottom: 'joggers', bottomColor: '#3f3638', top: 'varsity', hat: 'headphones', hatColor: '#3f3638', shoeStyle: 'sneakers', shoes: '#ffd66e' }) },
  { id: 'praew', name: { en: 'Praew', th: 'แพรว' }, type: 'blogger', likes: ['macaron', 'cupcake'], look: look('#ffe2cd', 'long', '#a8553b', '#ffc0d0', 'none', 'beret', { top: 'dress', hatColor: '#d6412f', ears: 'hoops', earsColor: '#e0b04a', back: 'none' }) },
  { id: 'doctor', name: { en: 'Dr. Wit', th: 'หมอวิทย์' }, type: 'premium', likes: ['pie', 'brownie'], look: look('#eebf98', 'slick', '#3a2a2a', '#f2f5f7', 'none', 'none', { body: 'boy', bottom: 'trousers', bottomColor: '#4d5a78', top: 'suit', glasses: 'round', glassesColor: '#3f3638', neck: 'tie', neckColor: '#4d6bb0' }) },
  { id: 'namwan', name: { en: 'Namwan', th: 'น้ำหวาน' }, type: 'sweet', likes: ['donut', 'macaron', 'roll'], look: look('#ffdcc2', 'pony', '#d9a441', '#c9b3ea', 'none', 'bow', { hair: 'twin', top: 'tutu', face: 'hearts' }) },
  { id: 'oat', name: { en: 'Oat', th: 'โอ๊ต' }, type: 'budget', likes: ['bun', 'bread'], look: look('#c98d63', 'curly', '#3a2a2a', '#a9cf8f', 'none', 'none', { body: 'boy', bottom: 'jeans', bottomColor: '#6f8fc4', top: 'overalls', hat: 'straw', hatColor: '#5a9a7c' }) },
  { id: 'teacher', name: { en: 'Teacher Nok', th: 'ครูนก' }, type: 'regular', likes: ['roll', 'pie'], look: look('#ffdfca', 'bob', '#3a2a2a', '#ffd66e', 'none', 'none', { glasses: 'square', glassesColor: '#d6412f', top: 'dress', neck: 'heart', neckColor: '#ee6f86' }) },
  { id: 'ice', name: { en: 'Ice', th: 'ไอซ์' }, type: 'collector', likes: ['macaron', 'tart'], look: look('#ffe2cd', 'short', '#8fb7dd', '#6fb7b2', 'none', 'none', { body: 'boy', bottom: 'joggers', bottomColor: '#5f6670', hair: 'spiky', top: 'hoodie', glasses: 'sun', glassesColor: '#3f3638' }) },
  { id: 'tuk', name: { en: 'Aunt Tuk', th: 'ป้าตุ๊ก' }, type: 'budget', likes: ['roll', 'cake'], look: look('#d9a27a', 'curly', '#7a4a35', '#f08a6e', 'none', 'none', { top: 'dots', outfit2: '#fff0b8', hat: 'kerchief', hatColor: '#d6412f' }) },
  { id: 'mind', name: { en: 'Mind', th: 'มายด์' }, type: 'visitor', likes: ['brownie', 'cupcake'], look: look('#f7d0b0', 'long', '#2f2622', '#9ad3b4', 'none', 'bow', { top: 'sailor', outfit2: '#4d6bb0', socks: '#fffaf0', shoeStyle: 'mary', shoes: '#3f3638' }) },
  { id: 'captain', name: { en: 'Captain Pat', th: 'กัปตันพัฒน์' }, type: 'premium', likes: ['pastry', 'cake', 'pie'], look: look('#b57c58', 'undercut', '#2d211c', '#5f86c4', 'none', 'beret', { body: 'boy', bottom: 'trousers', bottomColor: '#fffaf0', top: 'suit', hatColor: '#fffaf0', face: 'beard', neck: 'tie', neckColor: '#ffd97d' }) },
];
const byId = new Map(CUSTOMERS.map((c) => [c.id, c]));
export const customer = (id: string): CustomerProfile => byId.get(id) ?? CUSTOMERS[0]!;
