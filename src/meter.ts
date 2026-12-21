// How breath becomes progress. No DOM or audio here, so the test script can check it.
// TUNING: these numbers decide how hard Parker has to blow. Check them with ?mictest on a phone.

/** Loudness (RMS, 0..1) below this never counts, however quiet the room. */
export const MIN_LOUD = 0.04;
/** How far above the gate counts as blowing as hard as you like. */
export const FULL_RANGE = 0.18;
/** Below this strength it is room noise, not breath. */
export const COUNTS = 0.12;

/**
 * 0 is silence, 1 is a mighty blow. `lowShare` is how much of the sound sits
 * under 400 Hz: breath across a microphone is mostly rumble, chatter less so.
 */
export function blowStrength(rms: number, lowShare: number, floor: number): number {
  const gate = Math.max(MIN_LOUD, Math.min(floor, 0.05) * 2.5);
  const loud = Math.min(1, Math.max(0, (rms - gate) / FULL_RANGE));
  const rumble = Math.min(1, Math.max(0.25, (lowShare - 0.35) / 0.35));
  return loud * rumble;
}

/** Stages already reached are kept; a partial stage leaks away while you catch your breath. */
export function fillMeter(meter: number, strength: number, seconds: number): number {
  if (meter >= 1) return 1;
  if (strength > COUNTS) return Math.min(1, meter + (0.2 + 0.35 * strength) * seconds);
  const floor = Math.floor(meter * 3) / 3;
  return Math.max(floor, meter - 0.08 * seconds);
}
