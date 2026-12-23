import { useEffect, useRef, useState } from 'react';
import { fameLevel, fameNeeded, inHands, stageOf, isActive } from '../core/game';
import { versionOf } from '../core/recipe';
import { sfx } from '../audio/audio';
import { actionFor, nextHint } from '../game/actions';
import { input, onPress, press } from '../game/input';
import { pickName, stageKey, useT, type Key } from '../i18n';
import { useGame } from '../store/game';
import { isOnline, useNet } from '../store/net';
import { timerLabel } from './Bubbles';
import { timers, type Timer } from '../game/timers';
import { Chat } from './windows/Online';
import { useSettings, type CameraMode } from '../store/settings';
import { useUi, type WindowId } from '../store/ui';
import { boxOf } from '../screen';
import { EMOTES } from '../game/emotes';
import { pickEmote } from './Emotes';
import { FoodIcon, Icon, type IconId } from './icons';

const clockText = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor((m % 60) / 10) * 10).padStart(2, '0')}`;

/** Everything in the ovens and machines, wherever you are in the shop. */
function Timers({ list, touch, small }: { list: Timer[]; touch: boolean; small: boolean }) {
  const s = useGame((x) => x.game)!;
  if (!list.length) return null;
  // Only the ones that need you soonest; the rest are a number.
  const most = touch ? 3 : small ? 5 : 6;
  return (
    <ul className={`timer absolute flex gap-1.5 ${small ? 'bottom-3 left-[max(12px,var(--in-l))] flex-col portrait:hidden' : touch ? 'top-[176px] left-[max(12px,var(--in-l))] flex-col short:top-auto short:bottom-3 short:left-[calc(max(18px,var(--in-l))+158px)] short:max-w-[calc(100%-430px)] short:flex-row short:flex-wrap-reverse' : 'top-[122px] left-3 flex-col'}`}>
      {list.slice(0, most).map((t) => {
        const v = versionOf(s.recipes.find((r) => r.id === t.work.recipeId)!, t.work.v), cook = t.kind === 'cook', { ready, hot } = t;
        const color = hot ? '#cf4562' : ready ? '#4f9f7c' : cook ? '#f0a23c' : '#8fb7dd', R = 19, len = 2 * Math.PI * R;
        return (
          <li key={t.id} className={`flex w-fit items-center gap-2 rounded-[20px] py-1.5 pr-4 pl-2 leading-tight ${hot ? 'note-bad' : ready ? 'note-good' : 'bg-vanilla/70'} ${ready ? 'wiggle-soft' : ''}`}>
            <span className="relative grid size-11 place-items-center [&>:last-child]:relative"><svg className="absolute inset-0 -rotate-90" viewBox="0 0 44 44"><circle cx="22" cy="22" r={R} fill="#fff" stroke="#f0e2d0" strokeWidth="4" /><circle cx="22" cy="22" r={R} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${Math.min(1, t.ratio) * len} ${len}`} /></svg><FoodIcon recipe={v} size={26} state={cook ? (t.ratio < 0.35 ? 'dough' : (t.state as 'perfect')) : 'perfect'} /></span>
            <span><b className="block text-[20px] font-medium tabular-nums">{timerLabel(t)}</b><span className={`block max-w-40 truncate text-[15px] ${hot ? '' : 'text-ink'}`}>{pickName(v.name)}</span></span>
          </li>
        );
      })}
      {list.length > most && <li className="w-fit rounded-full bg-vanilla/70 px-3 py-0.5 text-[15px]">+{list.length - most}</li>}
    </ul>
  );
}

export function Hud() {
  const T = useT();
  const s = useGame((x) => x.game)!;
  const { win, focus, touch, locked } = useUi(), toasts = useUi((u) => u.toasts.length);
  const { status, me, friends, code } = useNet(), { camera, mouseLook } = useSettings();
  const [chatting, setChatting] = useState(false);
  const held = inHands(s, me);
  const hint = nextHint(s, me);
  const action = focus && !win ? actionFor(focus, s) : null;
  const waiting = s.orders.filter(isActive).length;
  const level = fameLevel(s.reputation), from = fameNeeded(level), to = fameNeeded(level + 1);

  useEffect(() => onPress((p) => {
    const ui = useUi.getState(), g = useGame.getState().game;
    if (ui.screen !== 'play' || !g) return;
    const toggle = (id: WindowId) => { if (ui.win?.id === id) { sfx('close'); ui.open(null); } else if (!ui.win) ui.open({ id }); };
    if (p === 'menu') { if (ui.win) { sfx('close'); ui.open(null); } else ui.open({ id: 'pause' }); }
    if (p === 'inventory') toggle('inventory');
    if (p === 'book') toggle('book');
    if (p === 'emote') toggle('emote');
    if (p === 'orders') toggle('orders');
    if ((p === 'camera' || p === 'first') && !ui.win) { const c = useSettings.getState(), order: CameraMode[] = ['follow', 'first', 'cosy']; const next = p === 'first' ? (c.camera === 'first' ? 'follow' : 'first') : order[(order.indexOf(c.camera) + 1) % 3]!; c.set({ camera: next }); sfx('tap'); }
    if (p === 'chat' && !ui.win && isOnline()) setChatting(true);
    if (p === 'interact' && !ui.win && ui.focus) actionFor(ui.focus, g).run();
  }), []);

  useEffect(() => { const go = (e: Event) => pickEmote(EMOTES[(e as CustomEvent<number>).detail]!); window.addEventListener('lo:emote', go); return () => window.removeEventListener('lo:emote', go); }, []);

  const quick: { id: WindowId; icon: IconId; label: Key; badge?: number }[] = [{ id: 'orders', icon: 'bell', label: 'orders', badge: waiting }, { id: 'book', icon: 'book', label: 'book' }, { id: 'inventory', icon: 'bag', label: 'bag' }, { id: 'emote', icon: 'smile', label: 'emote' }];
  if (win?.id === 'computer' || win?.id === 'build') return null;
  const first = camera === 'first' && !win, busy = win?.id === 'furnish' || win?.id === 'paint' || win?.id === 'prep' || win?.id === 'decorate';
  return (
    <div className="pointer-events-none fixed inset-0 z-20" style={{ padding: 'max(12px, var(--in-t)) max(12px, var(--in-r)) max(12px, var(--in-b)) max(12px, var(--in-l))' }}>
      <div className="flex items-start justify-between gap-2">
        <div className={`flex items-center gap-2 rounded-2xl bg-vanilla py-1.5 pr-4 pl-2 leading-tight ${busy ? 'portrait:hidden' : ''}`}>
          <Icon id="clock" size={34} />
          <div><p className="font-title text-[17px] font-bold whitespace-nowrap">{T('day', { n: s.day })}{(s.phase === 'open' || s.phase === 'closing') && <span className="ml-2 tabular-nums">{clockText(s.clock)}</span>}</p><p className={`text-[14px] whitespace-nowrap ${s.phase === 'open' ? 'text-mintdeep' : 'text-soft'}`}>{T(`phase_${s.phase}`)}</p></div>
          {/* Your money stays in sight whatever you're looking at. */}
          {win && <span className={`ml-1 flex items-center gap-1 border-l-2 border-[#f0dfc9] pl-3 text-[18px] font-medium tabular-nums ${busy ? '' : 'portrait:hidden'}`} title={T('coins')} id="hud-coins"><Icon id="coin" size={24} />{s.coins}</span>}
        </div>
        <div className={`flex items-center gap-2 ${busy ? 'hidden' : win ? 'landscape:hidden' : ''}`}>
          <div className="flex items-center gap-3 rounded-2xl bg-vanilla px-3.5 py-2 text-[17px] font-medium tabular-nums portrait:gap-2.5 portrait:px-2.5">
            <span className="flex items-center gap-1" title={T('coins')}><Icon id="coin" size={24} />{s.coins}</span>
            <span className="flex items-center gap-1" title={T('reputation')}><Icon id="heart" size={22} />{level + 1}<span className="ml-0.5 h-2 w-9 overflow-hidden rounded-full bg-[#f5e0d3] portrait:hidden"><span className="block h-full bg-strawlight" style={{ width: `${((s.reputation - from) / (to - from)) * 100}%` }} /></span></span>
            <span className="flex items-center gap-1 portrait:hidden" title={T('points')}><Icon id="spark" size={22} />{s.recipePoints}</span>
          </div>
          <button className="round pointer-events-auto" aria-label={T('menu')} onClick={() => useUi.getState().open({ id: 'pause' })}><Icon id="menu" /></button>
        </div>
      </div>

      <Timers list={timers(s)} touch={touch} small={!!win} />
      {status !== 'solo' && !win && <button className="pointer-events-auto absolute left-3 flex items-center gap-2 rounded-2xl bg-vanilla px-3 py-1.5" style={{ top: touch ? 128 : 76 }} onClick={() => useUi.getState().open({ id: 'computer', app: 'online' })}><span className={`size-2.5 rounded-full ${status === 'online' ? 'bg-[#4f9f7c]' : 'bg-straw'}`} /><b className="font-medium tabular-nums">{code}</b><span className="text-soft">{friends.filter((f) => f.here).length}/3</span></button>}
      {status === 'lost' && <p className="note note-bad mx-auto mt-3 w-fit">{T('net_lost')}</p>}
      {first && <span className="absolute top-1/2 left-1/2 size-2 -translate-1/2 rounded-full bg-white shadow-[0_0_0_2px_rgb(87_54_40/.5)]" aria-hidden="true" />}
      {!win && !touch && mouseLook && !locked && <p className="pop absolute bottom-24 left-1/2 w-max max-w-[calc(var(--vw)*86)] -translate-x-1/2 note note-soft !text-[19px]">{T('look_hint')}<span className="block opacity-80">{T('look_keys')}</span></p>}
      {status !== 'solo' && <Chat open={chatting} setOpen={setChatting} />}

      {!win && hint && !toasts && <p key={hint.key} className="pop note note-hint mx-auto mt-3 w-fit max-w-[min(720px,calc(var(--vw)*86))] short:-mt-0 short:max-w-[calc(var(--vw)*42)]">{T(hint.key)}</p>}

      {!win && <div className={`absolute flex gap-2.5 ${touch ? 'top-[72px] right-3 landscape:flex-row portrait:top-[136px] portrait:flex-col' : 'bottom-3 left-3'}`} style={touch ? { right: 'max(12px, var(--in-r))' } : { left: 'max(12px, var(--in-l))' }}>
        {quick.map((q) => <button key={q.id} className="round pointer-events-auto relative !size-[52px]" aria-label={T(q.label)} title={T(q.label)} onClick={() => useUi.getState().open({ id: q.id })}><Icon id={q.icon} size={28} />{!!q.badge && <b className="absolute -top-1 -right-1 grid size-6 place-items-center rounded-full bg-straw text-[14px] font-medium text-white">{q.badge}</b>}</button>)}
      </div>}

      {!win && held && <div className={`absolute flex items-center gap-2 rounded-2xl bg-vanilla py-1 pr-4 pl-1.5 leading-tight ${touch ? 'left-3 top-[72px]' : 'right-3 bottom-3'}`}>
        <FoodIcon recipe={versionOf(s.recipes.find((r) => r.id === held.recipeId)!, held.v)} size={46} state={held.result?.doneness ?? 'dough'} />
        <div><p className="font-medium">{pickName(versionOf(s.recipes.find((r) => r.id === held.recipeId)!, held.v).name)}</p><p className="text-[14px] text-soft">{stageOf(s, held) === 'done' ? T('result_made', { n: held.qty }) : T(stageKey(stageOf(s, held) as 'bake', versionOf(s.recipes.find((r) => r.id === held.recipeId)!, held.v).category))}</p></div>
      </div>}

      {action && !touch && <button key={focus} className="pop pointer-events-auto absolute bottom-6 left-1/2 flex min-h-12 -translate-x-1/2 items-center gap-3 rounded-2xl bg-vanilla py-2 pr-5 pl-2.5 text-[17px] font-medium" onClick={action.run}><kbd className="grid size-9 place-items-center rounded-xl bg-straw font-body text-white">E</kbd>{T(action.key, action.vars)}</button>}
      {touch && !win && <TouchControls label={action ? T(action.key, action.vars) : null} />}
    </div>
  );
}

function TouchControls({ label }: { label: string | null }) {
  const T = useT();
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const id = useRef<number | null>(null);
  const R = 52;
  const move = (e: React.PointerEvent) => {
    if (id.current !== e.pointerId) return;
    const b = boxOf(base.current!);
    let x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2;
    const d = Math.hypot(x, y);
    if (d > R) { x *= R / d; y *= R / d; }
    setKnob({ x, y });
    const dead = d < 8 ? 0 : 1;
    input.stick.x = (x / R) * dead; input.stick.y = (-y / R) * dead;
  };
  const end = () => { id.current = null; setKnob({ x: 0, y: 0 }); input.stick.x = input.stick.y = 0; };
  useEffect(() => end, []);
  return (
    <>
      <div ref={base} className="pointer-events-auto absolute grid size-36 place-items-center rounded-full bg-white/45" style={{ left: 'max(18px, var(--in-l))', bottom: 'max(22px, var(--in-b))', touchAction: 'none' }}
        onPointerDown={(e) => { id.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); move(e); }} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        <div className="size-16 rounded-full bg-vanilla shadow-[0_3px_0_#e6cbae]" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
      </div>
      <div className="absolute flex flex-col items-end gap-3" style={{ right: 'max(18px, var(--in-r))', bottom: 'max(22px, var(--in-b))' }}>
        {label && <p className="pop max-w-44 rounded-2xl bg-vanilla px-3.5 py-1.5 text-right leading-tight font-medium text-balance">{label}</p>}
        <div className="flex items-end gap-3">
          <button className="round pointer-events-auto !size-12" aria-label={T('key_camera')} onClick={() => press('camera')}><Icon id="camera" size={24} /></button>
          <button className="round pointer-events-auto !size-14" aria-label={T('jump')} style={{ touchAction: 'none' }} onPointerDown={() => press('jump')}><Icon id="jump" size={26} /></button>
          <button className="btn-main pointer-events-auto grid size-[84px] place-items-center rounded-full disabled:opacity-40" aria-label={label ?? T('key_use')} disabled={!label} style={{ touchAction: 'none' }} onClick={() => press('interact')}><Icon id="hand" size={40} /></button>
        </div>
      </div>
    </>
  );
}

export function Toasts() {
  const toasts = useUi((s) => s.toasts), win = useUi((s) => s.win);
  return (
    <div className={`pointer-events-none fixed z-40 grid gap-2.5 ${win ? 'top-[76px] left-[max(12px,var(--in-l))] max-w-[calc(var(--vw)*36)] justify-items-start portrait:right-3 portrait:max-w-none portrait:justify-items-center short:top-[64px] short:max-w-[calc(var(--vw)*32)]' : 'top-[76px] left-1/2 w-[min(720px,calc(var(--vw)*88))] -translate-x-1/2 justify-items-center portrait:top-[84px] short:top-[62px] short:w-[min(480px,calc(var(--vw)*56))]'}`} role="status" aria-live="polite">
      {toasts.map((x) => <p key={x.id} className={`toast note flex items-center gap-2.5 ${x.tone === 'bad' ? 'note-bad' : x.tone === 'good' ? 'note-good' : ''}`}>{x.tone === 'coin' && <Icon id="coin" size={30} />}{x.text}</p>)}
    </div>
  );
}
