import { useEffect, useMemo, useState } from 'react';
import { APRONS, asBody, BOY_LOOK, DEFAULT_LOOK, PARTS, SETS, SKINS, SOCKS, wear, type WearPart } from '../core/data/look';
import type { Look } from '../core/schema';
import { sfx } from '../audio/audio';
import { rt } from '../game/runtime';
import { pickName, useT, type Key } from '../i18n';
import { useDraftLook } from '../store/look';
import { Portrait } from './icons';
import { Chips, ColourPicker, hover } from './kit';
import { useLookThumb, type LookView } from './thumbs';

const TABS = {
  sets: [], face: ['eyeStyle', 'face'], hair: ['hair', 'clip'], clothes: ['top', 'bottom'], hat: ['hat'], extra: ['glasses', 'ears'], neck: ['neck', 'hands'], back: ['back'], feet: ['shoeStyle'],
} as const satisfies Record<string, readonly (keyof typeof PARTS)[]>;
type Tab = keyof typeof TABS;

/** Clothes are photographed on a plain model, so the pictures stay put while you try things on. */
const PLAIN: Look = { ...DEFAULT_LOOK, hat: 'none', apron: 'none', outfit: '#f6e6d6', outfit2: '#fffaf0' };

function Photo({ look, view, size = 82 }: { look: Look; view: LookView; size?: number }) {
  const url = useLookThumb(look, view);
  return <span className="mb-1 grid w-full place-items-center rounded-t-xl bg-[#fbeadd]" style={{ height: size }}>{url && <img src={url} alt="" width={size} height={size} draggable={false} />}</span>;
}
let soon: ReturnType<typeof setTimeout> | null = null;
/** Tries something on while the pointer is over it. */
const tryOn = (l: Look | null) => { if (soon) clearTimeout(soon); soon = setTimeout(() => useDraftLook.setState({ peek: l }), l ? 50 : 90); };
const Tile = ({ on, name, onClick, look, view, worn }: { on: boolean; name: string; onClick: () => void; look: Look; view: LookView; worn: Look }) => (
  <button type="button" aria-pressed={on} onClick={() => { tryOn(null); onClick(); }} {...hover(() => tryOn(worn), () => tryOn(null))} className={`grid w-full justify-items-center overflow-hidden rounded-2xl border-[3px] bg-white pb-1.5 text-center text-[14px] leading-tight ${on ? 'border-straw' : 'border-white'}`}><Photo look={look} view={view} />{name}</button>
);
function Dots({ label, colors, value, none, onPick, onHover }: { onHover: (c: string | null) => void; label: string; colors: string[]; value: string; none?: string; onPick: (c: string) => void }) {
  return <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">{colors.map((c) => c === 'none'
    ? <button type="button" key={c} className="chip !min-h-9 !px-3" aria-pressed={value === c} {...hover(() => onHover(c), () => onHover(null))} onClick={() => { sfx('tap'); onHover(null); onPick(c); }}>{none}</button>
    : <button type="button" key={c} aria-label={`${label} ${c}`} aria-pressed={value === c} className={`size-9 rounded-full border-[3px] ${value === c ? 'border-straw' : 'border-line'}`} style={{ background: c }} {...hover(() => onHover(c), () => onHover(null))} onClick={() => { sfx('tap'); onHover(null); onPick(c); }} />)}</div>;
}

const asBodyPhoto = (l: Look, b: Look['body']): Look => ({ ...(b === 'boy' ? BOY_LOOK : DEFAULT_LOOK), skin: l.skin, eyes: l.eyes, hairColor: l.hairColor, hat: 'none' });
/** Everything about how someone looks. Used when starting a bakery, in the wardrobe, and before visiting a friend. */
export function LookEditor({ look, onChange }: { look: Look; onChange: (l: Look) => void }) {
  const T = useT();
  const [tab, setTab] = useState<Tab>('sets');
  // Turn round to see what's on your back.
  const open = (t: Tab) => { setTab(t); rt.spin = t === 'back' ? Math.PI * 0.86 : 0; };
  const set = (p: Partial<Look>) => { tryOn(null); onChange({ ...look, ...p }); };
  const over = (f: (c: string) => Partial<Look>) => (c: string | null) => tryOn(c ? { ...look, ...f(c) } : null);
  const MODEL = useMemo<Look>(() => (look.body === 'boy' ? { ...PLAIN, body: 'boy', hair: 'curtain', bottom: 'trousers', bottomColor: '#b9a68f' } : PLAIN), [look.body]);
  useEffect(() => () => { if (soon) clearTimeout(soon); useDraftLook.setState({ peek: null }); }, []);
  const sets = [...SETS.filter((x) => (x.body ?? 'girl') === look.body), ...SETS.filter((x) => (x.body ?? 'girl') !== look.body)];
  const part = (p: WearPart) => (
    <section key={p.key} className="mt-3">
      <h3 className="mb-1.5 text-[17px]">{T(`look_${p.key}` as Key)}</h3>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2">{p.items.map((i) => (
        <li key={i.id}><Tile on={look[p.key] === i.id} name={pickName(i.name)} view={p.view} look={wear(MODEL, p.key, i.id)} worn={wear(look, p.key, i.id)} onClick={() => { sfx('pick'); onChange(wear(look, p.key, i.id)); }} /></li>
      ))}</ul>
      {p.color && (look[p.key] !== 'none' && look[p.key] !== 'bald') && <div className="card mt-2.5 !py-3"><p className="mb-1.5 font-medium">{T('look_colour')}</p>
        {p.palette ? <Dots label={T('look_colour')} colors={p.palette} value={look[p.color]} onHover={over((c) => ({ [p.color!]: c }))} onPick={(c) => set({ [p.color!]: c })} /> : null}
        <div className={p.palette ? 'mt-2' : ''}><ColourPicker label={T('look_colour')} value={look[p.color]} onHover={over((c) => ({ [p.color!]: c }))} onChange={(c) => c && set({ [p.color!]: c })} {...(p.palette ? { only: true } : {})} /></div></div>}
    </section>
  );
  return (
    <div>
      <div role="group" aria-label={T('look_body')} className="mb-3 grid grid-cols-2 gap-2.5">{(['girl', 'boy'] as const).map((b) => <button key={b} type="button" aria-pressed={look.body === b} className={`flex items-center justify-center gap-3 rounded-2xl border-[3px] bg-white py-1.5 pr-3 text-[18px] font-medium ${look.body === b ? 'border-straw' : 'border-white'}`} onClick={() => { sfx('sparkle'); tryOn(null); onChange(asBody(look, b)); }}><Portrait look={asBodyPhoto(look, b)} size={50} />{T(`body_${b}`)}</button>)}</div>
      <Chips wrap value={tab} onChange={open} items={(Object.keys(TABS) as Tab[]).map((id) => ({ id, label: T(`lk_${id}`) }))} />
      {tab === 'sets' && <><p className="mt-2 text-[15px] text-soft">{T('lk_sets_note')}</p><ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2">{sets.map((x) => {
        const on = Object.entries(x.wear).every(([k, v]) => look[k as keyof Look] === v);
        return <li key={x.id}><Tile on={on} name={pickName(x.name)} view="body" look={{ ...MODEL, ...x.wear }} worn={{ ...look, ...x.wear }} onClick={() => { sfx('sparkle'); set(x.wear); }} /></li>;
      })}</ul></>}
      {tab === 'face' && <section className="mt-3"><h3 className="mb-1.5 text-[17px]">{T('look_skin')}</h3><Dots label={T('look_skin')} colors={SKINS} value={look.skin} onHover={over((skin) => ({ skin }))} onPick={(skin) => set({ skin })} /></section>}
      {TABS[tab].map((k) => part(PARTS[k]))}
      {tab === 'clothes' && <>
        <div className="card mt-2.5 !py-3"><p className="mb-1.5 font-medium">{T('look_outfit2')}</p><ColourPicker label={T('look_outfit2')} value={look.outfit2} onHover={over((outfit2) => ({ outfit2 }))} onChange={(c) => c && set({ outfit2: c })} /></div>
        <div className="card mt-2.5 !py-3"><p className="mb-1.5 font-medium">{T('look_apron')}</p><Dots label={T('look_apron')} colors={APRONS} value={look.apron} onHover={over((apron) => ({ apron }))} none={T('apron_none')} onPick={(apron) => set({ apron })} /></div>
      </>}
      {tab === 'feet' && <div className="card mt-2.5 !py-3"><p className="mb-1.5 font-medium">{T('look_socks')}</p><Dots label={T('look_socks')} colors={SOCKS} value={look.socks} onHover={over((socks) => ({ socks }))} none={T('socks_none')} onPick={(socks) => set({ socks })} /></div>}
    </div>
  );
}
