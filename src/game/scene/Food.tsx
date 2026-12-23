import { useEffect, useMemo } from 'react';
import type * as THREE from 'three';
import { stageOf, workHeatNeed } from '../../core/game';
import { doneness } from '../../core/baking';
import type { Deco, Doneness, Frost, GameState, RecipeVersion, Work } from '../../core/schema';
import { versionOf } from '../../core/recipe';
import { boardParts, bowlParts, crumbColor, pieceGroups, PIECES, PLAIN, plateParts, trayLayout, trayParts } from '../assets/food';
import { build, buildGroups, GLAZE } from '../assets/build';

const tray = () => build(trayParts()), plate = () => build(plateParts()), board = () => build(boardParts());
let shared: { tray: THREE.BufferGeometry; plate: THREE.BufferGeometry; board: THREE.BufferGeometry } | null = null;
const trays = () => (shared ??= { tray: tray(), plate: plate(), board: board() });

/** A whole batch on its tray, for hands, ovens, racks and the display case. */
export function Batch({ recipe, state, deco = NONE, frost = PLAIN, count = PIECES[recipe.category], scale = 1, bare = false, loose = false, tin = false }: { recipe: RecipeVersion; state: Doneness | 'dough' | 'bowl'; deco?: Deco[]; frost?: Frost; count?: number; scale?: number; bare?: boolean; /** Laid out as usual, but on nothing: in a basket or a steamer. */ loose?: boolean; /** Still in the oven: everything stays on its baking tray. */ tin?: boolean }) {
  const geo = useMemo(() => (state === 'bowl' ? build(bowlParts(crumbColor(recipe, 'dough'))) : buildGroups(pieceGroups(recipe, state, frost, deco))), [recipe, state, deco, frost]);
  useEffect(() => () => geo.dispose(), [geo]);
  const spots = useMemo(() => (state === 'bowl' ? [[0, 0, 0] as [number, number, number]] : bare ? [[0, 0, 0] as [number, number, number]] : trayLayout(recipe.category, count)), [recipe.category, count, state, bare]);
  const base = state === 'bowl' || bare || loose ? null : tin ? trays().tray : recipe.category === 'cake' || recipe.category === 'pie' ? (state === 'dough' ? trays().tray : trays().plate) : recipe.category === 'roll' && state !== 'dough' ? trays().board : trays().tray;
  return (
    <group scale={scale}>
      {base && <mesh geometry={base} material={GLAZE} castShadow receiveShadow />}
      {spots.map((p, i) => <mesh key={i} geometry={geo} material={GLAZE} position={p} castShadow receiveShadow />)}
    </group>
  );
}
const NONE: Deco[] = [];

export function workLook(s: GameState, w: Work): Doneness | 'dough' | 'bowl' {
  const st = stageOf(s, w);
  if (st === 'mix' || st === 'knead' || st === 'shape') return 'bowl';
  if (st === 'bake') {
    const ratio = w.heat / workHeatNeed(s, w);
    return ratio < 0.35 ? 'dough' : doneness(ratio);
  }
  return w.result?.doneness ?? doneness(w.heat / workHeatNeed(s, w));
}

export function WorkModel({ s, w, scale, tin, loose }: { s: GameState; w: Work; scale?: number; tin?: boolean; loose?: boolean }) {
  const recipe = s.recipes.find((r) => r.id === w.recipeId);
  if (!recipe) return null;
  const v = versionOf(recipe, w.v);
  return <Batch recipe={v} state={workLook(s, w)} deco={w.deco} frost={w.frost} count={PIECES[v.category]} {...(scale ? { scale } : {})} {...(tin ? { tin } : {})} {...(loose ? { loose } : {})} />;
}
