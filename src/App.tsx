import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { startAudio } from './audio/audio';
import { attachKeyboard } from './game/input';
import { useT, t } from './i18n';
import { run, useGame } from './store/game';
import { useSettings } from './store/settings';
import { useUi } from './store/ui';
import { Hud, Toasts } from './ui/Hud';
import { EmoteWindow } from './ui/Emotes';
import { CreateCharacter, MainMenu } from './ui/Menu';
import { DisplayWindow, MachineWindow, OvenWindow, ResultWindow, StockWindow } from './ui/windows/Bake';
import { PrepWindow } from './ui/windows/Prep';
import { MoodWindow, WardrobeWindow } from './ui/windows/Style';
import { StudioWindow } from './ui/windows/Studio';
import { BuildBar } from './ui/windows/BuildBar';
import { ComputerWindow } from './ui/windows/Computer';
import { BookWindow, CreatorWindow } from './ui/windows/Recipes';
import { FurnishWindow, PaintWindow } from './ui/windows/Decor';
import { InventoryWindow } from './ui/windows/Stock';
import { ConfirmWindow, MarketWindow, OrdersWindow, ReportWindow } from './ui/windows/Shop';
import { HelpWindow, PauseWindow, SavesWindow, SettingsWindow } from './ui/windows/System';

const Game3D = lazy(() => import('./game/Game3D').then((m) => ({ default: m.Game3D })));
const TEST = import.meta.env.MODE === 'e2e';

class Guard extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  override componentDidCatch(error: Error) { console.error(error); }
  override render() { return this.state.error ? <Message title={t('crash_title')} body={t('crash_body')} detail={this.state.error.message} /> : this.props.children; }
}
const Message = ({ title, body, detail }: { title: string; body: string; detail?: string }) => (
  <div className="fixed inset-0 z-50 grid place-items-center bg-blush p-6"><div className="card max-w-md text-center"><h1 className="text-[26px]">{title}</h1><p className="mt-2">{body}</p>{detail && <p className="mt-2 text-[14px] text-soft select-text">{detail}</p>}<button className="btn btn-main mt-4" onClick={() => location.reload()}>{t('retry')}</button></div></div>
);
const webglWorks = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') ?? c.getContext('webgl')); } catch { return false; } };

function Windows() {
  const win = useUi((s) => s.win), playing = useGame((s) => !!s.game);
  if (!win) return null;
  switch (win.id) {
    case 'settings': return <SettingsWindow />;
    case 'help': return <HelpWindow />;
    case 'saves': return <SavesWindow />;
  }
  if (!playing) return null;
  const key = `${win.id}:${win.recipeId ?? ''}`;
  switch (win.id) {
    case 'prep': return <PrepWindow win={win} />;
    case 'oven': return <OvenWindow />;
    case 'machine': return <MachineWindow win={win} />;
    case 'decorate': return <StudioWindow win={win} />;
    case 'computer': return <ComputerWindow win={win} />;
    case 'build': return <BuildBar />;
    case 'wardrobe': return <WardrobeWindow />;
    case 'paint': return <PaintWindow />;
    case 'furnish': return <FurnishWindow />;
    case 'emote': return <EmoteWindow />;
    case 'mood': return <MoodWindow />;
    case 'result': return <ResultWindow win={win} />;
    case 'stock': return <StockWindow win={win} />;
    case 'display': return <DisplayWindow win={win} />;
    case 'orders': return <OrdersWindow />;
    case 'inventory': return <InventoryWindow />;
    case 'market': return <MarketWindow />;
    case 'book': return <BookWindow key={key} win={win} />;
    case 'creator': return <CreatorWindow key={key} win={win} />;
    case 'report': return <ReportWindow />;
    case 'pause': return <PauseWindow />;
    case 'bin': case 'close': return <ConfirmWindow win={win} />;
  }
}

function Loading({ show }: { show: boolean }) {
  const T = useT();
  return <div className={`fixed inset-0 z-50 grid place-content-center justify-items-center gap-4 bg-blush transition-opacity duration-500 ${show ? '' : 'pointer-events-none opacity-0'}`} aria-hidden={!show}><h1 className="logo text-[64px]">Little Oven</h1><p>{T('loading')}</p></div>;
}

export function App() {
  useT();
  const screen = useUi((s) => s.screen), game = useGame((s) => s.game);
  const [ready, setReady] = useState(false), [supported] = useState(webglWorks);
  useEffect(() => {
    document.documentElement.lang = useSettings.getState().lang;
    const wake = () => startAudio();
    window.addEventListener('pointerdown', wake); window.addEventListener('keydown', wake);
    const off = attachKeyboard();
    // First-day hints end once someone has served a few people and tried a recipe, or on day three.
    const done = useGame.subscribe(({ game: g }) => { if (g && !g.tutorialDone && g.day >= 3) run('finishTutorial', {}, true); });
    return () => { window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake); off(); done(); };
  }, []);
  if (!supported) return <Message title={t('no_webgl_title')} body={t('no_webgl_body')} />;
  return (
    <Guard>
      <Suspense fallback={null}><Game3D onReady={() => setTimeout(() => setReady(true), 250)} frameloop={TEST && location.search.includes('manual') ? 'never' : 'always'} /></Suspense>
      {screen === 'menu' && <MainMenu />}
      {screen === 'create' && <CreateCharacter />}
      {screen === 'play' && game && <Hud />}
      <Windows />
      <Toasts />
      <Loading show={!ready} />
    </Guard>
  );
}
