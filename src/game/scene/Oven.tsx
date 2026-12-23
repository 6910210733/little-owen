import { Html } from '@react-three/drei';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { sfx } from '../../audio/audio';
import { workHeatNeed } from '../../core/game';
import { versionOf } from '../../core/recipe';
import type { GameState, Work } from '../../core/schema';
import { run, useGame } from '../../store/game';
import { useUi } from '../../store/ui';
import { OvenBubble } from '../../ui/Bubbles';
import { build, GLAZE } from '../assets/build';
import { OVEN, ovenBars, ovenDoor, ovenKnob } from '../assets/models';
import { DIAL, dialTexture } from '../assets/textures';
import { station } from '../layout';
import { rt } from '../runtime';
import { ovenSecondsLeft } from '../timers';
import { WorkModel } from './Food';

const OUT = 0.66, WIDE = 1.42;
const sideOf = (slot: number) => slot % 2, shelfOf = (slot: number) => (slot > 1 ? 1 : 0);
const slotOf = (w: Work) => Number(w.loc.split(':')[1]);
/** Which way the knob points: straight down-left at 100, round to down-right at 260. */
const turnFor = (t: number) => DIAL.sweep / 2 - ((t - DIAL.from) / (DIAL.to - DIAL.from)) * DIAL.sweep;
const snap = (t: number) => Math.round(THREE.MathUtils.clamp(t, DIAL.from, DIAL.to) / 5) * 5;
export const setHeat = (t: number) => { const temp = snap(t), s = useGame.getState().game; if (s && temp !== s.ovenTemp) { run('setOvenTemp', { temp }); sfx('tick'); } };

/** How far each door is open and each tray is out, shared by the pieces below. */
interface Moving { door: [number, number]; needs: [boolean, boolean]; heat: number }

/** A tray on its shelf. New ones slide in once the door is down; ones being taken slide out first. */
function Tray({ s, w, m }: { s: GameState; w: Work; m: Moving }) {
  const g = useRef<THREE.Group>(null), rise = useRef<THREE.Group>(null), out = useRef(w.bakeMin < 0.4 ? 1 : 0), slot = slotOf(w), side = sideOf(slot);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), taking = rt.oven.take?.id === w.id;
    if (!g.current || !rise.current) return;
    if (taking || out.current > 0.01) m.needs[side as 0 | 1] = true;
    if (m.door[side as 0 | 1] > 0.8) out.current = THREE.MathUtils.clamp(out.current + (taking ? 1 : -1) * dt * 1.9, 0, 1);
    const e = out.current * out.current * (3 - 2 * out.current);
    g.current.position.set((side ? 1 : -1) * OVEN.side, OVEN.shelf[shelfOf(slot)]! + 0.004, -0.01 + e * OUT);
    // Everything swells a little as it bakes.
    const k = Math.min(1, w.heat / workHeatNeed(s, w) / 0.85);
    rise.current.scale.set(1, 0.8 + 0.2 * k, 1);
    if (taking && out.current >= 1) { const { done } = rt.oven.take!; rt.oven.take = null; done(); }
    // Ahead of the doors, which look at what the trays need.
  }, -0.8);
  return <group ref={g}><group ref={rise}><WorkModel s={s} w={w} scale={0.84} tin /></group></group>;
}

function Door({ side, m, geo, glass }: { side: 0 | 1; m: Moving; geo: THREE.BufferGeometry; glass: THREE.Material }) {
  const g = useRef<THREE.Group>(null), was = useRef(false);
  useFrame((_, raw) => {
    if (!g.current) return;
    const want = m.needs[side] || rt.oven.ajar[side];
    if (want !== was.current) { was.current = want; sfx(want ? 'ovenopen' : 'ovenshut'); }
    // A sprung door: it drops, then settles.
    m.door[side] += ((want ? 1 : 0) - m.door[side]) * (1 - Math.exp(-(want ? 7.5 : 9) * Math.min(raw, 0.05)));
    g.current.rotation.x = m.door[side] * WIDE;
  });
  const click = (e: ThreeEvent<PointerEvent>) => { if (useUi.getState().win?.id !== 'oven') return; e.stopPropagation(); rt.oven.ajar[side] = !rt.oven.ajar[side]; };
  return (
    <group ref={g} position={[(side ? 1 : -1) * OVEN.side, OVEN.open.y0 - 0.005, OVEN.front + 0.022]}>
      <mesh geometry={geo} material={GLAZE} castShadow receiveShadow onPointerDown={click} />
      <mesh material={glass} position={[0, 0.325, 0]}><planeGeometry args={[0.6, 0.44]} /></mesh>
    </group>
  );
}

/** The big knob. Take hold and turn it, or roll the wheel over it. */
function Knob({ temp }: { temp: number }) {
  const g = useRef<THREE.Group>(null), geo = useMemo(() => build(ovenKnob()), []), angle = useRef(turnFor(temp));
  const { camera, size } = useThree(), [hot, setHot] = useState(false);
  const active = useUi((u) => u.win?.id === 'oven');
  useFrame((_, dt) => { angle.current += (turnFor(temp) - angle.current) * (1 - Math.exp(-16 * Math.min(dt, 0.05))); if (g.current) { g.current.rotation.z = angle.current; const k = hot ? 1.08 : 1; g.current.scale.setScalar(g.current.scale.x + (k - g.current.scale.x) * 0.2); } });
  useEffect(() => { if (!active) setHot(false); }, [active]);
  const down = (e: ThreeEvent<PointerEvent>) => {
    if (!active) return;
    e.stopPropagation();
    const mid = g.current!.getWorldPosition(new THREE.Vector3()).project(camera), cx = ((mid.x + 1) / 2) * size.width, cy = ((1 - mid.y) / 2) * size.height;
    let last = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY }, heat = useGame.getState().game!.ovenTemp;
    setHot(true);
    const move = (n: PointerEvent) => {
      const a = [last.x - cx, last.y - cy], b = [n.clientX - cx, n.clientY - cy];
      // Round the middle like a real knob; right at the middle, just sideways.
      let turn = Math.hypot(b[0]!, b[1]!) < 14 || Math.hypot(a[0]!, a[1]!) < 14 ? (n.clientX - last.x) * 0.012 : Math.atan2(b[1]!, b[0]!) - Math.atan2(a[1]!, a[0]!);
      if (turn > Math.PI) turn -= Math.PI * 2; if (turn < -Math.PI) turn += Math.PI * 2;
      last = { x: n.clientX, y: n.clientY };
      heat = THREE.MathUtils.clamp(heat + (turn / DIAL.sweep) * (DIAL.to - DIAL.from), DIAL.from, DIAL.to); setHeat(heat);
    };
    const up = () => { setHot(false); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  return (
    <group position={[OVEN.knob.x, OVEN.knob.y, OVEN.front]}>
      <group ref={g}><mesh geometry={geo} material={GLAZE} castShadow /></group>
      {active && <mesh position-z={0.04} onPointerDown={down} onPointerOver={() => setHot(true)} onPointerOut={(e) => { if (!e.buttons) setHot(false); }} onWheel={(e) => { e.stopPropagation(); setHeat(useGame.getState().game!.ovenTemp - Math.sign(e.deltaY) * 5); }}><circleGeometry args={[0.125, 24]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const a = Math.PI * 1.25 - (i / 8) * DIAL.sweep; return <mesh key={i} position={[Math.cos(a) * 0.112, Math.sin(a) * 0.112, 0.002]} rotation-z={a}><planeGeometry args={[0.018, 0.006]} /><meshBasicMaterial color="#a8506a" /></mesh>; })}
    </group>
  );
}

function Thermometer({ temp, wanted, m }: { temp: number; wanted: string; m: Moving }) {
  const needle = useRef<THREE.Group>(null), light = useMemo(() => new THREE.MeshBasicMaterial({ color: '#cf4562' }), []);
  const face = useMemo(() => dialTexture(wanted ? wanted.split(',').map(Number) : []), [wanted]);
  useEffect(() => () => face.dispose(), [face]);
  useFrame((_, raw) => {
    // The needle creeps to the new heat, and the lamp is red until it gets there.
    m.heat += (temp - m.heat) * (1 - Math.exp(-1.7 * Math.min(raw, 0.05)));
    if (needle.current) needle.current.rotation.z = turnFor(m.heat);
    light.color.set(Math.abs(temp - m.heat) > 3 ? '#ff5a4d' : '#6ed39a');
  });
  return (
    <group position={[OVEN.dial.x, OVEN.dial.y, OVEN.front]}>
      <mesh position-z={0.012} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.122, 0.126, 0.03, 32]} /><meshStandardMaterial color="#d98a63" roughness={0.35} /></mesh>
      <mesh position-z={0.0285}><circleGeometry args={[0.11, 36]} /><meshStandardMaterial map={face} roughness={0.5} /></mesh>
      <group ref={needle} position-z={0.031}><mesh position-y={0.036}><planeGeometry args={[0.009, 0.088]} /><meshBasicMaterial color="#cf4562" /></mesh></group>
      <mesh position-z={0.034}><circleGeometry args={[0.013, 16]} /><meshBasicMaterial color="#573628" /></mesh>
      <mesh position={[0.17, -0.105, 0.006]} material={light}><sphereGeometry args={[0.013, 12, 10]} /></mesh>
    </group>
  );
}

/** Everything on the oven that moves or glows. */
export function OvenParts({ s }: { s: GameState | null }) {
  const o = station('oven'), inside = s?.work.filter((w) => w.loc.startsWith('oven')) ?? [], temp = s?.ovenTemp ?? 180;
  const close = useUi((u) => u.win?.id === 'oven');
  const m = useRef<Moving>({ door: [0, 0], needs: [false, false], heat: temp }).current;
  const lamp = useRef<THREE.PointLight>(null), puffs = useRef<THREE.InstancedMesh>(null);
  const door = useMemo(() => build(ovenDoor()), []), bars = useMemo(() => build(ovenBars()), []);
  const glass = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffdcae', transparent: true, opacity: 0.2, roughness: 0.08, depthWrite: false, side: THREE.DoubleSide }), []);
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ color: '#4b322b' }), []), cold = useMemo(() => new THREE.Color('#5a4038'), []), warm = useMemo(() => new THREE.Color('#ff5a1f'), []), want = useMemo(() => new THREE.Color(), []), spot = useMemo(() => new THREE.Matrix4(), []);
  useEffect(() => { if (rt.oven.take && !inside.some((w) => w.id === rt.oven.take!.id)) rt.oven.take = null; });
  useFrame(() => { m.needs[0] = m.needs[1] = false; }, -0.9);
  useFrame(({ clock }, raw) => {
    const on = inside.length > 0 || close, k = on ? THREE.MathUtils.clamp((m.heat - 90) / 150, 0.1, 1) : 0, flick = 1 + Math.sin(clock.elapsedTime * 6) * 0.04;
    glow.color.lerp(on ? want.copy(cold).lerp(warm, k).multiplyScalar((0.7 + k * 0.6) * flick) : cold, 1 - Math.exp(-3 * Math.min(raw, 0.05)));
    if (lamp.current) lamp.current.intensity += ((on ? 0.5 + k * 0.7 : 0) * flick - lamp.current.intensity) * 0.08;
    if (puffs.current) {
      for (let i = 0; i < 10; i++) {
        const side = i % 2 ? 1 : 0, open = m.door[side as 0 | 1], life = (clock.elapsedTime * 0.75 + i / 10) % 1, size = inside.length ? Math.max(0, open - 0.3) * Math.sin(life * Math.PI) * 0.13 : 0;
        spot.makeScale(size, size, size).setPosition((side ? 1 : -1) * OVEN.side + Math.sin(i * 7 + life * 3) * 0.2, 0.62 + life * 0.75, 0.52 + life * 0.18); puffs.current.setMatrixAt(i, spot);
      }
      puffs.current.instanceMatrix.needsUpdate = true;
    }
  });
  const wanted = s ? [...new Set(inside.map((w) => versionOf(s.recipes.find((r) => r.id === w.recipeId)!, w.v).temp))].sort((a, b) => a - b).join() : '';
  return (
    <group position={[o.x, 0, o.z]}>
      <mesh geometry={bars} material={glow} />
      <pointLight ref={lamp} position={[0, 0.62, 0.36]} color="#ffb469" intensity={0} distance={1.5} decay={1.6} />
      {s && inside.map((w) => <Tray key={w.id} s={s} w={w} m={m} />)}
      <Door side={0} m={m} geo={door} glass={glass} /><Door side={1} m={m} geo={door} glass={glass} />
      <Knob temp={temp} /><Thermometer temp={temp} wanted={wanted} m={m} />
      <instancedMesh ref={puffs} args={[undefined, undefined, 10]} frustumCulled={false}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.34} depthWrite={false} /></instancedMesh>
      {s && !close && inside.map((w) => { const i = slotOf(w); return (
        <Html key={w.id} center position={[(sideOf(i) ? 1 : -1) * OVEN.side, 1.5 + shelfOf(i) * 0.55, 0.4]} zIndexRange={[8, 0]} pointerEvents="none">
          <OvenBubble recipe={versionOf(s.recipes.find((r) => r.id === w.recipeId)!, w.v)} ratio={w.heat / workHeatNeed(s, w)} left={ovenSecondsLeft(s, w)} />
        </Html>); })}
    </group>
  );
}
