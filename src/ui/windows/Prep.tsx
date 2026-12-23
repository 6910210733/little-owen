import { useEffect, useRef, useState, type PointerEvent as Press } from 'react';
import { missingFor, stageOf, stockOf } from '../../core/game';
import { batchSize } from '../../core/baking';
import { mixSpeed } from '../../core/data/equipment';
import { ingredient } from '../../core/data/ingredients';
import { clamp, rng } from '../../core/rng';
import { latest, versionOf } from '../../core/recipe';
import { MACHINE_NAMES, type HelperId } from '../../core/data/machines';
import type { GameState, RecipeVersion, Stage } from '../../core/schema';
import { sfx } from '../../audio/audio';
import { rt, type Cook } from '../../game/runtime';
import { COOK_Z, PREP_SPOTS } from '../../game/layout';
import { freeSpotNear } from '../../game/actions';
import { me, useNet } from '../../store/net';
import { pickName, stageKey, useT } from '../../i18n';
import { run, useGame } from '../../store/game';
import { useUi, type Win } from '../../store/ui';
import { FoodIcon, Icon, IngredientIcon, Stars } from '../icons';
import { amount, Upgrade, useFrameLoop, useHold, Window } from '../kit';

const tag = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0');
const HAND: Stage[] = ['mix', 'knead', 'shape'];

export function PrepWindow({ win }: { win: Win }) {
  const T = useT();
  const s = useGame((x) => x.game)!, my = useNet((n) => n.me);
  const [picked, setPicked] = useState<string | null>(win.recipeId ?? null);
  // What's been poured so far lives here, so nothing on the network can empty the bowl.
  const [got, setGot] = useState<Record<string, number>>({});
  // The bowl has a name you gave it, so this is always yours and never a friend's.
  const work = s.work.find((w) => w.id === win.workId);
  const stage = work ? stageOf(s, work) : null;
  const recipe = work ? versionOf(s.recipes.find((r) => r.id === work.recipeId)!, work.v) : picked ? latest(s.recipes.find((r) => r.id === picked)!) : null;
  const cooking = !!recipe && (!stage || HAND.includes(stage as Stage));
  const mode: Cook['mode'] = stage === 'mix' || stage === 'knead' || stage === 'shape' ? stage : 'measure';
  const mine = s.claims[my]?.startsWith('prep:') ? Number(s.claims[my]!.slice(5)) : null;
  const wanted = work?.loc.startsWith('prep:') ? Number(work.loc.slice(5)) : null;
  // Keep a place while you work. If a friend got there first, you're moved to the next free one with everything in your bowl.
  const spot = wanted ?? mine;
  useEffect(() => {
    if (!cooking || (mine !== null && (wanted === null || wanted === mine))) return;
    const free = wanted ?? freeSpotNear(s, 'prep');
    if (free === null) { useUi.getState().toast(T('err_table_busy'), 'bad'); setPicked(null); return; }
    run('claimSpot', { kind: 'prep', spot: free });
  }, [cooking, mine, wanted]); // eslint-disable-line react-hooks/exhaustive-deps
  const recipeId = work?.recipeId ?? picked, v = recipe?.v;
  useEffect(() => {
    if (!cooking || !recipe || !recipeId || spot === null) { rt.activity = null; rt.workAt = null; rt.cook = null; return; }
    rt.activity = mode === 'measure' ? 'bake' : mode === 'mix' ? 'mix' : 'knead';
    rt.cook = { mode, spot, recipeId, v: recipe.v, lines: recipe.ingredients, amounts: work ? { ...work.measured } : got, pouring: null, angle: 0, progress: 0, ring: null, squash: 0, size: 0.42, target: 0.95, wide: ['bread', 'pastry', 'fried'].includes(recipe.category) ? 1.35 : 1 };
  }, [cooking, mode, spot === null, recipeId, v]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (spot === null || !cooking) return;
    rt.workAt = { x: PREP_SPOTS[spot]!.x, z: COOK_Z, face: 0, y: 0.26 };
    if (rt.cook) rt.cook.spot = spot;
  }, [spot, cooking]);
  useEffect(() => () => { rt.activity = null; rt.workAt = null; rt.cook = null; if (useGame.getState().game?.claims[me()]?.startsWith('prep:')) run('releaseSpot', {}); }, []);

  const done = (st: 'mix' | 'knead' | 'shape', score: number) => {
    if (!work || !run('completeStage', { workId: work.id, stage: st, score }).ok) return;
    const now = useGame.getState().game!;
    const w = now.work.find((x) => x.id === work.id);
    if (w && !HAND.includes(stageOf(now, w) as Stage) && useUi.getState().win?.id === 'prep') { sfx('good'); useUi.getState().open(null); }
  };
  if (!recipe) return <PickRecipe onPick={(id) => { setGot({}); setPicked(id); }} />;
  const title = pickName(recipe.name);
  const prepStages = recipe.stages.filter((x) => ['measure', 'mix', 'knead', 'shape'].includes(x));
  const at = stage && stage !== 'done' ? stage : 'measure';
  return (
    <Window size="low" title={title} onBack={work ? undefined : () => setPicked(null)}>
      <ol className="mb-3 flex gap-2">
        {prepStages.map((x) => <li key={x} className={`flex-1 rounded-full py-1 text-center text-[15px] ${x === at ? 'bg-butter font-medium' : prepStages.indexOf(x) < prepStages.indexOf(at) ? 'bg-mint' : 'bg-white text-soft'}`}>{T(stageKey(x))}</li>)}
      </ol>
      {!work && picked && <Measure recipe={recipe} got={got} setGot={setGot} onDone={(measured) => {
        const name = tag();
        if (run('startWork', { recipeId: picked, measured, tag: name, ...(spot === null ? {} : { spot }) }).ok) { sfx('good'); useUi.getState().open({ id: 'prep', workId: `w-${name}` }); }
      }} />}
      {work && stage === 'mix' && <Mix key="mix" onDone={(x) => done('mix', x)} />}
      {work && stage === 'knead' && <Knead key="knead" onDone={(x) => done('knead', x)} />}
      {work && stage === 'shape' && <Shape key="shape" onDone={(x) => done('shape', x)} />}
      {work && HAND.includes(stage as Stage) && <ByMachine s={s} workId={work.id} id={stage === 'shape' ? 'sheeter' : 'mixer'} />}
    </Window>
  );
}

/** Hand the bowl to a machine and get on with something else. */
function ByMachine({ s, workId, id }: { s: GameState; workId: string; id: HelperId }) {
  const T = useT(), busy = s.work.some((w) => w.loc === `${id}:0`), machine = pickName(MACHINE_NAMES[id]);
  const go = () => { if (run('moveWork', { workId, to: id }).ok) { sfx('motor'); useUi.getState().toast(T('mc_started', { machine }), 'info'); useUi.getState().open(null); } };
  return <button className="btn btn-mint relative z-[26] mx-auto mt-3 flex w-full max-w-80 items-center justify-center gap-2" disabled={busy} onClick={go}><Icon id="gear" size={22} />{T(busy ? 'mc_busy' : 'mc_run', { machine })}</button>;
}

function PickRecipe({ onPick }: { onPick: (id: string) => void }) {
  const T = useT();
  const s = useGame((x) => x.game)!;
  const list = s.recipes.filter((r) => r.unlocked).map((r) => ({ r, v: latest(r), missing: missingFor(s, latest(r)) })).sort((a, b) => Number(a.missing.length > 0) - Number(b.missing.length > 0) || Number(b.r.favorite) - Number(a.r.favorite));
  return (
    <Window title={T('prep_pick')}>
      {list.every((x) => x.missing.length) && <p className="card mb-3 !bg-blush">{T('prep_none')}</p>}
      <ul className="grid gap-2.5">
        {list.map(({ r, v, missing }) => (
          <li key={r.id}>
            <button className="card flex w-full items-center gap-3 text-left transition hover:-translate-y-0.5 disabled:opacity-60 disabled:hover:translate-y-0" disabled={missing.length > 0} onClick={() => { sfx('tap'); onPick(r.id); }}>
              <FoodIcon recipe={v} size={58} />
              <span className="min-w-0 flex-1"><span className="block text-[17px] font-medium">{pickName(v.name)}</span>
                <span className="block text-[15px] text-soft">{missing.length ? T('prep_missing', { names: missing.map((m) => pickName(ingredient(m.id).name)).join(', ') }) : `${T('prep_ready')} · ${T('prep_makes', { n: batchSize(v) })}`}</span></span>
              {r.best > 0 && <Stars n={r.best >= 88 ? 5 : r.best >= 74 ? 4 : r.best >= 58 ? 3 : r.best >= 38 ? 2 : 1} size={15} />}
            </button>
          </li>
        ))}
      </ul>
      <Upgrade id="mixer" />
    </Window>
  );
}

// Everything below is played in the 3D scene; the panel only holds the gauges and buttons.

/** The open part of the scene, for drawing circles and pressing dough directly. */
function ScenePad(p: { onDown?: (e: Press) => void; onMove?: (e: Press) => void; onUp?: () => void }) {
  return <div className="hold fixed inset-0 z-[25] cursor-pointer" aria-hidden="true" onPointerDown={p.onDown} onPointerMove={p.onMove} onPointerUp={p.onUp} onPointerCancel={p.onUp} />;
}

// ---- 1. Measuring: hold to pour, and what's in the bowl is what gets baked ----
type Amounts = Record<string, number>;
function Measure({ recipe, got, setGot, onDone }: { recipe: RecipeVersion; got: Amounts; setGot: (f: Amounts | ((g: Amounts) => Amounts)) => void; onDone: (m: Amounts) => void }) {
  const T = useT();
  const s = useGame((x) => x.game)!;
  const [auto, setAuto] = useState(false);
  useEffect(() => { if (rt.cook) rt.cook.amounts = got; }, [got]);
  const add = (id: string, n: number) => setGot((g) => ({ ...g, [id]: Math.min(stockOf(s, id), Math.max(0, (g[id] ?? 0) + n)) }));
  const all = recipe.ingredients.every((l) => (got[l.id] ?? 0) > 0);
  // Quick pour still pours each thing in turn, just faster and less exactly.
  const quick = () => {
    const r = rng(`${s.seed}:${s.seq}:quick`);
    const todo = recipe.ingredients.filter((l) => !got[l.id]).map((l) => { const exact = ingredient(l.id).unit === 'pc', off = (r() < 0.5 ? -1 : 1) * (0.05 + r() * 0.07); return { id: l.id, qty: Math.min(stockOf(s, l.id), exact ? l.qty : Math.max(1, Math.round(l.qty * (1 + off)))) }; });
    setAuto(true);
    todo.forEach((l, i) => { setTimeout(() => { if (!rt.cook) return; rt.cook.pouring = l.id; sfx('pour'); }, i * 330); setTimeout(() => setGot((g) => ({ ...g, [l.id]: l.qty })), i * 330 + 230); });
    setTimeout(() => { if (rt.cook) rt.cook.pouring = null; setAuto(false); }, todo.length * 330 + 60);
  };
  return (
    <>
      <p className="mb-3 text-soft">{T('measure_help')}</p>
      <div className="grid gap-2">{recipe.ingredients.map((l) => <Pour key={l.id} id={l.id} target={l.qty} got={got[l.id] ?? 0} add={(n) => add(l.id, n)} reset={() => setGot((g) => ({ ...g, [l.id]: 0 }))} />)}</div>
      <div className="sticky -bottom-5 -mx-1 mt-3 -mb-5 flex gap-3 bg-cream px-1 pt-2 pb-4"><button className="btn flex-1" disabled={auto || all} onClick={quick}>{T('measure_quick')}</button><button className="btn btn-main flex-1" disabled={!all || auto} onClick={() => onDone(got)}>{T('measure_done')}</button></div>
    </>
  );
}

function Pour({ id, target, got, add, reset }: { id: string; target: number; got: number; add: (n: number) => void; reset: () => void }) {
  const T = useT();
  const i = ingredient(id), whole = i.unit === 'pc', sound = useRef(0), sent = useRef(got);
  sent.current = got;
  const hold = useHold((dt) => {
    if (whole) return;
    if (rt.cook) rt.cook.pouring = id;
    // Slows as it nears the line, so stopping on it is a matter of feel rather than luck.
    const left = Math.abs(target - sent.current) / target;
    add((target / 1.5) * (0.16 + 0.84 * clamp(left / 0.4)) * dt);
    if ((sound.current += dt) > 0.1) { sound.current = 0; sfx('pour'); }
  }, () => { if (rt.cook?.pouring === id) rt.cook.pouring = null; });
  const tap = () => { if (!whole) return; if (rt.cook) { rt.cook.pouring = id; setTimeout(() => { if (rt.cook?.pouring === id) rt.cook.pouring = null; }, 420); } setTimeout(() => add(1), 260); sfx('put'); };
  const ratio = got / target, good = Math.abs(ratio - 1) <= 0.05;
  return (
    <div className="flex items-center gap-2">
      <button className={`hold pour flex min-h-14 flex-1 items-center gap-2.5 rounded-2xl bg-white px-3 py-1.5 text-left transition ${hold.on ? 'scale-[.98] !bg-blush' : ''}`} {...(whole ? { onClick: tap } : hold.props)}>
        <span className={hold.on ? '-rotate-45 transition' : 'transition'}><IngredientIcon id={id} size={36} /></span>
        <span className="min-w-0 flex-1">
          <span className="flex justify-between gap-2 text-[15px]"><span className="font-medium">{pickName(i.name)}</span><span className={`tabular-nums ${good ? 'font-medium text-mintdeep' : ''}`}>{amount(id, got)} / {amount(id, target)}</span></span>
          <span className="relative mt-1 block h-3 overflow-hidden rounded-full bg-[#f5e4d0]">
            <span className="absolute inset-y-0 bg-[#a9dcc0]" style={{ left: `${(0.95 / 1.4) * 100}%`, width: `${(0.1 / 1.4) * 100}%` }} />
            <span className="absolute inset-y-[2px] left-0 rounded-full" style={{ width: `${Math.min(100, (ratio / 1.4) * 100)}%`, background: ratio > 1.05 ? '#e0637a' : good ? '#4f9f7c' : '#f0b442' }} />
          </span>
        </span>
      </button>
      <button className="round !size-10 text-soft" aria-label={T('measure_reset', { name: pickName(i.name) })} disabled={!got} onClick={() => { sfx('tap'); reset(); }}><Icon id="undo" size={18} /></button>
    </div>
  );
}

// ---- 2. Mixing: keep the whisk speed in the green ----
const LOW = 5.5, HIGH = 11;
function Mix({ onDone }: { onDone: (score: number) => void }) {
  const T = useT();
  const speedUp = mixSpeed(useGame((s) => s.game!.equipment.mixer));
  const v = useRef({ speed: 0, drag: null as number | null, moved: 0, progress: 0, good: 0, time: 0, sound: 0, ended: false });
  const [, draw] = useState(0);
  const hold = useHold((dt) => { v.current.speed += 17 * dt; });
  useFrameLoop((dt) => {
    const m = v.current, c = rt.cook;
    if (m.ended || !c || dt <= 0) return;
    if (m.drag !== null) { const now = m.moved / dt; m.speed += (Math.min(20, now) - m.speed) * Math.min(1, dt * 7); m.moved = 0; } else if (!hold.on) m.speed = Math.max(0, m.speed - (4 + m.speed * 0.75) * dt);
    m.speed = Math.min(20, m.speed);
    if (m.drag === null) c.angle += m.speed * dt;
    const right = m.speed >= LOW && m.speed <= HIGH;
    if (m.speed > 1.2) { m.time += dt; if (right) m.good += dt; if ((m.sound += dt * m.speed) > 2.2) { m.sound = 0; sfx('mix'); } }
    m.progress += dt * (right ? 0.19 : m.speed > 1.2 ? 0.07 : 0) * speedUp;
    c.progress = Math.min(1, m.progress);
    if (m.progress >= 1) { m.ended = true; onDone(clamp(0.25 + 0.8 * (m.good / Math.max(0.1, m.time)))); }
    draw((n) => n + 1);
  });
  const angleOf = (e: Press) => Math.atan2(e.clientY - rt.bowl.y, e.clientX - rt.bowl.x);
  const m = v.current;
  const say = m.speed < 1 ? '' : m.speed < LOW ? T('mix_slow') : m.speed > HIGH ? T('mix_fast') : T('mix_right');
  return (
    <div className="grid justify-items-center gap-3">
      <ScenePad onDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); m.drag = angleOf(e); }} onUp={() => { m.drag = null; }}
        onMove={(e) => { if (m.drag === null) return; const a = angleOf(e); let d = a - m.drag; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; m.moved += Math.abs(d); m.drag = a; if (rt.cook) rt.cook.angle += d; }} />
      <p className="text-center text-soft text-balance">{T('mix_drag')}</p>
      <div className="w-full max-w-80">
        <div className="relative h-6 overflow-hidden rounded-full bg-white"><div className="absolute inset-y-0 bg-[#a9dcc0]" style={{ left: `${(LOW / 18) * 100}%`, width: `${((HIGH - LOW) / 18) * 100}%` }} /><div className="absolute inset-y-0.5 w-2.5 -translate-x-1/2 rounded-full bg-straw" style={{ left: `${Math.min(98, (m.speed / 18) * 100)}%` }} /></div>
        <p className="h-8 pt-1 text-center text-[18px] font-medium">{say}</p>
        <div className="h-3 overflow-hidden rounded-full bg-white" role="progressbar" aria-valuenow={Math.round(m.progress * 100)}><div className="h-full rounded-full bg-strawlight" style={{ width: `${m.progress * 100}%` }} /></div>
      </div>
      <button className="btn btn-main hold w-full max-w-80" {...hold.props}>{T('mix_hold')}</button>
    </div>
  );
}

// ---- 3. Kneading: press on the beat ----
function Knead({ onDone }: { onDone: (score: number) => void }) {
  const T = useT();
  const TIMES = 6;
  const v = useRef({ ring: 1, hits: [] as number[], squash: 0, note: '', wait: 0.6, ended: false });
  const [, draw] = useState(0);
  const record = (score: number) => {
    const m = v.current;
    m.hits.push(score);
    m.note = score > 0.85 ? 'knead_great' : score > 0.5 ? 'knead_ok' : 'knead_miss';
    m.squash = 1; m.ring = 1; m.wait = 0.32;
    if (rt.cook) rt.cook.angle += 0.7;
    sfx(score > 0.5 ? 'splat' : 'tap');
    if (m.hits.length >= TIMES && !m.ended) { m.ended = true; setTimeout(() => onDone(clamp(m.hits.reduce((a, b) => a + b, 0) / TIMES)), 420); }
  };
  useFrameLoop((dt) => {
    const m = v.current;
    m.squash *= Math.exp(-7 * dt);
    if (!m.ended) { if (m.wait > 0) m.wait -= dt; else { m.ring -= dt * (0.62 + m.hits.length * 0.03); if (m.ring < 0.08) record(0); } }
    if (rt.cook) { rt.cook.squash = m.squash; rt.cook.ring = m.ended || m.wait > 0 ? null : m.ring; }
    draw((n) => n + 1);
  });
  const hit = () => { const m = v.current; if (m.ended || m.wait > 0) return; record(clamp(1.12 - Math.abs(m.ring - 0.35) * 5)); };
  const m = v.current;
  return (
    <div className="grid justify-items-center gap-3">
      <ScenePad onDown={hit} />
      <p className="text-center text-soft">{T('knead_help')}</p>
      <p className="h-8 text-[19px] font-medium">{m.note ? T(m.note as 'knead_ok') : ''}</p>
      <Dots n={m.hits.length} of={TIMES} scores={m.hits} />
      <button className="btn btn-main hold w-full max-w-80" onPointerDown={hit} onKeyDown={(e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) hit(); } }}>{T('knead_hit')}</button>
    </div>
  );
}
const Dots = ({ n, of, scores }: { n: number; of: number; scores: number[] }) => <div className="flex gap-2" role="img" aria-label={`${n} / ${of}`}>{Array.from({ length: of }, (_, i) => <span key={i} className="size-4 rounded-full" style={{ background: i < n ? (scores[i]! > 0.85 ? '#4f9f7c' : scores[i]! > 0.5 ? '#f0b442' : '#e0637a') : '#fff' }} />)}</div>;

// ---- 4. Shaping: press each piece out to its outline ----
function Shape({ onDone }: { onDone: (score: number) => void }) {
  const T = useT();
  const PIECES = 4;
  const v = useRef({ size: 0.42, hits: [] as number[], note: '', lock: false, target: 0.95 });
  const [, draw] = useState(0);
  const again = () => { const m = v.current; if (rt.cook) { rt.cook.size = m.size; rt.cook.target = m.target; } draw((n) => n + 1); };
  const hold = useHold((dt) => { const m = v.current; if (m.lock) return; m.size = Math.min(1.45, m.size + dt * 0.52); again(); }, () => {
    const m = v.current;
    if (m.lock || m.size < 0.5) return;
    const off = m.size - m.target, score = clamp(1.1 - Math.abs(off) * 4.2);
    m.lock = true; m.hits.push(score);
    m.note = score > 0.85 ? 'knead_great' : off > 0 ? 'shape_big' : 'shape_small';
    sfx(score > 0.6 ? 'good' : 'splat');
    again();
    setTimeout(() => {
      if (m.hits.length >= PIECES) { onDone(clamp(m.hits.reduce((a, b) => a + b, 0) / PIECES)); return; }
      m.size = 0.42; m.lock = false; m.note = ''; m.target = [0.95, 1.08, 0.84, 1][m.hits.length]!; again();
    }, 520);
  });
  const m = v.current;
  return (
    <div className="grid justify-items-center gap-3">
      <ScenePad onDown={hold.props.onPointerDown} />
      <p className="text-center text-soft">{T('shape_help')}</p>
      <p className="h-8 text-[19px] font-medium" data-size={m.size.toFixed(3)} data-target={m.target} id="dough">{m.note ? T(m.note as 'shape_big') : ''}</p>
      <Dots n={m.hits.length} of={PIECES} scores={m.hits} />
      <button className="btn btn-main hold w-full max-w-80" {...hold.props}>{T('shape_hold')}</button>
    </div>
  );
}
