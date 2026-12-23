// The finale: a dusty cartridge that only boots if you blow into the phone.
// The sound is measured on the device and thrown away. Nothing is recorded or sent.
import { sfx } from './audio';
import { BLOW } from './copy';
import { blowStrength, COUNTS, fillMeter } from './meter';
import { INK, oval, rect } from './sprites';

interface Mic {
  read(): { rms: number; lowShare: number };
  stop(): void;
}

async function openMic(): Promise<Mic> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('no microphone');
  // Created before the await, while we still count as a tap; iPhones insist.
  const context = new AudioContext();
  let stream: MediaStream;
  try {
    // The phone's noise filtering would treat breath as noise and remove it.
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  } catch (error) {
    void context.close();
    throw error;
  }
  void context.resume();
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.3;
  context.createMediaStreamSource(stream).connect(analyser);
  const wave = new Float32Array(analyser.fftSize);
  const spectrum = new Float32Array(analyser.frequencyBinCount);
  const bin = (hz: number) => Math.round((hz / context.sampleRate) * analyser.fftSize);
  return {
    read() {
      analyser.getFloatTimeDomainData(wave);
      analyser.getFloatFrequencyData(spectrum);
      const rms = Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
      let low = 0;
      let all = 0;
      for (let i = bin(20); i < bin(6000) && i < spectrum.length; i++) {
        const power = 10 ** (spectrum[i] / 10);
        all += power;
        if (i < bin(400)) low += power;
      }
      return { rms, lowShare: all > 0 ? low / all : 0 };
    },
    stop() {
      stream.getTracks().forEach((track) => track.stop());
      void context.close();
    },
  };
}

const noise = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

/** The cartridge, under however much dust is left. */
function drawCartridge(ctx: CanvasRenderingContext2D, meter: number, time: number) {
  ctx.clearRect(0, 0, 200, 170);
  const wobble = meter > 0 && meter < 1 ? Math.round(Math.sin(time / 35) * 2 * meter) : 0;
  ctx.save();
  ctx.translate(wobble, 0);
  rect(ctx, INK, 44, 8, 112, 146);
  rect(ctx, '#8d8577', 48, 12, 104, 138);
  rect(ctx, '#a9a294', 48, 12, 104, 6);
  for (let y = 22; y < 40; y += 6) rect(ctx, '#6d665b', 60, y, 80, 3);
  // The label starts scrambled and sorts itself out as the contacts clear.
  rect(ctx, INK, 58, 46, 84, 70);
  for (let row = 0; row < 11; row++) {
    const slip = meter >= 1 ? 0 : Math.round((noise(row + Math.floor(time / 160)) - 0.5) * 40 * (1 - meter));
    const colour = meter > 0.66 || row < 7 ? (row < 7 ? '#4b7bd6' : '#3fa66a') : ['#e4484f', '#f2c14e', '#7a4ab0'][row % 3];
    rect(ctx, colour, 62 + Math.max(-4, Math.min(4, slip)), 50 + row * 6, 76, 6);
  }
  oval(ctx, '#f4efe0', 100, 72, 18, 17);
  oval(ctx, INK, 93, 72, 4, 6);
  oval(ctx, INK, 107, 72, 4, 6);
  rect(ctx, '#e4484f', 82, 55, 36, 8);
  for (let x = 62; x < 138; x += 9) rect(ctx, meter >= 1 ? '#f2c14e' : '#8a6d2a', x, 132, 5, 18);
  ctx.restore();
  const specks = Math.round(260 * (1 - meter));
  for (let i = 0; i < specks; i++) {
    const x = 42 + noise(i) * 114;
    const y = 6 + noise(i + 500) * 146;
    oval(ctx, ['#c3bbab', '#958c80', '#70695f'][i % 3], x, y, 2 + noise(i + 900) * 4, 2 + noise(i + 901) * 3);
  }
}

interface Speck { x: number; y: number; vx: number; vy: number; age: number }

/**
 * Shows the dusty cartridge in `card` and resolves once it has been blown clean.
 * `tuning` adds live microphone numbers for setting up a real phone.
 */
export function blowFinale(card: HTMLElement, tuning = false): Promise<void> {
  card.innerHTML = `
    <h2>${BLOW.heading}</h2>
    <canvas width="200" height="170" class="cartridge" aria-label="A very dusty cartridge"></canvas>
    <p id="blow-say" role="status">${BLOW.start}</p>
    <progress id="breath" max="1" value="0" aria-label="Cartridge cleanliness"></progress>
    <button id="listen">${BLOW.button}</button>
    <button id="coward" class="quiet" hidden>${BLOW.hold}</button>
    <p class="small">${BLOW.privacy}</p>
    ${tuning ? '<p id="readout" class="small">microphone not started</p>' : ''}`;
  const q = <T extends HTMLElement>(selector: string) => card.querySelector<T>(selector)!;
  const ctx = q<HTMLCanvasElement>('canvas').getContext('2d')!;
  const bar = q<HTMLProgressElement>('#breath');
  const line = q('#blow-say');
  const listen = q<HTMLButtonElement>('#listen');
  const coward = q<HTMLButtonElement>('#coward');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let mic: Mic | undefined;
  let meter = 0;
  let stage = 0;
  let holding = false;
  let puff = { time: 0, gained: 0 };
  let floor = 0;
  let listened = 0;
  let specks: Speck[] = [];
  let last = performance.now();

  const say = (text: string) => { if (line.textContent !== text) line.textContent = text; };
  const offerHold = () => { coward.hidden = false; };
  const timers = [window.setTimeout(offerHold, 6000)];

  listen.onclick = async () => {
    listen.disabled = true;
    say(BLOW.asking);
    try {
      mic = await openMic();
      listen.hidden = true;
      say(BLOW.listening);
      timers.push(window.setTimeout(offerHold, 5000));
    } catch {
      listen.hidden = true;
      offerHold();
      say(BLOW.noMic);
    }
  };

  const holdOn = (e: Event) => { e.preventDefault(); holding = true; say(BLOW.holding); };
  const holdOff = () => { holding = false; };
  coward.addEventListener('pointerdown', holdOn);
  for (const end of ['pointerup', 'pointercancel', 'pointerleave']) coward.addEventListener(end, holdOff);
  coward.addEventListener('contextmenu', (e) => e.preventDefault());
  // Holding A on a keyboard counts too.
  const isA = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter' || e.key.toLowerCase() === 'z';
  const keyDown = (e: KeyboardEvent) => {
    if (e.repeat || !isA(e) || (!listen.hidden && e.target === listen)) return;
    offerHold();
    holdOn(e);
  };
  const keyUp = (e: KeyboardEvent) => { if (isA(e)) holdOff(); };
  addEventListener('keydown', keyDown);
  addEventListener('keyup', keyUp);
  addEventListener('blur', holdOff);

  return new Promise((done) => {
    function frame(now: number) {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      let strength = 0;
      if (mic) {
        const { rms, lowShare } = mic.read();
        listened += dt;
        // The first third of a second tells us how noisy the room is.
        if (listened < 0.35) floor = Math.max(floor, rms);
        else strength = blowStrength(rms, lowShare, floor);
        if (tuning) q('#readout').textContent = `loud ${rms.toFixed(3)} · low ${lowShare.toFixed(2)} · room ${floor.toFixed(3)} · strength ${strength.toFixed(2)}`;
      }
      if (holding) strength = 0.6;

      const before = meter;
      meter = fillMeter(meter, strength, dt);
      bar.value = meter;

      const reached = meter >= 1 ? 3 : Math.floor(meter * 3);
      if (reached > stage) {
        stage = reached;
        sfx(stage === 3 ? 'open' : 'puff');
        if (stage < 3) say(BLOW.stages[stage - 1]);
      }
      // A short, feeble puff gets the response it deserves.
      if (mic && !holding) {
        if (strength > COUNTS / 2) puff = { time: puff.time + dt, gained: puff.gained + Math.max(0, meter - before) };
        else {
          if (puff.time > 0.1 && puff.gained < 0.07 && stage === 0) say(BLOW.sigh);
          puff = { time: 0, gained: 0 };
        }
      }

      if (!calm && meter > before) {
        for (let i = 0; i < 4; i++) {
          specks.push({ x: 50 + Math.random() * 100, y: 20 + Math.random() * 130, vx: (Math.random() - 0.5) * 260, vy: -60 - Math.random() * 180, age: 0 });
        }
      }
      drawCartridge(ctx, meter, calm ? 0 : now);
      specks = specks.filter((s) => (s.age += dt) < 0.7);
      for (const s of specks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 320 * dt;
        rect(ctx, '#d8d0c0', s.x, s.y, 3, 3);
      }

      if (meter < 1) requestAnimationFrame(frame);
      else finish();
    }

    function finish() {
      mic?.stop();
      timers.forEach(clearTimeout);
      removeEventListener('keydown', keyDown);
      removeEventListener('keyup', keyUp);
      removeEventListener('blur', holdOff);
      listen.hidden = true;
      coward.hidden = true;
      say(BLOW.done);
      setTimeout(done, 1100);
    }

    requestAnimationFrame(frame);
  });
}
