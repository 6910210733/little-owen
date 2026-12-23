import { view } from '../../screen';
import { useEffect } from 'react';
import { FURNITURE_BY_ID } from '../../core/data/furniture';
import { seatsOf } from '../../core/layout';
import type { PlacedItem } from '../../core/schema';
import { sfx } from '../../audio/audio';
import { buildCam, noPreview, preview, useBuild } from '../../game/build';
import { placeProblem, roomOf, snapToWall } from '../../game/layout';
import { rt } from '../../game/runtime';
import { errorText, pickName, useT } from '../../i18n';
import { run, useGame } from '../../store/game';
import { isHost } from '../../store/net';
import { useUi } from '../../store/ui';
import { Icon } from '../icons';
import { ColourPicker, Money, Slider } from '../kit';

/** Somewhere sensible for a new piece: clear floor near the middle of the view, or a wall. */
export function spotForNew(kind: string, from?: PlacedItem): PlacedItem {
  const f = FURNITURE_BY_ID.get(kind)!, g = useGame.getState().game!, r = roomOf(g.shop.level);
  const cx = Math.min(r.maxX - 3, Math.max(0, rt.player.x)), cz = f.group === 'outdoor' ? 7.5 : 1.8;
  const base = { id: from?.boxed ? from.id : 'new', kind, s: from?.s ?? 1, a: from?.a ?? f.colors[0], b: from?.b ?? f.colors[1], boxed: false };
  if (f.kind === 'wall') return { ...base, ...snapToWall(g.shop.level, cx, r.minZ), y: 1.6 };
  const at = { ...base, x: cx, y: 0, z: cz, turn: from?.turn ?? 0 };
  for (let i = 0; i < 40; i++) { const a = i * 2.4, d = 0.42 * Math.sqrt(i), x = Math.round((cx + Math.cos(a) * d) * 20) / 20, z = Math.round((cz + Math.sin(a) * d) * 20) / 20; if (!placeProblem(g, { ...at, x, z })) return { ...at, x, z }; }
  return at;
}

/** Picks up a new piece of furniture, ready to place in the middle of the view. */
export function carry(kind: string, from?: PlacedItem) {
  const f = FURNITURE_BY_ID.get(kind)!, g = useGame.getState().game!, r = roomOf(g.shop.level);
  if (useUi.getState().win?.id !== 'build') { buildCam.x = Math.min(r.maxX - 3, Math.max(0, rt.player.x)); buildCam.z = f.group === 'outdoor' ? 7.5 : 1.8; buildCam.yaw = 0; buildCam.pitch = f.kind === 'wall' ? 0.62 : 1.0; buildCam.dist = 11; }
  noPreview();
  useBuild.setState({ isNew: true, problem: null, dragging: false, item: spotForNew(kind, from) });
  useUi.getState().open({ id: 'build' });
}

export function BuildBar() {
  const T = useT();
  const s = useGame((x) => x.game)!, { item, isNew, problem, free } = useBuild(), touch = useUi((u) => u.touch);
  const f = item ? FURNITURE_BY_ID.get(item.kind) : null;
  const owned = !!item && item.id !== 'new';
  const set = (p: Partial<PlacedItem>) => { if (item) useBuild.setState({ item: { ...item, ...p } }); };
  const drop = () => useBuild.setState({ item: null, isNew: false, problem: null, dragging: false });
  const put = () => {
    const b = useBuild.getState();
    if (!b.item) return;
    const { boxed: _b, id, ...rest } = b.item;
    const res = id === 'new' ? run('buyFurniture', { item: rest }) : run('changeFurniture', { item: { id, ...rest } });
    if (res.ok) { sfx('put'); drop(); }
  };
  const again = () => { if (!item) return; const copy = item; put(); if (!useBuild.getState().item) carry(copy.kind, { ...copy, boxed: false }); };
  const exit = () => { drop(); useUi.getState().open(null); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const i = useBuild.getState().item;
      if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return;
      if (e.code === 'KeyR' && i && FURNITURE_BY_ID.get(i.kind)?.kind !== 'wall') { sfx('tap'); const step = useBuild.getState().free ? Math.PI / 12 : Math.PI / 4; useBuild.setState({ item: { ...i, turn: i.turn + step > Math.PI ? i.turn + step - Math.PI * 2 : i.turn + step } }); }
      if (e.code === 'Enter' && i) put();
      if ((e.code === 'Delete' || e.code === 'Backspace') && i && i.id !== 'new') { run('boxFurniture', { id: i.id }); drop(); }
    };
    window.addEventListener('keydown', key); window.addEventListener('lo:place', put);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('lo:place', put); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { drop(); noPreview(); }, []);
  return (
    <section role="dialog" aria-label={T('bd_title')} className="pop fixed inset-x-3 bottom-3 z-30 mx-auto max-w-[980px] rounded-[26px] bg-cream p-3 shadow-[0_18px_50px_rgb(120_60_40/.28)]" style={{ marginBottom: 'var(--in-b)' }}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto pl-1 text-[20px]">{f ? pickName(f.name) : T('bd_title')}{!f && <span className="ml-3 font-body text-[15px] font-normal text-soft">{T('bd_seats', { n: seatsOf(s).length })}</span>}</h2>
        <span className="rounded-full bg-white px-3 py-1.5"><Money n={s.coins} /></span>
        <button className="btn btn-small" onClick={() => { sfx('tap'); useBuild.setState({ free: !free }); }}>{T(free ? 'bd_free' : 'bd_grid')}</button>
        <button className="btn btn-small" onClick={() => { drop(); useUi.getState().open({ id: 'furnish' }); }}>{T('bd_shop')}</button>
        <button className="btn btn-small btn-main" onClick={exit}>{T('bd_done')}</button>
      </div>
      {!item || !f ? <p className="mt-2 pl-1 text-soft">{T(touch ? 'bd_help_touch' : 'bd_help')}</p> : (
        <div className="mt-2 grid gap-2">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            {f.kind !== 'wall' && <label className="flex min-w-44 flex-1 items-center gap-2 text-[15px]">{T('bd_turn')}<Slider label={T('bd_turn')} min={-Math.PI} max={Math.PI} step={free ? 0.05 : Math.PI / 4} value={item.turn} onChange={(turn) => set({ turn })} />{!touch && <kbd className="rounded-lg bg-butter px-2 py-0.5 font-body">R</kbd>}</label>}
            {f.kind === 'wall' && <label className="flex min-w-44 flex-1 items-center gap-2 text-[15px]">{T('bd_height')}<Slider label={T('bd_height')} min={0.5} max={2.4} step={0.05} value={item.y} onChange={(y) => set({ y })} /></label>}
            <label className="flex min-w-44 flex-1 items-center gap-2 text-[15px]">{T('bd_size')}<Slider label={T('bd_size')} min={0.6} max={1.6} step={0.05} value={item.s} onChange={(v) => set({ s: v })} /></label>
          </div>
          <details className="rounded-2xl bg-white px-3 py-2" open={!touch && view().h > 840 && view().w > 760}><summary className="cursor-pointer text-[15px] font-medium">{T('fu_colours')}</summary><div className="mt-1.5 grid gap-1.5"><ColourPicker label={T('fu_a')} value={item.a} onChange={(a) => a && set({ a })} onHover={(a) => preview({ paint: a ? { a } : null })} /><ColourPicker label={T('fu_b')} value={item.b} onChange={(b) => b && set({ b })} onHover={(b) => preview({ paint: b ? { b } : null })} /></div></details>
          <div className="flex flex-wrap items-center gap-2">
            <p className={`mr-auto flex items-center gap-1.5 pl-1 ${problem ? 'text-straw' : 'text-mintdeep'}`} role="status"><Icon id={problem ? 'close' : 'check'} size={18} />{problem ? errorText(problem) : T('bd_ok')}</p>
            <button className="btn btn-small" onClick={drop}>{T('cancel')}</button>
            {owned && !isNew && <button className="btn btn-small" onClick={() => { run('boxFurniture', { id: item.id }); sfx('put'); drop(); }}>{T('bd_box')}</button>}
            {owned && isHost() && <button className="btn btn-small" onClick={() => { run('sellFurniture', { id: item.id }); drop(); }}>{T('bd_sell', { n: Math.floor(f.price * 0.5) })}</button>}
            {!owned && <button className="btn btn-small" disabled={!!problem || s.coins < f.price * 2} onClick={again}>{T('bd_copy')}</button>}
            <button className="btn btn-small btn-main" disabled={!!problem || (!owned && s.coins < f.price)} onClick={put}>{owned ? T('bd_put') : <>{T('bd_buy')} <Money n={f.price} size={16} /></>}</button>
          </div>
        </div>
      )}
    </section>
  );
}
