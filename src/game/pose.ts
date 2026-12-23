import * as THREE from 'three';
import type { Look } from '../core/schema';
import { chibiGeometry, ELBOW, reach, type Face } from './assets/chibi';
import { SKIN } from './assets/build';
import { emote } from './emotes';
import type { Anim } from './runtime';

export interface Drive { anim: Anim; speed: number; holding: boolean; mood?: Face; airborne?: boolean }
export interface Pose { armLx: number; armLz: number; armRx: number; armRz: number; legL: number; legR: number; lean: number; bob: number; headX: number; headZ: number; twist: number; squash: number; headY: number; yaw: number; /** Elbows; feet off the ground; hips sideways and tipping. */ foreL: number; foreR: number; liftL: number; liftR: number; sway: number; roll: number }
export const rest: Pose = { armLx: 0, armLz: 0.16, armRx: 0, armRz: -0.16, legL: 0, legR: 0, lean: 0, bob: 0, headX: 0, headZ: 0, twist: 0, squash: 0, headY: 0, yaw: 0, foreL: 0, foreR: 0, liftL: 0, liftR: 0, sway: 0, roll: 0 };

/** The animation state manager: each state is a pose at time t (or u, counted from when it began). `step` counts footsteps, two to a full turn. The rig eases between poses, so any change blends. */
export function poseFor(d: Drive, t: number, u = t, step = t * 10): Pose {
  const p = { ...rest };
  const sin = Math.sin, cos = Math.cos;
  switch (d.anim) {
    case 'walk': case 'run': {
      // One full turn of `step` is a left and a right step. Everything else follows from where the feet are:
      // the hips slide over the foot that's down, the shoulders turn against them, and the arms trail behind.
      const run = d.anim === 'run', k = Math.min(1, d.speed / (run ? 3.4 : 1.5)), a = (run ? 0.92 : 0.58) * k, s = sin(step), c = cos(step);
      p.legL = -s * a; p.legR = s * a;
      p.liftL = Math.max(0, c) ** 1.4 * (run ? 0.075 : 0.042) * k; p.liftR = Math.max(0, -c) ** 1.4 * (run ? 0.075 : 0.042) * k;
      p.sway = -c * (run ? 0.01 : 0.019) * k; p.roll = c * (run ? 0.03 : 0.05) * k;
      const lag = sin(step - 0.45), swing = run ? 0.95 : 0.62;
      p.armLx = lag * swing * k - (run ? 0.25 : 0.04); p.armRx = -lag * swing * k - (run ? 0.25 : 0.04);
      p.foreL = (run ? -1.25 : -0.34) - Math.max(0, -lag) * (run ? 0.35 : 0.5) * k; p.foreR = (run ? -1.25 : -0.34) - Math.max(0, lag) * (run ? 0.35 : 0.5) * k;
      p.armLz = (run ? 0.3 : 0.17) + c * c * 0.05; p.armRz = -p.armLz;
      // Highest as one foot passes the other, lowest as they land, with a soft give in the knees.
      p.bob = (c * c * (run ? 0.062 : 0.034) - 0.008) * k; p.squash = -cos(step * 2 - 0.7) * (run ? 0.034 : 0.02) * -k;
      p.twist = s * (run ? 0.2 : 0.13) * k; p.lean = (run ? 0.2 : 0.06) * k + sin(step * 2) * 0.012 * k;
      p.headZ = -p.roll * 0.7; p.headX = sin(step * 2 - 1.1) * 0.03 * k;
      break;
    }
    case 'pickup': case 'putdown': p.lean = 0.42; p.armLx = p.armRx = -1.1; p.headX = 0.15; p.bob = -0.03; break;
    case 'mix': p.armLx = -1.05; p.armLz = -0.12; p.armRx = -1.15 + sin(t * 8) * 0.22; p.armRz = -0.05 + cos(t * 8) * 0.28; p.headX = 0.1; p.headZ = sin(t * 4) * 0.05; p.twist = cos(t * 8) * 0.06; p.lean = 0.02; break;
    case 'knead': p.armLx = -1.05 + sin(t * 6) * 0.28; p.armRx = -1.05 + sin(t * 6 + 0.4) * 0.28; p.lean = 0.07 + sin(t * 6) * 0.05; p.bob = sin(t * 6) * 0.022; p.headX = 0.06; break;
    case 'bake': p.armRx = -1.35; p.armLx = -0.4; p.lean = 0.16; p.headX = 0.12; break;
    case 'decorate': p.armRx = -1.3 + sin(t * 5) * 0.05; p.armRz = 0.12; p.armLx = -0.95; p.headX = 0.1; p.headZ = 0.1; p.lean = 0.03; break;
    case 'type': p.armLx = -1.0 + sin(t * 17) * 0.06; p.armRx = -1.0 + sin(t * 15 + 1) * 0.06; p.armLz = -0.1; p.armRz = 0.1; p.legL = p.legR = -1.45; p.headX = -0.04; break;
    case 'sit': p.legL = p.legR = -1.45; p.armLx = p.armRx = -0.55; p.bob = sin(t * 2) * 0.006; break;
    case 'eat': p.legL = p.legR = -1.45; p.armLx = -0.8; p.armRx = -1.25 - Math.max(0, sin(t * 3.4)) * 0.95; p.armRz = 0.25; p.headX = Math.max(0, -sin(t * 3.4)) * 0.12; p.bob = sin(t * 3.4) * 0.008; break;
    case 'happy': p.armLz = 2.5 + sin(t * 13) * 0.22; p.armRz = -p.armLz; p.bob = Math.abs(sin(t * 7.5)) * 0.13; p.headZ = sin(t * 7.5) * 0.11; p.squash = -cos(t * 15) * 0.03; break;
    case 'sad': p.headX = 0.42; p.armLx = p.armRx = 0.08; p.lean = 0.12; p.bob = -0.012 + sin(t * 1.6) * 0.006; p.headZ = sin(t * 1.2) * 0.05; break;
    case 'wow': p.armLz = 1.15; p.armRz = -1.15; p.armLx = p.armRx = -0.5; p.bob = 0.05; p.headX = -0.16; break;
    // Gestures. Arms: x swings forward (minus), z swings out from the side.
    case 'wave': p.armRz = -2.45 + sin(u * 12) * 0.42; p.armRx = -0.15; p.headZ = 0.1 + sin(u * 6) * 0.05; p.bob = Math.abs(sin(u * 6)) * 0.02; break;
    case 'wai': { const k = Math.min(1, u * 3); p.armLx = p.armRx = -1.62; p.armLz = -0.62; p.armRz = 0.62; p.lean = 0.34 * k; p.headX = 0.34 * k; break; }
    case 'sorry': { const k = Math.min(1, u * 2.4); p.armLx = p.armRx = -1.5; p.armLz = -0.62; p.armRz = 0.62; p.lean = (0.62 + sin(u * 5) * 0.07) * k; p.headX = 0.42 * k; break; }
    case 'love': { const k = sin(u * 5); p.armLx = p.armRx = -1.45 - k * 0.12; p.armLz = -0.58; p.armRz = 0.58; p.headZ = sin(u * 2.5) * 0.17; p.bob = Math.abs(sin(u * 5)) * 0.03; p.lean = 0.04 + k * 0.05; break; }
    case 'kiss': { const k = Math.min(1, Math.max(0, ((u * 0.8) % 1) * 2.6 - 0.9)); p.armRx = -2.25 + k * 1.05; p.armRz = 0.5 - k * 1.1; p.armLx = -0.2; p.headZ = 0.12; p.lean = 0.04 + k * 0.12; break; }
    case 'clap': { const k = sin(u * 17); p.armLx = p.armRx = -1.4; p.armLz = -0.32 - k * 0.3; p.armRz = -p.armLz; p.headZ = sin(u * 4) * 0.07; p.bob = Math.abs(k) * 0.012; break; }
    case 'cheer': p.armLz = 2.6 + sin(u * 14) * 0.18; p.armRz = -p.armLz; p.bob = Math.abs(sin(u * 7)) * 0.19; p.squash = -cos(u * 14) * 0.045; p.legL = -Math.abs(sin(u * 7)) * 0.4; p.legR = Math.abs(sin(u * 7)) * 0.3; break;
    case 'dance': { const k = sin(u * 6.4); p.armLz = 1.5 + k * 0.95; p.armRz = -1.5 + k * 0.95; p.armLx = p.armRx = -0.35; p.twist = k * 0.34; p.headZ = k * -0.16; p.bob = Math.abs(cos(u * 6.4)) * 0.06; p.legL = Math.max(0, k) * -0.7; p.legR = Math.max(0, -k) * -0.7; p.yaw = sin(u * 1.6) * 0.5; p.squash = cos(u * 12.8) * 0.02; break; }
    case 'twirl': p.yaw = Math.min(Math.PI * 4, u * 6.2); p.armLz = 1.35; p.armRz = -1.35; p.bob = 0.03 + Math.abs(sin(u * 6)) * 0.03; p.legR = -0.45; p.headZ = 0.08; break;
    case 'laugh': p.armLx = p.armRx = -0.95; p.armLz = -0.7; p.armRz = 0.7; p.lean = -0.13 + sin(u * 19) * 0.03; p.headX = -0.2; p.bob = Math.abs(sin(u * 19)) * 0.022; p.squash = sin(u * 19) * 0.022; break;
    case 'cry': p.armLx = p.armRx = -2.15; p.armLz = -0.42 + sin(u * 9) * 0.06; p.armRz = -p.armLz; p.headX = 0.3; p.lean = 0.14; p.bob = Math.abs(sin(u * 11)) * 0.014 - 0.012; p.headZ = sin(u * 3) * 0.07; break;
    case 'angry': p.armLx = p.armRx = -1.0; p.armLz = -0.85; p.armRz = 0.85; p.headY = 0.42; p.headX = -0.08; p.legR = Math.max(0, sin(u * 13)) * -0.32; p.squash = sin(u * 6.5) * 0.012; break;
    case 'shy': p.armLx = p.armRx = -1.95; p.armLz = -0.12; p.armRz = 0.12; p.twist = sin(u * 3.6) * 0.3; p.headX = 0.16; p.headZ = sin(u * 3.6) * 0.09; p.legR = 0.2; break;
    case 'think': p.armRx = -2.05; p.armRz = 0.42; p.armLx = -0.85; p.armLz = -0.75; p.headZ = 0.17; p.headX = -0.1; p.headY = sin(u * 1.4) * 0.14; break;
    case 'sleepy': p.headX = 0.3 + sin(u * 1.9) * 0.14; p.headZ = 0.14; p.lean = 0.1 + sin(u * 1.9) * 0.035; p.bob = -0.012; p.armLx = p.armRx = 0.05; break;
    case 'yes': p.armRx = -1.55; p.armRz = -0.18; p.headX = 0.1 + sin(u * 9) * 0.17; p.bob = Math.abs(sin(u * 4.5)) * 0.02; break;
    case 'no': p.armLx = p.armRx = -1.5; p.armLz = -0.5 + sin(u * 9) * 0.3; p.armRz = 0.5 + sin(u * 9) * 0.3; p.headY = sin(u * 9) * 0.36; break;
    case 'come': p.armRx = -1.75 + sin(u * 9) * 0.45; p.armRz = -0.25; p.armLz = 0.5; p.headZ = -0.09; p.lean = 0.06; p.bob = Math.abs(sin(u * 4.5)) * 0.018; break;
    case 'hungry': p.armLx = p.armRx = -0.85; p.armLz = -0.7 + sin(u * 5) * 0.12; p.armRz = 0.7 + sin(u * 5) * 0.12; p.headX = 0.22; p.lean = 0.14; p.headZ = sin(u * 2) * 0.06; break;
    case 'shock': p.armLz = 1.2; p.armRz = -1.2; p.armLx = p.armRx = -1.1; p.bob = u < 0.35 ? sin((u / 0.35) * Math.PI) * 0.16 : 0.01; p.headX = -0.14; p.lean = -0.1; break;
    default: p.foreL = p.foreR = -0.24 - sin(t * 2.1) * 0.02; p.sway = sin(t * 0.55) * 0.006; p.roll = sin(t * 0.55) * 0.012; p.bob = sin(t * 2.1) * 0.008; p.armLz = 0.16 + sin(t * 2.1) * 0.025; p.armRz = -p.armLz; p.headZ = sin(t * 0.7) * 0.03; p.squash = sin(t * 2.1) * 0.006;
  }
  if (d.holding && !['pickup', 'putdown'].includes(d.anim)) { p.armLx = p.armRx = -1.32; p.armLz = -0.05; p.armRz = 0.05; p.foreL = p.foreR = 0; p.twist *= 0.35; }
  if (d.airborne) { p.armLz = 1.2; p.armRz = -1.2; p.legL = -0.45; p.legR = 0.35; p.foreL = p.foreR = -0.5; if (d.holding) { p.armLz = -0.05; p.armRz = 0.05; p.foreL = p.foreR = 0; } }
  return p;
}
export const faceFor = (d: Drive): Face => d.mood ?? emote(d.anim)?.face ?? (d.anim === 'happy' ? 'happy' : d.anim === 'sad' ? 'sad' : d.anim === 'wow' ? 'wow' : 'normal');


/** Someone caught in the middle of a gesture, for its picture. */
export function posed(look: Look, anim: Anim, u: number): THREE.Group {
  const g = chibiGeometry(look), at = reach(look), d: Drive = { anim, speed: 0, holding: false }, p = poseFor(d, u, u);
  const part = (geo: THREE.BufferGeometry, x: number, y: number, turn: [number, number, number]) => { const m = new THREE.Mesh(geo, SKIN); m.position.set(x, y, 0); m.rotation.set(...turn); return m; };
  const armOf = (x: number, turn: [number, number, number], bend: number) => { const m = part(g.arm, x, 0.335, turn), f = part(g.fore, 0, -ELBOW, [bend, 0, 0]); m.add(f); return m; };
  const torso = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  head.position.y = 0.4; head.rotation.set(p.headX - p.lean * 0.6, p.headY - p.twist, p.headZ);
  head.add(new THREE.Mesh(g.head, SKIN), new THREE.Mesh(g.faces[faceFor(d)], SKIN));
  torso.rotation.set(p.lean, p.twist, 0);
  torso.add(new THREE.Mesh(g.torso, SKIN), armOf(at.arm, [p.armLx, 0, p.armLz], p.foreL), armOf(-at.arm, [p.armRx, 0, p.armRz], p.foreR), head);
  body.position.y = 0.23 + p.bob; body.rotation.y = p.yaw;
  body.add(part(g.leg, at.leg, 0.02, [p.legL, 0, 0]), part(g.leg, -at.leg, 0.02, [p.legR, 0, 0]), torso);
  const all = new THREE.Group(); all.add(body);
  return all;
}
