import { CustomerSim } from '../core/customers';
import { rng } from '../core/rng';
import { defaultShop, starterFurniture } from '../core/data/shop';
import type { Look, Mood } from '../core/schema';
import { START } from './layout';
import { emote, type EmoteId } from './emotes';

export type Anim =
  | 'idle' | 'walk' | 'run' | 'pickup' | 'putdown' | 'mix' | 'knead' | 'bake' | 'decorate' | 'type' | 'sit' | 'eat' | 'happy' | 'sad' | 'wow' | EmoteId;

/** What's happening at the workbench right now, written by the minigames and drawn by the 3D scene. */
export interface Cook {
  mode: 'measure' | 'mix' | 'knead' | 'shape';
  spot: number;
  recipeId: string;
  v: number;
  /** Ingredient order and target amounts. */
  lines: { id: string; qty: number }[];
  amounts: Record<string, number>;
  pouring: string | null;
  /** Mixing: whisk angle and how far along. */
  angle: number; progress: number;
  /** Kneading: ring size (0.35 = touching), squash. Shaping: size and target. */
  ring: number | null; squash: number; size: number; target: number; wide: number;
}
export interface Remote { id: string; name: string; look: Look; x: number; y: number; z: number; heading: number; anim: Anim; speed: number; tx: number; ty: number; tz: number; th: number }

/** Fast-changing values read every frame. They stay out of React on purpose. */
export const rt = {
  player: { x: START.x, y: 0, z: START.z, heading: 0, speed: 0, grounded: true, anim: 'idle' as Anim },
  /** Animation held while a window is open (mixing, kneading and so on). */
  activity: null as Anim | null,
  oneShot: null as { anim: Anim; left: number } | null,
  /** A gesture in progress. Walking off ends it. */
  emote: null as { id: EmoteId; left: number } | null,
  /** Customers waving back, and until when. */
  replies: new Map<string, number>(),
  oven: { take: null as { id: string; done: () => void } | null, ajar: [false, false] as [boolean, boolean] },
  /** Something on its way out of the fryer, mixer and so on. */
  machine: { take: null as { id: string; done: () => void; left: number } | null },
  /** A fixed place to stand while working, with a step stool underneath. */
  workAt: null as { x: number; z: number; face: number; y: number } | null,
  cook: null as Cook | null,
  /** Where the bowl is on screen, so circles can be drawn around it. */
  bowl: { x: 0, y: 0 },
  camYaw: 0.62,
  camPitch: 0.5,
  /** Turning round in front of the mirror. */
  spin: 0,
  /** The mood being tried out, before it's saved with the shop. */
  mood: null as Mood | null,
  teleport: null as { x: number; z: number } | null,
  /** Turns the cake in the decorating studio. */
  turntable: 0,
  sim: new CustomerSim({ shop: defaultShop(), furniture: starterFurniture() }, rng(Date.now() >>> 0)),
  others: new Map<string, Remote>(),
};
/** Do a gesture. Anyone friendly standing near you does one back. */
export function playEmote(id: EmoteId) {
  const e = emote(id)!, p = rt.player;
  rt.oneShot = null; rt.emote = { id, left: e.seconds };
  if (!e.friendly) return;
  for (const a of rt.sim.agents) if (!a.moving && a.state !== 'EAT' && a.mood !== 'sad' && Math.hypot(a.pos.x - p.x, a.pos.z - p.z) < 4.5) rt.replies.set(a.id, performance.now() + 2600);
}
export const playOnce = (anim: Anim, seconds: number) => { rt.oneShot = { anim, left: seconds }; };
/** Shop minutes run at this pace; ovens and machines at BAKE_PACE of it. */
export const SECONDS_PER_MINUTE = 0.75;
