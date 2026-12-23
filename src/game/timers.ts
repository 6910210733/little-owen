import { BAKE_PACE, COOL_MINUTES, workHeatNeed } from '../core/game';
import { doneness, heatRate } from '../core/baking';
import { versionOf } from '../core/recipe';
import type { Doneness, GameState, Work } from '../core/schema';
import { SECONDS_PER_MINUTE } from './runtime';

const perMinute = SECONDS_PER_MINUTE / BAKE_PACE;
/** Real seconds until it's just done, at the oven's current temperature. Zero or less = ready. */
export function ovenSecondsLeft(s: GameState, w: Work): number {
  const v = versionOf(s.recipes.find((r) => r.id === w.recipeId)!, w.v), rate = heatRate(v.category, s.ovenTemp);
  return rate > 0 ? ((workHeatNeed(s, w) - w.heat) / rate) * perMinute : Infinity;
}
export const coolSecondsLeft = (w: Work) => (COOL_MINUTES - w.coolMin) * perMinute;
export const clockText = (sec: number) => { if (!Number.isFinite(sec)) return '--:--'; const n = Math.max(0, Math.ceil(sec)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

export interface Timer { id: string; work: Work; kind: 'oven' | 'rack'; left: number; ratio: number; state: Doneness | 'cooling' | 'cool' }
/** Everything ticking in the kitchen, most urgent first. */
export function timers(s: GameState): Timer[] {
  return s.work.flatMap((w): Timer[] => {
    if (w.loc.startsWith('oven')) { const ratio = w.heat / workHeatNeed(s, w); return [{ id: w.id, work: w, kind: 'oven', left: ovenSecondsLeft(s, w), ratio, state: doneness(ratio) }]; }
    if (w.loc.startsWith('rack')) return [{ id: w.id, work: w, kind: 'rack', left: coolSecondsLeft(w), ratio: w.coolMin / COOL_MINUTES, state: w.coolMin >= COOL_MINUTES ? 'cool' : 'cooling' }];
    return [];
  }).sort((a, b) => a.left - b.left);
}
