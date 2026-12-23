import { describe, expect, it } from 'vitest';
import { computeQuality, decorationScore, heatNeeded, mixture, addHeat, type BakeInput } from '../src/core/baking';
import { seedRecipes } from '../src/core/data/recipes';
import { forecast, latest, validateRecipe, fairPrice } from '../src/core/recipe';
import type { RecipeDraft } from '../src/core/schema';
import { INGREDIENTS } from '../src/core/data/ingredients';
import { marketOffers, PRICE_HIGH, PRICE_LOW } from '../src/core/market';

const book = seedRecipes().map(latest);
const by = (en: string) => book.find((r) => r.name.en === en)!;
const good = (r: RecipeDraft, over: Partial<BakeInput> = {}): BakeInput => ({
  recipe: r, measured: r.ingredients, ingredientQuality: 0.85, scores: { mix: 0.95, knead: 0.95, shape: 0.95, decorate: 0.95 },
  heat: heatNeeded(r.category, mixture(r.ingredients).water), avgTemp: 175, coolRatio: 1, skill: 0, equipment: 1, lucky: false, ...over,
});

describe('quality engine', () => {
  it('gives the same answer for the same input', () => {
    const r = by('Butter Cookies');
    expect(computeQuality(good(r))).toEqual(computeQuality(good(r)));
  });
  it.each(book.map((r) => [r.name.en, r] as const))('%s is a good recipe when baked well', (_n, r) => {
    const f = forecast(r);
    expect(validateRecipe(r).filter((i) => i.level === 'error')).toEqual([]);
    expect(f.quality.doneness).toBe('perfect');
    expect(f.quality.overall).toBeGreaterThanOrEqual(80);
    expect(f.price).toBeGreaterThan(f.costEach * 1.5);
  });
  it('punishes burnt and raw bakes', () => {
    const r = by('Butter Cookies');
    const need = heatNeeded(r.category, mixture(r.ingredients).water);
    expect(computeQuality(good(r, { heat: need * 1.8 })).doneness).toBe('burnt');
    expect(computeQuality(good(r, { heat: need * 1.8 })).overall).toBeLessThanOrEqual(32);
    expect(computeQuality(good(r, { heat: need * 0.3 })).doneness).toBe('raw');
    expect(computeQuality(good(r, { heat: need * 0.7 })).overall).toBeLessThan(computeQuality(good(r)).overall);
  });
  it('notices too much sugar, and it costs quality', () => {
    const r = by('Butter Cookies');
    const measured = r.ingredients.map((l) => (l.id === 'sugar' ? { ...l, qty: l.qty * 2.6 } : l));
    const q = computeQuality(good(r, { measured }));
    expect(q.notes).toContain('too_sweet');
    expect(q.overall).toBeLessThan(computeQuality(good(r)).overall - 10);
  });
  it('bread needs kneading, cake does not', () => {
    const bread = by('Honey Milk Bread');
    const lazy = { ...bread, stages: bread.stages.filter((s) => s !== 'knead') };
    expect(forecast(lazy).quality.texture).toBeLessThan(forecast(bread).quality.texture - 5);
    const cake = by('Strawberry Cream Cake');
    expect(forecast({ ...cake, stages: ['measure', 'mix', 'knead', 'bake', 'cool', 'decorate'] }).quality.notes).toContain('overworked');
  });
  it('rewards flavour pairs and reports secret ones', () => {
    const base = by('Butter Cookies');
    const plus = (lines: [string, number][]): RecipeDraft => ({ ...base, ingredients: [...base.ingredients, ...lines.map(([id, qty]) => ({ id, qty }))] });
    expect(forecast(plus([['matcha', 8], ['whitechoc', 60]])).quality.discoveries).toContain('snowleaf');
    expect(forecast(plus([['chili', 6], ['matcha', 8]])).quality.notes).toContain('clash');
  });
  it('slows heat down after done, more so in better ovens', () => {
    const past = (lvl: number) => addHeat(12, 12, 'cookie', 175, 10, lvl);
    expect(past(1)).toBeLessThan(16);
    expect(past(5)).toBeLessThan(past(1));
  });
  it('scores decoration by care, not by one right answer', () => {
    const plain = { base: null, drip: null };
    const at = (id: string, x: number, z: number) => ({ id, p: [x, 0.23, z] as [number, number, number], n: [0, 1, 0] as [number, number, number], r: 0, s: 1 });
    const full = Array.from({ length: 14 }, (_, i) => at(['whip', 'bear', 'candle'][i % 3]!, 0.15 * Math.cos(i * 0.45), 0.15 * Math.sin(i * 0.45)));
    expect(decorationScore(full, { base: '#ffb9c9', drip: null })).toBeGreaterThan(0.95);
    expect(decorationScore([at('whip', 0, 0)], plain)).toBeLessThan(0.4);
    expect(decorationScore([], plain)).toBe(0);
  });
});

describe('recipe validation', () => {
  const base = by('Butter Cookies');
  const codes = (r: RecipeDraft) => validateRecipe(r).map((i) => i.code);
  it('finds each kind of problem', () => {
    expect(codes({ ...base, ingredients: base.ingredients.filter((l) => l.id !== 'flour') })).toContain('need_flour');
    expect(codes({ ...base, ingredients: [{ id: 'flour', qty: -5 }] })).toContain('bad_quantity');
    expect(codes({ ...base, temp: 400 })).toContain('bad_temp');
    expect(codes({ ...base, minutes: 1 })).toContain('bad_time');
    expect(codes({ ...base, stages: ['measure', 'bake'] })).toContain('missing_stage');
    expect(codes({ ...base, toppings: [{ id: 'sprinkles', qty: 10 }] })).toContain('missing_stage');
  });
  it('lets odd ideas through with a warning', () => {
    const odd = validateRecipe({ ...base, ingredients: [...base.ingredients, { id: 'yeast', qty: 3 }] });
    expect(odd).toEqual([{ code: 'odd_match', level: 'warn', id: 'yeast' }]);
  });
});

describe('market', () => {
  it('keeps prices inside its limits for two years, and repeats for the same day', () => {
    for (let day = 1; day <= 730; day++) for (const o of marketOffers(42, day)) {
      expect(o.price).toBeGreaterThanOrEqual(Math.floor(o.ingredient.price * PRICE_LOW));
      expect(o.price).toBeLessThanOrEqual(Math.ceil(o.ingredient.price * PRICE_HIGH));
    }
    expect(marketOffers(42, 9)).toEqual(marketOffers(42, 9));
  });
  it('only sells rare things on their days', () => {
    const rare = INGREDIENTS.find((i) => i.rare)!;
    expect(marketOffers(1, 3).some((o) => o.ingredient.id === rare.id)).toBe(true);
    expect(marketOffers(1, 4).some((o) => o.ingredient.id === rare.id)).toBe(false);
  });
});

it('fair price goes up with quality', () => {
  const r = by('Strawberry Cream Cake');
  expect(fairPrice(r, 95)).toBeGreaterThan(fairPrice(r, 40));
});
