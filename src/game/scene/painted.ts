import { useEffect, useLayoutEffect, useMemo } from 'react';
import type * as THREE from 'three';
import { recolour, type Part } from '../assets/build';

/** A model that is built once per `shape` and simply repainted when its colours change. */
export function usePainted(shape: string, parts: Part[], make: (parts: Part[]) => THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = useMemo(() => make(parts), [shape]); // eslint-disable-line react-hooks/exhaustive-deps
  const colors = parts.map((p) => p.color), key = colors.join();
  useLayoutEffect(() => recolour(geo, colors), [geo, key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geo.dispose(), [geo]);
  return geo;
}
