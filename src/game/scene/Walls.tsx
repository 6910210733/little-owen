import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState, Theme } from '../../core/schema';
import { DOOR, roomOf, WALL_H, type Side } from '../layout';
import { ball, box, build, cone, cyl, GLASS, MATTE, slab, type Part } from '../assets/build';
import { C } from '../assets/models';
import { signTexture, wallpaper } from '../assets/textures';
import { rt } from '../runtime';
import { usePainted } from './painted';
import { wallUp } from './CameraRig';

interface Hole { x: number; w: number; y0: number; y1: number }
const BASE = 0.56, T = 0.25;
/** Lighter (up to 1) or darker (down to -1). */
const tone = (c: string, k: number) => `#${new THREE.Color(c).lerp(new THREE.Color(k > 0 ? '#ffffff' : '#3a1f1a'), Math.abs(k)).getHexString()}`;

/** A wall seen from inside, along X, with openings cut out. Inside faces +Z. */
function wallPieces(len: number, y0: number, y1: number, holes: Hole[]) {
  const out: { x: number; w: number; y: number; h: number }[] = [];
  let left = -len / 2;
  for (const o of [...holes].sort((a, b) => a.x - b.x)) {
    const a = o.x - o.w / 2;
    if (a > left) out.push({ x: (left + a) / 2, w: a - left, y: (y0 + y1) / 2, h: y1 - y0 });
    if (o.y0 > y0) out.push({ x: o.x, w: o.w, y: (y0 + o.y0) / 2, h: o.y0 - y0 });
    if (o.y1 < y1) out.push({ x: o.x, w: o.w, y: (o.y1 + y1) / 2, h: y1 - o.y1 });
    left = o.x + o.w / 2;
  }
  if (left < len / 2) out.push({ x: (left + len / 2) / 2, w: len / 2 - left, y: (y0 + y1) / 2, h: y1 - y0 });
  return out;
}

function papered(pieces: ReturnType<typeof wallPieces>, y0: number, z: number) {
  const list = pieces.map((p) => {
    const g = new THREE.PlaneGeometry(p.w, p.h).translate(p.x, p.y - y0, z);
    const pos = g.getAttribute('position'), uv = g.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 1.5, pos.getY(i) / 1.5);
    return g;
  });
  return mergeGeometries(list)!;
}

const windowParts = (o: Hole, y0: number, sill: string): Part[] => {
  const h = o.y1 - o.y0, y = (o.y0 + o.y1) / 2 - y0;
  const n = Math.max(2, Math.round(o.w / 0.8));
  return [
    box(o.w + 0.16, 0.1, T + 0.12, o.x, y + h / 2 + 0.02, 0, C.vanilla, 0.03), box(o.w + 0.24, 0.09, T + 0.24, o.x, y - h / 2, 0, C.vanilla, 0.03),
    ...[-1, 1].map((k) => box(0.1, h, T + 0.1, o.x + (k * o.w) / 2, y, 0, C.vanilla, 0.03)),
    ...Array.from({ length: n - 1 }, (_, i) => slab(0.05, h, 0.06, o.x - o.w / 2 + ((i + 1) * o.w) / n, y, 0, C.vanilla)), slab(o.w, 0.05, 0.06, o.x, y + h * 0.18, 0, C.vanilla),
    // Curtains
    ...[-1, 1].flatMap((k) => [0, 1, 2].map((i) => box(0.12, h * 0.86, 0.06, o.x + k * (o.w / 2 - 0.06 - i * 0.11), y + h * 0.05, T / 2 + 0.07, i % 2 ? '#fff' : sill, 0.03))),
    ...Array.from({ length: Math.round(o.w / 0.2) }, (_, i, ) => ball(0.105, o.x - o.w / 2 + 0.1 + i * 0.2, y + h / 2 - 0.04, T / 2 + 0.09, i % 2 ? '#fff' : sill, [1, 1.15, 0.45], undefined, 10)),
    // Flower pot on the sill
    cyl(0.07, 0.055, 0.11, o.x + o.w * 0.22, y - h / 2 + 0.1, 0.12, C.strawberry, undefined, 12), ball(0.09, o.x + o.w * 0.22, y - h / 2 + 0.22, 0.12, C.leaf, undefined, undefined, 10), ball(0.03, o.x + o.w * 0.22 + 0.05, y - h / 2 + 0.29, 0.16, C.butter, undefined, undefined, 6), ball(0.03, o.x + o.w * 0.22 - 0.05, y - h / 2 + 0.27, 0.18, C.pink, undefined, undefined, 6),
  ];
};
const bunting = (len: number, y: number, t: Theme): Part[] => {
  const n = Math.floor(len / 0.42), colors = [t.accent, C.butter, t.second, t.main, C.vanilla];
  return Array.from({ length: n }, (_, i) => {
    const x = -len / 2 + (i + 0.5) * (len / n), sag = Math.abs(Math.sin((i + 0.5) * (Math.PI / 7))) * 0.16;
    return [cone(0.11, 0.2, x, y - sag - 0.09, T / 2 + 0.04, colors[i % 5]!, [Math.PI, Math.PI / 4, 0], 4), slab(0.42, 0.012, 0.012, x, y - sag, T / 2 + 0.04, C.woodDark)];
  }).flat();
};
interface WallPlan { side: Side; len: number; pos: [number, number, number]; turn: number; holes: Hole[]; deco: Part[] }

/** The four walls for a shop of this size, in these colours. */
function plan(level: number, t: Theme): WallPlan[] {
  const r = roomOf(level), mid = (r.minX + r.maxX) / 2, w = r.maxX - r.minX, y0 = BASE;
  const extra = [8.8, 12.3, 15.8].slice(0, level - 1);
  const north = (x: number) => x - mid, south = (x: number) => mid - x;
  const fronts = [{ x: 4.0, w: 3.4 }, { x: -4.0, w: 3.4 }, ...extra.map((x) => ({ x, w: 2.6 }))];
  return [
    { side: 'n', len: w + 0.5, pos: [mid, 0, r.minZ - T / 2], turn: 0, holes: [{ x: north(3.6), w: 1.9, y0: 1.2, y1: 2.25 }, ...extra.map((x) => ({ x: north(x), w: 1.9, y0: 1.0, y1: 2.2 }))], deco: [
      ...bunting(w, 2.55 - y0, t), box(1.5, 0.05, 0.24, north(5.9), 1.62 - y0, 0.24, t.wood, 0.02), ...[5.4, 5.7, 6.0, 6.3].map((x, i) => cyl(0.07, 0.055, 0.11, north(x), 1.7 - y0, 0.24, [t.main, t.second, C.butter, C.vanilla][i]!, undefined, 12)),
    ] },
    { side: 'w', len: 10, pos: [r.minX - T / 2, 0, 0], turn: Math.PI / 2, holes: [{ x: -2.6, w: 2.4, y0: 1.0, y1: 2.2 }], deco: bunting(9.8, 2.55 - y0, t) },
    { side: 'e', len: 10, pos: [r.maxX + T / 2, 0, 0], turn: -Math.PI / 2, holes: [{ x: 2.8, w: 2.4, y0: 1.0, y1: 2.2 }, ...(level > 1 ? [{ x: -2.6, w: 2.4, y0: 1.0, y1: 2.2 }] : [])], deco: [
      ...bunting(9.8, 2.55 - y0, t), ...(level > 1 ? [] : [box(2.0, 0.05, 0.26, -2.2, 1.55 - y0, 0.25, t.wood, 0.02), box(1.6, 0.05, 0.26, -2.3, 2.02 - y0, 0.25, t.wood, 0.02),
        ...Array.from({ length: 9 }, (_, i) => box(0.09, 0.26 + (i % 3) * 0.05, 0.18, -3.05 + i * 0.105, 1.71 - y0 + (i % 3) * 0.025, 0.25, [t.accent, t.second, C.butter, t.main, C.vanilla][i % 5]!, 0.012)), cyl(0.09, 0.07, 0.14, -1.6, 1.65 - y0, 0.25, t.second), ball(0.12, -1.6, 1.8 - y0, 0.25, C.leaf), cyl(0.12, 0.1, 0.16, -2.7, 2.12 - y0, 0.25, t.main), cyl(0.1, 0.1, 0.2, -2.2, 2.14 - y0, 0.25, C.butter), ball(0.1, -1.8, 2.13 - y0, 0.25, C.copper)]),
    ] },
    { side: 's', len: w + 0.5, pos: [mid, 0, r.maxZ + T / 2], turn: Math.PI, holes: [{ x: south(0), w: DOOR.width, y0: 0, y1: 2.2 }, ...fronts.map((f) => ({ x: south(f.x), w: f.w, y0: 0.85, y1: 2.15 }))], deco: [
      ...fronts.flatMap((f) => { const n = Math.round((f.w + 0.3) / 0.33); return Array.from({ length: n }, (_, i) => { const x = south(f.x) - ((n - 1) * 0.33) / 2 + i * 0.33; return [box(0.33, 0.05, 0.95, x, 2.36 - y0, -0.55, i % 2 ? C.vanilla : t.accent, 0.02, [0.5, 0, 0]), cyl(0.165, 0.165, 0.045, x, 2.13 - y0, -0.965, i % 2 ? C.vanilla : t.accent, [Math.PI / 2, 0, 0], 14)]; }).flat(); }),
      box(DOOR.width + 0.24, 0.13, T + 0.14, south(0), 2.24 - y0, 0, C.wood, 0.03), ...[-1, 1].map((k) => box(0.12, 2.2 - y0, T + 0.14, south(0) + (k * (DOOR.width + 0.1)) / 2, (2.2 - y0) / 2, 0, C.wood, 0.03)),
    ] },
  ];
}

function Wall({ side, len, pos, turn, holes, deco, theme, name, level }: WallPlan & { theme: Theme; name: string; level: number }) {
  const upper = useRef<THREE.Group>(null);
  const up = useRef(1);
  const paper = useMemo(() => new THREE.MeshStandardMaterial({ map: wallpaper(theme.wall), roughness: 0.95 }), [theme.wall]);
  const parts = useMemo(() => {
    const low = holes.map((o) => ({ ...o, y1: Math.max(o.y1, BASE) })).filter((o) => o.y0 < BASE);
    const top = holes.map((o) => ({ ...o, y0: Math.max(o.y0, BASE) }));
    const lowPieces = wallPieces(len, 0, BASE, low), topPieces = wallPieces(len, BASE, WALL_H, top);
    const base: Part[] = lowPieces.flatMap((p) => [
      slab(p.w, p.h, T, p.x, p.y, 0, tone(theme.main, 0.55)), box(p.w + 0.02, 0.07, T + 0.09, p.x, BASE + 0.02, 0, C.vanilla, 0.025), box(p.w, 0.11, T + 0.05, p.x, 0.055, 0, C.vanilla, 0.02),
      ...Array.from({ length: Math.max(1, Math.round(p.w / 0.62)) }, (_, i, ) => { const n = Math.max(1, Math.round(p.w / 0.62)); return box(p.w / n - 0.12, 0.3, 0.03, p.x - p.w / 2 + (i + 0.5) * (p.w / n), 0.32, T / 2, tone(theme.main, 0.8), 0.02); }),
    ]);
    const outside: Part[] = [
      ...topPieces.map((p) => slab(p.w, p.h, T, p.x, p.y - BASE, -0.001, '#ffeccf')), box(len + 0.1, 0.1, T + 0.12, 0, WALL_H - BASE + 0.03, 0, theme.accent, 0.03),
      ...holes.filter((o) => o.y0 >= BASE).flatMap((o) => windowParts(o, BASE, side === 'n' || side === 's' ? theme.second : theme.main)), ...deco,
    ];
    const glass = holes.filter((o) => o.y0 >= BASE);
    return { base, outside, topPieces, glass };
  }, [deco, holes, len, side, theme]);
  const shape = `${side}|${level}`, base = usePainted(shape, parts.base, build), outside = usePainted(shape, parts.outside, build);
  const inside = useMemo(() => papered(parts.topPieces, BASE, T / 2 + 0.004), [shape]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => inside.dispose(), [inside]);
  useEffect(() => () => { paper.map?.dispose(); paper.dispose(); }, [paper]);
  const shop = useMemo(() => signTexture([name], '#fffaf0', tone(theme.accent, -0.12), 1024, 220, 150), [name, theme.accent]);
  const board = useMemo(() => signTexture([name, 'Bake Something Wonderful'], '#5b7f70', '#fffaf0', 768, 300, 112), [name]);
  useFrame(({ camera }, dt) => {
    if (!upper.current) return;
    const want = wallUp(side, camera.position);
    up.current += (want - up.current) * (1 - Math.exp(-9 * Math.min(dt, 0.05)));
    upper.current.visible = up.current > 0.02;
    upper.current.scale.y = Math.max(0.001, up.current);
  });
  return (
    <group position={pos} rotation-y={turn}>
      <mesh geometry={base} material={MATTE} receiveShadow />
      <group ref={upper} position-y={BASE}>
        <mesh geometry={outside} material={MATTE} receiveShadow />
        <mesh geometry={inside} material={paper} receiveShadow />
        {parts.glass.map((o, i) => <mesh key={i} material={GLASS} position={[o.x, (o.y0 + o.y1) / 2 - BASE, 0]}><planeGeometry args={[o.w, o.y1 - o.y0]} /></mesh>)}
        {side === 's' && <mesh position={[pos[0], 2.62 - BASE, -0.32]} rotation-y={Math.PI}><boxGeometry args={[3.0, 0.64, 0.08]} /><meshStandardMaterial map={shop} roughness={0.8} /></mesh>}
        {side === 'n' && <mesh position={[1.1 - pos[0], 2.08 - BASE, T / 2 + 0.05]}><boxGeometry args={[1.75, 0.68, 0.05]} /><meshStandardMaterial map={board} roughness={0.9} /></mesh>}
      </group>
    </group>
  );
}

/** Swings open for anyone who comes near. */
function Door({ theme }: { theme: Theme }) {
  const hinge = useRef<THREE.Group>(null);
  const open = useRef(0);
  const geo = useMemo(() => build([box(1.6, 0.8, 0.07, 0.8, 0.44, 0, theme.second, 0.03), box(1.1, 0.44, 0.09, 0.8, 0.46, 0, tone(theme.second, 0.35), 0.03), box(0.16, 1.25, 0.07, 0.08, 1.45, 0, theme.second, 0.03), box(0.16, 1.25, 0.07, 1.52, 1.45, 0, theme.second, 0.03), box(1.6, 0.16, 0.07, 0.8, 2.05, 0, theme.second, 0.03), ball(0.05, 1.45, 0.98, 0.07, C.butter), ball(0.05, 1.45, 0.98, -0.07, C.butter)]), [theme.second]);
  useFrame(({ camera }, dt) => {
    if (!hinge.current) return;
    const near = (x: number, z: number) => Math.hypot(x - DOOR.x, z - DOOR.z) < 1.5;
    const want = near(rt.player.x, rt.player.z) || rt.sim.agents.some((a) => near(a.pos.x, a.pos.z)) || [...rt.others.values()].some((o) => near(o.x, o.z)) ? 1 : 0;
    open.current += (want - open.current) * (1 - Math.exp(-6 * Math.min(dt, 0.05)));
    hinge.current.rotation.y = open.current * 1.75;
    hinge.current.scale.y = THREE.MathUtils.lerp(hinge.current.scale.y, wallUp('s', camera.position) ? 1 : 0.28, 0.15);
  });
  return (
    <group ref={hinge} position={[DOOR.x - DOOR.width / 2 + 0.05, 0, DOOR.z + T / 2]}>
      <mesh geometry={geo} material={MATTE} castShadow />
      <mesh material={GLASS} position={[0.8, 1.42, 0]}><planeGeometry args={[1.3, 1.15]} /></mesh>
    </group>
  );
}

export function Walls({ shop }: { shop: GameState['shop'] }) {
  const walls = useMemo(() => plan(shop.level, shop.theme), [shop.level, shop.theme]);
  return <>{walls.map((w) => <Wall key={w.side} {...w} level={shop.level} theme={shop.theme} name={shop.name} />)}<Door theme={shop.theme} /></>;
}
