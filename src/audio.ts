// Tiny WebAudio square-wave blips, so the game needs no sound files.
import type { Event } from './game';

export type Sound = Extract<Event, { type: 'sfx' }>['name'];

let context: AudioContext | undefined;
export type SoundMode = 'all' | 'effects' | 'off';
let mode: SoundMode = 'all';

export const soundMode = () => mode;
export function setSoundMode(value: SoundMode) { mode = value; }

/** The one shared context, woken if the phone put it to sleep. */
export function audioContext() {
  context ??= new AudioContext();
  if (context.state !== 'running') void context.resume();
  return context;
}

function notes(freqs: number[], gap: number, length: number, type: OscillatorType = 'square', volume = 0.04) {
  const ctx = context!;
  freqs.forEach((freq, i) => {
    const at = ctx.currentTime + i * gap;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + length + 0.02);
  });
}

const patterns: Record<Sound, () => void> = {
  step: () => notes([150], 0, 0.03, 'triangle', 0.03),
  bump: () => notes([90], 0, 0.07),
  push: () => notes([120, 100], 0.05, 0.08),
  puff: () => notes([900, 700, 500, 300], 0.04, 0.08, 'sawtooth'),
  jiggle: () => notes([200, 320, 200, 320, 500], 0.06, 0.07),
  place: () => notes([330, 165], 0.09, 0.12),
  hold: () => notes([660, 660, 990], 0.12, 0.14),
  item: () => notes([392, 523, 659, 784, 1047], 0.13, 0.3),
  secret: () => notes([784, 740, 622, 440, 415, 659, 831, 1047], 0.09, 0.12),
  zap: () => notes([1200, 80, 900, 60], 0.05, 0.08, 'sawtooth'),
  door: () => notes([262, 330], 0.06, 0.08, 'triangle', 0.06),
  open: () => notes([262, 330, 392, 523], 0.08, 0.14, 'triangle', 0.07),
  lint: () => notes([523, 784], 0.1, 0.2),
};

export function sfx(name: Sound) {
  if (mode === 'off') return;
  try {
    audioContext();
    patterns[name]();
  } catch {
    // Audio is optional.
  }
}
