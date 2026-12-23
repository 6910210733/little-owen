import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, CuboidCollider, RigidBody, useRapier, type RapierCollider, type RapierRigidBody } from '@react-three/rapier';
import { Html } from '@react-three/drei';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import { inHands } from '../../core/game';
import { sfx } from '../../audio/audio';
import { useGame } from '../../store/game';
import { useUi } from '../../store/ui';
import { input, moveIntent } from '../input';
import { fixedBoxes, furnitureBoxes, START, station, YARD } from '../layout';
import { emote } from '../emotes';
import { rt } from '../runtime';
import { EmoteBubble } from '../../ui/Emotes';
import { inFirstPerson } from './CameraRig';
import { stepStool } from '../assets/ingredientModels';
import { MATTE } from '../assets/build';
import { useNet } from '../../store/net';
import { useDraftLook, useMyLook } from '../../store/look';
import { Chibi, type Drive } from './Chibi';
import { WorkModel } from './Food';

const turnTo = (from: number, to: number, k: number, dt: number) => { let d = ((to - from + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return from + d * (1 - Math.exp(-k * dt)); };
const HALF = 0.3, RADIUS = 0.24, LIFT = HALF + RADIUS;
const WALK = 2.5, RUN = 4.3, GRAVITY = -16, JUMP = 5.2;

/** Walls, furniture and the garden fence, as physics shapes. */
export function Colliders() {
  const cx = (YARD.minX + YARD.maxX) / 2, cz = (YARD.minZ + YARD.maxZ) / 2;
  const w = YARD.maxX - YARD.minX, d = YARD.maxZ - YARD.minZ;
  const level = useGame((x) => x.game?.shop.level ?? 1), furniture = useGame((x) => x.game?.furniture);
  const solids = useMemo(() => [...fixedBoxes(level), ...(furniture ? furnitureBoxes({ furniture, shop: useGame.getState().game!.shop }) : [])], [level, furniture]);
  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[60, 0.5, 60]} position={[0, -0.5, 0]} />
      {solids.map((s, i) => <CuboidCollider key={`${i}:${s.x.toFixed(2)},${s.z.toFixed(2)},${s.w.toFixed(2)},${s.d.toFixed(2)}`} args={[s.w / 2, s.h / 2, s.d / 2]} position={[s.x, s.h / 2, s.z]} />)}
      <CuboidCollider args={[w / 2, 3, 0.2]} position={[cx, 3, YARD.minZ]} /><CuboidCollider args={[w / 2, 3, 0.2]} position={[cx, 3, YARD.maxZ - 0.1]} />
      <CuboidCollider args={[0.2, 3, d / 2]} position={[YARD.minX + 0.05, 3, cz]} /><CuboidCollider args={[0.2, 3, d / 2]} position={[YARD.maxX - 0.05, 3, cz]} />
    </RigidBody>
  );
}

/** What you're saying with your hands. */
function MyEmote() {
  const [id, setId] = useState('');
  useFrame(() => { const now = rt.emote?.id ?? ''; if (now !== id) setId(now); });
  const e = emote(id);
  return e ? <Html key={id} center position={[0, 1.98, 0]} zIndexRange={[9, 0]} pointerEvents="none"><EmoteBubble e={e} /></Html> : null;
}

export function Player() {
  const body = useRef<RapierRigidBody>(null), turn = useRef<THREE.Group>(null);
  const collider = useRef<RapierCollider>(null);
  const { world } = useRapier();
  const ctrl = useRef<ReturnType<typeof world.createCharacterController> | null>(null);
  const vel = useRef(new THREE.Vector3());
  const stepAt = useRef(0);
  const look = useMyLook();
  const draft = useDraftLook((s) => s.peek ?? s.look);
  const creating = useUi((s) => s.screen === 'create' || s.win?.id === 'wardrobe');
  const s = useGame((x) => x.game);
  const my = useNet((x) => x.me);
  // Trays are put aside while you try clothes on.
  const held = s && !creating ? inHands(s, my) : undefined;
  const stool = useRef<THREE.Mesh>(null);

  useEffect(() => {
    const c = world.createCharacterController(0.02);
    c.enableAutostep(0.18, 0.12, true);
    c.enableSnapToGround(0.2);
    c.setMaxSlopeClimbAngle(Math.PI / 4);
    ctrl.current = c;
    return () => { world.removeCharacterController(c); ctrl.current = null; };
  }, [world]);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const b = body.current, col = collider.current, c = ctrl.current;
    if (!b || !col || !c || !turn.current) return;
    const p = rt.player;
    if (rt.teleport) {
      b.setTranslation({ x: rt.teleport.x, y: LIFT + 0.02, z: rt.teleport.z }, true);
      b.setNextKinematicTranslation({ x: rt.teleport.x, y: LIFT + 0.02, z: rt.teleport.z });
      p.x = rt.teleport.x; p.z = rt.teleport.z; p.y = 0;
      vel.current.set(0, 0, 0);
      rt.teleport = null;
      return;
    }
    const ui = useUi.getState();
    if (stool.current) { const up = !!rt.workAt && rt.workAt.y > 0; stool.current.visible = up && Math.hypot(p.x - rt.workAt!.x, p.z - rt.workAt!.z) < 0.5; if (up) { stool.current.position.set(rt.workAt!.x, 0, rt.workAt!.z); stool.current.scale.y = rt.workAt!.y / 0.26; stool.current.rotation.y = rt.workAt!.face; } }
    if (rt.workAt && ui.win) {
      // Step into place, straight there: nothing is in the way between the tables.
      const w = rt.workAt, k = 1 - Math.exp(-9 * dt), at = b.translation();
      const nx = at.x + (w.x - at.x) * k, ny = at.y + (LIFT + w.y - at.y) * k, nz = at.z + (w.z - at.z) * k;
      b.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
      p.speed = Math.hypot(nx - at.x, nz - at.z) / dt; p.x = nx; p.y = ny - LIFT; p.z = nz; p.grounded = true;
      vel.current.set(0, 0, 0);
      p.heading = turnTo(p.heading, w.face, 11, dt);
      turn.current.rotation.y = p.heading;
      turn.current.visible = true;
      if (rt.oneShot && (rt.oneShot.left -= dt) <= 0) rt.oneShot = null;
      return;
    }
    const free = ui.screen === 'play' && !ui.win;
    const want = free ? moveIntent() : { x: 0, y: 0, run: false };
    const top = want.run ? RUN : WALK;
    // Turn stick directions into world directions as seen by the camera.
    const sin = Math.sin(rt.camYaw), cos = Math.cos(rt.camYaw);
    const tx = (want.x * cos - want.y * sin) * top, tz = (-want.x * sin - want.y * cos) * top;
    const grip = 1 - Math.exp(-(p.grounded ? 13 : 4) * dt);
    vel.current.x += (tx - vel.current.x) * grip;
    vel.current.z += (tz - vel.current.z) * grip;
    if (input.jump && free && p.grounded) { vel.current.y = JUMP; p.grounded = false; sfx('jump'); }
    input.jump = false;
    vel.current.y = Math.max(-12, vel.current.y + GRAVITY * dt);
    c.computeColliderMovement(col, { x: vel.current.x * dt, y: vel.current.y * dt, z: vel.current.z * dt });
    const m = c.computedMovement();
    p.grounded = c.computedGrounded();
    if (p.grounded && vel.current.y < 0) vel.current.y = -0.5;
    const at = b.translation();
    b.setNextKinematicTranslation({ x: at.x + m.x, y: at.y + m.y, z: at.z + m.z });
    p.x = at.x + m.x; p.y = at.y + m.y - LIFT; p.z = at.z + m.z;
    p.speed = Math.hypot(m.x, m.z) / dt;

    if (rt.emote && ((rt.emote.left -= dt) <= 0 || p.speed > 0.6)) rt.emote = null;
    let face = p.heading;
    if (Math.hypot(tx, tz) > 0.2) face = Math.atan2(vel.current.x, vel.current.z);
    else if (rt.emote) face = rt.camYaw;
    else if (ui.win?.id === 'wardrobe') face = 0.45 + rt.spin;
    else if (ui.win && ui.win.id !== 'emote' && ui.focus && ui.screen === 'play') { const st = station(ui.focus); face = Math.atan2(st.x - p.x, st.z - p.z); } else if (ui.screen === 'create') face = 0.45 + rt.spin;
    const first = inFirstPerson();
    p.heading = first ? rt.camYaw + Math.PI : turnTo(p.heading, face, 14, dt);
    turn.current.rotation.y = p.heading;
    turn.current.visible = !first;

    if (p.grounded && p.speed > 0.8) { stepAt.current += p.speed * dt; if (stepAt.current > 0.72) { stepAt.current = 0; sfx('step'); } }
    if (rt.oneShot && (rt.oneShot.left -= dt) <= 0) rt.oneShot = null;
  });

  const drive = (): Drive => { const d = pose(); rt.player.anim = d.anim; return d; };
  const pose = (): Drive => {
    const p = rt.player;
    const holding = !!held;
    if (p.speed > 0.35) return { anim: p.speed > 3.2 ? 'run' : 'walk', speed: p.speed, holding, airborne: !p.grounded };
    if (rt.emote) return { anim: rt.emote.id, speed: 0, holding, airborne: false };
    if (rt.oneShot) return { anim: rt.oneShot.anim, speed: 0, holding: holding && !['happy', 'pickup', 'putdown'].includes(rt.oneShot.anim) };
    if (rt.activity) return { anim: rt.activity, speed: 0, holding: false };
    return { anim: 'idle', speed: 0, holding, airborne: !p.grounded };
  };
  return (
    <><mesh ref={stool} geometry={stepStool()} material={MATTE} visible={false} castShadow receiveShadow />
    <RigidBody ref={body} type="kinematicPosition" colliders={false} position={[START.x, LIFT + 0.02, START.z]} enabledRotations={[false, false, false]}>
      <CapsuleCollider ref={collider as RefObject<RapierCollider>} args={[HALF, RADIUS]} />
      <group ref={turn} position={[0, -LIFT, 0]}>
        <MyEmote />
        <Chibi look={creating ? draft : look} drive={drive} held={s && held ? <WorkModel s={s} w={held} scale={0.86} /> : undefined} />
      </group>
    </RigidBody></>
  );
}
