import { enablePatches, produce, produceWithPatches, type Draft, type Patch } from 'immer';
import { CATEGORIES, seedRecipes } from './data/recipes';
import { ingredient } from './data/ingredients';
import { customer, TYPES } from './data/customers';
import { cakeSlots, displaySlots, EQUIPMENT, mixSpeed, ovenSlots, storageGrams } from './data/equipment';
import { caseOf, cookerOf, HELPERS, helperScore, isCooker, isHelper, MACHINE_SLOTS, type CaseId, type HelperId, type MachineId } from './data/machines';
import { addHeat, batchSize, computeQuality, decorationScore, heatNeeded, mixture } from './baking';
import { DIFFICULTY, EXPAND_COST, MAX_PLAYERS, pressure, SHOP_LEVELS } from './data/difficulty';
import { decorItem, MAX_DECO } from './data/decor';
import { FURNITURE_BY_ID } from './data/furniture';
import { defaultShop, starterFurniture } from './data/shop';
import { DECOR_SPOTS, placeProblem, PREP_SPOTS, roomOf } from './layout';
import { fairPrice, latest, validateRecipe, versionOf } from './recipe';
import { lineTotal, marketOffers } from './market';
import { clamp, hash, rng } from './rng';
import type {
  Category, Deco, Difficulty, EquipmentId, Frost, GameState, Look, Order, PlacedItem, Recipe, RecipeDraft, RecipeLine, Stage, Theme, Mood, Tx, Work,
} from './schema';
import { SAVE_VERSION, SHOP_NAME_MAX } from './schema';

export const OPEN_AT = 9 * 60;
export const CLOSE_AT = 17 * 60;
export const MAX_ACTIVE_WORK = 16;
/** Machine minutes that pass for each minute on the shop clock. */
export const BAKE_PACE = 0.6;
/** Who is asking. Playing alone you are always the host. */
export const HOST = 'host';

export type GameEvent =
  | { type: 'coins'; amount: number }
  | { type: 'finished'; workId: string }
  | { type: 'discovery'; id: string }
  | { type: 'oven_soon'; workId: string }
  | { type: 'oven_done'; workId: string }
  | { type: 'grown'; level: number }
  | { type: 'joined'; name: string }
  | { type: 'left'; name: string }
  | { type: 'oven_burning'; workId: string }
  | { type: 'machine_done'; workId: string }
  | { type: 'expired'; ids: string[] }
  | { type: 'stale'; count: number }
  | { type: 'gift' }
  | { type: 'order_left'; customer: string }
  | { type: 'review'; customer: string; stars: number; code: string }
  | { type: 'reputation'; amount: number }
  | { type: 'day_closed' };

/** A rule said no. Nothing has changed when this is thrown: the draft is dropped whole. */
export class RuleError extends Error {
  constructor(readonly code: string, readonly detail?: string) { super(code); }
}
const roomEast = (level: number) => roomOf(level).maxX;
const need: (ok: unknown, code: string, detail?: string) => asserts ok = (ok, code, detail) => {
  if (!ok) throw new RuleError(code, detail);
};

type D = Draft<GameState>;
type Emit = (e: GameEvent) => void;

const nextId = (d: D, prefix: string) => `${prefix}${++d.seq}`;

/** The only way coins change. Each transaction has a unique key, so the same one can't be paid twice. */
function pay(d: D, tx: Omit<Tx, 'day'>, emit: Emit) {
  need(Number.isInteger(tx.amount), 'bad_amount');
  need(!d.ledger.some((t) => t.key === tx.key), 'duplicate_transaction');
  need(d.coins + tx.amount >= 0, 'not_enough_coins');
  d.coins += tx.amount;
  d.ledger.push({ ...tx, day: d.day });
  if (d.ledger.length > 600) d.ledger.splice(0, d.ledger.length - 600);
  if (tx.amount > 0) d.today.revenue += tx.amount;
  else d.today.expenses -= tx.amount;
  emit({ type: 'coins', amount: tx.amount });
}

export const stockOf = (s: Pick<GameState, 'inventory'>, id: string) =>
  s.inventory.reduce((sum, l) => (l.id === id ? sum + l.qty : sum), 0);
export const storedGrams = (s: Pick<GameState, 'inventory'>) =>
  s.inventory.reduce((sum, l) => sum + l.qty * ingredient(l.id).grams, 0);

function addStock(d: D, id: string, qty: number, quality = ingredient(id).quality) {
  const expires = d.day + ingredient(id).shelfLife;
  const same = d.inventory.find((l) => l.id === id && l.expires === expires && l.quality === quality);
  if (same) same.qty += qty;
  else d.inventory.push({ id, qty, quality, expires });
}

/** Takes from the oldest lots first. Returns the average quality used. Never goes below zero. */
function takeStock(d: D, lines: RecipeLine[]): number {
  let weight = 0;
  let quality = 0;
  for (const { id, qty } of lines) {
    need(qty >= 0 && Number.isFinite(qty), 'bad_quantity', id);
    need(stockOf(d, id) >= qty - 1e-6, 'not_enough_stock', id);
    let left = qty;
    for (const lot of d.inventory.filter((l) => l.id === id).sort((a, b) => a.expires - b.expires)) {
      const used = Math.min(lot.qty, left);
      const fresh = clamp(0.8 + 0.2 * ((lot.expires - d.day) / Math.max(3, ingredient(id).shelfLife * 0.4)));
      lot.qty -= used;
      left -= used;
      const g = used * ingredient(id).grams;
      weight += g;
      quality += g * lot.quality * fresh;
      if (left <= 1e-6) break;
    }
  }
  d.inventory = d.inventory.filter((l) => l.qty > 1e-6);
  return weight ? quality / weight : 0;
}

const getRecipe = (d: D | GameState, id: string): Recipe => {
  const r = d.recipes.find((x) => x.id === id);
  need(r, 'unknown_recipe', id);
  return r as Recipe;
};
const getWork = (d: D, id: string) => {
  const w = d.work.find((x) => x.id === id);
  need(w, 'unknown_work', id);
  return w;
};
export const stageOf = (s: Pick<GameState, 'recipes'>, w: Pick<Work, 'recipeId' | 'v' | 'stageIdx'>): Stage | 'done' => {
  const r = s.recipes.find((x) => x.id === w.recipeId);
  return (r && versionOf(r, w.v).stages[w.stageIdx]) || 'done';
};
export const handsOf = (actor: string) => `hands:${actor}`;
export const inHands = (s: Pick<GameState, 'work'>, actor: string = HOST) => s.work.find((w) => w.loc === handsOf(actor));
/** Which case a product is sold from. */
export const caseFor = (s: Pick<GameState, 'recipes'>, p: { recipeId: string; v: number }): CaseId => caseOf(versionOf(s.recipes.find((r) => r.id === p.recipeId)!, p.v).category);
export const displayCount = (s: Pick<GameState, 'display' | 'recipes'>, where: CaseId) => s.display.reduce((n, p) => (caseFor(s, p) === where ? n + p.qty : n), 0);
export const caseRoom = (s: Pick<GameState, 'equipment'>, where: CaseId) => (where === 'cakes' ? cakeSlots : displaySlots)(s.equipment.display);
export const available = (s: Pick<GameState, 'display'>, recipeId: string) =>
  s.display.reduce((n, p) => (p.recipeId === recipeId ? n + p.qty : n), 0);

export const workHeatNeed = (s: Pick<GameState, 'recipes'>, w: Work) => {
  const v = versionOf(s.recipes.find((r) => r.id === w.recipeId)!, w.v);
  return heatNeeded(v.category, mixture(toLines(w.measured)).water);
};
const freeSlot = (d: D, kind: string, n: number) => { for (let i = 0; i < n; i++) if (!d.work.some((x) => x.loc === `${kind}:${i}`)) return `${kind}:${i}`; return null; };
/** Somebody else is standing there working, whether or not there's a bowl on it yet. */
export const claimedBy = (s: Pick<GameState, 'claims'>, spot: string, not?: string) => Object.keys(s.claims).find((who) => who !== not && s.claims[who] === spot);
/** A place to work: the one asked for if it's free, or the first that is. */
function freeSpot(d: D, kind: 'prep' | 'decor', actor: string, wish?: number): string {
  const n = (kind === 'prep' ? PREP_SPOTS : DECOR_SPOTS).length, ok = (i: number) => !d.work.some((w) => w.loc === `${kind}:${i}`) && !claimedBy(d, `${kind}:${i}`, actor);
  if (wish !== undefined) { need(Number.isInteger(wish) && wish >= 0 && wish < n && ok(wish), 'table_busy'); return `${kind}:${wish}`; }
  for (let i = 0; i < n; i++) if (ok(i)) return `${kind}:${i}`;
  throw new RuleError('table_busy');
}
/** Machine minutes until the steps it does are just right. */
export function helperNeed(s: Pick<GameState, 'recipes' | 'equipment'>, w: Pick<Work, 'recipeId' | 'v' | 'stageIdx' | 'loc'>, at = w.loc.split(':')[0] as HelperId): number {
  const rule = HELPERS[at], stages = versionOf(s.recipes.find((r) => r.id === w.recipeId)!, w.v).stages;
  let n = 0;
  for (let i = w.stageIdx; i < stages.length && rule.stages.includes(stages[i]!); i++) n += rule.minutes[stages[i]!] ?? 0;
  return n / mixSpeed(s.equipment.mixer);
}
const toLines = (m: Record<string, number>): RecipeLine[] => Object.entries(m).filter(([, q]) => q > 0).map(([id, qty]) => ({ id, qty }));

function advance(d: D, w: Draft<Work>, emit: Emit) {
  w.stageIdx++;
  if (stageOf(d, w) === 'done') finish(d, w, emit);
}

/** Works out how it turned out. Decorating something finished runs this again, without counting it twice. */
function finish(d: D, w: Draft<Work>, emit: Emit) {
  const again = w.result !== null;
  const recipe = getRecipe(d, w.recipeId);
  const v = versionOf(recipe, w.v);
  const xp = d.skill[v.category];
  const q = computeQuality({
    recipe: v, measured: toLines(w.measured), ingredientQuality: w.lotQuality, scores: w.scores,
    heat: w.heat, avgTemp: w.bakeMin > 0 ? w.tempMin / w.bakeMin : 0,
    skill: Math.floor(xp / 3), equipment: d.equipment.oven,
    // The one modelled bit of luck: 1 bake in 12, fixed by the bakery's seed and the bake's id.
    lucky: rng(`${d.seed}:lucky:${w.id}`)() < 1 / 12,
  });
  w.result = q;
  recipe.best = Math.max(recipe.best, q.overall);
  if (again) return;
  w.qty = batchSize(v);
  d.skill[v.category] = xp + 1;
  recipe.history.push({ day: d.day, v: v.v, overall: q.overall });
  if (recipe.history.length > 12) recipe.history.shift();
  if (q.stars >= 4) d.recipePoints += 1;
  for (const id of q.discoveries) {
    if (d.discoveries.includes(id)) continue;
    d.discoveries.push(id);
    d.recipePoints += 2;
    emit({ type: 'discovery', id });
  }
  emit({ type: 'finished', workId: w.id });
}

/** Bakes that were only waiting to cool in an old save are simply done. */
export const finishLoaded = (s: GameState): GameState => (s.work.some((w) => stageOf(s, w) === 'done' && !w.result)
  ? produce(s, (d) => { for (const w of d.work) if (stageOf(d, w) === 'done' && !w.result) finish(d, w, () => undefined); }) : s);

export const isActive = (o: Pick<Order, 'status'>) => !['served', 'completed', 'cancelled'].includes(o.status);

/** Order status follows what is really on the shelf and in the kitchen. */
function refreshOrders(d: D) {
  const free = new Map<string, number>();
  for (const p of d.display) free.set(p.recipeId, (free.get(p.recipeId) ?? 0) + p.qty);
  for (const o of d.orders) {
    if (!isActive(o) || o.status === 'pending') continue;
    if (o.items.every((i) => (free.get(i.recipeId) ?? 0) >= i.qty)) {
      for (const i of o.items) free.set(i.recipeId, free.get(i.recipeId)! - i.qty);
      o.status = 'ready';
    } else o.status = o.items.some((i) => d.work.some((w) => w.recipeId === i.recipeId)) ? 'preparing' : 'accepted';
  }
}

function fame(d: D, amount: number, emit: Emit) {
  const before = d.reputation;
  d.reputation = Math.max(0, d.reputation + amount);
  if (d.reputation !== before) emit({ type: 'reputation', amount: d.reputation - before });
}

function cancel(d: D, o: Draft<Order>, reason: string, emit: Emit) {
  o.status = 'cancelled';
  o.reason = reason;
  if (reason === 'too_slow') {
    d.today.lost++;
    fame(d, -1, emit);
    emit({ type: 'order_left', customer: o.customer });
  }
}

export interface Satisfaction { score: number; stars: number; code: string }

export function satisfaction(input: { type: keyof typeof TYPES; liked: boolean; overall: number; notes: string[]; priceRatio: number; waitRatio: number; picky?: number }): Satisfaction {
  const t = TYPES[input.type];
  const quality = clamp(0.62 + (input.overall - t.expects - (input.picky ?? 0)) / 62);
  const price = clamp(1 - Math.max(0, input.priceRatio - 1) * 1.1);
  const wait = clamp(1.1 - Math.max(0, input.waitRatio - 0.25) * 1.1);
  const s = clamp(quality * 0.68 + price * 0.14 + wait * 0.18 + (input.liked ? 0.06 : 0));
  const bad = input.notes.find((n) => ['burnt', 'raw', 'under', 'dark', 'too_sweet', 'too_dry', 'bland', 'clash', 'too_flat', 'too_greasy'].includes(n));
  const code = s >= 0.8 ? (input.notes.includes('harmony') ? 'love_flavor' : input.liked ? 'love_favorite' : 'love')
    : bad ?? (wait < 0.55 ? 'slow' : price < 0.75 ? 'pricey' : s >= 0.55 ? 'nice' : 'meh');
  return { score: Math.round(s * 100), stars: s >= 0.85 ? 5 : s >= 0.7 ? 4 : s >= 0.52 ? 3 : s >= 0.35 ? 2 : 1, code };
}

/**
 * Every change to a bakery is one of these commands with plain JSON arguments. The browser runs
 * them directly in solo play; a Colyseus room can run the same functions as the authority.
 */
const commands = {
  // ---- market and inventory ----
  buy(d: D, a: { lines: { id: string; packs: number }[] }, emit: Emit) {
    const offers = new Map(marketOffers(d.seed, d.day).map((o) => [o.ingredient.id, o]));
    let total = 0;
    let grams = 0;
    need(a.lines.length > 0, 'empty_basket');
    for (const { id, packs } of a.lines) {
      const o = offers.get(id);
      need(o, 'not_for_sale', id);
      need(Number.isInteger(packs) && packs > 0 && packs <= 99, 'bad_quantity', id);
      total += lineTotal(o.price, packs);
      grams += packs * o.ingredient.pack * o.ingredient.grams;
    }
    need(storedGrams(d) + grams <= storageGrams(d.equipment.fridge), 'storage_full');
    pay(d, { key: nextId(d, 'buy'), kind: 'ingredients', amount: -total, note: a.lines.map((l) => l.id).join(',') }, emit);
    for (const { id, packs } of a.lines) addStock(d, id, packs * ingredient(id).pack);
  },
  upgrade(d: D, a: { id: EquipmentId }, emit: Emit) {
    const level = d.equipment[a.id];
    const cost = EQUIPMENT[a.id].cost[level];
    need(cost, 'max_level');
    pay(d, { key: `up:${a.id}:${level + 1}`, kind: 'equipment', amount: -cost, note: a.id }, emit);
    d.equipment[a.id] = level + 1;
  },

  // ---- recipes ----
  saveRecipe(d: D, a: { recipeId: string | null; recipe: RecipeDraft }) {
    const bad = validateRecipe(a.recipe).find((i) => i.level === 'error');
    need(!bad, bad?.code ?? '', bad?.id);
    const name = { en: a.recipe.name.en.trim() || a.recipe.name.th.trim(), th: a.recipe.name.th.trim() || a.recipe.name.en.trim() };
    if (a.recipeId) {
      const r = getRecipe(d, a.recipeId);
      need(r.custom, 'not_yours');
      r.versions.push({ ...a.recipe, name, v: latest(r).v + 1 });
    } else {
      need(d.recipes.filter((r) => r.custom).length < 60, 'book_full');
      d.recipes.push({ id: nextId(d, 'r'), custom: true, unlocked: true, unlockCost: 0, favorite: false, versions: [{ ...a.recipe, name, v: 1 }], best: 0, history: [] });
    }
  },
  deleteRecipe(d: D, a: { id: string }) {
    const r = getRecipe(d, a.id);
    need(r.custom, 'not_yours');
    const used = d.work.some((w) => w.recipeId === a.id) || d.display.some((p) => p.recipeId === a.id) || d.orders.some((o) => isActive(o) && o.items.some((i) => i.recipeId === a.id));
    need(!used, 'recipe_in_use');
    d.recipes = d.recipes.filter((x) => x.id !== a.id);
    d.orders = d.orders.filter((o) => !o.items.some((i) => i.recipeId === a.id));
    d.reviews = d.reviews.filter((x) => x.recipeId !== a.id);
    if (d.signature === a.id) d.signature = null;
  },
  unlockRecipe(d: D, a: { id: string }) {
    const r = getRecipe(d, a.id);
    need(!r.unlocked, 'already_unlocked');
    need(d.recipePoints >= r.unlockCost, 'not_enough_points');
    d.recipePoints -= r.unlockCost;
    r.unlocked = true;
  },
  favorite(d: D, a: { id: string }) { const r = getRecipe(d, a.id); r.favorite = !r.favorite; },
  signature(d: D, a: { id: string }) { need(getRecipe(d, a.id).unlocked, 'locked'); d.signature = d.signature === a.id ? null : a.id; },

  // ---- baking ----
  /** Take a place at a table, so nobody else sets up on top of you. */
  claimSpot(d: D, a: { kind: 'prep' | 'decor'; spot: number }, _emit: Emit, actor: string) {
    const at = `${a.kind}:${a.spot}`;
    need(Number.isInteger(a.spot) && a.spot >= 0 && a.spot < (a.kind === 'prep' ? PREP_SPOTS : DECOR_SPOTS).length, 'table_busy');
    need(!claimedBy(d, at, actor), 'table_busy');
    d.claims[actor] = at;
  },
  releaseSpot(d: D, _a: Record<string, never>, _emit: Emit, actor: string) { delete d.claims[actor]; },
  startWork(d: D, a: { recipeId: string; measured: Record<string, number>; spot?: number | undefined; /** Chosen by the cook, so their screen and the server call the bowl the same thing. */ tag?: string | undefined }, _emit: Emit, actor: string) {
    const r = getRecipe(d, a.recipeId);
    need(r.unlocked, 'locked');
    need(d.work.length < MAX_ACTIVE_WORK, 'kitchen_full');
    const spot = freeSpot(d, 'prep', actor, a.spot);
    const id = a.tag ? `w-${a.tag}` : nextId(d, 'w');
    need(!d.work.some((w) => w.id === id), 'duplicate_transaction');
    const v = latest(r);
    const measured: Record<string, number> = {};
    for (const l of v.ingredients) {
      const q = a.measured[l.id] ?? 0;
      need(q >= 0 && q <= l.qty * 3, 'bad_quantity', l.id);
      if (q > 0) measured[l.id] = q;
    }
    const lines = toLines(measured);
    need(lines.length > 0, 'empty_bowl');
    // Toppings can be the same ingredient as the batter, so check and take them together.
    const all = new Map<string, number>();
    for (const l of [...lines, ...v.toppings]) all.set(l.id, (all.get(l.id) ?? 0) + l.qty);
    const lotQuality = takeStock(d, [...all].map(([id, qty]) => ({ id, qty })));
    d.work.push({
      id, recipeId: r.id, v: v.v, measured, lotQuality, stageIdx: 1, scores: {},
      bakeMin: 0, heat: 0, tempMin: 0, runMin: 0, deco: [], frost: { base: null, drip: null }, loc: spot, by: actor, result: null, qty: 0,
    });
    refreshOrders(d);
  },
  completeStage(d: D, a: { workId: string; stage: 'mix' | 'knead' | 'shape'; score: number }, emit: Emit, actor: string) {
    const w = getWork(d, a.workId);
    need(stageOf(d, w) === a.stage, 'wrong_stage');
    need(w.loc.startsWith('prep') && !claimedBy(d, w.loc, actor), 'wrong_place');
    w.scores[a.stage] = clamp(a.score);
    advance(d, w, emit);
    const next = stageOf(d, w);
    if (next !== 'mix' && next !== 'knead' && next !== 'shape' && !inHands(d, actor)) w.loc = handsOf(actor);
  },
  decorate(d: D, a: { workId: string; deco: Deco[]; frost: Frost }, emit: Emit, actor: string) {
    const w = getWork(d, a.workId);
    const stage = stageOf(d, w);
    need(stage === 'decorate' || stage === 'done', 'wrong_stage');
    need(w.loc.startsWith('decor') && !claimedBy(d, w.loc, actor), 'wrong_place');
    need(a.deco.length <= MAX_DECO && a.deco.every((x) => decorItem(x.id) && x.p.every((v) => Math.abs(v) <= 0.8)), 'bad_decoration');
    w.deco = a.deco;
    w.frost = a.frost;
    // The score is worked out here from what's on it, never sent in.
    w.scores.decorate = decorationScore(a.deco, a.frost);
    if (stage === 'decorate') advance(d, w, emit);
    else finish(d, w, emit);
    if (!inHands(d, actor)) w.loc = handsOf(actor);
  },
  /** Sell it as it is, without decorating. */
  leavePlain(d: D, a: { workId: string }, emit: Emit, actor: string) {
    const w = getWork(d, a.workId);
    need(w.loc === handsOf(actor), 'wrong_place');
    need(stageOf(d, w) === 'decorate', 'wrong_stage');
    w.scores.decorate = decorationScore(w.deco, w.frost);
    advance(d, w, emit);
  },
  moveWork(d: D, a: { workId: string; to: 'hands' | 'decor' | 'prep' | MachineId; spot?: number | undefined }, emit: Emit, actor: string) {
    const w = getWork(d, a.workId);
    const stage = stageOf(d, w);
    if (a.to === 'hands') {
      need(!w.loc.startsWith('hands'), 'someone_has_it');
      need(!claimedBy(d, w.loc, actor), 'someone_has_it');
      need(!inHands(d, actor), 'hands_full');
      const from = w.loc;
      if (isHelper(from)) {
        const ratio = w.runMin / helperNeed(d as GameState, w as Work);
        need(ratio >= 0.5, 'still_running');
        const kind = from.split(':')[0] as HelperId;
        w.loc = handsOf(actor);
        for (let st = stageOf(d, w); HELPERS[kind].stages.includes(st as Stage); st = stageOf(d, w)) { w.scores[st as 'mix' | 'knead' | 'shape'] = helperScore(ratio); advance(d, w, emit); }
        w.runMin = 0;
        return;
      }
      w.loc = handsOf(actor);
      if (isCooker(from) && stage === 'bake') advance(d, w, emit);
      return;
    }
    // A bowl can go straight from the table to a machine. Anything else is carried there.
    const mine = w.loc === handsOf(actor), bench = w.loc.startsWith('prep') && !claimedBy(d, w.loc, actor);
    need(mine || (bench && (a.to === 'mixer' || a.to === 'sheeter')), 'wrong_place');
    if (a.to === 'mixer' || a.to === 'sheeter') {
      need(HELPERS[a.to].stages.includes(stage as Stage), 'wrong_machine');
      const slot = freeSlot(d, a.to, 1);
      need(slot, 'machine_busy');
      w.loc = slot;
      w.runMin = 0;
    } else if (a.to === 'prep' || a.to === 'decor') {
      if (a.to === 'decor') need(stage === 'decorate' || stage === 'done', 'no_decorating_needed');
      w.loc = freeSpot(d, a.to, actor, a.spot);
    } else {
      need(stage === 'bake', stage === 'done' ? 'already_done' : 'not_ready_for_oven');
      const v = versionOf(getRecipe(d, w.recipeId), w.v);
      need(cookerOf(v.category) === a.to, 'wrong_machine');
      const slot = freeSlot(d, a.to, a.to === 'oven' ? ovenSlots(d.equipment.oven) : MACHINE_SLOTS);
      need(slot, a.to === 'oven' ? 'oven_full' : 'machine_busy');
      // An empty oven is set to what the recipe asks for. It can be changed at any time.
      if (a.to === 'oven' && !d.work.some((x) => x.loc.startsWith('oven'))) d.ovenTemp = Math.round(clamp(v.temp, 100, 260) / 5) * 5;
      w.loc = slot;
    }
  },
  discardWork(d: D, a: { workId: string }) {
    getWork(d, a.workId);
    d.work = d.work.filter((w) => w.id !== a.workId);
    refreshOrders(d);
  },
  setOvenTemp(d: D, a: { temp: number }) {
    need(a.temp >= 100 && a.temp <= 260, 'bad_temp');
    d.ovenTemp = Math.round(a.temp / 5) * 5;
  },

  // ---- shop ----
  stockDisplay(d: D, a: { workId: string; price: number }, _emit: Emit, actor: string) {
    const w = getWork(d, a.workId);
    need(w.result && w.qty > 0, 'not_finished');
    need(w.loc === handsOf(actor), 'wrong_place');
    need(Number.isInteger(a.price) && a.price >= 1 && a.price <= 999, 'bad_price');
    const where = caseFor(d as GameState, w);
    need(displayCount(d as GameState, where) + w.qty <= caseRoom(d, where), where === 'cakes' ? 'cakes_full' : 'display_full');
    d.display.push({ id: nextId(d, 'p'), recipeId: w.recipeId, v: w.v, qty: w.qty, price: a.price, quality: w.result, madeDay: d.day, deco: w.deco, frost: w.frost });
    d.work = d.work.filter((x) => x.id !== w.id);
    refreshOrders(d);
  },
  setPrice(d: D, a: { productId: string; price: number }) {
    const p = d.display.find((x) => x.id === a.productId);
    need(p, 'unknown_product');
    need(Number.isInteger(a.price) && a.price >= 1 && a.price <= 999, 'bad_price');
    p.price = a.price;
  },
  removeProduct(d: D, a: { productId: string }) {
    need(d.display.some((p) => p.id === a.productId), 'unknown_product');
    d.display = d.display.filter((p) => p.id !== a.productId);
    refreshOrders(d);
  },
  openShop(d: D) {
    need(d.phase === 'prep', 'already_open');
    d.phase = 'open';
    d.clock = OPEN_AT;
  },
  createOrder(d: D, a: { customer: string; items: { recipeId: string; qty: number }[]; special: boolean }) {
    need(d.phase === 'open' || d.phase === 'closing', 'shop_closed');
    const t = TYPES[customer(a.customer).type];
    const items = a.items.map((i) => {
      const r = getRecipe(d, i.recipeId);
      need(r.unlocked, 'locked');
      need(Number.isInteger(i.qty) && i.qty > 0 && i.qty <= 6, 'bad_quantity');
      const shown = d.display.find((p) => p.recipeId === i.recipeId);
      return { recipeId: i.recipeId, qty: i.qty, v: shown?.v ?? latest(r).v };
    });
    d.orders.push({
      id: nextId(d, 'o'), customer: a.customer, day: d.day, items, special: a.special,
      status: a.special ? 'pending' : 'accepted', waited: 0, patience: (a.special ? t.patience * 1.9 : t.patience) * pressure(d).patience,
      paid: 0, tip: 0, satisfaction: null, reason: null,
    });
    if (d.orders.length > 120) d.orders.splice(0, d.orders.length - 120);
    refreshOrders(d);
  },
  acceptOrder(d: D, a: { id: string }) {
    const o = d.orders.find((x) => x.id === a.id);
    need(o?.status === 'pending', 'wrong_status');
    o.status = 'accepted';
    refreshOrders(d);
  },
  declineOrder(d: D, a: { id: string }, emit: Emit) {
    const o = d.orders.find((x) => x.id === a.id);
    need(o && isActive(o), 'wrong_status');
    cancel(d, o, 'declined', emit);
  },
  serveOrder(d: D, a: { id: string }, emit: Emit) {
    const o = d.orders.find((x) => x.id === a.id);
    need(o && isActive(o), 'wrong_status');
    for (const i of o.items) need(available(d, i.recipeId) >= i.qty, 'not_in_display', i.recipeId);
    const who = customer(o.customer), mood = pressure(d);
    let paid = 0, fair = 0, quality = 0, pieces = 0;
    const notes: string[] = [];
    for (const item of o.items) {
      let left = item.qty;
      for (const p of d.display.filter((x) => x.recipeId === item.recipeId)) {
        const n = Math.min(left, p.qty);
        if (!n) continue;
        const v = versionOf(getRecipe(d, p.recipeId), p.v);
        // The lamps keep today's bakes warm, and the fridge keeps cakes fresh for longer.
        const cold = caseOf(v.category) === 'cakes', age = d.day - p.madeDay, stale = age * (cold ? 3 : 7) - (!cold && age === 0 ? 3 : 0);
        paid += n * p.price;
        fair += n * fairPrice(v, p.quality.overall);
        quality += n * clamp(p.quality.overall - stale, 1, 100);
        pieces += n;
        notes.push(...p.quality.notes);
        item.v = p.v;
        p.qty -= n;
        left -= n;
        if (!left) break;
      }
    }
    d.display = d.display.filter((p) => p.qty > 0);
    const liked = o.items.some((i) => who.likes.includes(versionOf(getRecipe(d, i.recipeId), i.v).category));
    const s = satisfaction({ type: who.type, liked, overall: quality / pieces, notes, priceRatio: paid / fair, waitRatio: o.waited / o.patience, picky: mood.expects });
    o.status = 'served';
    o.satisfaction = s.score;
    o.reason = s.code;
    o.paid = paid;
    o.tip = s.stars >= 4 ? Math.round(paid * TYPES[who.type].tip * (o.special ? 2 : 1) * (s.stars === 5 ? 1.3 : 1) * mood.tips) : 0;
    pay(d, { key: `sale:${o.id}`, kind: 'sale', amount: paid, note: o.id }, emit);
    if (o.tip > 0) pay(d, { key: `tip:${o.id}`, kind: 'tip', amount: o.tip, note: o.id }, emit);
    refreshOrders(d);
  },
  /** The customer has eaten and is on the way out. */
  completeOrder(d: D, a: { id: string }, emit: Emit) {
    const o = d.orders.find((x) => x.id === a.id);
    need(o?.status === 'served' && o.satisfaction !== null, 'wrong_status');
    o.status = 'completed';
    const who = customer(o.customer);
    const stars = o.satisfaction >= 85 ? 5 : o.satisfaction >= 70 ? 4 : o.satisfaction >= 52 ? 3 : o.satisfaction >= 35 ? 2 : 1;
    const rel = (d.relations[o.customer] ??= { visits: 0, love: 0 });
    rel.visits++;
    rel.love = clamp(rel.love + (stars - 3) * 4 + (o.special ? 3 : 0) + 1, 0, 100);
    d.today.rating = (d.today.rating * d.today.served + stars) / (d.today.served + 1);
    d.today.served++;
    const sig = o.items.some((i) => i.recipeId === d.signature) ? 1 : 0;
    fame(d, stars >= 5 ? TYPES[who.type].fame + 1 + sig : stars === 4 ? TYPES[who.type].fame + sig : stars === 3 ? 0 : -TYPES[who.type].fame, emit);
    const code = o.reason ?? 'nice';
    d.reviews.unshift({ day: d.day, customer: o.customer, recipeId: o.items[0]!.recipeId, v: o.items[0]!.v, stars, code });
    d.reviews.splice(40);
    emit({ type: 'review', customer: o.customer, stars, code });
  },
  closeDay(d: D, _a: Record<string, never>, emit: Emit) {
    need(d.phase === 'open' || d.phase === 'closing', 'shop_closed');
    for (const o of d.orders) if (isActive(o)) cancel(d, o, 'closed', emit);
    d.phase = 'closed';
    d.clock = Math.max(d.clock, CLOSE_AT);
    emit({ type: 'day_closed' });
  },
  nextDay(d: D, _a: Record<string, never>, emit: Emit) {
    need(d.phase === 'closed', 'still_open');
    d.days.push({ ...d.today });
    d.days.splice(0, Math.max(0, d.days.length - 30));
    d.day++;
    d.phase = 'prep';
    d.clock = 7 * 60 + 30;
    d.today = { day: d.day, revenue: 0, expenses: 0, served: 0, lost: 0, rating: 0 };
    const gone = d.inventory.filter((l) => l.expires <= d.day);
    if (gone.length) emit({ type: 'expired', ids: [...new Set(gone.map((l) => l.id))] });
    d.inventory = d.inventory.filter((l) => l.expires > d.day);
    const stale = d.display.filter((p) => d.day - p.madeDay > 2).reduce((n, p) => n + p.qty, 0);
    if (stale) emit({ type: 'stale', count: stale });
    d.display = d.display.filter((p) => d.day - p.madeDay <= 2);
    // Nobody gets stuck: a neighbour drops off basics when the till and the shelves are both nearly empty.
    if (d.coins < 60 && !d.display.length && !canMakeSomething(d)) {
      for (const [id, qty] of [['flour', 400], ['sugar', 200], ['butter', 250], ['egg', 4], ['vanilla', 10]] as const) addStock(d, id, qty);
      emit({ type: 'gift' });
    }
  },
  /** Moves time on. Ovens and machines always run; the shop clock and customers' patience only while open. */
  tick(d: D, a: { minutes: number }, emit: Emit) {
    need(a.minutes > 0 && a.minutes <= 5, 'bad_time');
    const baking = a.minutes * BAKE_PACE, burn = pressure(d).burn;
    for (const w of d.work) {
      if (isCooker(w.loc)) {
        const v = versionOf(getRecipe(d, w.recipeId), w.v);
        // The oven is set by hand. The other machines hold the heat the recipe asks for.
        const temp = w.loc.startsWith('oven') ? d.ovenTemp : v.temp;
        const target = workHeatNeed(d as GameState, w as Work);
        const before = w.heat / target;
        w.heat = addHeat(w.heat, target, v.category, temp, baking, d.equipment.oven, burn);
        w.bakeMin += baking;
        w.tempMin += baking * temp;
        const after = w.heat / target;
        if (before < 0.8 && after >= 0.8 && after < 0.98) emit({ type: 'oven_soon', workId: w.id });
        if (before < 0.98 && after >= 0.98) emit({ type: 'oven_done', workId: w.id });
        if (before < 1.22 && after >= 1.22) emit({ type: 'oven_burning', workId: w.id });
      } else if (isHelper(w.loc)) {
        const target = helperNeed(d as GameState, w as Work), before = w.runMin;
        w.runMin = Math.min(target * 4, w.runMin + baking);
        if (before < target && w.runMin >= target) emit({ type: 'machine_done', workId: w.id });
      }
    }
    if (d.phase === 'open' || d.phase === 'closing') {
      d.clock += a.minutes;
      if (d.phase === 'open' && d.clock >= CLOSE_AT) d.phase = 'closing';
      for (const o of d.orders) {
        if (!isActive(o)) continue;
        o.waited += a.minutes;
        if (o.waited >= o.patience) cancel(d, o, 'too_slow', emit);
      }
      refreshOrders(d);
    }
  },
  /** Someone looked around and found nothing to buy. */
  leftEmptyHanded(d: D, _a: { customer: string }) { d.today.lost++; },
  finishTutorial(d: D) { d.tutorialDone = true; },

  // ---- the shop itself ----
  expandShop(d: D, _a: Record<string, never>, emit: Emit) {
    const cost = EXPAND_COST[d.shop.level];
    need(cost && d.shop.level < SHOP_LEVELS, 'max_level');
    pay(d, { key: `expand:${d.shop.level + 1}`, kind: 'expand', amount: -cost, note: '' }, emit);
    const east = roomEast(d.shop.level);
    d.shop.level++;
    // Things on the old right-hand wall move along with it. Garden things in the way go into storage.
    for (const f of d.furniture) {
      if (f.boxed) continue;
      if (FURNITURE_BY_ID.get(f.kind)?.kind === 'wall') { if (Math.abs(f.x - east) < 0.02 && Math.abs(f.turn + Math.PI / 2) < 0.1) f.x = roomEast(d.shop.level); } else if (placeProblem(d as GameState, f as PlacedItem) !== null) f.boxed = true;
    }
    emit({ type: 'grown', level: d.shop.level });
  },
  renameShop(d: D, a: { name: string }) { const name = a.name.trim().replace(/\s+/g, ' ').slice(0, SHOP_NAME_MAX); need(name, 'no_name'); d.shop.name = name; },
  setTheme(d: D, a: { theme: Theme }) { d.shop.theme = a.theme; },
  setMood(d: D, a: { mood: Mood }) { d.shop.mood = a.mood; },
  buyFurniture(d: D, a: { item: Omit<PlacedItem, 'id' | 'boxed'> }, emit: Emit) {
    const f = FURNITURE_BY_ID.get(a.item.kind);
    need(f, 'unknown_furniture');
    need(d.furniture.length < 400, 'too_much_furniture');
    const item: PlacedItem = { ...a.item, id: nextId(d, 'f'), boxed: false };
    const problem = placeProblem(d as GameState, item);
    need(!problem, problem ?? '');
    pay(d, { key: `furn:${item.id}`, kind: 'furniture', amount: -f.price, note: f.id }, emit);
    d.furniture.push(item);
  },
  changeFurniture(d: D, a: { item: Omit<PlacedItem, 'boxed'> }) {
    const i = d.furniture.findIndex((x) => x.id === a.item.id);
    need(i >= 0 && d.furniture[i]!.kind === a.item.kind, 'unknown_furniture');
    const item: PlacedItem = { ...a.item, boxed: false };
    const problem = placeProblem(d as GameState, item);
    need(!problem, problem ?? '');
    d.furniture[i] = item;
  },
  boxFurniture(d: D, a: { id: string }) { const f = d.furniture.find((x) => x.id === a.id); need(f, 'unknown_furniture'); f.boxed = true; },
  sellFurniture(d: D, a: { id: string }, emit: Emit) {
    const f = d.furniture.find((x) => x.id === a.id);
    need(f, 'unknown_furniture');
    pay(d, { key: `sell:${f.id}`, kind: 'furniture', amount: Math.floor(FURNITURE_BY_ID.get(f.kind)!.price * 0.5), note: f.kind }, emit);
    d.furniture = d.furniture.filter((x) => x.id !== a.id);
  },
  setDifficulty(d: D, a: { difficulty: Difficulty }) { need(a.difficulty in DIFFICULTY, 'unknown_difficulty'); d.difficulty = a.difficulty; },
  setLook(d: D, a: { look: Look }, _emit: Emit, actor: string) { need(actor === HOST, 'host_only'); d.player.look = a.look; },
  /** Server only: how many people are here. */
  setCrew(d: D, a: { crew: number }) { d.crew = clamp(Math.round(a.crew), 1, MAX_PLAYERS); },
  /** Server only: someone left, so what they carried goes to a table, the host, or the bin. */
  dropHands(d: D, a: { actor: string }) {
    delete d.claims[a.actor];
    const w = inHands(d, a.actor);
    if (!w) return;
    const slot = freeSlot(d, 'prep', PREP_SPOTS.length);
    if (!inHands(d, HOST)) (w as Draft<Work>).loc = handsOf(HOST);
    else if (slot) (w as Draft<Work>).loc = slot;
    else d.work = d.work.filter((x) => x.id !== w.id);
  },
};

/** Commands a guest may not send. The host keeps control of the money pit, the rules and the day. */
export const HOST_ONLY: CommandName[] = ['expandShop', 'renameShop', 'setDifficulty', 'deleteRecipe', 'nextDay', 'closeDay', 'sellFurniture', 'setLook'];
/** Commands only the server itself may run. */
export const SERVER_ONLY: CommandName[] = ['tick', 'createOrder', 'completeOrder', 'leftEmptyHanded', 'setCrew', 'dropHands'];
export type CommandName = keyof typeof commands;
export type CommandArgs<N extends CommandName> = Parameters<(typeof commands)[N]>[1] extends undefined ? Record<string, never> : NonNullable<Parameters<(typeof commands)[N]>[1]>;
enablePatches();
export type { Patch };
export type Result = { ok: true; state: GameState; events: GameEvent[] } | { ok: false; code: string; detail?: string | undefined };

/** Runs one command as a whole: either everything in it happens or nothing does. */
export function execute<N extends CommandName>(state: GameState, name: N, args: CommandArgs<N>, actor: string = HOST): Result {
  const { patches: _p, ...res } = executePatched(state, name, args, actor, false) as Result & { patches?: Patch[] };
  return res;
}
/** The same, and also says exactly what changed, so a server can send only that. */
export function executePatched<N extends CommandName>(state: GameState, name: N, args: CommandArgs<N>, actor: string = HOST, track = true): (Extract<Result, { ok: true }> & { patches: Patch[] }) | Extract<Result, { ok: false }> {
  const events: GameEvent[] = [];
  const run = commands[name] as (d: D, a: unknown, emit: Emit, actor: string) => void;
  const change = (d: D) => { run(d, args, (e) => events.push(e), actor); };
  try {
    if (!track) return { ok: true, state: produce(state, change), events, patches: [] };
    const [next, patches] = produceWithPatches(state, change);
    return { ok: true, state: next, events, patches };
  } catch (e) {
    if (e instanceof RuleError) return { ok: false, code: e.code, detail: e.detail };
    throw e;
  }
}

/** What's missing from the shelves to make this recipe once. Empty list = ready to bake. */
export function missingFor(s: Pick<GameState, 'inventory'>, r: { ingredients: RecipeLine[]; toppings: RecipeLine[] }): RecipeLine[] {
  const all = new Map<string, number>();
  for (const l of [...r.ingredients, ...r.toppings]) all.set(l.id, (all.get(l.id) ?? 0) + l.qty);
  return [...all].map(([id, qty]) => ({ id, qty: qty - stockOf(s, id) })).filter((l) => l.qty > 1e-6);
}
export const canMakeSomething = (s: Pick<GameState, 'inventory' | 'recipes'>) =>
  s.recipes.some((r) => r.unlocked && !missingFor(s, latest(r)).length);

/** Reputation level: 0-9. More fame, more visitors. */
export const fameLevel = (rep: number) => Math.min(9, Math.floor(Math.sqrt(rep / 6)));
export const fameNeeded = (level: number) => level * level * 6;

export { DEFAULT_LOOK } from './data/look';

export function newGame(name: string, look: Look, seedValue: number, difficulty: Difficulty = 'normal', shopName = ''): GameState {
  const skill = Object.fromEntries(Object.keys(CATEGORIES).map((c) => [c, 0])) as Record<Category, number>;
  const base: GameState = {
    version: SAVE_VERSION, seed: hash(`bakery:${seedValue}`), seq: 0, player: { name, look },
    day: 1, phase: 'prep', clock: 7 * 60 + 30, coins: 150, reputation: 0, recipePoints: 2,
    ledger: [{ key: 'start', day: 1, amount: 150, kind: 'start', note: '' }],
    inventory: [], recipes: seedRecipes(), signature: null, work: [], display: [], orders: [], ovenTemp: 180, claims: {},
    equipment: { oven: 1, mixer: 1, fridge: 1, display: 1 }, skill, relations: {}, reviews: [], discoveries: [],
    days: [], today: { day: 1, revenue: 0, expenses: 0, served: 0, lost: 0, rating: 0 }, tutorialDone: false,
    shop: { ...defaultShop(), ...(shopName.trim() ? { name: shopName.trim().replace(/\s+/g, ' ').slice(0, SHOP_NAME_MAX) } : {}) }, furniture: starterFurniture(), difficulty, crew: 1,
  };
  return produce(base, (d) => {
    const pantry: [string, number][] = [['flour', 800], ['breadflour', 600], ['sugar', 500], ['butter', 500], ['egg', 12], ['milk', 400], ['honey', 100], ['vanilla', 30], ['yeast', 25], ['bakingpowder', 50], ['whip', 100], ['strawberry', 200], ['icing', 100], ['sprinkles', 50]];
    for (const [id, qty] of pantry) addStock(d, id, qty);
  });
}
