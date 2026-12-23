import type { Difficulty, GameState, L10n } from '../schema';
import { clamp } from '../rng';
import { FURNITURE_BY_ID } from './furniture';

interface Level { name: L10n; about: L10n; rate: number; patience: number; expects: number; burn: number; tips: number }
export const DIFFICULTY: Record<Difficulty, Level> = {
  easy: { name: { en: 'Cosy', th: 'สบาย ๆ' }, about: { en: 'Fewer guests who wait longer', th: 'ลูกค้าน้อย รอได้นาน' }, rate: 0.8, patience: 1.45, expects: -8, burn: 0.65, tips: 0.9 },
  normal: { name: { en: 'Lively', th: 'กำลังดี' }, about: { en: 'A steady stream of guests', th: 'ลูกค้าเข้าเรื่อย ๆ' }, rate: 1, patience: 1, expects: 0, burn: 1, tips: 1 },
  hard: { name: { en: 'Rush hour', th: 'วุ่นวาย' }, about: { en: 'Busy, picky and in a hurry, with better tips', th: 'ลูกค้าเยอะ เลือกมาก รีบมาก แต่ทิปดี' }, rate: 1.4, patience: 0.72, expects: 8, burn: 1.4, tips: 1.35 },
};
export const MAX_PLAYERS = 3;
export const SHOP_LEVELS = 4;
export const EXPAND_COST = [0, 800, 2200, 5000];

/** Decorations make people want to come in. */
export const charmOf = (s: Pick<GameState, 'furniture'>) => s.furniture.reduce((n, f) => (f.boxed ? n : n + (FURNITURE_BY_ID.get(f.kind)?.charm ?? 0)), 0);

/** How busy and how demanding the shop is right now, from difficulty, players, shop size and charm. */
export function pressure(s: Pick<GameState, 'difficulty' | 'crew' | 'shop' | 'furniture'>) {
  const d = DIFFICULTY[s.difficulty], more = s.crew - 1, size = s.shop.level - 1;
  return {
    /** Guests arriving, compared with a small shop run by one person. */
    rate: d.rate * (1 + more * 0.55) * (1 + size * 0.35) * (1 + Math.min(0.3, charmOf(s) / 160)),
    guests: Math.round(5 + size * 3 + more * 2 + (s.difficulty === 'hard' ? 1 : 0)),
    patience: d.patience * (1 - more * 0.12),
    expects: d.expects + more * 3,
    burn: d.burn,
    tips: d.tips,
    /** Chance of ordering extra things. */
    hunger: clamp(more * 0.22 + (s.difficulty === 'hard' ? 0.12 : 0)),
  };
}
