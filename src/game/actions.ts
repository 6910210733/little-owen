import { inHands, isActive, stageOf, workHeatNeed } from '../core/game';
import type { GameState } from '../core/schema';
import { nameOf, run } from '../store/game';
import { me, useNet } from '../store/net';
import { useUi } from '../store/ui';
import { t, type Key } from '../i18n';
import { sfx } from '../audio/audio';
import type { StationId } from './layout';
import { playOnce, rt } from './runtime';

export interface Action { key: Key; vars?: Record<string, string | number>; run: () => void }
const open = useUi.getState().open;

const pickUp = (workId: string) => { if (run('moveWork', { workId, to: 'hands' }).ok) { playOnce('pickup', 0.45); sfx('pick'); } };
/** The door drops and the tray slides out before it's in your hands. */
export const takeOut = (id: string, done: () => void) => { if (!rt.oven.take) { rt.oven.take = { id, done }; playOnce('bake', 0.9); } };
const putDown = (workId: string, to: 'oven' | 'rack' | 'decor' | 'prep') => {
  const ok = run('moveWork', { workId, to }).ok;
  if (ok) { playOnce('putdown', 0.45); sfx('put'); }
  return ok;
};
const ovenRatio = (s: GameState, id: string) => { const w = s.work.find((x) => x.id === id)!; return w.heat / workHeatNeed(s, w); };

/** What E (or the round button on a phone) does at each place, given what's going on. */
export function actionFor(id: StationId, s: GameState): Action {
  const held = inHands(s, me());
  const stage = held ? stageOf(s, held) : null;
  const name = held ? nameOf(s, held.recipeId, held.v) : '';
  switch (id) {
    case 'prep': {
      const table = s.work.filter((x) => x.loc.startsWith('prep')), making = (x: (typeof table)[number]) => ['mix', 'knead', 'shape'].includes(stageOf(s, x));
      // Your own bowl first, then anything a friend left behind.
      const w = table.find((x) => x.by === me()) ?? table.find((x) => !friendAt(x.by));
      if (w && making(w)) return { key: 'act_continue', run: () => open({ id: 'prep', workId: w.id }) };
      if (w && !held) return { key: 'act_pickup', vars: { name: nameOf(s, w.recipeId, w.v) }, run: () => pickUp(w.id) };
      if (held && ['mix', 'knead', 'shape'].includes(String(stage))) return { key: 'act_putdown', vars: { name }, run: () => { putDown(held.id, 'prep'); } };
      return { key: 'act_bake', run: () => open({ id: 'prep' }) };
    }
    case 'oven': {
      if (held && stage === 'bake') return { key: 'act_oven_in', vars: { name }, run: () => { if (putDown(held.id, 'oven')) open({ id: 'oven' }); } };
      const inside = s.work.filter((w) => w.loc.startsWith('oven'));
      const done = inside.filter((w) => ovenRatio(s, w.id) >= 0.98);
      if (!held && done.length === 1) return { key: 'act_oven_out', vars: { name: nameOf(s, done[0]!.recipeId, done[0]!.v) }, run: () => takeOut(done[0]!.id, () => pickUp(done[0]!.id)) };
      return { key: 'act_oven', run: () => open({ id: 'oven' }) };
    }
    case 'rack': {
      if (held && stage === 'cool') return { key: 'act_rack_in', vars: { name }, run: () => { putDown(held.id, 'rack'); } };
      const on = s.work.filter((w) => w.loc.startsWith('rack')).sort((a, b) => b.coolMin - a.coolMin);
      if (!held && on[0]) { const w = on[0]; return { key: w.coolMin >= 8 ? 'act_rack_out' : 'act_rack_early', vars: { name: nameOf(s, w.recipeId, w.v) }, run: () => pickUp(w.id) }; }
      return { key: 'act_rack_none', run: () => useUi.getState().toast(t('tip_rack'), 'info') };
    }
    case 'decor': {
      const w = s.work.find((x) => x.loc === 'decor');
      if (w) return ['decorate', 'done'].includes(stageOf(s, w)) ? { key: 'act_decorate', run: () => open({ id: 'decorate', workId: w.id }) } : { key: 'act_pickup', vars: { name: nameOf(s, w.recipeId, w.v) }, run: () => pickUp(w.id) };
      if (held && (stage === 'decorate' || stage === 'done')) return { key: stage === 'done' ? 'act_redecorate' : 'act_decorate', run: () => { if (putDown(held.id, 'decor')) open({ id: 'decorate', workId: held.id }); } };
      return { key: 'act_decor_none', run: () => useUi.getState().toast(t('tip_decor'), 'info') };
    }
    case 'display':
      if (held && stage === 'done') return { key: 'act_stock', vars: { name }, run: () => open({ id: 'stock', workId: held.id }) };
      return { key: 'act_display', run: () => open({ id: 'display' }) };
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
    if (st === 'bake') return { key: 'hint_oven', at: 'oven' };
    if (st === 'cool') return { key: 'hint_rack', at: 'rack' };
    if (st === 'decorate') return { key: 'hint_decor', at: 'decor' };
    if (st === 'done') return { key: 'hint_stock', at: 'display' };
  }
  if (s.orders.some((o) => o.status === 'ready')) return { key: 'hint_serve', at: 'counter' };
  const hot = s.work.find((w) => w.loc.startsWith('oven') && ovenRatio(s, w.id) >= 0.98);
  if (hot) return { key: 'hint_takeout', at: 'oven' };
  if (s.orders.some((o) => o.status === 'pending')) return { key: 'hint_request', at: 'counter' };
  const cooled = s.work.find((w) => w.loc.startsWith('rack') && w.coolMin >= 8);
  if (cooled) return { key: 'hint_cooled', at: 'rack' };
  const half = s.work.find((w) => w.loc.startsWith('prep') && w.by === who);
  if (half) return { key: 'hint_prep_back', at: 'prep' };
  if (s.tutorialDone) return null;
  if (s.work.some((w) => w.loc.startsWith('oven'))) return { key: 'hint_wait', at: 'oven' };
  if (s.work.some((w) => w.loc.startsWith('rack'))) return { key: 'hint_cooling', at: 'rack' };
  if (s.phase === 'prep' && !s.display.length) return { key: 'hint_first', at: 'prep' };
  if (s.phase === 'prep') return { key: 'hint_open', at: 'sign' };
  if (s.phase === 'closed') return { key: 'hint_next', at: 'sign' };
  if (!s.display.length) return { key: 'hint_restock', at: 'prep' };
  if (!s.recipes.some((r) => r.custom) && s.today.served >= 2) return { key: 'hint_invent', at: 'recipes' };
  return null;
}
