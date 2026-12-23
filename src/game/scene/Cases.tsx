import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { sfx } from '../../audio/audio';
import { takenCakes } from '../../core/customers';
import { caseFor } from '../../core/game';
import { versionOf } from '../../core/recipe';
import type { GameState, Product } from '../../core/schema';
import { t } from '../../i18n';
import { useSettings } from '../../store/settings';
import { useUi } from '../../store/ui';
import { build, GLASS, GLAZE } from '../assets/build';
import { CAKE_SPOTS, CASE, caseDoor, DISPLAY_SPOTS, heatLamps, LAMPS } from '../assets/models';
import { signTexture } from '../assets/textures';
import { station } from '../layout';
import { rt } from '../runtime';
import { Batch } from './Food';

function Shelf({ s, p, count, at, scale }: { s: GameState; p: Product; count: number; at: readonly [number, number, number]; scale: number }) {
  const r = s.recipes.find((x) => x.id === p.recipeId);
  return r && count > 0 ? <group position={[...at]}><Batch recipe={versionOf(r, p.v)} state={p.quality.doneness} deco={p.deco} frost={p.frost} count={count} scale={scale} /></group> : null;
}

let gradient: THREE.Texture | null = null;
/** A soft round glow, bright in the middle. */
function pool() {
  if (gradient) return gradient;
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const g = c.getContext('2d')!, f = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  f.addColorStop(0, 'rgba(255,150,60,.95)'); f.addColorStop(0.5, 'rgba(255,128,40,.4)'); f.addColorStop(1, 'rgba(255,110,30,0)');
  g.fillStyle = f; g.fillRect(0, 0, 96, 96);
  return (gradient = new THREE.CanvasTexture(c));
}

/** The counter case: heat lamps that never go off, and the bakes keeping warm beneath them. */
export function WarmCase({ s, low }: { s: GameState | null; /** Phones on low graphics keep the glow but skip the real light. */ low: boolean }) {
  const d = station('display'), lamps = useMemo(() => build(heatLamps()), []), steam = useRef<THREE.InstancedMesh>(null), m = useMemo(() => new THREE.Matrix4(), []);
  const beam = useMemo(() => {
    // Light falling from the lamps, fading as it goes.
    const g = new THREE.CylinderGeometry(0.1, 0.4, 0.26, 28, 1, true), p = g.getAttribute('position'), c = new Float32Array(p.count * 3), warm = new THREE.Color('#ff9a3c');
    for (let i = 0; i < p.count; i++) { const k = p.getY(i) > 0 ? 0.5 : 0; c.set([warm.r * k, warm.g * k, warm.b * k], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  }, []);
  const mats = useMemo(() => ({ beam: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0.42, fog: false }), pool: new THREE.MeshBasicMaterial({ map: pool(), transparent: true, depthWrite: false, opacity: 0.6, fog: false }), bulb: new THREE.MeshBasicMaterial({ color: '#fff0c2' }), halo: new THREE.SpriteMaterial({ map: pool(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.75, fog: false }) }), []);
  const warm = s?.display.filter((p) => caseFor(s, p) === 'display').slice(0, DISPLAY_SPOTS.length) ?? [];
  useFrame(({ clock }) => {
    mats.beam.opacity = 0.42 + Math.sin(clock.elapsedTime * 2.1) * 0.02;
    if (!steam.current) return;
    for (let i = 0; i < 16; i++) { const spot = DISPLAY_SPOTS[i % 8]!, on = (i % 8) < warm.length, life = (clock.elapsedTime * 0.32 + i * 0.381) % 1, k = on ? Math.sin(life * Math.PI) * 0.034 : 0; m.makeScale(k, k * 1.3, k).setPosition(spot.x + Math.sin(i * 4.1 + life * 5) * 0.12, spot.y + 0.12 + life * 0.2, spot.z + Math.cos(i * 2.7) * 0.08); steam.current.setMatrixAt(i, m); }
    steam.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group position={[d.x, 0, d.z]}>
      <mesh geometry={lamps} material={GLAZE} />
      {LAMPS.map((x) => <group key={x} position={[x, 0, -0.08]}><mesh position-y={1.115} material={mats.bulb}><sphereGeometry args={[0.032, 14, 10]} /></mesh><sprite position={[0, 1.1, 0.05]} scale={[0.52, 0.42, 1]} material={mats.halo} /><mesh position-y={0.985} geometry={beam} material={mats.beam} /><mesh rotation-x={-Math.PI / 2} position-y={0.8545} material={mats.pool}><planeGeometry args={[1.06, 0.46]} /></mesh><mesh rotation-x={-Math.PI / 2} position={[0, 0.503, 0.12]} material={mats.pool}><planeGeometry args={[1.06, 0.7]} /></mesh></group>)}
      {!low && <pointLight position={[0, 1.02, 0.3]} color="#ff9d4a" intensity={0.75} distance={3.0} decay={1.5} />}
      <instancedMesh ref={steam} args={[undefined, undefined, 16]} frustumCulled={false}><sphereGeometry args={[1, 9, 7]} /><meshBasicMaterial color="#fffaf0" transparent opacity={0.16} depthWrite={false} /></instancedMesh>
      {s && warm.map((p, i) => { const at = DISPLAY_SPOTS[i]!; return <Shelf key={p.id} s={s} p={p} count={p.qty} at={[at.x, at.y, at.z]} scale={0.82} />; })}
      <mesh position={[0, 0.86, 0.36]} material={GLASS}><boxGeometry args={[4.34, 0.72, 0.015]} /></mesh>
      <mesh position={[0, 1.23, 0]} material={GLASS}><boxGeometry args={[4.3, 0.012, 0.7]} /></mesh>
      {[-2.16, 2.16].map((x) => <mesh key={x} position={[x, 0.86, 0]} material={GLASS}><boxGeometry args={[0.015, 0.72, 0.7]} /></mesh>)}
    </group>
  );
}

/** The cake fridge: cool light, glass all round, and doors guests open for themselves. */
export function ColdCase({ s, low }: { s: GameState | null; low: boolean }) {
  const c = station('cakes'), lang = useSettings((x) => x.lang), doors = useMemo(() => [build(caseDoor(1)), build(caseDoor(-1))], []), refs = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)] as const, open = useRef([0, 0]), was = useRef([false, false]), mist = useRef<THREE.InstancedMesh>(null), m = useMemo(() => new THREE.Matrix4(), []);
  const sign = useMemo(() => signTexture([t('cakes_sign')], '#fffaf0', '#2f7359', 768, 104, 62), [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => sign.dispose(), [sign]);
  const led = useMemo(() => new THREE.MeshBasicMaterial({ color: '#f4fcff' }), []), [taken, setTaken] = useState('');
  useFrame(({ clock }, raw) => {
    // Whoever is standing at a door opens it; you see in when you look through the shelves.
    const look = useUi.getState().win?.app === 'cakes' && useUi.getState().win?.id === 'display';
    const want = [look, look];
    for (const a of rt.sim.agents) if (a.state === 'PICK' && !a.moving && a.t > 0.1 && a.t < 1.95) want[a.pos.x < c.x ? 0 : 1] = true;
    for (const i of [0, 1] as const) {
      if (want[i] !== was.current[i]) { was.current[i] = want[i]!; sfx('fridge'); }
      open.current[i]! += ((want[i] ? 1 : 0) - open.current[i]!) * (1 - Math.exp(-(want[i] ? 6.5 : 5) * Math.min(raw, 0.05)));
      if (refs[i].current) refs[i].current!.rotation.y = (i ? 1 : -1) * open.current[i]! * 1.45;
    }
    if (mist.current) {
      const any = Math.max(open.current[0]!, open.current[1]!);
      mist.current.visible = any > 0.05;
      for (let i = 0; i < 10; i++) { const life = (clock.elapsedTime * 0.5 + i / 10) % 1, k = Math.sin(life * Math.PI) * 0.11 * (open.current[i % 2]! > 0.2 ? open.current[i % 2]! : 0); m.makeScale(k, k * 0.6, k).setPosition((i % 2 ? 1 : -1) * 0.4 + Math.sin(i * 9.1) * 0.24, 0.62 - life * 0.42, 0.34 + life * 0.42); mist.current.setMatrixAt(i, m); }
      mist.current.instanceMatrix.needsUpdate = true;
    }
    const now = s ? [...takenCakes(rt.sim.agents, s)].map(([id, n]) => `${id}:${n}`).join() : '';
    if (now !== taken) setTaken(now);
  });
  const gone = new Map(taken ? taken.split(',').map((x): [string, number] => { const i = x.lastIndexOf(':'); return [x.slice(0, i), Number(x.slice(i + 1))]; }) : []);
  const cold = (s?.display.filter((p) => caseFor(s, p) === 'cakes') ?? []).map((p) => { const off = Math.min(p.qty, gone.get(p.recipeId) ?? 0); gone.set(p.recipeId, (gone.get(p.recipeId) ?? 0) - off); return { p, count: p.qty - off }; }).slice(0, CAKE_SPOTS.length);
  const mid = (CASE.bottom + CASE.top) / 2, tall = CASE.top - CASE.bottom;
  return (
    <group position={[c.x, 0, c.z]}>
      {[0.268, 0.732, 1.198].map((y, i) => <mesh key={y} position={[0, y + (i === 2 ? 0.405 : 0.427), 0.245]} material={led}><boxGeometry args={[1.56, 0.012, 0.018]} /></mesh>)}
      {!low && <pointLight position={[0, 1.0, 0.25]} color="#dff4ff" intensity={1.1} distance={2.2} decay={1.6} />}
      {s && cold.map(({ p, count }, i) => { const at = CAKE_SPOTS[i]!; return <Shelf key={p.id} s={s} p={p} count={count} at={[at.x, at.y, at.z]} scale={0.72} />; })}
      <mesh position={[0, mid, -0.36]} material={GLASS}><boxGeometry args={[1.6, tall, 0.012]} /></mesh>
      {[-0.83, 0.83].map((x) => <mesh key={x} position={[x, mid, -0.015]} material={GLASS}><boxGeometry args={[0.012, tall, 0.64]} /></mesh>)}
      {[0, 1].map((i) => <group key={i} ref={refs[i as 0 | 1]} position={[(i ? 1 : -1) * 0.805, mid, CASE.front - 0.012]}><mesh geometry={doors[i]!} material={GLAZE} castShadow /><mesh position-x={(i ? -1 : 1) * 0.4} material={GLASS}><boxGeometry args={[0.74, 1.3, 0.01]} /></mesh></group>)}
      <instancedMesh ref={mist} args={[undefined, undefined, 10]} frustumCulled={false}><sphereGeometry args={[1, 9, 7]} /><meshBasicMaterial color="#eefaff" transparent opacity={0.3} depthWrite={false} /></instancedMesh>
      <mesh position={[0, 1.72, 0.413]}><planeGeometry args={[1.2, 0.1625]} /><meshStandardMaterial map={sign} roughness={0.8} /></mesh>
    </group>
  );
}
