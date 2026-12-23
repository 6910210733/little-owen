import { useEffect, useRef, useState } from 'react';
import { DEFAULT_MOOD, EFFECTS, MOODS, SKIES } from '../../core/data/mood';
import { randomLook } from '../../core/data/look';
import { furnitureBoxes, roomOf } from '../../core/layout';
import type { GameState, Look, Mood } from '../../core/schema';
import { sfx } from '../../audio/audio';
import { rt } from '../../game/runtime';
import { tintOf } from '../../game/scene/Mood';
import { pickName, useT } from '../../i18n';
import { sendLook } from '../../net/client';
import { run, useGame } from '../../store/game';
import { keepLook, useDraftLook, useMyLook } from '../../store/look';
import { isHost, isOnline } from '../../store/net';
import { useUi } from '../../store/ui';
import { Icon } from '../icons';
import { ColourPicker, hover, Slider, Window } from '../kit';
import { LookEditor } from '../LookEditor';

/** Somewhere on the shop floor with room to twirl, and nothing tall between you and the camera. */
export function twirlSpot(s: Pick<GameState, 'furniture' | 'shop'>): { x: number; z: number } {
  const r = roomOf(s.shop.level), boxes = furnitureBoxes(s), free = (x: number, z: number, pad: number, low = 0) => !boxes.some((b) => b.h > low && Math.abs(x - b.x) < b.w / 2 + pad && Math.abs(z - b.z) < b.d / 2 + pad);
  for (const z of [2.3, 1.8, 2.8, 3.3]) for (const x of [0.4, -0.3, 1.1, 1.8, 2.5, r.maxX - 1.5]) if (free(x, z, 0.42) && [0.9, 1.7, 2.5].every((d) => free(x + Math.sin(0.32) * d, z + Math.cos(0.32) * d, 0.15, 0.95))) return { x, z };
  return { x: 0, z: 7.6 };
}

/** Change clothes any time. What you put on is kept when you leave, however you leave. */
export function WardrobeWindow() {
  const T = useT();
  const mine = useMyLook(), look = useDraftLook((d) => d.look), first = useRef<Look>(mine);
  useEffect(() => {
    const back = { x: rt.player.x, z: rt.player.z }, before = first.current;
    useDraftLook.setState({ look: before });
    rt.spin = 0; rt.teleport = twirlSpot(useGame.getState().game!);
    return () => {
      const now = useDraftLook.getState().look;
      rt.spin = 0;
      if (!useGame.getState().game) return;
      rt.teleport = back;
      if (JSON.stringify(now) === JSON.stringify(before)) return;
      if (isHost()) run('setLook', { look: now }); else keepLook(now);
      if (isOnline()) sendLook(now);
      sfx('great');
    };
  }, []);
  const set = (l: Look) => useDraftLook.setState({ look: l });
  return (
    <Window size="tall create" title={T('app_dress')} foot={<div className="flex gap-3"><button className="btn flex-1" onClick={() => { sfx('tap'); set(first.current); }}>{T('lk_undo')}</button><button className="btn btn-main flex-1" onClick={() => useUi.getState().open(null)}>{T('lk_done')}</button></div>}>
      <div className="mb-2 flex items-center justify-between gap-2"><p className="text-[15px] text-soft">{T('lk_turn')}</p><button className="round shrink-0" aria-label={T('create_random')} title={T('create_random')} onClick={() => { sfx('sparkle'); set({ ...randomLook(Math.random, look.body), skin: look.skin }); }}><Icon id="dice" size={26} /></button></div>
      <LookEditor look={look} onChange={set} />
    </Window>
  );
}

const css = (m: Mood) => { const t = `#${tintOf(m).getHexString()}`, top = { clock: '#cfeaf5', day: '#d8f0fb', sunset: '#ffc6a0', cloudy: '#c3ced6', night: '#2b3768' }[m.sky], low = { clock: '#ffd3b0', day: '#fff4dc', sunset: '#ffe6bf', cloudy: '#e6e9ec', night: '#6d5a8c' }[m.sky]; return { background: `radial-gradient(circle at 74% 72%, rgb(255 205 130 / ${m.glow * 0.95}) 0, transparent 46%), linear-gradient(${t}, ${t}), linear-gradient(170deg, ${top}, ${low})`, backgroundBlendMode: 'normal, multiply, normal' }; };

/** Light, colour and weather. The shop behind changes as you touch things. */
export function MoodWindow() {
  const T = useT();
  const saved = useGame((s) => s.game!.shop.mood), [m, setM] = useState<Mood>(saved);
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null), latest = useRef(m), dirty = useRef(false);
  const keep = () => { if (wait.current) clearTimeout(wait.current); wait.current = null; if (dirty.current && useGame.getState().game) { dirty.current = false; run('setMood', { mood: latest.current }); } };
  useEffect(() => { rt.spin = 0; rt.mood = latest.current; return () => { keep(); rt.mood = null; rt.spin = 0; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Shown at once, saved with the shop a moment after you stop dragging.
  const set = (p: Partial<Mood>) => { const next = { ...latest.current, ...p, preset: p.preset ?? 'own' }; latest.current = next; rt.mood = next; dirty.current = true; setM(next); if (wait.current) clearTimeout(wait.current); wait.current = setTimeout(keep, 250); };
  const slide = (key: 'bright' | 'warmth' | 'glow' | 'strength', min: number, max: number, left: string, right: string) => (
    <div className="mt-3 first:mt-0"><p className="font-medium">{T(`mo_${key}`)}</p><Slider label={T(`mo_${key}`)} min={min} max={max} step={0.05} value={m[key]} onChange={(v) => set({ [key]: v })} /><p className="flex justify-between text-[14px] text-soft"><span>{left}</span><span>{right}</span></p></div>
  );
  return (
    <Window size="tall create" title={T('app_mood')} foot={<div className="flex gap-3"><button className="btn flex-1" onClick={() => { sfx('tap'); set(DEFAULT_MOOD); }}>{T('mo_reset')}</button><button className="btn btn-main flex-1" onClick={() => { sfx('good'); useUi.getState().open(null); }}>{T('lk_done')}</button></div>}>
      <ul className="grid grid-cols-3 gap-2.5">{MOODS.map((x) => (
        <li key={x.id}><button aria-pressed={m.preset === x.id} className={`w-full overflow-hidden rounded-2xl border-[3px] bg-white pb-1.5 text-center text-[14px] leading-tight ${m.preset === x.id ? 'border-straw' : 'border-white'}`} {...hover(() => { rt.mood = x.mood; }, () => { rt.mood = latest.current; })} onClick={() => { sfx('sparkle'); set(x.mood); }}><span className="mb-1 block h-14" style={css(x.mood)} />{pickName(x.name)}</button></li>
      ))}</ul>
      <div className="card mt-4">
        {slide('bright', 0.6, 1.4, T('mo_dim'), T('mo_light'))}{slide('warmth', -1, 1, T('mo_cool'), T('mo_warm'))}{slide('glow', 0, 1, T('mo_off'), T('mo_full'))}
      </div>
      <div className="card mt-3"><p className="mb-1.5 font-medium">{T('mo_tone')}</p><ColourPicker label={T('mo_tone')} value={m.tone} onHover={(tone) => { rt.mood = tone ? { ...latest.current, tone, strength: latest.current.strength || 0.5 } : latest.current; }} onChange={(tone) => tone && set({ tone, strength: m.strength || 0.5 })} />{slide('strength', 0, 1, T('mo_none'), T('mo_strong'))}</div>
      <div className="card mt-3"><p className="mb-1.5 font-medium">{T('mo_sky')}</p><div className="flex flex-wrap gap-2">{SKIES.map((k) => <button key={k} className="chip !bg-cream aria-pressed:!bg-straw" aria-pressed={m.sky === k} onClick={() => { sfx('tap'); set({ sky: k }); }}>{T(`sky_${k}`)}</button>)}</div>
        <p className="mt-4 mb-1.5 font-medium">{T('mo_effect')}</p><div className="flex flex-wrap gap-2">{EFFECTS.map((k) => <button key={k} className="chip !bg-cream aria-pressed:!bg-straw" aria-pressed={m.effect === k} onClick={() => { sfx('tap'); set({ effect: k }); }}>{T(`fx_${k}`)}</button>)}</div></div>
    </Window>
  );
}
