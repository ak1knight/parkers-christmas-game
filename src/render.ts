// The inside of a cartridge: circuit-board floors, microchip walls, and lodgers.
import { COLS, ROWS } from './rooms';
import { shutterOpen, tileAt, type Point, type State } from './game';
import { hero as heroSprite, HERO_H, HERO_W, ICONS, INK, oval, PROPS, rect } from './sprites';

export const TILE = 32;

interface Theme { floor: string; alt: string; trace: string; dot: string; wall: string; top: string; edge: string }

const theme = (floor: string, alt: string, trace: string, dot: string, wall: string, top: string, edge: string): Theme =>
  ({ floor, alt, trace, dot, wall, top, edge });

const GREEN = theme('#1f4436', '#21483a', '#2f6350', '#c9a85c', '#2c2838', '#47415a', '#191622');
const AMBER = theme('#4a3820', '#4f3c23', '#6b522c', '#d8b46a', '#362a30', '#56434a', '#1f171b');
const BLUE = theme('#1e3352', '#213757', '#2f4d76', '#c9a85c', '#29273f', '#444166', '#171627');
const RED = theme('#4a2330', '#512735', '#6b3446', '#e0a55c', '#2e2233', '#4c3852', '#1a131f');
const TEAL = theme('#1b4347', '#1e484c', '#2b6266', '#c9a85c', '#26303c', '#3d4c5c', '#151b23');
const PURPLE = theme('#33244d', '#372752', '#4b3770', '#d8b46a', '#25202f', '#42384f', '#15121c');
const BOSS = theme('#2a1024', '#2e1228', '#56204a', '#e4484f', '#1b1220', '#3a2440', '#0c0810');

const THEMES: Record<string, Theme> = {
  '0,0': BLUE, '1,0': BLUE, '2,0': PURPLE, '3,0': BOSS,
  '0,1': AMBER, '1,1': GREEN, '2,1': RED, '3,1': TEAL,
  '0,2': AMBER, '1,2': PURPLE, '2,2': RED, '3,2': RED,
};

/** Small repeatable randomness, so decoration stays put between frames. */
const noise = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

function floorTile(ctx: CanvasRenderingContext2D, t: Theme, x: number, y: number, seed: number) {
  const px = x * TILE;
  const py = y * TILE;
  rect(ctx, (x + y) % 2 ? t.floor : t.alt, px, py, TILE, TILE);
  const roll = noise(seed);
  if (roll < 0.16) {
    // A copper trace with a right-angle bend and solder dots.
    const bend = 6 + Math.floor(noise(seed + 1) * 10) * 2;
    rect(ctx, t.trace, px, py + bend, bend + 2, 2);
    rect(ctx, t.trace, px + bend, py + bend, 2, TILE - bend);
    oval(ctx, t.dot, px + bend + 1, py + bend + 1, 3, 3);
    oval(ctx, t.floor, px + bend + 1, py + bend + 1, 1, 1);
  } else if (roll < 0.26) {
    rect(ctx, t.trace, px, py + 14, TILE, 2);
    rect(ctx, t.trace, px, py + 20, TILE, 2);
  } else if (roll < 0.29) {
    rect(ctx, INK, px + 10, py + 12, 12, 7);
    rect(ctx, t.dot, px + 8, py + 14, 2, 3);
    rect(ctx, t.dot, px + 22, py + 14, 2, 3);
  }
  rect(ctx, '#ffffff0a', px, py, TILE, 1);
}

function wallTile(ctx: CanvasRenderingContext2D, s: State, t: Theme, x: number, y: number, seed: number) {
  const px = x * TILE;
  const py = y * TILE;
  const open = (dx: number, dy: number) => {
    const n = tileAt(s, x + dx, y + dy);
    return x + dx >= 0 && x + dx < COLS && y + dy >= 0 && y + dy < ROWS && n !== '#';
  };
  rect(ctx, t.wall, px, py, TILE, TILE);
  rect(ctx, t.top, px + 2, py + 2, TILE - 4, TILE - 10);
  rect(ctx, '#ffffff18', px + 2, py + 2, TILE - 4, 2);
  rect(ctx, t.edge, px, py + TILE - 4, TILE, 4);
  if (noise(seed + 3) < 0.3) oval(ctx, t.edge, px + 9, py + 8, 3, 3);
  if (noise(seed + 4) < 0.2) for (let i = 0; i < 3; i++) rect(ctx, '#ffffff30', px + 8 + i * 6, py + 12, 4, 2);
  // Metal legs, only where the chip meets open floor.
  for (let i = 5; i < TILE - 4; i += 9) {
    if (open(0, 1)) rect(ctx, '#c9c4d6', px + i, py + TILE - 3, 4, 3);
    if (open(0, -1)) rect(ctx, '#c9c4d6', px + i, py, 4, 3);
    if (open(1, 0)) rect(ctx, '#c9c4d6', px + TILE - 3, py + i, 3, 4);
    if (open(-1, 0)) rect(ctx, '#c9c4d6', px, py + i, 3, 4);
  }
}

function dustTile(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, time: number) {
  const px = x * TILE;
  const py = y * TILE;
  const breathe = Math.round(Math.sin(time / 500 + seed) * 1);
  for (const [dx, dy, r] of [[8, 22, 9], [24, 22, 9], [10, 10, 8], [23, 11, 9], [16, 17, 12]]) oval(ctx, INK, px + dx, py + dy, r + 1, r + 1 + breathe);
  for (const [dx, dy, r] of [[8, 22, 9], [24, 22, 9], [10, 10, 8], [23, 11, 9], [16, 17, 12]]) oval(ctx, '#958c80', px + dx, py + dy, r, r + breathe);
  for (let i = 0; i < 12; i++) rect(ctx, i % 2 ? '#c3bbab' : '#70695f', px + 3 + Math.floor(noise(seed + i) * 25), py + 3 + Math.floor(noise(seed + i * 7) * 25), 3, 2);
  if (noise(seed + 9) < 0.5) {
    // This clump is looking at you.
    oval(ctx, '#ffffff', px + 12, py + 16, 3, 4);
    oval(ctx, '#ffffff', px + 21, py + 16, 3, 4);
    rect(ctx, INK, px + 12, py + 16, 2, 3);
    rect(ctx, INK, px + 20, py + 16, 2, 3);
  }
}

function drawTile(ctx: CanvasRenderingContext2D, s: State, x: number, y: number, time: number) {
  const px = x * TILE;
  const py = y * TILE;
  const t = tileAt(s, x, y);
  const look = THEMES[s.room];
  const seed = x * 31 + y * 17 + s.room.charCodeAt(0) * 7 + s.room.charCodeAt(2) * 13;

  floorTile(ctx, look, x, y, seed);
  if (t === '#') wallTile(ctx, s, look, x, y, seed);
  else if (t === 'G' || t === 'J' || t === '=') {
    rect(ctx, '#05040a', px, py, TILE, TILE);
    const above = tileAt(s, x, y - 1);
    if (!'GJ='.includes(above)) {
      rect(ctx, look.edge, px, py, TILE, 7);
      for (let i = 4; i < TILE; i += 8) rect(ctx, look.dot, px + i, py + 1, 4, 5);
    }
    // Stray electrons drifting far below.
    const drift = (time / 60 + noise(seed) * 200) % (TILE - 8);
    rect(ctx, '#6aa0ff55', px + 6 + Math.floor(noise(seed + 2) * 20), py + 6 + Math.floor(drift), 2, 2);
    if (t !== 'G') {
      const fixed = t === '=';
      for (let i = 0; i < 3; i++) {
        const left = px + (fixed ? 0 : [2, 10, 1][i]);
        const wide = fixed ? TILE : [21, 21, 18][i];
        const top = py + 3 + i * 10 + (fixed ? 0 : [1, -1, 1][i]);
        rect(ctx, INK, left, top, wide, 8);
        rect(ctx, i % 2 ? '#8a5f38' : '#b98652', left + 1, top + 1, wide - 2, 6);
        rect(ctx, '#f2c14e', left + 3, top + 3, 2, 2);
      }
    }
  } else if (t === '%') {
    rect(ctx, INK, px + 1, py + 1, 30, 30);
    rect(ctx, '#6f6784', px + 3, py + 3, 26, 26);
    for (const [dx, dy, w, h] of [[6, 7, 11, 2], [15, 8, 2, 9], [16, 16, 11, 2], [10, 18, 2, 9], [4, 17, 7, 2]]) rect(ctx, INK, px + dx, py + dy, w, h);
  } else if (t === 'D') dustTile(ctx, x, y, seed, time);
  else if (t === 'W' || t === 'w') {
    oval(ctx, INK, px + 16, py + 19, 14, 11);
    oval(ctx, '#8d8577', px + 16, py + 18, 12, 9);
    oval(ctx, t === 'w' ? '#7fe0a3' : '#e4484f', px + 16, py + 17, 8, 6);
    if (t === 'w') ctx.drawImage(ICONS.cart, px, py - 6);
  } else if (t === 'P') {
    rect(ctx, INK, px + 3, py + 3, 26, 26);
    rect(ctx, '#f2c14e', px + 5, py + 5, 22, 22);
    rect(ctx, look.floor, px + 10, py + 10, 12, 12);
    const glow = 0.3 + 0.3 * Math.sin(time / 300);
    ctx.globalAlpha = glow;
    rect(ctx, '#fff4c2', px + 13, py + 13, 6, 6);
    ctx.globalAlpha = 1;
  } else if (t === 'S' || t === 'T') {
    const color = t === 'S' ? '#e4484f' : '#f2c14e';
    if (shutterOpen(s, t)) {
      rect(ctx, color, px, py, TILE, 4);
      rect(ctx, color, px, py + TILE - 4, TILE, 4);
    } else {
      rect(ctx, INK, px, py, TILE, TILE);
      for (let i = 2; i < TILE; i += 8) {
        rect(ctx, color, px + i, py + 1, 5, TILE - 2);
        rect(ctx, '#ffffff55', px + i, py + 1, 1, TILE - 2);
      }
      rect(ctx, INK, px, py + 14, TILE, 4);
    }
  }
  // Walls cast a short shadow onto whatever is below them.
  if (t !== '#' && y > 0 && tileAt(s, x, y - 1) === '#') rect(ctx, '#00000055', px, py, TILE, 6);
}

/** Things that stand on the floor are drawn after every tile, so they can overlap. */
function drawThing(ctx: CanvasRenderingContext2D, s: State, x: number, y: number, time: number) {
  const px = x * TILE;
  const py = y * TILE;
  const t = tileAt(s, x, y);
  const bob = Math.round(Math.sin(time / 260 + x) * 3);
  const shadow = () => oval(ctx, '#00000066', px + 16, py + 29, 11, 4);

  if (t === '?') ctx.drawImage(PROPS.sign, px, py);
  else if (t === 'I' || t === 'L' || t === 'X') {
    shadow();
    if (t !== 'L') {
      ctx.globalAlpha = 0.18 + 0.08 * Math.sin(time / 200);
      oval(ctx, '#fff4c2', px + 16, py + 14, 21, 21);
      ctx.globalAlpha = 1;
      for (let i = 0; i < 3; i++) {
        const a = time / 500 + (i * Math.PI * 2) / 3;
        rect(ctx, '#ffffff', Math.round(px + 15 + Math.cos(a) * 19), Math.round(py + 13 + Math.sin(a) * 19), 3, 3);
      }
    }
    const icon = t === 'X' ? PROPS.secret : t === 'L' ? ICONS.lint : ICONS[itemHere(s)];
    ctx.drawImage(icon, px, py - 5 + bob);
  } else if (t === '*') {
    shadow();
    ctx.drawImage(PROPS.tv, px - 6, py - 14, 44, 44);
    const colors = ['#4b7bd6', '#3fa66a', '#f2c14e', '#e4484f'];
    for (let i = 0; i < 4; i++) rect(ctx, colors[(i + Math.floor(time / 250)) % 4], px + 1 + i * 6, py + 1, 6, 17);
  }
}

const itemHere = (s: State) => ROOM_ITEMS[s.room];
const ROOM_ITEMS: Record<string, 'puff' | 'jiggle' | 'cart' | 'reset'> = { '0,2': 'puff', '0,0': 'jiggle', '2,2': 'cart', '1,2': 'reset' };

function drawGlitch(ctx: CanvasRenderingContext2D, x: number, y: number, time: number) {
  const px = x * TILE;
  const py = y * TILE;
  const frame = Math.floor(time / 90);
  oval(ctx, '#00000066', px + 16, py + 29, 12, 4);
  oval(ctx, INK, px + 16, py + 15, 13, 13);
  for (let i = 0; i < 34; i++) {
    const a = noise(i + frame * 3) * Math.PI * 2;
    const r = noise(i * 5 + frame) * 14;
    rect(ctx, ['#f4efe0', '#e4484f', '#4b7bd6'][i % 3], Math.round(px + 14 + Math.cos(a) * r), Math.round(py + 14 + Math.sin(a) * r), 5, 3);
  }
  for (const dx of [11, 21]) {
    oval(ctx, '#ffffff', px + dx, py + 14, 4, 4);
    rect(ctx, INK, px + dx - 1, py + 13, 3, 3);
  }
}

export interface Frame {
  hero: Point;
  time: number;
  moving: boolean;
  calm: boolean;
}

export function drawRoom(ctx: CanvasRenderingContext2D, s: State, frame: Frame) {
  const time = frame.calm ? 0 : frame.time;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, s, x, y, time);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawThing(ctx, s, x, y, time);
    for (const b of s.blocks) {
      if (b.y !== y) continue;
      const px = b.x * TILE;
      const py = b.y * TILE;
      rect(ctx, '#00000066', px + 3, py + 5, 30, 29);
      ctx.drawImage(PROPS.block, px, py - 2);
      if (s.held?.room === s.room && s.held.x === b.x && s.held.y === b.y) {
        ctx.strokeStyle = Math.floor(time / 300) % 2 ? '#ffffff' : '#e4484f';
        ctx.lineWidth = 3;
        ctx.strokeRect(px + 0.5, py - 2.5, TILE - 1, TILE - 1);
      }
    }
    for (const g of s.glitches) if (g.y === y) drawGlitch(ctx, g.x, g.y, time);
    if (Math.round(frame.hero.y) === y) drawHero(ctx, s, frame, time);
  }
  // Darkened corners keep the eye on the middle of the screen.
  const shade = ctx.createRadialGradient(256, 176, 150, 256, 176, 340);
  shade.addColorStop(0, '#00000000');
  shade.addColorStop(1, '#00000066');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
}

function drawHero(ctx: CanvasRenderingContext2D, s: State, frame: Frame, time: number) {
  const px = frame.hero.x * TILE;
  const py = frame.hero.y * TILE;
  const step = (frame.hero.x + frame.hero.y) % 2;
  const stride = frame.moving ? (step < 1 ? 1 : 2) : 0;
  const blink = !frame.moving && time % 3200 > 3050;
  const bob = !frame.moving && time % 1400 > 700 ? 1 : 0;
  oval(ctx, '#00000077', px + 16, py + 29, 12, 4);
  ctx.drawImage(heroSprite(s.facing, stride, blink), Math.round(px - (HERO_W - TILE) / 2), Math.round(py - (HERO_H - TILE) - 2 + bob));
}
