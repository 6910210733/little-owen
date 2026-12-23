import { create } from 'zustand';

/**
 * The game is always played sideways on phones and tablets. A browser can't be made to turn (iPhones
 * and iPads don't allow it, and many people keep rotation locked), so when a touch screen is upright
 * the whole game is drawn turned a quarter instead. Everything else asks here for the size of the
 * screen, never the window, and fingers are translated before anything hears about them.
 */
interface View { w: number; h: number; turned: boolean }
export const useView = create<View>(() => ({ w: 1280, h: 720, turned: false }));
export const view = () => useView.getState();

const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '') && (document.activeElement as HTMLInputElement).type !== 'range';

function measure() {
  const W = window.innerWidth, H = window.innerHeight, upright = H > W, touch = matchMedia('(pointer: coarse)').matches;
  // A keyboard sliding up changes the size on some phones. That's no reason to turn the game round.
  if (touch && typing() && view().turned !== (touch && upright)) return;
  const turned = touch && upright, w = turned ? H : W, h = turned ? W : H;
  const root = document.documentElement, set = (name: string, on: boolean) => root.classList.toggle(name, on);
  set('turned', turned); set('portrait', h > w); set('landscape', h <= w); set('short', h <= 520 && h <= w); set('w-sm', w >= 640); set('w-md', w >= 768);
  root.style.setProperty('--vw', `${w / 100}px`); root.style.setProperty('--vh', `${h / 100}px`);
  const v = view();
  if (v.w !== w || v.h !== h || v.turned !== turned) useView.setState({ w, h, turned });
}

/** From where a finger is on the glass to where that is in the turned game. */
const toGame = (x: number, y: number) => ({ x: view().w - y, y: x });
function translate(e: Event) {
  if (!view().turned || !(e instanceof MouseEvent)) return;
  const { x, y } = toGame(e.clientX, e.clientY), put = (k: string, v: number) => Object.defineProperty(e, k, { value: v, configurable: true });
  const mx = -e.movementY, my = e.movementX;
  put('clientX', x); put('clientY', y); put('x', x); put('y', y); put('pageX', x); put('pageY', y); put('movementX', mx); put('movementY', my);
  // The 3D view fills the screen, so a place on it is a place on the screen.
  if (e.target instanceof HTMLCanvasElement) { put('offsetX', x); put('offsetY', y); }
}
/** Where something is, in the same terms as the pointer. */
export function boxOf(el: Element): { left: number; top: number; width: number; height: number } {
  const r = el.getBoundingClientRect();
  return view().turned ? { left: view().w - r.bottom, top: r.left, width: r.height, height: r.width } : r;
}

export function watchScreen() {
  measure();
  window.addEventListener('resize', measure);
  window.addEventListener('orientationchange', () => setTimeout(measure, 120));
  document.addEventListener('focusout', () => setTimeout(() => { measure(); if (view().turned) window.scrollTo(0, 0); }, 60));
  matchMedia('(pointer: coarse)').addEventListener('change', measure);
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerover', 'pointerout', 'mousedown', 'mousemove', 'mouseup', 'click', 'dblclick', 'contextmenu', 'wheel']) window.addEventListener(t, translate, { capture: true, passive: true });
}

/** Full screen, for browsers that have it. Android can hold the screen sideways too. */
export const canFill = () => typeof document !== 'undefined' && !!document.fullscreenEnabled;
export const isFilled = () => !!document.fullscreenElement;
export async function fillScreen() {
  try {
    if (document.fullscreenElement) { await document.exitFullscreen(); return; }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch { /* Not every browser can hold the screen; the game turns itself instead. */ }
}
