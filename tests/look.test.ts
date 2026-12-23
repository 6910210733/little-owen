import { describe, expect, it } from 'vitest';
import { asBody, BOY_LOOK, DEFAULT_LOOK, PARTS, randomLook, SETS, wear } from '../src/core/data/look';
import { CUSTOMERS } from '../src/core/data/customers';
import { rng } from '../src/core/rng';
import { lookSchema } from '../src/core/schema';
import { chibiGeometry } from '../src/game/assets/chibi';
import { EMOTES } from '../src/game/emotes';
import { poseFor } from '../src/game/pose';
import { Street } from '../src/game/street';

describe('clothes', () => {
  const plain = { ...DEFAULT_LOOK, hat: 'none', apron: 'none' };
  it.each(Object.keys(PARTS) as (keyof typeof PARTS)[])('every %s has a shape of its own', (key) => {
    const size = (id: string) => { const g = chibiGeometry(wear(plain, key, id)); return [g.head, g.torso, g.arm, g.fore, g.leg, g.faces.normal].map((x) => { const p = x.getAttribute('position').array; let sum = 0; for (const v of p) sum += v * v; expect(Number.isFinite(sum)).toBe(true); return `${p.length}:${sum.toFixed(4)}`; }).join('|'); };
    const all = PARTS[key].items.map((i) => size(i.id));
    expect(new Set(all).size).toBe(all.length);
  }, 60000);
  it('makes valid looks by chance, for sets and for customers', () => {
    const r = rng(9);
    for (let i = 0; i < 200; i++) expect(lookSchema.safeParse(randomLook(r)).success).toBe(true);
    for (const s of SETS) expect(lookSchema.safeParse({ ...plain, ...s.wear }).success).toBe(true);
    for (const c of CUSTOMERS) {
      expect(lookSchema.safeParse(c.look).success).toBe(true);
      for (const p of Object.values(PARTS)) expect(p.items.map((i) => i.id), `${c.id} ${p.key}`).toContain(c.look[p.key]);
    }
    for (const s of SETS) for (const p of Object.values(PARTS)) if (s.wear[p.key]) expect(p.items.map((i) => i.id), `${s.id} ${p.key}`).toContain(s.wear[p.key]);
  });
});

describe('boys and girls', () => {
  it('keep their face when you switch, and get their clothes back', () => {
    const girl = { ...DEFAULT_LOOK, skin: '#b57c58', hat: 'berry', hairColor: '#8fb7dd' }, boy = asBody(girl, 'boy');
    expect(boy).toMatchObject({ body: 'boy', skin: '#b57c58', hairColor: '#8fb7dd', bottom: 'trousers' });
    expect(asBody({ ...boy, skin: '#6b4331' }, 'girl')).toMatchObject({ body: 'girl', skin: '#6b4331', hat: 'berry' });
  });
  it('are built differently, and nothing they wear goes missing', () => {
    const width = (l: typeof DEFAULT_LOOK) => { const g = chibiGeometry(l).torso; g.computeBoundingBox(); return g.boundingBox!.max.x - g.boundingBox!.min.x; };
    expect(width(BOY_LOOK)).toBeLessThan(width({ ...BOY_LOOK, body: 'girl' }));
    for (const s of SETS) for (const body of ['girl', 'boy'] as const) { const g = chibiGeometry({ ...BOY_LOOK, body, ...s.wear }); for (const x of [g.head, g.torso, g.arm, g.fore, g.leg, ...Object.values(g.faces)]) expect(Array.from(x.getAttribute('position').array).every(Number.isFinite)).toBe(true); }
  }, 60000);
  it('both turn up by chance', () => { const r = rng(4), all = Array.from({ length: 60 }, () => randomLook(r).body); expect(all.filter((b) => b === 'boy').length).toBeGreaterThan(15); expect(all.filter((b) => b === 'girl').length).toBeGreaterThan(15); });
  it('every gesture is a pose of its own', () => {
    const plain = JSON.stringify(poseFor({ anim: 'idle', speed: 0, holding: false }, 0.4, 0.4));
    const all = EMOTES.map((e) => JSON.stringify(poseFor({ anim: e.id, speed: 0, holding: false }, 0.4, 0.4)));
    expect(new Set(all).size).toBe(EMOTES.length); expect(all).not.toContain(plain);
    for (const e of EMOTES) expect(e.id.length).toBeLessThanOrEqual(12);
  });
});

describe('the pavement', () => {
  it('has a few people coming and going, never a crowd, and they stay on the path', () => {
    const st = new Street(rng(3)), acts = new Set<string>(), seen = new Set<number>();
    let most = 0, empty = 0;
    for (let t = 0; t < 12000; t++) {
      st.step(0.05, 4, { x: 0, z: 11.4 }, [{ x: 3, z: 13.2 }]);
      most = Math.max(most, st.walkers.length); if (!st.walkers.length) empty++;
      for (const w of st.walkers) { acts.add(w.act); seen.add(w.id); expect(w.z).toBeGreaterThan(12.1); expect(w.z).toBeLessThan(14.8); }
    }
    expect(most).toBeLessThanOrEqual(4);
    expect(empty / 12000).toBeLessThan(0.15);
    expect(seen.size).toBeGreaterThan(20);
    expect([...acts].sort()).toEqual(['look', 'walk', 'wave']);
  });
});
