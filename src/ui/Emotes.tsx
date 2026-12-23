import { useEffect, type CSSProperties } from 'react';
import { EMOTES, type Emote, type Fx } from '../game/emotes';
import { playEmote } from '../game/runtime';
import { sfx } from '../audio/audio';
import { pickName, useT } from '../i18n';
import { useMyLook } from '../store/look';
import { useUi } from '../store/ui';
import { Icon } from './icons';
import { usePoseThumb } from './thumbs';

const ART: Record<Fx, React.ReactNode> = {
  hearts: <path d="M12 20.5 4.2 12.6C.6 8.7 6 2.5 12 7.4c6-4.9 11.4 1.3 7.8 5.2z" fill="#ee4f74" />,
  notes: <path d="M9 17.5V5.5l10-2v12M9 17.5a3 2.4 0 1 1-6 0 3 2.4 0 0 1 6 0zm10-2a3 2.4 0 1 1-6 0 3 2.4 0 0 1 6 0z" fill="#8a63b8" stroke="#8a63b8" strokeWidth="1.6" strokeLinejoin="round" />,
  tears: <path d="M12 3c4 5.4 6 8.6 6 11.500a6 6 0 0 1-12 0C6 11.6 8 8.4 12 3z" fill="#7fb8e6" />,
  zzz: <path d="M6 5h12L6 19h12" stroke="#5b6fc4" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
  sparks: <path d="m12 2 2.4 7.6 7.6 2.4-7.6 2.400L12 22l-2.4-7.600L2 12l7.6-2.400z" fill="#f5b83d" />,
  steam: <path d="M5 13c3-5 5 1 8-3s3-5 6-3M4 19c3-5 6 1 9-3s4-4 7-2" stroke="#cf4562" strokeWidth="2.8" strokeLinecap="round" fill="none" />,
  dots: <><circle cx="5" cy="12" r="2.6" fill="#835c48" /><circle cx="12" cy="12" r="2.6" fill="#835c48" /><circle cx="19" cy="12" r="2.6" fill="#835c48" /></>,
};
/** What floats above someone's head while they do it. */
export function EmoteBubble({ e }: { e: Emote }) {
  return (
    <div className="relative grid place-items-center">
      <span className="pop relative z-10 rounded-[18px] bg-vanilla px-4 py-1 text-[20px] font-medium whitespace-nowrap shadow-[0_3px_0_#e6cbae]">{pickName(e.say)}</span>
      {e.fx && [0, 1, 2, 3, 4, 5].map((i) => <svg key={i} viewBox="0 0 24 24" aria-hidden="true" className="float absolute bottom-0" style={{ width: 20 + (i % 3) * 7, '--x': `${(i - 2.5) * 26}px`, '--t': `${(i % 2 ? 1 : -1) * 14}deg`, animationDelay: `${(i * 0.37) % 1.5}s` } as CSSProperties}>{ART[e.fx!]}</svg>)}
    </div>
  );
}

function Tile({ e, n }: { e: Emote; n: number }) {
  const look = useMyLook(), url = usePoseThumb(look, e.id, e.at), touch = useUi((u) => u.touch);
  return (
    <button className="relative grid w-full justify-items-center overflow-hidden rounded-2xl bg-white pb-1.5 text-center leading-tight transition hover:-translate-y-0.5 hover:bg-[#fff8ec]" onClick={() => pickEmote(e)}>
      <span className="flex h-[96px] w-full justify-center overflow-hidden bg-[#fbeadd] short:h-[72px]">{url && <img src={url} alt="" className="size-[96px] flex-none short:size-[72px]" draggable={false} />}</span>
      <span className="mt-1 font-medium">{pickName(e.name)}</span>
      {!touch && n < 10 && <kbd className="absolute top-1.5 left-1.5 grid size-6 place-items-center rounded-lg bg-butter font-body text-[14px]">{(n + 1) % 10}</kbd>}
    </button>
  );
}
export function pickEmote(e: Emote) {
  sfx(e.fx === 'hearts' ? 'sparkle' : e.face === 'sad' || e.face === 'angry' ? 'bad' : 'good');
  if (useUi.getState().win?.id === 'emote') useUi.getState().open(null);
  playEmote(e.id);
}

/** All the gestures, as pictures of you doing them. The shop carries on behind. */
export function EmoteWindow() {
  const T = useT();
  useEffect(() => { sfx('open'); }, []);
  return (
    <section role="dialog" aria-label={T('emote')} className="pop fixed inset-x-3 bottom-3 z-30 mx-auto flex max-h-[calc(var(--vh)*72)] max-w-[980px] flex-col rounded-[26px] bg-cream/95 p-3 shadow-[0_18px_50px_rgb(120_60_40/.28)] short:max-h-[calc(var(--vh)*88)]" style={{ marginBottom: 'var(--in-b)' }}>
      <header className="flex items-center gap-3 px-1 pb-2"><h2 className="flex-1 text-[21px]">{T('emote_title')}</h2><button className="round" aria-label={T('close')} onClick={() => { sfx('close'); useUi.getState().open(null); }}><Icon id="close" /></button></header>
      <ul className="grid min-h-0 grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2 overflow-y-auto overscroll-contain" style={{ touchAction: 'pan-x pan-y' }}>{EMOTES.map((e, n) => <li key={e.id}><Tile e={e} n={n} /></li>)}</ul>
    </section>
  );
}
