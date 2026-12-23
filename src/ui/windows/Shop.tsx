import { useMemo, useState } from 'react';
import { customer, TYPES } from '../../core/data/customers';
import { ingredient, type IngredientGroup } from '../../core/data/ingredients';
import { caseFor, isActive, missingFor, stockOf } from '../../core/game';
import { lineTotal, marketOffers } from '../../core/market';
import { latest, versionOf } from '../../core/recipe';
import type { Order } from '../../core/schema';
import { sfx } from '../../audio/audio';
import { pickName, useT, type Key } from '../../i18n';
import { nameOf, run, save, useGame } from '../../store/game';
import { useUi, type Win } from '../../store/ui';
import { FoodIcon, Icon, IngredientIcon, Portrait, Stars } from '../icons';
import { amount, Chips, Empty, Money, Stepper, Window } from '../kit';

export function OrdersWindow() {
  const T = useT();
  const s = useGame((x) => x.game)!;
  const live = s.orders.filter(isActive), past = s.orders.filter((o) => !isActive(o)).slice(-12).reverse();
  const Items = ({ o }: { o: Order }) => <span className="flex flex-wrap gap-x-3">{o.items.map((i) => <span key={i.recipeId}>{i.qty} × {nameOf(s, i.recipeId, i.v)}</span>)}</span>;
  return (
    <Window title={T('orders_title')}>
      {!live.length && <Empty>{T(s.phase === 'open' || s.phase === 'closing' ? 'orders_none' : 'orders_none_closed')}</Empty>}
      <ul className="grid gap-2.5">
        {live.map((o) => {
          const who = customer(o.customer), left = Math.max(0, 1 - o.waited / o.patience), r = s.recipes.find((x) => x.id === o.items[0]!.recipeId);
          return (
            <li key={o.id} className="card">
              <div className="flex items-center gap-3"><Portrait look={who.look} size={54} mood={left < 0.3 ? 'sad' : 'ok'} /><div className="min-w-0 flex-1"><p><b className="font-medium">{pickName(who.name)}</b> <span className="text-[15px] text-soft">{pickName(TYPES[who.type].name)}</span></p><Items o={o} /><p className="text-[15px] text-soft">{o.special && `${T('order_special')} · `}{T(`st_${o.status}` as Key)}{o.status === 'ready' && !o.special && o.items.every((i) => caseFor(s, { recipeId: i.recipeId, v: i.v }) === 'cakes') && ` · ${T('order_picked')}`}</p></div>{r && <FoodIcon recipe={versionOf(r, o.items[0]!.v)} size={52} />}</div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#f5e4d0]"><div className="h-full rounded-full" style={{ width: `${left * 100}%`, background: left > 0.5 ? '#6db892' : left > 0.25 ? '#f0b442' : '#e0637a' }} /></div>
              {o.status === 'pending' && <div className="mt-3 flex gap-2"><button className="btn btn-small flex-1" onClick={() => { sfx('tap'); run('declineOrder', { id: o.id }); }}>{T('order_decline')}</button><button className="btn btn-small btn-main flex-1" onClick={() => { if (run('acceptOrder', { id: o.id }).ok) { sfx('good'); useUi.getState().open(null); } }}>{T('order_accept')}</button></div>}
              {o.status === 'ready' && <button className="btn btn-small btn-main mt-3 w-full" onClick={() => { if (run('serveOrder', { id: o.id }).ok) useUi.getState().open(null); }}>{T('order_serve')}</button>}
            </li>
          );
        })}
      </ul>
      {past.length > 0 && <><h3 className="mt-5 mb-1 text-[18px]">{T('orders_past')}</h3><ul className="grid gap-2">{past.map((o) => <li key={o.id} className="flex items-center gap-3"><Portrait look={customer(o.customer).look} size={36} mood={o.status === 'cancelled' ? 'sad' : 'happy'} /><span className="min-w-0 flex-1 text-[15px]"><Items o={o} /></span>{o.paid ? <Money n={o.paid + o.tip} size={16} /> : <span className="text-[15px] text-soft">{T(`st_${o.status}` as Key)}</span>}</li>)}</ul></>}
    </Window>
  );
}

export function MarketWindow() {
  const T = useT();
  const s = useGame((x) => x.game)!;
  const offers = useMemo(() => marketOffers(s.seed, s.day), [s.seed, s.day]);
  const [group, setGroup] = useState<IngredientGroup | 'all' | 'recipe'>('all'), [basket, setBasket] = useState<Record<string, number>>({}), [forId, setForId] = useState<string>('buttercookie');
  const lines = offers.filter((o) => basket[o.ingredient.id]);
  const total = lines.reduce((n, o) => n + lineTotal(o.price, basket[o.ingredient.id]!), 0);
  const recipe = s.recipes.find((r) => r.id === forId) ?? s.recipes[0]!;
  const v = latest(recipe), wanted = new Set([...v.ingredients, ...v.toppings].map((l) => l.id)), missing = missingFor(s, v);
  const shown = offers.filter((o) => (group === 'all' ? true : group === 'recipe' ? wanted.has(o.ingredient.id) : o.ingredient.group === group));
  const past = s.ledger.filter((x) => x.kind === 'ingredients').slice(-5).reverse();
  const buy = () => { if (run('buy', { lines: lines.map((o) => ({ id: o.ingredient.id, packs: basket[o.ingredient.id]! })) }).ok) { setBasket({}); sfx('coin'); useUi.getState().toast(T('mk_bought'), 'good'); } };
  return (
    <Window title={T('mk_title')} size="wide tall" foot={<div className="flex items-center gap-4"><span className="text-[19px]"><Money n={s.coins} size={24} /></span><button className="btn btn-main flex-1" disabled={!total || total > s.coins} onClick={buy}>{!total ? T('mk_empty') : total > s.coins ? T('err_not_enough_coins') : T('mk_total', { n: total })}</button></div>}>
      <Chips value={group} onChange={setGroup} items={[{ id: 'all', label: T('inv_all') }, { id: 'recipe', label: T('mk_for') }, ...(['flour', 'sweetener', 'dairy', 'egg', 'fruit', 'chocolate', 'flavoring', 'nut', 'topping', 'special'] as IngredientGroup[]).map((g) => ({ id: g, label: T(`g_${g}` as Key) }))]} />
      {group === 'recipe' ? (
        <div className="card my-2">
          <div className="scroll-x">{s.recipes.filter((r) => r.unlocked).map((r) => <button key={r.id} className="chip !bg-cream !pl-2 aria-pressed:!bg-straw" aria-pressed={recipe.id === r.id} onClick={() => { sfx('tap'); setForId(r.id); }}><FoodIcon recipe={latest(r)} size={30} />{pickName(latest(r).name)}</button>)}</div>
          {missing.length ? <button className="btn btn-small btn-mint mt-1" onClick={() => { sfx('pick'); setBasket((b) => { const n = { ...b }; for (const m of missing) if (offers.some((o) => o.ingredient.id === m.id)) n[m.id] = Math.max(n[m.id] ?? 0, Math.ceil(m.qty / ingredient(m.id).pack)); return n; }); }}>{T('mk_fill')}</button> : <p className="flex items-center gap-2 text-mintdeep"><Icon id="check" />{T('mk_nothing')}</p>}
        </div>
      ) : <p className="my-1 text-[15px] text-soft">{T('mk_bulk')}</p>}
      <ul className="mt-1 grid gap-2 sm:grid-cols-2">
        {shown.map(({ ingredient: i, price, change, sale }) => (
          <li key={i.id} className="card !p-3">
            <div className="flex items-center gap-2.5"><IngredientIcon id={i.id} size={46} /><div className="min-w-0 flex-1 leading-tight"><p className="font-medium">{pickName(i.name)}</p><p className="text-[14px] text-soft">{amount(i.id, i.pack)} · {T('mk_have', { n: amount(i.id, stockOf(s, i.id)) })}</p>{(sale || i.rare) && <p className="mt-0.5 flex gap-1 text-[14px]">{sale && <span className="rounded-full bg-straw px-2 text-white">{T('mk_sale')}</span>}{i.rare && <span className="rounded-full bg-[#e2d8f5] px-2">{T('mk_rare')}</span>}</p>}</div></div>
            <div className="mt-2 flex items-center justify-between"><span className="flex items-center gap-1.5"><Money n={price} />{Math.abs(change) >= 0.03 && <span className={`text-[14px] ${change > 0 ? 'text-straw' : 'text-mintdeep'}`}>{change > 0 ? '+' : '−'}{Math.abs(Math.round(change * 100))}%</span>}</span><Stepper label={pickName(i.name)} value={basket[i.id] ?? 0} max={20} onChange={(n) => setBasket((b) => ({ ...b, [i.id]: n }))} /></div>
          </li>
        ))}
      </ul>
      {past.length > 0 && <><h3 className="mt-5 mb-1 text-[18px]">{T('mk_history')}</h3><ul className="grid gap-1 text-[15px]">{past.map((x) => <li key={x.key} className="flex justify-between gap-3"><span className="min-w-0"><span className="text-soft">{T('day', { n: x.day })}</span> {x.note.split(',').map((id) => pickName(ingredient(id).name)).join(', ')}</span><Money n={x.amount} size={15} /></li>)}</ul></>}
    </Window>
  );
}

export function ReportWindow() {
  const T = useT();
  const s = useGame((x) => x.game)!, d = s.today, profit = d.revenue - d.expenses;
  const days = [...s.days, d].slice(-7), top = Math.max(20, ...days.map((x) => Math.abs(x.revenue - x.expenses)));
  const todays = s.reviews.filter((r) => r.day === s.day);
  const next = () => { if (run('nextDay', {}).ok) { sfx('sparkle'); useUi.getState().open(null); void save(); } };
  return (
    <Window title={T('rp_title', { n: d.day })} foot={<div className="flex gap-3"><button className="btn flex-1" onClick={() => useUi.getState().open(null)}>{T('rp_stay')}</button><button className="btn btn-main flex-1" onClick={next}>{T('rp_next', { n: s.day + 1 })}</button></div>}>
      <div className="card flex items-center justify-between"><div><p className="text-soft">{T('rp_profit')}</p><p className="font-title text-[40px] leading-none font-bold tabular-nums">{profit > 0 ? '+' : ''}{profit}</p></div><div className="text-right"><p className="text-soft">{T('rp_rating')}</p><Stars n={Math.round(d.rating)} size={24} /></div></div>
      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5">{([['rp_revenue', d.revenue], ['rp_expenses', d.expenses], ['rp_served', d.served], ['rp_lost', d.lost]] as [Key, number][]).map(([k, n]) => <div key={k} className="flex justify-between"><dt>{T(k)}</dt><dd className="font-medium tabular-nums">{n}</dd></div>)}</dl>
      {days.length > 1 && <><h3 className="mt-4 text-[18px]">{T('rp_week')}</h3><div className="mt-1 flex h-28 items-end gap-2">{days.map((x) => { const p = x.revenue - x.expenses; return <div key={x.day} className="flex h-full flex-1 flex-col justify-end text-center text-[14px]"><span className="tabular-nums">{p}</span><div className="rounded-t-lg" style={{ height: `${Math.max(4, (Math.abs(p) / top) * 62)}%`, background: p >= 0 ? '#6db892' : '#e0637a' }} /><span className="text-soft">{x.day}</span></div>; })}</div></>}
      <h3 className="mt-4 mb-1 text-[18px]">{T('rp_reviews')}</h3>
      {!todays.length && <p className="text-soft">{T('rp_noreviews')}</p>}
      <ul className="grid gap-2">{todays.slice(0, 8).map((r, i) => { const who = customer(r.customer); return <li key={i} className="flex items-center gap-3"><Portrait look={who.look} size={42} mood={r.stars >= 4 ? 'happy' : r.stars <= 2 ? 'sad' : 'ok'} /><div className="min-w-0 flex-1 leading-tight"><p>{T(`review_${r.code}` as Key)}</p><p className="text-[14px] text-soft">{pickName(who.name)}, {nameOf(s, r.recipeId, r.v)}</p></div><Stars n={r.stars} size={14} /></li>; })}</ul>
    </Window>
  );
}

export function ConfirmWindow({ win }: { win: Win }) {
  const T = useT();
  const bin = win.id === 'bin';
  const go = () => { if (bin) { if (run('discardWork', { workId: win.workId! }).ok) sfx('splat'); useUi.getState().open(null); } else run('closeDay', {}); };
  return (
    <Window title={T(bin ? 'bin_title' : 'close_title')} foot={<div className="flex gap-3"><button className="btn flex-1" onClick={() => useUi.getState().open(null)}>{T(bin ? 'keep' : 'cancel')}</button><button className="btn btn-main flex-1" onClick={go}>{T(bin ? 'bin_go' : 'close_go')}</button></div>}><p>{T(bin ? 'bin_body' : 'close_body')}</p></Window>
  );
}
