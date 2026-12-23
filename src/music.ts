// Plays tune.ts on square waves, a little ahead of time so it never stutters.
import { audioContext, soundMode } from './audio';
import { notesAt, STEP_SECONDS, type Note } from './tune';

type Progress = () => { layers: number; booted: boolean };

let timer: number | undefined;
/** Everything musical goes through here, so unplugging it silences notes already queued. */
let out: GainNode | undefined;
let next = 0;
let step = 0;
let pulse: PeriodicWave | undefined;
let hiss: AudioBuffer | undefined;

/** A 25% pulse wave: the thin, reedy lead of old consoles. */
function pulseWave(ctx: AudioContext) {
  const real = new Float32Array(32);
  const imag = new Float32Array(32);
  for (let n = 1; n < 32; n++) {
    real[n] = Math.sin(Math.PI * n * 0.5) / n;
    imag[n] = (1 - Math.cos(Math.PI * n * 0.5)) / n;
  }
  return ctx.createPeriodicWave(real, imag);
}

function noiseBuffer(ctx: AudioContext) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function render(ctx: AudioContext, note: Note, at: number) {
  const gain = ctx.createGain();
  const shape = (volume: number, length: number) => {
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  };
  gain.connect(out!);
  const length = note.steps * STEP_SECONDS;

  if (note.voice === 'snare' || note.voice === 'bell') {
    const source = ctx.createBufferSource();
    source.buffer = hiss!;
    const filter = ctx.createBiquadFilter();
    const bell = note.voice === 'bell';
    filter.type = bell ? 'bandpass' : 'highpass';
    filter.frequency.value = bell ? 7000 : 1800;
    filter.Q.value = bell ? 6 : 0.7;
    // Sleigh bells are two quick shakes.
    shape(bell ? 0.02 : 0.015, bell ? 0.07 : 0.1);
    if (bell) {
      gain.gain.setValueAtTime(0.012, at + 0.075);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
    }
    source.connect(filter).connect(gain);
    source.start(at);
    source.stop(at + 0.16);
    return;
  }

  const osc = ctx.createOscillator();
  const freq = 440 * 2 ** ((note.midi - 69) / 12);
  osc.frequency.setValueAtTime(freq, at);
  osc.detune.value = note.cents;
  if (note.voice === 'kick') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, at);
    osc.frequency.exponentialRampToValueAtTime(45, at + 0.12);
    shape(0.07, 0.14);
  } else {
    if (note.voice === 'lead') osc.setPeriodicWave(pulse!);
    else osc.type = note.voice === 'harmony' ? 'triangle' : 'square';
    const volume = { lead: 0.03, shine: 0.008, bass: 0.016, harmony: 0.018 }[note.voice];
    shape(volume, Math.max(0.12, length * 0.95));
  }
  osc.connect(gain);
  osc.start(at);
  osc.stop(at + Math.max(0.16, length) + 0.02);
}

function unplug() {
  out?.disconnect();
  out = undefined;
}

export function startMusic(progress: Progress) {
  stopMusic();
  step = 0;
  next = 0;
  const tick = () => {
    if (soundMode() !== 'all' || document.hidden) return unplug();
    try {
      const ctx = audioContext();
      // Phones pause audio after a call or the microphone; keep asking for it back.
      if (ctx.state !== 'running') return;
      pulse ??= pulseWave(ctx);
      hiss ??= noiseBuffer(ctx);
      if (!out) {
        out = ctx.createGain();
        out.connect(ctx.destination);
      }
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
      const { layers, booted } = progress();
      for (; next < ctx.currentTime + 0.3; next += STEP_SECONDS) {
        for (const note of notesAt(step, layers, booted)) render(ctx, note, next);
        step++;
      }
    } catch {
      // Audio is optional.
      stopMusic();
    }
  };
  timer = window.setInterval(tick, 80);
}

export function stopMusic() {
  clearInterval(timer);
  timer = undefined;
  unplug();
}
