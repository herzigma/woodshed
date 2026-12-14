import { BARS, STEPS_PER_BAR } from '../music/song';

/** Write one step of a lane: into every bar when linked (editBar null), or one bar. */
export function setLane<T>(arr: T[], step: number, value: T, editBar: number | null): T[] {
  const out = arr.slice();
  if (editBar === null) for (let b = 0; b < BARS; b++) out[b * STEPS_PER_BAR + step] = value;
  else out[editBar * STEPS_PER_BAR + step] = value;
  return out;
}

/** The 16 steps of a lane the user is looking at. */
export function viewLane<T>(arr: T[], editBar: number | null): T[] {
  const b = editBar ?? 0;
  return arr.slice(b * STEPS_PER_BAR, b * STEPS_PER_BAR + STEPS_PER_BAR);
}

/** Do the bars of this lane differ from each other? */
export function barsDiffer<T>(arr: T[]): boolean {
  const first = arr.slice(0, STEPS_PER_BAR).join();
  for (let b = 1; b < BARS; b++) if (arr.slice(b * STEPS_PER_BAR, (b + 1) * STEPS_PER_BAR).join() !== first) return true;
  return false;
}

/** Map the global play position to a column in the lane view (-1 if not visible). */
export function playCol(step: number, editBar: number | null): number {
  if (step < 0) return -1;
  if (editBar === null) return step % STEPS_PER_BAR;
  return Math.floor(step / STEPS_PER_BAR) === editBar ? step % STEPS_PER_BAR : -1;
}
