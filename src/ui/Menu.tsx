import { useEffect, useState } from 'react';
import { newGame } from '../core/game';
import { sfx } from '../audio/audio';
import { errorText, useT } from '../i18n';
import { localSaves, SLOTS, type SaveInfo } from '../persistence/saves';
import { enter, save } from '../store/game';
import { randomLook } from '../core/data/look';
import { useDraftLook } from '../store/look';
import { useSettings } from '../store/settings';
import { useUi } from '../store/ui';
import { START } from '../game/layout';
import { rt } from '../game/runtime';
import { Icon } from './icons';
import { LookEditor } from './LookEditor';
import { SavesWindow } from './windows/System';
import { DifficultyPicker, JoinWindow } from './windows/Online';
import { SHOP_NAME_MAX, type Difficulty } from '../core/schema';
import { FillButton } from './kit';

export function MainMenu() {
  const T = useT();
  const { win, open } = useUi();
  const { lang, set } = useSettings();
  const [saves, setSaves] = useState<SaveInfo[]>([]), [choosing, setChoosing] = useState(false), [joining, setJoining] = useState(false);
  useEffect(() => { localSaves.list().then(setSaves).catch(() => setSaves([])); }, [win]);
  const last = [...saves].sort((a, b) => b.savedAt - a.savedAt)[0];
  const go = (slot: number) => { rt.spin = 0; useDraftLook.setState({ shop: '' }); useUi.setState({ screen: 'create', win: null }); pendingSlot = slot; rt.teleport = { x: 0.4, z: 2.5 }; sfx('open'); };
  const start = () => { const free = SLOTS.find((n) => !saves.some((x) => x.slot === n)); if (free) go(free); else setChoosing(true); };
  const resume = async () => {
    if (!last) return;
    const r = await localSaves.read(last.slot).catch(() => ({ error: 'save_unreadable' }));
    if ('error' in r) { useUi.getState().toast(errorText(r.error), 'bad'); return; }
    if (r.recovered) useUi.getState().toast(T('toast_recovered'), 'info');
    sfx('great');
    enter(r.state, last.slot);
  };
  if (choosing && !win) return <SavesWindow onNew={(n) => { setChoosing(false); go(n); }} />;
  if (win) return null;
  if (joining) return <JoinWindow onClose={() => setJoining(false)} />;
  return (
    <main className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-center gap-6 pr-[calc(var(--vw)*6)] portrait:items-center portrait:justify-end portrait:gap-4 portrait:pb-8 short:gap-4" style={{ paddingLeft: 'max(calc(var(--vw)*5), var(--in-l))' }}>
      <div className="portrait:text-center">
        <h1 className="logo text-[clamp(52px,calc(var(--vw)*8.5),118px)] leading-[.92] font-bold portrait:text-[calc(var(--vw)*17)] short:text-[58px]"><span className="block short:mr-4 short:inline">Little</span><span className="block short:inline">Oven</span></h1>
        <p className="mt-3 w-fit rounded-full bg-vanilla px-4 py-1 text-[18px] portrait:mx-auto">{T('tagline')}</p>
      </div>
      <nav className="pointer-events-auto grid w-[min(300px,calc(var(--vw)*82))] gap-3 short:w-[min(470px,calc(var(--vw)*62))] short:grid-cols-2 short:gap-2.5">
        {last && <button className="btn btn-main min-h-14 flex-col !gap-0" onClick={() => void resume()}><span className="text-[19px]">{T('menu_continue')}</span><span className="text-[14px] font-normal opacity-90">{T('menu_day', { name: last.name, day: last.day })}</span></button>}
        <button className={`btn min-h-13 text-[18px] ${last ? '' : 'btn-main'}`} onClick={start}>{T('menu_new')}</button>
        <button className="btn btn-mint text-[18px]" onClick={() => { sfx('open'); setJoining(true); }}>{T('menu_join')}</button>
        <div className="grid grid-cols-2 gap-3 short:contents"><button className="btn" onClick={() => open({ id: 'saves' })}>{T('menu_load')}</button><button className="btn" onClick={() => open({ id: 'settings' })}>{T('menu_settings')}</button><button className="btn" onClick={() => open({ id: 'help' })}>{T('menu_help')}</button><button className="btn" onClick={() => { const next = lang === 'en' ? 'th' : 'en'; document.documentElement.lang = next; set({ lang: next }); }}>{lang === 'en' ? 'ภาษาไทย' : 'English'}</button><FillButton className="col-span-2 short:col-span-1" /></div>
      </nav>
    </main>
  );
}
let pendingSlot = 1;

export function CreateCharacter() {
  const T = useT();
  const { look, name, shop } = useDraftLook();
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const random = () => { sfx('sparkle'); useDraftLook.setState({ look: randomLook(Math.random, look.body) }); };
  const start = () => { sfx('great'); enter(newGame(name.trim(), look, Date.now(), difficulty, shop), pendingSlot); void save(); };
  return (
    <section className="window tall create !z-20" aria-label={T('create_title')}>
      <div className="awning" />
      <header className="flex items-center gap-3 px-5 pt-1 pb-2"><button className="round" aria-label={T('back')} onClick={() => { sfx('close'); rt.teleport = { ...START }; useUi.getState().set({ screen: 'menu' }); }}><Icon id="back" /></button><h2 className="flex-1 text-[23px]">{T('create_title')}</h2><button className="round" aria-label={T('create_random')} title={T('create_random')} onClick={random}><Icon id="dice" size={26} /></button></header>
      <form className="contents" onSubmit={(e) => { e.preventDefault(); if (name.trim()) start(); }}>
        <div className="window-body">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="font-medium">{T('create_name')}<input id="player-name" className="field mt-1 font-normal" maxLength={16} value={name} onChange={(e) => useDraftLook.setState({ name: e.target.value })} autoComplete="off" enterKeyHint="done" /></label>
            <label className="font-medium">{T('pt_name')}<input id="new-shop-name" className="field mt-1 font-normal" maxLength={SHOP_NAME_MAX} placeholder="Little Oven" value={shop} onChange={(e) => useDraftLook.setState({ shop: e.target.value })} autoComplete="off" enterKeyHint="done" /></label>
          </div>
          <div className="mt-4"><LookEditor look={look} onChange={(l) => useDraftLook.setState({ look: l })} /></div>
          <fieldset className="mt-4"><legend className="mb-1 font-medium">{T('diff_title')}</legend><DifficultyPicker value={difficulty} onChange={setDifficulty} /></fieldset>
        </div>
        <div className="window-foot"><button className="btn btn-main w-full" disabled={!name.trim()}>{T('create_go')}</button></div>
      </form>
    </section>
  );
}
