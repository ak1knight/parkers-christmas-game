// Game rules only: no DOM, so scripts/playthrough.ts can play the whole thing.
import { COLS, ROOMS, ROWS, type Item } from './rooms';
import { LOCKED, SAY, SIGNS } from './copy';

export type Dir = 'up' | 'down' | 'left' | 'right';
export interface Point { x: number; y: number }

export const STEP: Record<Dir, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export interface Save {
  room: string;
  entry: Point;
  items: Item[];
  /** Permanent changes: "room:x,y" for cleared dust, fixed bridges and loaded switches. */
  fixed: string[];
  latched: string[];
  /** The one block Hold Reset is remembering. */
  held: { room: string; index: number; x: number; y: number } | null;
  visited: string[];
  secrets: string[];
  lint: boolean;
  done: boolean;
  /** Blown clean once; the ending need not ask again. */
  booted: boolean;
}

export interface State extends Save {
  pos: Point;
  facing: Dir;
  blocks: Point[];
  collapsed: string[];
  glitches: { x: number; y: number; dx: number }[];
}

export type Event =
  | { type: 'say'; text: string }
  | { type: 'sfx'; name: 'step' | 'bump' | 'push' | 'puff' | 'jiggle' | 'place' | 'hold' | 'item' | 'secret' | 'zap' | 'door' | 'open' | 'lint' }
  | { type: 'item'; item: Item | 'lint' }
  | { type: 'room' }
  | { type: 'win' };

const START = { room: '1,1', entry: { x: 7, y: 5 } };

export function newSave(): Save {
  return { ...START, items: [], fixed: [], latched: [], held: null, visited: [], secrets: [], lint: false, done: false, booted: false };
}

/** Makes a stored save safe to load, even if it is partial or from an older room layout. */
export function repair(stored: unknown): Save | null {
  if (!stored || typeof stored !== 'object') return null;
  const save = { ...newSave(), ...(stored as Partial<Save>) };
  for (const list of ['items', 'fixed', 'latched', 'visited', 'secrets'] as const) {
    if (!Array.isArray(save[list])) save[list] = [];
  }
  const tile = ROOMS[save.room]?.tiles[save.entry?.y]?.[save.entry?.x];
  if (!tile || '#?O'.includes(tile)) {
    save.room = START.room;
    save.entry = { ...START.entry };
  }
  if (save.held) {
    const blocks = (ROOMS[save.held.room]?.tiles.join('').split('O').length ?? 1) - 1;
    if (!(save.held.index >= 0 && save.held.index < blocks)) save.held = null;
  }
  return save;
}

export function load(save: Save): State {
  const state: State = { ...structuredClone(save), pos: { ...save.entry }, facing: 'down', blocks: [], collapsed: [], glitches: [] };
  enterRoom(state, save.room, save.entry);
  return state;
}

export function toSave(s: State): Save {
  const { room, entry, items, fixed, latched, held, visited, secrets, lint, done, booted } = s;
  return { room, entry, items, fixed, latched, held, visited, secrets, lint, done, booted };
}

const key = (room: string, x: number, y: number) => `${room}:${x},${y}`;

function startingBlocks(s: State): Point[] {
  const blocks: Point[] = [];
  ROOMS[s.room].tiles.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'O') blocks.push({ x, y }); }));
  if (s.latched.includes(s.room)) return findAll(s, 'P').slice(0, blocks.length);
  if (s.held?.room === s.room) blocks[s.held.index] = { x: s.held.x, y: s.held.y };
  return blocks;
}

export function enterRoom(s: State, room: string, at: Point) {
  s.room = room;
  s.entry = { ...at };
  s.pos = { ...at };
  s.collapsed = [];
  s.blocks = startingBlocks(s);
  s.glitches = (ROOMS[room].glitches ?? []).map((g) => ({ x: g.to, y: g.y, dx: -1 }));
  if (!s.visited.includes(room)) s.visited.push(room);
}

/** The tile as it is right now, after everything the player has changed. */
export function tileAt(s: State, x: number, y: number): string {
  const raw = ROOMS[s.room].tiles[y]?.[x] ?? '#';
  const id = key(s.room, x, y);
  if (raw === 'O') return '.';
  if (raw === 'D') return s.fixed.includes(id) ? '.' : 'D';
  if (raw === 'J') return s.fixed.includes(id) ? '=' : 'J';
  if (raw === 'W') return s.fixed.includes(id) ? 'w' : 'W';
  if (raw === '%') return s.collapsed.includes(id) ? 'G' : '%';
  if (raw === 'I') return s.items.includes(ROOMS[s.room].item!) ? '.' : 'I';
  if (raw === 'L') return s.lint ? '.' : 'L';
  if (raw === 'X') return s.secrets.includes(s.room) ? '.' : 'X';
  return raw;
}

function findAll(s: State, wanted: string): Point[] {
  const found: Point[] = [];
  ROOMS[s.room].tiles.forEach((row, y) => [...row].forEach((c, x) => { if (c === wanted) found.push({ x, y }); }));
  return found;
}

const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

export function platesCovered(s: State): boolean {
  const plates = findAll(s, 'P');
  return plates.length > 0 && plates.every((p) => s.blocks.some((b) => same(b, p)));
}

export function shutterOpen(s: State, tile: 'S' | 'T'): boolean {
  if (tile === 'T') return s.latched.includes(s.room) || platesCovered(s);
  return findAll(s, 'W').some((w) => s.fixed.includes(key(s.room, w.x, w.y)) || same(w, s.pos));
}

function walkable(s: State, x: number, y: number): boolean {
  const t = tileAt(s, x, y);
  if (t === 'S' || t === 'T') return shutterOpen(s, t);
  return !'#DJGO?'.includes(t);
}

const neighbour = (room: string, dir: Dir) => {
  const [c, r] = room.split(',').map(Number);
  return `${c + STEP[dir].x},${r + STEP[dir].y}`;
};

function zapped(s: State): boolean {
  return s.glitches.some((g) => same(g, s.pos));
}

function zap(s: State): Event[] {
  const events = resetRoom(s);
  return [{ type: 'sfx', name: 'zap' }, { type: 'say', text: SAY.zapped }, ...events];
}

export function move(s: State, dir: Dir): Event[] {
  s.facing = dir;
  const next = { x: s.pos.x + STEP[dir].x, y: s.pos.y + STEP[dir].y };
  const events: Event[] = [];

  if (next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS) {
    const room = neighbour(s.room, dir);
    if (!ROOMS[room]) return [{ type: 'sfx', name: 'bump' }];
    enterRoom(s, room, { x: (next.x + COLS) % COLS, y: (next.y + ROWS) % ROWS });
    return [{ type: 'sfx', name: 'door' }, { type: 'room' }];
  }

  const block = s.blocks.findIndex((b) => same(b, next));
  if (block >= 0) {
    const beyond = { x: next.x + STEP[dir].x, y: next.y + STEP[dir].y };
    const inside = beyond.x > 0 && beyond.x < COLS - 1 && beyond.y > 0 && beyond.y < ROWS - 1;
    const free = inside && '.P'.includes(tileAt(s, beyond.x, beyond.y)) && !s.blocks.some((b) => same(b, beyond));
    const stuck = s.held?.room === s.room && s.held.index === block;
    if (!free || stuck) return [{ type: 'sfx', name: 'bump' }];
    const wasOpen = platesCovered(s);
    s.blocks[block] = beyond;
    events.push({ type: 'sfx', name: 'push' });
    if (!wasOpen && platesCovered(s)) {
      if (ROOMS[s.room].latch && !s.latched.includes(s.room)) {
        s.latched.push(s.room);
        if (s.collapsed.length) events.push({ type: 'say', text: SAY.floorsHold });
        s.collapsed = [];
      }
      events.push({ type: 'sfx', name: 'open' });
    }
  } else if (!walkable(s, next.x, next.y)) {
    return [{ type: 'sfx', name: 'bump' }];
  }

  const leaving = s.pos;
  if (ROOMS[s.room].tiles[leaving.y][leaving.x] === '%' && !s.latched.includes(s.room)) s.collapsed.push(key(s.room, leaving.x, leaving.y));
  s.pos = next;
  if (!events.length) events.push({ type: 'sfx', name: 'step' });

  const here = tileAt(s, next.x, next.y);
  if (here === 'I') {
    const item = ROOMS[s.room].item!;
    s.items.push(item);
    events.push({ type: 'sfx', name: 'item' }, { type: 'item', item });
  } else if (here === 'L') {
    s.lint = true;
    events.push({ type: 'sfx', name: 'item' }, { type: 'item', item: 'lint' });
  } else if (here === 'X') {
    s.secrets.push(s.room);
    events.push({ type: 'sfx', name: 'secret' }, { type: 'say', text: s.secrets.length > 1 ? SAY.secretAgain : SAY.secret });
  } else if (here === '*') {
    s.done = true;
    events.push({ type: 'win' });
  }
  return zapped(s) ? zap(s) : events;
}

/** Every tile joined to this one that is the same kind, so one puff clears a whole wall. */
function cluster(s: State, from: Point, kind: string): Point[] {
  const found: Point[] = [];
  const queue = [from];
  while (queue.length) {
    const p = queue.pop()!;
    if (tileAt(s, p.x, p.y) !== kind || found.some((f) => same(f, p))) continue;
    found.push(p);
    for (const d of Object.values(STEP)) queue.push({ x: p.x + d.x, y: p.y + d.y });
  }
  return found;
}

/** The one action button: it does whatever fits the tile in front of you. */
export function act(s: State): Event[] {
  const front = { x: s.pos.x + STEP[s.facing].x, y: s.pos.y + STEP[s.facing].y };
  const tile = tileAt(s, front.x, front.y);
  const say = (text: string): Event[] => [{ type: 'say', text }];
  const fixAll = (cells: Point[]) => cells.forEach((p) => s.fixed.push(key(s.room, p.x, p.y)));

  const block = s.blocks.findIndex((b) => same(b, front));
  if (block >= 0) {
    if (!s.items.includes('reset')) return say(LOCKED.block);
    // Letting go again means a held block can never wedge a puzzle for good.
    if (s.held?.room === s.room && s.held.index === block) {
      s.held = null;
      return say(SAY.released);
    }
    if (!findAll(s, 'P').some((p) => same(p, front))) return say(SAY.nothingToSave);
    s.held = { room: s.room, index: block, x: front.x, y: front.y };
    return [{ type: 'sfx', name: 'hold' }, ...resetRoom(s), { type: 'say', text: SAY.held }];
  }
  if (tile === '*') {
    s.done = true;
    return [{ type: 'win' }];
  }
  if (tile === 'D') {
    if (!s.items.includes('puff')) return say(LOCKED.dust);
    fixAll(cluster(s, front, 'D'));
    return [{ type: 'sfx', name: 'puff' }, ...say(SAY.puffed)];
  }
  if (tile === 'J') {
    if (!s.items.includes('jiggle')) return say(LOCKED.bridge);
    fixAll(cluster(s, front, 'J'));
    return [{ type: 'sfx', name: 'jiggle' }, ...say(SAY.jiggled)];
  }
  const slot = [front, s.pos].find((p) => tileAt(s, p.x, p.y) === 'W');
  if (slot) {
    if (!s.items.includes('cart')) return say(LOCKED.slot);
    fixAll([slot]);
    return [{ type: 'sfx', name: 'place' }, { type: 'sfx', name: 'open' }, ...say(SAY.placed)];
  }
  if (tile === '?') return say(SIGNS[ROOMS[s.room].signs?.[`${front.x},${front.y}`] ?? ''] ?? SAY.blank);
  return say(SAY.nothing);
}

/** The console reset button. Blocks and floors go back, except the block being held. */
export function resetRoom(s: State): Event[] {
  enterRoom(s, s.room, s.entry);
  return [{ type: 'room' }];
}

/** True in a block-puzzle room that has not been beaten yet. */
export function canSkip(s: State): boolean {
  const room = ROOMS[s.room];
  if (s.room === '3,1') return !s.latched.includes(s.room);
  return (s.room === '0,0' || s.room === '2,2') && !s.items.includes(room.item!);
}

/** For anyone properly stuck: the hint line solves this room's puzzle. */
export function skipPuzzle(s: State): Event[] {
  if (!canSkip(s)) return [];
  const item = ROOMS[s.room].item;
  if (!item) {
    s.latched.push(s.room);
    s.blocks = startingBlocks(s);
    return [{ type: 'sfx', name: 'open' }];
  }
  s.items.push(item);
  return [{ type: 'sfx', name: 'item' }, { type: 'item', item }];
}

export function tickGlitches(s: State): Event[] {
  const ranges = ROOMS[s.room].glitches ?? [];
  s.glitches.forEach((g, i) => {
    if (g.x + g.dx < ranges[i].from || g.x + g.dx > ranges[i].to) g.dx = -g.dx;
    g.x += g.dx;
  });
  return zapped(s) ? zap(s) : [];
}
