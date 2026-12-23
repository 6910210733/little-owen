import { describe, expect, it } from 'vitest';
import { seedRecipes } from '../src/core/data/recipes';
import { latest } from '../src/core/recipe';
import { bitGeometry, pourKind } from '../src/game/assets/ingredientModels';
import { BOWL, fillOf, heapAt, innerY, pieceAt, surfaceAt, widthAt } from '../src/game/bowl';

/** The outside of the bowl as it's modelled: anything beyond this would show through. */
const outer = (r: number) => 0.27 - 0.264 * Math.sqrt(Math.max(0, 1 - (r / 0.3) ** 2));

describe('the mixing bowl', () => {
  const recipes = seedRecipes().map((r) => latest(r));
  it.each(recipes.map((r) => [r.name.en, r] as const))('keeps everything for %s inside', (_name, v) => {
    const lines = v.ingredients;
    for (const much of [0.05, 0.4, 1, 1.6]) for (const progress of [0, 0.2, 0.6, 1]) for (const angle of [0, 2.1, 5.5]) {
      const f = fillOf({ mode: progress ? 'mix' : 'measure', lines, amounts: Object.fromEntries(lines.map((l) => [l.id, l.qty * much])), angle, progress }, pourKind);
      expect(f.level).toBeLessThan(BOWL.rim);
      expect(f.wet).toBeLessThan(BOWL.rim);
      for (let a = 0; a < 24; a++) for (let r = 0; r <= 0.272; r += 0.016) {
        const x = Math.cos(a) * r, z = Math.sin(a) * r, y = Math.max(surfaceAt(f, x, z).y, innerY(r) - 0.007);
        expect(y).toBeGreaterThan(outer(r));
        expect(y).toBeLessThanOrEqual(BOWL.rim + 0.01);
      }
      lines.forEach((l, i) => {
        const kind = pourKind(l.id);
        if (kind === 'powder' || kind === 'liquid') return;
        const g = bitGeometry(l.id); g.computeBoundingSphere();
        const n = Math.ceil((kind === 'egg' ? Math.max(1, Math.round(l.qty)) : 14) * Math.min(1.6, much));
        for (let k = 0; k < n; k++) {
          const [x, y, z] = pieceAt(f, i, lines.length, k, 0.03, kind === 'egg' ? 0.05 : 0.024);
          expect(Math.hypot(x, z)).toBeLessThan(widthAt(y) + 0.012);
          expect(y).toBeLessThan(BOWL.y + 0.03);
        }
      });
    }
  });
  it('shows a heap where something was poured', () => {
    const v = recipes[0]!, f = fillOf({ mode: 'measure', lines: v.ingredients, amounts: Object.fromEntries(v.ingredients.map((l) => [l.id, l.qty])), angle: 0, progress: 0 }, pourKind);
    for (const h of f.heaps) expect(heapAt(f, h.x, h.z).y).toBeGreaterThan(innerY(Math.hypot(h.x, h.z)) + 0.02);
  });
});
