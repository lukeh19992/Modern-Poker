/**
 * Sound effects synthesised with the Web Audio API (no audio files to load).
 * Browsers only allow audio after a tap or click, so the context is created
 * lazily and resumed from user input.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
let noiseBuf: AudioBuffer | null = null;

export function setSoundEnabled(on: boolean): void {
  enabled = on;
  if (master) master.gain.value = on ? 0.55 : 0;
}

/** Call from a click/tap handler. */
export function unlockAudio(): void {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = enabled ? 0.55 : 0;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch {
    ctx = null;
  }
}

function ready(): AudioContext | null {
  if (!ctx || !master || !enabled || ctx.state !== 'running') return null;
  return ctx;
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; gain?: number; at?: number; slide?: number; attack?: number } = {}): void {
  const c = ready();
  if (!c || !master) return;
  const t0 = c.currentTime + (opts.at ?? 0);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * opts.slide), t0 + dur);
  const peak = opts.gain ?? 0.25;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + (opts.attack ?? 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(dur: number, opts: { at?: number; gain?: number; filter?: BiquadFilterType; freq?: number; endFreq?: number; q?: number } = {}): void {
  const c = ready();
  if (!c || !master || !noiseBuf) return;
  const t0 = c.currentTime + (opts.at ?? 0);
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = opts.filter ?? 'bandpass';
  f.frequency.setValueAtTime(opts.freq ?? 1200, t0);
  if (opts.endFreq) f.frequency.exponentialRampToValueAtTime(opts.endFreq, t0 + dur);
  f.Q.value = opts.q ?? 1;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.3, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t0, Math.random() * 0.5);
  src.stop(t0 + dur + 0.05);
}

export const sfx = {
  click: () => tone(660, 0.07, { type: 'triangle', gain: 0.18 }),
  deal: () => noise(0.09, { freq: 2600, q: 0.8, gain: 0.22 }),
  check: () => {
    tone(220, 0.06, { type: 'square', gain: 0.06 });
    tone(180, 0.08, { type: 'triangle', gain: 0.18, at: 0.05 });
  },
  chips: () => {
    for (let i = 0; i < 3; i++) tone(2200 + Math.random() * 900, 0.05, { type: 'sine', gain: 0.12, at: i * 0.045 });
  },
  fold: () => noise(0.22, { freq: 900, endFreq: 300, gain: 0.15 }),
  allIn: () => {
    tone(196, 0.25, { type: 'sawtooth', gain: 0.08 });
    tone(294, 0.35, { type: 'triangle', gain: 0.18, at: 0.08 });
    tone(392, 0.45, { type: 'triangle', gain: 0.18, at: 0.16 });
  },
  yourTurn: () => {
    tone(784, 0.12, { type: 'sine', gain: 0.16 });
    tone(1046, 0.18, { type: 'sine', gain: 0.16, at: 0.1 });
  },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, { type: 'triangle', gain: 0.2, at: i * 0.09 })),
  lose: () => [392, 349, 294].forEach((f, i) => tone(f, 0.25, { type: 'triangle', gain: 0.14, at: i * 0.13 })),
  error: () => tone(180, 0.15, { type: 'square', gain: 0.07 }),
  levelUp: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.3, { type: 'square', gain: 0.07, at: i * 0.08 })),
  coin: () => {
    tone(988, 0.08, { type: 'square', gain: 0.07 });
    tone(1318, 0.25, { type: 'square', gain: 0.07, at: 0.07 });
  },
  chest: () => {
    noise(0.3, { freq: 400, filter: 'lowpass', gain: 0.3 });
    [659, 880, 1175].forEach((f, i) => tone(f, 0.3, { type: 'triangle', gain: 0.15, at: 0.15 + i * 0.08 }));
  },
  power: (id: string) => {
    switch (id) {
      case 'fire':
        noise(0.7, { freq: 300, endFreq: 2400, filter: 'bandpass', q: 0.7, gain: 0.35 });
        tone(110, 0.6, { type: 'sawtooth', gain: 0.06, slide: 2 });
        break;
      case 'earthquake':
        noise(1.0, { freq: 120, filter: 'lowpass', gain: 0.6 });
        tone(55, 0.9, { type: 'sine', gain: 0.35, slide: 0.7 });
        break;
      case 'tide':
        for (let i = 0; i < 5; i++) tone(500 + Math.random() * 500, 0.12, { type: 'sine', gain: 0.12, at: i * 0.06, slide: 1.8 });
        noise(0.5, { freq: 800, filter: 'lowpass', gain: 0.15 });
        break;
      case 'gust':
        noise(0.6, { freq: 600, endFreq: 3000, filter: 'bandpass', q: 2, gain: 0.3 });
        break;
      case 'shield':
        [880, 1320, 1760].forEach((f, i) => tone(f, 0.4, { type: 'sine', gain: 0.1, at: i * 0.05 }));
        break;
      case 'blocked':
        tone(1200, 0.08, { type: 'square', gain: 0.08 });
        noise(0.25, { freq: 3000, gain: 0.2 });
        break;
      case 'swapHands':
        tone(300, 0.3, { type: 'triangle', gain: 0.15, slide: 3 });
        tone(900, 0.3, { type: 'triangle', gain: 0.15, at: 0.2, slide: 0.33 });
        break;
      case 'mulliganCurse':
        tone(220, 0.6, { type: 'sawtooth', gain: 0.07, slide: 0.5 });
        tone(233, 0.6, { type: 'sawtooth', gain: 0.07, slide: 0.5 });
        break;
      case 'xray':
        tone(1500, 0.5, { type: 'sine', gain: 0.1, slide: 0.6 });
        tone(1520, 0.5, { type: 'sine', gain: 0.08, slide: 0.6 });
        break;
      case 'luckyStreak':
        [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.18, { type: 'sine', gain: 0.12, at: i * 0.06 }));
        break;
      default:
        tone(700, 0.2, { type: 'triangle', gain: 0.15 });
    }
  },
};
