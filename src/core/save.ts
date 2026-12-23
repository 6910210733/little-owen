import { CATEGORY_IDS, seedRecipes } from './data/recipes';
import { fullLook } from './data/look';
import { DEFAULT_MOOD } from './data/mood';
import { defaultShop, starterFurniture } from './data/shop';
import { finishLoaded } from './game';
import { fixedBoxes, footprint } from './layout';
import { FURNITURE_BY_ID } from './data/furniture';
import { gameSchema, recipeVersionSchema, SAVE_VERSION, type GameState, type Look, type RecipeDraft } from './schema';
import { validateRecipe } from './recipe';

/** Recipes from before 0.6 had a cooling step. */
const noCooling = (stages: string[]) => stages.filter((s) => s !== 'cool');
export type Migration = (old: Record<string, unknown>) => Record<string, unknown>;
/** migrations[n] turns a version-n save into version n+1. */
export const migrations: Record<number, Migration> = {
  // 1 → 2: shops that grow, movable furniture, 3D decorating, several players, difficulty, more treats.
  1: (o) => {
    type Any = Record<string, unknown>;
    const turnDeco = (list: unknown) => ((list as { id: string; x: number; y: number }[]) ?? []).map((d) => ({ id: d.id, p: [d.x * 0.18, 0.228, d.y * 0.18], n: [0, 1, 0], r: 0, s: 1 }));
    const plain = { base: null, drip: null };
    return {
      ...o, version: 2,
      skill: { ...Object.fromEntries(CATEGORY_IDS.map((c) => [c, 0])), ...(o.skill as Any) },
      work: (o.work as Any[]).map((w) => ({ ...w, deco: turnDeco(w.deco), frost: plain, by: 'host', loc: w.loc === 'hands' ? 'hands:host' : w.loc === 'prep' ? 'prep:0' : w.loc })),
      display: (o.display as Any[]).map((p) => ({ ...p, deco: turnDeco(p.deco), frost: plain })),
      shop: defaultShop(), furniture: starterFurniture(), difficulty: 'normal', crew: 1,
    };
  },
  // 2 → 3: many more clothes and accessories, and the shop's mood.
  2: (o) => {
    const player = o.player as { look: Partial<Look> }, shop = o.shop as GameState['shop'];
    return { ...o, version: 3, player: { ...player, look: fullLook(player.look) }, shop: { ...shop, mood: shop.mood ?? DEFAULT_MOOD } };
  },
  // 3 → 4: boys as well as girls, and trousers and shorts.
  3: (o) => { const player = o.player as { look: Partial<Look> }; return { ...o, version: 4, player: { ...player, look: fullLook(player.look) } }; },
  // 4 → 5: no more cooling, more places to work, new machines and a fridge for cakes.
  4: (o) => {
    type Any = Record<string, unknown>;
    const old = o.recipes as { id: string; versions: { v: number; stages: string[] }[] }[];
    const stagesOf = (w: Any) => old.find((r) => r.id === w.recipeId)?.versions.find((v) => v.v === w.v)?.stages ?? [];
    const boxes = fixedBoxes((o.shop as GameState['shop']).level);
    const used = new Set((o.work as Any[]).map((w) => w.loc));
    const free = () => { const i = [0, 1, 2, 3].find((k) => !used.has(`prep:${k}`)); if (i === undefined) return null; used.add(`prep:${i}`); return `prep:${i}`; };
    return {
      ...o, version: 5, claims: {},
      skill: { ...Object.fromEntries(CATEGORY_IDS.map((c) => [c, 0])), ...(o.skill as Any) },
      recipes: old.map((r) => ({ ...r, versions: r.versions.map((v) => ({ ...v, stages: noCooling(v.stages) })) })),
      work: (o.work as Any[]).flatMap(({ coolMin: _c, ...w }) => {
        const cool = stagesOf(w).indexOf('cool'), at = w.stageIdx as number;
        const loc = w.loc === 'decor' ? 'decor:0' : String(w.loc).startsWith('rack') ? free() : w.loc;
        return loc ? [{ ...w, loc, runMin: 0, stageIdx: cool >= 0 && at > cool ? at - 1 : at }] : [];
      }),
      // Anything standing where a new machine or the cake fridge goes is put into storage.
      furniture: (o.furniture as GameState['furniture']).map((f) => {
        if (f.boxed || FURNITURE_BY_ID.get(f.kind)?.kind !== 'solid') return f;
        const b = footprint(f);
        return boxes.some((x) => Math.abs(b.x - x.x) < (b.w + x.w) / 2 && Math.abs(b.z - x.z) < (b.d + x.d) / 2) ? { ...f, boxed: true } : f;
      }),
    };
  },
};

/** Reads any save this game has ever written, or says why it can't. */
export function parseSave(raw: unknown): { ok: true; state: GameState } | { ok: false; error: string } {
  if (typeof raw !== 'object' || raw === null) return { ok: false, error: 'save_unreadable' };
  let data = raw as Record<string, unknown>;
  let version = Number(data.version);
  if (!Number.isInteger(version) || version < 1) return { ok: false, error: 'save_unreadable' };
  if (version > SAVE_VERSION) return { ok: false, error: 'save_too_new' };
  while (version < SAVE_VERSION) {
    const m = migrations[version];
    if (!m) return { ok: false, error: 'save_unreadable' };
    data = m(data);
    version = Number(data.version);
  }
  const parsed = gameSchema.safeParse(data);
  if (!parsed.success) return { ok: false, error: 'save_unreadable' };
  return { ok: true, state: finishLoaded(resumeSafely(parsed.data)) };
}

/** Customers aren't saved, so anyone mid-order is let go without a penalty when a save is loaded. */
export function resumeSafely(s: GameState): GameState {
  const known = new Set(s.recipes.map((r) => r.id));
  // Anything a guest was holding goes back to the host's kitchen; new recipes join old books.
  const work = s.work.filter((w) => !w.loc.startsWith('hands:') || w.loc === 'hands:host');
  return { ...s, crew: 1, claims: {}, work, recipes: [...s.recipes, ...seedRecipes().filter((r) => !known.has(r.id))], orders: s.orders.map((o) => (['completed', 'cancelled'].includes(o.status) ? o : { ...o, status: o.status === 'served' ? 'completed' as const : 'cancelled' as const, reason: o.reason ?? 'reloaded' })) };
}

const toBase64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
const fromBase64 = (code: string) => new TextDecoder().decode(Uint8Array.from(atob(code), (c) => c.charCodeAt(0)));

const RECIPE_PREFIX = 'LO1-';
export const encodeRecipe = (r: RecipeDraft) => RECIPE_PREFIX + toBase64(JSON.stringify({ ...r, v: 1 }));
export function decodeRecipe(code: string): RecipeDraft | null {
  try {
    const text = code.trim();
    if (!text.startsWith(RECIPE_PREFIX) || text.length > 6000) return null;
    const raw = JSON.parse(fromBase64(text.slice(RECIPE_PREFIX.length))) as { stages?: unknown };
    const parsed = recipeVersionSchema.safeParse({ ...raw, stages: Array.isArray(raw.stages) ? noCooling(raw.stages as string[]) : raw.stages });
    if (!parsed.success) return null;
    const { v: _v, ...draft } = parsed.data;
    return validateRecipe(draft).some((i) => i.level === 'error') ? null : draft;
  } catch { return null; }
}

const SAVE_PREFIX = 'LOSAVE1-';
export function encodeSave(s: GameState): string {
  const bytes = new TextEncoder().encode(JSON.stringify(s));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return SAVE_PREFIX + btoa(bin);
}
export function decodeSave(code: string) {
  try {
    const text = code.trim();
    if (!text.startsWith(SAVE_PREFIX)) return { ok: false as const, error: 'save_unreadable' };
    return parseSave(JSON.parse(fromBase64(text.slice(SAVE_PREFIX.length))));
  } catch { return { ok: false as const, error: 'save_unreadable' }; }
}
