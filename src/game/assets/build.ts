import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Tiny modelling kit. A model is a list of coloured primitives; `build` bakes them into ONE
 * geometry with vertex colours, so a whole oven or a whole tree costs a single draw call.
 */
export interface Part { geo: () => THREE.BufferGeometry; pos: V3; rot?: V3; scale?: V3; color: string; shade?: number }
export type V3 = readonly [number, number, number];

const part = (geo: () => THREE.BufferGeometry, pos: V3, color: string, rot?: V3, scale?: V3): Part => ({ geo, pos, color, ...(rot ? { rot } : {}), ...(scale ? { scale } : {}) });

/** Rounded box: size, position, colour. */
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string, r = 0.04, rot?: V3) =>
  part(() => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), [x, y, z], color, rot);
/** Plain box for thin or hidden things. */
export const slab = (w: number, h: number, d: number, x: number, y: number, z: number, color: string, rot?: V3) =>
  part(() => new THREE.BoxGeometry(w, h, d), [x, y, z], color, rot);
export const cyl = (top: number, bottom: number, h: number, x: number, y: number, z: number, color: string, rot?: V3, seg = 18) =>
  part(() => new THREE.CylinderGeometry(top, bottom, h, seg), [x, y, z], color, rot);
export const ball = (r: number, x: number, y: number, z: number, color: string, scale?: V3, rot?: V3, seg = 16) =>
  part(() => new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))), [x, y, z], color, rot, scale);
export const ring = (r: number, tube: number, x: number, y: number, z: number, color: string, rot?: V3, arc = Math.PI * 2, seg = 20) =>
  part(() => new THREE.TorusGeometry(r, tube, 8, seg, arc), [x, y, z], color, rot);
export const pill = (r: number, len: number, x: number, y: number, z: number, color: string, rot?: V3) =>
  part(() => new THREE.CapsuleGeometry(r, len, 4, 12), [x, y, z], color, rot);
export const cone = (r: number, h: number, x: number, y: number, z: number, color: string, rot?: V3, seg = 16) =>
  part(() => new THREE.ConeGeometry(r, h, seg), [x, y, z], color, rot);
export const custom = (geo: () => THREE.BufferGeometry, x: number, y: number, z: number, color: string, rot?: V3, scale?: V3) => part(geo, [x, y, z], color, rot, scale);

/** Turns a shape inside out, for the inside of a bowl: surfaces are only drawn from their front. */
export function inside(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const f = g.index ? g.toNonIndexed() : g, p = f.getAttribute('position'), n = f.getAttribute('normal'), v = new THREE.Vector3(), w = new THREE.Vector3();
  for (const a of [p, n]) for (let i = 0; i < a.count; i += 3) { v.fromBufferAttribute(a, i + 1); w.fromBufferAttribute(a, i + 2); a.setXYZ(i + 1, w.x, w.y, w.z); a.setXYZ(i + 2, v.x, v.y, v.z); }
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return f;
}
/** Puts a group of parts somewhere else, optionally turned around Y and scaled. */
export function place(parts: Part[], x: number, y: number, z: number, turn = 0, s = 1): Placed { return { parts, x, y, z, turn, s }; }
export interface Placed { parts: Part[]; x: number; y: number; z: number; turn: number; s: number }

const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();

function bake(part: Part, outer?: THREE.Matrix4, ground = false): THREE.BufferGeometry {
  let g = part.geo();
  if (g.index) { const flat = g.toNonIndexed(); g.dispose(); g = flat; }
  g.deleteAttribute('uv');
  m.compose(p.set(...part.pos), q.setFromEuler(e.set(...(part.rot ?? [0, 0, 0]))), sc.set(...(part.scale ?? [1, 1, 1])));
  if (outer) m.premultiply(outer);
  g.applyMatrix4(m);
  col.set(part.color);
  const position = g.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    // A little darkening near the floor stands in for ambient occlusion.
    const k = ground ? shading(position.getY(i)) : 1;
    colors[i * 3] = col.r * k; colors[i * 3 + 1] = col.g * k; colors[i * 3 + 2] = col.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/** Parts sharing one extra transform, for decorations stuck on at any angle. */
export interface Group { parts: Part[]; m?: THREE.Matrix4 }
export function buildGroups(groups: Group[]): THREE.BufferGeometry {
  const list = groups.flatMap((g) => g.parts.map((x) => bake(x, g.m)));
  const merged = mergeGeometries(list, false)!;
  list.forEach((g) => g.dispose());
  return merged;
}
/** Swaps paint colours, so one model can follow the shop's theme. */
export const repaint = (parts: Part[], map: Record<string, string>): Part[] => parts.map((x) => (map[x.color] ? { ...x, color: map[x.color]! } : x));

export function build(parts: Part[], ground = false): THREE.BufferGeometry {
  const list = parts.map((x) => bake(x, undefined, ground));
  const merged = mergeGeometries(list, false)!;
  merged.userData = { counts: list.map((g) => g.getAttribute('position').count), ground };
  list.forEach((g) => g.dispose());
  return merged;
}

export function buildPlaced(items: Placed[]): THREE.BufferGeometry {
  const list = items.flatMap((i) => {
    const outer = new THREE.Matrix4().compose(new THREE.Vector3(i.x, i.y, i.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i.turn, 0)), new THREE.Vector3(i.s, i.s, i.s));
    return i.parts.map((x) => bake(x, outer, true));
  });
  const merged = mergeGeometries(list, false)!;
  merged.userData = { counts: list.map((g) => g.getAttribute('position').count), ground: true };
  list.forEach((g) => g.dispose());
  return merged;
}

const shading = (y: number) => 0.8 + 0.2 * THREE.MathUtils.smoothstep(y, 0, 0.55);
/** New paint on the same shapes: one colour per part, in the order they were built. Far quicker than building again. */
export function recolour(g: THREE.BufferGeometry, colors: string[]) {
  const { counts, ground } = g.userData as { counts: number[]; ground: boolean };
  if (counts.length !== colors.length) throw new Error('recolour: the parts have changed');
  const at = g.getAttribute('position'), c = g.getAttribute('color') as THREE.BufferAttribute;
  let i = 0;
  counts.forEach((n, k) => { col.set(colors[k]!); for (const end = i + n; i < end; i++) { const s = ground ? shading(at.getY(i)) : 1; c.setXYZ(i, col.r * s, col.g * s, col.b * s); } });
  c.needsUpdate = true;
}

const paint = { vertexColors: true, roughness: 0.82, metalness: 0 } as const;
export const MATTE = new THREE.MeshStandardMaterial(paint);
export const SKIN = new THREE.MeshStandardMaterial({ ...paint, roughness: 0.7, side: THREE.DoubleSide });
export const GLAZE = new THREE.MeshStandardMaterial({ ...paint, roughness: 0.42 });
/** How strongly lamps shine from within. The mood turns it up in the evening. */
export const GLOW_POWER = { value: 0.42 };
export const GLOW = new THREE.MeshStandardMaterial({ ...paint, roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0 });
GLOW.onBeforeCompile = (s) => { s.uniforms.uGlow = GLOW_POWER; s.fragmentShader = `uniform float uGlow;\n${s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * uGlow;')}`; };
export const GLASS = new THREE.MeshStandardMaterial({ color: '#dff4f2', transparent: true, opacity: 0.22, roughness: 0.08, metalness: 0, depthWrite: false });
