import { canTop, findIngredient, ingredient } from './data/ingredients';
import { BOWL_GRAMS, CATEGORIES, STAGE_ORDER } from './data/recipes';
import { batchSize, computeQuality, heatNeeded, heatRate, mixture, recipeGrams } from './baking';
import type { Category, Quality, Recipe, RecipeDraft, RecipeLine, RecipeVersion } from './schema';

export interface Issue { code: string; level: 'error' | 'warn'; id?: string }

/** Errors stop a recipe being saved. Warnings are fine: experiments are the point. */
export function validateRecipe(r: RecipeDraft): Issue[] {
  const out: Issue[] = [];
  const c = CATEGORIES[r.category];
  const err = (code: string, id?: string) => out.push({ code, level: 'error', ...(id ? { id } : {}) });
  const warn = (code: string, id?: string) => out.push({ code, level: 'warn', ...(id ? { id } : {}) });

  if (!r.name.en.trim() && !r.name.th.trim()) err('no_name');
  const seen = new Set<string>();
  for (const l of [...r.ingredients, ...r.toppings]) {
    if (!findIngredient(l.id)) { err('unknown_ingredient', l.id); return out; }
    if (!(l.qty > 0) || !Number.isFinite(l.qty)) err('bad_quantity', l.id);
  }
  for (const l of r.ingredients) {
    if (seen.has(l.id)) err('duplicate', l.id);
    seen.add(l.id);
    const i = ingredient(l.id);
    if (i.compat !== 'all' && !i.compat.includes(r.category)) warn('odd_match', l.id);
  }
  for (const l of r.toppings) if (!canTop(ingredient(l.id))) err('not_topping', l.id);

  const m = mixture(r.ingredients);
  for (const need of c.required) if (m[need] <= (need === 'leaven' ? 0.0005 : 0.01)) err(`need_${need}`);
  if (m.grams > 0 && m.grams < 150) err('too_little');
  if (m.grams > BOWL_GRAMS) err('bowl_full');
  if (r.temp < 100 || r.temp > 260) err('bad_temp');
  if (r.minutes < 3 || r.minutes > 90) err('bad_time');
  for (const s of ['measure', 'mix', 'bake'] as const) if (!r.stages.includes(s)) err('missing_stage', s);
  if (r.toppings.length && !r.stages.includes('decorate')) err('missing_stage', 'decorate');
  if (r.stages.includes('decorate') && !r.toppings.length) err('no_toppings');
  if (r.stages.some((s, i) => i > 0 && STAGE_ORDER.indexOf(s) <= STAGE_ORDER.indexOf(r.stages[i - 1]!))) err('stage_order');
  if (!c.bases.includes(r.base)) warn('odd_base');
  if (r.stages.includes('decorate') && !r.stages.includes('cool')) warn('no_cooling');
  return out;
}

export const lineCost = (l: RecipeLine) => (ingredient(l.id).price / ingredient(l.id).pack) * l.qty;
export const recipeCost = (r: { ingredients: RecipeLine[]; toppings: RecipeLine[] }) =>
  [...r.ingredients, ...r.toppings].reduce((s, l) => s + lineCost(l), 0);

/** Fair price for one piece at a given quality. */
export function fairPrice(r: { category: Category; ingredients: RecipeLine[]; toppings: RecipeLine[] }, overall: number): number {
  const each = recipeCost(r) / batchSize(r);
  return Math.max(2, Math.round(each * 1.35 + CATEGORIES[r.category].basePrice * (0.25 + overall / 100)));
}

export interface Forecast { quality: Quality; cost: number; pieces: number; costEach: number; price: number; grams: number }

/** What the recipe creator shows: this recipe made with a steady hand, following its own card. */
export function forecast(r: RecipeDraft): Forecast {
  const m = mixture(r.ingredients);
  const need = heatNeeded(r.category, m.water);
  const plain = heatRate(r.category, r.temp) * r.minutes;
  const quality = computeQuality({
    recipe: r, measured: r.ingredients, ingredientQuality: 0.85,
    scores: { mix: 0.92, knead: 0.92, shape: 0.92, decorate: 0.9 },
    heat: plain > need ? need + (plain - need) * 0.6 : plain,
    avgTemp: r.temp, coolRatio: r.stages.includes('cool') ? 1 : 0, skill: 0, equipment: 1, lucky: false,
  });
  const cost = recipeCost(r);
  const pieces = batchSize(r);
  return { quality, cost: Math.round(cost), pieces, costEach: cost / pieces, price: fairPrice(r, quality.overall), grams: recipeGrams(r.ingredients) };
}

export const latest = (r: Recipe): RecipeVersion => r.versions[r.versions.length - 1]!;
export const versionOf = (r: Recipe, v: number): RecipeVersion => r.versions.find((x) => x.v === v) ?? latest(r);
