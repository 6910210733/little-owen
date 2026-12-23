import { ingredient, PAIRS } from './data/ingredients';
import { BOWL_GRAMS, CATEGORIES, type Band } from './data/recipes';
import { ovenOverbake } from './data/equipment';
import { clamp } from './rng';
import type { Category, Deco, Doneness, Frost, Quality, RecipeDraft, RecipeLine, RecipeVersion, Stage } from './schema';

/** What ended up in the bowl, as shares of its weight. */
export interface Mixture {
  grams: number;
  flour: number; gluten: number; sugar: number; fat: number; water: number; leaven: number;
  /** Flavour strength per gram, by tag. */
  flavors: Record<string, number>;
}

export function mixture(lines: RecipeLine[], toppings: RecipeLine[] = []): Mixture {
  const m: Mixture = { grams: 0, flour: 0, gluten: 0, sugar: 0, fat: 0, water: 0, leaven: 0, flavors: {} };
  let glutenWeight = 0;
  for (const { id, qty } of lines) {
    const i = ingredient(id);
    const g = qty * i.grams;
    m.grams += g;
    m.flour += g * i.flour;
    glutenWeight += g * i.flour * i.gluten;
    m.sugar += g * i.sugar;
    m.fat += g * i.fat;
    m.water += g * i.water;
    m.leaven += g * i.leaven;
    if (i.flavor) m.flavors[i.flavor.tag] = (m.flavors[i.flavor.tag] ?? 0) + g * i.flavor.power;
  }
  for (const { id, qty } of toppings) {
    const i = ingredient(id);
    if (i.flavor) m.flavors[i.flavor.tag] = (m.flavors[i.flavor.tag] ?? 0) + qty * i.grams * i.flavor.power;
  }
  m.gluten = m.flour > 0 ? glutenWeight / m.flour : 0;
  if (m.grams > 0) {
    for (const k of ['flour', 'sugar', 'fat', 'water', 'leaven'] as const) m[k] /= m.grams;
    for (const k of Object.keys(m.flavors)) m.flavors[k]! /= m.grams;
  }
  return m;
}

/** 1 inside the comfortable zone, falling smoothly the further a share drifts from the ideal. */
export function band(x: number, { ideal, tol }: Band): number {
  const off = Math.max(0, Math.abs(x - ideal) - tol * 0.4) / tol;
  return Math.exp(-off * off * 1.1);
}

export interface FlavorScore { strength: number; harmony: number; score: number; discoveries: string[]; clash: boolean }

export function flavorScore(flavors: Record<string, number>): FlavorScore {
  const total = Object.values(flavors).reduce((a, b) => a + b, 0);
  const strength = total < 0.04 ? 0.55 : total < 0.12 ? 0.55 + ((total - 0.04) / 0.08) * 0.45 : total > 0.95 ? Math.max(0.35, 1 - (total - 0.95) * 0.8) : 1;
  const tags = Object.keys(flavors).filter((t) => t !== 'butter' && t !== 'vanilla' && flavors[t]! / (total || 1) > 0.07 && flavors[t]! > 0.012);
  let sum = 0;
  let known = 0;
  let clash = false;
  const discoveries: string[] = [];
  for (const p of PAIRS) {
    if (!tags.includes(p.a) || !tags.includes(p.b)) continue;
    sum += p.v;
    known++;
    if (p.v < -0.25) clash = true;
    if (p.secret) discoveries.push(p.secret);
  }
  const crowded = Math.max(0, tags.length - 3) * 0.1;
  const harmony = clamp(0.8 + (known ? (sum / known) * (sum > 0 ? 0.2 : 0.55) : 0) - crowded);
  return { strength, harmony, score: strength * harmony, discoveries, clash };
}

/** How fast heat goes in at a temperature, compared with the category's natural one. */
export function heatRate(category: Category, temp: number): number {
  const ref = CATEGORIES[category].temp;
  return temp <= 80 ? 0 : Math.pow((temp - 80) / (ref - 80), 1.4);
}

/** Heat needed for "just done". Wetter mixtures take a little longer. */
export function heatNeeded(category: Category, water: number): number {
  const c = CATEGORIES[category];
  return c.minutes * clamp(1 + (water - c.water.ideal) * 0.8, 0.8, 1.3);
}

/** Adds oven time. Past "done", heat arrives more gently, and gentler still in better ovens. */
export function addHeat(heat: number, need: number, category: Category, temp: number, minutes: number, ovenLevel: number, burn = 1): number {
  let left = heatRate(category, temp) * minutes;
  const toDone = Math.max(0, need - heat);
  const first = Math.min(toDone, left);
  left -= first;
  return heat + first + left * ovenOverbake(ovenLevel) * burn;
}

export function doneness(ratio: number): Doneness {
  if (ratio < 0.55) return 'raw';
  if (ratio < 0.86) return 'under';
  if (ratio <= 1.2) return 'perfect';
  if (ratio <= 1.5) return 'dark';
  return 'burnt';
}

export interface BakeInput {
  recipe: RecipeVersion | RecipeDraft;
  /** What the player really poured in. */
  measured: RecipeLine[];
  ingredientQuality: number;
  scores: Partial<Record<Extract<Stage, 'mix' | 'knead' | 'shape' | 'decorate'>, number>>;
  heat: number;
  avgTemp: number;
  coolRatio: number;
  skill: number;
  equipment: number;
  /** Rolled once by the rules and passed in, so this function never uses chance itself. */
  lucky: boolean;
}

const pct = (v: number) => Math.round(clamp(v) * 100);

/** The food quality engine. Same input, same result, always. */
export function computeQuality(input: BakeInput): Quality {
  const { recipe: r, scores } = input;
  const c = CATEGORIES[r.category];
  const m = mixture(input.measured, r.toppings);
  const notes: string[] = [];

  const b = {
    flour: band(m.flour, c.flour), sugar: band(m.sugar, c.sugar), fat: band(m.fat, c.fat),
    water: band(m.water, c.water), leaven: band(m.leaven, c.leaven),
  };
  const accuracy = measureAccuracy(r.ingredients, input.measured);
  const flavor = flavorScore(m.flavors);
  // Plain bread and croissants are meant to be gentle.
  if (c.gluten > 0 && flavor.strength < 1) { const s = Math.min(1, flavor.strength + 0.25); flavor.score = s * flavor.harmony; flavor.strength = s; }
  const has = (s: Stage) => r.stages.includes(s);

  const ratio = input.heat / heatNeeded(r.category, m.water);
  const state = doneness(ratio);
  const slack = 0.14 + input.equipment * 0.01;
  const timeScore = Math.exp(-Math.pow(Math.max(0, Math.abs(ratio - 1.02) - slack) / 0.27, 2));
  const drift = Math.max(0, Math.abs(input.avgTemp - c.temp) - 14 - input.equipment * 2);
  const tempScore = Math.exp(-Math.pow(drift / 42, 2));
  const baking = timeScore * (0.35 + 0.65 * tempScore);
  const spoil = state === 'raw' ? 0.35 : state === 'burnt' ? 0.35 : state === 'under' ? 0.8 : state === 'dark' ? 0.86 : 1;

  const mix = scores.mix ?? 0.5;
  const knead = has('knead') ? (scores.knead ?? 0.5) : 1 - c.gluten * 0.75;
  const toughness = has('knead') && c.gluten === 0 ? 0.8 : 1;
  const strength = c.gluten > 0 ? clamp(0.45 + 0.55 * (m.gluten / c.gluten)) : 1;
  const structure = b.flour * 0.65 + b.leaven * 0.35;

  const taste = (0.42 * flavor.score + 0.2 * b.sugar + 0.14 * (b.flour + b.fat) / 2 + 0.14 * input.ingredientQuality + 0.1 * accuracy) * spoil * (0.6 + 0.4 * Math.min(b.flour, b.water));
  const texture = (0.42 * structure * strength + 0.18 * b.fat + 0.12 * mix + 0.12 * knead + 0.16 * timeScore) * toughness * (state === 'raw' ? 0.4 : 1);
  const moisture = (0.78 * b.water + 0.22 * b.fat) * (ratio > 1.2 ? clamp(1 - (ratio - 1.2) * 1.3, 0.2, 1) : 1) * (state === 'raw' ? 0.6 : 1);
  const sweetness = b.sugar;
  const shape = has('shape') ? (scores.shape ?? 0.5) : 0.75 + mix * 0.2;
  const warm = has('decorate') && input.coolRatio < 0.9 ? 0.55 + 0.45 * input.coolRatio : 1;
  // Anything can be decorated for fun; it only ever helps a treat that didn't ask for it.
  const finish = has('decorate') ? (scores.decorate ?? 0.3) * warm : Math.max(c.plain, scores.decorate ?? 0);
  const appearance = 0.4 * finish + 0.26 * shape + 0.22 * (state === 'burnt' ? 0 : timeScore) + 0.12 * b.leaven;

  const lucky = input.lucky && state === 'perfect';
  const raw = 0.27 * taste + 0.18 * texture + 0.12 * moisture + 0.1 * sweetness + 0.16 * appearance + 0.17 * baking;
  let overall = Math.round(raw * 100 + Math.min(6, input.skill) + (input.equipment - 1) * 0.8 + (lucky ? 5 : 0));
  if (state === 'burnt' || state === 'raw') overall = Math.min(overall, 32);
  if (state === 'under' || state === 'dark') overall = Math.min(overall, 74);
  overall = clamp(overall, 1, 100);

  // Feedback, worst problem first. Codes are translated by the UI.
  if (state !== 'perfect') notes.push(state);
  else if (tempScore < 0.7) notes.push(input.avgTemp > c.temp ? 'oven_hot' : 'oven_cool');
  if (b.sugar < 0.75) notes.push(m.sugar > c.sugar.ideal ? 'too_sweet' : 'not_sweet');
  if (b.water < 0.75) notes.push(m.water > c.water.ideal ? 'too_wet' : 'too_dry');
  if (b.flour < 0.75) notes.push(m.flour > c.flour.ideal ? 'too_floury' : 'too_loose');
  if (b.fat < 0.75) notes.push(m.fat > c.fat.ideal ? 'too_greasy' : 'too_lean');
  if (b.leaven < 0.7) notes.push(m.leaven > c.leaven.ideal ? 'too_puffy' : 'too_flat');
  if (flavor.clash) notes.push('clash');
  else if (flavor.harmony >= 0.93) notes.push('harmony');
  if (flavor.strength < 0.8) notes.push(m.grams && Object.values(m.flavors).reduce((a, x) => a + x, 0) > 0.5 ? 'overpowering' : 'bland');
  if (has('knead') && c.gluten === 0) notes.push('overworked');
  if (!has('knead') && c.gluten > 0.5) notes.push('needs_knead');
  if (accuracy < 0.85) notes.push('measure');
  if (has('knead') && c.gluten > 0 && knead < 0.6) notes.push('knead');
  if (mix < 0.6) notes.push('mix');
  if (has('decorate') && warm < 0.9) notes.push('warm');
  else if (has('decorate') && finish < 0.5) notes.push('decorate');
  if (overall >= 88 && !notes.some((n) => n !== 'harmony')) notes.push('wonderful');

  return {
    taste: pct(taste), texture: pct(texture), moisture: pct(moisture), sweetness: pct(sweetness),
    appearance: pct(appearance), baking: pct(baking), overall, stars: starsFor(overall),
    doneness: state, lucky, notes, discoveries: overall >= 55 ? flavor.discoveries : [],
  };
}

export const starsFor = (overall: number) => (overall >= 88 ? 5 : overall >= 74 ? 4 : overall >= 58 ? 3 : overall >= 38 ? 2 : 1);

/** 1 = poured exactly what the recipe says. */
export function measureAccuracy(target: RecipeLine[], measured: RecipeLine[]): number {
  if (!target.length) return 0;
  const got = new Map(measured.map((l) => [l.id, l.qty]));
  const err = target.reduce((sum, l) => sum + Math.min(1, Math.abs((got.get(l.id) ?? 0) - l.qty) / l.qty), 0) / target.length;
  return clamp(1 - err * 2.2);
}

/**
 * Decoration. There is no single right way: it rewards putting care in (how many, how spread out,
 * how many different things, any icing) and never punishes taste.
 */
export function decorationScore(deco: Deco[], frost: Frost): number {
  const icing = (frost.base ? 0.12 : 0) + (frost.drip ? 0.08 : 0);
  if (!deco.length) return icing;
  const many = Math.min(1, deco.length / 12);
  const around = new Set(deco.map((d) => { const r = Math.hypot(d.p[0], d.p[2]); return r < 0.03 ? 'mid' : `${Math.floor(((Math.atan2(d.p[2], d.p[0]) + Math.PI) / (Math.PI * 2)) * 8)}:${d.p[1] > 0.12 || r < 0.09 ? 0 : 1}`; })).size;
  const spread = Math.min(1, around / 6);
  const kinds = Math.min(1, new Set(deco.map((d) => `${d.id}${d.c ?? ''}`)).size / 3);
  return clamp(0.42 * many + 0.26 * spread + 0.24 * kinds + icing);
}

export const recipeGrams = (lines: RecipeLine[]) => lines.reduce((s, l) => s + l.qty * ingredient(l.id).grams, 0);
export const batchSize = (r: { category: Category; ingredients: RecipeLine[] }) =>
  clamp(Math.round(recipeGrams(r.ingredients) / CATEGORIES[r.category].pieceGrams), 1, Math.floor(BOWL_GRAMS / CATEGORIES[r.category].pieceGrams));
