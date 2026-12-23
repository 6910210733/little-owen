import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { EQUIPMENT, LEVEL_NAMES } from '../core/data/equipment';
import { ingredient } from '../core/data/ingredients';
import { SHOP_NAME_MAX, type EquipmentId, type Quality } from '../core/schema';
import { boxOf, canFill, fillScreen, isFilled, view } from '../screen';
import { isHost } from '../store/net';
import { sfx } from '../audio/audio';
import { pickName, t, useT, type Key } from '../i18n';
import { run, useGame } from '../store/game';
import { useUi } from '../store/ui';
import { Icon, type IconId } from './icons';

/** Inside the computer, the same screens show up as apps, without their own frame. */
export const InApp = createContext(false);

export function Window({ title, children, foot, size = '', aside, onClose, onBack }: { title: string; children: ReactNode; foot?: ReactNode; /** Kept in the title bar, in sight while the rest scrolls. */ aside?: ReactNode; size?: string; onClose?: (() => void) | undefined; onBack?: (() => void) | undefined }) {
  const box = useRef<HTMLDivElement>(null);
  const app = useContext(InApp);
  useEffect(() => { if (app) return; sfx('open'); box.current?.focus({ preventScroll: true }); }, [app]);
  if (app) return <div className="flex h-full min-h-0 flex-col">{onBack && <div className="px-4 pt-2"><button className="btn btn-small" onClick={() => { sfx('tap'); onBack(); }}><Icon id="back" size={16} />{t('back')}</button></div>}<div className="window-body !pt-3">{aside && <div className="mb-2.5 flex justify-end">{aside}</div>}{children}</div>{foot && <div className="window-foot">{foot}</div>}</div>;
  const close = onClose ?? (() => { sfx('close'); useUi.getState().open(null); });
  return (
    <section ref={box} tabIndex={-1} role="dialog" aria-label={title} className={`window ${size} !outline-none`}>
      <div className="awning" />
      <header className="flex items-center gap-3 px-5 pt-1 pb-2">
        {onBack && <button className="round" aria-label={t('back')} onClick={() => { sfx('tap'); onBack(); }}><Icon id="back" /></button>}
        <h2 className="min-w-0 flex-1 text-[23px]">{title}</h2>{aside}
        <button className="round" aria-label={t('close')} onClick={close}><Icon id="close" /></button>
      </header>
      <div className="window-body">{children}</div>
      {foot && <div className="window-foot">{foot}</div>}
    </section>
  );
}

export const Money = ({ n, size = 18 }: { n: number | string; size?: number }) => <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium"><Icon id="coin" size={size} />{n}</span>;

export function Slider({ value, min, max, step, onChange, label, id }: { value: number; min: number; max: number; step: number; onChange: (n: number) => void; label: string; id?: string }) {
  // Browsers judge which way you slide by the glass, not the game, so a turned slider is moved by hand.
  const slide = (e: React.PointerEvent<HTMLInputElement>) => {
    if (!view().turned || (e.type === 'pointermove' && !e.currentTarget.hasPointerCapture(e.pointerId))) return;
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId);
    const b = boxOf(e.currentTarget), k = Math.min(1, Math.max(0, (e.clientX - b.left - 13) / (b.width - 26)));
    const v = Number((min + Math.round((k * (max - min)) / step) * step).toFixed(4));
    if (v !== value) onChange(v);
  };
  return <input onPointerDown={slide} onPointerMove={slide} id={id} type="range" aria-label={label} min={min} max={max} step={step} value={value} style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />;
}

export function Stepper({ value, min = 0, max = 999, step = 1, onChange, label, children }: { value: number; min?: number; max?: number; step?: number; onChange: (n: number) => void; label: string; children?: ReactNode }) {
  const go = (d: number) => { sfx('tap'); onChange(Math.min(max, Math.max(min, value + d * step))); };
  return (
    <span className="inline-flex items-center gap-2" role="group" aria-label={label}>
      <button className="round !size-10" aria-label={t('less')} disabled={value <= min} onClick={() => go(-1)}><Icon id="minus" size={18} /></button>
      <span className="min-w-9 text-center font-medium tabular-nums">{children ?? value}</span>
      <button className="round !size-10" aria-label={t('more')} disabled={value >= max} onClick={() => go(1)}><Icon id="plus" size={18} /></button>
    </span>
  );
}

export const Chips = <T extends string>({ items, value, onChange, wrap }: { items: { id: T; label: string; icon?: IconId }[]; value: T; onChange: (v: T) => void; wrap?: boolean }) => (
  <div className={`scroll-x sm:flex-wrap ${wrap ? '!flex-wrap' : ''}`}>{items.map((i) => <button type="button" key={i.id} className="chip" aria-pressed={value === i.id} onClick={() => { sfx('tap'); onChange(i.id); }}>{i.icon && <Icon id={i.icon} size={16} />}{i.label}</button>)}</div>
);

/** Full screen on phones and tablets, where the browser has it. */
export function FillButton({ className = '' }: { className?: string }) {
  const T = useT(), touch = useUi((u) => u.touch), [on, setOn] = useState(isFilled);
  useEffect(() => { const f = () => setOn(isFilled()); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  return touch && canFill() ? <button className={`btn ${className}`} onClick={() => { sfx('tap'); void fillScreen(); }}>{T(on ? 'fill_off' : 'fill_on')}</button> : null;
}

/** What the sign over the door says. */
export function ShopNameForm() {
  const T = useT(), saved = useGame((s) => s.game!.shop.name), [name, setName] = useState(saved), same = name.trim() === saved;
  if (!isHost()) return <p className="card text-center font-title text-[20px] font-bold">{saved}</p>;
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); if (run('renameShop', { name }).ok) { sfx('great'); useUi.getState().toast(t('shop_named', { name: name.trim() }), 'good'); (document.activeElement as HTMLElement | null)?.blur(); } }}>
      <label className="font-medium">{T('pt_name')}<span className="mt-1 flex gap-2"><input id="shop-name" className="field min-w-0 flex-1 font-normal" maxLength={SHOP_NAME_MAX} value={name} autoComplete="off" enterKeyHint="done" onChange={(e) => setName(e.target.value)} /><button className="btn btn-main" disabled={!name.trim() || same}>{T('pt_rename')}</button></span></label>
    </form>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="px-6 py-10 text-center text-soft text-balance">{children}</p>;

export const QUALITY_KEYS = ['taste', 'texture', 'moisture', 'sweetness', 'appearance', 'baking'] as const;
export function QualityBars({ q }: { q: Quality }) {
  const T = useT();
  return (
    <dl className="grid grid-cols-2 gap-x-5 gap-y-2">
      {QUALITY_KEYS.map((k) => (
        <div key={k}>
          <div className="flex justify-between text-[15px]"><dt>{T(`q_${k}` as Key)}</dt><dd className="tabular-nums">{q[k]}</dd></div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[#f5e4d0]"><div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${q[k]}%`, background: q[k] >= 75 ? '#6db892' : q[k] >= 50 ? '#f0b442' : '#e0637a' }} /></div>
        </div>
      ))}
    </dl>
  );
}
export const Notes = ({ notes }: { notes: string[] }) => {
  const T = useT();
  return notes.length ? <ul className="grid gap-1.5">{notes.slice(0, 4).map((n) => <li key={n} className="flex items-start gap-2"><Icon id={['harmony', 'wonderful'].includes(n) ? 'heart' : 'pencil'} size={20} className="mt-0.5" />{T(`note_${n}` as Key)}</li>)}</ul> : null;
};

export function Upgrade({ id, named = false }: { id: EquipmentId; named?: boolean }) {
  const T = useT();
  const level = useGame((s) => s.game!.equipment[id]), coins = useGame((s) => s.game!.coins);
  const cost = EQUIPMENT[id].cost[level];
  return (
    <div className="card mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 !bg-blush">
      <div className="min-w-40 flex-1">
        {named && <p className="font-title text-[18px] font-bold">{pickName(EQUIPMENT[id].name)}: {pickName(LEVEL_NAMES[level - 1]!)}</p>}
        <p className="font-medium">{cost ? T('up_title', { name: pickName(LEVEL_NAMES[level]!) }) : T('up_max')}</p>
        <p className="text-[15px] text-soft">{cost ? T(`up_${id}` as Key) : T('up_level', { name: pickName(LEVEL_NAMES[level - 1]!) })}</p>
      </div>
      {cost && <button className="btn btn-small" disabled={coins < cost} onClick={() => { if (run('upgrade', { id }).ok) sfx('great'); }}><Money n={cost} /></button>}
    </div>
  );
}

export const amount = (id: string, qty: number) => {
  const u = ingredient(id).unit, n = u === 'pc' ? Math.round(qty * 10) / 10 : Math.round(qty);
  const unit = t(`unit_${u}` as Key);
  return unit ? `${n} ${unit}` : `${n}`;
};

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

/** Calls `step(dt)` every frame while something is held down with a finger, the mouse, or Space/Enter. */
export function useHold(step: (dt: number) => void, onEnd?: () => void) {
  const [on, setOn] = useState(false);
  const fn = useRef(step), end = useRef(onEnd);
  fn.current = step; end.current = onEnd;
  useEffect(() => {
    if (!on) return;
    let last = performance.now(), id = 0;
    const loop = (now: number) => { fn.current(Math.min(0.05, (now - last) / 1000)); last = now; id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop);
    const stop = () => setOn(false);
    window.addEventListener('pointerup', stop); window.addEventListener('pointercancel', stop); window.addEventListener('blur', stop);
    return () => { cancelAnimationFrame(id); window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop); window.removeEventListener('blur', stop); end.current?.(); };
  }, [on]);
  return {
    on,
    props: {
      onPointerDown: (e: React.PointerEvent) => { if (e.button === 0) setOn(true); },
      onKeyDown: (e: React.KeyboardEvent) => { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); setOn(true); } },
      onKeyUp: (e: React.KeyboardEvent) => { if (e.code === 'Space' || e.code === 'Enter') setOn(false); },
      onContextMenu: (e: React.SyntheticEvent) => e.preventDefault(),
    },
  };
}
export function useFrameLoop(fn: (dt: number) => void) {
  const f = useRef(fn);
  f.current = fn;
  useEffect(() => { let last = performance.now(), id = 0; const loop = (now: number) => { f.current(Math.min(0.05, (now - last) / 1000)); last = now; id = requestAnimationFrame(loop); }; id = requestAnimationFrame(loop); return () => cancelAnimationFrame(id); }, []);
}

export const SWATCHES = ['#fffaf0', '#ffd9e2', '#ffb9c9', '#ee6f86', '#d6412f', '#ff9a4a', '#ffd97d', '#fff0b8', '#a9dcc0', '#79c29b', '#2f7359', '#9adbe8', '#8fb7dd', '#5b6fc4', '#c9b3ea', '#9a7fd1', '#d9a273', '#7a4b38', '#4b322b', '#b9b2ab'];
/** Tells you when a mouse is over something, and when it leaves. Fingers don't hover, so for them it stays quiet. */
export const hover = (on: () => void, off: () => void) => ({ onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType !== 'touch') on(); }, onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType !== 'touch') off(); } });
/** Quick colours plus any colour at all. */
export function ColourPicker({ value, onChange, onHover, label, none, only }: { value: string | null; onHover?: (c: string | null) => void; onChange: (c: string | null) => void; label: string; none?: string; /** Just the any-colour button. */ only?: boolean }) {
  const custom = value !== null && !only && !SWATCHES.includes(value);
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      {none && <button type="button" className="chip !min-h-9 !px-3" aria-pressed={value === null} onClick={() => { sfx('tap'); onChange(null); }}>{none}</button>}
      {!only && SWATCHES.map((c) => <button type="button" key={c} aria-label={`${label} ${c}`} aria-pressed={value === c} className={`size-9 rounded-full border-[3px] ${value === c ? 'border-straw' : 'border-white'}`} style={{ background: c }} {...(onHover ? hover(() => onHover(c), () => onHover(null)) : {})} onClick={() => { sfx('tap'); onChange(c); }} />)}
      <label className={`relative grid h-9 place-items-center overflow-hidden rounded-full border-[3px] px-3 text-[14px] ${custom ? 'border-straw' : 'border-white'}`} style={{ background: custom ? value! : 'conic-gradient(#ff8fa3,#ffd97d,#a9dcc0,#8fb7dd,#c9b3ea,#ff8fa3)' }}><span className="rounded-full bg-white/85 px-2 leading-tight">{t('st_any')}</span><input type="color" className="absolute inset-0 cursor-pointer opacity-0" aria-label={`${label}: ${t('st_any')}`} value={value ?? '#ffb9c9'} onChange={(e) => onChange(e.target.value)} /></label>
    </div>
  );
}
