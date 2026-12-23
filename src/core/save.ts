import { CATEGORY_IDS, seedRecipes } from './data/recipes';
import { fullLook } from './data/look';
import { DEFAULT_MOOD } from './data/mood';
import { defaultShop, starterFurniture } from './data/shop';
import { gameSchema, recipeVersionSchema, SAVE_VERSION, type GameState, type Look, type RecipeDraft } from './schema';
import { validateRecipe } from './recipe';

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
  return { ok: true, state: resumeSafely(parsed.data) };
}

/** Customers aren't saved, so anyone mid-order is let go without a penalty when a save is loaded. */
export function resumeSafely(s: GameState): GameState {
  const known = new Set(s.recipes.map((r) => r.id));
  // Anything a guest was holding goes back to the host's kitchen; new recipes join old books.
  const work = s.work.filter((w) => !w.loc.startsWith('hands:') || w.loc === 'hands:host');
  return { ...s, crew: 1, work, recipes: [...s.recipes, ...seedRecipes().filter((r) => !known.has(r.id))], orders: s.orders.map((o) => (['completed', 'cancelled'].includes(o.status) ? o : { ...o, status: o.status === 'served' ? 'completed' as const : 'cancelled' as const, reason: o.reason ?? 'reloaded' })) };
}

const toBase64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
const fromBase64 = (code: string) => new TextDecoder().decode(Uint8Array.from(atob(code), (c) => c.charCodeAt(0)));

const RECIPE_PREFIX = 'LO1-';
export const encodeRecipe = (r: RecipeDraft) => RECIPE_PREFIX + toBase64(JSON.stringify({ ...r, v: 1 }));
export function decodeRecipe(code: string): RecipeDraft | null {
  try {
    const text = code.trim();
    if (!text.startsWith(RECIPE_PREFIX) || text.length > 6000) return null;
    const parsed = recipeVersionSchema.safeParse(JSON.parse(fromBase64(text.slice(RECIPE_PREFIX.length))));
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
