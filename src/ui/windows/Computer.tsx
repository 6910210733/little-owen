import { useEffect, useRef, useState, type ReactNode } from 'react';
import { EXPAND_COST, charmOf, pressure } from '../../core/data/difficulty';
import { latest } from '../../core/recipe';
import { roomOf, seatsOf } from '../../core/layout';
import { sfx } from '../../audio/audio';
import { customer } from '../../core/data/customers';
import { station } from '../../game/layout';
import { rt } from '../../game/runtime';
import { pickName, useT, type Key } from '../../i18n';
import { nameOf, run, useGame } from '../../store/game';
import { isHost } from '../../store/net';
import { useSettings } from '../../store/settings';
import { useUi, type Win } from '../../store/ui';
import { useView } from '../../screen';
import { Icon, Portrait, Stars } from '../icons';
import { Empty, InApp, Money, Upgrade } from '../kit';
import { DifficultyApp, OnlinePanel } from './Online';
import { MarketWindow } from './Shop';

type AppId = 'market' | 'furnish' | 'paint' | 'grow' | 'gear' | 'stats' | 'reviews' | 'online' | 'mode' | 'wall' | 'mood' | 'dress';
const APPS: { id: AppId; bg: string; art: ReactNode; w: number }[] = [
  { id: 'market', bg: '#79c29b', w: 700, art: <><path d="M9 14h30l-4 16H14z" fill="#fff" /><path d="M9 14 7 8H3" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" /><circle cx="17" cy="37" r="3.5" fill="#fff" /><circle cx="32" cy="37" r="3.5" fill="#fff" /></> },
  { id: 'furnish', bg: '#ee6f86', w: 720, art: <><rect x="8" y="17" width="32" height="13" rx="6" fill="#fff" /><rect x="5" y="22" width="8" height="13" rx="4" fill="#fff" /><rect x="35" y="22" width="8" height="13" rx="4" fill="#fff" /><rect x="11" y="10" width="26" height="12" rx="6" fill="#ffd3dc" /></> },
  { id: 'paint', bg: '#8fb7dd', w: 660, art: <><rect x="8" y="9" width="28" height="11" rx="4" fill="#fff" /><path d="M36 14h5v11H24v5" stroke="#fff" strokeWidth="3" fill="none" strokeLinejoin="round" /><rect x="20" y="29" width="8" height="12" rx="3" fill="#ffd97d" /></> },
  { id: 'mood', bg: '#7a6bc0', w: 0, art: <><path d="M24 6a13 13 0 0 1 7 24v4H17v-4a13 13 0 0 1 7-24z" fill="#ffd97d" /><rect x="17" y="36" width="14" height="3.5" rx="1.7" fill="#fff" /><rect x="19.5" y="41" width="9" height="3" rx="1.5" fill="#fff" /></> },
  { id: 'dress', bg: '#e5829b', w: 0, art: <><path d="M24 14v-2a4 4 0 1 0-4-4" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M24 14 6 27h36z" stroke="#fff" strokeWidth="3" fill="none" strokeLinejoin="round" /><path d="M15 24h18l4 17H11z" fill="#fff" /><path d="m24 38-4.5-4.6a2.8 2.8 0 0 1 4.5-3.2 2.8 2.8 0 0 1 4.5 3.2z" fill="#e5829b" /></> },
  { id: 'grow', bg: '#f0a23c', w: 520, art: <><path d="M8 40V20l16-11 16 11v20z" fill="#fff" /><path d="M24 35V22m0 0-6 6m6-6 6 6" stroke="#f0a23c" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></> },
  { id: 'gear', bg: '#a08cd6', w: 520, art: <><rect x="10" y="9" width="28" height="31" rx="5" fill="#fff" /><rect x="15" y="21" width="18" height="13" rx="3" fill="#a08cd6" /><circle cx="17" cy="15" r="2.3" fill="#ffd97d" /><circle cx="24" cy="15" r="2.3" fill="#ffd97d" /><circle cx="31" cy="15" r="2.3" fill="#ffd97d" /></> },
  { id: 'stats', bg: '#5b9fc4', w: 600, art: <><rect x="9" y="26" width="7" height="13" rx="2" fill="#fff" /><rect x="20.5" y="18" width="7" height="21" rx="2" fill="#fff" /><rect x="32" y="10" width="7" height="29" rx="2" fill="#ffd97d" /></> },
  { id: 'reviews', bg: '#e58aa8', w: 560, art: <><path d="M8 10h32v22H22l-8 8v-8H8z" fill="#fff" /><path d="m24 13.5 2.3 4.9 5.4.6-4 3.6 1.1 5.3-4.8-2.7-4.8 2.7 1.1-5.3-4-3.6 5.4-.6z" fill="#f5b83d" /></> },
  { id: 'online', bg: '#4f9f7c', w: 520, art: <><circle cx="17" cy="17" r="6.5" fill="#fff" /><circle cx="32" cy="19" r="5.5" fill="#ffd97d" /><path d="M5 39c0-9 5-13 12-13s12 4 12 13z" fill="#fff" /><path d="M31 39c0-5-1-8-3-10 8-3 15 1 15 10z" fill="#ffd97d" /></> },
  { id: 'mode', bg: '#d6603f', w: 520, art: <path d="M25 6c1 7 11 11 11 21a12 12 0 0 1-24 0c0-5 3-8 5-11 1 3 2 5 4 5-1-6 1-11 4-15z" fill="#fff" /> },
  { id: 'wall', bg: '#c9a06a', w: 460, art: <><rect x="7" y="10" width="34" height="28" rx="4" fill="#fff" /><circle cx="17" cy="19" r="3.5" fill="#ffd97d" /><path d="m10 34 9-9 6 6 6-8 7 11z" fill="#79c29b" /></> },
];
const WALLPAPERS: Record<string, string> = {
  berry: 'radial-gradient(circle at 20% 30%, #ffe9ee 0 9%, transparent 9.5%) 0 0/120px 120px, radial-gradient(circle at 70% 75%, #ffb9c9 0 6%, transparent 6.5%) 0 0/120px 120px, linear-gradient(160deg, #ffd3dc, #ffc0ce)',
  mint: 'linear-gradient(160deg, #d9f2e5, #9fd8bd)', dusk: 'linear-gradient(170deg, #ffd9b8, #f4a6b7 60%, #a08cd6)', sky: 'radial-gradient(circle at 80% 18%, #fff6cf 0 7%, transparent 7.5%), linear-gradient(180deg, #a9d7f0, #e6f5fb 70%, #c9e7b2 70%)', cocoa: 'repeating-linear-gradient(45deg, #c99a72 0 22px, #c08f66 22px 44px)', night: 'radial-gradient(circle at 22% 25%, #fff 0 1.5px, transparent 2px) 0 0/90px 90px, radial-gradient(circle at 70% 65%, #ffe9a0 0 1.5px, transparent 2px) 0 0/130px 130px, linear-gradient(180deg, #38406e, #6d5a93)',
};
const WALL_KEY = 'little-oven:wallpaper';
const readWall = () => { try { const w = localStorage.getItem(WALL_KEY); return w && w in WALLPAPERS ? w : 'berry'; } catch { return 'berry'; } };

interface OpenApp { id: AppId; x: number; y: number; z: number; min: boolean }

/** The shop computer: a little desktop with icons, windows you can drag, and a taskbar. */
export function ComputerWindow({ win }: { win: Win }) {
  const T = useT();
  const s = useGame((x) => x.game)!, lang = useSettings((x) => x.lang);
  void lang;
  const [on, setOn] = useState(false), [apps, setApps] = useState<OpenApp[]>([]), [menu, setMenu] = useState(false), [wall, setWall] = useState(readWall);
  const top = useRef(1), desk = useRef<HTMLDivElement>(null);
  const small = useView((v) => v.w < 760 || v.h < 480);
  useEffect(() => {
    const d = station('computer');
    rt.activity = 'type'; rt.workAt = { x: d.x + 0.74, z: d.z - 0.12, face: -Math.PI / 2, y: 0.1 };
    // The camera leans in to the screen first, then the screen fills the view.
    const t = setTimeout(() => { setOn(true); sfx('good'); if (win.app) launch(win.app as AppId); }, win.app ? 250 : 720);
    return () => { clearTimeout(t); rt.activity = null; rt.workAt = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const launch = (id: AppId) => {
    // These are about how things look, so they step out of the screen and show you.
    const out = { mood: 'mood', dress: 'wardrobe', paint: 'paint', furnish: 'furnish' } as const;
    if (id in out) { sfx('open'); useUi.getState().open({ id: out[id as keyof typeof out] }); return; }
    setMenu(false); sfx('open'); const z = ++top.current; setApps((a) => (a.some((x) => x.id === id) ? a.map((x) => (x.id === id ? { ...x, z, min: false } : x)) : [...a, { id, z, min: false, x: 130 + (a.length % 4) * 38, y: 26 + (a.length % 4) * 26 }])); };
  const front = (id: AppId) => setApps((a) => a.map((x) => (x.id === id ? { ...x, z: ++top.current } : x)));
  const off = () => { sfx('close'); setOn(false); setTimeout(() => useUi.getState().open(null), 160); };
  const name = (id: AppId) => T(`app_${id}` as Key);
  const active = [...apps].filter((a) => !a.min).sort((a, b) => b.z - a.z)[0]?.id;
  const minutes = s.clock, clock = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(Math.floor((minutes % 60) / 10) * 10).padStart(2, '0')}`;
  return (
    <section role="dialog" aria-label={T('os_name')} className={`fixed inset-0 z-30 flex flex-col bg-[#f4e9dc] p-[clamp(0px,calc(var(--vw)*1.6),20px)] transition-opacity duration-200 ${on ? '' : 'pointer-events-none opacity-0'}`}>
      <div ref={desk} className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[clamp(0px,calc(var(--vw)*1.2),16px)] shadow-[inset_0_0_0_3px_#4b322b]" style={{ background: WALLPAPERS[wall] }}>
        <ul className="grid w-fit auto-cols-[92px] grid-flow-col grid-rows-[repeat(auto-fill,96px)] gap-1 p-3" style={{ height: 'calc(100% - 56px)' }}>
          {APPS.map((a) => <li key={a.id}><button className="grid w-[92px] justify-items-center gap-1 rounded-2xl p-1.5 text-center text-[14px] leading-tight hover:bg-white/40" onClick={() => launch(a.id)}><AppIcon a={a} size={54} /><span className={`rounded-lg px-1.5 ${wall === 'night' ? 'text-white' : 'bg-white/60'}`}>{name(a.id)}</span></button></li>)}
        </ul>
        {apps.filter((a) => !a.min).map((a) => { const app = APPS.find((x) => x.id === a.id)!; return (
          <AppFrame key={a.id} a={a} app={app} small={small} title={name(a.id)} active={active === a.id} desk={desk} onFront={() => front(a.id)} onMove={(x, y) => setApps((l) => l.map((o) => (o.id === a.id ? { ...o, x, y } : o)))} onMin={() => { sfx('tap'); setApps((l) => l.map((o) => (o.id === a.id ? { ...o, min: true } : o))); }} onClose={() => { sfx('close'); setApps((l) => l.filter((o) => o.id !== a.id)); }}>
            {a.id === 'market' && <MarketWindow />}{a.id === 'grow' && <GrowApp />}{a.id === 'gear' && <GearApp />}{a.id === 'stats' && <StatsApp />}{a.id === 'reviews' && <ReviewsApp />}{a.id === 'online' && <OnlinePanel />}{a.id === 'mode' && <DifficultyApp />}
            {a.id === 'wall' && <div className="window-body grid grid-cols-3 gap-3 !pt-4">{Object.entries(WALLPAPERS).map(([k, bg]) => <button key={k} aria-label={`${name('wall')} ${k}`} aria-pressed={wall === k} className={`h-20 rounded-2xl border-4 ${wall === k ? 'border-straw' : 'border-white'}`} style={{ background: bg }} onClick={() => { sfx('tap'); setWall(k); try { localStorage.setItem(WALL_KEY, k); } catch { /* Only a preference; it lasts for this visit. */ } }} />)}</div>}
          </AppFrame>); })}
        {menu && <div className="pop absolute bottom-[62px] left-2 z-[999] w-64 rounded-3xl bg-cream p-3 shadow-[0_12px_30px_rgb(80_40_30/.3)]"><p className="px-2 pb-2 font-title text-[19px] font-bold">{s.shop.name}</p><ul className="grid max-h-[calc(var(--vh)*50)] gap-0.5 overflow-y-auto">{APPS.map((a) => <li key={a.id}><button className="flex w-full items-center gap-3 rounded-2xl px-2 py-1.5 text-left hover:bg-white" onClick={() => launch(a.id)}><AppIcon a={a} size={32} />{name(a.id)}</button></li>)}</ul><button className="btn btn-small mt-2 w-full" onClick={off}>{T('os_off')}</button></div>}
        <footer className="absolute inset-x-0 bottom-0 z-[998] flex h-14 items-center gap-2 bg-cream/90 px-2">
          <button className="flex h-11 items-center gap-2 rounded-2xl bg-straw px-3.5 font-title text-[17px] font-bold text-white" aria-expanded={menu} onClick={() => { sfx('tap'); setMenu(!menu); }}><Icon id="heart" size={20} className="brightness-[3]" />Little</button>
          <div className="scroll-x min-w-0 flex-1 !py-0">{apps.map((a) => { const app = APPS.find((x) => x.id === a.id)!; return <button key={a.id} className={`flex h-11 flex-none items-center gap-2 rounded-2xl px-2.5 ${active === a.id ? 'bg-butter' : 'bg-white/80'}`} title={name(a.id)} onClick={() => { if (active === a.id) setApps((l) => l.map((o) => (o.id === a.id ? { ...o, min: true } : o))); else launch(a.id); }}><AppIcon a={app} size={28} /><span className="max-w-28 truncate thin:hidden">{name(a.id)}</span></button>; })}</div>
          <Money n={s.coins} /><span className="text-right text-[14px] leading-tight narrow:hidden"><b className="block font-medium tabular-nums">{clock}</b>{T('day', { n: s.day })}</span>
          <button className="round !size-11" aria-label={T('os_off')} title={T('os_off')} onClick={off}><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 6.5a8 8 0 1 0 10 0M12 3v9" stroke="#cf4562" strokeWidth="2.8" fill="none" strokeLinecap="round" /></svg></button>
        </footer>
      </div>
    </section>
  );
}
const AppIcon = ({ a, size }: { a: (typeof APPS)[number]; size: number }) => <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="flex-none rounded-[27%]" style={{ background: a.bg }}>{a.art}</svg>;

function AppFrame({ a, app, small, title, active, desk, onFront, onMove, onMin, onClose, children }: { a: OpenApp; app: (typeof APPS)[number]; small: boolean; title: string; active: boolean; desk: React.RefObject<HTMLDivElement | null>; onFront: () => void; onMove: (x: number, y: number) => void; onMin: () => void; onClose: () => void; children: ReactNode }) {
  const T = useT();
  const drag = useRef<{ x: number; y: number } | null>(null);
  const d = desk.current, w = Math.min(app.w, (d?.clientWidth ?? 1200) - 16);
  const place = small ? { inset: '6px 6px 62px 6px' } : { left: Math.min(a.x, (d?.clientWidth ?? 1200) - 80), top: a.y, width: w, height: `min(640px, calc(100% - ${a.y + 66}px))` };
  return (
    <InApp.Provider value={true}>
      <section aria-label={title} className={`pop absolute flex flex-col overflow-hidden rounded-[20px] bg-cream shadow-[0_14px_36px_rgb(80_40_30/.32)] ${active ? '' : 'brightness-[.97]'}`} style={{ ...place, zIndex: a.z, minHeight: small ? 0 : 300 }} onPointerDownCapture={onFront}>
        <header className="hold flex h-11 flex-none cursor-grab items-center gap-2.5 px-3 text-white" style={{ background: app.bg }}
          onPointerDown={(e) => { if (small || (e.target as HTMLElement).closest('button')) return; drag.current = { x: e.clientX - a.x, y: e.clientY - a.y }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (drag.current && d) onMove(Math.max(-w + 120, Math.min(d.clientWidth - 120, e.clientX - drag.current.x)), Math.max(0, Math.min(d.clientHeight - 130, e.clientY - drag.current.y))); }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
          <AppIcon a={app} size={26} /><h2 className="flex-1 text-[18px] drop-shadow-[0_1px_1px_rgb(60_30_20/.5)]">{title}</h2>
          <button className="grid size-8 place-items-center rounded-full bg-white/90 text-ink" aria-label={T('os_min')} onClick={onMin}><Icon id="minus" size={16} /></button><button className="grid size-8 place-items-center rounded-full bg-white/90" aria-label={T('close')} onClick={onClose}><Icon id="close" size={16} /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      </section>
    </InApp.Provider>
  );
}

function GrowApp() {
  const T = useT();
  const s = useGame((x) => x.game)!, level = s.shop.level, cost = EXPAND_COST[level];
  const now = pressure(s), next = pressure({ ...s, shop: { ...s.shop, level: level + 1 } }), area = (l: number) => { const r = roomOf(l); return Math.round((r.maxX - r.minX) * (r.maxZ - r.minZ)); };
  const rows: [Key, string, string][] = [['gr_area', T('gr_m2', { n: area(level) }), T('gr_m2', { n: area(Math.min(4, level + 1)) })], ['gr_guests', String(now.guests), String(next.guests)], ['gr_rate', T('gr_times', { n: now.rate.toFixed(1) }), T('gr_times', { n: next.rate.toFixed(1) })]];
  return (
    <div className="flex h-full flex-col"><div className="window-body !pt-4">
      <h3 className="text-[21px]">{T('gr_title', { n: level })}</h3>
      <svg viewBox="0 0 260 96" className="mt-3 w-full rounded-2xl bg-[#d3ecbd]" role="img" aria-label={T('gr_title', { n: level })}>{[1, 2, 3, 4].map((l) => { const r = roomOf(l), k = 8.6, x0 = 22; return <rect key={l} x={l === 1 ? x0 : x0 + (roomOf(l - 1).maxX + 7) * k} y="10" width={(l === 1 ? 14 : r.maxX - roomOf(l - 1).maxX) * k} height="76" rx="4" fill={l <= level ? s.shop.theme.floor.a : l === level + 1 ? '#fff6dc' : '#e2f2d2'} stroke={l <= level ? '#a8714b' : '#a8c98c'} strokeWidth="2.5" strokeDasharray={l <= level ? '' : '6 5'} />; })}<rect x="26" y="14" width="112" height="32" rx="3" fill={s.shop.theme.kitchen.b} /></svg>
      {cost ? <><table className="mt-4 w-full text-left"><thead className="text-[15px] text-soft"><tr><th className="font-normal" /><th className="py-1 font-normal">{T('gr_now')}</th><th className="font-normal">{T('gr_next')}</th></tr></thead><tbody>{rows.map(([k, a, b]) => <tr key={k} className="border-t border-line"><td className="py-1.5">{T(k)}</td><td className="tabular-nums">{a}</td><td className="font-medium text-mintdeep tabular-nums">{b}</td></tr>)}</tbody></table><p className="mt-3 text-soft">{T('gr_tip')}</p></> : <p className="mt-4 text-[18px]">{T('gr_max')}</p>}
    </div>
      {cost && <div className="window-foot">{isHost() ? <button className="btn btn-main w-full" disabled={s.coins < cost} onClick={() => run('expandShop', {})}>{T('gr_buy', { n: '' })}<Money n={cost} /></button> : <p className="text-center text-soft">{T('gr_host')}</p>}</div>}
    </div>
  );
}
const GearApp = () => <div className="window-body h-full !pt-1">{(['oven', 'mixer', 'fridge', 'display'] as const).map((id) => <Upgrade key={id} id={id} named />)}</div>;

function StatsApp() {
  const T = useT();
  const s = useGame((x) => x.game)!, days = [...s.days, s.today].slice(-10), top = Math.max(50, ...days.map((d) => Math.max(d.revenue, d.expenses)));
  const best = [...s.recipes].filter((r) => r.history.length).sort((a, b) => b.history.length - a.history.length || b.best - a.best).slice(0, 4);
  const seats = seatsOf(s).length;
  return (
    <div className="window-body h-full !pt-4">
      <dl className="grid grid-cols-3 gap-2.5 text-center">{([['sx_charm', charmOf(s)], ['sx_seats', seats], ['reputation', s.reputation]] as [Key, number][]).map(([k, n]) => <div key={k} className="card !p-2.5"><dt className="text-[15px] text-soft">{T(k)}</dt><dd className="font-title text-[28px] leading-tight font-bold tabular-nums">{n}</dd></div>)}</dl>
      <h3 className="mt-5 text-[18px]">{T('sx_money')}</h3>
      <p className="flex gap-4 text-[15px]"><span className="flex items-center gap-1.5"><i className="size-3 rounded-full bg-[#4f9f7c]" />{T('rp_revenue')}</span><span className="flex items-center gap-1.5"><i className="size-3 rounded-full bg-[#e0637a]" />{T('rp_expenses')}</span></p>
      <div className="mt-2 flex h-36 items-end gap-2">{days.map((d) => <div key={d.day} className="flex h-full flex-1 flex-col justify-end text-center text-[14px]"><div className="flex min-h-0 flex-1 items-end justify-center gap-1"><span className="w-1/2 max-w-5 rounded-t-md bg-[#4f9f7c]" title={String(d.revenue)} style={{ height: `${(d.revenue / top) * 100}%` }} /><span className="w-1/2 max-w-5 rounded-t-md bg-[#e0637a]" title={String(d.expenses)} style={{ height: `${(d.expenses / top) * 100}%` }} /></div><span className="text-soft tabular-nums">{d.day}</span></div>)}</div>
      {best.length > 0 && <><h3 className="mt-5 text-[18px]">{T('sx_best')}</h3><ol className="mt-1 grid gap-1.5">{best.map((r) => <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-2"><span>{pickName(latest(r).name)}</span><span className="text-soft">{T('bk_best', { n: r.best })}</span></li>)}</ol></>}
    </div>
  );
}
function ReviewsApp() {
  const T = useT();
  const s = useGame((x) => x.game)!;
  return <div className="window-body h-full !pt-4">{!s.reviews.length && <Empty>{T('rp_noreviews')}</Empty>}<ul className="grid gap-3">{s.reviews.map((r, i) => { const who = customer(r.customer); return <li key={i} className="flex items-center gap-3"><Portrait look={who.look} size={46} mood={r.stars >= 4 ? 'happy' : r.stars <= 2 ? 'sad' : 'ok'} /><div className="min-w-0 flex-1 leading-tight"><p>{T(`review_${r.code}` as Key)}</p><p className="text-[14px] text-soft">{pickName(who.name)}, {nameOf(s, r.recipeId, r.v)}, {T('day', { n: r.day })}</p></div><Stars n={r.stars} size={15} /></li>; })}</ul></div>;
}
