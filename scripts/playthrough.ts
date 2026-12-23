// Plays the whole game through the real rules, and checks every lock holds until it should open.
// Run with `npm test`.
import { act, canSkip, load, move, newSave, platesCovered, repair, skipPuzzle, resetRoom, tickGlitches, tileAt, type Dir, type State } from '../src/game';
import { ROOMS } from '../src/rooms';
import { LOCKED } from '../src/copy';
import { LOOP, notesAt } from '../src/tune';
import { blowStrength, COUNTS, fillMeter } from '../src/meter';

const DIRS: Dir[] = ['up', 'down', 'left', 'right'];
let s = load(newSave());
let failures = 0;

function check(ok: boolean, what: string) {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
}

/** Shortest walk to a tile without pushing blocks or touching anything else. Glitches are not ticked. */
function route(start: State, room: string, x: number, y: number): State | null {
  const id = (t: State) => `${t.room}:${t.pos.x},${t.pos.y}:${t.collapsed.join()}:${t.items.join()}:${t.lint}:${t.secrets.join()}`;
  const seen = new Set([id(start)]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i];
    if (at.room === room && at.pos.x === x && at.pos.y === y) return at;
    for (const dir of DIRS) {
      const next = structuredClone(at);
      next.glitches = [];
      const events = move(next, dir);
      const pushed = events.some((e) => e.type === 'sfx' && e.name === 'push');
      if (pushed || seen.has(id(next))) continue;
      seen.add(id(next));
      queue.push(next);
    }
  }
  return null;
}

/** The fewest pushes that reach a goal in this room, however long the walk. */
function solve(what: string, goal: (t: State) => boolean) {
  const clone = (t: State): State => ({
    ...t, pos: { ...t.pos }, entry: { ...t.entry }, blocks: t.blocks.map((b) => ({ ...b })),
    collapsed: [...t.collapsed], items: [...t.items], latched: [...t.latched], secrets: [...t.secrets],
    fixed: [...t.fixed], visited: [...t.visited], glitches: [],
  });
  const id = (t: State) => `${t.pos.x},${t.pos.y}|${t.blocks.map((b) => b.x + b.y * 16).sort().join()}`;
  const seen = new Set([id(s)]);
  let level = [s];
  for (let pushes = 0; level.length; pushes++) {
    const later: State[] = [];
    for (let i = 0; i < level.length; i++) {
      const state = level[i];
      if (goal(state)) {
        check(pushes >= 7, `${what}: solvable, needs ${pushes} pushes`);
        s = state;
        return;
      }
      for (const dir of DIRS) {
        const next = clone(state);
        const pushed = move(next, dir).some((e) => e.type === 'sfx' && e.name === 'push');
        if (next.room !== state.room || seen.has(id(next))) continue;
        if (pushed) later.push(next);
        else {
          seen.add(id(next));
          level.push(next);
        }
      }
    }
    level = later.filter((t) => !seen.has(id(t)) && seen.add(id(t)));
  }
  check(false, `${what}: solvable`);
}

const can = (room: string, x: number, y: number) => route(s, room, x, y) !== null;
function go(room: string, x: number, y: number) {
  const found = route(s, room, x, y);
  check(found !== null, `walk to ${ROOMS[room].name} ${x},${y}`);
  if (found) s = found;
}
function use(dir: Dir) {
  s.facing = dir;
  return act(s);
}
const push = (dir: Dir, times: number) => { for (let i = 0; i < times; i++) move(s, dir); };
const said = (events: ReturnType<typeof act>, text: string) => events.some((e) => e.type === 'say' && e.text === text);

// Map sanity.
for (const [id, room] of Object.entries(ROOMS)) {
  check(room.tiles.length === 11 && room.tiles.every((row) => row.length === 16), `${room.name} is 16x11`);
  const [c, r] = id.split(',').map(Number);
  const open = (ch: string) => ch !== '#';
  const east = ROOMS[`${c + 1},${r}`];
  const south = ROOMS[`${c},${r + 1}`];
  const eastOk = room.tiles.every((row, y) => !east || open(row[15]) === open(east.tiles[y][0]));
  const southOk = [...room.tiles[10]].every((ch, x) => !south || open(ch) === open(south.tiles[0][x]));
  check(eastOk && southOk, `${room.name} doors line up`);
  check((c > 0 || room.tiles.every((row) => row[0] === '#')) && (c < 3 || room.tiles.every((row) => row[15] === '#')), `${room.name} has no door off the map`);
}

// The first three locks.
check(!can('1,0', 7, 9), 'attic is shut before the Puff');
check(!can('2,1', 2, 5), 'bargain bin is shut before the Jiggle');
check(!can('1,2', 7, 5), 'closet is shut before the cartridge');
go('1,1', 7, 1);
check(said(use('up'), LOCKED.dust), 'dust stays without the Puff');

go('0,2', 7, 7);
check(s.items.includes('puff'), 'got the Puff');
go('1,1', 7, 1);
use('up');
go('1,0', 4, 5);
check(!can('0,0', 4, 3), 'attic dust wall blocks the west side');
use('left');
go('0,0', 12, 5);
check(!can('0,0', 2, 4), 'the Jiggle cannot be reached without pushing');
solve('Loose Connection', (t) => t.items.includes('jiggle'));
resetRoom(s);

go('1,1', 12, 5);
use('right');
go('2,1', 2, 5);
check(!can('3,1', 2, 5), 'cellar is shut before Hold Reset');
go('2,2', 7, 5);
check(!can('2,2', 2, 8), 'the cartridge cannot be reached without pushing');
solve('Rental Shelf', (t) => t.items.includes('cart'));
resetRoom(s);

go('1,1', 3, 8);
act(s);
check(s.fixed.includes('1,1:3,8'), 'switch is loaded by pressing A while standing on it');
go('1,2', 8, 5);
check(s.items.includes('reset'), 'got Hold Reset');

// Bargain Bin: each island can only be left by resetting.
const northBlock = () => { go('2,1', 3, 4); push('up', 2); push('right', 2); push('right', 4); };
const southBlock = () => { go('2,1', 2, 6); push('down', 3); push('right', 2); };
go('2,1', 3, 4);
northBlock();
check(tileAt(s, 3, 3) === 'G' && !can('2,1', 3, 4), 'north island strands you');
resetRoom(s);
southBlock();
check(!s.latched.includes('2,1') && !can('2,1', 2, 6), 'one block is not enough');
resetRoom(s);
northBlock();
resetRoom(s);
southBlock();
check(!s.latched.includes('2,1'), 'a plain reset loses the first block, so Hold Reset is required');
use('right');
check(s.held?.index === 1, 'held the south block');
go('2,1', 2, 6);
push('down', 3);
push('right', 2);
use('right');
check(s.held === null, 'a held block can be let go again');
resetRoom(s);
southBlock();
use('right');
northBlock();
check(s.latched.includes('2,1'), 'both plates covered opens the bin for good');
check(tileAt(s, 3, 3) === '%', 'winning the bin heals the floor');
go('2,1', 3, 4);
go('2,1', 3, 2);
check(can('2,1', 3, 4), 'healed floors can be crossed both ways, so nobody is stranded');
resetRoom(s);
check(platesCovered(s), 'a solved room keeps its blocks on the plates');

go('3,1', 2, 5);
check(!can('3,0', 7, 9), 'the way to the finale is shut until the vault is solved');
solve('Save Cellar', (t) => t.latched.includes('3,1'));
resetRoom(s);
go('3,0', 7, 9);
check(!can('3,0', 7, 7), 'boss: dust first');
use('up');
go('3,0', 7, 7);
check(!can('3,0', 7, 5), 'boss: then the bridge');
use('up');
go('3,0', 9, 5);
check(!can('3,0', 7, 3), 'boss: then the switch');
use('right');
go('3,0', 7, 3);
check(!can('3,0', 13, 2), 'boss: final shutter is shut');
const bossBlock = () => { go('3,0', 7, 3); push('left', 6); push('up', 1); push('right', 2); };
bossBlock();
check(!can('3,0', 13, 2), 'boss: the island still strands you with the shutter open');
use('right');
const atTv = structuredClone(s);
atTv.pos = { x: 12, y: 2 };
atTv.facing = 'right';
check(act(atTv).some((e) => e.type === 'win'), 'pressing A on the TV starts the finale');
go('3,0', 13, 2);
check(s.done, 'THE GAME CAN BE FINISHED');

// Optional secrets and lint.
check(!can('2,0', 11, 5), 'Page 47 is shut until its bridge is jiggled');
go('1,0', 12, 5);
use('right');
go('2,0', 11, 5);
go('2,2', 14, 5);
use('right');
go('3,2', 9, 5);
go('0,2', 14, 9);
check(s.secrets.length === 2 && s.lint, 'both secrets and the lint can be collected');

// The finale meter: breath fills it, chatter barely does, and it cannot get stuck.
function breathe(strength: number, seconds: number, from = 0) {
  let meter = from;
  for (let t = 0; t < seconds; t += 0.05) meter = fillMeter(meter, strength, 0.05);
  return meter;
}
const hard = blowStrength(0.25, 0.85, 0.01);
const chatter = blowStrength(0.06, 0.45, 0.02);
check(hard > 0.9 && breathe(hard, 2.5) === 1, 'a couple of seconds of hard blowing boots it');
check(chatter < COUNTS && breathe(chatter, 30) === 0, 'room chatter does not boot it');
check(breathe(0, 30, 0.5) >= 1 / 3, 'a stage reached is kept while you catch your breath');
check(breathe(0.6, 6) === 1, 'holding A always gets there');
check(repair({})!.booted === false, 'an old save still asks for the first blow');

// The soundtrack: each power-up adds a part, and only a clean cartridge plays it right.
const loop = (layers: number, booted: boolean) => Array.from({ length: LOOP }, (_, i) => notesAt(i, layers, booted)).flat();
const parts = (layers: number, booted = false) => [...new Set(loop(layers, booted).map((n) => n.voice))].sort().join();
const wrong = (layers: number) => loop(4, true).filter((n) => n.voice === 'lead').length
  - loop(layers, false).filter((n) => n.voice === 'lead' && n.cents === 0).length;
check(parts(0) === 'lead', 'a new game has one lonely voice');
check([1, 2, 3, 4].every((n) => parts(n).split(',').length > parts(n - 1).split(',').length), 'every power-up adds a part');
check(wrong(0) > wrong(2) && wrong(2) > wrong(4) && wrong(4) > 0, 'the tune gets less broken but stays dusty');
check(loop(4, true).every((n) => n.cents === 0) && parts(4, true).includes('shine'), 'blowing it clean plays it properly');

// Damaged saves and the hint-line skip.
const mended = load(repair({ room: '3,1', entry: { x: 8, y: 2 }, items: null, held: { room: '3,1', index: 9, x: 1, y: 1 } })!);
check(mended.room === '1,1' && mended.held === null && mended.items.length === 0, 'a damaged save is repaired, not crashed');
check(repair(null) === null, 'no save means a new game');
for (const [id, got] of [['0,0', 'jiggle'], ['2,2', 'cart'], ['3,1', '']] as const) {
  const t = load({ ...newSave(), room: id, entry: { x: 14, y: 1 } });
  skipPuzzle(t);
  check(!canSkip(t) && (got ? t.items.includes(got) : t.latched.includes(id)), `${ROOMS[id].name} can be skipped`);
}

// Glitches stay on their patrol and never sit on a doorway.
for (const [id, room] of Object.entries(ROOMS)) {
  if (!room.glitches) continue;
  const t = load({ ...newSave(), room: id, entry: { x: 1, y: 1 } });
  let inside = true;
  for (let i = 0; i < 60; i++) {
    tickGlitches(t);
    inside &&= t.glitches.every((g) => g.x > 0 && g.x < 15 && tileAt(t, g.x, g.y) === '.');
  }
  check(inside, `${room.name} glitches stay on open floor`);
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
if (failures) process.exitCode = 1;
