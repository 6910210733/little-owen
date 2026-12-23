import * as THREE from 'three';
import { useEffect, useRef, useState } from 'react';
import { GLAZE } from '../game/assets/build';
import { decorGeometry } from '../game/assets/decorModels';
import { containerGeometry } from '../game/assets/ingredientModels';
import { furnitureGeometry } from '../game/assets/furnitureModels';
import { standing, type Face } from '../game/assets/chibi';
import { SKIN } from '../game/assets/build';
import type { Look } from '../core/schema';
import type { EmoteId } from '../game/emotes';
import { posed } from '../game/pose';

/** Little photographs of the real 3D models for the shop and studio menus, taken once each and kept. */
const shots = new Map<string, string>();
let studio: { gl: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; mesh: THREE.Mesh } | null = null;
const queue: (() => void)[] = [];
let busy = false;

function setUp() {
  if (studio) return studio;
  const gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  gl.setSize(144, 144, false);
  gl.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.01, 50), mesh = new THREE.Mesh(undefined, GLAZE), sun = new THREE.DirectionalLight('#fff3e0', 2.4);
  sun.position.set(2, 4, 3); scene.add(mesh, sun, new THREE.HemisphereLight('#fff8f0', '#f1cdb5', 2));
  return (studio = { gl, scene, cam, mesh });
}
function shoot(geo: THREE.BufferGeometry, flat: boolean): string {
  const { gl, scene, cam, mesh } = setUp();
  mesh.geometry = geo;
  geo.computeBoundingSphere();
  const { center, radius } = geo.boundingSphere!, d = (radius / Math.sin((13 * Math.PI) / 180)) * 1.02;
  cam.position.set(center.x + d * (flat ? 0.02 : 0.42), center.y + d * (flat ? 0.12 : 0.42), center.z + d * (flat ? 0.99 : 0.8)); cam.lookAt(center);
  gl.render(scene, cam);
  return gl.domElement.toDataURL();
}
export type LookView = 'face' | 'head' | 'body' | 'back' | 'feet';
const VIEWS: Record<LookView, { y: number; r: number; turn: number; up: number }> = { face: { y: 0.92, r: 0.42, turn: 0.22, up: 0.06 }, head: { y: 0.99, r: 0.53, turn: 0.42, up: 0.12 }, body: { y: 0.68, r: 0.74, turn: 0.3, up: 0.1 }, back: { y: 0.66, r: 0.76, turn: Math.PI - 0.5, up: 0.14 }, feet: { y: 0.1, r: 0.25, turn: 0.55, up: 0.3 } };
export function photograph(look: Look, view: LookView, mood: Face): string {
  const { gl, scene, cam, mesh } = setUp(), v = VIEWS[view], d = v.r / Math.sin((13 * Math.PI) / 180);
  const people = standing(look, mood).map(({ geo, at }) => { const m = new THREE.Mesh(geo, SKIN); m.position.set(...at); return m; });
  mesh.visible = false; scene.add(...people);
  cam.position.set(Math.sin(v.turn) * d, v.y + Math.sin(v.up) * d, Math.cos(v.turn) * d); cam.lookAt(0, v.y, 0);
  gl.render(scene, cam);
  scene.remove(...people); mesh.visible = true;
  return gl.domElement.toDataURL();
}
/** You, halfway through a gesture. */
export function photographPose(look: Look, id: EmoteId, u: number): string {
  const { gl, scene, cam, mesh } = setUp(), who = posed(look, id, u), d = 0.8 / Math.sin((13 * Math.PI) / 180);
  mesh.visible = false; scene.add(who);
  cam.position.set(Math.sin(0.3) * d, 0.78 + Math.sin(0.08) * d, Math.cos(0.3) * d); cam.lookAt(0, 0.7, 0);
  gl.render(scene, cam);
  scene.remove(who); mesh.visible = true;
  return gl.domElement.toDataURL();
}
function next() {
  const job = queue.shift();
  if (!job) { busy = false; return; }
  busy = true; job(); setTimeout(next, 0);
}
export const useThumb = (kind: 'decor' | 'furniture' | 'container', id: string, a?: string, b?: string) => useShot(`${kind}|${id}|${a ?? ''}|${b ?? ''}`, () => shoot(kind === 'container' ? containerGeometry(id) : kind === 'decor' ? decorGeometry(id, a) : furnitureGeometry(id, a!, b!), id.startsWith('wall_')));
/** A photograph of someone wearing something. */
export const useLookThumb = (look: Look, view: LookView, mood: Face = 'normal') => useShot(`look|${view}|${mood}|${JSON.stringify(look)}`, () => photograph(look, view, mood));

export const usePoseThumb = (look: Look, id: EmoteId, u: number) => useShot(`pose|${id}|${JSON.stringify(look)}`, () => photographPose(look, id, u));

function useShot(key: string, take: () => string): string | null {
  const camera = useRef(take); camera.current = take;
  const [url, setUrl] = useState<string | null>(shots.get(key) ?? null);
  useEffect(() => {
    const have = shots.get(key);
    if (have) { setUrl(have); return; }
    let live = true;
    queue.push(() => {
      if (!live) return;
      try { const u = shots.get(key) ?? camera.current(); if (shots.size > 700) shots.clear(); shots.set(key, u); setUrl(u); } catch (e) { console.error('Thumbnail failed', key, e); }
    });
    if (!busy) next();
    return () => { live = false; };
  }, [key]);
  return url;
}
