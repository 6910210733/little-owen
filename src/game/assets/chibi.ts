import * as THREE from 'three';
import type { Look } from '../../core/schema';
import { ball, box, build, custom, cyl, pill, ring, type Part } from './build';
import { backParts, clipParts, COVERS, earParts, faceMarks, footParts, glassesParts, hairParts, handParts, hatParts, hipParts, legParts, neckParts, shade, topParts } from './wear';

export type Face = 'normal' | 'blink' | 'happy' | 'sad' | 'wow' | 'love' | 'angry';
const FACES: Face[] = ['normal', 'blink', 'happy', 'sad', 'wow', 'love', 'angry'];
export interface ChibiGeometry { head: THREE.BufferGeometry; faces: Record<Face, THREE.BufferGeometry>; torso: THREE.BufferGeometry; arm: THREE.BufferGeometry; /** Below the elbow, hung from it. */ fore: THREE.BufferGeometry; leg: THREE.BufferGeometry }

const heartShape = () => { const s = new THREE.Shape(), r = 0.05; s.moveTo(0, -r * 0.9); s.bezierCurveTo(-r * 1.5, 0, -r * 0.9, r * 1.15, 0, r * 0.45); s.bezierCurveTo(r * 0.9, r * 1.15, r * 1.5, 0, 0, -r * 0.9); return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 8 }); };

function face(kind: Face, { eyes, eyeStyle: style, skin, body, hairColor }: Look): Part[] {
  const boy = body === 'boy', brow = shade(hairColor, -0.2);
  /** Eyebrows: low in the middle when cross, high in the middle when sad. */
  const brows = (tilt: number, y = 0.342) => (boy || tilt ? [-1, 1].map((k) => pill(boy ? 0.011 : 0.0085, 0.052, k * 0.118, y, 0.276 - Math.max(0, y - 0.342) * 0.8, boy ? brow : eyes, [0, k * 0.35, Math.PI / 2 + k * (tilt - (boy && tilt >= 0 && tilt < 0.4 ? 0.07 : 0))])) : []);
  const cheeks = boy ? [-1, 1].map((k) => ball(0.04, k * 0.2, 0.185, 0.224, '#ffab9f', [1, 0.5, 0.3], [0, k * 0.7, 0], 10)) : [ball(0.05, -0.195, 0.185, 0.222, '#ff9fb0', [1, 0.62, 0.35], [0, -0.7, 0], 10), ball(0.05, 0.195, 0.185, 0.222, '#ff9fb0', [1, 0.62, 0.35], [0, 0.7, 0], 10)];
  const arc = (up: boolean) => [-1, 1].map((k) => ring(0.04, 0.0095, k * 0.115, up ? 0.24 : 0.265, 0.283, eyes, [up ? 0 : Math.PI, k * 0.4, 0], Math.PI, 12));
  const lash = (y: number) => [-1, 1].flatMap((k) => [0, 1].map((i) => pill(0.0065, 0.03, k * (0.152 + i * 0.01), y + 0.045 - i * 0.022, 0.272 - i * 0.006, eyes, [0, 0, k * -(0.75 + i * 0.4)])));
  const open = (s = 1): Part[] => {
    if (style === 'smile') return arc(true);
    if (style === 'dot') return [-1, 1].map((k) => ball(0.03 * s, k * 0.115, 0.25, 0.276, eyes, [1, 1.1, 0.45], [0, k * 0.4, 0], 12));
    const z = s * (style === 'big' ? 1.24 : style === 'sparkle' ? 1.12 : 1);
    return [
      ...[-1, 1].flatMap((k) => [
        ball(0.047 * z, k * 0.115, 0.255, 0.272, eyes, [0.8, 1.3, 0.4], [0, k * 0.4, 0], 14), ball(0.017 * z, k * 0.115 + 0.012, 0.28, 0.292, '#ffffff', [1, 1, 0.5], undefined, 8), ball(0.009, k * 0.115 - 0.013, 0.232, 0.29, '#ffffff', [1, 1, 0.5], undefined, 6),
        ...(style === 'sparkle' ? [ball(0.0125, k * 0.115 - 0.016, 0.262, 0.293, '#ffffff', [1, 1, 0.5], undefined, 6), ball(0.03, k * 0.115, 0.226, 0.281, '#ffd3dc', [0.75, 0.5, 0.3], [0.2, k * 0.4, 0], 8)] : []),
        ...(style === 'sleepy' ? [ball(0.058, k * 0.115, 0.292, 0.262, skin, [0.95, 0.72, 0.62], [0, k * 0.4, 0], 12), pill(0.0075, 0.062, k * 0.115, 0.264, 0.293, eyes, [0, k * 0.4, Math.PI / 2])] : []),
      ]),
      ...(style === 'lash' ? lash(0.26) : []),
    ];
  };
  const smile = (r: number, y: number) => ring(r, 0.0085, 0, y, 0.281, '#a5453f', [Math.PI + 0.1, 0, 0], Math.PI, 12);
  switch (kind) {
    case 'love': return [...cheeks, ...brows(0, 0.352), ...[-1, 1].map((k) => custom(heartShape, k * 0.115, 0.255, 0.276, '#f2486c', [0, k * 0.38, 0])), custom(() => new THREE.CircleGeometry(0.042, 16, Math.PI, Math.PI), 0, 0.172, 0.288, '#b34a4a', [0.16, 0, 0])];
    case 'angry': return [...cheeks, ...open(0.95), ...brows(0.5, 0.33), ring(0.028, 0.0095, 0, 0.13, 0.268, '#a5453f', [0.3, 0, 0], Math.PI, 12), ...[-1, 1].map((k) => ball(0.045, k * 0.2, 0.18, 0.228, '#ff7f88', [1, 0.8, 0.45], [0, k * 0.7, 0], 10))];
    case 'blink': return [...cheeks, ...brows(0), ...arc(false), ...(style === 'lash' ? lash(0.235) : []), smile(0.03, 0.165)];
    case 'happy': return [...cheeks, ...brows(0, 0.352), ...arc(true), custom(() => new THREE.CircleGeometry(0.045, 16, Math.PI, Math.PI), 0, 0.176, 0.287, '#b34a4a', [0.16, 0, 0]), ball(0.02, 0, 0.146, 0.272, '#ff9aa0', [1, 0.5, 0.4], undefined, 8)];
    case 'sad': return [...cheeks, ...open(0.95), ring(0.03, 0.0085, 0, 0.128, 0.266, '#a5453f', [0.3, 0, 0], Math.PI, 12), ...brows(-0.42, 0.345)];
    case 'wow': return [...cheeks, ...brows(0, 0.362), ...open(1.15), ball(0.028, 0, 0.142, 0.268, '#b34a4a', [0.85, 1.15, 0.4], undefined, 12)];
    default: return [...cheeks, ...brows(0), ...open(), smile(0.03, 0.168)];
  }
}

const cache = new Map<string, ChibiGeometry>();
const KEEP = 90;

/**
 * A boy's body: the same clothes, with the flare taken out and a little more shoulder. Every piece
 * is moved in or out from the middle by the same amount at each height, so buttons stay on their shirt.
 */
function squareUp(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), t = THREE.MathUtils.clamp((y - 0.015) / 0.33, 0, 1), was = 0.225 - 0.1 * t, want = 0.158 - 0.012 * t;
    const k = THREE.MathUtils.lerp(want / was, 1, THREE.MathUtils.smoothstep(y, 0.33, 0.41));
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * THREE.MathUtils.lerp(k, 1, y < 0.33 ? 0 : 0.5));
  }
  p.needsUpdate = true;
  return g;
}
/** Skirts and robes keep their shape on anyone. */
const FLOWING = ['dress', 'tutu', 'raincoat', 'kimono'];
/** How far down the arm the elbow is. */
export const ELBOW = 0.115;
/** How far out the arms and legs sit. */
export const reach = (l: Look) => (l.body === 'boy' ? { arm: 0.165, leg: 0.082 } : { arm: 0.15, leg: 0.095 });

/** Built once per look and shared. Pivots: head at the neck, arms at the shoulder, legs at the hip. */
export function chibiGeometry(l: Look): ChibiGeometry {
  const key = JSON.stringify(l);
  const hit = cache.get(key);
  if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
  const puffy = ['dress', 'tutu', 'raincoat', 'kimono', 'puffer'].includes(l.top) ? 0.028 : 0;
  const apron: Part[] = l.apron === 'none' ? []
    : [custom(() => new THREE.CylinderGeometry(0.146 + puffy * 0.8, 0.245 + puffy * 2.2, 0.3, 18, 1, true, -1.25, 2.5), 0, 0.17, 0.004, l.apron), ring(0.182 + puffy, 0.013, 0, 0.19, 0, l.apron, [Math.PI / 2, 0, 0]), box(0.13, 0.075, 0.02, 0, 0.115, 0.23 + puffy * 1.5, l.apron === '#fffaf0' ? '#ffd3dc' : '#fffaf0', 0.02, [-0.28, 0, 0]), ...(l.back === 'none' ? [ball(0.045, -0.045, 0.2, -0.19 - puffy, l.apron, [1.2, 0.7, 0.5], [0, 0, 0.4], 8), ball(0.045, 0.045, 0.2, -0.19 - puffy, l.apron, [1.2, 0.7, 0.5], [0, 0, -0.4], 8)] : [])];
  const shape = l.body === 'boy' && !FLOWING.includes(l.top) ? squareUp : (x: THREE.BufferGeometry) => x;
  const top = topParts(l), covered = COVERS.has(l.hat);
  const g: ChibiGeometry = {
    head: build([
      ball(0.3, 0, 0.27, 0, l.skin, [1.05, 0.95, 1], undefined, 28), ball(0.06, -0.31, 0.235, 0, l.skin, [0.5, 1, 0.8], undefined, 10), ball(0.06, 0.31, 0.235, 0, l.skin, [0.5, 1, 0.8], undefined, 10),
      ...hairParts(l.hair, l.hairColor, covered), ...hatParts(l.hat, l.hatColor), ...clipParts(covered ? 'none' : l.clip, l.clipColor), ...glassesParts(l.glasses, l.glassesColor), ...earParts(l.ears, l.earsColor, l.hair), ...faceMarks(l.face, l.hairColor),
    ]),
    faces: Object.fromEntries(FACES.map((f) => [f, build(face(f, l))])) as Record<Face, THREE.BufferGeometry>,
    torso: shape(build([...hipParts(l), ...top.body, cyl(0.055, 0.06, 0.08, 0, 0.4, 0, l.skin, undefined, 12), ...apron, ...neckParts(l.neck, l.neckColor), ...backParts(l.back, l.backColor)])),
    arm: build([pill(0.05, 0.07, 0, -0.05, 0, top.sleeve), ball(0.0385, 0, -ELBOW, 0, l.skin, undefined, undefined, 10)]),
    fore: build([pill(0.038, 0.07, 0, -0.05, 0, l.skin), ball(0.047, 0, ELBOW - 0.235, 0, l.skin, undefined, undefined, 12), ...handParts(l.hands, l.handsColor).map((p) => ({ ...p, pos: [p.pos[0], p.pos[1] + ELBOW, p.pos[2]] as const }))]),
    leg: build([pill(0.055, 0.1, 0, -0.08, 0, l.skin), ...legParts(l), ...footParts(l)]),
  };
  cache.set(key, g);
  // Trying on clothes makes a lot of these. The oldest are let go; anything still on screen is simply uploaded again.
  if (cache.size > KEEP) { const [old, geo] = cache.entries().next().value!; cache.delete(old); [geo.head, geo.torso, geo.arm, geo.fore, geo.leg, ...Object.values(geo.faces)].forEach((x) => x.dispose()); }
  return g;
}

/** Someone standing still, as one model: for portraits and the wardrobe. */
export function standing(l: Look, mood: Face = 'normal'): { geo: THREE.BufferGeometry; at: [number, number, number] }[] {
  const g = chibiGeometry(l), h = 0.23, { arm, leg } = reach(l);
  return [
    { geo: g.leg, at: [leg, h + 0.02, 0] }, { geo: g.leg, at: [-leg, h + 0.02, 0] }, { geo: g.torso, at: [0, h, 0] },
    ...[arm + 0.02, -arm - 0.02].flatMap((x): { geo: THREE.BufferGeometry; at: [number, number, number] }[] => [{ geo: g.arm, at: [x, h + 0.335, 0] }, { geo: g.fore, at: [x, h + 0.335 - ELBOW, 0] }]), { geo: g.head, at: [0, h + 0.4, 0] }, { geo: g.faces[mood], at: [0, h + 0.4, 0] },
  ];
}
