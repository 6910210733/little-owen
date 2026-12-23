import { z } from 'zod';

/**
 * Single source of truth for everything that is saved. The TypeScript types are derived from
 * these schemas, so a save file, a network message and the running game always agree.
 */
export const SAVE_VERSION = 5;

export const categorySchema = z.enum(['cookie', 'bread', 'cake', 'muffin', 'tart', 'pastry', 'cupcake', 'donut', 'macaron', 'brownie', 'pie', 'roll', 'bun', 'fried', 'waffle', 'steamed']);
export const baseSchema = z.enum(['dough', 'batter', 'crust']);
export const stageSchema = z.enum(['measure', 'mix', 'knead', 'shape', 'bake', 'decorate']);
export const equipmentSchema = z.enum(['oven', 'mixer', 'fridge', 'display']);

const amount = z.number().finite().nonnegative();
const score = z.number().min(0).max(1);

export const recipeLineSchema = z.object({ id: z.string().max(40), qty: z.number().finite().positive().max(5000) });

export const recipeVersionSchema = z.object({
  v: z.number().int().positive(),
  name: z.object({ en: z.string().max(40), th: z.string().max(40) }),
  category: categorySchema,
  base: baseSchema,
  ingredients: z.array(recipeLineSchema).max(14),
  toppings: z.array(recipeLineSchema).max(4),
  temp: z.number().min(0).max(400),
  minutes: z.number().min(0).max(240),
  stages: z.array(stageSchema).max(7),
});

export const recipeSchema = z.object({
  id: z.string(),
  custom: z.boolean(),
  unlocked: z.boolean(),
  unlockCost: z.number().int().nonnegative(),
  favorite: z.boolean(),
  /** Older versions are never edited: products and orders point at the version they were made with. */
  versions: z.array(recipeVersionSchema).min(1),
  best: z.number(),
  history: z.array(z.object({ day: z.number(), v: z.number(), overall: z.number() })).max(12),
});

export const qualitySchema = z.object({
  taste: z.number(), texture: z.number(), moisture: z.number(), sweetness: z.number(),
  appearance: z.number(), baking: z.number(), overall: z.number(), stars: z.number(),
  doneness: z.enum(['raw', 'under', 'perfect', 'dark', 'burnt']),
  lucky: z.boolean(),
  notes: z.array(z.string()),
  discoveries: z.array(z.string()),
});

const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const near = z.number().min(-1).max(1);
/** One decoration, where it sits on the product (metres), which way is up there, its spin, size and colour. */
export const decoSchema = z.object({ id: z.string().max(16), p: z.tuple([near, near, near]), n: z.tuple([near, near, near]), r: z.number().min(-7).max(7), s: z.number().min(0.3).max(3), c: colour.optional() });
export const frostSchema = z.object({ base: colour.nullable(), drip: colour.nullable() });
export const difficultySchema = z.enum(['easy', 'normal', 'hard']);
export const furnitureSchema = z.object({
  id: z.string(), kind: z.string().max(20), x: z.number().min(-40).max(40), y: z.number().min(0).max(3), z: z.number().min(-40).max(40),
  turn: z.number().min(-7).max(7), s: z.number().min(0.6).max(1.6), a: colour, b: colour, boxed: z.boolean(),
});
const surface = z.object({ style: z.string().max(16), a: colour, b: colour });
export const themeSchema = z.object({ wall: surface, floor: surface, kitchen: surface, main: colour, second: colour, accent: colour, wood: colour });
const share = z.number().min(0).max(1);
export const moodSchema = z.object({
  preset: z.string().max(16), sky: z.enum(['clock', 'day', 'sunset', 'cloudy', 'night']), effect: z.enum(['none', 'petals', 'leaves', 'rain', 'snow', 'fireflies']),
  tone: colour, strength: share, warmth: z.number().min(-1).max(1), bright: z.number().min(0.6).max(1.4), glow: share,
});
/** Thai vowels and tone marks count too, so this is roomier than it looks. */
export const SHOP_NAME_MAX = 30;
export const shopSchema = z.object({ name: z.string().max(SHOP_NAME_MAX), level: z.number().int().min(1).max(4), theme: themeSchema, mood: moodSchema });

export const workSchema = z.object({
  id: z.string(),
  recipeId: z.string(),
  v: z.number(),
  measured: z.record(z.string(), amount),
  lotQuality: score,
  stageIdx: z.number().int(),
  scores: z.object({ mix: score.optional(), knead: score.optional(), shape: score.optional(), decorate: score.optional() }),
  bakeMin: amount,
  heat: amount,
  tempMin: amount,
  /** Minutes spent in a machine that mixes or rolls. */
  runMin: amount,
  deco: z.array(decoSchema).max(220),
  frost: frostSchema,
  /** prep:N | hands:PLAYER | decor:N | oven:N, fryer:N, waffle:N, steamer:N | mixer:N, sheeter:N */
  loc: z.string(),
  /** The player who started it. */
  by: z.string(),
  result: qualitySchema.nullable(),
  qty: z.number().int().nonnegative(),
});

export const productSchema = z.object({
  id: z.string(), recipeId: z.string(), v: z.number(), qty: z.number().int().positive(),
  price: z.number().int().positive(), quality: qualitySchema, madeDay: z.number().int(),
  deco: z.array(decoSchema).max(220),
  frost: frostSchema,
});

export const lotSchema = z.object({ id: z.string(), qty: z.number().finite().positive(), quality: score, expires: z.number().int() });

export const orderStatusSchema = z.enum(['pending', 'accepted', 'preparing', 'ready', 'served', 'completed', 'cancelled']);
export const orderSchema = z.object({
  id: z.string(), customer: z.string(), day: z.number(),
  items: z.array(z.object({ recipeId: z.string(), v: z.number(), qty: z.number().int().positive() })).min(1),
  status: orderStatusSchema,
  special: z.boolean(),
  waited: amount, patience: amount,
  paid: amount, tip: amount,
  satisfaction: z.number().min(0).max(100).nullable(),
  reason: z.string().nullable(),
});

export const txSchema = z.object({
  key: z.string(), day: z.number(), amount: z.number().int(),
  kind: z.enum(['start', 'sale', 'tip', 'ingredients', 'equipment', 'gift', 'furniture', 'expand']), note: z.string(),
});

const style = z.string().max(16);
export const lookSchema = z.object({
  body: z.enum(['girl', 'boy']), bottom: style, bottomColor: colour,
  skin: colour, eyes: colour, eyeStyle: style, face: style, hair: style, hairColor: colour, clip: style, clipColor: colour,
  top: style, outfit: colour, outfit2: colour, apron: colour.or(z.literal('none')), hat: style, hatColor: colour, glasses: style, glassesColor: colour, ears: style, earsColor: colour,
  neck: style, neckColor: colour, hands: style, handsColor: colour, back: style, backColor: colour, shoeStyle: style, shoes: colour, socks: colour.or(z.literal('none')),
});

export const daySchema = z.object({
  day: z.number(), revenue: z.number(), expenses: z.number(), served: z.number(), lost: z.number(), rating: z.number(),
});

export const gameSchema = z.object({
  version: z.literal(SAVE_VERSION),
  seed: z.number(),
  seq: z.number().int(),
  player: z.object({ name: z.string().max(20), look: lookSchema }),
  day: z.number().int().positive(),
  phase: z.enum(['prep', 'open', 'closing', 'closed']),
  clock: z.number(),
  coins: z.number().int().nonnegative(),
  reputation: z.number().int().nonnegative(),
  recipePoints: z.number().int().nonnegative(),
  ledger: z.array(txSchema),
  inventory: z.array(lotSchema),
  recipes: z.array(recipeSchema),
  signature: z.string().nullable(),
  work: z.array(workSchema),
  display: z.array(productSchema),
  orders: z.array(orderSchema),
  ovenTemp: z.number(),
  /** Who is working at which spot ("prep:0", "decor:1"), so two people never share a bowl. */
  claims: z.record(z.string(), z.string().max(12)),
  equipment: z.record(equipmentSchema, z.number().int().min(1).max(5)),
  skill: z.record(categorySchema, z.number().int().nonnegative()),
  relations: z.record(z.string(), z.object({ visits: z.number(), love: z.number() })),
  reviews: z.array(z.object({ day: z.number(), customer: z.string(), recipeId: z.string(), v: z.number(), stars: z.number(), code: z.string() })),
  discoveries: z.array(z.string()),
  days: z.array(daySchema),
  today: daySchema,
  tutorialDone: z.boolean(),
  shop: shopSchema,
  furniture: z.array(furnitureSchema).max(400),
  difficulty: difficultySchema,
  /** Players in the bakery right now. Set by the server when playing together. */
  crew: z.number().int().min(1).max(3),
});

export type Category = z.infer<typeof categorySchema>;
export type BaseType = z.infer<typeof baseSchema>;
export type Stage = z.infer<typeof stageSchema>;
export type EquipmentId = z.infer<typeof equipmentSchema>;
export type RecipeLine = z.infer<typeof recipeLineSchema>;
export type RecipeVersion = z.infer<typeof recipeVersionSchema>;
export type Recipe = z.infer<typeof recipeSchema>;
export type Quality = z.infer<typeof qualitySchema>;
export type Doneness = Quality['doneness'];
export type Work = z.infer<typeof workSchema>;
export type Product = z.infer<typeof productSchema>;
export type Lot = z.infer<typeof lotSchema>;
export type Order = z.infer<typeof orderSchema>;
export type Tx = z.infer<typeof txSchema>;
export type Look = z.infer<typeof lookSchema>;
export type Frost = z.infer<typeof frostSchema>;
export type Difficulty = z.infer<typeof difficultySchema>;
export type PlacedItem = z.infer<typeof furnitureSchema>;
export type Theme = z.infer<typeof themeSchema>;
export type Mood = z.infer<typeof moodSchema>;
export type Deco = z.infer<typeof decoSchema>;
export type GameState = z.infer<typeof gameSchema>;
export type L10n = { en: string; th: string };
export type RecipeDraft = Omit<RecipeVersion, 'v'>;
