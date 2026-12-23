import type { Agent } from '../core/customers';
import type { GameState, Order, RecipeVersion } from '../core/schema';
import { versionOf } from '../core/recipe';
import { t } from '../i18n';
import { clockText, type Timer } from '../game/timers';
import { FoodIcon, Icon } from './icons';

export const DONE_COLORS = { raw: '#f1dcb6', under: '#ffd97d', perfect: '#79c29b', dark: '#d9874a', burnt: '#6b4238' } as const;

/** Floats over anything that's cooking or running. */
export function TimerBubble({ recipe, t: x }: { recipe: RecipeVersion; t: Timer }) {
  const R = 25, len = 2 * Math.PI * R, help = x.kind === 'help';
  return (
    <div className={`relative grid size-16 place-items-center rounded-full bg-vanilla ${x.ready ? 'wiggle' : ''}`}>
      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 64 64"><circle cx="32" cy="32" r={R} fill="none" stroke="#f0e2d0" strokeWidth="6" /><circle cx="32" cy="32" r={R} fill="none" stroke={help && !x.ready ? '#8fb7dd' : DONE_COLORS[x.state]} strokeWidth="6" strokeLinecap="round" strokeDasharray={`${Math.min(1, x.ratio) * len} ${len}`} /></svg>
      <FoodIcon recipe={recipe} size={34} state={help ? 'dough' : x.state} />
      <span className="absolute -bottom-2 rounded-full bg-ink px-2 text-[13px] whitespace-nowrap text-white">{timerLabel(x)}</span>
    </div>
  );
}
export const timerLabel = (x: Timer) => (x.kind === 'help' ? (x.hot ? t('tm_long') : x.ready ? t('tm_done') : clockText(x.left)) : x.hot ? t('tm_burning') : x.ready ? t('tm_out') : clockText(x.left));

export function CustomerBubble({ agent: a, order: o, s, waving }: { agent: Agent; order: Order | undefined; s: GameState; waving?: boolean }) {
  if (waving) return <span className="pop grid size-10 place-items-center rounded-full bg-vanilla"><Icon id="heart" size={24} /></span>;
  if (a.bubble === 'heart') return <span className="pop grid size-10 place-items-center rounded-full bg-vanilla"><Icon id="heart" size={24} /></span>;
  if (a.bubble === 'sad') return <span className="pop grid size-10 place-items-center rounded-full bg-vanilla text-[20px] font-medium">…</span>;
  if (a.bubble === 'look') return <span className="pop grid size-9 place-items-center rounded-full bg-vanilla text-[20px] font-medium text-straw">?</span>;
  if (!o || !['pending', 'accepted', 'preparing', 'ready'].includes(o.status) || !['ORDER', 'WAIT_FOR_FOOD'].includes(a.state)) return null;
  const left = Math.max(0, 1 - o.waited / o.patience);
  return (
    <div className="pop flex flex-col items-center rounded-2xl bg-vanilla px-2 pt-1 pb-1.5">
      <div className="flex">{o.items.map((i) => { const r = s.recipes.find((x) => x.id === i.recipeId); return r && <span key={i.recipeId} className="relative"><FoodIcon recipe={versionOf(r, i.v)} size={40} />{i.qty > 1 && <b className="absolute -right-1 bottom-0 rounded-full bg-straw px-1.5 text-[13px] font-medium text-white">{i.qty}</b>}</span>; })}{o.special && <Icon id="spark" size={18} />}</div>
      <div className="h-1.5 w-full min-w-10 overflow-hidden rounded-full bg-[#f0e2d0]"><div className="h-full rounded-full" style={{ width: `${left * 100}%`, background: left > 0.5 ? '#79c29b' : left > 0.25 ? '#f5b83d' : '#cf4562' }} /></div>
    </div>
  );
}
