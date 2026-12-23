import type { Part } from './build';
import * as M from './models';

/**
 * Central asset registry. Every model the game shows by id comes from here. To swap a temporary
 * shape for a real model made in Blender, change its entry to { kind: 'glb', url: 'models/oven.glb' }
 * and put the file in /public/models. No gameplay code needs to change.
 *
 * All current entries are temporary: simple shapes built in code, not final art.
 */
export type AssetSource = { kind: 'shape'; parts: () => Part[] } | { kind: 'glb'; url: string; scale?: number };

export const ASSETS = {
  oven: { kind: 'shape', parts: M.oven },
  fridge: { kind: 'shape', parts: M.fridge },
  pantry: { kind: 'shape', parts: M.pantry },
  rack: { kind: 'shape', parts: M.rack },
  prep: { kind: 'shape', parts: M.prep },
  decor: { kind: 'shape', parts: M.decor },
  recipes: { kind: 'shape', parts: M.recipeStand },
  counter: { kind: 'shape', parts: M.counter },
  display: { kind: 'shape', parts: M.displayCase },
  bin: { kind: 'shape', parts: M.bin },
  market: { kind: 'shape', parts: M.market },
  computer: { kind: 'shape', parts: M.computerDesk },
  sign: { kind: 'shape', parts: M.signStand },
} satisfies Record<string, AssetSource>;
export type AssetId = keyof typeof ASSETS;
export const asset = (id: AssetId): AssetSource => ASSETS[id];
