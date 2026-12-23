import { create } from 'zustand';
import { DEFAULT_LOOK, HOST } from '../core/game';
import { lookSchema, type Look } from '../core/schema';
import { randomLook } from '../core/data/look';
import { useGame } from './game';
import { useNet } from './net';

/** The character being made on the creation screen, shown live on the 3D model. */
export const useDraftLook = create<{ look: Look; /** What the pointer is over, tried on for a moment. */ peek: Look | null; name: string; shop: string }>(() => ({ look: DEFAULT_LOOK, peek: null, name: '', shop: '' }));


const KEY = 'little-oven:look';
/** What you wore last time you visited someone, or a new look by chance. */
export function visitingLook(): Look {
  try { const r = lookSchema.safeParse(JSON.parse(localStorage.getItem(KEY) ?? 'null')); if (r.success) return r.data; } catch { /* Storage is off: a new look it is. */ }
  return randomLook();
}
export const keepLook = (l: Look) => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* It just won't be remembered. */ } };

/** Your own look. The bakery's save holds the host's, so a visiting friend keeps the one they came in with. */
export function useMyLook(): Look {
  const saved = useGame((s) => s.game?.player.look), draft = useDraftLook((s) => s.look), guest = useNet((n) => n.me !== HOST);
  return guest ? draft : saved ?? DEFAULT_LOOK;
}
