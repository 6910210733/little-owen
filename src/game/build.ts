import { create } from 'zustand';
import type { PlacedItem, Theme } from '../core/schema';

/** Build mode's camera, and the studio's tilt. */
export const buildCam = { x: 0, z: 1.5, yaw: 0, pitch: 1.0, dist: 11, studioPitch: 0.62 };

/** The piece being moved, exactly as it would be placed. Null when nothing is picked up. */
export const useBuild = create<{ item: PlacedItem | null; isNew: boolean; problem: string | null; dragging: boolean; free: boolean }>(() => ({ item: null, isNew: false, problem: null, dragging: false, free: true }));

/** What the pointer is over: tried on in the shop, not kept until it's clicked. */
export const usePreview = create<{ theme: Theme | null; item: PlacedItem | null; paint: { a?: string; b?: string } | null }>(() => ({ theme: null, item: null, paint: null }));
let soon: ReturnType<typeof setTimeout> | null = null;
/** Waits a blink, so sweeping across a row of colours doesn't repaint the shop for every one. */
export function preview(p: Partial<ReturnType<typeof usePreview.getState>>, wait = 45) { if (soon) clearTimeout(soon); soon = setTimeout(() => { soon = null; usePreview.setState(p); }, wait); }
export function noPreview() { if (soon) clearTimeout(soon); soon = null; usePreview.setState({ theme: null, item: null, paint: null }); }
