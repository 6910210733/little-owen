import * as THREE from 'three';
import type { Theme } from '../../core/schema';
import { FIXED, KITCHEN, roomOf, STATIONS, YARD } from '../layout';
import { rng } from '../../core/rng';

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (g) draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const soft = (g: CanvasRenderingContext2D, S: number, ox: number, oz: number, r: { x: number; z: number; w: number; d: number }, alpha: number, blur = 0.3) => {
  g.save();
  g.shadowColor = `rgba(110,60,40,${alpha})`;
  g.shadowBlur = blur * S;
  g.shadowOffsetX = 10000;
  g.fillStyle = '#000';
  g.fillRect((r.x - r.w / 2 - ox) * S - 10000, (r.z - r.d / 2 - oz) * S, r.w * S, r.d * S);
  g.restore();
};

const shade = (hex: string, k: number) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
type G = CanvasRenderingContext2D;

/** Fills a rectangle of floor in one of the player's styles. */
function layFloor(g: G, style: string, a: string, b: string, x0: number, y0: number, w: number, h: number, S: number) {
  const r = rng(11);
  g.save();
  g.beginPath(); g.rect(x0, y0, w, h); g.clip();
  g.fillStyle = a; g.fillRect(x0, y0, w, h);
  const x1 = x0 + w, y1 = y0 + h;
  switch (style) {
    case 'checker': case 'tiles': {
      const t = S * 0.5;
      for (let y = y0, j = 0; y < y1; y += t, j++) for (let x = x0, i = 0; x < x1; x += t, i++) {
        if (style === 'checker') { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(x, y, t, t); g.fillStyle = `rgba(255,255,255,${r() * 0.14})`; g.fillRect(x + 1, y + 1, t - 2, t - 2); } else { g.fillStyle = b; g.fillRect(x, y, t, t); g.fillStyle = r() > 0.5 ? a : shade(a, 0.985); g.beginPath(); g.roundRect(x + 2, y + 2, t - 4, t - 4, 5); g.fill(); }
      }
      break;
    }
    case 'hex': {
      const R = S * 0.24, dx = R * 1.732, dy = R * 1.5;
      g.fillStyle = b; g.fillRect(x0, y0, w, h);
      for (let j = 0, y = y0; y < y1 + R; y += dy, j++) for (let x = x0 - dx; x < x1 + dx; x += dx) { g.fillStyle = (j * 3 + Math.round(x / dx)) % 7 === 0 ? shade(b, 1.02) : a; g.beginPath(); for (let k = 0; k < 6; k++) { const t = Math.PI / 6 + (k * Math.PI) / 3; g.lineTo(x + (j % 2 ? dx / 2 : 0) + Math.cos(t) * (R - 1.6), y + Math.sin(t) * (R - 1.6)); } g.fill(); }
      break;
    }
    case 'carpet': {
      for (let k = 0; k < (w * h) / 14; k++) { g.fillStyle = r() > 0.5 ? b : 'rgba(255,255,255,.35)'; g.globalAlpha = 0.35; g.fillRect(x0 + r() * w, y0 + r() * h, 2, 2); }
      g.globalAlpha = 0.5; g.fillStyle = b;
      for (let y = y0 + S * 0.4, j = 0; y < y1; y += S * 0.8, j++) for (let x = x0 + S * (j % 2 ? 0.8 : 0.4); x < x1; x += S * 0.8) { g.beginPath(); g.arc(x, y, S * 0.07, 0, 7); g.fill(); }
      break;
    }
    case 'herringbone': {
      const L = S * 0.72, W = S * 0.18;
      g.translate(x0, y0);
      for (let j = -2; j * W * 1.4142 < h + w; j++) for (let i = -2; i * L * 1.4142 < w + L * 2; i++) for (const k of [0, 1]) {
        g.save(); g.translate(i * L * 1.4142 + k * L * 0.7071, j * W * 1.4142 - (k ? 0 : 0)); g.rotate(k ? -Math.PI / 4 : Math.PI / 4);
        g.fillStyle = shade(a, 0.93 + r() * 0.12); g.fillRect(0, 0, L, W); g.strokeStyle = b; g.lineWidth = 1.2; g.strokeRect(0, 0, L, W); g.restore();
      }
      break;
    }
    default: {
      const plank = S * 0.36, len = S * 2.3;
      for (let y = y0, row = 0; y < y1; y += plank, row++) for (let x = x0 - ((row * 137) % len); x < x1; x += len) {
        g.fillStyle = shade(a, 0.95 + r() * 0.09); g.fillRect(x, y, len - 1, plank - 1.2);
        g.globalAlpha = 0.16; g.strokeStyle = b; g.lineWidth = 1;
        for (let k = 0; k < 2; k++) { const yy = y + 5 + r() * (plank - 10); g.beginPath(); g.moveTo(x + r() * 40, yy); g.bezierCurveTo(x + len * 0.35, yy + r() * 4, x + len * 0.6, yy - r() * 4, x + len * (0.75 + r() * 0.2), yy); g.stroke(); }
        g.globalAlpha = 0.6; g.fillStyle = b; g.fillRect(x, y + plank - 1.2, len, 1.2); g.fillRect(x + len - 1, y, 1, plank); g.globalAlpha = 1;
      }
    }
  }
  g.restore();
}

/** Kitchen tiles and shop floor for the current theme and size, with soft shading painted in under fixed furniture. */
export function floorTexture(theme: Theme, level: number) {
  const m = roomOf(level), S = 76, W = m.maxX - m.minX, D = m.maxZ - m.minZ;
  return canvas(Math.round(W * S), D * S, (g) => {
    const kw = (KITCHEN.maxX - KITCHEN.minX) * S, kh = (KITCHEN.maxZ - KITCHEN.minZ) * S;
    layFloor(g, theme.floor.style, theme.floor.a, theme.floor.b, 0, 0, W * S, D * S, S);
    layFloor(g, theme.kitchen.style, theme.kitchen.a, theme.kitchen.b, 0, 0, kw, kh, S);
    g.fillStyle = shade(theme.wood, 0.82);
    g.fillRect(0, kh, kw, 6); if (level > 1) g.fillRect(kw, 0, 6, kh + 6);
    for (const s of STATIONS.filter((x) => x.z < 1 && x.x > -8)) soft(g, S, m.minX, m.minZ, s, 0.5);
    for (const p of FIXED.filter((x) => x.z < 5 && Math.abs(x.x) < 7)) soft(g, S, m.minX, m.minZ, p, 0.4);
    const edge = (x0: number, y0: number, x1: number, y1: number) => { const l = g.createLinearGradient(x0, y0, x1, y1); l.addColorStop(0, 'rgba(110,60,40,.34)'); l.addColorStop(1, 'rgba(110,60,40,0)'); g.fillStyle = l; g.fillRect(0, 0, W * S, D * S); };
    edge(0, 0, 0, 60); edge(0, 0, 54, 0); edge(W * S, 0, W * S - 54, 0); edge(0, D * S, 0, D * S - 40);
  });
}

/** Lawn, garden path and lane. */
export function groundTexture(level: number) {
  const S = 42, W = YARD.maxX - YARD.minX, D = YARD.maxZ - YARD.minZ;
  return canvas(W * S, D * S, (g) => {
    const r = rng(5);
    g.fillStyle = '#bfe3a4';
    g.fillRect(0, 0, W * S, D * S);
    for (let i = 0; i < 420; i++) { g.fillStyle = r() > 0.5 ? 'rgba(168,214,140,.35)' : 'rgba(214,238,180,.4)'; g.beginPath(); g.ellipse(r() * W * S, r() * D * S, 30 + r() * 70, 18 + r() * 40, r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 1300; i++) { const x = r() * W * S, y = r() * D * S; g.strokeStyle = 'rgba(120,180,105,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x - 4, y - 5); g.moveTo(x, y); g.lineTo(x, y - 7); g.moveTo(x + 3, y); g.lineTo(x + 4, y - 5); g.stroke(); }
    for (let i = 0; i < 200; i++) { const x = r() * W * S, y = r() * D * S; g.fillStyle = ['#fffaf0', '#ffc4d2', '#ffe38a'][Math.floor(r() * 3)]!; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * 2.8, y + Math.sin(k * 1.257) * 2.8, 2.1, 0, 7); g.fill(); } }
    const px = (x: number) => (x - YARD.minX) * S, pz = (z: number) => (z - YARD.minZ) * S;
    const stones = (x0: number, z0: number, x1: number, z1: number, size: number) => {
      g.save(); g.beginPath(); g.roundRect(px(x0), pz(z0), (x1 - x0) * S, (z1 - z0) * S, 22); g.clip();
      g.fillStyle = '#d9c3a8'; g.fillRect(px(x0), pz(z0), (x1 - x0) * S, (z1 - z0) * S);
      for (let z = z0 * S, row = 0; z < z1 * S; z += size, row++) for (let x = x0 * S - (row % 2) * size * 0.6; x < x1 * S; x += size * 1.25) { g.fillStyle = `hsl(${28 + r() * 10} ${38 + r() * 14}% ${83 + r() * 6}%)`; g.beginPath(); g.roundRect(x - YARD.minX * S + 2, z - YARD.minZ * S + 2, size * 1.25 - 4, size - 4, 9); g.fill(); }
      g.restore();
    };
    stones(-22, 12, 26, 14.6, 24);
    stones(-1.05, 5, 1.05, 12.3, 21);
    stones(-16.4, 8.2, -12.6, 12.3, 21);
    stones(1, 5.4, 2.5, 6.7, 20);
    for (const s of [...STATIONS.filter((x) => x.z > 5), ...FIXED.filter((x) => x.z > 5 || Math.abs(x.x) > 7.5)]) soft(g, S, YARD.minX, YARD.minZ, s, 0.4, 0.45);
    const m = roomOf(level);
    soft(g, S, YARD.minX, YARD.minZ, { x: (m.minX + m.maxX) / 2, z: 0, w: m.maxX - m.minX + 0.5, d: 10.5 }, 0.55, 0.7);
  });
}

export function wallpaper({ style, a, b }: Theme['wall']) {
  const t = canvas(256, 256, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 256, 256);
    g.fillStyle = b;
    const grid = (draw: (x: number, y: number, k: number) => void) => [[32, 32], [96, 96], [160, 32], [224, 96], [32, 160], [96, 224], [160, 160], [224, 224]].forEach(([x, y], k) => draw(x!, y!, k));
    if (style === 'stripes') { for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 32, 256); g.fillStyle = shade(b, 0.88); [[48, 40], [112, 168], [176, 40], [240, 168]].forEach(([x, y]) => { for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x! + Math.cos(k * 1.257) * 5, y! + Math.sin(k * 1.257) * 5, 4, 0, 7); g.fill(); } }); }
    if (style === 'dots') grid((x, y) => { g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); });
    if (style === 'checks') { g.globalAlpha = 0.55; for (let i = 0; i < 256; i += 64) { g.fillRect(i, 0, 32, 256); g.fillRect(0, i, 256, 32); } g.globalAlpha = 1; }
    if (style === 'flowers') grid((x, y, k) => { g.fillStyle = b; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + Math.cos(q * 1.257 + k) * 9, y + Math.sin(q * 1.257 + k) * 9, 7.5, 0, 7); g.fill(); } g.fillStyle = shade(b, 0.8); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); });
    if (style === 'hearts') grid((x, y) => { const r = 11; g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.9, y - r * 0.25, x - r * 0.75, y - r * 1.35, x, y - r * 0.5); g.bezierCurveTo(x + r * 0.75, y - r * 1.35, x + r * 1.9, y - r * 0.25, x, y + r); g.fill(); });
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** Small swatch for menus. */
export function swatch(kind: 'wall' | 'floor', s: Theme['wall']): string {
  if (kind === 'wall') { const t = wallpaper(s), url = (t.image as HTMLCanvasElement).toDataURL(); t.dispose(); return url; }
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d'); if (g) layFloor(g, s.style, s.a, s.b, 0, 0, 128, 128, 64);
  return c.toDataURL();
}

export function signTexture(lines: string[], bg: string, ink: string, w = 512, h = 256, size = 92) {
  return canvas(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => { let px = i ? size * 0.42 : size; const font = () => { g.font = `700 ${px}px Mali, Mitr, sans-serif`; return g.measureText(l).width; }; const wide = font(); if (wide > w * 0.9) { px *= (w * 0.9) / wide; font(); } g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 0.95 + size * 0.06, w * 0.94); });
  });
}

export const DIAL = { from: 100, to: 260, sweep: Math.PI * 1.5 };
/** The oven's round thermometer. `green` marks the heat a recipe asks for. */
export function dialTexture(green: number[]): THREE.CanvasTexture {
  const c = document.createElement('canvas'), n = 384, m = n / 2; c.width = c.height = n;
  const g = c.getContext('2d')!, at = (t: number) => Math.PI * 0.75 + ((t - DIAL.from) / (DIAL.to - DIAL.from)) * DIAL.sweep;
  g.fillStyle = '#fffdf7'; g.fillRect(0, 0, n, n);
  g.lineCap = 'butt';
  g.strokeStyle = '#f3dcc4'; g.lineWidth = 26; g.beginPath(); g.arc(m, m, 158, at(DIAL.from), at(DIAL.to)); g.stroke();
  g.strokeStyle = '#6db892'; for (const t of green) { g.beginPath(); g.arc(m, m, 158, at(Math.max(DIAL.from, t - 7)), at(Math.min(DIAL.to, t + 7))); g.stroke(); }
  g.fillStyle = g.strokeStyle = '#573628'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '500 37px Mitr, sans-serif';
  for (let t = DIAL.from; t <= DIAL.to; t += 10) {
    const big = t % 50 === 0, a = at(t), r = big ? 128 : 138;
    g.lineWidth = big ? 6 : 3; g.beginPath(); g.moveTo(m + Math.cos(a) * r, m + Math.sin(a) * r); g.lineTo(m + Math.cos(a) * 146, m + Math.sin(a) * 146); g.stroke();
    if (big) g.fillText(String(t), m + Math.cos(a) * 95, m + Math.sin(a) * 95);
  }
  g.font = '400 32px Mitr, sans-serif'; g.fillText('°C', m, m + 112);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
