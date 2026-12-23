import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { t } from '../../i18n';
import { useSettings } from '../../store/settings';
import { isFrozen, useUi } from '../../store/ui';
import { ball, build, cone, custom, cyl, GLAZE, ring, type Part } from '../assets/build';
import { shade } from '../assets/wear';
import { rt } from '../runtime';
import { Street, type Walker } from '../street';
import { Chibi, type Drive } from './Chibi';

export const street = new Street(Math.random);

const petBody = (kind: 'dog' | 'cat', c: string): Part[] => {
  const l = shade(c, 0.45), ink = '#3a2c2a';
  const head: Part[] = kind === 'dog'
    ? [ball(0.13, 0, 0.36, 0.2, c, [1, 0.95, 1]), ball(0.062, 0, 0.325, 0.31, l, [1, 0.8, 1]), ball(0.022, 0, 0.35, 0.365, ink, undefined, undefined, 8), ...[-1, 1].flatMap((k) => [ball(0.06, k * 0.12, 0.37, 0.18, shade(c, -0.2), [0.45, 1.35, 0.9], [0, 0, k * 0.25], 10), ball(0.017, k * 0.05, 0.39, 0.312, ink, undefined, undefined, 8)])]
    : [ball(0.12, 0, 0.35, 0.18, c, [1.08, 0.92, 0.95]), ball(0.012, 0, 0.335, 0.296, '#f2839a', undefined, undefined, 6), ...[-1, 1].flatMap((k) => [cone(0.045, 0.085, k * 0.075, 0.465, 0.17, c, [0, 0, k * -0.25], 4), ball(0.017, k * 0.048, 0.365, 0.283, ink, [0.8, 1.3, 0.6], undefined, 8), ball(0.03, k * 0.03, 0.318, 0.275, l, undefined, undefined, 8)])];
  const tail = custom(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3((kind === 'dog' ? [[0, 0.24, -0.2], [0, 0.34, -0.28], [0, 0.42, -0.24]] : [[0, 0.22, -0.2], [0, 0.26, -0.34], [0.03, 0.42, -0.38], [0.08, 0.5, -0.34]]).map((p) => new THREE.Vector3(...(p as [number, number, number])))), 10, kind === 'dog' ? 0.034 : 0.024, 7), 0, 0, 0, c);
  return [ball(0.13, 0, 0.21, -0.02, c, [0.88, 0.88, 1.6]), ball(0.09, 0, 0.17, 0.09, l, [0.8, 0.8, 0.8]), ring(0.085, 0.017, 0, 0.275, 0.12, '#ee6f86', [Math.PI / 2 - 0.5, 0, 0]), tail, ...head];
};
const petLegs = (c: string, back: boolean): Part[] => [-1, 1].map((k) => cyl(0.034, 0.03, 0.14, k * 0.065, -0.06, (back ? -1 : 1) * 0.0, shade(c, 0.15), undefined, 9));

function Pet({ w }: { w: Walker }) {
  const g = useRef<THREE.Group>(null), front = useRef<THREE.Mesh>(null), back = useRef<THREE.Mesh>(null), was = useRef({ x: w.petX, z: w.petZ, t: 0, h: w.heading });
  const geo = useMemo(() => ({ body: build(petBody(w.pet!, w.tint)), front: build(petLegs(w.tint, false)), back: build(petLegs(w.tint, true)) }), [w]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), p = was.current;
    if (!g.current || !front.current || !back.current || dt <= 0) return;
    const vx = (w.petX - p.x) / dt, vz = (w.petZ - p.z) / dt, v = Math.hypot(vx, vz);
    p.x = w.petX; p.z = w.petZ; p.t += dt * Math.min(14, 5 + v * 7);
    if (v > 0.15) p.h += ((((Math.atan2(vx, vz) - p.h + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * (1 - Math.exp(-8 * dt));
    const s = v > 0.15 ? Math.sin(p.t) : 0;
    g.current.position.set(w.petX, Math.abs(s) * 0.018, w.petZ); g.current.rotation.set(0, p.h, v > 0.15 ? 0 : Math.sin(performance.now() * 0.012) * 0.03);
    front.current.rotation.x = s * 0.6; back.current.rotation.x = -s * 0.6;
  });
  return <group ref={g} scale={1.1}><mesh geometry={geo.body} material={GLAZE} castShadow /><mesh ref={front} geometry={geo.front} material={GLAZE} position={[0, 0.13, 0.12]} /><mesh ref={back} geometry={geo.back} material={GLAZE} position={[0, 0.13, -0.13]} /></group>;
}

function Passer({ w }: { w: Walker }) {
  const g = useRef<THREE.Group>(null), [bubble, setBubble] = useState(w.bubble);
  useFrame(() => { g.current?.position.set(w.x, 0, w.z); if (g.current) g.current.rotation.y = w.heading; if (w.bubble !== bubble) setBubble(w.bubble); });
  const drive = (): Drive => {
    if (isFrozen()) return { anim: 'idle', speed: 0, holding: false };
    if (w.act === 'walk') return { anim: w.pace > 2 ? 'run' : 'walk', speed: w.pace, holding: false, ...(w.friend !== null ? { mood: 'happy' as const } : {}) };
    if (w.act === 'wave') return { anim: 'happy', speed: 0, holding: false, mood: 'happy' };
    return { anim: w.left > 1.6 && w.bubble === 'smell' ? 'wow' : 'idle', speed: 0, holding: false, mood: 'happy' };
  };
  return (
    <>
      <group ref={g}>
        <Chibi look={w.look} drive={drive} seed={w.id * 1.31} />
        {bubble && <Html center position={[0, 1.95, 0]} zIndexRange={[7, 0]} pointerEvents="none"><span className="pop rounded-full bg-vanilla px-3 py-1 text-[14px] whitespace-nowrap">{t(`sw_${bubble}`)}</span></Html>}
      </group>
      {w.pet && <Pet w={w} />}
    </>
  );
}

/** The pavement in front of the shop: a few people at a time, some with a dog, some stopping to look in. */
export function StreetLife({ low }: { low: boolean }) {
  const [ids, setIds] = useState(''), hidden = useUi((u) => u.screen === 'create');
  useSettings((s) => s.lang);
  useFrame((_, raw) => {
    if (!isFrozen()) street.step(Math.min(raw, 0.1), low ? 2 : 4, useUi.getState().screen === 'play' ? rt.player : null, [...rt.sim.agents.map((a) => a.pos), ...rt.others.values()]);
    const next = street.walkers.map((w) => w.id).join();
    if (next !== ids) setIds(next);
  });
  return hidden ? null : <>{street.walkers.map((w) => <Passer key={w.id} w={w} />)}</>;
}
