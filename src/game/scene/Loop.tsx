import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { inHands } from '../../core/game';
import { isOnline, me } from '../../store/net';
import { netFrame } from '../../net/client';
import { save, run, useGame } from '../../store/game';
import { isFrozen, isPaused, useUi } from '../../store/ui';
import { STATIONS, type StationId } from '../layout';
import { rt, SECONDS_PER_MINUTE } from '../runtime';

const TICK = 0.25, AUTOSAVE = 25;

/** Turns real time into game time: customers, ovens, the clock, what's in reach, and autosave. */
export function Loop() {
  const acc = useRef(0), sinceSave = useRef(0);
  useEffect(() => {
    const leave = () => { if (document.visibilityState === 'hidden' && useGame.getState().game) void save(); };
    document.addEventListener('visibilitychange', leave);
    window.addEventListener('pagehide', leave);
    return () => { document.removeEventListener('visibilitychange', leave); window.removeEventListener('pagehide', leave); };
  }, []);
  useFrame((_, raw) => {
    const ui = useUi.getState();
    const g = useGame.getState().game;
    if (ui.screen !== 'play' || !g) return;
    const dt = Math.min(raw, 0.1);
    if (isOnline()) {
      // The server runs the shop. We send where we are and draw what it tells us.
      netFrame(dt);
      sinceSave.current += dt;
      if (sinceSave.current > AUTOSAVE) { sinceSave.current = 0; void save(); }
    } else {
      const clock = !isPaused();
      if (!isFrozen()) rt.sim.step(dt, { get: () => useGame.getState().game!, run: (n, a) => run(n, a, true), clock });
      if (clock) {
        acc.current += dt;
        if (acc.current >= TICK) { run('tick', { minutes: Math.min(5, acc.current / SECONDS_PER_MINUTE) }, true); acc.current = 0; }
        sinceSave.current += dt;
        if (sinceSave.current > AUTOSAVE) { sinceSave.current = 0; void save(); }
      }
    }
    if (ui.win) return;
    const p = rt.player;
    let best: StationId | null = null, score = Infinity;
    for (const s of STATIONS) {
      // Distance to the edge of the furniture, favouring what the player is facing.
      const dx = Math.max(0, Math.abs(p.x - s.x) - s.w / 2), dz = Math.max(0, Math.abs(p.z - s.z) - s.d / 2);
      const d = Math.hypot(dx, dz);
      if (d > s.radius * 0.62) continue;
      const to = Math.atan2(s.x - p.x, s.z - p.z);
      const off = Math.abs(((to - p.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const v = d + off * 0.35 + (s.id === 'bin' && !inHands(g, me()) ? 1 : 0);
      if (v < score) { score = v; best = s.id; }
    }
    if (best !== ui.focus) ui.set({ focus: best });
  }, -2);
  return null;
}
