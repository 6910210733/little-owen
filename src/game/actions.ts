import { claimedBy, inHands, isActive, stageOf } from '../core/game';
import { caseOf, cookerOf, HELPERS, MACHINE_NAMES, type MachineId } from '../core/data/machines';
import { versionOf } from '../core/recipe';
import type { GameState, Stage, Work } from '../core/schema';
import { nameOf, run } from '../store/game';
import { me, useNet } from '../store/net';
import { useUi } from '../store/ui';
import { pickName, t, type Key } from '../i18n';
import { sfx } from '../audio/audio';
import { benchOf, DECOR_SPOTS, PREP_SPOTS, type StationId } from './layout';
import { playOnce, rt } from './runtime';
import { timers } from './timers';

export interface Action { key: Key; vars?: Record<string, string | number>; run: () => void }
const open = useUi.getState().open;

const pickUp = (workId: string) => { if (run('moveWork', { workId, to: 'hands' }).ok) { playOnce('pickup', 0.45); sfx('pick'); } };
/** Doors drop, lids lift and baskets rise before it's in your hands. */
export const takeOut = (s: GameState, id: string, done: () => void) => {
  const w = s.work.find((x) => x.id === id);
  if (w?.loc.startsWith('oven')) { if (!rt.oven.take) { rt.oven.take = { id, done }; playOnce('bake', 0.9); } } else if (!rt.machine.take) { rt.machine.take = { id, done, left: 0.55 }; playOnce('bake', 0.7); sfx('pick'); }
};
type Spot = 'prep' | 'decor';
const spotsOf = (kind: Spot) => (kind === 'prep' ? PREP_SPOTS : DECOR_SPOTS);
/** The free place closest to you, or null when they're all taken. */
export function freeSpotNear(s: GameState, kind: Spot, only: (i: number) => boolean = () => true): number | null {
  const at = rt.workAt ?? rt.player;
  const free = spotsOf(kind).map((p, i) => ({ i, d: Math.hypot(p.x - at.x, p.z - at.z) })).filter(({ i }) => only(i) && !s.work.some((w) => w.loc === `${kind}:${i}`) && !claimedBy(s, `${kind}:${i}`, me()));
  return free.sort((a, b) => a.d - b.d)[0]?.i ?? null;
}
const putDown = (workId: string, to: MachineId | Spot, spot?: number | null) => {
  const ok = run('moveWork', { workId, to, ...(typeof spot === 'number' ? { spot } : {}) }).ok;
  if (ok) { playOnce('putdown', 0.45); sfx(to === 'fryer' || to === 'waffle' ? 'sizzle' : to === 'mixer' || to === 'sheeter' ? 'motor' : 'put'); }
  return ok;
};
const categoryOf = (s: GameState, w: Work) => versionOf(s.recipes.find((r) => r.id === w.recipeId)!, w.v).category;
const spotOf = (w: Work) => Number(w.loc.split(':')[1]);
const near = (kind: Spot) => (a: Work, b: Work) => { const d = (w: Work) => Math.hypot(spotsOf(kind)[spotOf(w)]!.x - rt.player.x, 0); return d(a) - d(b); };
const making = (st: string | null) => ['mix', 'knead', 'shape'].includes(st ?? '');

/** What E (or the round button on a phone) does at each place, given what's going on. */
export function actionFor(id: StationId, s: GameState): Action {
  const held = inHands(s, me());
  const stage = held ? stageOf(s, held) : null;
  const name = held ? nameOf(s, held.recipeId, held.v) : '';
  switch (id) {
    case 'prep': case 'prep2': {
      const here = (i: number) => benchOf(i) === id;
      // Whatever a friend is busy with is theirs. Otherwise your own bowl first, then the nearest one left behind.
      const table = s.work.filter((x) => x.loc.startsWith('prep') && here(spotOf(x)) && !claimedBy(s, x.loc, me())).sort(near('prep'));
      const w = table.find((x) => x.by === me()) ?? table.find((x) => !friendAt(x.by));
      if (w && making(stageOf(s, w))) return { key: 'act_continue', run: () => open({ id: 'prep', workId: w.id }) };
      if (w && !held) return { key: 'act_pickup', vars: { name: nameOf(s, w.recipeId, w.v) }, run: () => pickUp(w.id) };
      if (held && making(stage)) return { key: 'act_putdown', vars: { name }, run: () => { putDown(held.id, 'prep', freeSpotNear(s, 'prep', here)); } };
      return { key: 'act_bake', run: () => open({ id: 'prep' }) };
    }
    case 'oven': case 'fryer': case 'waffle': case 'steamer': case 'mixer': case 'sheeter': {
      const look = () => open(id === 'oven' ? { id: 'oven' } : { id: 'machine', app: id }), what = pickName(MACHINE_NAMES[id]);
      if (held) {
        const fits = id === 'mixer' || id === 'sheeter' ? HELPERS[id].stages.includes(stage as Stage) : stage === 'bake' && cookerOf(categoryOf(s, held)) === id;
        if (fits) return { key: id === 'oven' ? 'act_oven_in' : 'act_machine_in', vars: { name, machine: what }, run: () => { if (putDown(held.id, id)) look(); } };
        if (stage === 'bake' && id !== 'mixer' && id !== 'sheeter') { const right = pickName(MACHINE_NAMES[cookerOf(categoryOf(s, held))]); return { key: 'act_machine', vars: { machine: what }, run: () => useUi.getState().toast(t('tip_other_machine', { name, machine: right }), 'info') }; }
      }
      const done = timers(s).filter((x) => x.at === id && x.ready);
      if (!held && done.length === 1) { const w = done[0]!.work; return { key: 'act_oven_out', vars: { name: nameOf(s, w.recipeId, w.v) }, run: () => takeOut(s, w.id, () => pickUp(w.id)) }; }
      return { key: id === 'oven' ? 'act_oven' : 'act_machine', vars: { machine: what }, run: look };
    }
    case 'decor': {
      const w = s.work.filter((x) => x.loc.startsWith('decor') && !claimedBy(s, x.loc, me())).sort(near('decor'))[0];
      if (held && (stage === 'decorate' || stage === 'done')) return { key: stage === 'done' ? 'act_redecorate' : 'act_decorate', run: () => { if (putDown(held.id, 'decor', freeSpotNear(s, 'decor'))) open({ id: 'decorate', workId: held.id }); } };
      if (w) return ['decorate', 'done'].includes(stageOf(s, w)) ? { key: 'act_decorate', run: () => open({ id: 'decorate', workId: w.id }) } : { key: 'act_pickup', vars: { name: nameOf(s, w.recipeId, w.v) }, run: () => pickUp(w.id) };
      return { key: 'act_decor_none', run: () => useUi.getState().toast(t('tip_decor'), 'info') };
    }
    case 'display': case 'cakes': {
      const mine = held && (stage === 'done' || stage === 'decorate') ? caseOf(categoryOf(s, held)) : null;
      if (held && mine === id) return stage === 'done'
        ? { key: id === 'cakes' ? 'act_stock_cold' : 'act_stock', vars: { name }, run: () => open({ id: 'stock', workId: held.id }) }
        : { key: 'act_stock_plain', vars: { name }, run: () => { run('leavePlain', { workId: held.id }); } };
      if (mine) return { key: id === 'cakes' ? 'act_cakes' : 'act_display', run: () => useUi.getState().toast(t(mine === 'cakes' ? 'tip_cold' : 'tip_warm', { name }), 'info') };
      return { key: id === 'cakes' ? 'act_cakes' : 'act_display', run: () => open({ id: 'display', app: id }) };
    }
    case 'counter': {
      const ready = s.orders.filter((o) => o.status === 'ready').sort((a, b) => b.waited / b.patience - a.waited / a.patience)[0];
      if (ready) return { key: 'act_serve', run: () => { if (run('serveOrder', { id: ready.id }).ok) playOnce('happy', 0.9); } };
      if (s.orders.some((o) => o.status === 'pending')) return { key: 'act_request', run: () => open({ id: 'orders' }) };
      return { key: s.orders.some(isActive) ? 'act_orders_waiting' : 'act_orders', run: () => open({ id: 'orders' }) };
    }
    case 'fridge': case 'pantry': return { key: 'act_storage', run: () => open({ id: 'inventory' }) };
    case 'recipes': return { key: 'act_recipes', run: () => open({ id: 'book' }) };
    case 'computer': return { key: 'act_computer', run: () => open({ id: 'computer' }) };
    case 'market': return { key: 'act_market', run: () => open({ id: 'market' }) };
    case 'bin': return held ? { key: 'act_bin', vars: { name }, run: () => open({ id: 'bin', workId: held.id }) } : { key: 'act_bin_none', run: () => sfx('tap') };
    case 'sign':
      if (s.phase === 'prep') return { key: 'act_open', run: () => { if (run('openShop', {}).ok) { sfx('bell'); useUi.getState().toast(t('toast_open'), 'good'); } } };
      if (s.phase === 'closed') return { key: 'act_nextday', run: () => open({ id: 'report' }) };
      return { key: 'act_close', run: () => open({ id: 'close' }) };
  }
}
/** The next useful thing to do, for the hint line and the arrow. */
const friendAt = (by: string) => by !== me() && useNet.getState().friends.some((f) => f.id === by && f.here);

export function nextHint(s: GameState, who: string = me()): { key: Key; at: StationId } | null {
  const held = inHands(s, who);
  if (held) {
    const st = stageOf(s, held);
    if (st === 'bake') { const at = cookerOf(categoryOf(s, held)); return at === 'oven' ? { key: 'hint_oven', at } : { key: `hint_${at}`, at }; }
    if (making(st)) return { key: 'hint_bench', at: rt.player.x > -1.75 ? 'prep2' : 'prep' };
    if (st === 'decorate') return { key: 'hint_decor', at: 'decor' };
    if (st === 'done') return caseOf(categoryOf(s, held)) === 'cakes' ? { key: 'hint_stock_cold', at: 'cakes' } : { key: 'hint_stock', at: 'display' };
  }
  const list = timers(s), hot = list.find((x) => x.kind === 'cook' && x.ready);
  if (hot?.hot) return { key: 'hint_takeout', at: hot.at };
  if (s.orders.some((o) => o.status === 'ready')) return { key: 'hint_serve', at: 'counter' };
  if (hot) return { key: 'hint_takeout', at: hot.at };
  const helped = list.find((x) => x.kind === 'help' && x.ready);
  if (helped) return { key: 'hint_machine', at: helped.at };
  if (s.orders.some((o) => o.status === 'pending')) return { key: 'hint_request', at: 'counter' };
  const half = s.work.find((w) => w.loc.startsWith('prep') && w.by === who && !claimedBy(s, w.loc, who));
  if (half) return { key: 'hint_prep_back', at: benchOf(spotOf(half)) };
  if (s.tutorialDone) return null;
  if (list.length) return { key: 'hint_wait', at: list[0]!.at };
  const start = { at: 'prep2' as StationId };
  if (s.phase === 'prep' && !s.display.length) return { key: 'hint_first', ...start };
  if (s.phase === 'prep') return { key: 'hint_open', at: 'sign' };
  if (s.phase === 'closed') return { key: 'hint_next', at: 'sign' };
  if (!s.display.length) return { key: 'hint_restock', ...start };
  if (!s.recipes.some((r) => r.custom) && s.today.served >= 2) return { key: 'hint_invent', at: 'recipes' };
  return null;
}
