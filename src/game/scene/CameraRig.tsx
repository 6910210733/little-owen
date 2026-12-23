import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useGame } from '../../store/game';
import { useSettings } from '../../store/settings';
import { useUi } from '../../store/ui';
import { attachLook, attachMouseLook, input, moveIntent } from '../input';
import { DECOR_SPOTS, PREP_SPOTS, roomOf, station, YARD, type Side, type StationId } from '../layout';
import { rt } from '../runtime';
import { buildCam, usePreview } from '../build';
import { useStudio } from '../studio';

const ease = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
/** Shortest way round. */
const easeAngle = (a: number, b: number, k: number, dt: number) => a + ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * (1 - Math.exp(-k * dt));
export const EYE = 1.52;
const BESIDE_WIDE = ['market', 'book', 'creator', 'inventory'];

/** Dressing up: stand back far enough to see hat and shoes. */
const mirror = (portrait: boolean) => ({ yaw: 0.32, pitch: 0.17, dist: portrait ? 7.4 : 4.1, ty: 0.92, fov: 34 });

export const inFirstPerson = () => { const u = useUi.getState(); return useSettings.getState().camera === 'first' && u.screen === 'play' && !rt.emote && !['prep', 'decorate', 'build', 'computer', 'wardrobe', 'mood', 'emote', 'oven', 'machine', 'paint', 'furnish'].includes(u.win?.id ?? ''); };

/**
 * Follow: behind you, steered by the mouse. First person: through your eyes. Cosy: tilted from above.
 * Baking, decorating, the computer and build mode each have their own shot.
 */
export function CameraRig() {
  const { camera, gl, size } = useThree();
  const cam = useRef({ yaw: 0.62, pitch: 0.6, dist: 8, tDist: 7.2, cosyDist: 11, x: 0, y: 1, z: 0, ox: 0, oy: 0, orbit: 0, studio: 2.35, clip: 0, ready: false, wasFirst: false });
  useEffect(() => { const a = attachLook(gl.domElement), b = attachMouseLook(gl.domElement); return () => { a(); b(); }; }, [gl]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const c = cam.current, pc = camera as THREE.PerspectiveCamera;
    const { screen, win, focus } = useUi.getState();
    const { camera: mode, sensitivity, invertY } = useSettings.getState();
    const portrait = size.width < size.height, first = inFirstPerson();
    const free = screen === 'play' && !win;
    const p = rt.player;
    let tx = p.x, ty = 0.95 + p.y * 0.5, tz = p.z;
    let yaw = rt.camYaw, pitch = rt.camPitch, dist = 0, wantX = 0, wantY = 0, fov = portrait ? 46 : 40, snappy = true;
    // Half the width of an open window, as a share of the screen.
    const beside = Math.min(size.height <= 520 ? 0.64 : 0.58, (win && BESIDE_WIDE.includes(win.id) ? 680 : 520) / size.width) / 2;

    if (free) {
      const k = (useUi.getState().locked ? 0.0026 : 0.0055) * sensitivity;
      rt.camYaw -= input.look.x * k;
      rt.camPitch += input.look.y * k * (invertY ? -1 : 1);
      rt.camPitch = THREE.MathUtils.clamp(rt.camPitch, first ? -1.25 : 0.04, first ? 1.3 : 1.38);
      if (mode === 'cosy') c.cosyDist = THREE.MathUtils.clamp(c.cosyDist + input.zoom * 1.2, 6, 17);
      else c.tDist = THREE.MathUtils.clamp(c.tDist + input.zoom, 2.4, 13);
    }
    if (screen === 'play') {
      yaw = rt.camYaw; pitch = mode === 'cosy' ? 0.86 : rt.camPitch; dist = (mode === 'cosy' ? c.cosyDist : c.tDist) * (portrait ? 1.18 : 1);
      if (win) {
        snappy = false;
        if (portrait) wantY = 0.24; else wantX = beside;
        if (win.id === 'emote') { snappy = true; wantX = 0; wantY = 0.2; } else if (win.id === 'prep' && rt.workAt) {
          const s = PREP_SPOTS[rt.cook?.spot ?? 0]!;
          tx = s.x; ty = 1.12; tz = s.z - 0.1; yaw = 0; pitch = 0.8; dist = portrait ? 4.1 : 2.85; fov = 38;
          if (portrait) wantY = 0.23;
        } else if (win.id === 'oven') {
          const s = station('oven');
          tx = s.x - 0.12; ty = 0.62; tz = s.z + 0.35; yaw = 0.16; pitch = 0.36; dist = portrait ? 3.6 : 2.75; fov = 40;
        } else if (win.id === 'machine') {
          const s = station((win.app ?? 'mixer') as StationId);
          tx = s.x; ty = win.app === 'steamer' ? 1.2 : 1.1; tz = s.z + 0.1; yaw = 0.24; pitch = 0.5; dist = portrait ? 3.0 : 2.15; fov = 38;
        } else if (win.id === 'paint' || win.id === 'furnish') {
          // Steady enough to compare colours, and you can still drag it round.
          const r = roomOf(useGame.getState().game?.shop.level ?? 1), at = usePreview.getState().item;
          rt.spin -= input.look.x * 0.005; buildCam.dist = THREE.MathUtils.clamp(buildCam.dist + input.zoom, 5, 24);
          tx = (r.minX + r.maxX) / 2; ty = 0.5; tz = 1.2; yaw = 0.42 + rt.spin; pitch = 0.5; dist = buildCam.dist * (portrait ? 1.35 : 1); fov = 38;
          if (win.id === 'furnish' && at) { tx = (tx + at.x * 2) / 3; tz = (tz + at.z * 2) / 3; }
        } else if (win.id === 'decorate') {
          c.studio = THREE.MathUtils.clamp(c.studio + input.zoom * 0.25, 1.0, 3.2);
          const at = DECOR_SPOTS[useStudio.getState().spot]!; tx = at.x; ty = 1.17; tz = at.z; yaw = 0; pitch = THREE.MathUtils.clamp(buildCam.studioPitch, 0.12, 1.45); dist = c.studio * (portrait ? 1.75 : 1); fov = 36; if (portrait) wantY = 0.21;
        } else if (win.id === 'computer') {
          const s = station('computer');
          tx = s.x - 0.16; ty = 1.16; tz = s.z - 0.12; yaw = Math.PI / 2; pitch = 0.03; dist = portrait ? 1.5 : 1.05; fov = 40; wantX = wantY = 0;
        } else if (win.id === 'wardrobe') {
          rt.spin += input.look.x * 0.011; ({ yaw, pitch, dist, ty, fov } = mirror(portrait)); if (portrait) wantY = 0.27;
        } else if (win.id === 'mood') {
          const r = roomOf(useGame.getState().game?.shop.level ?? 1);
          rt.spin -= input.look.x * 0.005; tx = (r.minX + r.maxX) / 2; ty = 0.5; tz = 1.2; yaw = 0.42 + rt.spin; pitch = 0.5; dist = (12 + (r.maxX - r.minX) * 0.32) * (portrait ? 1.35 : 1); fov = 38;
        } else if (win.id === 'build') {
          const m = moveIntent(), sp = 7 * dt * (m.run ? 2 : 1), sin = Math.sin(buildCam.yaw), cos = Math.cos(buildCam.yaw);
          buildCam.x = THREE.MathUtils.clamp(buildCam.x + (m.x * cos - m.y * sin) * sp, YARD.minX, YARD.maxX); buildCam.z = THREE.MathUtils.clamp(buildCam.z + (-m.x * sin - m.y * cos) * sp, YARD.minZ, YARD.maxZ);
          buildCam.dist = THREE.MathUtils.clamp(buildCam.dist + input.zoom * 1.2, 4, 24);
          tx = buildCam.x; ty = 0.4; tz = buildCam.z; yaw = buildCam.yaw; pitch = buildCam.pitch; dist = buildCam.dist * (portrait ? 1.2 : 1); wantX = 0; wantY = portrait ? 0.16 : 0.09;
        } else if (focus && ['result', 'stock', 'display'].includes(win.id)) { const s = station(focus); tx = (tx + s.x) / 2; tz = (tz + s.z) / 2; pitch = Math.max(0.5, pitch); dist = portrait ? 7.5 : 6.2; }
      }
    } else if (screen === 'create') {
      snappy = false;
      rt.spin += input.look.x * 0.011; ({ yaw, pitch, dist, ty, fov } = mirror(portrait));
      if (portrait) wantY = 0.29; else wantX = beside;
    } else {
      snappy = false;
      c.orbit += dt * 0.05;
      yaw = 0.55 + Math.sin(c.orbit) * 0.4; pitch = 0.6; dist = portrait ? 23 : 16.5; fov = portrait ? 40 : 34;
      tx = 0; ty = 0.6; tz = 0.8;
      if (portrait) wantY = 0.16; else wantX = -0.17;
    }
    input.look.x = input.look.y = input.zoom = 0;

    if (first) {
      const bob = p.speed > 0.4 && p.grounded ? Math.sin(performance.now() * 0.011) * 0.018 : 0;
      const from = c.wasFirst ? 26 : 12;
      c.x = ease(c.x, p.x, from * 1.6, dt); c.z = ease(c.z, p.z, from * 1.6, dt); c.y = ease(c.y, p.y + EYE + bob, from, dt);
      c.yaw = yaw; c.pitch = rt.camPitch; c.dist = 0.01;
      camera.position.set(c.x, c.y, c.z);
      const cp = Math.cos(rt.camPitch);
      camera.lookAt(c.x - Math.sin(yaw) * cp, c.y - Math.sin(rt.camPitch), c.z - Math.cos(yaw) * cp);
      fov = portrait ? 78 : 66;
      c.wasFirst = true;
    } else {
      const speed = !c.ready ? 1e4 : snappy ? 13 : 4.6;
      c.wasFirst = false;
      c.yaw = snappy && c.ready ? ease(c.yaw, yaw, 40, dt) : c.ready ? easeAngle(c.yaw, yaw, 4.6, dt) : yaw;
      c.pitch = ease(c.pitch, pitch, snappy ? 30 : speed, dt); c.dist = ease(c.dist, dist, Math.min(speed, 7), dt);
      c.x = ease(c.x, tx, speed, dt); c.y = ease(c.y, ty, speed, dt); c.z = ease(c.z, tz, speed, dt);
      const flat = Math.cos(c.pitch) * c.dist;
      camera.position.set(c.x + Math.sin(c.yaw) * flat, Math.max(0.25, c.y + Math.sin(c.pitch) * c.dist), c.z + Math.cos(c.yaw) * flat);
      camera.lookAt(c.x, c.y, c.z);
    }
    if (free) { /* rt.camYaw already leads; keep eased yaw from winding up. */ if (Math.abs(rt.camYaw) > Math.PI * 4) { const turn = Math.sign(rt.camYaw) * Math.PI * 2; rt.camYaw -= turn; c.yaw -= turn; } }
    c.ready = true;
    c.ox = ease(c.ox, wantX, 6, dt); c.oy = ease(c.oy, wantY, 6, dt);
    pc.fov = ease(pc.fov, fov, 9, dt); // At the oven the long table is behind you, not in front of the lens.
    c.clip = ease(c.clip, screen === 'play' && win?.id === 'oven' ? 1 : 0, 16, dt);
    pc.near = first ? 0.04 : THREE.MathUtils.lerp(0.1, c.dist * 0.635, c.clip < 0.02 ? 0 : c.clip);
    pc.setViewOffset(size.width, size.height, c.ox * size.width, c.oy * size.height, size.width, size.height);
  }, -0.5);
  return null;
}

/** How much of each wall to show: 1 up, 0 folded down because the camera is looking over it. */
export function wallUp(side: Side, cam: THREE.Vector3): number {
  if (inFirstPerson()) return 1;
  const r = roomOf(useGame.getState().game?.shop.level ?? 1), win = useUi.getState().win?.id;
  const inside = rt.player.z < r.maxZ + 0.3 && rt.player.x < r.maxX && rt.player.x > r.minX;
  switch (side) {
    case 'n': return cam.z < r.minZ + 0.35 ? 0 : 1;
    case 's': return (cam.z > r.maxZ - 0.35 && (inside || win === 'build' || useUi.getState().screen !== 'play')) || (cam.z > r.maxZ && cam.y > 7) ? 0 : 1;
    case 'e': return cam.x > r.maxX - 0.35 ? 0 : 1;
    case 'w': return cam.x < r.minX + 0.35 ? 0 : 1;
  }
}
