import { create } from 'zustand';

export type Lang = 'en' | 'th';
export type Graphics = 'auto' | 'low' | 'medium' | 'high';
/** follow: behind you, turns with the mouse. first: through your own eyes. cosy: from above. */
export type CameraMode = 'follow' | 'first' | 'cosy';
export interface Settings { lang: Lang; graphics: Graphics; master: number; music: number; sfx: number; muted: boolean; sensitivity: number; camera: CameraMode; mouseLook: boolean; invertY: boolean; doorBell: boolean }

const KEY = 'little-oven:settings';
const defaults: Settings = {
  lang: typeof navigator !== 'undefined' && navigator.language?.startsWith('th') ? 'th' : 'en',
  graphics: 'auto', master: 0.8, music: 0.5, sfx: 0.8, muted: false, sensitivity: 1, camera: 'follow', mouseLook: true, invertY: false, doorBell: true,
};
function read(): Settings {
  try { return { ...defaults, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) }; } catch { return defaults; }
}
export const useSettings = create<Settings & { set: (p: Partial<Settings>) => void }>((set, get) => ({
  ...read(),
  set: (p) => {
    set(p);
    const { set: _s, ...rest } = get();
    try { localStorage.setItem(KEY, JSON.stringify(rest)); } catch { /* Private windows can refuse storage; settings then last for this visit. */ }
  },
}));
