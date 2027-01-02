// Little sounds for little moments (Milestone 3), synthesised with the Web
// Audio API so there are no audio files and no licences. Off by default; the
// Farm menu turns them on, and the choice is remembered on this device and save.
import { G, saveGame } from './state';

const KEY = 'hh-sound';
let ctx: AudioContext | null = null;

export function soundOn(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'on') return true;
    if (v === 'off') return false;
  } catch { /* private mode */ }
  return G.save.sound === true;
}

export function setSound(on: boolean) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* private mode */ }
  if (on) G.save.sound = true;
  else delete G.save.sound;
  void saveGame();
  if (on) play('coin');
}

function audio(): AudioContext | null {
  if (!soundOn()) return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(a: AudioContext, freq: number, dur: number, gain: number, type: OscillatorType = 'sine', at = 0, slideTo?: number) {
  const t = a.currentTime + at;
  const o = a.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(a: AudioContext, freq: number, dur: number, gain: number, type: BiquadFilterType = 'bandpass', at = 0) {
  const t = a.currentTime + at;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * (dur + 0.05)), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = a.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}

const SOUNDS: Record<string, (a: AudioContext) => void> = {
  harvest: (a) => { tone(a, 660, 0.12, 0.12, 'triangle'); tone(a, 880, 0.18, 0.12, 'triangle', 0.08); },
  coin: (a) => { tone(a, 1760, 0.1, 0.1, 'triangle'); tone(a, 2350, 0.16, 0.08, 'triangle', 0.06); },
  water: (a) => { for (let i = 0; i < 4; i++) tone(a, 900 + Math.random() * 500, 0.06, 0.05, 'sine', i * 0.05, 400); },
  hoe: (a) => noise(a, 350, 0.12, 0.25, 'lowpass'),
  heart: (a) => { tone(a, 784, 0.15, 0.1, 'sine'); tone(a, 1047, 0.25, 0.1, 'sine', 0.1); },
  kiss: (a) => { tone(a, 523, 0.4, 0.08, 'sine'); tone(a, 659, 0.4, 0.08, 'sine', 0.15); tone(a, 784, 0.7, 0.08, 'sine', 0.3); },
  plant: (a) => tone(a, 440, 0.08, 0.08, 'triangle', 0, 520),
  bite: (a) => { tone(a, 880, 0.08, 0.12, 'square'); tone(a, 1175, 0.1, 0.1, 'square', 0.07); },
  catch: (a) => { tone(a, 587, 0.1, 0.1, 'triangle'); tone(a, 880, 0.12, 0.1, 'triangle', 0.08); tone(a, 1175, 0.2, 0.12, 'triangle', 0.16); },
  cook: (a) => { noise(a, 1200, 0.14, 0.12, 'bandpass'); tone(a, 523, 0.12, 0.09, 'sine', 0.1); tone(a, 784, 0.18, 0.09, 'sine', 0.18); },
};

export function play(key: string): void {
  const a = audio();
  const fn = SOUNDS[key];
  if (a && fn) fn(a);
}
