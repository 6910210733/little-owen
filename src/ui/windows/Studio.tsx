import { useEffect, useState } from 'react';
import { decorationScore } from '../../core/baking';
import { DECOR, decorItem, type DecorGroup } from '../../core/data/decor';
import { versionOf } from '../../core/recipe';
import type { Deco } from '../../core/schema';
import { sfx } from '../../audio/audio';
import { decoLimit } from '../../game/assets/food';
import { buildCam } from '../../game/build';
import { DECOR_SPOTS } from '../../game/layout';
import { rt } from '../../game/runtime';
import { studioTint, useStudio } from '../../game/studio';
import { pickName, useT, type Key } from '../../i18n';
import { run, useGame } from '../../store/game';
import { useUi, type Win } from '../../store/ui';
import { Icon } from '../icons';
import { Chips, ColourPicker, Slider, Window } from '../kit';
import { useThumb } from '../thumbs';

const GROUPS: DecorGroup[] = ['cream', 'fruit', 'candy', 'toy', 'party', 'letter'];

export function StudioWindow({ win }: { win: Win }) {
  const T = useT();
  const s = useGame((x) => x.game)!, st = useStudio();
  const [group, setGroup] = useState<DecorGroup | 'ice'>('cream');
  const w = s.work.find((x) => x.id === win.workId);
  const v = w && versionOf(s.recipes.find((r) => r.id === w.recipeId)!, w.v);
  const spot = w?.loc.startsWith('decor') ? Number(w.loc.split(':')[1]) : 0;
  useEffect(() => {
    if (!w || !v) return;
    const at = DECOR_SPOTS[spot]!;
    // This turntable is yours until you're done.
    run('claimSpot', { kind: 'decor', spot });
    rt.activity = 'decorate'; rt.workAt = { x: at.x, z: at.z - 1.05, face: 0, y: 0.5 }; rt.turntable = 0; buildCam.studioPitch = 0.66;
    useStudio.setState({ spot, workId: w.id, deco: w.deco, frost: w.frost, erase: false, strokes: [], limit: decoLimit(v.category), tool: 'whip', color: null, size: 1, spin: 0 });
    return () => { rt.activity = null; rt.workAt = null; run('releaseSpot', {}); };
  }, [w?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!w || !v) return null;
  const score = decorationScore(st.deco, st.frost), item = decorItem(st.tool);
  const undo = () => { sfx('tap'); const n = st.strokes.at(-1) ?? 1; useStudio.setState({ deco: st.deco.slice(0, -n), strokes: st.strokes.slice(0, -1) }); };
  const scatter = () => {
    // A quick handful over the top, for when you just want it to look fun.
    const n = Math.min(14, st.limit - st.deco.length), whole = st.limit > 60, r = v.category === 'cake' ? 0.17 : v.category === 'pie' ? 0.16 : whole ? 0.06 : 0.045;
    const top = v.category === 'cake' ? 0.216 : v.category === 'pie' ? 0.092 : v.category === 'bread' ? 0.285 : v.category === 'roll' ? 0.218 : v.category === 'brownie' ? 0.068 : v.category === 'donut' ? 0.082 : v.category === 'cupcake' ? 0.15 : v.category === 'macaron' ? 0.088 : v.category === 'cookie' ? 0.05 : v.category === 'tart' ? 0.062 : v.category === 'pastry' ? 0.1 : v.category === 'waffle' ? 0.041 : v.category === 'fried' ? 0.058 : v.category === 'steamed' ? 0.1 : 0.13;
    const c = studioTint(st), more: Deco[] = Array.from({ length: n }, (_, i) => { const a = i * 2.4 + Math.random(), d = r * Math.sqrt((i + 0.5) / n), long = v.category === 'bread' || v.category === 'roll' ? 2.6 : 1, x = v.category === 'donut' ? Math.cos(a) * 0.062 : Math.cos(a) * d * long, z = v.category === 'donut' ? Math.sin(a) * 0.062 : Math.sin(a) * d; return { id: st.tool, p: [x, top, z], n: [0, 1, 0], r: Math.random() * 6 - 3, s: st.size, ...(c ? { c } : {}) }; });
    sfx('sparkle');
    useStudio.setState({ deco: [...st.deco, ...more], strokes: [...st.strokes, n] });
  };
  const done = () => { if (run('decorate', { workId: w.id, deco: st.deco, frost: st.frost }).ok && useUi.getState().win?.id === 'decorate') useUi.getState().open(null); };
  return (
    <Window size="low" title={T('st_title')} foot={
      <div className="flex flex-wrap items-center gap-2">
        <button className="round" aria-label={T('deco_undo')} title={T('deco_undo')} disabled={!st.deco.length} onClick={undo}><Icon id="undo" size={20} /></button>
        <button className="btn btn-small" aria-pressed={st.erase} style={st.erase ? { background: '#ffd97d' } : undefined} onClick={() => { sfx('tap'); useStudio.setState({ erase: !st.erase }); }}>{T('st_erase')}</button>
        <button className="btn btn-small" disabled={!st.deco.length} onClick={() => { sfx('tap'); useStudio.setState({ deco: [], strokes: [] }); }}>{T('deco_clear')}</button>
        <button className="btn btn-main min-w-32 flex-1" disabled={!st.deco.length && !st.frost.base && !st.frost.drip} onClick={done}>{T('deco_done')}</button>
      </div>}>
      <p className="mb-2 text-[15px] text-soft">{T('st_help')}</p>
      <Chips value={group} onChange={(g) => { setGroup(g); const first = DECOR.find((d) => d.group === g); useStudio.setState(first ? { erase: false, tool: first.id, color: null } : { erase: false }); }} items={[...GROUPS.map((g) => ({ id: g as DecorGroup | 'ice', label: T(`st_group_${g}` as Key) })), { id: 'ice' as const, label: T('st_ice') }]} />
      {group === 'ice' ? (
        <div className="mt-2 grid gap-3">
          <div className="card"><p className="mb-1.5 font-medium">{T('st_ice')}</p><ColourPicker label={T('st_ice')} none={T('st_none')} value={st.frost.base} onChange={(base) => useStudio.setState({ frost: { ...st.frost, base } })} /></div>
          <div className="card"><p className="mb-1.5 font-medium">{T('st_drip')}</p><ColourPicker label={T('st_drip')} none={T('st_none')} value={st.frost.drip} onChange={(drip) => useStudio.setState({ frost: { ...st.frost, drip } })} /></div>
        </div>
      ) : (
        <>
          <ul className={`mt-2 grid gap-1.5 ${group === 'letter' ? 'grid-cols-[repeat(auto-fill,minmax(52px,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(84px,1fr))]'}`}>
            {DECOR.filter((d) => d.group === group).map((d) => <li key={d.id}><button className={`grid h-full w-full justify-items-center rounded-2xl border-[3px] bg-white p-1 text-center text-[13px] leading-tight ${st.tool === d.id && !st.erase ? 'border-straw' : 'border-transparent'}`} aria-pressed={st.tool === d.id} aria-label={pickName(d.name)} onClick={() => { sfx('tap'); useStudio.setState({ tool: d.id, erase: false, color: decorItem(st.tool)?.group === d.group && d.tint && st.color ? st.color : null }); }}><DecorThumb id={d.id} tint={d.tint ? (st.tool === d.id ? studioTint(st) : d.tint) : undefined} size={group === 'letter' ? 40 : 58} />{group !== 'letter' && pickName(d.name)}</button></li>)}
          </ul>
          <div className="card mt-3 grid gap-2">
            {item?.tint && <ColourPicker label={T('st_colour')} value={studioTint(st) ?? null} onChange={(color) => useStudio.setState({ color })} />}
            <div className="grid grid-cols-2 gap-x-5"><label className="text-[15px]">{T('st_size')}<Slider label={T('st_size')} min={0.5} max={2.4} step={0.05} value={st.size} onChange={(size) => useStudio.setState({ size })} /></label><label className="text-[15px]">{T('st_spin')}<Slider label={T('st_spin')} min={-3.1} max={3.1} step={0.1} value={st.spin} onChange={(spin) => useStudio.setState({ spin })} /></label></div>
            <button className="btn btn-small btn-mint" disabled={st.deco.length >= st.limit} onClick={scatter}>{T('st_random')}</button>
          </div>
        </>
      )}
      <div className="mt-3"><div className="flex justify-between text-[15px]"><span>{T('deco_look')}</span><span className="text-soft tabular-nums">{T('st_count', { a: st.deco.length, b: st.limit })}</span></div><div className="h-3 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full transition-[width]" style={{ width: `${score * 100}%`, background: score > 0.75 ? '#6db892' : score > 0.45 ? '#f0b442' : '#e0637a' }} /></div></div>
    </Window>
  );
}
function DecorThumb({ id, tint, size }: { id: string; tint: string | undefined; size: number }) {
  const url = useThumb('decor', id, tint);
  return url ? <img src={url} alt="" width={size} height={size} draggable={false} /> : <span style={{ width: size, height: size }} />;
}
