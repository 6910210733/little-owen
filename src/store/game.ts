import { create } from 'zustand';
import { execute, type CommandArgs, type CommandName, type GameEvent, type Result } from '../core/game';
import { resumeSafely } from '../core/save';
import type { GameState } from '../core/schema';
import { customer } from '../core/data/customers';
import { DISCOVERIES, findIngredient } from '../core/data/ingredients';
import { latest, versionOf } from '../core/recipe';
import { localSaves } from '../persistence/saves';
import { errorText, pickName, t } from '../i18n';
import { sfx } from '../audio/audio';
import { playOnce, rt } from '../game/runtime';
import { START } from '../game/layout';
import { useUi } from './ui';
import { isHost, isOnline, me, useNet } from './net';
import { sendCommand } from '../net/client';

interface Store { game: GameState | null; slot: number; savedAt: number; saveFailed: boolean }
export const useGame = create<Store>(() => ({ game: null, slot: 1, savedAt: 0, saveFailed: false }));

export const game = (): GameState => {
  const g = useGame.getState().game;
  if (!g) throw new Error('No bakery is open');
  return g;
};

/** Runs a rule. When the rules say no, the player is told why. */
export function run<N extends CommandName>(name: N, args: CommandArgs<N>, quiet = false): Result {
  const res = execute(game(), name, args, me());
  if (res.ok && isOnline()) sendCommand(name, args);
  if (res.ok) {
    if (res.state !== game()) useGame.setState({ game: res.state });
    res.events.forEach(react);
  } else if (!quiet) {
    useUi.getState().toast(errorText(res.code, res.detail), 'bad');
    sfx('bad');
  }
  return res;
}

const recipeName = (id: string) => { const r = game().recipes.find((x) => x.id === id); return r ? pickName(latest(r).name) : ''; };

export function react(e: GameEvent) {
  const { toast, open } = useUi.getState();
  switch (e.type) {
    case 'coins': if (e.amount > 0) { sfx('coin'); toast(t('toast_coins', { n: e.amount }), 'coin'); } break;
    case 'finished': {
      const w = game().work.find((x) => x.id === e.workId);
      const stars = w?.result?.stars ?? 3;
      sfx(stars >= 4 ? 'great' : stars >= 3 ? 'good' : 'bad');
      playOnce(stars >= 4 ? 'happy' : stars >= 3 ? 'wow' : 'sad', 1.8);
      open({ id: 'result', workId: e.workId });
      break;
    }
    case 'discovery': sfx('sparkle'); toast(t('toast_discovery', { name: pickName(DISCOVERIES[e.id]!) }), 'good'); break;
    case 'oven_soon': { const w = game().work.find((x) => x.id === e.workId); if (w) toast(t('toast_oven_soon', { name: recipeName(w.recipeId) }), 'info'); sfx('good'); break; }
    case 'grown': sfx('great'); toast(t('gr_done'), 'good'); break;
    case 'joined': sfx('bell'); toast(t('net_joined', { name: e.name }), 'good'); break;
    case 'left': toast(t('net_left', { name: e.name }), 'info'); break;
    case 'oven_done': { const w = game().work.find((x) => x.id === e.workId); if (w) toast(t('toast_oven_done', { name: recipeName(w.recipeId) }), 'good'); sfx('ding'); break; }
    case 'oven_burning': { const w = game().work.find((x) => x.id === e.workId); if (w) toast(t('toast_oven_burning', { name: recipeName(w.recipeId) }), 'bad'); sfx('alarm'); break; }
    case 'machine_done': { const w = game().work.find((x) => x.id === e.workId); if (w) toast(t('toast_machine_done', { name: recipeName(w.recipeId) }), 'good'); sfx('ding'); break; }
    case 'expired': toast(t('toast_expired', { names: e.ids.map((i) => pickName(findIngredient(i)!.name)).join(', ') }), 'bad'); break;
    case 'stale': toast(t('toast_stale', { n: e.count }), 'info'); break;
    case 'gift': toast(t('toast_gift'), 'good'); sfx('sparkle'); break;
    case 'order_left': toast(t('toast_left', { name: pickName(customer(e.customer).name) }), 'bad'); break;
    case 'review': toast(`${pickName(customer(e.customer).name)}: ${t(`review_${e.code}` as never)}`, e.stars >= 4 ? 'good' : 'info'); break;
    case 'day_closed': if (!isOnline()) rt.sim.reset(); open({ id: 'report' }); sfx('great'); void save(); break;
    case 'reputation': break;
  }
}

export function enter(state: GameState, slot: number) {
  rt.sim.reset();
  rt.activity = null; rt.oneShot = null; rt.workAt = null; rt.cook = null; rt.oven.take = null; rt.machine.take = null;
  rt.teleport = { ...START };
  rt.player.heading = 0;
  useGame.setState({ game: state, slot, savedAt: 0, saveFailed: false });
  useUi.setState({ screen: 'play', win: null, focus: null });
}

let saving: Promise<boolean> | null = null;
export function save(): Promise<boolean> {
  const { game: g, slot } = useGame.getState();
  // Guests play in someone else's bakery: only the host keeps it.
  if (!g || !isHost()) return Promise.resolve(false);
  return (saving ??= localSaves.write(slot, g)
    .then(() => { useGame.setState({ savedAt: Date.now(), saveFailed: false }); return true; })
    .catch((err: unknown) => {
      console.error('Saving failed', err);
      if (!useGame.getState().saveFailed) useUi.getState().toast(t('save_failed'), 'bad');
      useGame.setState({ saveFailed: true });
      return false;
    })
    .finally(() => { saving = null; }));
}
export const nameOf = (s: GameState, recipeId: string, v?: number) => { const r = s.recipes.find((x) => x.id === recipeId); return r ? pickName((v ? versionOf(r, v) : latest(r)).name) : ''; };

/** What happens when the network says something. Kept here so the network code knows nothing about screens. */
export const netHooks = (slot: number) => ({
  state: (s: GameState) => { if (useGame.getState().game !== s) useGame.setState({ game: s }); },
  event: react,
  refused: (code: string, detail?: string) => { useUi.getState().toast(errorText(code, detail), 'bad'); sfx('bad'); },
  entered: (s: GameState) => { if (isHost()) useGame.setState({ game: s }); else enter(s, slot); },
  closed: (reason: string) => {
    const mine = useGame.getState().game, wasHost = hosting;
    hosting = false;
    if (wasHost && mine) { useGame.setState({ game: { ...resumeSafely(mine) } }); void save(); } else { useGame.setState({ game: null }); useUi.setState({ screen: 'menu', win: null, focus: null }); }
    if (reason !== 'left' || !wasHost) useUi.getState().toast(t(`net_closed_${reason}` as never), reason === 'left' ? 'info' : 'bad');
  },
});
let hosting = false;
export const setHosting = (on: boolean) => { hosting = on; };
export { useNet };
