import { Html, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { Agent } from '../../core/customers';
import type { GameState } from '../../core/schema';
import { versionOf } from '../../core/recipe';
import { useGame } from '../../store/game';
import { useSettings } from '../../store/settings';
import { isFrozen, useUi } from '../../store/ui';
import { t } from '../../i18n';
import { CustomerBubble } from '../../ui/Bubbles';
import { buildPlaced, build, ball, box, cone, GLASS, GLAZE, MATTE, place, repaint } from '../assets/build';
import { C, DISPLAY_SPOTS, indoorScenery, outdoorScenery, RACK_Y } from '../assets/models';
import { asset, type AssetId } from '../assets/registry';
import { floorTexture, groundTexture, signTexture } from '../assets/textures';
import { FURNITURE_BY_ID } from '../../core/data/furniture';
import { defaultShop, starterFurniture } from '../../core/data/shop';
import { DECOR_SPOT, PREP_SPOTS, roomOf, station, YARD, type StationId } from '../layout';
import { nextHint } from '../actions';
import { emote } from '../emotes';
import { usePreview } from '../build';
import { rt } from '../runtime';
import { EmoteBubble } from '../../ui/Emotes';
import { Chibi, type Drive } from './Chibi';
import { Batch, WorkModel } from './Food';
import { DoorBell } from './DoorBell';
import { Furnish } from './Furnish';
import { air, Light, Weather } from './Mood';
import { StreetLife } from './Street';
import { OvenParts } from './Oven';
import { usePainted } from './painted';
import { StudioModel } from './StudioModel';
import { Walls } from './Walls';
import { Workbench } from './Workbench';
import { inFirstPerson } from './CameraRig';
import { useDraftLook, useMyLook } from '../../store/look';
import { useNet } from '../../store/net';
import { useStudio } from '../studio';
import { inHands } from '../../core/game';

const STATION_ASSETS: AssetId[] = ['oven', 'fridge', 'pantry', 'rack', 'prep', 'decor', 'recipes', 'computer', 'counter', 'display', 'bin', 'market', 'sign'];

function GlbModel({ url, scale = 1, id }: { url: string; scale?: number; id: AssetId }) {
  const { scene } = useGLTF(url);
  const s = station(id);
  return <primitive object={scene} position={[s.x, 0, s.z]} scale={scale} />;
}

/** All fixed furniture and scenery, merged into two meshes. GLB replacements are drawn on their own. */
const Scenery = memo(function Scenery({ shop }: { shop: GameState['shop'] }) {
  const { theme, level } = shop, m = roomOf(level);
  const parts = useMemo(() => {
    const paint = { [C.pink]: theme.main, [C.mint]: theme.second, [C.strawberry]: theme.accent, [C.woodLight]: theme.wood };
    const shapes = STATION_ASSETS.flatMap((id) => { const a = asset(id), s = station(id); return a.kind === 'shape' ? [place(repaint(a.parts(), paint), s.x, 0, s.z)] : []; });
    return [...indoorScenery().map((p) => ({ ...p, parts: repaint(p.parts, paint) })), ...shapes];
  }, [theme.main, theme.second, theme.accent, theme.wood]); // eslint-disable-line react-hooks/exhaustive-deps
  const near = usePainted('kitchen', parts.flatMap((p) => p.parts), () => buildPlaced(parts));
  const far = useMemo(() => buildPlaced(outdoorScenery()), []);
  const floor = useMemo(() => floorTexture(theme, level), [theme, level]), ground = useMemo(() => groundTexture(level), [level]);
  useEffect(() => () => floor.dispose(), [floor]);
  return (
    <>
      <mesh geometry={near} material={MATTE} castShadow receiveShadow />
      <mesh geometry={far} material={MATTE} castShadow receiveShadow />
      {STATION_ASSETS.map((id) => { const a = asset(id); return a.kind === 'glb' ? <GlbModel key={id} id={id} url={a.url} {...(a.scale ? { scale: a.scale } : {})} /> : null; })}
      <mesh rotation-x={-Math.PI / 2} position={[(m.minX + m.maxX) / 2, 0.012, 0]} receiveShadow><planeGeometry args={[m.maxX - m.minX, m.maxZ - m.minZ]} /><meshStandardMaterial map={floor} roughness={0.75} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[(YARD.minX + YARD.maxX) / 2, 0, (YARD.minZ + YARD.maxZ) / 2]} receiveShadow><planeGeometry args={[YARD.maxX - YARD.minX, YARD.maxZ - YARD.minZ]} /><meshStandardMaterial map={ground} roughness={1} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]}><circleGeometry args={[90, 40]} /><meshStandardMaterial color="#bfe3a4" roughness={1} /></mesh>
      <mesh position={[1.6, 0.86, 0.36]} material={GLASS}><boxGeometry args={[4.34, 0.72, 0.015]} /></mesh>
      <mesh position={[1.6, 1.23, 0]} material={GLASS}><boxGeometry args={[4.3, 0.012, 0.7]} /></mesh>
      <mesh position={[-0.56, 0.86, 0]} material={GLASS}><boxGeometry args={[0.015, 0.72, 0.7]} /></mesh>
      <mesh position={[3.76, 0.86, 0]} material={GLASS}><boxGeometry args={[0.015, 0.72, 0.7]} /></mesh>
      <Screen />
      {level < 4 && <GrowSign x={m.maxX + 1.5} />}
    </>
  );
});
/** The computer's glowing screen. */
function Screen() {
  const s = station('computer');
  const tex = useMemo(() => signTexture(['Little OS'], '#ffd3dc', '#cf4562', 512, 330, 84), []);
  return <mesh position={[s.x - 0.12, 1.16, s.z - 0.12]} rotation-y={Math.PI / 2}><planeGeometry args={[0.7, 0.43]} /><meshBasicMaterial map={tex} /></mesh>;
}
/** A little post on the plot next door, where the shop can grow. */
function GrowSign({ x }: { x: number }) {
  const lang = useSettings((s) => s.lang);
  const tex = useMemo(() => signTexture([t('sign_grow')], '#fffaf0', '#a8714b', 512, 200, 74), [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const post = useMemo(() => build([box(0.08, 0.9, 0.08, 0, 0.45, 0, C.wood, 0.02), box(1.3, 0.5, 0.06, 0, 0.95, 0, C.woodLight, 0.03)]), []);
  return <group position={[x, 0, 6.6]} rotation-y={-0.15}><mesh geometry={post} material={MATTE} castShadow /><mesh position={[0, 0.95, 0.035]}><planeGeometry args={[1.2, 0.42]} /><meshStandardMaterial map={tex} /></mesh></group>;
}

function Placed({ s }: { s: GameState }) {
  const at = (id: StationId) => station(id);
  const editing = useStudio((x) => x.workId), deciding = useUi((u) => u.win?.id === 'decorate'), mine = useUi((u) => (u.win?.id === 'prep' ? u.win.workId : undefined));
  const nodes = s.work.filter((w) => !w.loc.startsWith('hands')).map((w) => {
    const [kind, n] = w.loc.split(':');
    // The one being worked on is drawn by the workbench or the studio instead.
    if (kind === 'prep') { const p = PREP_SPOTS[Number(n)]!; return w.id === mine ? null : <group key={w.id} position={[p.x, 0.89, p.z]}><WorkModel s={s} w={w} /></group>; }
    if (kind === 'decor') return deciding && editing === w.id ? null : <group key={w.id} position={[DECOR_SPOT.x, 1.015, DECOR_SPOT.z]}><WorkModel s={s} w={w} /></group>;
    if (kind === 'rack') return <group key={w.id} position={[at('rack').x, RACK_Y[Number(n)]! + 0.01, at('rack').z]}><WorkModel s={s} w={w} /></group>;
    return null;
  });
  const d = at('display');
  return (
    <>
      {nodes}
      {s.display.slice(0, DISPLAY_SPOTS.length).map((p, i) => {
        const r = s.recipes.find((x) => x.id === p.recipeId);
        const spot = DISPLAY_SPOTS[i]!;
        return r ? <group key={p.id} position={[d.x + spot.x, spot.y, d.z + spot.z]}><Batch recipe={versionOf(r, p.v)} state={p.quality.doneness} deco={p.deco} frost={p.frost} count={p.qty} scale={0.82} /></group> : null;
      })}
    </>
  );
}

/** Friends playing in the same bakery. */
function Friend({ id, s }: { id: string; s: GameState }) {
  const g = useRef<THREE.Group>(null);
  const o = rt.others.get(id), held = inHands(s, id), [doing, setDoing] = useState('');
  useFrame((_, dt) => {
    const f = rt.others.get(id);
    if (!g.current || !f) return;
    if (doing !== f.anim) setDoing(f.anim);
    const k = 1 - Math.exp(-12 * Math.min(dt, 0.05));
    f.x += (f.tx - f.x) * k; f.y += (f.ty - f.y) * k; f.z += (f.tz - f.z) * k;
    f.heading += (((f.th - f.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k;
    g.current.position.set(f.x, Math.max(0, f.y), f.z); g.current.rotation.y = f.heading;
  });
  if (!o) return null;
  const says = emote(doing);
  return (
    <group ref={g}>
      {says && <Html key={doing} center position={[0, 2.18, 0]} zIndexRange={[9, 0]} pointerEvents="none"><EmoteBubble e={says} /></Html>}
      <Chibi look={o.look} seed={id.charCodeAt(0)} drive={() => { const f = rt.others.get(id); return { anim: f?.anim ?? 'idle', speed: f?.speed ?? 0, holding: !!held }; }} held={held ? <WorkModel s={s} w={held} scale={0.86} /> : undefined} />
      <Html center position={[0, 1.85, 0]} zIndexRange={[8, 0]} pointerEvents="none"><span className="rounded-full bg-ink px-3 py-0.5 text-[14px] whitespace-nowrap text-white">{o.name}</span></Html>
    </group>
  );
}
function Friends({ s }: { s: GameState }) { const friends = useNet((n) => n.friends), my = useNet((n) => n.me); return <>{friends.filter((f) => f.id !== my && f.here).map((f) => <Friend key={f.id} id={f.id} s={s} />)}</>; }

/** Your own hands, and what's in them, when looking through your own eyes. */
// Nothing lights a ceiling from below, so it carries its own glow.
const CEIL = new THREE.MeshBasicMaterial({ vertexColors: true, color: '#f3e6d6' });
/** Seen from inside, a room wants a ceiling. From outside it would only be in the way. */
function Ceiling({ level }: { level: number }) {
  const g = useRef<THREE.Group>(null), m = roomOf(level), mid = (m.minX + m.maxX) / 2, w = m.maxX - m.minX;
  const geo = useMemo(() => build([box(w, 0.08, 10, mid, 2.78, 0, '#fff6e6', 0.01), ...Array.from({ length: Math.round(w / 2.4) }, (_, i) => box(0.16, 0.14, 10, m.minX + 1.2 + i * 2.4, 2.68, 0, C.woodLight, 0.03)), ...Array.from({ length: Math.round(w / 4.8) }, (_, i) => [ball(0.2, m.minX + 2.4 + i * 4.8, 2.25, 1.6, '#fff2c4'), box(0.02, 0.4, 0.02, m.minX + 2.4 + i * 4.8, 2.52, 1.6, C.woodDark, 0.005)]).flat()]), [w, mid, m.minX]);
  useFrame(() => { if (g.current) g.current.visible = inFirstPerson() && rt.player.z < 5.2 && rt.player.x < m.maxX + 0.2; CEIL.color.set('#f3e6d6').multiply(air.tint).multiplyScalar(air.level); });
  return <group ref={g} visible={false}><mesh geometry={geo} material={CEIL} /></group>;
}
function OwnHands({ s }: { s: GameState }) {
  const g = useRef<THREE.Group>(null), my = useNet((n) => n.me), held = inHands(s, my), look = useMyLook(), sway = useRef(0);
  const geo = useMemo(() => build([-1, 1].flatMap((k) => [ball(0.052, k * 0.3, -0.02, 0.02, look.skin), ball(0.06, k * 0.33, -0.05, 0.13, look.outfit, [1, 1, 1.9], [0.35, k * 0.25, 0])])), [look]);
  useFrame(({ camera }, dt) => {
    if (!g.current) return;
    g.current.visible = inFirstPerson() && !!held;
    if (!g.current.visible) return;
    sway.current += dt * (rt.player.speed > 0.4 ? 9 : 2);
    g.current.quaternion.copy(camera.quaternion);
    g.current.position.set(Math.sin(sway.current * 0.5) * 0.006, -0.4 + Math.sin(sway.current) * (rt.player.speed > 0.4 ? 0.012 : 0.003), -0.72).applyQuaternion(camera.quaternion).add(camera.position);
  });
  return <group ref={g} visible={false}><mesh geometry={geo} material={GLAZE} />{held && <WorkModel s={s} w={held} scale={0.86} />}</group>;
}

function Customer({ a, s }: { a: Agent; s: GameState }) {
  const g = useRef<THREE.Group>(null);
  const [, tick] = useState('');
  useFrame(() => {
    if (!g.current) return;
    const seated = a.state === 'EAT' && !a.moving;
    g.current.position.set(a.pos.x, seated ? 0.13 : 0, a.pos.z);
    g.current.rotation.y = a.heading;
    tick(`${(rt.replies.get(a.id) ?? 0) > performance.now()}|${a.bubble}|${a.food}|${a.orderId}|${a.state}`);
  });
  const drive = (): Drive => {
    const mood = a.mood === 'happy' ? 'happy' : a.mood === 'sad' ? 'sad' : 'normal';
    if (!a.moving && (rt.replies.get(a.id) ?? 0) > performance.now()) return { anim: 'wave', speed: 0, holding: false, mood: 'happy' };
    if (a.moving) return isFrozen() ? { anim: 'idle', speed: 0, holding: a.food !== null, mood } : { anim: 'walk', speed: 1.3, holding: a.food !== null, mood };
    if (a.state === 'EAT') return { anim: a.t > 0.6 ? 'eat' : 'sit', speed: 0, holding: false, mood };
    if (a.state === 'RECEIVE_FOOD') return { anim: 'happy', speed: 0, holding: false, mood: 'happy' };
    if (a.mood === 'sad') return { anim: 'sad', speed: 0, holding: false, mood };
    if (a.mood === 'hungry') return { anim: 'idle', speed: 0, holding: false, mood: 'sad' };
    return { anim: a.state === 'WAIT_FOR_FOOD' && a.t < 0.6 ? 'wow' : 'idle', speed: 0, holding: false, mood };
  };
  const order = a.orderId ? s.orders.find((o) => o.id === a.orderId) : undefined;
  const food = a.food ? s.recipes.find((r) => r.id === a.food) : undefined;
  const eating = a.state === 'EAT' && !a.moving;
  const atTable = useMemo(() => eating && s.furniture.some((f) => !f.boxed && FURNITURE_BY_ID.get(f.kind)?.group === 'table' && Math.hypot(f.x - (a.pos.x + Math.sin(a.heading) * 0.8), f.z - (a.pos.z + Math.cos(a.heading) * 0.8)) < 0.75), [a, eating, s.furniture]);
  const dish = useMemo(() => (food ? versionOf(food, order?.items[0]?.v ?? 1) : null), [food, order?.items]);
  return (
    <group ref={g}>
      <Chibi look={a.profile.look} drive={drive} seed={a.id.charCodeAt(1) * 1.37} held={dish && !eating ? <Batch recipe={dish} state="perfect" count={1} scale={0.6} /> : undefined} />
      {dish && eating && atTable && <group position={[0, 0.53, 0.66]}><Batch recipe={dish} state="perfect" count={1} scale={0.55} /></group>}
      <Html center position={[0, 1.9, 0]} zIndexRange={[8, 0]} pointerEvents="none"><CustomerBubble agent={a} order={order} s={s} waving={(rt.replies.get(a.id) ?? 0) > performance.now()} /></Html>
    </group>
  );
}
function Customers({ s }: { s: GameState }) {
  const [ids, setIds] = useState('');
  useFrame(() => { const next = rt.sim.agents.map((a) => a.id).join(); if (next !== ids) setIds(next); });
  return <>{rt.sim.agents.map((a) => <Customer key={a.id} a={a} s={s} />)}</>;
}

/** Bouncing arrow over the place the hint is talking about, and a ring under whatever is in reach. */
function Markers({ s }: { s: GameState }) {
  const arrow = useRef<THREE.Group>(null), halo = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => build([cone(0.16, 0.26, 0, 0, 0, C.strawberry, [Math.PI, 0, 0]), ball(0.07, 0, 0.22, 0, C.strawberry)]), []);
  const focus = useUi((u) => u.focus);
  const win = useUi((u) => u.win);
  const my = useNet((n) => n.me), hint = nextHint(s, my);
  useFrame(({ clock }) => {
    if (arrow.current && hint) { const p = station(hint.at); arrow.current.position.set(p.x, p.mark + 0.55 + Math.sin(clock.elapsedTime * 4) * 0.09, p.z); arrow.current.rotation.y = clock.elapsedTime * 1.6; }
    if (halo.current) { const k = 1 + Math.sin(clock.elapsedTime * 5) * 0.05; halo.current.scale.set(k, k, 1); halo.current.position.set(rt.player.x, 0.03, rt.player.z); halo.current.visible = !inFirstPerson(); }
  });
  const f = focus && !win ? station(focus) : null;
  return (
    <>
      <group ref={arrow} visible={!!hint && !win}><mesh geometry={geo} material={GLAZE} /></group>
      {f && <mesh ref={halo} rotation-x={-Math.PI / 2} ><ringGeometry args={[0.36, 0.42, 32]} /><meshBasicMaterial color={C.strawberry} transparent opacity={0.7} /></mesh>}
    </>
  );
}
function Halo() {
  const m = useRef<THREE.Mesh>(null);
  useFrame(() => { m.current?.position.set(rt.player.x, 0.024, rt.player.z); if (m.current) m.current.visible = !inFirstPerson(); });
  return <mesh ref={m} rotation-x={-Math.PI / 2}><circleGeometry args={[0.27, 24]} /><meshBasicMaterial color="#7a4b38" transparent opacity={0.2} depthWrite={false} /></mesh>;
}

function Steam({ on }: { on: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const o = station('oven');
  useFrame(({ clock }) => {
    if (!mesh.current) return;
    for (let i = 0; i < 8; i++) {
      const life = (clock.elapsedTime * 0.42 + i / 8) % 1;
      const size = on ? Math.sin(life * Math.PI) * 0.13 : 0.0001;
      m.makeScale(size, size, size).setPosition(o.x + (i % 2 ? 0.46 : -0.46) + Math.sin(life * 5 + i) * 0.08, 1.2 + life * 0.75, o.z + 0.42);
      mesh.current.setMatrixAt(i, m);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[undefined, undefined, 8]} frustumCulled={false}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.5} depthWrite={false} /></instancedMesh>;
}

function OpenSign({ open }: { open: boolean }) {
  const lang = useSettings((s) => s.lang);
  const tex = useMemo(() => signTexture([t(open ? 'sign_open' : 'sign_closed')], open ? '#7fc3a3' : '#ee6f86', '#fffaf0', 384, 512, 104), [open, lang]);
  useEffect(() => () => tex.dispose(), [tex]);
  const s = station('sign');
  return <>{[1, -1].map((k) => <mesh key={k} position={[s.x, 0.46, s.z + k * 0.165]} rotation={[-0.17 * k, k > 0 ? 0 : Math.PI, 0]} rotation-order="XYZ"><planeGeometry args={[0.5, 0.7]} /><meshStandardMaterial map={tex} roughness={0.9} /></mesh>)}</>;
}

const PREVIEW = { shop: defaultShop(), furniture: starterFurniture() };
export function World({ shadow }: { shadow: number }) {
  const s = useGame((x) => x.game), win = useUi((u) => u.win?.id);
  const baking = !!s?.work.some((w) => w.loc.startsWith('oven'));
  // The sign over the door is written as you type its name.
  const creating = useUi((u) => u.screen === 'create'), typed = useDraftLook((d) => d.shop.trim());
  const trying = usePreview((p) => p.theme);
  const look = useMemo(() => (s ? (trying ? { ...s, shop: { ...s.shop, theme: trying } } : s) : ({ ...PREVIEW, shop: { ...PREVIEW.shop, name: (creating && typed) || PREVIEW.shop.name } } as GameState)), [s, creating, typed, trying]);
  return (
    <>
      <Light shadow={shadow} s={look} />
      <Weather s={look} low={shadow === 0} />
      <StreetLife low={shadow === 0} />
      <DoorBell />
      <Scenery shop={look.shop} />
      <Walls shop={look.shop} />
      <Furnish s={look} />
      <Halo />
      <Ceiling level={look.shop.level} />
      <Steam on={baking} />
      <OpenSign open={s?.phase === 'open' || s?.phase === 'closing'} />
      <OvenParts s={s} />
      <Workbench />
      {s && win === 'decorate' && <StudioModel />}
      {s && <><Placed s={s} /><Customers s={s} /><Friends s={s} /><Markers s={s} /><OwnHands s={s} /></>}
    </>
  );
}
