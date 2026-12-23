import { cookerOf, type CookerId } from '../core/data/machines';
import type { Category } from '../core/schema';
import type { L10n } from '../core/schema';
import { useSettings } from '../store/settings';
import { findIngredient } from '../core/data/ingredients';
import { dict } from './dict';

export type Key = keyof typeof dict;
export type Vars = Record<string, string | number>;

const fill = (text: string, vars?: Vars) => (vars ? text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? '')) : text);
export function t(key: Key, vars?: Vars): string {
  const entry = dict[key];
  return entry ? fill(entry[useSettings.getState().lang === 'th' ? 1 : 0], vars) : key;
}
export const pickName = (l: L10n) => l[useSettings.getState().lang];
/** Re-renders when the language changes. */
export const useT = () => { useSettings((s) => s.lang); return t; };

export function errorText(code: string, detail?: string): string {
  const name = detail ? (findIngredient(detail) ? pickName(findIngredient(detail)!.name) : detail in STAGE_KEYS ? t(STAGE_KEYS[detail as keyof typeof STAGE_KEYS]) : '') : '';
  const key = `err_${code}` as Key;
  return key in dict ? t(key, { name }) : t('err_unknown');
}
const STAGE_KEYS = { measure: 'stage_measure', mix: 'stage_mix', knead: 'stage_knead', shape: 'stage_shape', bake: 'stage_bake', decorate: 'stage_decorate' } as const;
const COOKING: Record<CookerId, Key> = { oven: 'stage_bake', fryer: 'stage_fry', waffle: 'stage_press', steamer: 'stage_steam' };
/** The name of a step. Cooking is called what it is: baking, frying, steaming. */
export const stageKey = (s: keyof typeof STAGE_KEYS, c?: Category): Key => (s === 'bake' && c ? COOKING[cookerOf(c)] : STAGE_KEYS[s]);
