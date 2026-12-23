import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import type { Look } from '../../core/schema';
import { chibiGeometry, reach } from '../assets/chibi';
import { SKIN } from '../assets/build';
import { faceFor, poseFor, rest, type Drive, type Pose } from '../pose';
export type { Drive } from '../pose';

/** Everyone is drawn a little bigger than modelled, so faces clear the counters. */
export const SCALE = 1.2;

export function Chibi({ look, drive, held, seed = 0, shadow = true }: { look: Look; drive: () => Drive; held?: ReactNode; seed?: number; shadow?: boolean }) {
  const geo = useMemo(() => chibiGeometry(look), [look]), at = reach(look);
  const body = useRef<THREE.Group>(null), head = useRef<THREE.Group>(null), face = useRef<THREE.Mesh>(null), torso = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Mesh>(null), armR = useRef<THREE.Mesh>(null), legL = useRef<THREE.Mesh>(null), legR = useRef<THREE.Mesh>(null);
  const cur = useRef<Pose>({ ...rest });
  const time = useRef(seed * 1.7), since = useRef(0), was = useRef('');
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    time.current += dt;
    const d = drive();
    since.current = was.current === d.anim ? since.current + dt : 0; was.current = d.anim;
    const want = poseFor(d, time.current, since.current);
    const c = cur.current;
    // After a twirl, carry on from the nearest way round instead of unwinding.
    if (!want.yaw && Math.abs(c.yaw) > Math.PI) c.yaw -= Math.round(c.yaw / (Math.PI * 2)) * Math.PI * 2;
    const k = 1 - Math.exp(-(d.anim === 'run' ? 26 : 17) * dt);
    for (const key of Object.keys(c) as (keyof Pose)[]) c[key] += (want[key] - c[key]) * k;
    if (!body.current || !head.current || !armL.current || !armR.current || !legL.current || !legR.current || !torso.current || !face.current) return;
    body.current.position.y = 0.23 + c.bob;
    body.current.rotation.y = c.yaw;
    body.current.scale.set(1 - c.squash * 0.5, 1 + c.squash, 1 - c.squash * 0.5);
    torso.current.rotation.set(c.lean, c.twist, 0);
    head.current.rotation.set(c.headX - c.lean * 0.6, c.headY - c.twist, c.headZ);
    armL.current.rotation.set(c.armLx, 0, c.armLz); armR.current.rotation.set(c.armRx, 0, c.armRz);
    legL.current.rotation.x = c.legL; legR.current.rotation.x = c.legR;
    const blink = (time.current + seed) % 3.6 < 0.13;
    const f = faceFor(d);
    face.current.geometry = geo.faces[blink && (f === 'normal' || f === 'angry') ? 'blink' : f];
  });
  return (
    <group scale={SCALE}><group ref={body}>
      <mesh ref={legL} geometry={geo.leg} material={SKIN} position={[at.leg, 0.02, 0]} castShadow={shadow} />
      <mesh ref={legR} geometry={geo.leg} material={SKIN} position={[-at.leg, 0.02, 0]} castShadow={shadow} />
      <group ref={torso}>
        <mesh geometry={geo.torso} material={SKIN} castShadow={shadow} />
        <mesh ref={armL} geometry={geo.arm} material={SKIN} position={[at.arm, 0.335, 0]} castShadow={shadow} />
        <mesh ref={armR} geometry={geo.arm} material={SKIN} position={[-at.arm, 0.335, 0]} castShadow={shadow} />
        <group ref={head} position={[0, 0.4, 0]}>
          <mesh geometry={geo.head} material={SKIN} castShadow={shadow} />
          <mesh ref={face} geometry={geo.faces.normal} material={SKIN} />
        </group>
        {held && <group position={[0, 0.2, 0.34]}>{held}</group>}
      </group>
    </group></group>
  );
}
