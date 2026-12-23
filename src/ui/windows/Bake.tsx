import { useEffect, useState } from 'react';
import { ovenSlots } from '../../core/data/equipment';
import { caseOf, MACHINE_NAMES, MACHINE_SLOTS, type CaseId, type MachineId } from '../../core/data/machines';
import { caseFor, caseRoom, displayCount, inHands, stageOf } from '../../core/game';
import type { GameState, Stage, Work } from '../../core/schema';
import { fairPrice, versionOf } from '../../core/recipe';
import { sfx } from '../../audio/audio';
import { playOnce, rt } from '../../game/runtime';
import { pickName, stageKey, useT, type Key } from '../../i18n';
import { nameOf, run, useGame } from '../../store/game';
import { useUi, type Win } from '../../store/ui';
import { DONE_COLORS } from '../Bubbles';
import { clockText, timerOf } from '../../game/timers';
import { me } from '../../store/net';
import { takeOut } from '../../game/actions';
import { setHeat } from '../../game/scene/Oven';
import { station } from '../../game/layout';
import { FoodIcon, Icon, Stars } from '../icons';
import { Empty, Money, Notes, QualityBars, Slider, Stepper, Upgrade, Window } from '../kit';

/** Into your hands, and out of the window unless something else has opened. */
const fetch = (id: string, from: 'oven' | 'machine') => { if (run('moveWork', { workId: id, to: 'hands' }).ok) { sfx('pick'); playOnce('pickup', 0.45); if (useUi.getState().win?.id === from) useUi.getState().open(null); } };

/** One place in a machine: what's in it, how far along it is, and when to take it out. */
function Slot({ s, w, empty, disabled, onTake }: { s: GameState; w: Work | undefined; empty: string; disabled: boolean; onTake: (id: string) => void }) {
  const T = useT(), t = w && timerOf(s, w);
  if (!w || !t) return <li className="rounded-[20px] border-2 border-dashed border-crust px-4 py-5 text-center text-soft">{empty}</li>;
  const v = versionOf(s.recipes.find((r) => r.id === w.recipeId)!, w.v), help = t.kind === 'help', wide = help ? 2.2 : 1.7, c = DONE_COLORS;
  const bands: [string, number][] = help ? [['#cfe0f1', 1], [c.perfect, 1.7], [c.dark, wide]] : [[c.raw, 0.55], [c.under, 0.86], [c.perfect, 1.2], [c.dark, 1.5], [c.burnt, wide]];
  return (
    <li className="card">
      <div className="flex items-center gap-3">
        <FoodIcon recipe={v} size={54} state={help || t.ratio < 0.35 ? 'dough' : t.state} />
        <div className="min-w-0 flex-1"><p className="font-medium">{pickName(v.name)}</p><p className="text-[15px] text-soft">{help ? T(stageKey(stageOf(s, w) as Stage)) : T('oven_card', { temp: v.temp, min: v.minutes })}</p></div>
        <button className={`btn btn-small ${t.ratio >= (help ? 1 : 0.86) ? 'btn-main' : ''}`} disabled={disabled || (help && t.ratio < 0.5)} onClick={() => onTake(w.id)}>{T('oven_take')}</button>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <div className="relative h-4 flex-1 overflow-hidden rounded-full" style={{ background: `linear-gradient(90deg, ${bands.map(([color, to], i) => `${color} ${i ? 0 : '0'} ${(to / wide) * 100}%`).join(', ')})` }}><span className="absolute inset-y-0 w-1.5 -translate-x-1/2 bg-ink" style={{ left: `${Math.min(99, (t.ratio / wide) * 100)}%` }} /></div>
        <span className="min-w-24 text-right text-[15px]"><b className="font-medium">{help ? T(t.hot ? 'tm_long' : t.ready ? 'tm_done' : 'mc_early') : T(`done_${t.state}` as Key)}</b>{!t.ready ? ` · ${clockText(t.left)}` : help ? '' : ` · ${T('oven_min', { n: Math.round(w.bakeMin) })}`}</span>
      </div>
    </li>
  );
}

/** Up close with the fryer, the waffle iron, the steamer, the mixer or the sheeter. */
export function MachineWindow({ win }: { win: Win }) {
  const T = useT(), s = useGame((x) => x.game)!, id = win.app as Exclude<MachineId, 'oven'>, help = id === 'mixer' || id === 'sheeter';
  const full = !!inHands(s, me()), [taking, setTaking] = useState(false);
  useEffect(() => { const o = station(id); rt.activity = 'bake'; rt.workAt = { x: o.x - 0.82, z: o.z + 0.98, face: 2.25, y: 0 }; return () => { rt.activity = null; rt.workAt = null; }; }, [id]);
  const take = (w: string) => { setTaking(true); takeOut(s, w, () => { setTaking(false); fetch(w, 'machine'); }); };
  return (
    <Window title={pickName(MACHINE_NAMES[id])}>
      <p className="mb-3 text-soft">{T(`mc_help_${id}`)}</p>
      <ul className="grid gap-2.5">{Array.from({ length: help ? 1 : MACHINE_SLOTS }, (_, i) => <Slot key={i} s={s} w={s.work.find((x) => x.loc === `${id}:${i}`)} empty={T('mc_empty')} disabled={full || taking} onTake={take} />)}</ul>
      {full && <p className="mt-2 text-center text-soft">{T('hands_full_note')}</p>}
      {help && <Upgrade id="mixer" />}
    </Window>
  );
}

export function OvenWindow() {
  const T = useT();
  const s = useGame((x) => x.game)!;
  const inside = s.work.filter((w) => w.loc.startsWith('oven:'));
  const slots = ovenSlots(s.equipment.oven);
  const full = !!inHands(s, me());
  const [taking, setTaking] = useState(false), [open, setOpen] = useState(false);
  useEffect(() => {
    const o = station('oven');
    // Step to one side, so you can see in.
    rt.activity = 'bake'; rt.workAt = { x: o.x - 1.27, z: o.z + 0.98, face: 1.95, y: 0 };
    return () => { rt.activity = null; rt.workAt = null; rt.oven.ajar = [false, false]; };
  }, []);
  const peek = () => { const to = !open; setOpen(to); rt.oven.ajar = [to, to]; };
  const take = (id: string) => { setTaking(true); takeOut(s, id, () => { setTaking(false); fetch(id, 'oven'); }); };
  return (
    <Window title={T('oven_title')}>
      <div className="card">
        <label htmlFor="oven-temp" className="flex items-end justify-between"><span>{T('oven_temp')}</span><strong className="font-title text-[34px] leading-none tabular-nums">{s.ovenTemp}°C</strong></label>
        <Slider id="oven-temp" label={T('oven_temp')} min={100} max={260} step={5} value={s.ovenTemp} onChange={setHeat} />
        <div className="flex items-center gap-2"><button className="round !size-10" aria-label={T('oven_cooler')} onClick={() => setHeat(s.ovenTemp - 5)}><Icon id="minus" size={18} /></button><p className="flex-1 text-center text-[15px] leading-snug text-soft">{T('oven_knob')}</p><button className="round !size-10" aria-label={T('oven_hotter')} onClick={() => setHeat(s.ovenTemp + 5)}><Icon id="plus" size={18} /></button></div>
      </div>
      <ul className="mt-3 grid gap-2.5">{Array.from({ length: slots }, (_, i) => <Slot key={i} s={s} w={inside.find((x) => x.loc === `oven:${i}`)} empty={T('oven_empty')} disabled={full || taking} onTake={take} />)}</ul>
      {full && <p className="mt-2 text-center text-soft">{T('hands_full_note')}</p>}
      <button className="btn mt-3 w-full" aria-pressed={open} onClick={peek}>{T(open ? 'oven_shut' : 'oven_peek')}</button>
      <Upgrade id="oven" />
    </Window>
  );
}

export function ResultWindow({ win }: { win: Win }) {
  const T = useT();
  const s = useGame((x) => x.game)!;
  const w = s.work.find((x) => x.id === win.workId);
  if (!w?.result) return null;
  const v = versionOf(s.recipes.find((r) => r.id === w.recipeId)!, w.v), q = w.result;
  const cold = caseOf(v.category) === 'cakes', mine = w.loc === `hands:${me()}`;
  return (
    <Window title={T('result_title')} foot={<div className="flex gap-2.5"><button className={`btn ${mine ? '' : 'btn-main w-full'}`} onClick={() => { sfx('tap'); useUi.getState().open(null); }}>{T('result_hold')}</button>{mine && <button className="btn btn-main flex-1" onClick={() => { sfx('tap'); useUi.getState().open({ id: 'stock', workId: w.id }); }}>{T(cold ? 'result_stock_cold' : 'result_stock')}</button>}</div>}>
      <div className="flex items-center gap-4">
        <div className="pop"><FoodIcon recipe={v} size={104} state={q.doneness} /></div>
        <div><p className="font-title text-[21px] leading-tight font-bold">{pickName(v.name)}</p><Stars n={q.stars} size={28} /><p className="text-soft">{T('result_made', { n: w.qty })} · {T('quality_pct', { n: q.overall })}</p>{q.lucky && <p className="font-medium text-mintdeep">{T('result_lucky')}</p>}</div>
      </div>
      <div className="card mt-3"><QualityBars q={q} /></div>
      {q.notes.length > 0 && <div className="card mt-3 !bg-blush"><Notes notes={q.notes} /></div>}
    </Window>
  );
}

const priceWord = (ratio: number): Key => (ratio < 0.85 ? 'price_low' : ratio <= 1.12 ? 'price_ok' : ratio <= 1.45 ? 'price_high' : 'price_silly');

export function StockWindow({ win }: { win: Win }) {
  const T = useT();
  const s = useGame((x) => x.game)!;
  const w = s.work.find((x) => x.id === win.workId);
  const v = w ? versionOf(s.recipes.find((r) => r.id === w.recipeId)!, w.v) : null;
  const fair = w?.result && v ? fairPrice(v, w.result.overall) : 1;
  const [price, setPrice] = useState(fair);
  if (!w?.result || !v) return null;
  return (
    <Window title={T('stock_title')} foot={<button className="btn btn-main w-full" onClick={() => { if (run('stockDisplay', { workId: w.id, price }).ok) { sfx('put'); playOnce('putdown', 0.45); useUi.getState().open(null); } }}>{T('stock_go')}</button>}>
      {(() => { const cold = caseOf(v.category) === 'cakes', a = displayCount(s, cold ? 'cakes' : 'display'), b = caseRoom(s, cold ? 'cakes' : 'display'); return <p className="mb-3 flex items-center gap-2 rounded-2xl px-3.5 py-2" style={{ background: cold ? '#dff1f8' : '#ffe7c2' }}><Icon id={cold ? 'snow' : 'lamp'} size={26} /><span className="flex-1">{T(cold ? 'cakes_title' : 'display_title')}</span><span className="tabular-nums">{T('display_space', { a, b })}</span></p>; })()}
      <div className="flex items-center gap-4"><FoodIcon recipe={v} size={84} state={w.result.doneness} /><div><p className="text-[18px] font-medium">{pickName(v.name)}</p><Stars n={w.result.stars} size={20} /><p className="text-soft">{T('result_made', { n: w.qty })}</p></div></div>
      <div className="card mt-3 text-center">
        <p className="text-soft">{T('stock_each')}</p>
        <div className="my-1 text-[30px]"><Stepper label={T('stock_each')} value={price} min={1} max={999} onChange={setPrice}><Money n={price} size={26} /></Stepper></div>
        <p>{T('stock_fair', { n: fair })}. {T(priceWord(price / fair))}</p>
      </div>
    </Window>
  );
}

export function DisplayWindow({ win }: { win: Win }) {
  const T = useT();
  const s = useGame((x) => x.game)!, where: CaseId = win.app === 'cakes' ? 'cakes' : 'display', cold = where === 'cakes', list = s.display.filter((p) => caseFor(s, p) === where);
  return (
    <Window title={T(cold ? 'cakes_title' : 'display_title')}>
      <p className="mb-2 flex items-center gap-2 rounded-2xl px-3.5 py-2" style={{ background: cold ? '#dff1f8' : '#ffe7c2' }}><Icon id={cold ? 'snow' : 'lamp'} size={26} /><span>{T(cold ? 'cakes_cold' : 'display_warm')}</span></p>
      <p className="mb-2 text-soft">{T('display_space', { a: displayCount(s, where), b: caseRoom(s, where) })}</p>
      {!list.length && <Empty>{T(cold ? 'cakes_empty' : 'display_empty')}</Empty>}
      <ul className="grid gap-2.5">
        {list.map((p) => {
          const v = versionOf(s.recipes.find((r) => r.id === p.recipeId)!, p.v), age = s.day - p.madeDay;
          return (
            <li key={p.id} className="card">
              <div className="flex items-center gap-3"><FoodIcon recipe={v} size={54} state={p.quality.doneness} /><div className="min-w-0 flex-1"><p className="font-medium">{nameOf(s, p.recipeId, p.v)}</p><p className="text-[15px] text-soft">{T('display_left', { n: p.qty })} · {age ? T('display_old', { n: age }) : T('display_day')}</p></div><Stars n={p.quality.stars} size={15} /></div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><Stepper label={T('stock_each')} value={p.price} min={1} onChange={(price) => run('setPrice', { productId: p.id, price })}><Money n={p.price} /></Stepper><span className="text-[15px] text-soft">{T('stock_fair', { n: fairPrice(v, p.quality.overall) })}</span><button className="btn btn-small" onClick={() => { sfx('tap'); run('removeProduct', { productId: p.id }); }}>{T('display_remove')}</button></div>
            </li>
          );
        })}
      </ul>
      <Upgrade id="display" />
    </Window>
  );
}
