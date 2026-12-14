import { describe, expect, it } from 'vitest';
import { LESSONS } from '../lessons/lessons';
import { melodyRows } from '../music/theory';
import { pat } from '../music/song';
import { HINT_LEVELS, applyPart, compare, comparePart, partHint, solved, stepName } from './check';
import { kit, practiceSong } from './build';
import { DRILLS, youtubeSearch } from './drills';
import { drillSongs, drillView, starsFor } from './session';

const LESSON_IDS = new Set([...LESSONS.map((l) => l.id), 'mixed']);

describe('every drill', () => {
  it('has a unique id and a real lesson', () => {
    expect(new Set(DRILLS.map((d) => d.id)).size).toBe(DRILLS.length);
    for (const d of DRILLS) expect(LESSON_IDS.has(d.lesson), d.id).toBe(true);
  });

  it('gives every lesson some practice, plus whole-beat exercises', () => {
    for (const id of LESSON_IDS) expect(DRILLS.filter((d) => d.lesson === id).length, id).toBeGreaterThanOrEqual(3);
  });

  for (const d of DRILLS) {
    describe(d.id, () => {
      const { setup, target } = drillSongs(d);

      it('starts unsolved, with every compared part wrong', () => {
        expect(solved(setup, target, d.parts)).toBe(false);
        for (const p of d.parts) expect(comparePart(setup, target, p).ok, `${d.id} ${p.kind}`).toBe(false);
      });

      it('is solved by filling in its parts, in any order', () => {
        const forward = d.parts.reduce((s, p) => applyPart(s, target, p), setup);
        const backward = [...d.parts].reverse().reduce((s, p) => applyPart(s, target, p), setup);
        expect(solved(forward, target, d.parts)).toBe(true);
        expect(solved(backward, target, d.parts)).toBe(true);
      });

      it('has a hint at every level for every part', () => {
        for (const p of d.parts)
          for (let level = 0; level < HINT_LEVELS; level++) {
            const h = partHint(setup, target, p, level);
            expect(h.length, `${p.kind} level ${level}`).toBeGreaterThan(10);
            expect(h).not.toMatch(/undefined|NaN|null/);
          }
      });

      it('only uses melody notes the grid can show', () => {
        const rows = melodyRows(target.mode, target.melodyScale);
        for (const n of target.melody) expect(rows, `${d.id} semi ${n.semi}`).toContain(n.semi);
      });

      it('has a view, a takeaway and (if it cites one) a full record reference', () => {
        expect(drillView(d.id)).not.toBeNull();
        expect(d.takeaway.length).toBeGreaterThan(20);
        if (d.ref) {
          expect(d.ref.artist && d.ref.title && d.ref.note).toBeTruthy();
          expect(d.ref.year).toBeGreaterThan(1900);
          expect(youtubeSearch(d.ref)).toMatch(/^https:\/\/www\.youtube\.com\/results\?search_query=/);
        }
      });
    });
  }
});

describe('checking', () => {
  const target = practiceSong({ drums: kit({ kick: 'x......x..x.....', snare: '....x.......x...' }) });

  it('counts right, missing and extra hits without saying where', () => {
    const mine = practiceSong({ drums: kit({ kick: 'x.x.......x.....' }) });
    const [kick, snare] = compare(mine, target, [
      { kind: 'drum', id: 'kick' },
      { kind: 'drum', id: 'snare' },
    ]);
    expect(kick.ok).toBe(false);
    expect(kick.detail).toBe('2 of 3 right in each bar · 1 missing · 1 extra.');
    expect(snare.detail).toBe('0 of 2 right in each bar · 2 missing.');
  });

  it('spots a pattern entered in bar 1 only', () => {
    const mine = practiceSong({ drums: kit({ kick: 'x......x..x.....' + '.'.repeat(48) }) });
    expect(comparePart(mine, target, { kind: 'drum', id: 'kick' }).detail).toMatch(/All bars/);
  });

  it('hints go from how many to exactly where', () => {
    const mine = practiceSong();
    const p = { kind: 'drum', id: 'kick' } as const;
    expect(partHint(mine, target, p, 0)).toMatch(/3 times in each bar/);
    expect(partHint(mine, target, p, 1)).toBe('There\'s a kick on step 1 (beat 1).');
  });

  it('names steps the way drummers count', () => {
    expect(stepName(0)).toBe('step 1 (beat 1)');
    expect(stepName(10)).toBe('step 11 (the “and” of 3)');
    expect(stepName(7)).toBe('step 8 (the “a” of 2)');
  });

  it('can require ghost notes to be ghost notes', () => {
    const t = practiceSong({ drums: { ...kit({}), snare: pat('....X..o....X..o') } });
    const mine = practiceSong({ drums: { ...kit({}), snare: pat('....X..x....X..x') } });
    expect(comparePart(mine, t, { kind: 'drum', id: 'snare' }).ok).toBe(true);
    expect(comparePart(mine, t, { kind: 'drum', id: 'snare', vel: true }).ok).toBe(false);
  });
});

describe('stars', () => {
  const base = { hints: [], levels: {}, authored: 0, reveals: 0, answer: false, results: null, stars: null };
  it('3 on your own, 2 with hints, 1 with fill-ins, 0 for the answer', () => {
    expect(starsFor(base)).toBe(3);
    expect(starsFor({ ...base, hints: ['x'] })).toBe(2);
    expect(starsFor({ ...base, hints: ['x'], reveals: 1 })).toBe(1);
    expect(starsFor({ ...base, answer: true })).toBe(0);
  });
});
