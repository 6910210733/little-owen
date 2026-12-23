import { BAKE_PACE, helperNeed, workHeatNeed } from '../core/game';
import { doneness, heatRate } from '../core/baking';
import { isCooker, isHelper, type MachineId } from '../core/data/machines';
import { versionOf } from '../core/recipe';
import type { Doneness, GameState, Work } from '../core/schema';
import { SECONDS_PER_MINUTE } from './runtime';

const perMinute = SECONDS_PER_MINUTE / BAKE_PACE;
export const machineOf = (w: Work) => w.loc.split(':')[0] as MachineId;
/** Real seconds until it's just done, at the heat it's getting now. Zero or less = ready. */
export function cookSecondsLeft(s: GameState, w: Work): number {
  const v = versionOf(s.recipes.find((r) => r.id === w.recipeId)!, w.v), rate = heatRate(v.category, w.loc.startsWith('oven') ? s.ovenTemp : v.temp);
  return rate > 0 ? ((workHeatNeed(s, w) - w.heat) / rate) * perMinute : Infinity;
}
export const clockText = (sec: number) => { if (!Number.isFinite(sec)) return '--:--'; const n = Math.max(0, Math.ceil(sec)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

export interface Timer { id: string; work: Work; kind: 'cook' | 'help'; at: MachineId; left: number; ratio: number; ready: boolean; state: Doneness; /** Won't wait much longer. */ hot: boolean }
export function timerOf(s: GameState, w: Work): Timer | null {
  const at = machineOf(w);
  if (isCooker(w.loc)) { const ratio = w.heat / workHeatNeed(s, w), state = doneness(ratio); return { id: w.id, work: w, kind: 'cook', at, left: cookSecondsLeft(s, w), ratio, state, ready: ratio >= 0.98, hot: state === 'dark' || state === 'burnt' }; }
  if (isHelper(w.loc)) { const need = helperNeed(s, w), ratio = w.runMin / need; return { id: w.id, work: w, kind: 'help', at, left: (need - w.runMin) * perMinute, ratio, state: ratio < 1 ? 'under' : ratio <= 1.7 ? 'perfect' : 'dark', ready: ratio >= 1, hot: ratio > 1.7 }; }
  return null;
}
/** Everything ticking in the kitchen, most urgent first. */
export const timers = (s: GameState): Timer[] => s.work.flatMap((w) => timerOf(s, w) ?? []).sort((a, b) => a.left - b.left);
