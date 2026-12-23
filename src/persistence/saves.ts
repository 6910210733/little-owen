import { parseSave } from '../core/save';
import type { GameState } from '../core/schema';

/**
 * Local saves in IndexedDB: three slots, each with the previous copy kept as a backup.
 * `SaveDriver` is the seam for cloud saves: a Supabase driver only has to implement these calls.
 */
export interface SaveRecord { slot: number; savedAt: number; day: number; coins: number; name: string; data: unknown; backup: unknown }
export interface SaveInfo { slot: number; savedAt: number; day: number; coins: number; name: string }
export interface SaveDriver {
  list(): Promise<SaveInfo[]>;
  write(slot: number, state: GameState): Promise<void>;
  read(slot: number): Promise<{ state: GameState; recovered: boolean } | { error: string }>;
  remove(slot: number): Promise<void>;
}
export const SLOTS = [1, 2, 3];

const DB = 'little-oven', STORE = 'saves';
let opening: Promise<IDBDatabase> | null = null;
const open = () => (opening ??= new Promise<IDBDatabase>((resolve, reject) => {
  const req = indexedDB.open(DB, 1);
  req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'slot' });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error ?? new Error('IndexedDB unavailable'));
}).catch((e: unknown) => { opening = null; throw e; }));

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = run(t.objectStore(STORE));
    t.oncomplete = () => resolve(req.result);
    t.onerror = t.onabort = () => reject(t.error ?? new Error('save failed'));
  });
}

export const localSaves: SaveDriver = {
  async list() {
    const all = (await tx('readonly', (s) => s.getAll())) as SaveRecord[];
    return all.map(({ slot, savedAt, day, coins, name }) => ({ slot, savedAt, day, coins, name }));
  },
  async write(slot, state) {
    const old = (await tx('readonly', (s) => s.get(slot))) as SaveRecord | undefined;
    // The backup is the last copy from an earlier day, or the last one at all, so one bad save never costs both.
    const backup = old && (old.day !== state.day || !old.backup) ? old.data : old?.backup ?? null;
    await tx('readwrite', (s) => s.put({ slot, savedAt: Date.now(), day: state.day, coins: state.coins, name: state.player.name, data: state, backup } satisfies SaveRecord));
  },
  async read(slot) {
    const rec = (await tx('readonly', (s) => s.get(slot))) as SaveRecord | undefined;
    if (!rec) return { error: 'save_missing' };
    const main = parseSave(rec.data);
    if (main.ok) return { state: main.state, recovered: false };
    const old = parseSave(rec.backup);
    return old.ok ? { state: old.state, recovered: true } : { error: main.error };
  },
  async remove(slot) { await tx('readwrite', (s) => s.delete(slot)); },
};
