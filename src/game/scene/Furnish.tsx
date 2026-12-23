import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FURNITURE_BY_ID } from '../../core/data/furniture';
import { placeProblem, roomOf, snapToWall, WALL_H, YARD } from '../layout';
import type { GameState, PlacedItem } from '../../core/schema';
import { sfx } from '../../audio/audio';
import { useGame } from '../../store/game';
import { useUi } from '../../store/ui';
import { GLAZE, GLOW } from '../assets/build';
import { furnitureGeometry, GLOWS } from '../assets/furnitureModels';
import { buildCam, useBuild, usePreview } from '../build';
import { input } from '../input';

function Piece({ f, onPick }: { f: PlacedItem; onPick?: ((e: ThreeEvent<PointerEvent>) => void) | undefined }) {
  const geo = useMemo(() => furnitureGeometry(f.kind, f.a, f.b), [f.kind, f.a, f.b]);
  const flat = FURNITURE_BY_ID.get(f.kind)?.kind === 'flat';
  return <mesh geometry={geo} material={GLOWS.has(f.kind) ? GLOW : GLAZE} position={[f.x, flat ? 0.016 : f.y, f.z]} rotation-y={f.turn} scale={f.s} castShadow={!flat} receiveShadow {...(onPick ? { onPointerDown: onPick } : {})} />;
}

/** Everything the player has put in the shop and garden, plus the piece being moved. */
export function Furnish({ s }: { s: GameState }) {
  const building = useUi((u) => u.win?.id === 'build'), item = useBuild((b) => b.item), ghost = usePreview((p) => p.item);
  const camera = useRef<THREE.Vector3>(new THREE.Vector3()), walls = useRef<THREE.Group>(null);
  const r = roomOf(s.shop.level);
  useFrame(({ camera: c }) => {
    camera.current.copy(c.position);
    // Wall pieces fold away with their wall.
    walls.current?.children.forEach((g) => { const [x, z] = g.userData.at as [number, number]; const hide = (z > r.maxZ - 0.05 && c.position.z > r.maxZ - 0.35) || (x > r.maxX - 0.05 && c.position.x > r.maxX - 0.35) || (x < r.minX + 0.05 && c.position.x < r.minX + 0.35) || (z < r.minZ + 0.05 && c.position.z < r.minZ + 0.35); g.visible = !hide; });
  });
  const pick = (f: PlacedItem) => (e: ThreeEvent<PointerEvent>) => {
    if (useBuild.getState().item || e.button !== 0) return;
    e.stopPropagation(); sfx('pick');
    useBuild.setState({ item: { ...f }, isNew: false, problem: null, dragging: true });
  };
  const shown = s.furniture.filter((f) => !f.boxed && f.id !== item?.id);
  return (
    <>
      {shown.filter((f) => FURNITURE_BY_ID.get(f.kind)?.kind !== 'wall').map((f) => <Piece key={f.id} f={f} onPick={building ? pick(f) : undefined} />)}
      <group ref={walls}>{shown.filter((f) => FURNITURE_BY_ID.get(f.kind)?.kind === 'wall').map((f) => <group key={f.id} userData={{ at: [f.x, f.z] }}><Piece f={f} onPick={building ? pick(f) : undefined} /></group>)}</group>
      {building && <BuildTools s={s} />}
      {ghost && <Ghost f={ghost} />}
    </>
  );
}

/** A piece you're thinking about, where it would go. It drops in and stands on a soft ring. */
function Ghost({ f }: { f: PlacedItem }) {
  const g = useRef<THREE.Group>(null), k = useRef(0), kind = FURNITURE_BY_ID.get(f.kind)!;
  useEffect(() => { k.current = 0; }, [f.kind]);
  useFrame((_, dt) => { k.current += (1 - k.current) * (1 - Math.exp(-9 * Math.min(dt, 0.05))); if (g.current) { g.current.position.y = (1 - k.current) * 0.5; g.current.scale.setScalar(0.7 + 0.3 * k.current); } });
  return (
    <group position={[f.x, 0, f.z]}>
      <group ref={g}><Piece f={{ ...f, x: 0, z: 0 }} /></group>
      {kind.kind !== 'wall' && <mesh rotation-x={-Math.PI / 2} position-y={0.03} raycast={() => null}><ringGeometry args={[Math.hypot(kind.w, kind.d) * 0.56, Math.hypot(kind.w, kind.d) * 0.56 + 0.06, 40]} /><meshBasicMaterial color="#4f9f7c" transparent opacity={0.75} depthWrite={false} /></mesh>}
    </group>
  );
}

const hidden = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });

function BuildTools({ s }: { s: GameState }) {
  const item = useBuild((b) => b.item), tint = usePreview((p) => p.paint), problem = useBuild((b) => b.problem);
  const last = useRef(0), orbit = useRef(false);
  const r = roomOf(s.shop.level), f = item ? FURNITURE_BY_ID.get(item.kind) : null;
  const place = (next: PlacedItem, quick = false) => {
    const now = performance.now();
    if (quick && now - last.current < 90) { useBuild.setState({ item: next }); return; }
    last.current = now;
    useBuild.setState({ item: next, problem: placeProblem(s, next) });
  };
  // The last quick move may have skipped its check.
  useEffect(() => { if (!item) return; const t = setTimeout(() => { const i = useBuild.getState().item; if (i) useBuild.setState({ problem: placeProblem(useGame.getState().game!, i) }); }, 130); return () => clearTimeout(t); }, [item]);
  useEffect(() => { const end = () => { useBuild.setState({ dragging: false }); orbit.current = false; }; window.addEventListener('pointerup', end); return () => window.removeEventListener('pointerup', end); }, []);
  useFrame(() => {
    if (!useBuild.getState().dragging) { buildCam.yaw -= input.look.x * 0.006; buildCam.pitch = THREE.MathUtils.clamp(buildCam.pitch + input.look.y * 0.005, 0.25, 1.5); }
  }, -0.8);
  const snap = (v: number) => (useBuild.getState().free ? Math.round(v * 100) / 100 : Math.round(v * 4) / 4);
  const over = (e: ThreeEvent<PointerEvent>) => {
    const b = useBuild.getState();
    if (!b.item || !f) return;
    // A mouse carries a new piece around with it. Fingers have to drag.
    if (!b.dragging && !(b.isNew && e.pointerType === 'mouse' && e.buttons === 0)) return;
    if (f.kind === 'wall') { const w = snapToWall(s.shop.level, snap(e.point.x), snap(e.point.z)); const onWall = e.object.name === 'wall'; place({ ...b.item, ...w, y: onWall ? THREE.MathUtils.clamp(snap(e.point.y), 0.5, WALL_H - 0.25) : b.item.y || 1.6 }, true); } else if (e.object.name === 'ground') place({ ...b.item, x: snap(e.point.x), z: snap(e.point.z) }, true);
  };
  const downGround = (e: ThreeEvent<PointerEvent>) => { const b = useBuild.getState(); if (b.item && e.button === 0 && b.isNew && e.pointerType === 'mouse') window.dispatchEvent(new CustomEvent('lo:place')); };
  const mark = item && f ? (problem ? '#e0637a' : '#4f9f7c') : '#4f9f7c';
  const mid = (r.minX + r.maxX) / 2, w = r.maxX - r.minX;
  return (
    <>
      <mesh name="ground" rotation-x={-Math.PI / 2} position={[(YARD.minX + YARD.maxX) / 2, 0.001, (YARD.minZ + YARD.maxZ) / 2]} material={hidden} onPointerMove={over} onPointerDown={downGround}><planeGeometry args={[60, 40]} /></mesh>
      {f?.kind === 'wall' && [[mid, r.minZ, 0, w], [r.minX, 0, Math.PI / 2, 10], [r.maxX, 0, -Math.PI / 2, 10]].map(([x, z, t, l], i) => <mesh key={i} name="wall" position={[x!, WALL_H / 2, z!]} rotation-y={t!} material={hidden} onPointerMove={over} onPointerDown={downGround}><planeGeometry args={[l!, WALL_H]} /></mesh>)}
      {item && f && (
        <group>
          <Piece f={tint ? { ...item, ...tint } : item} onPick={(e) => { e.stopPropagation(); if (useBuild.getState().isNew && e.pointerType === 'mouse') window.dispatchEvent(new CustomEvent('lo:place')); else useBuild.setState({ dragging: true }); }} />
          {f.kind !== 'wall'
            ? <mesh position={[item.x, 0.035, item.z]} rotation={[-Math.PI / 2, 0, item.turn]} raycast={() => null}><planeGeometry args={[f.w * item.s + 0.1, f.d * item.s + 0.1]} /><meshBasicMaterial color={mark} transparent opacity={0.38} depthWrite={false} /></mesh>
            : <mesh position={[item.x + Math.sin(item.turn) * 0.012, item.y, item.z + Math.cos(item.turn) * 0.012]} rotation-y={item.turn} raycast={() => null}><planeGeometry args={[f.w * item.s + 0.1, f.d * item.s + 0.1]} /><meshBasicMaterial color={mark} transparent opacity={0.38} depthWrite={false} /></mesh>}
        </group>
      )}
    </>
  );
}
