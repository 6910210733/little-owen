import { useSettings } from '../store/settings';
import { useUi } from '../store/ui';

/**
 * One set of player intentions, whatever the device. Keyboard, mouse, touch and the on-screen
 * joystick only write here; the player, camera and menus only read here.
 */
export type Press = 'interact' | 'jump' | 'inventory' | 'menu' | 'book' | 'orders' | 'camera' | 'first' | 'chat' | 'emote';
export const input = {
  keys: { x: 0, y: 0, run: false },
  stick: { x: 0, y: 0 },
  look: { x: 0, y: 0 },
  zoom: 0,
  jump: false,
};
type Handler = (p: Press) => void;
const handlers = new Set<Handler>();
export const onPress = (h: Handler) => { handlers.add(h); return () => { handlers.delete(h); }; };
export const press = (p: Press) => { if (p === 'jump') input.jump = true; handlers.forEach((h) => h(p)); };

export function moveIntent() {
  const s = input.stick, k = input.keys;
  const x = s.x || k.x, y = s.y || k.y;
  const len = Math.hypot(x, y);
  return { x: len > 1 ? x / len : x, y: len > 1 ? y / len : y, run: k.run || Math.hypot(s.x, s.y) > 0.92 };
}

// Physical keys, so WASD works the same on a Thai layout.
const down = new Set<string>();
const DIRS: Record<string, [number, number]> = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const PRESSES: Record<string, Press> = { KeyE: 'interact', KeyI: 'inventory', Escape: 'menu', KeyB: 'book', KeyO: 'orders', KeyC: 'camera', KeyV: 'first', KeyT: 'chat', KeyG: 'emote', Space: 'jump' };
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

function sync() {
  let x = 0, y = 0;
  for (const [k, d] of Object.entries(DIRS)) if (down.has(k)) { x += d[0]; y += d[1]; }
  input.keys.x = Math.sign(x); input.keys.y = Math.sign(y);
  input.keys.run = down.has('ShiftLeft') || down.has('ShiftRight');
}

export function attachKeyboard() {
  const onDown = (e: KeyboardEvent) => {
    if (typing(e.target) && e.code !== 'Escape') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const playing = useUi.getState().screen === 'play' && !useUi.getState().win;
    if (playing && (e.code in DIRS || e.code === 'Space')) e.preventDefault();
    down.add(e.code);
    sync();
    const p = PRESSES[e.code];
    if (p && !e.repeat) press(p);
    // 1 to 0: the first ten gestures, without opening the list.
    const digit = /^Digit(\d)$/.exec(e.code), win = useUi.getState().win?.id;
    if (digit && !e.repeat && useUi.getState().screen === 'play' && (!win || win === 'emote')) window.dispatchEvent(new CustomEvent('lo:emote', { detail: (Number(digit[1]) + 9) % 10 }));
  };
  const onUp = (e: KeyboardEvent) => { down.delete(e.code); sync(); };
  const clear = () => { down.clear(); sync(); };
  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);
  window.addEventListener('blur', clear);
  // Changing between mouse and touch moves a few buttons, so it waits until the press is over.
  const onPointer = (e: PointerEvent) => { const touch = e.pointerType === 'touch'; if (touch !== useUi.getState().touch) setTimeout(() => useUi.getState().set({ touch }), 60); };
  window.addEventListener('pointerup', onPointer, true); window.addEventListener('pointercancel', onPointer, true);
  return () => { window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); window.removeEventListener('blur', clear); window.removeEventListener('pointerup', onPointer, true); window.removeEventListener('pointercancel', onPointer, true); };
}

/** Drag to look, wheel or pinch to zoom, on the 3D view only. */
export function attachLook(el: HTMLElement) {
  const pts = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  const dist = () => { const [a, b] = [...pts.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  const pd = (e: PointerEvent) => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { el.setPointerCapture(e.pointerId); } catch { /* Pointer already gone. */ } pinch = dist(); };
  const pm = (e: PointerEvent) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    if (pts.size === 1) { input.look.x += e.clientX - p.x; input.look.y += e.clientY - p.y; }
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2) { const d = dist(); input.zoom += (pinch - d) * 0.02; pinch = d; }
  };
  const pu = (e: PointerEvent) => { pts.delete(e.pointerId); pinch = dist(); };
  const wheel = (e: WheelEvent) => { e.preventDefault(); input.zoom += Math.sign(e.deltaY) * Math.min(1.4, Math.abs(e.deltaY) * 0.012); };
  const menu = (e: Event) => e.preventDefault();
  el.addEventListener('pointerdown', pd); el.addEventListener('pointermove', pm); el.addEventListener('pointerup', pu); el.addEventListener('pointercancel', pu);
  el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('contextmenu', menu);
  return () => { el.removeEventListener('pointerdown', pd); el.removeEventListener('pointermove', pm); el.removeEventListener('pointerup', pu); el.removeEventListener('pointercancel', pu); el.removeEventListener('wheel', wheel); el.removeEventListener('contextmenu', menu); };
}

/**
 * Mouse look. Clicking the game hides the pointer and the mouse then turns the camera, like most
 * 3D games. Opening any window gives the pointer back; closing it hides it again.
 */
export function attachMouseLook(el: HTMLElement) {
  let wanted = false;
  const can = () => { const u = useUi.getState(); return u.screen === 'play' && !u.win && !u.touch && useSettings.getState().mouseLook; };
  const lock = () => { if (document.pointerLockElement === el || !can()) return; try { const p = el.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch(() => { /* Too soon after Esc, or not allowed here: the on-screen hint asks for a click. */ }); } catch { /* Not supported: dragging still works. */ } };
  const free = () => { wanted = true; if (document.pointerLockElement === el) document.exitPointerLock(); else wanted = false; };
  const change = () => {
    const locked = document.pointerLockElement === el;
    // The browser takes a moment to hide the pointer. If a window opened meanwhile, give it straight back.
    if (locked && !can()) { wanted = true; document.exitPointerLock(); return; }
    useUi.getState().set({ locked });
    // Esc lets go of the mouse before the page hears about it, so letting go unasked means "menu".
    const chatting = document.activeElement?.id === 'chat-box';
    if (!locked && !wanted && !chatting && useUi.getState().screen === 'play' && !useUi.getState().win) useUi.getState().open({ id: 'pause' });
    if (!locked) wanted = false;
  };
  const move = (e: MouseEvent) => { if (document.pointerLockElement === el) { input.look.x += Math.max(-160, Math.min(160, e.movementX)); input.look.y += Math.max(-160, Math.min(160, e.movementY)); } };
  const down = (e: MouseEvent) => { if (e.button !== 0) return; if (document.pointerLockElement === el) press('interact'); else if (e.target === el) lock(); };
  document.addEventListener('pointerlockchange', change); document.addEventListener('mousemove', move); document.addEventListener('mousedown', down); window.addEventListener('lo:look', lock);
  const stop = useUi.subscribe((s, was) => {
    if (s.win && !was.win) free();
    if (!s.win && was.win && s.screen === 'play') setTimeout(lock, 0);
    if (s.screen !== was.screen && s.screen !== 'play') free();
  });
  return () => { stop(); document.removeEventListener('pointerlockchange', change); document.removeEventListener('mousemove', move); document.removeEventListener('mousedown', down); window.removeEventListener('lo:look', lock); };
}
