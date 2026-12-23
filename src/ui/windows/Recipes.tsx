import { useMemo, useState } from 'react';
import { band, mixture } from '../../core/baking';
import { canTop, DISCOVERIES, INGREDIENTS, ingredient, type IngredientGroup } from '../../core/data/ingredients';
import { CATEGORIES, CATEGORY_IDS, STAGE_ORDER } from '../../core/data/recipes';
import { forecast, latest, validateRecipe } from '../../core/recipe';
import { decodeRecipe, encodeRecipe } from '../../core/save';
import type { Category, Recipe, RecipeDraft, RecipeLine, Stage } from '../../core/schema';
import { sfx } from '../../audio/audio';
import { cookerOf, MACHINE_NAMES } from '../../core/data/machines';
import { errorText, pickName, stageKey, useT, type Key } from '../../i18n';
import { run, useGame } from '../../store/game';
import { useUi, type Win } from '../../store/ui';
import { FoodIcon, Icon, IngredientIcon, Stars } from '../icons';
import { amount, Chips, copyText, Empty, Notes, QualityBars, Slider, Window } from '../kit';

const starsOf = (n: number) => (n >= 88 ? 5 : n >= 74 ? 4 : n >= 58 ? 3 : n >= 38 ? 2 : 1);
type Filter = 'all' | 'fav' | 'mine' | 'locked' | Category;

export function BookWindow({ win }: { win: Win }) {
  const T = useT();
  const s = useGame((x) => x.game)!;
  const [filter, setFilter] = useState<Filter>('all'), [query, setQuery] = useState(''), [open, setOpen] = useState<string | null>(win.recipeId ?? null), [code, setCode] = useState('');
  const shown = s.recipes.filter((r) => (filter === 'all' || (filter === 'fav' ? r.favorite : filter === 'mine' ? r.custom : filter === 'locked' ? !r.unlocked : latest(r).category === filter)) && `${latest(r).name.en} ${latest(r).name.th}`.toLowerCase().includes(query.trim().toLowerCase()));
  const current = s.recipes.find((r) => r.id === open);
  if (current) return <Details key={current.id} r={current} onBack={() => setOpen(null)} />;
  const importCode = () => {
    const draft = decodeRecipe(code);
    if (!draft) { useUi.getState().toast(T('bk_import_bad'), 'bad'); sfx('bad'); return; }
    if (run('saveRecipe', { recipeId: null, recipe: draft }).ok) { setCode(''); sfx('great'); useUi.getState().toast(T('bk_added'), 'good'); }
  };
  return (
    <Window title={T('bk_title')} size="wide tall" foot={<button className="btn btn-main w-full" onClick={() => useUi.getState().open({ id: 'creator', recipeId: null })}>{T('bk_new')}</button>}>
      <input className="field" type="search" id="book-search" placeholder={T('inv_search')} aria-label={T('inv_search')} value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="mt-2"><Chips value={filter} onChange={setFilter} items={[{ id: 'all', label: T('bk_all') }, { id: 'fav', label: T('bk_fav'), icon: 'heart' }, { id: 'mine', label: T('bk_mine') }, { id: 'locked', label: T('bk_locked') }, ...CATEGORY_IDS.map((c) => ({ id: c, label: pickName(CATEGORIES[c].name) }))]} /></div>
      {!shown.length && <Empty>{T('bk_none')}</Empty>}
      <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-3">
        {shown.map((r) => {
          const v = latest(r);
          return (
            <li key={r.id}>
              <button className="card relative flex h-full w-full flex-col items-center gap-1 text-center transition hover:-translate-y-1" onClick={() => { sfx('tap'); setOpen(r.id); }}>
                <span className={`rounded-full bg-cream p-2 ${r.unlocked ? '' : 'opacity-40 grayscale'}`}><FoodIcon recipe={v} size={76} /></span>
                {r.favorite && <Icon id="heart" className="absolute top-3 right-3" />}{!r.unlocked && <Icon id="lock" className="absolute top-3 right-3" />}{s.signature === r.id && <Icon id="star" size={24} className="absolute top-3 left-3 text-[#f5b83d]" />}
                <span className="font-title leading-tight font-bold">{pickName(v.name)}</span>
                {r.best ? <Stars n={starsOf(r.best)} size={16} /> : <span className="text-[14px] text-soft">{r.unlocked ? T('bk_never') : T('bk_unlock', { n: r.unlockCost })}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 font-medium">{T('bk_found', { a: s.discoveries.length, b: Object.keys(DISCOVERIES).length })}</p>
      {s.discoveries.length > 0 && <p className="text-soft">{s.discoveries.map((d) => pickName(DISCOVERIES[d]!)).join(', ')}</p>}
      <form className="mt-5" onSubmit={(e) => { e.preventDefault(); importCode(); }}>
        <label htmlFor="recipe-code" className="font-medium">{T('bk_import')}</label>
        <div className="mt-1 flex gap-2"><input id="recipe-code" className="field flex-1" value={code} placeholder="LO1-…" onChange={(e) => setCode(e.target.value)} autoComplete="off" /><button className="btn" disabled={!code.trim()}>{T('bk_import_go')}</button></div>
      </form>
    </Window>
  );
}

function Details({ r, onBack }: { r: Recipe; onBack: () => void }) {
  const T = useT();
  const s = useGame((x) => x.game)!;
  const [sure, setSure] = useState(false), [code, setCode] = useState('');
  const v = latest(r), f = useMemo(() => forecast(v), [v]);
  const open = useUi.getState().open;
  const share = async () => { const c = encodeRecipe(v); if (await copyText(c)) useUi.getState().toast(T('toast_copied'), 'good'); else { setCode(c); useUi.getState().toast(T('toast_copy_failed'), 'info'); } };
  return (
    <Window title={pickName(v.name)} size="wide tall" onBack={onBack}>
      <div className="flex items-center gap-4"><FoodIcon recipe={v} size={104} /><div><p className="text-soft">{pickName(CATEGORIES[v.category].name)} · {T('bk_at', { temp: v.temp, min: v.minutes })}{r.custom && ` · ${T('bk_version', { n: v.v })}`}</p><p>{T('cr_makes', { n: f.pieces })}. {T('bk_cost', { a: f.cost, b: Math.round(f.costEach) })}</p>{r.best > 0 && <p className="flex items-center gap-2">{T('bk_best', { n: r.best })} <Stars n={starsOf(r.best)} size={16} /></p>}</div></div>
      {!r.unlocked && <button className="btn btn-main mt-3 w-full" disabled={s.recipePoints < r.unlockCost} onClick={() => { if (run('unlockRecipe', { id: r.id }).ok) sfx('great'); }}>{T('bk_unlock', { n: r.unlockCost })}</button>}
      {r.unlocked && <div className="mt-3 flex flex-wrap gap-2">
        <button className="chip" aria-pressed={r.favorite} onClick={() => { sfx('tap'); run('favorite', { id: r.id }); }}><Icon id="heart" size={18} />{T('bk_favorite')}</button>
        <button className="chip" aria-pressed={s.signature === r.id} onClick={() => { sfx('tap'); run('signature', { id: r.id }); }}>{s.signature === r.id ? T('bk_is_signature') : T('bk_signature')}</button>
      </div>}
      <h3 className="mt-4 text-[18px]">{T('bk_ingredients')}</h3>
      <ul className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1.5">{[...v.ingredients, ...v.toppings].map((l, i) => <li key={`${l.id}${i}`} className="flex items-center gap-2"><IngredientIcon id={l.id} size={30} /><span className="min-w-0 flex-1">{pickName(ingredient(l.id).name)}</span><span className="text-soft tabular-nums">{amount(l.id, l.qty)}</span></li>)}</ul>
      <h3 className="mt-4 text-[18px]">{T('bk_steps')}</h3>
      <p>{v.stages.map((x) => (x === 'bake' ? `${T(stageKey(x, v.category))} (${T('bk_at', { temp: v.temp, min: v.minutes })})` : T(stageKey(x)))).join(' → ')}</p>
      <h3 className="mt-4 mb-1 text-[18px]">{T('bk_expect')}</h3>
      <div className="card"><QualityBars q={f.quality} /></div>
      {r.history.length > 0 && <><h3 className="mt-4 text-[18px]">{T('bk_history')}</h3><div className="mt-1 flex h-24 items-end gap-1.5">{r.history.map((h, i) => <div key={i} className="flex h-full flex-1 flex-col justify-end text-center text-[13px]"><span>{h.overall}</span><div className="rounded-t-lg" style={{ height: `${h.overall * 0.7}%`, background: h.overall >= 74 ? '#6db892' : h.overall >= 50 ? '#f0b442' : '#e0637a' }} /></div>)}</div></>}
      <div className="mt-5 flex flex-wrap gap-2">
        {r.custom ? <button className="btn btn-mint" onClick={() => open({ id: 'creator', recipeId: r.id })}><Icon id="pencil" />{T('bk_edit')}</button> : r.unlocked && <button className="btn btn-mint" onClick={() => open({ id: 'creator', recipeId: `copy:${r.id}` })}><Icon id="pencil" />{T('bk_dup')}</button>}
        {r.custom && <button className="btn" onClick={() => open({ id: 'creator', recipeId: `copy:${r.id}` })}>{T('bk_dup')}</button>}
        {r.unlocked && <button className="btn" onClick={() => void share()}>{T('bk_share')}</button>}
        {r.custom && <button className="btn" onClick={() => { if (!sure) { setSure(true); return; } if (run('deleteRecipe', { id: r.id }).ok) onBack(); else setSure(false); }}>{sure ? T('bk_delete_sure') : T('bk_delete')}</button>}
      </div>
      {code && <textarea readOnly className="field mt-2 text-[14px]" rows={3} value={code} onFocus={(e) => e.target.select()} />}
    </Window>
  );
}

const blank = (category: Category): RecipeDraft => ({ name: { en: '', th: '' }, category, base: CATEGORIES[category].bases[0]!, ingredients: [{ id: 'flour', qty: 200 }, { id: 'butter', qty: 110 }, { id: 'sugar', qty: 90 }], toppings: [], temp: CATEGORIES[category].temp, minutes: CATEGORIES[category].minutes, stages: CATEGORIES[category].stages.filter((x) => x !== 'decorate') });
const GROUPS: IngredientGroup[] = ['flour', 'sweetener', 'dairy', 'egg', 'fruit', 'chocolate', 'flavoring', 'nut', 'special', 'topping'];

export function CreatorWindow({ win }: { win: Win }) {
  const T = useT();
  const s = useGame((x) => x.game)!;
  const source = s.recipes.find((r) => r.id === (win.recipeId ?? '').replace('copy:', ''));
  const editing = source && !win.recipeId!.startsWith('copy:') ? source : null;
  const [d, setD] = useState<RecipeDraft>(() => { if (!source) return blank('cookie'); const { v: _v, ...rest } = latest(source); return editing ? rest : { ...rest, name: { en: '', th: '' } }; });
  const [adding, setAdding] = useState<'ingredients' | 'toppings' | null>(null), [group, setGroup] = useState<IngredientGroup>('flour'), [tried, setTried] = useState(false);
  const f = useMemo(() => forecast(d), [d]), issues = useMemo(() => validateRecipe(d), [d]);
  const errors = issues.filter((i) => i.level === 'error'), rule = CATEGORIES[d.category], m = mixture(d.ingredients);
  const set = (p: Partial<RecipeDraft>) => setD((x) => ({ ...x, ...p }));
  const setLine = (key: 'ingredients' | 'toppings', id: string, qty: number) => set({ [key]: d[key].map((l) => (l.id === id ? { ...l, qty } : l)) });
  const setStage = (x: Stage, on: boolean) => set({ stages: STAGE_ORDER.filter((y) => (y === x ? on : d.stages.includes(y))) });
  const category = (c: Category) => { const r = CATEGORIES[c]; set({ category: c, base: r.bases[0]!, temp: r.temp, minutes: r.minutes, stages: r.stages.filter((x) => x !== 'decorate' || d.toppings.length > 0) }); };
  const add = (id: string) => {
    const i = ingredient(id), key = adding!;
    const qty = i.unit === 'pc' ? 1 : key === 'toppings' ? 30 : i.group === 'flavoring' || i.leaven || id === 'chili' ? Math.max(i.step, i.leaven ? 5 : 4) : 50;
    sfx('pick');
    set({ [key]: [...d[key], { id, qty }], ...(key === 'toppings' ? { stages: STAGE_ORDER.filter((x) => d.stages.includes(x) || x === 'decorate') } : {}) });
    setAdding(null);
  };
  const remove = (key: 'ingredients' | 'toppings', id: string) => { sfx('tap'); const next = d[key].filter((l) => l.id !== id); set({ [key]: next, ...(key === 'toppings' && !next.length ? { stages: d.stages.filter((x) => x !== 'decorate') } : {}) }); };
  const saveIt = () => {
    if (errors.length) { setTried(true); sfx('bad'); return; }
    if (run('saveRecipe', { recipeId: editing?.id ?? null, recipe: d }).ok) { sfx('great'); useUi.getState().toast(T('cr_saved'), 'good'); useUi.getState().open({ id: 'book', recipeId: editing?.id ?? useGame.getState().game!.recipes.at(-1)!.id }); }
  };
  if (adding) {
    const used = new Set(d[adding].map((l) => l.id));
    const groups = GROUPS.filter((g) => INGREDIENTS.some((i) => i.group === g && (adding === 'ingredients' ? g !== 'topping' : canTop(i))));
    const g = groups.includes(group) ? group : groups[0]!;
    return (
      <Window title={T(adding === 'toppings' ? 'cr_add_top' : 'cr_add')} size="wide tall" onBack={() => setAdding(null)}>
        <Chips value={g} onChange={setGroup} items={groups.map((x) => ({ id: x, label: T(`g_${x}` as Key) }))} />
        <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-2.5">{INGREDIENTS.filter((i) => i.group === g && (adding === 'ingredients' || canTop(i))).map((i) => <li key={i.id}><button className="card flex h-full w-full flex-col items-center gap-1 text-center disabled:opacity-40" disabled={used.has(i.id)} onClick={() => add(i.id)}><IngredientIcon id={i.id} size={48} />{pickName(i.name)}</button></li>)}</ul>
      </Window>
    );
  }
  const LineRow = (l: RecipeLine, k: 'ingredients' | 'toppings') => {
    const i = ingredient(l.id), step = i.step, top = i.unit === 'pc' ? 8 : i.group === 'flour' ? 500 : i.group === 'flavoring' || i.leaven > 0 || l.id === 'chili' ? (l.id === 'pandan' ? 120 : 30) : 300;
    return (
      <li key={k + l.id} className="flex items-center gap-2.5"><IngredientIcon id={l.id} size={34} />
        <div className="min-w-0 flex-1"><div className="flex justify-between gap-2 text-[15px]"><span className="font-medium">{pickName(i.name)}</span><span className="tabular-nums">{amount(l.id, l.qty)}</span></div><Slider label={pickName(i.name)} min={step} max={Math.max(top, l.qty)} step={step} value={l.qty} onChange={(n) => setLine(k, l.id, n)} /></div>
        <button className="round !size-10" aria-label={T('cr_remove', { name: pickName(i.name) })} onClick={() => remove(k, l.id)}><Icon id="close" size={16} /></button></li>
    );
  };
  return (
    <Window title={T(editing ? 'cr_title_edit' : 'cr_title_new')} size="wide tall" onBack={() => useUi.getState().open({ id: 'book', ...(source ? { recipeId: source.id } : {}) })}
      foot={<div className="flex items-center gap-4"><FoodIcon recipe={d} size={56} /><div className="min-w-0 flex-1 leading-tight"><Stars n={f.quality.stars} size={18} /><p className="mt-1 flex flex-wrap gap-x-3 text-[15px]"><span>{T('cr_makes', { n: f.pieces })}</span><span>{T('cr_cost', { n: Math.max(1, Math.round(f.costEach)) })}</span><span>{T('cr_price', { n: f.price })}</span></p></div><button className="btn btn-main" onClick={saveIt}>{editing ? T('cr_save_v', { n: latest(editing).v + 1 }) : T('cr_save')}</button></div>}>
      <label htmlFor="recipe-name" className="font-medium">{T('cr_name')}</label>
      <input id="recipe-name" className="field mt-1" maxLength={32} placeholder={T('cr_name_ph')} value={d.name.en || d.name.th} onChange={(e) => set({ name: { en: e.target.value, th: e.target.value } })} autoComplete="off" />
      <p className="mt-3 font-medium">{T('cr_kind')}</p>
      <div className="scroll-x">{CATEGORY_IDS.map((c) => <button key={c} className="chip !pl-2" aria-pressed={d.category === c} onClick={() => { sfx('tap'); category(c); }}><FoodIcon recipe={{ ...d, category: c }} size={30} />{pickName(CATEGORIES[c].name)}</button>)}</div>
      {rule.bases.length > 1 && <><p className="mt-2 font-medium">{T('cr_base')}</p><Chips value={d.base} onChange={(base) => set({ base })} items={rule.bases.map((b) => ({ id: b, label: T(`base_${b}` as Key) }))} /></>}

      <div className="card mt-3">
        <div className="flex items-center justify-between"><h3 className="text-[18px]">{T('cr_in')}</h3><button className="btn btn-small btn-mint" onClick={() => setAdding('ingredients')}><Icon id="plus" size={16} />{T('cr_add')}</button></div>
        <ul className="mt-1 grid gap-0.5">{d.ingredients.map((l) => LineRow(l, 'ingredients'))}</ul>
      </div>
      <div className="card mt-3">
        <h3 className="text-[18px]">{T('cr_balance')}</h3><p className="text-[15px] text-soft">{T('cr_balance_help')}</p>
        <div className="mt-2 grid gap-2">{(['flour', 'sugar', 'fat', 'water', 'leaven'] as const).map((k) => {
          const b = rule[k], max = k === 'leaven' ? 0.03 : 0.7, lo = Math.max(0, b.ideal - b.tol * 0.8), hi = b.ideal + b.tol * 0.8, x = m[k];
          return <div key={k} className="grid grid-cols-[74px_1fr] items-center gap-2 text-[15px]"><span>{T(`bal_${k}` as Key)}</span><div className="relative h-4 rounded-full bg-[#f5e4d0]"><div className="absolute inset-y-0 rounded-full bg-[#a9dcc0]" style={{ left: `${(lo / max) * 100}%`, width: `${((hi - lo) / max) * 100}%` }} /><div className="absolute -inset-y-1 w-2.5 -translate-x-1/2 rounded-full border-2 border-white transition-[left]" style={{ left: `${Math.min(98, (x / max) * 100)}%`, background: band(x, b) > 0.75 ? '#2f7359' : '#cf4562' }} /></div></div>;
        })}</div>
      </div>
      <div className="card mt-3">
        <div className="flex items-center justify-between"><h3 className="text-[18px]">{T('cr_top')}</h3><button className="btn btn-small btn-mint" disabled={d.toppings.length >= 4} onClick={() => setAdding('toppings')}><Icon id="plus" size={16} />{T('cr_add_top')}</button></div>
        <ul className="mt-1 grid gap-0.5">{d.toppings.map((l) => LineRow(l, 'toppings'))}</ul>
      </div>
      <div className="card mt-3">
        <h3 className="text-[18px]">{pickName(MACHINE_NAMES[cookerOf(d.category)])}</h3>
        <div className="grid gap-x-6 sm:grid-cols-2">
          <div><div className="flex justify-between"><span>{T('cr_temp')}</span><span className="tabular-nums">{d.temp}°C</span></div><Slider label={T('cr_temp')} min={100} max={260} step={5} value={d.temp} onChange={(temp) => set({ temp })} /></div>
          <div><div className="flex justify-between"><span>{T('cr_time')}</span><span className="tabular-nums">{T('oven_min', { n: d.minutes })}</span></div><Slider label={T('cr_time')} min={3} max={90} step={1} value={d.minutes} onChange={(minutes) => set({ minutes })} /></div>
        </div>
        <h3 className="mt-2 text-[18px]">{T('cr_steps')}</h3>
        <div className="mt-1 flex flex-wrap gap-2">{STAGE_ORDER.map((x) => { const fixed = ['measure', 'mix', 'bake'].includes(x); return <button key={x} className="chip !bg-cream aria-pressed:!bg-mintdeep disabled:opacity-100" aria-pressed={d.stages.includes(x)} disabled={fixed} onClick={() => { sfx('tap'); setStage(x, !d.stages.includes(x)); }}>{d.stages.includes(x) && <Icon id="check" size={15} />}{T(stageKey(x, d.category))}</button>; })}</div>
      </div>
      <div className="card mt-3"><h3 className="mb-1 text-[18px]">{T('cr_forecast')}</h3><QualityBars q={f.quality} />{f.quality.notes.length > 0 && <div className="mt-3"><Notes notes={f.quality.notes} /></div>}</div>
      {(tried ? issues : issues.filter((i) => i.code !== 'no_name')).length > 0 && <ul className="card mt-3 grid gap-1.5 !bg-blush">{(tried ? issues : issues.filter((i) => i.code !== 'no_name')).map((i) => <li key={i.code + (i.id ?? '')} className="flex gap-2"><Icon id={i.level === 'error' ? 'warn' : 'spark'} />{errorText(i.code, i.id)}</li>)}</ul>}
    </Window>
  );
}
