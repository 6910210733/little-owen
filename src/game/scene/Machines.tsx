import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import type { MachineId } from '../../core/data/machines';
import { versionOf } from '../../core/recipe';
import type { GameState, Work } from '../../core/schema';
import { useUi } from '../../store/ui';
import { TimerBubble } from '../../ui/Bubbles';
import { build, GLAZE } from '../assets/build';
import { crumbColor } from '../assets/food';
import * as M from '../assets/models';
import { station } from '../layout';
import { rt } from '../runtime';
import { timerOf } from '../timers';
import { WorkModel } from './Food';

const at = (s: GameState | null, id: MachineId, slot: number) => s?.work.find((w) => w.loc === `${id}:${slot}`);
const leaving = (w: Work | undefined) => !!w && rt.machine.take?.id === w.id;
const ease = (a: number, b: number, k: number, raw: number) => a + (b - a) * (1 - Math.exp(-k * Math.min(raw, 0.05)));
const colorOf = (s: GameState, w: Work) => crumbColor(versionOf(s.recipes.find((r) => r.id === w.recipeId)!, w.v), 'dough');
const PUFF = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.32, depthWrite: false });

/** Soft white puffs rising from a spot. */
function Puffs({ on, x = 0, y, z = 0, wide = 0.12, n = 6 }: { on: () => boolean; x?: number; y: number; z?: number; wide?: number; n?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null), m = useMemo(() => new THREE.Matrix4(), []), k = useRef(0);
  useFrame(({ clock }, raw) => {
    if (!mesh.current) return;
    k.current = ease(k.current, on() ? 1 : 0, 3, raw);
    mesh.current.visible = k.current > 0.03;
    if (!mesh.current.visible) return;
    for (let i = 0; i < n; i++) { const life = (clock.elapsedTime * 0.45 + i / n) % 1, size = Math.sin(life * Math.PI) * 0.075 * k.current; m.makeScale(size, size, size).setPosition(x + Math.sin(i * 5.3 + life * 4) * wide, y + life * 0.55, z + Math.cos(i * 3.1) * wide * 0.6); mesh.current.setMatrixAt(i, m); }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[undefined, undefined, n]} material={PUFF} frustumCulled={false}><sphereGeometry args={[1, 9, 7]} /></instancedMesh>;
}
const Bubble = ({ s, w, pos }: { s: GameState; w: Work; pos: [number, number, number] }) => {
  const t = timerOf(s, w), close = useUi((u) => u.win?.id === 'machine');
  return t && !close ? <Html center position={pos} zIndexRange={[8, 0]} pointerEvents="none"><TimerBubble recipe={versionOf(s.recipes.find((r) => r.id === w.recipeId)!, w.v)} t={t} /></Html> : null;
};
const Place = ({ id, children }: { id: MachineId; children: ReactNode }) => { const p = station(id); return <group position={[p.x, 0, p.z]}>{children}</group>; };

// ---- frying: baskets that dip into bubbling oil ----
function FryWell({ s, slot, basket }: { s: GameState | null; slot: number; basket: THREE.BufferGeometry }) {
  const w = at(s, 'fryer', slot), x = (slot ? 1 : -1) * M.FRYER.side, g = useRef<THREE.Group>(null), pops = useRef<THREE.InstancedMesh>(null), m = useMemo(() => new THREE.Matrix4(), []), y = useRef(M.FRYER.up);
  useFrame(({ clock }, raw) => {
    if (!g.current || !pops.current) return;
    const down = !!w && !leaving(w);
    y.current = ease(y.current, down ? M.FRYER.down : M.FRYER.up, down ? 5 : 7, raw);
    g.current.position.y = y.current + (down ? Math.sin(clock.elapsedTime * 9) * 0.0025 : 0);
    const busy = down && y.current < M.FRYER.oil;
    pops.current.visible = busy;
    if (!busy) return;
    for (let i = 0; i < 26; i++) { const life = (clock.elapsedTime * (1.4 + (i % 5) * 0.2) + i * 0.37) % 1, r = Math.sin(life * Math.PI) * (0.006 + (i % 4) * 0.0035); m.makeScale(r, r * 0.7, r).setPosition(Math.sin(i * 12.9) * 0.125, M.FRYER.oil + 0.002, Math.cos(i * 7.7) * 0.17 - 0.02); pops.current.setMatrixAt(i, m); }
    pops.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group position-x={x}>
      <mesh rotation-x={-Math.PI / 2} position={[0, M.FRYER.oil, -0.02]}><planeGeometry args={[0.33, 0.45]} /><meshStandardMaterial color="#e8a531" roughness={0.12} transparent opacity={0.82} /></mesh>
      <group ref={g} position={[0, M.FRYER.up, -0.02]}><mesh geometry={basket} material={GLAZE} castShadow />{s && w && <group position-y={-0.004} rotation-y={Math.PI / 2}><WorkModel s={s} w={w} scale={0.56} loose /></group>}</group>
      <instancedMesh ref={pops} args={[undefined, undefined, 26]} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#ffe3a0" roughness={0.2} /></instancedMesh>
      <Puffs on={() => !!w && !leaving(w)} y={1.15} wide={0.09} n={4} />
      {s && w && <Bubble s={s} w={w} pos={[0, 1.72 + slot * 0.42, 0.1]} />}
    </group>
  );
}

// ---- waffles: lids that close, and a light that says when ----
function Iron({ s, slot, lid }: { s: GameState | null; slot: number; lid: THREE.BufferGeometry }) {
  const w = at(s, 'waffle', slot), g = useRef<THREE.Group>(null), lamp = useMemo(() => new THREE.MeshBasicMaterial({ color: '#8f7a70' }), []), turn = useRef(-1.25), t = s && w ? timerOf(s, w) : null;
  useFrame((_, raw) => {
    if (!g.current) return;
    turn.current = ease(turn.current, w && !leaving(w) ? 0 : -1.25, w ? 4.5 : 7, raw); g.current.rotation.x = turn.current;
    // A little lift as the waffle rises.
    g.current.position.y = M.WAFFLE.plate + (t && turn.current > -0.1 ? Math.min(1, t.ratio) * 0.014 : 0);
    lamp.color.set(!t ? '#8f7a70' : t.hot ? '#ff4a3a' : t.ready ? '#6ed39a' : '#ffb23e');
  });
  return (
    <group position-x={(slot ? 1 : -1) * M.WAFFLE.side}>
      <group ref={g} position={[0, M.WAFFLE.plate, M.WAFFLE.hinge]}><mesh geometry={lid} material={GLAZE} castShadow /></group>
      {s && w && <group position={[0, M.WAFFLE.plate - 0.013, 0]}><WorkModel s={s} w={w} scale={0.4} loose /></group>}
      <mesh position={[0.06, 0.93, 0.176]} material={lamp}><sphereGeometry args={[0.012, 10, 8]} /></mesh>
      <Puffs on={() => !!w && !leaving(w)} y={1.05} wide={0.15} n={4} />
      {s && w && <Bubble s={s} w={w} pos={[0, 1.5 + slot * 0.42, 0.1]} />}
    </group>
  );
}

// ---- steaming: a bamboo stack whose lid comes off ----
function Steamer({ s }: { s: GameState | null }) {
  const tier = useMemo(() => build(M.steamTier()), []), top = useMemo(() => build(M.steamLid()), []), a = at(s, 'steamer', 0), b = at(s, 'steamer', 1), lid = useRef<THREE.Group>(null), open = useRef(1), upper = useRef<THREE.Group>(null), side = useRef(0);
  useFrame(({ clock }, raw) => {
    if (!lid.current || !upper.current) return;
    const busy = !!(a || b), taking = leaving(a) || leaving(b);
    open.current = ease(open.current, busy && !taking ? 0 : 1, taking ? 9 : 5, raw);
    // To reach the lower tier, the upper one is lifted aside.
    side.current = ease(side.current, leaving(a) ? 1 : 0, 9, raw);
    upper.current.position.set(side.current * 0.12, M.STEAMER.tiers[1]! + side.current * 0.22, 0);
    const k = open.current, rattle = busy && k < 0.05 ? Math.sin(clock.elapsedTime * 31) * 0.0018 : 0;
    lid.current.position.set(0, M.STEAMER.lid + k * 0.16 + side.current * 0.22 + rattle, -k * 0.19); lid.current.rotation.x = -k * 0.95;
  });
  return (
    <Place id="steamer">
      <group position-y={M.STEAMER.tiers[0]!}><mesh geometry={tier} material={GLAZE} castShadow receiveShadow />{s && a && <group position-y={-0.008}><WorkModel s={s} w={a} scale={0.7} loose /></group>}</group>
      <group ref={upper} position-y={M.STEAMER.tiers[1]!}><mesh geometry={tier} material={GLAZE} castShadow receiveShadow />{s && b && <group position-y={-0.008}><WorkModel s={s} w={b} scale={0.7} loose /></group>}</group>
      <group ref={lid} position-y={M.STEAMER.lid}><mesh geometry={top} material={GLAZE} castShadow /></group>
      <Puffs on={() => !!(a || b)} y={1.32} wide={0.2} n={9} />
      {s && [a, b].map((w, i) => w && <Bubble key={w.id} s={s} w={w} pos={[0, 1.78 + i * 0.42, 0.1]} />)}
    </Place>
  );
}

// ---- mixing: the head comes down and the whisk goes round and round ----
function Mixer({ s }: { s: GameState | null }) {
  const w = at(s, 'mixer', 0), head = useMemo(() => build(M.mixerHead()), []), hook = useMemo(() => build(M.mixerHook()), []), top = useRef<THREE.Group>(null), tool = useRef<THREE.Group>(null), tilt = useRef(-0.72), speed = useRef(0), angle = useRef(0), body = useRef<THREE.Group>(null);
  const t = s && w ? timerOf(s, w) : null;
  useFrame((_, raw) => {
    if (!top.current || !tool.current || !body.current) return;
    const down = !!w && !leaving(w);
    tilt.current = ease(tilt.current, down ? 0 : -0.72, 6, raw); top.current.rotation.x = tilt.current;
    speed.current = ease(speed.current, down && tilt.current > -0.06 ? 9 : 0, 2.5, raw); angle.current += speed.current * Math.min(raw, 0.05);
    // The whisk turns on itself while it travels round the bowl.
    tool.current.position.set(Math.cos(angle.current) * 0.042, -0.1, 0.27 + Math.sin(angle.current) * 0.042); tool.current.rotation.y = angle.current * -2.6;
    body.current.position.x = Math.sin(angle.current * 6) * 0.0011 * (speed.current / 9);
  });
  return (
    <Place id="mixer">
      <group ref={body}>
        <group ref={top} position={[0, M.MIXER.pivot.y, M.MIXER.pivot.z]}><mesh geometry={head} material={GLAZE} castShadow /><group ref={tool}><mesh geometry={hook} material={GLAZE} castShadow /></group></group>
        <group position={[0, M.MIXER.bowl.y + 0.03, M.MIXER.bowl.z]}>{s && w ? <WorkModel s={s} w={w} scale={0.82} /> : <EmptyBowl />}</group>
      </group>
      {s && w && t && <Bubble s={s} w={w} pos={[0, 1.95, 0.1]} />}
    </Place>
  );
}
function EmptyBowl() { const geo = useMemo(() => build(M.mixBowl()), []); return <mesh geometry={geo} material={GLAZE} scale={0.82} castShadow receiveShadow />; }

// ---- rolling: dough runs back and forth and comes out thinner each time ----
function Sheeter({ s }: { s: GameState | null }) {
  const w = at(s, 'sheeter', 0), roll = useMemo(() => build(M.sheeterRoll()), []), wheel = useMemo(() => build(M.sheeterWheel()), []), up = useRef<THREE.Group>(null), low = useRef<THREE.Group>(null), hand = useRef<THREE.Group>(null), dough = useRef<THREE.Mesh>(null), x = useRef(0);
  const color = useMemo(() => (s && w ? colorOf(s, w) : '#fff3da'), [s?.recipes, w?.recipeId, w?.v]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = s && w ? timerOf(s, w) : null, done = Math.min(1, t?.ratio ?? 0);
  useFrame(({ clock }) => {
    if (!up.current || !low.current || !hand.current || !dough.current) return;
    const on = !!w && done < 1, now = on ? Math.sin(clock.elapsedTime * 1.7) * 0.3 : 0.32 * Math.sign(x.current || 1), move = now - x.current;
    x.current = w ? x.current + move * 0.2 : 0;
    const turn = (move * 0.2) / 0.044;
    up.current.rotation.z += turn; low.current.rotation.z -= turn; hand.current.rotation.z += turn * 0.5;
    const flat = 1 - done * 0.72, long = 0.13 + done * 0.13;
    dough.current.position.set(x.current, M.SHEETER.belt + 0.038 * flat, 0); dough.current.scale.set(long, 0.04 * flat, 0.12 + done * 0.05);
    up.current.position.y = 1.045 + 0.05 * flat;
  });
  return (
    <Place id="sheeter">
      <group ref={up} position={[0, 1.08, 0]}><mesh geometry={roll} material={GLAZE} castShadow /></group><group ref={low} position={[0, 0.94, 0]}><mesh geometry={roll} material={GLAZE} castShadow /></group>
      <group ref={hand} position={[0, 1.09, 0.275]}><mesh geometry={wheel} material={GLAZE} castShadow /></group>
      <mesh ref={dough} visible={!!w} castShadow receiveShadow><sphereGeometry args={[1, 26, 14]} /><meshStandardMaterial color={color} roughness={0.75} /></mesh>
      {s && w && <Bubble s={s} w={w} pos={[0, 1.75, 0.1]} />}
    </Place>
  );
}

/** Everything on the new machines that moves. */
export function Machines({ s }: { s: GameState | null }) {
  const basket = useMemo(() => build(M.basket()), []), lid = useMemo(() => build(M.waffleLid()), []);
  useFrame((_, raw) => {
    const t = rt.machine.take;
    if (!t) return;
    if (!s?.work.some((w) => w.id === t.id && !w.loc.startsWith('hands'))) { rt.machine.take = null; return; }
    if ((t.left -= Math.min(raw, 0.05)) <= 0) { rt.machine.take = null; t.done(); }
  });
  return (
    <>
      <Place id="fryer"><FryWell s={s} slot={0} basket={basket} /><FryWell s={s} slot={1} basket={basket} /></Place>
      <Place id="waffle"><Iron s={s} slot={0} lid={lid} /><Iron s={s} slot={1} lid={lid} /></Place>
      <Steamer s={s} /><Mixer s={s} /><Sheeter s={s} />
    </>
  );
}
