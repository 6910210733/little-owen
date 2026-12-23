import type { EquipmentId, L10n } from '../schema';

export const LEVEL_NAMES: L10n[] = [
  { en: 'Basic', th: 'พื้นฐาน' }, { en: 'Improved', th: 'ปรับปรุง' }, { en: 'Professional', th: 'มืออาชีพ' },
  { en: 'Premium', th: 'พรีเมียม' }, { en: 'Master', th: 'ปรมาจารย์' },
];

export const EQUIPMENT: Record<EquipmentId, { name: L10n; cost: number[] }> = {
  oven: { name: { en: 'Oven', th: 'เตาอบ' }, cost: [0, 260, 620, 1300, 2600] },
  mixer: { name: { en: 'Mixer', th: 'เครื่องผสม' }, cost: [0, 180, 420, 900, 1800] },
  fridge: { name: { en: 'Fridge and pantry', th: 'ตู้เย็นและชั้นเก็บของ' }, cost: [0, 150, 360, 760, 1500] },
  display: { name: { en: 'Display case', th: 'ตู้โชว์' }, cost: [0, 160, 380, 820, 1600] },
};

const at = <T,>(list: T[], level: number) => list[Math.min(list.length, Math.max(1, level)) - 1] as T;

/** What each level really changes. Everything that uses equipment reads these numbers. */
export const ovenSlots = (level: number) => at([2, 2, 3, 3, 4], level);
/** After something is done, extra heat builds up at this fraction of the normal speed. */
export const ovenOverbake = (level: number) => at([0.3, 0.22, 0.16, 0.11, 0.07], level);
export const mixSpeed = (level: number) => at([1, 1.25, 1.55, 1.9, 2.4], level);
export const storageGrams = (level: number) => at([9000, 14000, 20000, 28000, 40000], level);
export const displaySlots = (level: number) => at([24, 34, 46, 60, 80], level);
/** Pieces in the cake fridge. It grows with the display case. */
export const cakeSlots = (level: number) => at([18, 26, 36, 48, 64], level);
