import { useSettings } from '../store/settings';

/** Every sound is synthesised here, so there are no audio files to license or load. */
export type Sfx = 'tap' | 'open' | 'close' | 'pour' | 'mix' | 'good' | 'great' | 'bad' | 'ding' | 'coin' | 'step' | 'jump' | 'pick' | 'put' | 'bell' | 'splat' | 'sparkle' | 'alarm' | 'doorbell' | 'tick' | 'ovenopen' | 'ovenshut' | 'sizzle' | 'motor' | 'fridge';

let ctx: AudioContext | null = null;
let master: GainNode, musicBus: GainNode, sfxBus: GainNode;
let timer: ReturnType<typeof setInterval> | null = null;

function volumes() {
  if (!ctx) return;
  const s = useSettings.getState();
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(s.muted ? 0 : s.master, t, 0.05);
  musicBus.gain.setTargetAtTime(s.music * 0.5, t, 0.05);
  sfxBus.gain.setTargetAtTime(s.sfx * 0.7, t, 0.05);
}

/** Browsers only allow sound after a tap or key press, so this is called from the first one. */
export function startAudio() {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return; }
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); musicBus = ctx.createGain(); sfxBus = ctx.createGain();
  master.gain.value = 0;
  musicBus.connect(master); sfxBus.connect(master); master.connect(ctx.destination);
  volumes();
  useSettings.subscribe(volumes);
  document.addEventListener('visibilitychange', () => { if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume()); });
  music();
}

function tone(freq: number, dur: number, o: { type?: OscillatorType; vol?: number; at?: number; to?: number; bus?: GainNode; attack?: number } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + (o.at ?? 0);
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, t + (o.attack ?? 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(o.bus ?? sfxBus);
  osc.start(t); osc.stop(t + dur + 0.02);
}
let noiseBuffer: AudioBuffer | null = null;
function noise(dur: number, freq: number, vol: number, at = 0, q = 1) {
  if (!ctx) return;
  if (!noiseBuffer) { noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuffer; src.loop = true;
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(sfxBus);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
}

export function sfx(id: Sfx, loud = 1) {
  if (!ctx) return;
  switch (id) {
    case 'tap': tone(620, 0.07, { vol: 0.12, to: 760 }); break;
    case 'open': tone(420, 0.12, { vol: 0.13, to: 640 }); tone(640, 0.14, { vol: 0.09, at: 0.06, to: 860 }); break;
    case 'close': tone(620, 0.12, { vol: 0.1, to: 400 }); break;
    case 'pour': noise(0.12, 2600 + Math.random() * 900, 0.07, 0, 0.8); break;
    case 'mix': noise(0.09, 700 + Math.random() * 300, 0.12, 0, 1.4); break;
    case 'good': tone(660, 0.14, { vol: 0.16 }); tone(880, 0.2, { vol: 0.16, at: 0.08 }); break;
    case 'great': [660, 830, 990, 1320].forEach((f, i) => tone(f, 0.26, { vol: 0.15, at: i * 0.07, type: 'triangle' })); break;
    case 'bad': tone(300, 0.2, { vol: 0.15, to: 200, type: 'triangle' }); break;
    case 'ding': tone(1568, 0.9, { vol: 0.2 }); tone(2093, 0.7, { vol: 0.09 }); tone(1568, 0.9, { vol: 0.18, at: 0.22 }); break;
    case 'alarm': [0, 0.16, 0.32].forEach((at) => tone(988, 0.1, { vol: 0.13, at, type: 'triangle' })); break;
    case 'coin': tone(988, 0.08, { vol: 0.13, type: 'triangle' }); tone(1319, 0.28, { vol: 0.15, at: 0.07, type: 'triangle' }); break;
    case 'step': noise(0.05, 420 + Math.random() * 160, 0.07, 0, 1.2); break;
    case 'jump': tone(320, 0.16, { vol: 0.12, to: 620 }); break;
    case 'pick': tone(440, 0.09, { vol: 0.13, to: 700 }); break;
    case 'put': tone(260, 0.1, { vol: 0.17, to: 180 }); noise(0.05, 900, 0.07); break;
    // A little brass bell on a spring: a few quick strikes, each with its shimmer, dying away.
    case 'doorbell': ([[0, 1, 2349], [0.11, 0.75, 2637], [0.24, 0.6, 2349], [0.4, 0.36, 2637], [0.6, 0.2, 2349]] as const).forEach(([at, v, f]) => { tone(f, 0.95, { vol: 0.17 * v * loud, at, attack: 0.003 }); tone(f * 2.41, 0.4, { vol: 0.06 * v * loud, at, attack: 0.002 }); tone(f * 0.5, 0.5, { vol: 0.045 * v * loud, at }); }); break;
    case 'bell': tone(1319, 0.8, { vol: 0.13 }); tone(1047, 1, { vol: 0.11, at: 0.14 }); break;
    case 'tick': tone(1900, 0.03, { vol: 0.07, type: 'triangle', to: 1300 }); noise(0.02, 3200, 0.05); break;
    case 'ovenopen': noise(0.22, 520, 0.11, 0, 0.9); tone(170, 0.24, { vol: 0.1, to: 95 }); tone(120, 0.12, { vol: 0.16, at: 0.24, to: 70 }); break;
    case 'sizzle': for (let i = 0; i < 7; i++) noise(0.16, 4200 + Math.random() * 2600, 0.05 * (1 - i / 9), i * 0.09, 0.6); break;
    case 'motor': tone(96, 0.9, { vol: 0.09, to: 150 }); noise(0.7, 420, 0.06, 0.08, 1.2); break;
    case 'fridge': noise(0.16, 900, 0.09, 0, 0.7); tone(320, 0.12, { vol: 0.07, to: 210 }); break;
    case 'ovenshut': noise(0.13, 700, 0.09, 0, 0.9); tone(150, 0.16, { vol: 0.2, at: 0.13, to: 62 }); noise(0.05, 1500, 0.09, 0.13); break;
    case 'splat': noise(0.08, 500, 0.16, 0, 0.8); tone(240, 0.07, { vol: 0.12, to: 150 }); break;
    case 'sparkle': [1319, 1568, 2093, 2637].forEach((f, i) => tone(f, 0.22, { vol: 0.07, at: i * 0.05 })); break;
  }
}

/** A gentle music-box waltz that writes itself from a few chords. */
function music() {
  const chords = [[60, 64, 67, 71], [57, 60, 64, 67], [65, 69, 72, 76], [55, 59, 62, 65], [64, 67, 71, 74], [57, 60, 64, 69], [62, 65, 69, 72], [55, 59, 62, 67]];
  const hz = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
  const beat = 0.46;
  let bar = 0, next = ctx!.currentTime + 0.4, last = 76;
  timer ??= setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.1;
    while (next < ctx.currentTime + 1.2) {
      const c = chords[bar % chords.length]!;
      const at = next - ctx.currentTime;
      const rest = bar % 16 > 13;
      tone(hz(c[0]! - 12), 1.4, { vol: 0.16, at, bus: musicBus, attack: 0.03 });
      [1, 2].forEach((b) => [c[1]!, c[2]!].forEach((n) => tone(hz(n), 0.5, { vol: 0.045, at: at + b * beat, bus: musicBus, type: 'triangle' })));
      if (!rest) for (let b = 0; b < 3; b++) {
        if (Math.random() < 0.25) continue;
        const pool = c.map((n) => n + 12).concat(c.map((n) => n + 24)).filter((n) => Math.abs(n - last) < 8 && n > 70 && n < 90);
        last = pool[Math.floor(Math.random() * pool.length)] ?? c[2]! + 12;
        tone(hz(last), 1.1, { vol: 0.1, at: at + b * beat, bus: musicBus });
        tone(hz(last) * 2, 0.5, { vol: 0.022, at: at + b * beat, bus: musicBus });
      }
      next += beat * 3;
      bar++;
    }
  }, 250);
}
