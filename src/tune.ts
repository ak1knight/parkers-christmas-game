// The soundtrack as data, so the test script can check it. No audio in here.
// An original tune in the spirit of old RPGs: one small theme that keeps coming
// back, played badly by a dusty cartridge until the power-ups repair it.

export type Voice = 'lead' | 'shine' | 'bass' | 'harmony' | 'kick' | 'snare' | 'bell';
export interface Note { voice: Voice; midi: number; steps: number; cents: number }

export const STEPS_PER_BAR = 8;
export const STEP_SECONDS = 0.29;

/** One bar per line: chord, then note:length in eighths. A dash is a rest. */
const BARS = [
  'C  E5:3 D5:1 C5:2 G4:2',
  'Am A4:2 C5:2 D5:4',
  'F  E5:3 D5:1 C5:2 A4:2',
  'G  B4:6 G4:2',
  'C  E5:3 D5:1 C5:2 G5:2',
  'Am E5:4 D5:2 C5:2',
  'F  A4:2 D5:2 C5:2 B4:2',
  'C  C5:8',
  'Am A5:2 G5:2 E5:4',
  'F  F5:2 E5:2 C5:4',
  'C  G5:2 E5:2 C5:2 E5:2',
  'G  D5:6 -:2',
  'Am A5:2 G5:2 E5:2 A5:2',
  'F  G5:3 F5:1 E5:2 C5:2',
  'G  D5:2 G4:2 B4:2 D5:2',
  'C  E5:3 D5:1 C5:4',
];

const CHORDS: Record<string, number[]> = { C: [48, 52, 55], Am: [45, 48, 52], F: [41, 45, 48], G: [43, 47, 50] };
const SEMITONE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export const LOOP = BARS.length * STEPS_PER_BAR;

const chords: number[][] = [];
/** The melody by step: a note where one starts, nothing where it carries on. */
const melody: ({ midi: number; steps: number } | undefined)[] = [];
for (const bar of BARS) {
  const [chord, ...notes] = bar.split(/\s+/);
  chords.push(CHORDS[chord]);
  for (const note of notes) {
    const [name, length] = note.split(':');
    const steps = Number(length);
    melody.push(name === '-' ? undefined : { midi: 12 * (Number(name[1]) + 1) + SEMITONE[name[0]], steps });
    for (let i = 1; i < steps; i++) melody.push(undefined);
  }
  if (melody.length !== chords.length * STEPS_PER_BAR) throw new Error(`bar "${bar}" is not ${STEPS_PER_BAR} eighths`);
}

const noise = (n: number) => {
  const v = Math.sin(n * 91.7 + 3.1) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * Everything that starts on this step. `layers` is how many power-ups Parker has.
 * Until the cartridge is blown clean (`booted`), the tune drops and bends notes.
 */
export function notesAt(step: number, layers: number, booted: boolean): Note[] {
  const at = step % LOOP;
  const beat = at % STEPS_PER_BAR;
  const chord = chords[Math.floor(at / STEPS_PER_BAR)];
  const out: Note[] = [];
  const add = (voice: Voice, midi: number, steps = 1, cents = 0) => out.push({ voice, midi, steps, cents });

  const note = melody[at];
  if (note) {
    const damage = booted ? 0 : (5 - Math.min(4, layers)) / 5;
    const roll = noise(step);
    if (roll >= damage * 0.2) add('lead', note.midi, note.steps, roll < damage * 0.5 ? (noise(step + 999) < 0.5 ? -70 : 70) : 0);
    if (booted) add('shine', note.midi + 12, note.steps);
  }
  if (layers >= 1 && (beat === 0 || beat === 3 || beat === 4)) add('bass', chord[beat === 3 ? 2 : 0], beat === 4 ? 4 : beat === 3 ? 1 : 3);
  if (layers >= 2) add('harmony', chord[[0, 1, 2, 1][beat % 4]] + 12);
  if (layers >= 3 && beat % 4 === 0) add('kick', 36);
  if (layers >= 3 && beat % 4 === 2) add('snare', 0);
  if (layers >= 4) add('bell', 0);
  return out;
}
