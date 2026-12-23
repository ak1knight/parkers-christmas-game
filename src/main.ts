import './style.css';
import { sfx, setSoundMode, type SoundMode } from './audio';
import { startMusic, stopMusic } from './music';
import { blowFinale } from './blow';
import { BLOW, BOOT, GRADE, HINTS, ITEMS, REDEEM_NOTE, TITLE } from './copy';
import { act, canSkip, load, move, newSave, repair, resetRoom, skipPuzzle, STEP, tickGlitches, toSave, type Dir, type Event, type Point, type Save, type State } from './game';
import { burst, clearFx, drawParticles, shake, shakeOffset } from './fx';
import { drawRoom, TILE } from './render';
import { canvasOf, hero as heroSprite, ICONS } from './sprites';
import { COLS, ROOMS, ROWS, type Item } from './rooms';
import { canUnseal, unseal } from './seal';

const STORE = 'blow-on-it-save';
const STEP_MS = 140;
const SLIDE_MS = 380;

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <header>
    <strong id="room"></strong>
    <div id="items" aria-label="Power-ups"></div>
    <div id="map" aria-label="Map"></div>
  </header>
  <div id="stage">
    <div id="screen">
      <canvas width="${COLS * TILE}" height="${ROWS * TILE}" aria-label="Game screen"></canvas>
      <div id="overlay" hidden></div>
    </div>
    <div id="sayslot"><p id="say" role="status" title="Tap to close" hidden></p></div>
  </div>
  <nav>
    <button id="hint">Hint line $1.99/min</button>
    <button id="reset">Reset (R)</button>
    <button id="mute"></button>
  </nav>
  <div id="pad">
    <div id="dpad">
      <button data-dir="up" aria-label="Up">▲</button>
      <button data-dir="left" aria-label="Left">◀</button>
      <button data-dir="right" aria-label="Right">▶</button>
      <button data-dir="down" aria-label="Down">▼</button>
    </div>
    <button id="a">A</button>
  </div>
  <p class="keys">Arrows or WASD to move · Space to act · R to reset</p>`;

const $ = <T extends HTMLElement>(selector: string) => app.querySelector<T>(selector)!;
const canvas = $<HTMLCanvasElement>('canvas');
const ctx = canvas.getContext('2d')!;
const incoming = canvasOf(canvas.width, canvas.height, () => {});
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const iconImg = (i: Item | 'lint') => `<img src="${ICONS[i].toDataURL()}" alt="${ITEMS[i].name}">`;
const overlay = $('#overlay');
const sayBox = $('#say');

function readSave(): Save | null {
  try {
    return repair(JSON.parse(localStorage.getItem(STORE) ?? 'null'));
  } catch {
    return null;
  }
}

function writeSave() {
  try { localStorage.setItem(STORE, JSON.stringify(toSave(state))); } catch { /* private mode */ }
}

let state: State = load(readSave() ?? newSave());
let from = { ...state.pos };
let movedAt = 0;
let held: Dir[] = [];
/** A tap that landed mid-step, so it is not lost. */
let queued: Dir | undefined;
let playing = false;
let sayTimer = 0;
/** The old room, sliding away while the new one slides in. */
let slide: { old: HTMLCanvasElement; dir: Dir; at: number } | undefined;
let lastFrame = performance.now();

const centre = (p: Point) => ({ x: (p.x + 0.5) * TILE, y: (p.y + 0.5) * TILE });

/** Turns what just happened into particles. `at` is where the hero stood before it did. */
function effects(events: Event[], at: Point, changed: Point[]) {
  const ahead = { x: at.x + STEP[state.facing].x, y: at.y + STEP[state.facing].y };
  const on = (kind: Parameters<typeof burst>[0], p: Point) => burst(kind, centre(p).x, centre(p).y);
  for (const e of events) {
    if (e.type !== 'sfx') continue;
    if (e.name === 'step') burst('step', centre(at).x, centre(at).y + 12);
    else if (e.name === 'push') on('push', { x: state.pos.x + STEP[state.facing].x, y: state.pos.y + STEP[state.facing].y });
    else if (e.name === 'puff') {
      burst('breath', centre(at).x, centre(at).y, STEP[state.facing]);
      changed.forEach((p) => on('puff', p));
    } else if (e.name === 'jiggle') {
      changed.forEach((p) => on('splinter', p));
      shake(0.3);
    } else if (e.name === 'place') changed.forEach((p) => on('spark', p));
    else if (e.name === 'hold') { on('hold', ahead); shake(0.2); }
    else if (e.name === 'item') on('gold', state.pos);
    else if (e.name === 'lint') on('fluff', state.pos);
    else if (e.name === 'secret') on('confetti', state.pos);
    else if (e.name === 'zap') { on('static', at); shake(0.35); }
    else if (e.name === 'open') {
      ROOMS[state.room].tiles.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'S' || c === 'T') on('spark', { x, y }); }));
    }
  }
}

function action() {
  const at = { ...state.pos };
  const before = state.fixed.length;
  const events = act(state);
  const changed = state.fixed.slice(before).map((id) => {
    const [x, y] = id.split(':')[1].split(',').map(Number);
    return { x, y };
  });
  effects(events, at, changed);
  handle(events);
}

function say(text: string) {
  sayBox.textContent = text;
  sayBox.classList.toggle('top', state.pos.y > 5);
  sayBox.hidden = false;
  clearTimeout(sayTimer);
  sayTimer = window.setTimeout(() => { sayBox.hidden = true; }, 2500 + text.length * 40);
}

sayBox.onclick = () => { sayBox.hidden = true; };

/** The soundtrack repairs itself as power-ups are found. */
const music = () => startMusic(() => ({ layers: state.items.length, booted: state.booted }));

const SOUND_LABELS: Record<SoundMode, string> = { all: 'Sound on', effects: 'Music off', off: 'Sound off' };
const SOUND_STORE = 'blow-on-it-sound';
let sound: SoundMode = 'all';
try {
  const stored = localStorage.getItem(SOUND_STORE);
  if (stored === 'effects' || stored === 'off') sound = stored;
} catch { /* private mode */ }
function showSound() {
  setSoundMode(sound);
  $('#mute').textContent = SOUND_LABELS[sound];
}

function hud() {
  $('#room').textContent = ROOMS[state.room].name;
  $('#items').innerHTML = [...state.items, ...(state.lint ? ['lint' as const] : [])].map(iconImg).join('') || 'no power-ups';
  let cells = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const id = `${c},${r}`;
    cells += `<i class="${id === state.room ? 'here' : state.visited.includes(id) ? 'seen' : ''}"></i>`;
  }
  $('#map').innerHTML = cells;
}

function modal(html: string) {
  overlay.innerHTML = `<div class="card">${html}</div>`;
  overlay.hidden = false;
  playing = false;
  held = [];
  queued = undefined;
  overlay.querySelector<HTMLElement>('input, button')?.focus();
}

function close() {
  overlay.hidden = true;
  playing = true;
}

function handle(events: Event[]) {
  for (const e of events) {
    if (e.type === 'sfx') sfx(e.name);
    else if (e.type === 'say') say(e.text);
    else if (e.type === 'room') { from = { ...state.pos }; }
    else if (e.type === 'item') {
      const item = ITEMS[e.item];
      modal(`<p class="big">${iconImg(e.item)}</p><h2>YOU GOT ${item.name}</h2><p>${item.blurb}</p><button id="ok">Raise it overhead</button>`);
      $('#ok').onclick = close;
    } else if (e.type === 'win') void ending();
  }
  if (events.some((e) => e.type !== 'sfx' || e.name !== 'bump')) {
    writeSave();
    hud();
  }
}

function step(dir: Dir) {
  const before = { ...state.pos };
  const room = state.room;
  const events = move(state, dir);
  // Glide between tiles, but jump straight there after a door or a reset.
  from = events.some((e) => e.type === 'room') || room !== state.room ? { ...state.pos } : before;
  movedAt = performance.now();
  if (room !== state.room) {
    // The canvas still holds the room we just left.
    clearFx();
    if (!calm.matches) slide = { old: canvasOf(canvas.width, canvas.height, (c) => c.drawImage(canvas, 0, 0)), dir, at: movedAt };
  } else effects(events, before, []);
  handle(events);
}

function hintText() {
  const has = (i: Item) => state.items.includes(i);
  const fixedIn = (room: string) => state.fixed.some((f) => f.startsWith(`${room}:`));
  if (state.room === '3,0') return HINTS.bossRoom;
  if (state.room === '3,1' && !state.latched.includes('3,1')) return HINTS.vault;
  if ((state.room === '0,0' && !has('jiggle')) || (state.room === '2,2' && !has('cart'))) return HINTS.pushing;
  if (!has('puff')) return HINTS.puff;
  if (!has('jiggle')) return fixedIn('1,0') ? HINTS.atticClear : HINTS.attic;
  if (!has('cart')) return fixedIn('1,1') && state.visited.includes('2,1') ? HINTS.cartridgeGet : HINTS.bridge;
  if (!has('reset')) return state.fixed.includes('1,1:3,8') ? HINTS.reset : HINTS.cartridge;
  return state.latched.includes('2,1') ? HINTS.boss : HINTS.bin;
}

function hotline() {
  const started = performance.now();
  modal(`<h2>☎ HINT HOTLINE</h2><p>${hintText()}</p><p class="small">Charges: <b id="charge">$0.00</b> (Alex is paying)</p>${canSkip(state) ? '<button id="skip" class="quiet">Have a professional do it ($0.00)</button>' : ''}<button id="ok">Hang up</button>`);
  const meter = window.setInterval(() => {
    const charge = overlay.querySelector('#charge');
    if (charge) charge.textContent = `$${(((performance.now() - started) / 60000) * 1.99).toFixed(2)}`;
  }, 200);
  const hangUp = () => { clearInterval(meter); close(); };
  $('#ok').onclick = hangUp;
  const skip = overlay.querySelector<HTMLButtonElement>('#skip');
  if (skip) skip.onclick = () => {
    hangUp();
    const events = skipPuzzle(state);
    effects(events, state.pos, []);
    handle(events);
  };
}

async function ending() {
  const grade = state.secrets.length >= 2 ? GRADE.owned : GRADE.rental;
  if (!state.booted) {
    // Silence, so the microphone only hears Parker.
    stopMusic();
    modal('');
    await blowFinale(overlay.querySelector<HTMLElement>('.card')!);
    state.booted = true;
    writeSave();
  }
  music();
  modal(`<div id="boot" class="boot"></div>`);
  for (const line of BOOT) {
    const p = document.createElement('p');
    p.textContent = line;
    overlay.querySelector('#boot')?.append(p);
    sfx('door');
    await new Promise((done) => setTimeout(done, 600));
  }
  sfx('item');
  const fromCard = new URLSearchParams(location.hash.slice(1)).get('code') ?? '';
  let opened = await unseal(fromCard);
  const render = (error = '') => {
    const reward = opened
      ? `<p class="small">Your reward</p><output id="gift"></output><button id="copy">Copy code</button><p>${REDEEM_NOTE}</p>
         <div class="note"></div>`
      : canUnseal
        ? `<form id="unlock"><label for="code">Enter the code on your card</label><input id="code" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="characters"><button>Unlock</button></form><p class="error">${error}</p>`
        : '<p>This browser cannot open the gift. Open the link from your card over https.</p>';
    modal(`<h2>${TITLE.name}</h2><p>${grade}</p>${reward}<button id="again" class="quiet">Back to the game</button>`);
    const output = overlay.querySelector('#gift');
    if (output && opened) output.textContent = opened.gift;
    // Set as text, so a "<3" in the note stays a heart.
    for (const paragraph of opened?.note ?? []) {
      const p = document.createElement('p');
      p.textContent = paragraph;
      overlay.querySelector('.note')?.append(p);
    }
    const copy = overlay.querySelector<HTMLButtonElement>('#copy');
    if (copy) copy.onclick = () => void navigator.clipboard?.writeText(opened!.gift).then(() => { copy.textContent = 'Copied'; });
    const form = overlay.querySelector<HTMLFormElement>('#unlock');
    if (form) form.onsubmit = async (event) => {
      event.preventDefault();
      opened = await unseal(form.querySelector('input')!.value);
      render(opened ? '' : 'That code does not fit. Try blowing on the card.');
    };
    // Leaving from the last tile: the start button stays there to press again.
    $('#again').onclick = () => { close(); };
  };
  render();
}

function title() {
  const saved = readSave();
  const resumable = saved && saved.visited.length > 0 && (saved.items.length > 0 || saved.visited.length > 1);
  modal(`<img class="mascot" src="${heroSprite('down', 0, false).toDataURL()}" alt=""><h1>${TITLE.name}</h1><p>${TITLE.tag}</p><button id="start">${resumable ? TITLE.resume : TITLE.start}</button>
    ${resumable ? `<button id="erase" class="quiet">${TITLE.restart}</button>` : ''}`);
  $('#start').onclick = () => { sfx('open'); music(); close(); if (state.done) void ending(); };
  const erase = overlay.querySelector<HTMLButtonElement>('#erase');
  if (erase) erase.onclick = () => {
    if (!erase.dataset.armed) {
      erase.dataset.armed = 'yes';
      erase.textContent = 'Really erase? Tap again';
      return;
    }
    sfx('open');
    music();
    state = load(newSave());
    from = { ...state.pos };
    writeSave();
    hud();
    close();
  };
}

const KEYS: Record<string, Dir> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
};
const keyName = (key: string) => (key.length === 1 ? key.toLowerCase() : key);

function press(dir: Dir) {
  if (!playing) return;
  held = [dir, ...held.filter((d) => d !== dir)];
  if (!slide && performance.now() - movedAt >= STEP_MS) step(dir);
  else queued = dir;
}
const release = (dir: Dir) => { held = held.filter((d) => d !== dir); };

addEventListener('keydown', (e) => {
  if (!playing || e.metaKey || e.ctrlKey || e.altKey) return;
  const key = keyName(e.key);
  if (KEYS[key]) {
    e.preventDefault();
    if (!e.repeat) press(KEYS[key]);
  } else if (key === ' ' || key === 'Enter' || key === 'z') {
    e.preventDefault();
    if (!e.repeat && !slide) action();
  } else if (key === 'r') reset();
});
addEventListener('keyup', (e) => { const dir = KEYS[keyName(e.key)]; if (dir) release(dir); });
addEventListener('blur', () => { held = []; });

const dpad = $('#dpad');
let thumb: number | undefined;
let thumbDir: Dir | undefined;
const under = (e: PointerEvent) =>
  document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-dir]')?.dataset.dir as Dir | undefined;
function point(dir: Dir | undefined) {
  if (dir === thumbDir) return;
  if (thumbDir) release(thumbDir);
  thumbDir = dir;
  if (dir) press(dir);
}
dpad.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  thumb = e.pointerId;
  dpad.setPointerCapture(e.pointerId);
  point(under(e));
});
dpad.addEventListener('pointermove', (e) => { if (e.pointerId === thumb) point(under(e)); });
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
  dpad.addEventListener(end, (e) => {
    if (e.pointerId !== thumb) return;
    point(undefined);
    thumb = undefined;
  });
}
dpad.addEventListener('contextmenu', (e) => e.preventDefault());

function reset() {
  if (!playing) return;
  handle(resetRoom(state));
  say('Reset. Just like the console.');
}

// Buttons drop focus after a click so Space keeps meaning "act".
app.addEventListener('click', (e) => { if (playing) (e.target as HTMLElement).closest('button')?.blur(); });
const pressA = () => { if (playing && !slide) action(); };
$('#a').addEventListener('pointerdown', (e) => { e.preventDefault(); pressA(); });
// A click with no pointer behind it is a keyboard or screen reader.
$('#a').onclick = (e) => { if (e.detail === 0) pressA(); };
$('#reset').onclick = reset;
$('#hint').onclick = () => { if (playing) hotline(); };
$('#mute').onclick = () => {
  sound = sound === 'all' ? 'effects' : sound === 'effects' ? 'off' : 'all';
  showSound();
  try { localStorage.setItem(SOUND_STORE, sound); } catch { /* private mode */ }
};
showSound();

setInterval(() => {
  if (!playing || slide || document.hidden) return;
  const at = { ...state.pos };
  const events = tickGlitches(state);
  effects(events, at, []);
  handle(events);
}, 450);

function loop(now: number) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (slide && now - slide.at >= SLIDE_MS) slide = undefined;
  if (playing && !slide && now - movedAt >= STEP_MS) {
    const dir = queued ?? held[0];
    queued = undefined;
    if (dir) step(dir);
  }
  const t = calm.matches ? 1 : Math.min(1, (now - movedAt) / STEP_MS);
  const hero = { x: from.x + (state.pos.x - from.x) * t, y: from.y + (state.pos.y - from.y) * t };
  const frame = { hero, time: now, moving: t < 1 || held.length > 0, calm: calm.matches };

  if (slide) {
    const into = incoming.getContext('2d')!;
    drawRoom(into, state, frame);
    const k = (now - slide.at) / SLIDE_MS;
    const eased = k * k * (3 - 2 * k);
    const dx = STEP[slide.dir].x * canvas.width;
    const dy = STEP[slide.dir].y * canvas.height;
    ctx.drawImage(slide.old, Math.round(-dx * eased), Math.round(-dy * eased));
    ctx.drawImage(incoming, Math.round(dx * (1 - eased)), Math.round(dy * (1 - eased)));
  } else {
    const jolt = shakeOffset(dt);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(jolt.x, jolt.y);
    drawRoom(ctx, state, frame);
    drawParticles(ctx, dt);
    ctx.restore();
  }
  // The last room blinks, gently and never for people who asked for less motion.
  canvas.classList.toggle('blink', !calm.matches && state.room === '3,0');
  requestAnimationFrame(loop);
}

/** ?mictest tries the finale's microphone on a real phone without playing or unlocking anything. */
async function micTest() {
  modal('');
  await blowFinale(overlay.querySelector<HTMLElement>('.card')!, true);
  modal(`<h2>${BLOW.done}</h2><p>${BLOW.tested}</p><button id="ok">Play the game</button>`);
  $('#ok').onclick = () => { history.replaceState(null, '', location.pathname + location.hash); title(); };
}

hud();
if (new URLSearchParams(location.search).has('mictest')) void micTest();
else title();
requestAnimationFrame(loop);
