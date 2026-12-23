import { useEffect, useRef, useState } from 'react';
import { FLOOR_STYLES, FURNITURE, FURNITURE_BY_ID, WALL_STYLES, type FurnitureGroup } from '../../core/data/furniture';
import { THEMES } from '../../core/data/shop';
import { roomOf } from '../../core/layout';
import type { PlacedItem, Theme } from '../../core/schema';
import { sfx } from '../../audio/audio';
import { swatch } from '../../game/assets/textures';
import { buildCam, noPreview, preview } from '../../game/build';
import { rt } from '../../game/runtime';
import { pickName, useT, type Key } from '../../i18n';
import { run, useGame } from '../../store/game';
import { useUi } from '../../store/ui';
import { useView } from '../../screen';
import { Icon } from '../icons';
import { Chips, ColourPicker, Empty, hover, Money, ShopNameForm, Window } from '../kit';
import { useThumb } from '../thumbs';
import { carry, spotForNew } from './BuildBar';

/** Stand back and look at the whole room while you decorate. */
function useWholeRoom() {
  useEffect(() => {
    const r = roomOf(useGame.getState().game!.shop.level);
    rt.spin = 0; buildCam.dist = 11.5 + (r.maxX - r.minX) * 0.3; buildCam.z = 1.2;
    return () => { rt.spin = 0; noPreview(); };
  }, []);
}
const toComputer = () => { useUi.getState().open({ id: 'computer' }); };
const Tip = () => { const T = useT(), touch = useUi((u) => u.touch); return <p className="mb-2 flex items-center gap-2 rounded-2xl bg-butter/60 short:hidden px-3.5 py-2 text-[15px] leading-snug"><Icon id="spark" size={20} />{T(touch ? 'pt_tip_touch' : 'pt_tip')}</p>; };

type Tab = 'themes' | 'wall' | 'floor' | 'kitchen' | 'paint' | 'name';
/** Paint the shop from inside it. Pointing at something tries it on; clicking keeps it. */
export function PaintWindow() {
  const T = useT();
  useWholeRoom();
  const small = useView((v) => v.h < 480);
  const [t, setT] = useState<Theme>(() => useGame.getState().game!.shop.theme), [tab, setTab] = useState<Tab>('themes');
  const before = useRef(t), wait = useRef<ReturnType<typeof setTimeout> | null>(null), next = useRef(t);
  const keep = () => { if (wait.current) { clearTimeout(wait.current); wait.current = null; run('setTheme', { theme: next.current }); } };
  useEffect(() => keep, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Shown at once. The any-colour box fires on every twitch, so it's saved once you pause.
  const apply = (n: Theme) => { next.current = n; setT(n); preview({ theme: n }, 0); if (wait.current) clearTimeout(wait.current); wait.current = setTimeout(() => { keep(); preview({ theme: null }, 0); }, 160); };
  const peek = (n: Theme | null) => { if (!wait.current) preview({ theme: n }, n ? 45 : 90); };
  const surface = (k: 'wall' | 'floor' | 'kitchen') => {
    const styles: readonly string[] = k === 'wall' ? WALL_STYLES : FLOOR_STYLES;
    const colour = (key: 'a' | 'b') => <ColourPicker label={T(`fu_${key}`)} value={t[k][key]} onHover={(c) => peek(c ? { ...t, [k]: { ...t[k], [key]: c } } : null)} onChange={(c) => c && apply({ ...t, [k]: { ...t[k], [key]: c } })} />;
    return (
      <div className="mt-2 grid gap-3">
        <ul className="grid grid-cols-3 gap-2.5">{styles.map((st) => { const n = { ...t, [k]: { ...t[k], style: st } } as Theme; return <li key={st}><button className={`w-full overflow-hidden rounded-2xl border-4 bg-white text-[15px] hover:border-butter ${t[k].style === st ? '!border-straw' : 'border-white'}`} aria-pressed={t[k].style === st} {...hover(() => peek(n), () => peek(null))} onClick={() => { sfx('tap'); apply(n); }}><Swatch kind={k === 'wall' ? 'wall' : 'floor'} s={n[k]} /><span className="block py-1">{T(`${k === 'wall' ? 'ws' : 'fs'}_${st}` as Key)}</span></button></li>; })}</ul>
        <div className="card"><p className="mb-1 font-medium">{T('fu_a')}</p>{colour('a')}<p className="mt-3 mb-1 font-medium">{T('fu_b')}</p>{colour('b')}</div>
      </div>
    );
  };
  return (
    <Window size="tall create" title={T('app_paint')} onBack={toComputer} foot={<div className="flex gap-3"><button className="btn flex-1" disabled={JSON.stringify(t) === JSON.stringify(before.current)} onClick={() => { sfx('tap'); apply(before.current); }}>{T('pt_undo')}</button><button className="btn btn-main flex-1" onClick={() => { sfx('good'); useUi.getState().open(null); }}>{T('lk_done')}</button></div>}>
      <Tip />
      <Chips wrap={!small} value={tab} onChange={(id) => { setTab(id); buildCam.z = id === 'kitchen' ? -1.8 : 1.2; }} items={[{ id: 'themes', label: T('pt_themes') }, { id: 'wall', label: T('pt_wall') }, { id: 'floor', label: T('pt_floor') }, { id: 'kitchen', label: T('pt_kitchen') }, { id: 'paint', label: T('pt_paint') }, { id: 'name', label: T('pt_name') }]} />
      {tab === 'themes' && <ul className="mt-2 grid grid-cols-2 gap-3">{THEMES.map((x) => <li key={x.id}><button className={`w-full rounded-[20px] border-4 bg-white p-2 hover:border-butter ${JSON.stringify(t) === JSON.stringify(x.theme) ? '!border-straw' : 'border-white'}`} {...hover(() => peek(x.theme), () => peek(null))} onClick={() => { sfx('sparkle'); apply(x.theme); }}><span className="grid grid-cols-2 overflow-hidden rounded-xl"><Swatch kind="wall" s={x.theme.wall} /><Swatch kind="floor" s={x.theme.floor} /></span><span className="mt-2 flex justify-center gap-1.5">{[x.theme.main, x.theme.second, x.theme.accent, x.theme.wood].map((c, i) => <span key={i} className="size-6 rounded-full" style={{ background: c }} />)}</span><span className="mt-1 block font-medium">{pickName(x)}</span></button></li>)}</ul>}
      {(tab === 'wall' || tab === 'floor' || tab === 'kitchen') && surface(tab)}
      {tab === 'paint' && <div className="mt-2 grid gap-3">{(['main', 'second', 'accent', 'wood'] as const).map((k) => <div key={k} className="card"><p className="mb-1 font-medium">{T(`pt_${k}`)}</p><ColourPicker label={T(`pt_${k}`)} value={t[k]} onHover={(c) => peek(c ? { ...t, [k]: c } : null)} onChange={(c) => c && apply({ ...t, [k]: c })} /></div>)}</div>}
      {tab === 'name' && <div className="mt-3"><ShopNameForm /></div>}
    </Window>
  );
}
function Swatch({ kind, s }: { kind: 'wall' | 'floor'; s: Theme['wall'] }) { const [url, setUrl] = useState(''); useEffect(() => { setUrl(swatch(kind, s)); }, [kind, s.style, s.a, s.b]); return <span className="block h-20 w-full" style={{ background: `url(${url}) center / 110px`, backgroundColor: s.a }} />; }

const GROUPS: FurnitureGroup[] = ['table', 'seat', 'plant', 'light', 'shelf', 'rug', 'wall', 'fun', 'outdoor'];
function FurnitureThumb({ id, a, b, size = 84 }: { id: string; a: string; b: string; size?: number }) { const url = useThumb('furniture', id, a, b); return url ? <img src={url} alt="" width={size} height={size} draggable={false} /> : <span style={{ width: size, height: size }} />; }

/** The furniture shop. Point at a piece to see it standing in your room, click to pick it up. */
export function FurnishWindow() {
  const T = useT();
  useWholeRoom();
  const small = useView((v) => v.h < 480);
  const s = useGame((x) => x.game)!;
  const [group, setGroup] = useState<FurnitureGroup | 'box'>('table');
  const boxed = s.furniture.filter((f) => f.boxed);
  const arrange = () => { const r = roomOf(s.shop.level); noPreview(); buildCam.x = (r.minX + r.maxX) / 2; buildCam.z = 1.5; buildCam.yaw = 0; buildCam.pitch = 1.0; buildCam.dist = 14 + s.shop.level * 1.5; useUi.getState().open({ id: 'build' }); };
  const show = (kind: string, from?: PlacedItem) => hover(() => preview({ item: spotForNew(kind, from) }, 60), () => preview({ item: null }, 120));
  return (
    <Window size="tall create" title={T('app_furnish')} onBack={toComputer} foot={<div className="flex items-center gap-3"><span className="text-[19px]"><Money n={s.coins} size={22} /></span><button className="btn btn-main flex-1" onClick={arrange}>{T('fu_edit')}</button></div>}>
      <p className="mb-2 flex items-center gap-2 rounded-2xl bg-butter/60 short:hidden px-3.5 py-2 text-[15px] leading-snug"><Icon id="spark" size={20} />{T('fu_tip')}</p>
      <Chips wrap={!small} value={group} onChange={setGroup} items={[...GROUPS.map((g) => ({ id: g as FurnitureGroup | 'box', label: T(`fg_${g}` as Key) })), { id: 'box' as const, label: `${T('fu_boxed')} ${boxed.length || ''}` }]} />
      {group === 'box' ? (boxed.length ? <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(134px,1fr))] gap-2.5">{boxed.map((f) => <li key={f.id}><button className="card grid h-full w-full justify-items-center text-center hover:shadow-[0_0_0_4px_var(--color-butter)]" {...show(f.kind, f)} onClick={() => { sfx('pick'); carry(f.kind, f); }}><FurnitureThumb id={f.kind} a={f.a} b={f.b} /><span className="text-[15px] leading-tight">{pickName(FURNITURE_BY_ID.get(f.kind)!.name)}</span><span className="text-[14px] text-soft">{T('bd_put')}</span></button></li>)}</ul> : <Empty>{T('fu_empty')}</Empty>)
        : <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(134px,1fr))] gap-2.5">{FURNITURE.filter((f) => f.group === group).map((f) => <li key={f.id} {...show(f.id)}><button className="card grid h-full w-full justify-items-center gap-0.5 text-center hover:shadow-[0_0_0_4px_var(--color-butter)] disabled:opacity-50" disabled={s.coins < f.price} onClick={() => { sfx('pick'); carry(f.id); }}><FurnitureThumb id={f.id} a={f.colors[0]} b={f.colors[1]} /><span className="text-[15px] leading-tight font-medium">{pickName(f.name)}</span><span className="flex items-center gap-2 text-[15px]"><Money n={f.price} size={16} /><span className="flex items-center gap-0.5 text-soft"><Icon id="heart" size={14} />{f.charm}</span></span></button></li>)}</ul>}
    </Window>
  );
}
