import { useState } from 'react';
import { INGREDIENTS, type Ingredient } from '../../core/data/ingredients';
import { storageGrams } from '../../core/data/equipment';
import { stockOf, storedGrams } from '../../core/game';
import { lineTotal, marketOffers } from '../../core/market';
import { latest } from '../../core/recipe';
import type { GameState } from '../../core/schema';
import { sfx } from '../../audio/audio';
import { pickName, useT } from '../../i18n';
import { run, useGame } from '../../store/game';
import { useUi } from '../../store/ui';
import { FoodIcon, Icon } from '../icons';
import { amount, Empty, Money, Upgrade, Window } from '../kit';
import { useThumb } from '../thumbs';

type Level = 'good' | 'low' | 'out';
interface Row { i: Ingredient; qty: number; days: number; quality: number; /** Trays it's enough for, of the recipe that uses most. */ trays: number; used: boolean; level: Level; soon: boolean }
type Show = 'all' | 'low' | 'soon' | 'out';
const TONE: Record<Level, string> = { good: '#6db892', low: '#f0a23c', out: '#cf4562' };

/** What's on the shelves, and whether it's enough for the recipes you can make. */
export function stockRows(s: GameState): Row[] {
  const need = new Map<string, number>();
  for (const r of s.recipes) if (r.unlocked) { const v = latest(r), sum = new Map<string, number>(); for (const l of [...v.ingredients, ...v.toppings]) sum.set(l.id, (sum.get(l.id) ?? 0) + l.qty); for (const [id, q] of sum) need.set(id, Math.max(need.get(id) ?? 0, q)); }
  return INGREDIENTS.map((i): Row => {
    const lots = s.inventory.filter((l) => l.id === i.id), qty = stockOf(s, i.id), per = need.get(i.id), trays = Math.floor(qty / (per ?? i.pack / 2));
    const days = lots.length ? Math.min(...lots.map((l) => l.expires)) - s.day : 0;
    return { i, qty, days, quality: Math.round((lots.reduce((a, l) => a + l.quality * l.qty, 0) / (qty || 1)) * 100), trays, used: per !== undefined, level: qty <= 0 ? 'out' : trays < 2 ? 'low' : 'good', soon: qty > 0 && days <= 2 };
  }).filter((r) => r.qty > 0 || r.used);
}

const Jar = ({ id, size, dim }: { id: string; size: number; dim?: boolean }) => { const url = useThumb('container', id); return url ? <img src={url} alt="" width={size} height={size} draggable={false} className={`block object-contain ${dim ? 'opacity-30 grayscale' : ''}`} /> : <span style={{ width: size, height: size }} />; };

/** One spot on a shelf: the real thing, as many as there are, with a label hanging off the edge. */
function Spot({ r, on, onPick, cold }: { r: Row; on: boolean; onPick: () => void; cold: boolean }) {
  const T = useT(), many = r.qty > 0 ? Math.min(3, Math.ceil(r.qty / r.i.pack)) : 1, fill = Math.min(1, r.qty / (r.i.pack * 3));
  return (
    <li className="grid">
      <button aria-pressed={on} aria-label={`${pickName(r.i.name)} ${amount(r.i.id, r.qty)}`} onClick={onPick} className="group grid content-end text-center">
        <span className={`relative flex h-[84px] items-end justify-center transition short:h-[66px] ${on ? '-translate-y-1' : 'group-hover:-translate-y-0.5'}`}>
          {Array.from({ length: many }, (_, k) => <span key={k} className={`-mb-[7px] ${many === 3 ? '-mx-[24px]' : '-mx-[18px]'}`} style={{ zIndex: k === 1 ? 1 : 2, marginBottom: many > 1 && k === 1 ? 1 : undefined }}><Jar id={r.i.id} size={74} dim={r.level === 'out'} /></span>)}
          {r.soon && <b className="absolute top-0 right-1 z-10 rounded-full bg-straw px-2 text-[13px] font-medium text-white">{r.days <= 1 ? T('inv_tomorrow') : T('inv_days', { n: r.days })}</b>}
        </span>
        <span className="h-[11px]" style={{ background: cold ? 'linear-gradient(#ffffff, #bcdce8)' : 'linear-gradient(#e2b07f, #bf8755)' }} />
        <span className={`mx-1 mb-3 grid gap-0.5 rounded-b-xl bg-white px-1.5 pt-1 pb-1.5 leading-tight ${on ? 'shadow-[0_0_0_3px_var(--color-straw)]' : 'shadow-[0_2px_0_rgb(120_60_40/.16)]'}`}>
          <span className="truncate text-[14px]">{pickName(r.i.name)}</span>
          <b className="text-[17px] font-medium tabular-nums" style={r.level === 'out' ? { color: TONE.out } : undefined}>{r.level === 'out' ? T('inv_out') : amount(r.i.id, r.qty)}</b>
          <span className="h-1.5 overflow-hidden rounded-full bg-[#f3e6d6]"><span className="block h-full rounded-full" style={{ width: `${Math.max(r.qty > 0 ? 8 : 0, fill * 100)}%`, background: TONE[r.level] }} /></span>
        </span>
      </button>
    </li>
  );
}

/** Everything about one ingredient, with today's price and a quick way to get more. */
function Detail({ s, r, onClose }: { s: GameState; r: Row; onClose: () => void }) {
  const T = useT(), offer = marketOffers(s.seed, s.day).find((o) => o.ingredient.id === r.i.id);
  const uses = s.recipes.filter((x) => x.unlocked && [...latest(x).ingredients, ...latest(x).toppings].some((l) => l.id === r.i.id));
  const lots = s.inventory.filter((l) => l.id === r.i.id).sort((a, b) => a.expires - b.expires);
  const buy = (packs: number) => { if (run('buy', { lines: [{ id: r.i.id, packs }] }).ok) { sfx('coin'); useUi.getState().toast(T('inv_got', { name: pickName(r.i.name), n: amount(r.i.id, packs * r.i.pack) }), 'good'); } };
  return (
    <div className="pop grid gap-2 short:flex short:items-center short:gap-3">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="short:hidden"><Jar id={r.i.id} size={72} dim={r.level === 'out'} /></span>
        <div className="min-w-0 flex-1 leading-snug">
          <p className="text-[18px] font-medium">{pickName(r.i.name)} <span className="tabular-nums">{r.qty > 0 ? amount(r.i.id, r.qty) : ''}</span></p>
          <p style={{ color: r.level === 'good' ? '#2f7359' : r.level === 'low' ? '#a8640c' : TONE.out }}>{r.level === 'out' ? T('inv_out') : r.used ? T(r.trays ? 'inv_trays' : 'inv_not_enough', { n: r.trays }) : T('inv_unused')}</p>
          {lots.length > 0 && <p className="text-[14px] text-soft short:hidden">{lots.slice(0, 3).map((l) => `${amount(l.id, l.qty)} ${l.expires - s.day <= 1 ? T('inv_tomorrow') : T('inv_days', { n: l.expires - s.day })}`).join(' · ')}</p>}
        </div>
        <button className="round self-start short:order-first short:self-center" aria-label={T('close')} onClick={() => { sfx('close'); onClose(); }}><Icon id="close" /></button>
      </div>
      {uses.length > 0 && <div className="scroll-x items-center !py-0 text-[14px] text-soft short:hidden"><span className="flex-none">{T('inv_used_in')}</span>{uses.map((x) => <span key={x.id} title={pickName(latest(x).name)} className="flex-none"><FoodIcon recipe={latest(x)} size={32} /></span>)}</div>}
      {offer ? <div className="grid grid-cols-2 gap-2.5 short:flex short:gap-2">{[1, 5].map((n) => { const cost = lineTotal(offer.price, n); return <button key={n} className={`btn short:!px-3 ${n === 1 ? 'btn-main' : ''}`} disabled={s.coins < cost} onClick={() => buy(n)}><span className="grid leading-tight"><span className="flex items-center justify-center gap-1.5">+{amount(r.i.id, r.i.pack * n)} <Money n={cost} /></span><small className={`text-[13px] font-normal ${s.coins < cost ? 'text-straw' : 'opacity-85'}`}>{s.coins < cost ? T('money_short', { n: cost - s.coins }) : T('money_left', { n: s.coins - cost })}</small></span></button>; })}</div> : <p className="text-center text-[15px] text-soft">{T('inv_not_sold')}</p>}
    </div>
  );
}

/** The stock room: a fridge and a pantry you can read at a glance. */
export function InventoryWindow() {
  const T = useT(), s = useGame((x) => x.game)!;
  const [show, setShow] = useState<Show>('all'), [q, setQ] = useState(''), [picked, setPicked] = useState<string | null>(null);
  const all = stockRows(s), is: Record<Show, (r: Row) => boolean> = { all: (r) => r.qty > 0, low: (r) => r.level === 'low', soon: (r) => r.soon, out: (r) => r.level === 'out' };
  const word = q.trim().toLowerCase(), rows = all.filter((r) => (show === 'all' ? true : is[show](r)) && `${r.i.name.en} ${r.i.name.th}`.toLowerCase().includes(word));
  const used = storedGrams(s), cap = storageGrams(s.equipment.fridge), full = used / cap, now = all.find((r) => r.i.id === picked);
  const tiles: [Show, string, string][] = [['all', T('inv_have'), '#4f9f7c'], ['low', T('inv_sort_qty'), '#c9780f'], ['soon', T('inv_sort_exp'), '#cf4562'], ['out', T('inv_out'), '#835c48']];
  const place = (where: 'fridge' | 'pantry') => {
    const mine = rows.filter((r) => r.i.storage === where).sort((a, b) => Number(a.level === 'out') - Number(b.level === 'out')), cold = where === 'fridge';
    if (!mine.length) return null;
    return (
      <section key={where} className="mt-3 overflow-hidden rounded-[22px] border-[6px]" style={cold ? { borderColor: '#a9dcc0', background: 'linear-gradient(#f2fbff, #dcf0f7)' } : { borderColor: '#c9905c', background: 'linear-gradient(#f7dfc0, #eecb9f)' }}>
        <h3 className="flex items-center justify-between px-4 pt-2 text-[18px]"><span>{T(cold ? 'inv_fridge' : 'inv_pantry')}</span><span className="font-body text-[15px] font-normal text-soft">{T('inv_kinds', { n: mine.filter((r) => r.qty > 0).length })}</span></h3>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] pt-1">{mine.map((r) => <Spot key={r.i.id} r={r} cold={cold} on={picked === r.i.id} onPick={() => { sfx('pick'); setPicked(picked === r.i.id ? null : r.i.id); }} />)}</ul>
      </section>
    );
  };
  return (
    <Window title={T('inv_title')} size="wide tall" aside={<span className="flex items-center gap-2 rounded-full bg-butter px-3.5 py-1 text-[20px] font-medium tabular-nums" id="stock-coins" aria-label={T('money_have')}><span className="text-[14px] font-normal short:hidden portrait:hidden">{T('money_have')}</span><Money n={s.coins} size={24} /></span>} foot={now ? <Detail key={now.i.id} s={s} r={now} onClose={() => setPicked(null)} /> : undefined}>
      <div className="grid grid-cols-4 gap-2" role="group" aria-label={T('inv_title')}>{tiles.map(([id, label, color]) => <button key={id} aria-pressed={show === id} className={`rounded-2xl border-[3px] bg-white px-1 py-1.5 text-center leading-tight ${show === id ? 'border-straw' : 'border-white'}`} onClick={() => { sfx('tap'); setShow(id); }}><b className="block font-title text-[27px] leading-none font-bold tabular-nums" style={{ color }}>{all.filter(is[id]).length}</b><span className="text-[14px]">{label}</span></button>)}</div>
      <div className="mt-2.5 flex items-center gap-3">
        <input className="field !min-h-[42px] min-w-0 flex-1" type="search" id="inv-search" placeholder={T('inv_search')} aria-label={T('inv_search')} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="w-[42%] flex-none"><p className="flex justify-between text-[14px]"><span>{T('inv_room')}</span><span className="tabular-nums">{T('inv_space', { a: (used / 1000).toFixed(1), b: cap / 1000 })}</span></p><div className="h-3 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full" style={{ width: `${full * 100}%`, background: full > 0.9 ? '#e0637a' : '#6db892' }} /></div></div>
      </div>
      {rows.length ? <>{place('fridge')}{place('pantry')}</> : <Empty>{T(word ? 'inv_nomatch' : show === 'all' ? 'inv_empty' : 'inv_allgood')}</Empty>}
      <div className="mt-3"><Upgrade id="fridge" /></div>
    </Window>
  );
}
