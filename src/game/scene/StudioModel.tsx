import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { decorItem } from '../../core/data/decor';
import { versionOf } from '../../core/recipe';
import type { Deco } from '../../core/schema';
import { sfx } from '../../audio/audio';
import { useGame } from '../../store/game';
import { build, GLAZE } from '../assets/build';
import { decoMatrix, decorGeometry } from '../assets/decorModels';
import { boardParts, isWhole, piece, plateParts } from '../assets/food';
import { buildCam } from '../build';
import { input } from '../input';
import { DECOR_SPOTS } from '../layout';
import { rt } from '../runtime';
import { studioScale, studioTint, useStudio } from '../studio';

const round = (v: number) => Math.round(v * 1000) / 1000;
const up = new THREE.Vector3(0, 1, 0);

/** Works out how a piece should stand at a point on the surface. */
function stand(tool: string, p: THREE.Vector3, n: THREE.Vector3, size: number, spin: number, along: THREE.Vector3 | null): Pick<Deco, 'p' | 'n' | 'r' | 's'> {
  const item = decorItem(tool), group = item?.group;
  const facing = -rt.turntable, side = n.y < 0.45;
  let normal = n.clone().normalize(), r = spin, at = p.clone();
  if (along && item?.pipe) { const q = new THREE.Quaternion().setFromUnitVectors(up, normal).invert(), d = along.clone().applyQuaternion(q); r = Math.atan2(d.x, d.z) + spin; } else if (side && (group === 'letter' || ['bigheart', 'eyes', 'bow'].includes(tool))) {
    // On the side of a cake these face outwards instead of sticking out.
    if (group === 'letter' || tool === 'bigheart') { r = Math.atan2(normal.x, normal.z) + spin; at.addScaledVector(normal, 0.006); at.y -= (group === 'letter' ? 0.035 : 0.075) * size; normal = up.clone(); } else r = facing + spin;
  } else if (group === 'toy' || group === 'party' || group === 'letter') r = facing + spin;
  const wrap = Math.atan2(Math.sin(r), Math.cos(r));
  return { p: [round(at.x), round(at.y), round(at.z)], n: [round(normal.x), round(normal.y), round(normal.z)], r: round(wrap), s: round(size) };
}

export function StudioModel() {
  const { workId, deco, frost, erase, spot } = useStudio(), table = DECOR_SPOTS[spot]!;
  const game = useGame((s) => s.game);
  const work = game?.work.find((w) => w.id === workId);
  const recipe = useMemo(() => { const r = work && game?.recipes.find((x) => x.id === work.recipeId); return r ? versionOf(r, work.v) : null; }, [game?.recipes, work?.recipeId, work?.v]); // eslint-disable-line react-hooks/exhaustive-deps
  const state = work?.result?.doneness ?? 'perfect';
  const geo = useMemo(() => (recipe ? build(piece(recipe, state, frost, true)) : null), [recipe, state, frost]);
  const base = useMemo(() => build(recipe?.category === 'roll' || recipe?.category === 'bread' ? boardParts() : plateParts()), [recipe?.category]);
  useEffect(() => () => geo?.dispose(), [geo]);
  const spin = useRef<THREE.Group>(null), inner = useRef<THREE.Group>(null), ghost = useRef<THREE.Mesh>(null);
  const stroke = useRef<{ last: THREE.Vector3 | null; count: number } | null>(null), hover = useRef(false);
  const ghostMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false }), []);

  useEffect(() => {
    const end = () => { const s = stroke.current; stroke.current = null; if (s?.count) useStudio.setState((x) => ({ strokes: [...x.strokes, s.count] })); };
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    return () => { window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); };
  }, []);
  useFrame(() => {
    if (!stroke.current) { rt.turntable += input.look.x * 0.009; buildCam.studioPitch += input.look.y * 0.006; buildCam.studioPitch = THREE.MathUtils.clamp(buildCam.studioPitch, 0.12, 1.45); }
    if (spin.current) spin.current.rotation.y = rt.turntable;
    if (ghost.current) ghost.current.visible = hover.current && !useStudio.getState().erase && !stroke.current;
  }, -0.8);
  if (!recipe || !geo || !work) return null;
  const scale = studioScale(recipe.category);

  const point = (e: ThreeEvent<PointerEvent>) => ({ p: inner.current!.worldToLocal(e.point.clone()), n: e.face?.normal.clone() ?? up.clone() });
  const add = (p: THREE.Vector3, n: THREE.Vector3, along: THREE.Vector3 | null) => {
    const s = useStudio.getState();
    if (s.deco.length >= s.limit) return false;
    const c = studioTint(s);
    useStudio.setState({ deco: [...s.deco, { id: s.tool, ...stand(s.tool, p, n, s.size, s.spin, along), ...(c ? { c } : {}) }] });
    return true;
  };
  const down = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0 || useStudio.getState().erase) return;
    e.stopPropagation();
    const { p, n } = point(e);
    stroke.current = { last: p, count: add(p, n, null) ? 1 : 0 };
    sfx('pick');
  };
  const move = (e: ThreeEvent<PointerEvent>) => {
    hover.current = true;
    const { p, n } = point(e), s = useStudio.getState();
    const m = ghost.current;
    if (m) { const g = stand(s.tool, p, n, s.size, s.spin, null); m.matrixAutoUpdate = false; m.matrix.copy(decoMatrix(g)); m.geometry = decorGeometry(s.tool, studioTint(s)); }
    const k = stroke.current, gap = decorItem(s.tool)?.pipe;
    if (!k?.last || !gap) return;
    e.stopPropagation();
    const step = gap * s.size * 0.82;
    // Fill in along the way, so quick strokes leave a whole line.
    for (let guard = 0; guard < 12 && k.last.distanceTo(p) >= step; guard++) { const dir = p.clone().sub(k.last).normalize(), next = k.last.clone().addScaledVector(dir, step); if (!add(next, n, dir)) break; k.last = next; k.count++; if (guard % 3 === 0) sfx('pour'); }
  };
  return (
    <group position={[table.x, 1.015, table.z]}>
      <group ref={spin}>
        <mesh geometry={base} material={GLAZE} scale={isWhole(recipe.category) ? scale : 1.05} receiveShadow castShadow />
        <group ref={inner} scale={scale} position={[0, 0.026 * (isWhole(recipe.category) ? scale : 1.05), 0]}>
          <mesh geometry={geo} material={GLAZE} castShadow receiveShadow onPointerDown={down} onPointerMove={move} onPointerOut={() => { hover.current = false; }} />
          {deco.map((d, i) => <Stuck key={i} d={d} erase={erase} onErase={() => { sfx('put'); useStudio.setState((x) => ({ deco: x.deco.filter((_, k) => k !== i), strokes: [] })); }} />)}
          <mesh ref={ghost} material={ghostMat} raycast={() => null} />
        </group>
      </group>
    </group>
  );
}
function Stuck({ d, erase, onErase }: { d: Deco; erase: boolean; onErase: () => void }) {
  const m = useMemo(() => decoMatrix(d), [d]);
  return <mesh geometry={decorGeometry(d.id, d.c)} material={GLAZE} matrix={m} matrixAutoUpdate={false} castShadow {...(erase ? { onPointerDown: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); onErase(); } } : { raycast: () => null })} />;
}
