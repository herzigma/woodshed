import { describe, expect, it } from 'vitest';
import { buildChord, melodyRows, melodyScale, mod12, prefersFlats, voiceProgression } from './theory';

describe('buildChord', () => {
  it('spells F Dorian 9th chords the jazz way', () => {
    const sym = (d: number) => buildChord(5, 'dorian', d, 'ninth').symbol;
    expect(sym(0)).toBe('Fm9');
    expect(sym(1)).toBe('Gm11'); // flat-9 swapped for an 11th
    expect(sym(2)).toBe('A♭maj9');
    expect(sym(3)).toBe('B♭9'); // the Dorian IV
    expect(sym(4)).toBe('Cm9');
    expect(sym(5)).toBe('Dm7♭5'); // no harsh flat-9
    expect(sym(6)).toBe('E♭maj9');
  });

  it('gives the classic diatonic 7ths in C major', () => {
    const syms = Array.from({ length: 7 }, (_, d) => buildChord(0, 'ionian', d, 'seventh').symbol);
    expect(syms).toEqual(['Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'G7', 'Am7', 'Bm7♭5']);
    const romans = Array.from({ length: 7 }, (_, d) => buildChord(0, 'ionian', d, 'seventh').roman);
    expect(romans).toEqual(['Imaj7', 'ii7', 'iii7', 'IVmaj7', 'V7', 'vi7', 'viiø7']);
  });

  it('marks borrowed-sounding degrees with flats in Dorian', () => {
    expect(buildChord(2, 'dorian', 2, 'seventh').roman).toBe('♭IIImaj7');
    expect(buildChord(2, 'dorian', 6, 'seventh').roman).toBe('♭VIImaj7');
  });

  it('builds triads when asked', () => {
    expect(buildChord(9, 'aeolian', 0, 'triad').symbol).toBe('Am');
    expect(buildChord(9, 'aeolian', 0, 'triad').tones).toEqual([0, 3, 7]);
  });
});

describe('spelling', () => {
  it('prefers flats in flat keys', () => {
    expect(prefersFlats(5, 'dorian')).toBe(true); // F Dorian = E♭ major notes
    expect(prefersFlats(3, 'ionian')).toBe(true);
    expect(prefersFlats(2, 'dorian')).toBe(false);
    expect(prefersFlats(9, 'aeolian')).toBe(false);
  });
});

describe('melody scales', () => {
  it('pentatonic rows are all in the scale and include home', () => {
    const rows = melodyRows('dorian', 'pentatonic');
    const pcs = melodyScale('dorian', 'pentatonic');
    expect(rows.every((r) => pcs.includes(mod12(r)))).toBe(true);
    expect(rows).toContain(0);
    expect([...rows].sort((a, b) => b - a)).toEqual(rows);
  });
});

describe('voice leading', () => {
  const vamp = [0, 3, 0, 3, 6, 5, 4, 0].map((d) => buildChord(5, 'dorian', d, 'ninth'));
  const voiced = voiceProgression(vamp);

  it('keeps voicings in a comfortable keyboard range', () => {
    for (const v of voiced) {
      expect(Math.min(...v.upper)).toBeGreaterThanOrEqual(50);
      expect(Math.max(...v.upper)).toBeLessThanOrEqual(80);
    }
  });

  it('only uses chord tones', () => {
    voiced.forEach((v, i) => {
      const c = vamp[i];
      const allowed = new Set(c.tones.map((t) => mod12(c.rootPc + t)));
      for (const n of [v.bass, ...v.upper]) expect(allowed.has(mod12(n))).toBe(true);
    });
  });

  it('moves smoothly between chords', () => {
    for (let i = 1; i < voiced.length; i++) {
      const a = voiced[i - 1].upper;
      const b = voiced[i].upper;
      const meanA = a.reduce((x, y) => x + y, 0) / a.length;
      const meanB = b.reduce((x, y) => x + y, 0) / b.length;
      expect(Math.abs(meanA - meanB)).toBeLessThanOrEqual(5);
    }
  });
});
