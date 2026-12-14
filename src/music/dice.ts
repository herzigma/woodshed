// Constrained randomizers ("roll the dice"). Each one respects the key,
// scale and genre conventions, so a roll is a starting point, not noise.

import { PROGRESSIONS } from './presets';
import {
  type BassDeg,
  type MelodyNote,
  type Song,
  type Vel,
  STEPS_PER_BAR,
  TOTAL_STEPS,
  BARS,
  isChordTone,
} from './song';
import { melodyRows } from './theory';

const chance = (p: number) => Math.random() < p;
const pick = <T>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

function repeatBar(bar: Vel[]): Vel[] {
  return Array.from({ length: TOTAL_STEPS }, (_, i) => bar[i % STEPS_PER_BAR]);
}

export function rollDrums(song: Song): Song['drums'] {
  const kick: Vel[] = Array(16).fill(0);
  const snare: Vel[] = Array(16).fill(0);
  const hat: Vel[] = Array(16).fill(0);
  const ohat: Vel[] = Array(16).fill(0);
  kick[0] = 3;
  const extra: [number, number][] = [
    [10, 0.65],
    [6, 0.35],
    [2, 0.3],
    [7, 0.25],
    [15, 0.25],
    [11, 0.18],
    [3, 0.12],
  ];
  for (const [s, p] of extra) if (chance(p)) kick[s] = chance(0.5) ? 2 : 3;
  snare[4] = 3;
  snare[12] = 3;
  for (const s of [7, 15, 10, 2]) if (chance(0.28) && !kick[s]) snare[s] = 1;
  const style = pick(['8ths', '16ths', '16ths', 'offbeat']);
  for (let s = 0; s < 16; s++) {
    if (style === '8ths') hat[s] = s % 2 === 0 ? (s % 4 === 0 ? 2 : 2) : 0;
    else if (style === '16ths') hat[s] = s % 2 === 0 ? 2 : 1;
    else hat[s] = s % 4 === 2 ? 2 : s % 2 === 0 ? 1 : 0;
  }
  if (chance(0.45)) {
    hat[14] = 0;
    ohat[14] = 2;
  }
  return {
    ...song.drums,
    kick: repeatBar(kick),
    snare: repeatBar(snare),
    hat: repeatBar(hat),
    ohat: repeatBar(ohat),
  };
}

export function rollBass(song: Song): Song['bass'] {
  const bar: (BassDeg | null)[] = Array(16).fill(null);
  const kicks = song.drums.kick.slice(0, 16).map((v) => v > 0);
  bar[0] = 'R';
  for (let s = 1; s < 16; s++) {
    if (kicks[s] && chance(0.8)) bar[s] = pick(['R', 'R', '8', '5']);
  }
  // Something between kicks.
  const gaps = [6, 7, 8, 13].filter((s) => !bar[s]);
  if (gaps.length && chance(0.75)) bar[pick(gaps)] = pick(['5', '7', '5v', '3']);
  if (chance(0.6)) bar[15] = pick(['up', 'up', 'dn']);
  return Array.from({ length: TOTAL_STEPS }, (_, i) => bar[i % 16]);
}

export function rollChords(song: Song): Song['chords'] {
  const list = PROGRESSIONS[song.mode] ?? PROGRESSIONS.dorian;
  const current = JSON.stringify(song.chords);
  for (let tries = 0; tries < 8; tries++) {
    const prog = pick(list);
    const chords: (number | null)[] = [];
    prog.bars.forEach((d, i) => {
      const prev = i > 0 ? prog.bars[i - 1] : null;
      chords.push(d === prev ? null : d, null);
    });
    if (JSON.stringify(chords) !== current) return chords;
  }
  return song.chords;
}

/** Call-and-response melody: a motif, an answer, the motif again, a resolution. */
export function rollMelody(song: Song): MelodyNote[] {
  const rows = melodyRows(song.mode, song.melodyScale === 'chromatic' ? 'mode' : song.melodyScale)
    .filter((s) => s >= 0 && s <= 17)
    .sort((a, b) => a - b);
  const idxOf = (semi: number) => Math.max(0, rows.indexOf(semi));
  const motif: { at: number; len: number; dir: number }[] = [];
  let at = pick([2, 3, 6, 7]);
  const count = pick([3, 4, 4, 5]);
  for (let i = 0; i < count && at < 15; i++) {
    const len = pick([1, 2, 2, 2, 3]);
    motif.push({ at, len, dir: i === 0 ? 0 : pick([-2, -1, -1, 1, 1, 2]) });
    at += len + (chance(0.3) ? 1 : 0);
  }
  const notes: MelodyNote[] = [];
  const startIdx = idxOf(pick(rows.filter((s) => s >= 5 && s <= 12)) ?? 7);
  const place = (barOff: number, transpose: number, landLong: boolean) => {
    let idx = Math.min(rows.length - 1, Math.max(0, startIdx + transpose));
    motif.forEach((m, i) => {
      idx = Math.min(rows.length - 1, Math.max(0, idx + m.dir));
      const step = barOff + m.at;
      let semi = rows[idx];
      // Land on chord tones on strong steps and at the end of the phrase.
      if ((m.at % 4 === 0 || i === motif.length - 1) && !isChordTone(song, step, semi)) {
        const near = [idx - 1, idx + 1, idx - 2, idx + 2].map((k) => rows[k]).find((s) => s !== undefined && isChordTone(song, step, s));
        if (near !== undefined) semi = near;
      }
      const len = i === motif.length - 1 && landLong ? Math.max(m.len, 4) : m.len;
      notes.push({ step, semi, len: Math.min(len, barOff + 16 - step), v: m.at % 4 === 0 ? 3 : 2 });
    });
  };
  place(0, 0, false); // call
  place(32, pick([0, 1, -1]), true); // call again, answered differently
  // Short answers in bars 2 and 4 on chord tones. Bar 4 always answers, so the loop resolves.
  for (const barOff of [16, 48]) {
    if (barOff === 16 && chance(0.25)) continue;
    const step = barOff + pick([2, 4, 6]);
    const targets = rows.filter((s) => isChordTone(song, step, s) && s >= 0 && s <= 14);
    const semi = pick(targets.length ? targets : rows);
    notes.push({ step, semi, len: pick([4, 6]), v: 2 });
  }
  return notes.filter((n) => n.step < TOTAL_STEPS && n.step + n.len <= BARS * STEPS_PER_BAR);
}
