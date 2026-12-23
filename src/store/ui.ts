import { create } from 'zustand';
import { isOnline } from './net';
import type { StationId } from '../game/layout';

export type Screen = 'menu' | 'create' | 'play';
export type WindowId = 'prep' | 'oven' | 'machine' | 'decorate' | 'result' | 'stock' | 'display' | 'orders' | 'inventory' | 'market' | 'book' | 'creator' | 'report' | 'pause' | 'settings' | 'saves' | 'bin' | 'close' | 'help' | 'computer' | 'build' | 'wardrobe' | 'mood' | 'emote' | 'paint' | 'furnish';
export interface Win { id: WindowId; workId?: string; recipeId?: string | null; back?: WindowId; app?: string }
export type ToastTone = 'info' | 'good' | 'bad' | 'coin';
export interface Toast { id: number; text: string; tone: ToastTone }

/** Time keeps moving while you bake. Everything else gives you time to think. */
const LIVE: WindowId[] = ['prep', 'oven', 'machine', 'decorate', 'result', 'emote'];

interface Ui {
  screen: Screen;
  win: Win | null;
  focus: StationId | null;
  toasts: Toast[];
  touch: boolean;
  /** The mouse is steering the camera and its pointer is hidden. */
  locked: boolean;
  open: (win: Win | null) => void;
  toast: (text: string, tone?: ToastTone) => void;
  set: (p: Partial<Pick<Ui, 'screen' | 'focus' | 'touch' | 'locked'>>) => void;
}
let n = 0;
export const useUi = create<Ui>((set) => ({
  screen: 'menu', win: null, focus: null, toasts: [], locked: false,
  touch: typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches,
  open: (win) => set({ win }),
  toast: (text, tone = 'info') => {
    const id = ++n;
    set((s) => ({ toasts: [...s.toasts.filter((t) => t.text !== text).slice(-2), { id, text, tone }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3800);
  },
  set: (p) => set(p),
}));
/** Only the menu stops the world. In every other window people carry on, even when the clock waits for you. */
const STILL: WindowId[] = ['pause', 'settings', 'saves', 'help'];
export const isFrozen = () => { const { screen, win } = useUi.getState(); return screen === 'play' && !!win && STILL.includes(win.id) && !isOnline(); };
/** Whether the shop clock is waiting. Nothing pauses while friends are here. */
export const isPaused = () => {
  if (isOnline()) return false;
  const { screen, win } = useUi.getState(); return screen !== 'play' || (!!win && !LIVE.includes(win.id)); };
