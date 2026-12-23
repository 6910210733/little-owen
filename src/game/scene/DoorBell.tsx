import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { sfx } from '../../audio/audio';
import { useSettings } from '../../store/settings';
import { ball, box, build, cyl, GLAZE, ring } from '../assets/build';
import { DOOR } from '../layout';
import { rt } from '../runtime';
import { wallUp } from './CameraRig';

/** The brass bell over the door. It swings and rings when a guest or a friend walks in. */
export function DoorBell() {
  const swing = useRef<THREE.Group>(null), all = useRef<THREE.Group>(null), was = useRef(new Map<string, number>()), since = useRef(9);
  const geo = useMemo(() => ({
    arm: build([box(0.1, 0.16, 0.05, 0, 0.12, 0.1, '#a8714b', 0.02), box(0.04, 0.03, 0.26, 0, 0.17, -0.03, '#c9953c', 0.01), ring(0.035, 0.009, 0, 0.13, -0.15, '#c9953c', [0, Math.PI / 2, 0])]),
    bell: build([cyl(0.045, 0.1, 0.13, 0, -0.1, 0, '#ffcf5c', undefined, 20), ball(0.047, 0, -0.035, 0, '#ffcf5c'), ring(0.1, 0.013, 0, -0.163, 0, '#e5ae3c', [Math.PI / 2, 0, 0]), ball(0.028, 0, -0.18, 0, '#a8783a', undefined, undefined, 10)]),
  }), []);
  useFrame(({ camera }, raw) => {
    since.current += Math.min(raw, 0.1);
    const seen = was.current, line = DOOR.z + 0.1, here = new Set<string>();
    const check = (id: string, x: number, z: number) => {
      const before = seen.get(id);
      here.add(id); seen.set(id, z);
      if (before === undefined || before <= line || z > line || Math.abs(x - DOOR.x) > 1.3) return;
      if (since.current < 0.5) return;
      since.current = 0;
      if (useSettings.getState().doorBell) sfx('doorbell', Math.max(0.45, 1.1 - Math.hypot(rt.player.x - DOOR.x, rt.player.z - DOOR.z) / 24));
    };
    for (const a of rt.sim.agents) check(a.id, a.pos.x, a.pos.z);
    for (const [id, o] of rt.others) check(id, o.x, o.z);
    for (const id of seen.keys()) if (!here.has(id)) seen.delete(id);
    if (swing.current) swing.current.rotation.x = Math.sin(since.current * 15) * 0.75 * Math.exp(-since.current * 2.1);
    if (all.current) all.current.visible = wallUp('s', camera.position) > 0;
  });
  return <group ref={all} position={[DOOR.x + 0.62, 2.26, DOOR.z - 0.16]}><mesh geometry={geo.arm} material={GLAZE} /><group ref={swing} position={[0, 0.12, -0.15]}><mesh geometry={geo.bell} material={GLAZE} /></group></group>;
}
