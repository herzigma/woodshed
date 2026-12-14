import { describe, expect, it } from 'vitest';
import { rollBass, rollChords, rollDrums, rollMelody } from './dice';
import { STARTERS } from './presets';
import {
  DRUM_IDS,
  HALVES,
  TOTAL_STEPS,
  bassMidi,
  blankSong,
  derive,
  isChordTone,
  normalizeSong,
  resolvedDegrees,
} from './song';
import { melodyScale, mod12 } from './theory';

describe('normalizeSong', () => {
  it('repairs garbage into a valid song', () => {
    const s = normalizeSong({ bpm: 95, drums: { kick: [3] }, chords: [2] });
    expect(s.bpm).toBe(95);
    for (const d of DRUM_IDS) expect(s.drums[d]).toHaveLength(TOTAL_STEPS);
    expect(s.drums.kick[0]).toBe(3);
    expect(s.chords).toHaveLength(HALVES);
    expect(s.bass).toHaveLength(TOTAL_STEPS);
    expect(normalizeSong(null).v).toBe(1);
  });
});

describe('chords over time', () => {
  it('holds a chord until the next one, wrapping around the loop', () => {
    const s = { ...blankSong(), chords: [null, null, 3, null, null, null, 0, null] };
    expect(resolvedDegrees(s)).toEqual([0, 0, 3, 3, 3, 3, 0, 0]);
  });

  it('derives the sounding chord per half bar', () => {
    const s = { ...blankSong(), key: 5, mode: 'dorian' as const, chordColor: 'ninth' as const, chords: [0, null, 3, null, 0, null, 3, null] };
    const d = derive(s);
    expect(d.halfChords.map((c) => c.symbol)).toEqual(['Fm9', 'Fm9', 'B♭9', 'B♭9', 'Fm9', 'Fm9', 'B♭9', 'B♭9']);
  });
});

describe('bass follows the chords', () => {
  const s = { ...blankSong(), key: 5, mode: 'dorian' as const, chords: [0, null, 3, null, 0, null, 3, null] };
  it('resolves degrees to the right notes', () => {
    expect(bassMidi(s, 0, 'R')).toBe(41); // F2
    expect(bassMidi(s, 0, '5')).toBe(48); // C3
    expect(bassMidi(s, 0, '8')).toBe(53); // F3
    expect(bassMidi(s, 16, 'R')).toBe(34); // B♭1
  });
  it('approach notes lead a half step into the next chord', () => {
    expect(bassMidi(s, 15, 'up')).toBe(45); // A2 -> B♭2
    expect(mod12(bassMidi(s, 31, 'up') + 1)).toBe(5); // into F
  });
});

describe('starter beats', () => {
  for (const st of STARTERS) {
    it(`${st.name} is a valid song`, () => {
      const s = normalizeSong(st.song);
      for (const d of DRUM_IDS) expect(s.drums[d]).toHaveLength(TOTAL_STEPS);
      const pcs = melodyScale(s.mode, s.melodyScale);
      for (const n of s.melody) {
        expect(n.step + n.len).toBeLessThanOrEqual(TOTAL_STEPS);
        expect(pcs).toContain(mod12(n.semi));
      }
      // Monophonic melody: no overlapping notes.
      const sorted = [...s.melody].sort((a, b) => a.step - b.step);
      for (let i = 1; i < sorted.length; i++) expect(sorted[i].step).toBeGreaterThanOrEqual(sorted[i - 1].step + sorted[i - 1].len);
    });
  }
});

describe('dice', () => {
  const base = normalizeSong(STARTERS[0].song);
  it('drums always keep the backbone', () => {
    for (let i = 0; i < 50; i++) {
      const d = rollDrums(base);
      expect(d.kick[0]).toBeGreaterThan(0);
      expect(d.snare[4]).toBeGreaterThan(0);
      expect(d.snare[12]).toBeGreaterThan(0);
    }
  });
  it('bass starts on the root', () => {
    for (let i = 0; i < 50; i++) expect(rollBass(base)[0]).toBe('R');
  });
  it('chords stay in range and start with a chord', () => {
    for (let i = 0; i < 50; i++) {
      const c = rollChords(base);
      expect(c).toHaveLength(HALVES);
      expect(c[0]).not.toBeNull();
      for (const d of c) if (d !== null) expect(d).toBeGreaterThanOrEqual(0);
    }
  });
  it('melodies are in scale, in bounds, and land on chord tones at phrase ends', () => {
    const pcs = melodyScale(base.mode, base.melodyScale);
    for (let i = 0; i < 50; i++) {
      const mel = rollMelody(base);
      expect(mel.length).toBeGreaterThan(0);
      for (const n of mel) {
        expect(n.step + n.len).toBeLessThanOrEqual(TOTAL_STEPS);
        expect(n.len).toBeGreaterThan(0);
        expect(pcs).toContain(mod12(n.semi));
      }
      const long = mel.filter((n) => n.len >= 4);
      expect(long.some((n) => isChordTone(base, n.step, n.semi))).toBe(true);
    }
  });
});
