import type { Category, L10n, Stage } from '../schema';
import { CATEGORIES } from './recipes';

/** Things that cook. What a treat is decides which one it goes in. */
export type CookerId = 'oven' | 'fryer' | 'waffle' | 'steamer';
/** Things that do a step for you while you get on with something else. */
export type HelperId = 'mixer' | 'sheeter';
export type MachineId = CookerId | HelperId;

export const COOKERS: CookerId[] = ['oven', 'fryer', 'waffle', 'steamer'];
export const HELPERS: Record<HelperId, { stages: Stage[]; /** Kitchen minutes for one step. */ minutes: Partial<Record<Stage, number>> }> = {
  mixer: { stages: ['mix', 'knead'], minutes: { mix: 7, knead: 5 } },
  sheeter: { stages: ['shape'], minutes: { shape: 6 } },
};
/** Everything but the oven holds two batches. */
export const MACHINE_SLOTS = 2;
export const MACHINE_NAMES: Record<MachineId, L10n> = {
  oven: { en: 'Oven', th: 'เตาอบ' }, fryer: { en: 'Deep fryer', th: 'หม้อทอด' }, waffle: { en: 'Waffle iron', th: 'เครื่องทำวาฟเฟิล' },
  steamer: { en: 'Steamer', th: 'ซึ้งนึ่ง' }, mixer: { en: 'Stand mixer', th: 'เครื่องตีแป้ง' }, sheeter: { en: 'Dough sheeter', th: 'เครื่องรีดแป้ง' },
};
export const cookerOf = (c: Category): CookerId => CATEGORIES[c].cooker ?? 'oven';
export const isCooker = (loc: string) => COOKERS.some((c) => loc.startsWith(`${c}:`));
export const isHelper = (loc: string): loc is `${HelperId}:${number}` => loc.startsWith('mixer:') || loc.startsWith('sheeter:');

/** Where it's sold from: under the warm lamps, or in the glass fridge that guests open themselves. */
export type CaseId = 'display' | 'cakes';
export const caseOf = (c: Category): CaseId => (CATEGORIES[c].cold ? 'cakes' : 'display');

/** How well a machine did: too short is lumpy, far too long is overworked. A good pair of hands can still beat it. */
export function helperScore(ratio: number): number {
  if (ratio < 1) return 0.35 + 0.57 * ratio;
  return ratio <= 1.7 ? 0.92 : Math.max(0.45, 0.92 - (ratio - 1.7) * 0.35);
}
