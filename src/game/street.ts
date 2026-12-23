import { randomLook } from '../core/data/look';
import { rng } from '../core/rng';
import type { Look } from '../core/schema';

/**
 * People strolling past the shop. They're only there to look at: they never come in, never order,
 * and aren't part of the bakery's rules, so everyone in an online room sees their own.
 */
export interface Walker {
  id: number; look: Look; x: number; z: number; lane: number; dir: 1 | -1; heading: number; pace: number;
  act: 'walk' | 'look' | 'wave'; left: number; bubble: 'smell' | 'hello' | 'tune' | 'nice' | null;
  /** Where they'll pause to look at the shop, if they will. */
  stop: number | null; greeted: boolean; pet: 'dog' | 'cat' | null; petX: number; petZ: number; friend: number | null; side: number; tint: string;
}
export interface Spot { x: number; z: number }
const WEST = -23, EAST = 27, LANES = [12.55, 13.95], PETS = ['#c98d5a', '#fff3e2', '#5a4a44', '#e6b26a', '#b9b2ab'];
const near = (a: Spot, x: number, z: number) => Math.hypot(a.x - x, a.z - z);
const turn = (from: number, to: number, k: number) => from + ((((to - from + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * k;

export class Street {
  walkers: Walker[] = [];
  private next = 1.5;
  private n = 0;
  private readonly crowd: Look[];
  constructor(private readonly random: () => number) { const r = rng(Math.floor(random() * 2 ** 31)); this.crowd = Array.from({ length: 12 }, () => ({ ...randomLook(r), apron: 'none' })); }

  /** `most`: how many at once. `player`: gets a wave from anyone passing close. `others`: people to step around. */
  step(dt: number, most: number, player: Spot | null, others: Spot[]) {
    this.next -= dt;
    if (this.next <= 0) { this.next = 5 + this.random() * 8; if (this.walkers.length < most) this.arrive(most - this.walkers.length); }
    for (const w of this.walkers) this.move(w, dt, player, others);
    this.walkers = this.walkers.filter((w) => (w.dir > 0 ? w.x < EAST : w.x > WEST));
  }

  private person(dir: 1 | -1, lane: number, pace: number): Walker {
    const r = this.random, busy = new Set(this.walkers.map((w) => w.look)), free = this.crowd.filter((l) => !busy.has(l));
    const x = dir > 0 ? WEST + 0.1 : EAST - 0.1;
    return {
      id: ++this.n, look: free[Math.floor(r() * free.length)] ?? this.crowd[0]!, x, z: lane, lane, dir, heading: (dir * Math.PI) / 2, pace, act: 'walk', left: 0, bubble: null, stop: null, greeted: false,
      pet: null, petX: x, petZ: lane + 0.5, friend: null, side: 0, tint: PETS[Math.floor(r() * PETS.length)]!,
    };
  }
  private arrive(room: number) {
    const r = this.random, dir = r() < 0.5 ? 1 : -1, lane = LANES[dir > 0 ? 1 : 0]!, kind = r();
    const w = this.person(dir, lane, 1.05 + r() * 0.4);
    this.walkers.push(w);
    if (kind < 0.16) { w.pace = 3.0; return; }
    if (kind < 0.42) { w.pet = r() < 0.65 ? 'dog' : 'cat'; w.petX = w.x - dir; }
    else if (kind < 0.66 && room > 1) {
      const b = this.person(dir, lane + 0.62, w.pace);
      w.friend = b.id; b.friend = w.id; w.bubble = 'tune';
      this.walkers.push(b);
      return;
    }
    if (r() < 0.55) w.stop = -4 + r() * 9;
  }

  private move(w: Walker, dt: number, player: Spot | null, others: Spot[]) {
    const ahead = (w.dir * Math.PI) / 2;
    if (w.act === 'walk') {
      const closeBy = player && near(player, w.x, w.z) < 2.6;
      if (closeBy && !w.greeted && w.pace < 2) { w.greeted = true; w.act = 'wave'; w.left = 1.7; w.bubble = 'hello'; }
      else if (w.stop !== null && (w.x - w.stop) * w.dir > 0) { w.stop = null; w.act = 'look'; w.left = 2.6 + this.random() * 2.4; w.bubble = this.random() < 0.6 ? 'smell' : 'nice'; }
    } else if ((w.left -= dt) <= 0) { w.act = 'walk'; w.bubble = null; }
    if (w.act === 'walk') {
      // Step aside for anyone in the way, then drift back to your side of the path.
      const block = [...others, ...(player ? [player] : [])].find((o) => (o.x - w.x) * w.dir > -0.2 && (o.x - w.x) * w.dir < 1.7 && Math.abs(o.z - w.z) < 0.75);
      const want = block ? w.z + (w.z >= block.z ? 1 : -1) * 0.9 : w.lane;
      const dz = Math.max(-0.9, Math.min(0.9, (Math.max(12.2, Math.min(14.5, want)) - w.z) * 2.4));
      w.z += dz * dt; w.x += w.dir * w.pace * dt;
      w.heading = turn(w.heading, ahead - w.dir * Math.atan2(dz, w.pace), 1 - Math.exp(-7 * dt));
    } else {
      const face = w.act === 'wave' && player ? Math.atan2(player.x - w.x, player.z - w.z) : Math.PI;
      w.heading = turn(w.heading, face, 1 - Math.exp(-7 * dt));
    }
    if (w.friend !== null) {
      // Friends keep in step: when one stops, so does the other.
      const f = this.walkers.find((o) => o.id === w.friend);
      if (!f) w.friend = null; else if (w.act !== 'walk' && f.act === 'walk') { f.act = 'look'; f.left = w.left; } else if (w.act === 'walk' && f.act === 'walk') w.x += (f.x - w.x) * Math.min(1, dt * 2);
      if (f && w.id < f.id && w.act === 'walk') w.bubble = Math.floor((w.x + 40) / 3) % 3 === 0 ? 'tune' : null;
    }
    if (w.pet) {
      const tx = w.x - w.dir * (w.act === 'walk' ? -0.75 : -0.45), tz = w.z - 0.42, k = 1 - Math.exp(-3.2 * dt);
      w.petX += (tx - w.petX) * k; w.petZ += (tz - w.petZ) * k;
    }
  }
}
