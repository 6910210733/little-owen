import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import type { Look } from '../../core/schema';
import { chibiGeometry, ELBOW, reach } from '../assets/chibi';
import { SKIN } from '../assets/build';
import { faceFor, poseFor, rest, type Drive, type Pose } from '../pose';
export type { Drive } from '../pose';

/** Everyone is drawn a little bigger than modelled, so faces clear the counters. */
export const SCALE = 1.2;

export function Chibi({ look, drive, held, seed = 0, shadow = true }: { look: Look; drive: () => Drive; held?: ReactNode; seed?: number; shadow?: boolean }) {
  const geo = useMemo(() => chibiGeometry(look), [look]), at = reach(look);
  const outer = useRef<THREE.Group>(null), foreL = useRef<THREE.Mesh>(null), foreR = useRef<THREE.Mesh>(null), step = useRef(seed), pace = useRef(0), way = useRef<number | null>(null), lean = useRef(0);
  const body = useRef<THREE.Group>(null), head = useRef<THREE.Group>(null), face = useRef<THREE.Mesh>(null), torso = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Mesh>(null), armR = useRef<THREE.Mesh>(null), legL = useRef<THREE.Mesh>(null), legR = useRef<THREE.Mesh>(null);
  const cur = useRef<Pose>({ ...rest });
  const time = useRef(seed * 1.7), since = useRef(0), was = useRef('');
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    time.current += dt;
    const d = drive();
    since.current = was.current === d.anim ? since.current + dt : 0; was.current = d.anim;
    // Feet keep time with the ground: quicker steps the faster you go, and speed that builds and fades instead of switching.
    const going = d.anim === 'walk' || d.anim === 'run';
    pace.current += ((going ? d.speed : 0) - pace.current) * (1 - Math.exp(-(going ? 9 : 12) * dt));
    if (pace.current > 0.05) step.current += (4 + pace.current * 2.25) * dt;
    const want = poseFor(going ? { ...d, speed: pace.current } : d, time.current, since.current, step.current);
    // Lean into a turn, like anyone does.
    const facing = outer.current?.parent?.rotation.y ?? 0, spun = way.current === null ? 0 : ((((facing - way.current) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    way.current = facing;
    lean.current += (THREE.MathUtils.clamp((spun / Math.max(dt, 0.008)) * pace.current * 0.011, -0.17, 0.17) - lean.current) * (1 - Math.exp(-8 * dt));
    const c = cur.current;
    // After a twirl, carry on from the nearest way round instead of unwinding.
    if (!want.yaw && Math.abs(c.yaw) > Math.PI) c.yaw -= Math.round(c.yaw / (Math.PI * 2)) * Math.PI * 2;
    const k = 1 - Math.exp(-(d.anim === 'run' ? 30 : going ? 24 : 13) * dt);
    for (const key of Object.keys(c) as (keyof Pose)[]) c[key] += (want[key] - c[key]) * k;
    if (!body.current || !head.current || !armL.current || !armR.current || !legL.current || !legR.current || !torso.current || !face.current) return;
    if (!foreL.current || !foreR.current) return;
    body.current.position.set(c.sway, 0.23 + c.bob, 0);
    body.current.rotation.set(0, c.yaw, c.roll - lean.current);
    body.current.scale.set(1 - c.squash * 0.5, 1 + c.squash, 1 - c.squash * 0.5);
    torso.current.rotation.set(c.lean, c.twist, -c.roll * 0.6);
    head.current.rotation.set(c.headX - c.lean * 0.6, c.headY - c.twist, c.headZ + lean.current * 0.6);
    armL.current.rotation.set(c.armLx, 0, c.armLz); armR.current.rotation.set(c.armRx, 0, c.armRz); foreL.current.rotation.x = c.foreL; foreR.current.rotation.x = c.foreR;
    legL.current.rotation.x = c.legL; legR.current.rotation.x = c.legR; legL.current.position.y = 0.02 + c.liftL; legR.current.position.y = 0.02 + c.liftR;
    // Whichever foot is down stays flat on the floor while the hips tip above it.
    legL.current.rotation.z = legR.current.rotation.z = -c.roll;
    const blink = (time.current + seed) % 3.6 < 0.13;
    const f = faceFor(d);
    face.current.geometry = geo.faces[blink && (f === 'normal' || f === 'angry') ? 'blink' : f];
  });
  return (
    <group scale={SCALE} ref={outer}><group ref={body}>
      <mesh ref={legL} geometry={geo.leg} material={SKIN} position={[at.leg, 0.02, 0]} castShadow={shadow} />
      <mesh ref={legR} geometry={geo.leg} material={SKIN} position={[-at.leg, 0.02, 0]} castShadow={shadow} />
      <group ref={torso}>
        <mesh geometry={geo.torso} material={SKIN} castShadow={shadow} />
        <mesh ref={armL} geometry={geo.arm} material={SKIN} position={[at.arm, 0.335, 0]} castShadow={shadow}><mesh ref={foreL} geometry={geo.fore} material={SKIN} position={[0, -ELBOW, 0]} castShadow={shadow} /></mesh>
        <mesh ref={armR} geometry={geo.arm} material={SKIN} position={[-at.arm, 0.335, 0]} castShadow={shadow}><mesh ref={foreR} geometry={geo.fore} material={SKIN} position={[0, -ELBOW, 0]} castShadow={shadow} /></mesh>
        <group ref={head} position={[0, 0.4, 0]}>
          <mesh geometry={geo.head} material={SKIN} castShadow={shadow} />
          <mesh ref={face} geometry={geo.faces.normal} material={SKIN} />
        </group>
        {held && <group position={[0, 0.2, 0.34]}>{held}</group>}
      </group>
    </group></group>
  );
}
