import { PerformanceMonitor } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { Suspense, useState } from 'react';
import * as THREE from 'three';
import { useSettings } from '../store/settings';
import { CameraRig } from './scene/CameraRig';
import { Loop } from './scene/Loop';
import { Colliders, Player } from './scene/Player';
import { World } from './scene/World';

const PRESETS = { low: { dpr: 0.85, shadow: 0 }, medium: { dpr: 1.4, shadow: 1024 }, high: { dpr: 2, shadow: 2048 } } as const;

/** Guess from the device first, then let the frame rate decide. */
const guess = (): keyof typeof PRESETS => {
  const phone = matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  return phone ? (cores >= 6 ? 'medium' : 'low') : cores >= 6 ? 'high' : 'medium';
};

export function Game3D({ onReady, frameloop = 'always' }: { onReady: () => void; frameloop?: 'always' | 'never' }) {
  const chosen = useSettings((s) => s.graphics);
  const [auto, setAuto] = useState(guess);
  const [factor, setFactor] = useState(1);
  const preset = PRESETS[chosen === 'auto' ? auto : chosen];
  const dpr = Math.min(window.devicePixelRatio || 1, preset.dpr) * (chosen === 'auto' ? factor : 1);
  return (
    <Canvas
      resize={{ offsetSize: true, scroll: false }} shadows="soft" dpr={dpr} frameloop={frameloop} camera={{ fov: 34, near: 0.1, far: 120, position: [8, 9, 11] }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.02 }}
      style={{ position: 'fixed', inset: 0, touchAction: 'none' }} onCreated={() => onReady()}
    >
      <PerformanceMonitor
        bounds={() => [40, 56]} flipflops={4}
        onDecline={() => { if (factor > 0.75) setFactor((f) => f - 0.15); else setAuto((a) => (a === 'high' ? 'medium' : 'low')); }}
        onIncline={() => setFactor((f) => Math.min(1, f + 0.1))}
      />
      <Suspense fallback={null}>
        <Loop />
        <Physics gravity={[0, -9.81, 0]} timeStep="vary">
          <Colliders />
          <Player />
        </Physics>
        <World shadow={preset.shadow} />
        <CameraRig />
      </Suspense>
    </Canvas>
  );
}
