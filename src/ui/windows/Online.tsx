import { useEffect, useRef, useState } from 'react';
import { DIFFICULTY, MAX_PLAYERS, pressure } from '../../core/data/difficulty';
import type { Difficulty } from '../../core/schema';
import { sfx } from '../../audio/audio';
import { hostRoom, joinError, joinRoom, leaveRoom, say, serverUrl } from '../../net/client';
import { pickName, useT } from '../../i18n';
import { netHooks, run, setHosting, useGame } from '../../store/game';
import { randomLook } from '../../core/data/look';
import { keepLook, useDraftLook, visitingLook } from '../../store/look';
import { isHost, useNet } from '../../store/net';
import { useUi } from '../../store/ui';
import { Icon, Portrait } from '../icons';
import { LookEditor } from '../LookEditor';
import { copyText, Window } from '../kit';

/** Pages on claude.ai can't open connections to a game server. */
const HOSTED = typeof location !== 'undefined' && /claude|anthropic/.test(location.hostname);
export const onlineHere = () => !HOSTED;

export function DifficultyPicker({ value, onChange, disabled }: { value: Difficulty; onChange: (d: Difficulty) => void; disabled?: boolean }) {
  const T = useT();
  void T;
  return (
    <div className="grid gap-2" role="radiogroup">{(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => (
      <button key={d} type="button" role="radio" aria-checked={value === d} disabled={disabled} className={`flex items-center justify-between gap-3 rounded-2xl border-[3px] bg-white px-4 py-2.5 text-left ${value === d ? 'border-straw' : 'border-transparent'} disabled:opacity-70`} onClick={() => { sfx('tap'); onChange(d); }}>
        <span><span className="block font-medium">{pickName(DIFFICULTY[d].name)}</span><span className="block text-[15px] text-soft">{pickName(DIFFICULTY[d].about)}</span></span>
        <span className="flex" aria-hidden="true">{[1, 2, 3].map((n) => <Icon key={n} id="flame" size={20} className={n <= { easy: 1, normal: 2, hard: 3 }[d] ? '' : 'opacity-20 grayscale'} />)}</span>
      </button>))}</div>
  );
}
export function DifficultyApp() {
  const T = useT();
  const s = useGame((x) => x.game)!, host = isHost();
  const solo = { ...s, crew: 1 };
  return (
    <div className="window-body !pt-3">
      <h3 className="mb-2 text-[20px]">{T('diff_title')}</h3>
      <DifficultyPicker value={s.difficulty} disabled={!host} onChange={(difficulty) => run('setDifficulty', { difficulty })} />
      {!host && <p className="mt-2 text-soft">{T('diff_host')}</p>}
      <p className="mt-4">{T('diff_note')}</p>
      <ul className="mt-1 grid gap-1 text-[15px] text-soft">{[2, 3].map((n) => { const a = pressure({ ...s, crew: n }), b = pressure(solo); return <li key={n}>{T('diff_crew', { n, r: (a.rate / b.rate).toFixed(1), p: Math.round((a.patience / b.patience) * 100) })}</li>; })}</ul>
    </div>
  );
}

/** Open your own bakery to friends, or see who's here. */
export function OnlinePanel() {
  const T = useT();
  const { status, code, friends, me } = useNet(), s = useGame((x) => x.game);
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  const open = async () => {
    if (!s) return;
    setBusy(true); setProblem('');
    try { setHosting(true); await hostRoom(s, s.player.name, s.player.look, netHooks(useGame.getState().slot)); sfx('great'); } catch (e) { setHosting(false); console.warn('Opening a room failed', serverUrl(), e); setProblem(T(joinError(e) === 'net_version' ? 'net_version' : 'net_no_server')); }
    setBusy(false);
  };
  if (!onlineHere()) return <div className="window-body !pt-4"><p>{T('net_about')}</p><p className="card mt-3 !bg-blush">{T('net_here_no')}</p></div>;
  if (status === 'solo') return (
    <div className="window-body !pt-4">
      <p>{T('net_about')}</p>
      <button className="btn btn-main mt-4 w-full" disabled={busy} onClick={() => void open()}>{busy ? T('net_joining') : T('net_open')}</button>
      {problem && <p className="card mt-3 !bg-blush" role="alert">{problem}</p>}
      <div className="mt-5"><DifficultyPicker value={s!.difficulty} onChange={(difficulty) => run('setDifficulty', { difficulty })} /><p className="mt-2 text-[15px] text-soft">{T('diff_note')}</p></div>
    </div>
  );
  return (
    <div className="window-body !pt-4">
      <div className="card text-center"><p className="text-soft">{T('net_code')}</p><p id="room-code" className="font-title text-[52px] leading-tight font-bold tracking-[.12em] tabular-nums select-text">{code}</p>
        <button className="btn btn-small" onClick={() => void copyText(code ?? '').then((ok) => useUi.getState().toast(T(ok ? 'toast_copied' : 'toast_copy_failed'), ok ? 'good' : 'info'))}>{T('net_copy')}</button><p className="mt-2 text-[15px] text-soft">{T('net_tell')}</p></div>
      <h3 className="mt-4 text-[18px]">{T('net_who')} ({friends.length}/{MAX_PLAYERS})</h3>
      <ul className="mt-1 grid gap-1.5">{friends.map((f) => <li key={f.id} className="flex items-center gap-2 rounded-2xl bg-white px-4 py-2"><span className={`size-3 rounded-full ${f.here ? 'bg-[#4f9f7c]' : 'bg-butter'}`} /><span className="flex-1 font-medium">{f.name}{f.id === me && <span className="font-normal text-soft"> ({T('net_you')})</span>}</span><span className="text-[15px] text-soft">{f.host ? T('net_host') : f.here ? '' : T('net_away')}</span></li>)}</ul>
      {!isHost() && <p className="mt-3 text-[15px] text-soft">{T('net_guest_save')}</p>}
      <button className="btn mt-4 w-full" onClick={() => void leaveRoom()}>{T(isHost() ? 'net_stop' : 'net_leave')}</button>
    </div>
  );
}

/** From the main menu: type a friend's code. */
export function JoinWindow({ onClose }: { onClose: () => void }) {
  const T = useT();
  const { look, name } = useDraftLook();
  const [code, setCode] = useState(''), [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  const [dressing, setDressing] = useState(false);
  // Three identical bakers would be hard to tell apart, so everyone starts with a look of their own.
  useEffect(() => { useDraftLook.setState({ look: visitingLook() }); }, []);
  const go = async () => {
    setBusy(true); setProblem('');
    try { setHosting(false); keepLook(look); await joinRoom(code, name.trim(), look, netHooks(0)); sfx('great'); onClose(); } catch (e) { console.warn('Joining failed', serverUrl(), e); setProblem(T(joinError(e))); sfx('bad'); }
    setBusy(false);
  };
  return (
    <Window title={T('menu_join')} onClose={onClose}>
      {!onlineHere() ? <p className="card !bg-blush">{T('net_here_no')}</p> : (
        <form className="grid grid-cols-1 gap-3 [&>*]:min-w-0" onSubmit={(e) => { e.preventDefault(); if (code.length === 6 && name.trim()) void go(); }}>
          <label className="font-medium">{T('net_enter')}<input id="join-code" className="field mt-1 !min-h-16 text-center font-title !text-[34px] font-bold tracking-[.2em]" inputMode="numeric" autoComplete="off" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
          <label className="font-medium">{T('net_your_name')}<input id="join-name" className="field mt-1" maxLength={16} autoComplete="off" value={name} onChange={(e) => useDraftLook.setState({ name: e.target.value })} /></label>
          <div className="flex flex-wrap items-center gap-3"><Portrait look={look} size={92} /><button type="button" className="btn btn-small" onClick={() => { sfx('sparkle'); useDraftLook.setState({ look: randomLook(Math.random, look.body) }); }}><Icon id="dice" size={20} />{T('create_random')}</button><button type="button" className="btn btn-small" aria-expanded={dressing} onClick={() => { sfx('tap'); setDressing(!dressing); }}>{T('lk_dress')}</button></div>
          {dressing && <LookEditor look={look} onChange={(l) => useDraftLook.setState({ look: l })} />}
          {problem && <p className="card !bg-blush" role="alert">{problem}</p>}
          <button className="btn btn-main" disabled={busy || code.length !== 6 || !name.trim()}>{busy ? T('net_joining') : T('net_join')}</button>
        </form>
      )}
    </Window>
  );
}

/** Quick chat while playing. T opens it. */
export function Chat({ open, setOpen }: { open: boolean; setOpen: (o: boolean) => void }) {
  const T = useT();
  const chat = useNet((n) => n.chat), [text, setText] = useState(''), [fresh, setFresh] = useState(false), box = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!chat.length) return; setFresh(true); const t = setTimeout(() => setFresh(false), 8000); return () => clearTimeout(t); }, [chat]);
  useEffect(() => { if (open) { if (document.pointerLockElement) document.exitPointerLock(); box.current?.focus(); } }, [open]);
  // Hand the mouse back to the camera.
  const shut = () => { setOpen(false); window.dispatchEvent(new Event('lo:look')); };
  const send = () => { if (text.trim()) say(text.trim()); setText(''); shut(); };
  return (
    <div className="pointer-events-none absolute bottom-20 left-3 w-[min(320px,calc(var(--vw)*60))]">
      {(open || fresh) && <ul className="grid gap-1">{chat.slice(-5).map((c) => <li key={c.id} className="w-fit max-w-full rounded-2xl bg-vanilla/90 px-3 py-1"><b className="font-medium">{c.name}</b> {c.text}</li>)}</ul>}
      {open && <form className="pointer-events-auto mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}><input ref={box} id="chat-box" className="field flex-1" maxLength={120} placeholder={T('net_say')} aria-label={T('net_say')} value={text} autoComplete="off" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } }} /><button className="btn btn-main btn-small">{T('net_send')}</button></form>}
    </div>
  );
}
