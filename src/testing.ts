import { CUSTOMERS } from './core/data/customers';
import { BOY_LOOK, DEFAULT_LOOK, PARTS, randomLook, SETS, wear } from './core/data/look';
import { street } from './game/scene/Street';
import { photograph } from './ui/thumbs';
import { _roots, advance } from '@react-three/fiber';
import { Vector3 } from 'three';
import { workHeatNeed } from './core/game';
import { cookerOf } from './core/data/machines';
import { DECOR_SPOTS } from './game/layout';
import { rt } from './game/runtime';
import { run, save, useGame } from './store/game';
import { useSettings } from './store/settings';
import { useUi } from './store/ui';
import { useNet } from './store/net';
import { useDraftLook } from './store/look';
import { useStudio } from './game/studio';
import { useBuild, usePreview, buildCam } from './game/build';

const ratio = (id: string) => { const s = useGame.getState().game!, w = s.work.find((x) => x.id === id)!; return w.heat / workHeatNeed(s, w); };
/** Where the top of a cake is on screen, and roughly how wide. */
function cakeAt() {
  const { camera, size } = [..._roots.values()][0]!.store.getState();
  const at = DECOR_SPOTS[useStudio.getState().spot]!, on = (dx: number) => { const v = new Vector3(at.x + dx, 1.35, at.z).project(camera); return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height }; };
  const c = on(0);
  return { ...c, r: on(0.25).x - c.x };
}

const photo = { photograph, PARTS, SETS, wear, BOY_LOOK, randomLook, model: { ...DEFAULT_LOOK, hat: 'none', apron: 'none', outfit: '#f6e6d6' }, customers: CUSTOMERS.map((c) => c.look) };

/** Handles for browser tests. Only loaded in the e2e build, never in the real one. */
export function expose() { Object.assign(window, { lo: { advance, roots: _roots, rt, run, save, useGame, useUi, useSettings, useNet, useStudio, useBuild, usePreview, buildCam, cookerOf, ratio, cakeAt, useDraftLook, photo, street } }); }
