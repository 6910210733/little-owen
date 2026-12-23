import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CLOSE_AT, OPEN_AT } from '../../core/game';
import { FURNITURE_BY_ID } from '../../core/data/furniture';
import type { GameState, Mood } from '../../core/schema';
import { useGame } from '../../store/game';
import { useUi } from '../../store/ui';
import { ball, build, GLOW, GLOW_POWER } from '../assets/build';
import { buildCam } from '../build';
import { roomOf } from '../layout';
import { rt } from '../runtime';

interface Sky { bg: THREE.Color; sun: THREE.Color; sunI: number; hemi: THREE.Color; ground: THREE.Color; hemiI: number }
const sky = (bg: string, sun: string, sunI: number, hemi: string, ground: string, hemiI: number): Sky => ({ bg: new THREE.Color(bg), sun: new THREE.Color(sun), sunI, hemi: new THREE.Color(hemi), ground: new THREE.Color(ground), hemiI });
const SKY = {
  day: sky('#d8eef5', '#fff1dc', 2.5, '#fff8f0', '#f1cdb5', 1.75),
  sunset: sky('#ffd9c4', '#ffb98a', 2.1, '#fff8f0', '#f1cdb5', 1.4),
  cloudy: sky('#cbd6de', '#e9eef3', 1.0, '#f4f7fb', '#dccfc8', 1.95),
  night: sky('#28325c', '#a9bcff', 0.5, '#98a5e6', '#6a5470', 0.78),
};
const WHITE = new THREE.Color('#ffffff'), WARM = new THREE.Color('#ffbd7a'), COOL = new THREE.Color('#9cc2ff'), LAMP = new THREE.Color('#ffbf78');
/** Where the street lamps in the garden stand. */
const POSTS = [3.2, -3.4, -11, 11].map((x) => [x, 2.2, 11.2] as const);

/** The tint a mood puts over everything. */
export function tintOf(m: Mood, out = new THREE.Color()): THREE.Color {
  out.copy(WHITE).lerp(new THREE.Color(m.tone), m.strength);
  return out.multiply(WHITE.clone().lerp(m.warmth > 0 ? WARM : COOL, Math.abs(m.warmth) * 0.5));
}
/** How the light is right now, easing towards the chosen mood. Other pieces read it. */
export const air = { glow: 0, tint: new THREE.Color('#ffffff'), level: 1 };

const LIGHTS = 4;
/** Lamps people have put in the shop light it first; without enough of them, soft ones fill in overhead. */
function lampSpots(s: GameState): [number, number, number][] {
  const r = roomOf(s.shop.level), mid = (r.minX + r.maxX) / 2;
  const placed = s.furniture.filter((f) => !f.boxed && FURNITURE_BY_ID.get(f.kind)?.group === 'light').map((f): [number, number, number] => [f.x, FURNITURE_BY_ID.get(f.kind)!.h * f.s * 0.9 + 0.25, f.z]);
  const spread: [number, number, number][] = [[r.minX + 2.4, 2.35, 1.4], [r.maxX - 2.4, 2.35, 1.4], [mid, 2.35, -1.6]];
  return [...placed.slice(0, 2), ...spread].slice(0, LIGHTS - 1).concat([[0, 2.5, 8.2]]);
}

let dot: THREE.Texture | null = null;
function halo() {
  if (dot) return dot;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, 'rgba(255,246,220,1)'); f.addColorStop(0.14, 'rgba(255,226,160,.75)'); f.addColorStop(0.45, 'rgba(255,190,110,.2)'); f.addColorStop(1, 'rgba(255,170,90,0)');
  g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  return (dot = new THREE.CanvasTexture(c));
}

/** Sun, sky and lamps. The day moves with the shop clock unless a mood holds it still. */
export function Light({ shadow, s }: { shadow: number; s: GameState }) {
  const sun = useRef<THREE.DirectionalLight>(null), dome = useRef<THREE.HemisphereLight>(null), lamps = useRef<THREE.Group>(null);
  const now = useRef<(Sky & { bright: number; tint: THREE.Color; ready: boolean }) | null>(null), want = useMemo(() => ({ bg: new THREE.Color(), sun: new THREE.Color(), hemi: new THREE.Color(), ground: new THREE.Color(), tint: new THREE.Color(), soft: new THREE.Color() }), []);
  const spots = useMemo(() => lampSpots(s), [s.furniture, s.shop.level]); // eslint-disable-line react-hooks/exhaustive-deps
  const halos = useMemo(() => [...POSTS, ...s.furniture.filter((f) => !f.boxed && (FURNITURE_BY_ID.get(f.kind)?.group === 'light' || f.kind === 'lamppost')).slice(0, 24).map((f) => [f.x, f.kind === 'lamppost' ? 2.2 * f.s : FURNITURE_BY_ID.get(f.kind)!.h * f.s * 0.82, f.z] as const)], [s.furniture]);
  const glow = useMemo(() => new THREE.SpriteMaterial({ map: halo(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }), []);
  const bulbs = useMemo(() => build(POSTS.map((p) => ball(0.17, ...p, '#fff2c4'))), []);
  const count = shadow > 0 ? LIGHTS : 2;
  useFrame(({ scene, gl }, raw) => {
    const m = rt.mood ?? s.shop.mood, clock = useGame.getState().game?.clock ?? 11 * 60;
    const day = THREE.MathUtils.clamp((clock - OPEN_AT) / (CLOSE_AT - OPEN_AT), 0, 1), dusk = THREE.MathUtils.smoothstep(day, 0.68, 1);
    const a = m.sky === 'clock' ? SKY.day : SKY[m.sky], b = m.sky === 'clock' ? SKY.sunset : a, k = m.sky === 'clock' ? dusk : 0, mix = THREE.MathUtils.lerp;
    tintOf(m, want.tint);
    want.soft.copy(WHITE).lerp(want.tint, 0.6);
    want.bg.copy(a.bg).lerp(b.bg, k).multiply(want.soft); want.sun.copy(a.sun).lerp(b.sun, k).multiply(want.tint); want.hemi.copy(a.hemi).lerp(b.hemi, k).multiply(want.tint); want.ground.copy(a.ground).lerp(b.ground, k).multiply(want.tint);
    const sunI = mix(a.sunI, b.sunI, k), hemiI = mix(a.hemiI, b.hemiI, k), lit = m.sky === 'clock' ? m.glow * (0.3 + 0.7 * dusk) + 0.2 * dusk : m.glow;
    const n = (now.current ??= { bg: new THREE.Color(), sun: new THREE.Color(), hemi: new THREE.Color(), ground: new THREE.Color(), tint: new THREE.Color(), sunI, hemiI, bright: m.bright, ready: false });
    const e = n.ready ? 1 - Math.exp(-4.5 * Math.min(raw, 0.05)) : 1;
    n.ready = true;
    n.bg.lerp(want.bg, e); n.sun.lerp(want.sun, e); n.hemi.lerp(want.hemi, e); n.ground.lerp(want.ground, e); n.tint.lerp(want.tint, e);
    n.sunI = mix(n.sunI, sunI, e); n.hemiI = mix(n.hemiI, hemiI, e); n.bright = mix(n.bright, m.bright, e);
    air.glow = mix(air.glow, lit, e); air.tint.copy(n.tint); air.level = THREE.MathUtils.clamp(n.hemiI / 1.75 + air.glow * 0.25, 0.2, 1.1);
    const ui = useUi.getState(), target = ui.screen === 'menu' || ui.win?.id === 'mood' ? { x: 0, z: 1 } : ui.win?.id === 'build' ? buildCam : rt.player;
    if (sun.current) {
      sun.current.position.set(target.x + 7 - day * 11, 13 - dusk * 3.5, target.z + 8.5);
      sun.current.target.position.set(target.x, 0, target.z);
      sun.current.target.updateMatrixWorld();
      sun.current.color.copy(n.sun); sun.current.intensity = n.sunI;
    }
    if (dome.current) { dome.current.color.copy(n.hemi); dome.current.groundColor.copy(n.ground); dome.current.intensity = n.hemiI; }
    lamps.current?.children.forEach((l, i) => { (l as THREE.PointLight).intensity = air.glow * (i === count - 1 ? 9 : 13) * (count < LIGHTS ? 1.35 : 1); });
    glow.opacity = Math.min(1, air.glow * 0.95); GLOW_POWER.value = 0.42 + air.glow * 0.5;
    gl.toneMappingExposure = 1.02 * n.bright;
    if (scene.background instanceof THREE.Color) scene.background.copy(n.bg);
    if (scene.fog) scene.fog.color.copy(n.bg);
  }, -1);
  const shown = count === LIGHTS ? spots : [spots[0]!, spots[LIGHTS - 1]!];
  return (
    <>
      <color attach="background" args={['#d8eef5']} />
      <fog attach="fog" args={['#d8eef5', 30, 78]} />
      <hemisphereLight ref={dome} args={['#fff8f0', '#f1cdb5', 1.75]} />
      <directionalLight ref={sun} castShadow={shadow > 0} shadow-mapSize={[shadow || 512, shadow || 512]} shadow-bias={-0.0004} shadow-normalBias={0.035} shadow-radius={5}>
        <orthographicCamera attach="shadow-camera" args={[-15, 15, 15, -15, 1, 44]} />
      </directionalLight>
      <group ref={lamps}>{shown.map((p, i) => <pointLight key={i} position={p} color={LAMP} intensity={0} distance={11} decay={1.7} />)}</group>
      <mesh geometry={bulbs} material={GLOW} />
      {halos.map((p, i) => <sprite key={i} material={glow} position={[p[0], p[1], p[2]]} scale={i < POSTS.length ? 2.1 : 1.35} />)}
    </>
  );
}

const DROPS = 420, AREA = { x: 34, z: 26, y: 10 };
const LOOKS = {
  petals: { c: '#ff9dbd', size: [0.085, 0.016, 0.115], fall: 0.75, drift: 0.8 }, leaves: { c: '#e08a3c', size: [0.11, 0.018, 0.145], fall: 0.95, drift: 1.0 },
  snow: { c: '#ffffff', size: [0.06, 0.06, 0.06], fall: 0.8, drift: 0.35 }, rain: { c: '#a9c9e8', size: [0.014, 0.42, 0.014], fall: 11, drift: 0 }, fireflies: { c: '#ffe98a', size: [0.045, 0.045, 0.045], fall: 0, drift: 0.7 },
} as const;
/** Petals, leaves, rain, snow or fireflies, outside only: the shop has a roof even when you can see in. */
export function Weather({ s, low }: { s: GameState; low: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null), seeds = useMemo(() => Array.from({ length: DROPS }, (_, i) => { const r = (k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }; return [r(1), r(2), r(3), r(4)] as const; }), []);
  const tools = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), z: new THREE.Vector3(), t: 0 }), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), []);
  useFrame((_, raw) => {
    const effect = (rt.mood ?? s.shop.mood).effect, i3 = mesh.current;
    if (!i3) return;
    i3.visible = effect !== 'none';
    if (effect === 'none') return;
    const L = LOOKS[effect], room = roomOf(s.shop.level), { m, q, e, p, z } = tools, n = effect === 'fireflies' ? 46 : low ? 140 : effect === 'rain' ? DROPS : 260;
    const t = (tools.t += Math.min(raw, 0.05)), target = useUi.getState().screen === 'menu' || useUi.getState().win?.id === 'mood' ? { x: 0, z: 2 } : rt.player;
    i3.count = n;
    mat.color.set(L.c); mat.opacity = effect === 'rain' ? 0.7 : effect === 'fireflies' ? 1 : 0.95;
    if (effect !== 'fireflies') mat.color.multiplyScalar(0.55 + 0.45 * air.level);
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = seeds[i]!;
      const wrap = (v: number, size: number, at: number) => at + ((((v * size - at) % size) + size * 1.5) % size) - size / 2;
      const x = wrap(a, AREA.x, target.x) + Math.sin(t * (0.6 + d) + i) * L.drift, zz = wrap(b, AREA.z, target.z) + Math.cos(t * (0.5 + c) + i * 2) * L.drift * 0.7;
      const y = effect === 'fireflies' ? 0.5 + c * 1.9 + Math.sin(t * (0.8 + d) + i) * 0.3 : (((c - (t * L.fall * (0.75 + d * 0.5)) / AREA.y) % 1) + 1) % 1 * AREA.y;
      const inside = x > room.minX - 0.6 && x < room.maxX + 0.6 && zz > room.minZ - 0.4 && zz < room.maxZ + 0.7;
      const pulse = effect === 'fireflies' ? Math.max(0, Math.sin(t * (1.3 + d) + i * 1.7)) : 1;
      p.set(x, y, zz); if (L.fall < 5) e.set(t * (1 + d) + i, t * 0.7 + i, i); else e.set(0, 0, 0);
      m.compose(p, q.setFromEuler(e), z.set(L.size[0], L.size[1], L.size[2]).multiplyScalar(inside ? 0 : pulse));
      i3.setMatrixAt(i, m);
    }
    i3.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[undefined, undefined, DROPS]} material={mat} frustumCulled={false} visible={false}><sphereGeometry args={[1, 7, 5]} /></instancedMesh>;
}
