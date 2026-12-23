import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ingredient } from '../../core/data/ingredients';
import { versionOf } from '../../core/recipe';
import { stageOf } from '../../core/game';
import type { GameState } from '../../core/schema';
import { useGame } from '../../store/game';
import { crumbColor } from '../assets/food';
import { bigBowl, bitGeometry, boardModel, containerGeometry, pourKind, whisk } from '../assets/ingredientModels';
import { GLAZE, MATTE } from '../assets/build';
import { fillOf, innerY, pieceAt, spotFor, surfaceAt, widthAt } from '../bowl';
import { PREP_SPOTS } from '../layout';
import { rt, type Cook } from '../runtime';
import { WorkModel } from './Food';

const TOP = 0.89, BITS = 70, CHUNKS = 14;
/** Half the size of one piece, so it can be kept clear of the bowl. */
const PIECE: Record<string, number> = { egg: 0.03, strawberry: 0.03, banana: 0.032, butter: 0.03, creamcheese: 0.03, mango: 0.022 };
const fill = (c: Cook) => fillOf(c, pourKind);
const noise = (i: number, k = 1) => { const v = Math.sin(i * 127.1 * k + k * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Containers wait in two rows either side of the bowl. */
function shelfSpot(i: number, n: number): [number, number, number] {
  const left = i % 2 === 0, row = Math.floor(i / 2), rows = Math.ceil(n / 2);
  return [(left ? -1 : 1) * (0.42 + (row % 2) * 0.05), 0, rows === 1 ? 0 : -0.26 + (row * 0.5) / (rows - 1)];
}

function Container({ id, i, n }: { id: string; i: number; n: number }) {
  const g = useRef<THREE.Group>(null), home = useMemo(() => shelfSpot(i, n), [i, n]), lift = useRef(0), shake = useRef(0);
  useFrame((_, dt) => {
    const c = rt.cook;
    if (!g.current || !c) return;
    const on = c.pouring === id;
    lift.current += ((on ? 1 : 0) - lift.current) * (1 - Math.exp(-11 * Math.min(dt, 0.05)));
    if (on) shake.current += dt * 22;
    const k = lift.current, side = home[0] < 0 ? -1 : 1, over = spotFor(i, n), solid = pourKind(id) !== 'liquid';
    g.current.position.set(THREE.MathUtils.lerp(home[0], over.x + side * 0.16, k), THREE.MathUtils.lerp(0, 0.5, k) + Math.sin(k * Math.PI) * 0.06 + (on && solid ? Math.sin(shake.current) * 0.008 : 0), THREE.MathUtils.lerp(home[2], over.z, k));
    g.current.rotation.z = side * k * (id === 'egg' ? 0.5 : 2.05);
  });
  return <group ref={g}><mesh geometry={containerGeometry(id)} material={GLAZE} castShadow receiveShadow scale={0.95} /></group>;
}

/** The stream itself: flour drifts, milk runs, berries tumble. Whatever is being poured is what falls. */
function Stream() {
  const powder = useRef<THREE.InstancedMesh>(null), run = useRef<THREE.Mesh>(null), bits = useRef<THREE.InstancedMesh>(null);
  const tmp = useMemo(() => new THREE.Object3D(), []), color = useMemo(() => new THREE.Color(), []);
  const mats = useMemo(() => ({ powder: new THREE.MeshStandardMaterial({ roughness: 1 }), liquid: new THREE.MeshStandardMaterial({ roughness: 0.25 }) }), []);
  const flow = useRef(0), last = useRef<string | null>(null), time = useRef(0);
  useFrame((_, raw) => {
    const c = rt.cook, dt = Math.min(raw, 0.05);
    if (!powder.current || !run.current || !bits.current) return;
    if (c?.pouring) last.current = c.pouring;
    const id = last.current;
    time.current += dt;
    flow.current += ((c?.pouring ? 1 : 0) - flow.current) * (1 - Math.exp(-(c?.pouring ? 7 : 14) * dt));
    const on = !!id && flow.current > 0.12 && !!c, kind = id ? pourKind(id) : 'powder';
    const i = Math.max(0, c ? c.lines.findIndex((l) => l.id === id) : 0), over = spotFor(i, c?.lines.length ?? 1);
    const f = c ? fill(c) : null, mouth = new THREE.Vector3(over.x, 0.47, over.z), land = Math.max(innerY(0), f ? surfaceAt(f, over.x, over.z).y : 0, f?.wet ?? 0) + 0.004;
    powder.current.visible = on && kind === 'powder'; run.current.visible = on && kind === 'liquid'; bits.current.visible = on && (kind === 'chunk' || kind === 'egg');
    if (!on || !id) return;
    color.set(ingredient(id).color);
    if (kind === 'powder') {
      mats.powder.color.copy(color);
      for (let k = 0; k < BITS; k++) {
        const t = (time.current * 1.9 + k / BITS) % 1, wide = 0.01 + t * 0.045;
        tmp.position.set(mouth.x + (noise(k, 2) - 0.5) * wide * 2, mouth.y - t * t * (mouth.y - land), mouth.z + (noise(k, 3) - 0.5) * wide * 2);
        tmp.scale.setScalar((0.004 + noise(k, 5) * 0.0065) * flow.current * (t > 0.9 ? 1.8 : 1)); tmp.rotation.set(0, 0, 0); tmp.updateMatrix(); powder.current.setMatrixAt(k, tmp.matrix);
      }
      powder.current.instanceMatrix.needsUpdate = true;
    } else if (kind === 'liquid') {
      mats.liquid.color.copy(color);
      const thick = id === 'honey' ? 0.013 : 0.0095;
      run.current.position.set(mouth.x, (mouth.y + land) / 2, mouth.z);
      run.current.scale.set(thick * flow.current * (1 + Math.sin(time.current * 30) * 0.08), mouth.y - land, thick * flow.current);
    } else {
      bits.current.geometry = bitGeometry(id);
      const n = kind === 'egg' ? 1 : 6;
      for (let k = 0; k < 8; k++) {
        const t = (time.current * (kind === 'egg' ? 2.2 : 1.5) + k / n) % 1;
        tmp.position.set(mouth.x + (noise(k, 2) - 0.5) * 0.09, mouth.y - t * t * (mouth.y - land), mouth.z + (noise(k, 3) - 0.5) * 0.09);
        tmp.rotation.set(t * 6 + k, k * 2, t * 4); tmp.scale.setScalar(k < n ? 0.95 : 0); tmp.updateMatrix(); bits.current.setMatrixAt(k, tmp.matrix);
      }
      bits.current.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <>
      <instancedMesh ref={powder} args={[undefined, undefined, BITS]} material={mats.powder} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /></instancedMesh>
      <mesh ref={run} material={mats.liquid}><cylinderGeometry args={[1, 0.75, 1, 10]} /></mesh>
      <instancedMesh ref={bits} args={[bitGeometry('egg'), GLAZE, 8]} frustumCulled={false} castShadow />
    </>
  );
}

const RINGS = 18, SPOKES = 48, REACH = 0.272;
/** A disc of points draped over whatever is in the bowl. */
function drape() {
  const g = new THREE.BufferGeometry(), at: number[] = [0, 0, 0], index: number[] = [];
  for (let r = 1; r <= RINGS; r++) for (let a = 0; a < SPOKES; a++) { const t = (a / SPOKES) * Math.PI * 2, d = (r / RINGS) * REACH; at.push(Math.cos(t) * d, 0, Math.sin(t) * d); }
  for (let a = 0; a < SPOKES; a++) index.push(0, 1 + ((a + 1) % SPOKES), 1 + a);
  for (let r = 0; r < RINGS - 1; r++) for (let a = 0; a < SPOKES; a++) { const p = 1 + r * SPOKES + a, q = 1 + r * SPOKES + ((a + 1) % SPOKES); index.push(p, q, p + SPOKES, q, q + SPOKES, p + SPOKES); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(at.length).fill(1), 3)); g.setIndex(index);
  return g;
}

/** What's in the bowl: heaps, puddles and pieces while measuring, turning into batter as it's mixed. */
function Contents({ recipeId, v }: { recipeId: string; v: number }) {
  const recipe = useGame((s) => s.game?.recipes.find((r) => r.id === recipeId));
  const dough = useMemo(() => new THREE.Color(recipe ? crumbColor(versionOf(recipe, v), 'dough') : '#fff3da'), [recipe, v]);
  const lines = rt.cook?.lines ?? [];
  const pool = useRef<THREE.Mesh>(null), pieces = useRef<THREE.Group>(null), was = useRef('');
  const skin = useMemo(drape, []), wet = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.22 }), []), top = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), []);
  useEffect(() => () => { skin.dispose(); wet.dispose(); top.dispose(); }, [skin, wet, top]);
  const colors = useMemo(() => lines.map((l) => new THREE.Color(ingredient(l.id).color)), [recipeId, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const tmp = useMemo(() => new THREE.Color(), []), sum = useMemo(() => new THREE.Color(), []), light = useMemo(() => new THREE.Color('#ffffff'), []);
  useFrame(() => {
    const c = rt.cook;
    if (!c || !pool.current || !pieces.current) return;
    const f = fill(c), key = `${c.lines.map((l) => (c.amounts[l.id] ?? 0).toFixed(1)).join()}|${f.mixed.toFixed(3)}|${f.mixed ? f.angle.toFixed(2) : ''}`;
    if (key === was.current) return;
    was.current = key;
    // Liquids lie flat and take on the colour of what they are.
    let g = 0; sum.setRGB(0, 0, 0);
    c.lines.forEach((l, i) => { if (pourKind(l.id) !== 'liquid') return; const n = (c.amounts[l.id] ?? 0) * ingredient(l.id).grams; g += n; sum.r += colors[i]!.r * n; sum.g += colors[i]!.g * n; sum.b += colors[i]!.b * n; });
    pool.current.visible = f.wet > 0 && f.mixed < 0.5;
    if (g) wet.color.copy(sum.multiplyScalar(1 / g)).lerp(dough, Math.min(1, f.mixed * 1.5));
    pool.current.position.y = f.wet; pool.current.scale.setScalar(Math.max(0.001, widthAt(f.wet) + 0.002));
    const at = skin.getAttribute('position') as THREE.BufferAttribute, paint = skin.getAttribute('color') as THREE.BufferAttribute, k = Math.min(1, f.mixed * 1.5);
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i), z = at.getZ(i), r = Math.hypot(x, z), s = surfaceAt(f, x, z), grain = (1 - k) * (noise(i, 3) - 0.5) * 0.004;
      // Where there's nothing, the drape hides between the inside of the bowl and the outside.
      at.setY(i, Math.max(s.y > innerY(r) ? s.y + grain : -1, innerY(r) - 0.007));
      tmp.copy(colors[s.i] ?? dough).lerp(dough, k);
      if (k) tmp.lerp(light, 0.34 * k * THREE.MathUtils.smoothstep(Math.sin(Math.atan2(z, x) * 2 + r * 42 + f.angle * 1.4), 0.1, 0.9));
      paint.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    at.needsUpdate = paint.needsUpdate = true; skin.computeVertexNormals(); skin.computeBoundingSphere();
    const gone = Math.max(0, 1 - f.mixed * 1.25);
    pieces.current.children.forEach((m) => {
      const { line, k: n, of } = m.userData as { line: number; k: number; of: number }, l = c.lines[line];
      if (!l) return;
      const have = Math.min(1.6, (c.amounts[l.id] ?? 0) / l.qty) * of, size = PIECE[l.id] ?? 0.02;
      m.visible = n < Math.ceil(have - 1e-6) && gone > 0.02;
      if (!m.visible) return;
      const [x, y, z] = pieceAt(f, line, c.lines.length, n, size, pourKind(l.id) === 'egg' ? 0.05 : 0.024);
      m.position.set(x, y - (1 - gone) * size, z);
      m.scale.setScalar(Math.min(1, have - n) * (0.35 + gone * 0.65));
    });
  });
  return (
    <>
      <mesh ref={pool} material={wet} rotation-x={-Math.PI / 2} receiveShadow><circleGeometry args={[1, 40]} /></mesh>
      <mesh geometry={skin} material={top} receiveShadow />
      <group ref={pieces}>
        {lines.flatMap((l, line) => {
          const kind = pourKind(l.id);
          if (kind === 'powder' || kind === 'liquid') return [];
          const egg = kind === 'egg', of = egg ? Math.max(1, Math.round(l.qty)) : CHUNKS;
          // Room for a little too much, since people do pour too much.
          return Array.from({ length: Math.ceil(of * 1.6) }, (_, k) => <mesh key={`${l.id}${k}`} geometry={bitGeometry(l.id)} material={GLAZE} userData={{ line, k, of }} rotation={egg ? [0, 0, 0] : [noise(k, 2) * 0.9, k, noise(k, 4) * 0.9]} castShadow />);
        })}
      </group>
    </>
  );
}

function Whisk() {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const c = rt.cook;
    if (!g.current || !c) return;
    const r = 0.1;
    g.current.position.set(Math.cos(c.angle) * r, 0.05, Math.sin(c.angle) * r);
    g.current.rotation.set(Math.sin(c.angle) * -0.34, 0, Math.cos(c.angle) * 0.34 * -1);
  });
  return <group ref={g}><mesh geometry={whisk()} material={GLAZE} castShadow /></group>;
}

/** Dough on a floured board, for kneading and shaping. */
function Dough({ recipeId, v }: { recipeId: string; v: number }) {
  const recipe = useGame((s) => s.game?.recipes.find((r) => r.id === recipeId));
  const color = useMemo(() => (recipe ? crumbColor(versionOf(recipe, v), 'dough') : '#fff3da'), [recipe, v]);
  const ball = useRef<THREE.Group>(null), ring = useRef<THREE.Mesh>(null), line = useRef<THREE.Group>(null);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#cf4562' }), []), dash = useMemo(() => new THREE.MeshBasicMaterial({ color: '#573628' }), []);
  useFrame(() => {
    const c = rt.cook;
    if (!ball.current || !ring.current || !line.current || !c) return;
    const knead = c.mode === 'knead';
    if (knead) { ball.current.scale.set(0.15 * (1 + c.squash * 0.3), 0.11 * (1 - c.squash * 0.5), 0.15 * (1 + c.squash * 0.25)); ball.current.rotation.y = c.angle; } else { const r = 0.19 * c.size; ball.current.scale.set(r * Math.sqrt(c.wide), 0.05 / Math.max(0.5, c.size) + 0.012, r / Math.sqrt(c.wide)); ball.current.rotation.y = 0; }
    ball.current.position.y = 0.032 + ball.current.scale.y * 0.72;
    ring.current.visible = knead && c.ring !== null;
    if (c.ring !== null) { const r = (c.ring / 0.35) * 0.165; ring.current.scale.set(r, r, 1); ringMat.color.set(Math.abs(c.ring - 0.35) < 0.07 ? '#2f8f68' : '#cf4562'); }
    line.current.visible = !knead; const t = 0.19 * c.target; line.current.scale.set(t * Math.sqrt(c.wide), 1, t / Math.sqrt(c.wide));
  });
  return (
    <>
      <mesh geometry={boardModel()} material={MATTE} castShadow receiveShadow />
      <group ref={ball}>
        <mesh castShadow receiveShadow><sphereGeometry args={[1, 30, 20]} /><meshStandardMaterial color={color} roughness={0.7} /></mesh>
        <mesh position={[-0.2, 0.86, 0.25]} rotation={[-Math.PI / 2 + 0.35, 0.15, 0.4]}><torusGeometry args={[0.32, 0.025, 6, 16, 2.4]} /><meshStandardMaterial color="#d9b98a" roughness={0.8} /></mesh>
      </group>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position={[0, 0.045, 0]} material={ringMat}><torusGeometry args={[1, 0.035, 8, 40]} /></mesh>
      <group ref={line} position={[0, 0.04, 0]}>{Array.from({ length: 22 }, (_, i) => <mesh key={i} rotation={[-Math.PI / 2, 0, (i / 22) * Math.PI * 2]} material={dash}><torusGeometry args={[1, 0.022, 5, 4, 0.17]} /></mesh>)}</group>
    </>
  );
}

/** Your own place at the long table while you're baking. */
export function Workbench() {
  const [key, setKey] = useState('');
  const { camera, size } = useThree(), at = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const c = rt.cook, next = c ? `${c.mode}|${c.spot}|${c.recipeId}|${c.v}|${c.lines.length}` : '';
    if (next !== key) setKey(next);
    if (c) { const s = PREP_SPOTS[c.spot]!; at.set(s.x, TOP + 0.2, s.z).project(camera); rt.bowl.x = ((at.x + 1) / 2) * size.width; rt.bowl.y = ((1 - at.y) / 2) * size.height; }
  });
  const c = rt.cook;
  if (!key || !c) return null;
  const s = PREP_SPOTS[c.spot]!;
  return (
    <group position={[s.x, TOP, s.z]} key={`${c.recipeId}|${c.v}`}>
      {(c.mode === 'measure' || c.mode === 'mix') && <><mesh geometry={bigBowl()} material={GLAZE} castShadow receiveShadow /><Contents recipeId={c.recipeId} v={c.v} /></>}
      {c.mode === 'measure' && <>{c.lines.map((l, i) => <Container key={l.id} id={l.id} i={i} n={c.lines.length} />)}<Stream /></>}
      {c.mode === 'mix' && <Whisk />}
      {(c.mode === 'knead' || c.mode === 'shape') && <Dough recipeId={c.recipeId} v={c.v} />}
    </group>
  );
}

const JARS = ['flour', 'sugar', 'milk', 'butter'];
/** A friend's place at the table: their bowl, and the whisk or dough moving as they work. */
export function FriendBench({ id, s }: { id: string; s: GameState }) {
  const claim = s.claims[id], spot = claim?.startsWith('prep:') ? Number(claim.slice(5)) : -1, w = s.work.find((x) => x.loc === claim);
  const tool = useRef<THREE.Group>(null), dough = useRef<THREE.Mesh>(null), jars = useRef<THREE.Group>(null), time = useRef(0);
  const stage = w ? stageOf(s, w) : 'measure', rolling = stage === 'knead' || stage === 'shape';
  const color = useMemo(() => { const r = w && s.recipes.find((x) => x.id === w.recipeId); return r ? crumbColor(versionOf(r, w.v), 'dough') : '#fff3da'; }, [s.recipes, w?.recipeId, w?.v]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, raw) => {
    const busy = ['mix', 'knead', 'bake'].includes(rt.others.get(id)?.anim ?? '');
    time.current += busy ? Math.min(raw, 0.05) : 0;
    const t = time.current;
    if (tool.current) { const a = t * 7.5; tool.current.position.set(Math.cos(a) * 0.08, 0.09, Math.sin(a) * 0.08); tool.current.rotation.set(Math.sin(a) * -0.32, 0, Math.cos(a) * -0.32); }
    if (dough.current) { const k = Math.sin(t * 6) * 0.5 + 0.5; dough.current.scale.set(0.15 * (1 + k * 0.26), 0.1 * (1 - k * 0.42), 0.15 * (1 + k * 0.2)); dough.current.position.y = 0.03 + dough.current.scale.y * 0.75; }
    // Whatever is being poured tips over the bowl in turn.
    jars.current?.children.forEach((g, i) => { const on = ((t * 0.55) % JARS.length) - i, k = on > 0 && on < 1 ? Math.sin(on * Math.PI) : 0, side = i % 2 ? 1 : -1; g.position.set(side * (0.42 - k * 0.2), k * 0.44, i < 2 ? -0.14 : 0.16); g.rotation.z = side * k * 1.8; });
  });
  if (spot < 0 || !PREP_SPOTS[spot]) return null;
  const at = PREP_SPOTS[spot]!;
  return (
    <group position={[at.x, TOP, at.z]}>
      {!w && <><mesh geometry={bigBowl()} material={GLAZE} castShadow receiveShadow /><group ref={jars}>{JARS.map((j) => <mesh key={j} geometry={containerGeometry(j)} material={GLAZE} castShadow scale={0.95} />)}</group></>}
      {w && !rolling && <WorkModel s={s} w={w} />}
      {w && stage === 'mix' && <group ref={tool}><mesh geometry={whisk()} material={GLAZE} castShadow scale={0.85} /></group>}
      {w && rolling && <><mesh geometry={boardModel()} material={MATTE} castShadow receiveShadow /><mesh ref={dough} castShadow receiveShadow><sphereGeometry args={[1, 26, 16]} /><meshStandardMaterial color={color} roughness={0.7} /></mesh></>}
    </group>
  );
}
