import { create } from 'zustand';
import { decorItem } from '../core/data/decor';
import type { Category, Deco, Frost } from '../core/schema';

/** The decorating studio: what's on the cake so far and what's in your hand. */
interface Studio {
  /** Which turntable you're at. */
  spot: number;
  workId: string | null; deco: Deco[]; frost: Frost;
  tool: string; color: string | null; size: number; spin: number; erase: boolean; limit: number;
  /** Counts of pieces to take back, one entry per stroke. */
  strokes: number[];
}
export const useStudio = create<Studio>(() => ({ spot: 0, workId: null, deco: [], frost: { base: null, drip: null }, tool: 'whip', color: null, size: 1, spin: 0, erase: false, limit: 200, strokes: [] }));
export const studioTint = (s: Studio) => (decorItem(s.tool)?.tint ? s.color ?? decorItem(s.tool)!.tint! : undefined);
/** How much bigger things are shown while you work on them. */
export const studioScale = (c: Category) => (c === 'cake' ? 1.35 : c === 'pie' ? 1.3 : c === 'bread' || c === 'roll' ? 1.25 : 2.7);
