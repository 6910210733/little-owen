import { useEffect, useState, type ReactNode } from 'react';
import { decodeSave, encodeSave } from '../../core/save';
import { sfx } from '../../audio/audio';
import { localSaves, SLOTS, type SaveInfo } from '../../persistence/saves';
import { errorText, useT, type Key } from '../../i18n';
import { enter, save, useGame } from '../../store/game';
import { useSettings, type CameraMode, type Graphics, type Lang } from '../../store/settings';
import { isHost, isOnline } from '../../store/net';
import { leaveRoom } from '../../net/client';
import { useUi } from '../../store/ui';
import { Icon } from '../icons';
import { Chips, copyText, FillButton, Money, ShopNameForm, Slider, Window } from '../kit';

export function PauseWindow() {
  const T = useT();
  const { savedAt } = useGame();
  const open = useUi.getState().open;
  const [busy, setBusy] = useState(false);
  const saveNow = async () => { setBusy(true); if (await save()) { sfx('good'); useUi.getState().toast(T('toast_saved'), 'good'); } setBusy(false); };
  const quit = async () => { if (!isHost()) { await leaveRoom(); return; } setBusy(true); if (isOnline()) await leaveRoom(); const ok = await save(); setBusy(false); if (ok) { useGame.setState({ game: null }); useUi.setState({ screen: 'menu', win: null, focus: null }); } };
  return (
    <Window title={T('pause_title')}>
      <div className="grid gap-3">
        <button className="btn btn-main" onClick={() => { sfx('close'); open(null); }}>{T('pause_resume')}</button>
        <ShopNameForm />
        <div className="grid grid-cols-2 gap-3"><FillButton className="col-span-2" /><button className="btn" onClick={() => open({ id: 'wardrobe' })}>{T('app_dress')}</button><button className="btn" onClick={() => open({ id: 'mood' })}>{T('app_mood')}</button></div>
        <button className="btn" disabled={busy} onClick={() => void saveNow()}>{T('pause_save')}</button>
        <button className="btn btn-mint" onClick={() => open({ id: 'computer', app: 'online' })}>{T('net_title')}</button>
        {isHost() && !isOnline() && <button className="btn" onClick={() => open({ id: 'saves', back: 'pause' })}>{T('pause_saves')}</button>}
        <button className="btn" onClick={() => open({ id: 'settings', back: 'pause' })}>{T('menu_settings')}</button>
        <button className="btn" onClick={() => open({ id: 'help', back: 'pause' })}>{T('menu_help')}</button>
        <button className="btn" disabled={busy} onClick={() => void quit()}>{T('pause_quit')}</button>
      </div>
      <p className="mt-4 text-center text-[15px] text-soft">{savedAt ? T('pause_saved_at', { time: new Date(savedAt).toLocaleTimeString(useSettings.getState().lang === 'th' ? 'th-TH' : 'en-GB', { hour: '2-digit', minute: '2-digit' }) }) : T('pause_unsaved')}</p>
    </Window>
  );
}
const goBack = () => { const b = useUi.getState().win?.back; return b ? () => useUi.getState().open({ id: b }) : undefined; };

export function SavesWindow({ onNew }: { onNew?: (slot: number) => void }) {
  const T = useT();
  const { game, slot } = useGame();
  const [list, setList] = useState<SaveInfo[] | null>(null), [blocked, setBlocked] = useState(false), [ask, setAsk] = useState(''), [code, setCode] = useState(''), [shown, setShown] = useState('');
  const toast = useUi.getState().toast;
  const refresh = () => localSaves.list().then(setList).catch(() => { setList([]); setBlocked(true); });
  useEffect(() => { void refresh(); }, []);
  const load = async (n: number) => {
    if (game) await save();
    const r = await localSaves.read(n).catch(() => ({ error: 'save_unreadable' }));
    if ('error' in r) { toast(errorText(r.error), 'bad'); return; }
    if (r.recovered) toast(T('toast_recovered'), 'info');
    enter(r.state, n);
  };
  const sure = (key: string, go: () => void) => { if (ask === key) { setAsk(''); go(); } else { sfx('tap'); setAsk(key); } };
  const openCode = () => {
    const r = decodeSave(code);
    if (!r.ok) { toast(errorText(r.error), 'bad'); sfx('bad'); return; }
    const free = SLOTS.find((n) => !list?.some((x) => x.slot === n)) ?? slot;
    enter(r.state, free);
    void save();
  };
  const copy = async () => { const c = encodeSave(game!); if (await copyText(c)) toast(T('toast_copied'), 'good'); else { setShown(c); toast(T('toast_copy_failed'), 'info'); } };
  return (
    <Window title={T(onNew ? 'sv_pick_new' : 'sv_title')} onBack={onNew ? () => useUi.getState().open(null) : goBack()}>
      {blocked && <p className="card mb-3 !bg-blush">{T('sv_blocked')}</p>}
      <ul className="grid gap-3">
        {SLOTS.map((n) => {
          const r = list?.find((x) => x.slot === n), here = !!game && slot === n;
          return (
            <li key={n} className="card">
              <div className="flex items-center justify-between gap-3"><div><p className="font-medium">{r ? T('menu_day', { name: r.name, day: r.day }) : T('sv_slot', { n })}</p><p className="text-[15px] text-soft">{r ? new Date(r.savedAt).toLocaleString(useSettings.getState().lang === 'th' ? 'th-TH' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : T('sv_empty')}{here && ` · ${T('sv_now')}`}</p></div>{r && <Money n={r.coins} />}</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {onNew ? <button className="btn btn-small btn-main" onClick={() => (r ? sure(`n${n}`, () => onNew(n)) : onNew(n))}>{ask === `n${n}` ? T('sv_replace') : T('sv_new')}</button> : <>
                  {r && !here && <button className="btn btn-small btn-main" onClick={() => void load(n)}>{T('sv_load')}</button>}
                  {game && !here && <button className="btn btn-small" onClick={() => { const go = () => { useGame.setState({ slot: n }); void save().then(refresh); sfx('good'); }; if (r) sure(`s${n}`, go); else go(); }}>{ask === `s${n}` ? T('sv_replace') : T('sv_here')}</button>}
                  {r && !here && <button className="btn btn-small" onClick={() => sure(`d${n}`, () => { void localSaves.remove(n).then(refresh); })}>{ask === `d${n}` ? T('sv_sure') : T('sv_delete')}</button>}
                </>}
              </div>
            </li>
          );
        })}
      </ul>
      {!onNew && <>
        <h3 className="mt-5 text-[18px]">{T('sv_code')}</h3>
        {game && <button className="btn mt-2" onClick={() => void copy()}>{T('sv_copy')}</button>}
        {shown && <textarea readOnly className="field mt-2 text-[14px]" rows={3} value={shown} onFocus={(e) => e.target.select()} />}
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); openCode(); }}><input id="save-code" className="field flex-1" aria-label={T('sv_paste')} placeholder={T('sv_paste')} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" /><button className="btn" disabled={!code.trim()}>{T('sv_import')}</button></form>
      </>}
    </Window>
  );
}

export function SettingsWindow() {
  const T = useT();
  const s = useSettings();
  const Row = ({ label, children }: { label: string; children: ReactNode }) => <div className="border-b border-line py-3 last:border-0"><p className="font-medium">{label}</p>{children}</div>;
  const row = (label: Key, children: ReactNode) => Row({ label: T(label), children });
  return (
    <Window title={T('set_title')} onBack={goBack()}>
      <div className="card !py-1">
        {row('set_lang', <Chips<Lang> value={s.lang} onChange={(lang) => { document.documentElement.lang = lang; s.set({ lang }); }} items={[{ id: 'th', label: 'ภาษาไทย' }, { id: 'en', label: 'English' }]} />)}
        {row('set_cam', <><Chips<CameraMode> value={s.camera} onChange={(camera) => s.set({ camera })} items={(['follow', 'first', 'cosy'] as const).map((c) => ({ id: c, label: T(`cam_${c}`) }))} /><div className="mt-1 flex flex-wrap gap-2"><button className="chip !bg-cream aria-pressed:!bg-mintdeep" aria-pressed={s.mouseLook} onClick={() => s.set({ mouseLook: !s.mouseLook })}>{s.mouseLook && <Icon id="check" size={16} />}{T('set_mouse')}</button><button className="chip !bg-cream aria-pressed:!bg-mintdeep" aria-pressed={s.invertY} onClick={() => s.set({ invertY: !s.invertY })}>{s.invertY && <Icon id="check" size={16} />}{T('set_invert')}</button></div><p className="mt-1 text-[15px]">{T('set_sens')}</p><Slider label={T('set_sens')} min={0.4} max={2} step={0.1} value={s.sensitivity} onChange={(sensitivity) => s.set({ sensitivity })} /></>)}
        {row('set_gfx', <Chips<Graphics> value={s.graphics} onChange={(graphics) => s.set({ graphics })} items={(['auto', 'low', 'medium', 'high'] as const).map((g) => ({ id: g, label: T(`gfx_${g}`) }))} />)}
      </div>
      <div className="card mt-3">
        {(['master', 'music', 'sfx'] as const).map((k) => <div key={k}><p>{T(`set_${k}`)}</p><Slider label={T(`set_${k}`)} min={0} max={1} step={0.05} value={s[k]} onChange={(v) => { s.set({ [k]: v }); if (k !== 'music') sfx('tap'); }} /></div>)}
        <button className="chip mt-2 !bg-cream aria-pressed:!bg-straw" aria-pressed={s.muted} onClick={() => s.set({ muted: !s.muted })}>{s.muted && <Icon id="check" size={16} />}{T('set_mute')}</button><button className="chip mt-2 ml-2 !bg-cream aria-pressed:!bg-mintdeep" aria-pressed={s.doorBell} onClick={() => { s.set({ doorBell: !s.doorBell }); if (!s.doorBell) sfx('doorbell'); }}>{s.doorBell && <Icon id="check" size={16} />}{T('set_bell')}</button>
      </div>
    </Window>
  );
}

export function HelpWindow() {
  const T = useT();
  const keys: [string, Key][] = [['WASD', 'key_move'], ['Shift', 'key_run'], ['Space', 'key_jump'], ['E', 'key_use'], [T('key_mouse'), 'key_look'], ['V', 'key_first'], [T('key_wheel'), 'key_zoom'], ['I', 'key_storage'], ['B', 'key_recipes'], ['O', 'key_orders'], ['G', 'key_emote'], ['1–0', 'key_emote_quick'], ['C', 'key_camera'], ['T', 'key_chat'], ['Esc', 'key_menu']];
  return (
    <Window title={T('help_title')} onBack={goBack()}>
      <div className="grid gap-3">{(['help_1', 'help_2', 'help_3', 'help_5', 'help_4'] as const).map((k) => <p key={k}>{T(k)}</p>)}</div>
      <dl className="card mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5">{keys.map(([k, v]) => <div key={v} className="flex items-center justify-between gap-2"><dt>{T(v)}</dt><dd><kbd className="rounded-lg bg-butter px-2.5 py-1 font-body font-medium">{k}</kbd></dd></div>)}</dl>
      <p className="mt-4">{T('help_touch')}</p>
    </Window>
  );
}
