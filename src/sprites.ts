// Original pixel art, built in code: the hero, the pickups and the furniture.
// Everything is drawn without anti-aliasing so it stays crisp when scaled up.
import type { Item } from './rooms';
import type { Dir } from './game';

export const INK = '#1a1020';

type Ctx = CanvasRenderingContext2D;

export function canvasOf(w: number, h: number, paint: (ctx: Ctx) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d')!);
  return canvas;
}

export function rect(ctx: Ctx, color: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** A hard-edged ellipse, filled row by row in 1px strips. */
export function oval(ctx: Ctx, color: string, cx: number, cy: number, rx: number, ry: number) {
  ctx.fillStyle = color;
  for (let y = Math.floor(cy - ry); y < cy + ry; y++) {
    const dy = (y + 0.5 - cy) / ry;
    if (Math.abs(dy) > 1) continue;
    const half = rx * Math.sqrt(1 - dy * dy);
    const left = Math.round(cx - half);
    ctx.fillRect(left, y, Math.round(cx + half) - left, 1);
  }
}

/** An oval with a chunky outline. */
function blob(ctx: Ctx, color: string, cx: number, cy: number, rx: number, ry: number, line = 2) {
  oval(ctx, INK, cx, cy, rx + line, ry + line);
  oval(ctx, color, cx, cy, rx, ry);
}

export const HERO_W = 36;
export const HERO_H = 40;

const SKIN = '#ffd9b8';
const SKIN_DARK = '#e8a988';

/** Big head, tiny body, very large eyes. `stride` is 0 standing, 1 or 2 mid-step. */
function paintHero(ctx: Ctx, facing: Dir, stride: number, blink: boolean) {
  const lift = stride ? 1 : 0;
  // Feet
  blob(ctx, '#7a4a32', 14, 35.5 - (stride === 1 ? 2 : 0), 3, 2);
  blob(ctx, '#7a4a32', 22, 35.5 - (stride === 2 ? 2 : 0), 3, 2);
  // Sweater and stubby arms
  blob(ctx, '#3fa66a', 18, 30 - lift, 6, 5);
  rect(ctx, '#f2c14e', 12, 30 - lift, 12, 2);
  blob(ctx, SKIN, 10.5, 30 - lift + (stride === 1 ? -1 : 0), 1.5, 2);
  blob(ctx, SKIN, 25.5, 30 - lift + (stride === 2 ? -1 : 0), 1.5, 2);
  // Head
  const top = 3 - lift;
  blob(ctx, SKIN, 18, top + 13, 14, 12.5);
  oval(ctx, SKIN_DARK, 18, top + 23, 8, 1.5);
  // Cap
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, HERO_W, top + (facing === 'up' ? 17 : 8));
  ctx.clip();
  oval(ctx, '#e4484f', 18, top + 13, 14, 12.5);
  oval(ctx, '#ff7a72', 14, top + 5, 4, 2);
  ctx.restore();
  rect(ctx, INK, 4, top + (facing === 'up' ? 17 : 8), 28, 1);
  if (facing === 'up') {
    rect(ctx, '#c0353d', 9, top + 14, 18, 3);
    blob(ctx, '#f4efe0', 18, top + 2.5, 2, 1.5, 1);
    return;
  }
  // Brim: worn backwards, obviously.
  if (facing === 'left') blob(ctx, '#c0353d', 30, top + 8, 4, 2, 1);
  else if (facing === 'right') blob(ctx, '#c0353d', 6, top + 8, 4, 2, 1);
  else blob(ctx, '#f4efe0', 18, top + 4, 3, 1.5, 1);

  const eyes = facing === 'left' ? [9, 19] : facing === 'right' ? [17, 27] : [12, 24];
  for (const x of eyes) {
    if (blink) {
      rect(ctx, INK, x - 3, top + 16, 7, 2);
      continue;
    }
    oval(ctx, INK, x, top + 15.5, 3.5, 4.5);
    rect(ctx, '#ffffff', x - 2, top + 12, 2, 3);
    rect(ctx, '#ffffff', x + 1, top + 17, 1, 1);
  }
  const mouth = facing === 'left' ? 13 : facing === 'right' ? 23 : 18;
  rect(ctx, INK, mouth - 2, top + 22, 4, 1);
  oval(ctx, '#f49a92', eyes[0] - 3, top + 20.5, 2, 1);
  oval(ctx, '#f49a92', eyes[1] + 3, top + 20.5, 2, 1);
}

const heroCache = new Map<string, HTMLCanvasElement>();
export function hero(facing: Dir, stride: number, blink: boolean): HTMLCanvasElement {
  const id = `${facing}${stride}${blink}`;
  let found = heroCache.get(id);
  if (!found) heroCache.set(id, found = canvasOf(HERO_W, HERO_H, (ctx) => paintHero(ctx, facing, stride, blink)));
  return found;
}

export const ICONS: Record<Item | 'lint', HTMLCanvasElement> = {
  puff: canvasOf(32, 32, (ctx) => {
    blob(ctx, '#e9f4ff', 11, 18, 7, 6);
    blob(ctx, '#e9f4ff', 19, 14, 7, 7);
    oval(ctx, '#e9f4ff', 14, 17, 7, 5);
    for (const [x, y, w] of [[23, 20, 7], [20, 24, 9], [25, 28, 5]]) {
      rect(ctx, INK, x - 1, y - 1, w + 2, 4);
      rect(ctx, '#8fd0ff', x, y, w, 2);
    }
  }),
  jiggle: canvasOf(32, 32, (ctx) => {
    blob(ctx, SKIN, 16, 16, 9, 8);
    for (const y of [11, 15, 19]) rect(ctx, SKIN_DARK, 8, y, 9, 2);
    blob(ctx, SKIN, 20, 21, 4, 3, 1);
    for (const [x, y] of [[3, 6], [2, 14], [3, 24], [27, 5], [28, 15], [27, 25]]) rect(ctx, '#f2c14e', x, y, 3, 3);
  }),
  cart: canvasOf(32, 32, (ctx) => {
    rect(ctx, INK, 4, 3, 24, 27);
    rect(ctx, '#8d8577', 6, 5, 20, 23);
    rect(ctx, '#f4efe0', 9, 7, 14, 13);
    rect(ctx, '#3fa66a', 9, 15, 14, 5);
    oval(ctx, '#e4484f', 16, 12, 3, 3);
    for (const x of [9, 14, 19]) rect(ctx, '#5c564c', x, 23, 3, 3);
  }),
  reset: canvasOf(32, 32, (ctx) => {
    blob(ctx, '#8d8577', 16, 21, 12, 7);
    blob(ctx, '#c0353d', 16, 17, 8, 5);
    blob(ctx, '#e4484f', 16, 14, 8, 5);
    rect(ctx, '#ffb0ab', 11, 11, 5, 2);
  }),
  lint: canvasOf(32, 32, (ctx) => {
    for (const [x, y, r] of [[12, 16, 7], [20, 15, 6], [16, 21, 7], [15, 12, 5]]) blob(ctx, '#b9b0c4', x, y, r, r, 1);
    for (let i = 0; i < 16; i++) rect(ctx, i % 2 ? '#e8e2f0' : '#80778c', 9 + ((i * 7) % 15), 9 + ((i * 11) % 15), 2, 2);
  }),
};

export const PROPS = {
  block: canvasOf(32, 32, (ctx) => {
    rect(ctx, INK, 1, 1, 30, 30);
    rect(ctx, '#f2c14e', 3, 3, 26, 26);
    rect(ctx, '#ffe08a', 3, 3, 26, 3);
    rect(ctx, '#b8862a', 3, 26, 26, 3);
    rect(ctx, INK, 8, 6, 16, 9);
    rect(ctx, '#d9d4c7', 9, 7, 14, 7);
    rect(ctx, INK, 18, 8, 3, 5);
    oval(ctx, INK, 11, 20, 2, 3);
    oval(ctx, INK, 21, 20, 2, 3);
    rect(ctx, '#ffffff', 10, 18, 1, 2);
    rect(ctx, '#ffffff', 20, 18, 1, 2);
    rect(ctx, INK, 14, 24, 4, 1);
  }),
  sign: canvasOf(32, 32, (ctx) => {
    rect(ctx, INK, 13, 20, 6, 11);
    rect(ctx, '#7a5236', 14, 20, 4, 10);
    rect(ctx, INK, 3, 3, 26, 20);
    rect(ctx, '#f4efe0', 5, 5, 22, 16);
    rect(ctx, '#e4484f', 8, 7, 10, 2);
    for (const [y, w] of [[11, 16], [14, 13], [17, 15]]) rect(ctx, '#6d665b', 8, y, w, 1);
  }),
  secret: canvasOf(32, 32, (ctx) => {
    rect(ctx, INK, 8, 4, 16, 14);
    rect(ctx, INK, 3, 6, 26, 7);
    rect(ctx, '#f2c14e', 4, 7, 24, 5);
    rect(ctx, '#f2c14e', 10, 5, 12, 12);
    rect(ctx, '#2a2038', 6, 9, 3, 2);
    rect(ctx, '#2a2038', 23, 9, 3, 2);
    rect(ctx, INK, 13, 17, 6, 8);
    rect(ctx, '#b8862a', 14, 17, 4, 7);
    rect(ctx, INK, 8, 24, 16, 6);
    rect(ctx, '#f2c14e', 10, 26, 12, 2);
    rect(ctx, '#fff4c2', 12, 7, 3, 6);
  }),
  tv: canvasOf(32, 32, (ctx) => {
    rect(ctx, INK, 8, 1, 2, 6);
    rect(ctx, INK, 22, 1, 2, 6);
    rect(ctx, INK, 1, 6, 30, 23);
    rect(ctx, '#8a5f38', 3, 8, 26, 19);
    rect(ctx, INK, 5, 10, 18, 15);
    rect(ctx, '#f2c14e', 25, 12, 3, 3);
    rect(ctx, '#f2c14e', 25, 18, 3, 3);
    rect(ctx, INK, 6, 29, 4, 3);
    rect(ctx, INK, 22, 29, 4, 3);
  }),
};
