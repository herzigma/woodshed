import { describe, expect, it } from 'vitest';
import { GUIDE, GUIDE_POCKET, goToGuideStep, guidePocketAt } from './guide';
import {
  KEY_COUNT,
  KEY_LOW,
  KEY_TABS,
  blankPocket,
  inScale,
  isSharpKey,
  monophonic,
  normalizePocket,
  snapToScale,
  stepsOf,
  writeNote,
} from './model';
import { noteEvents } from './engine';
import { POCKET_STARTERS } from './presets';
import { RIFFS } from './riffs';
import { decodeShare, encodePocket, pocketStore } from './store';

const inRange = (m: number) => m >= KEY_LOW && m < KEY_LOW + KEY_COUNT;

describe('the stylus keyboard', () => {
  it('has 20 keys, A to E, with classic tab numbers', () => {
    expect(KEY_TABS).toHaveLength(KEY_COUNT);
    expect(KEY_LOW % 12).toBe(9); // A
    expect((KEY_LOW + KEY_COUNT - 1) % 12).toBe(4); // E
    // 12 naturals numbered 1-12, 8 sharps numbered x.5
    expect(KEY_TABS.filter((_, k) => !isSharpKey(k))).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']);
    expect(KEY_TABS.filter((_, k) => isSharpKey(k))).toHaveLength(8);
  });

  it('snaps safe keys to the nearest scale note', () => {
    // A minor pentatonic: A C D E G
    expect(snapToScale(46, 9, 'minorPent')).toBe(45); // A# -> A
    expect(snapToScale(47, 9, 'minorPent')).toBe(48); // B -> C
    expect(snapToScale(54, 9, 'minorPent')).toBe(55); // F# -> G
    for (let m = 40; m < 80; m++) expect(inScale(snapToScale(m, 9, 'minorPent'), 9, 'minorPent')).toBe(true);
    expect(snapToScale(46, 9, 'chromatic')).toBe(46);
  });
});

describe('recording into a layer', () => {
  it('overdubs: a new note replaces what it covers and trims what runs into it', () => {
    let notes = writeNote([], { step: 0, len: 8, midi: 45 }, 32);
    notes = writeNote(notes, { step: 4, len: 2, midi: 48 }, 32);
    expect(notes).toEqual([
      { step: 0, len: 4, midi: 45 },
      { step: 4, len: 2, midi: 48 },
    ]);
    notes = writeNote(notes, { step: 4, len: 4, midi: 50 }, 32);
    expect(notes).toEqual([
      { step: 0, len: 4, midi: 45 },
      { step: 4, len: 4, midi: 50 },
    ]);
  });

  it('never lets a note run past the end of the loop', () => {
    expect(writeNote([], { step: 30, len: 8, midi: 45 }, 32)).toEqual([{ step: 30, len: 2, midi: 45 }]);
  });

  it('keeps layers monophonic, like one stylus', () => {
    expect(
      monophonic([
        { step: 4, len: 4, midi: 50 },
        { step: 0, len: 8, midi: 45 },
        { step: 4, len: 2, midi: 52 },
      ]),
    ).toEqual([
      { step: 0, len: 4, midi: 45 },
      { step: 4, len: 2, midi: 52 },
    ]);
  });

  it('plays a note that wraps the loop end and starts the next on the same step', () => {
    const tr = { ...blankPocket().tracks[0], notes: [{ step: 28, len: 4, midi: 45 }, { step: 0, len: 2, midi: 48 }] };
    expect(noteEvents(tr, 0, 32)).toEqual({ start: tr.notes[1], endsHere: true });
    expect(noteEvents(tr, 2, 32)).toEqual({ start: null, endsHere: true });
  });
});

describe('saving and sharing', () => {
  it('round-trips through a share link', () => {
    const song = POCKET_STARTERS[0].song;
    expect(normalizePocket(decodeShare(encodePocket(song)))).toEqual(song);
  });

  it('repairs junk instead of crashing', () => {
    const s = normalizePocket({ bpm: 9999, bars: 3, tracks: [{ notes: [{ step: 2, len: 2, midi: 12 }] }], beat: { kick: 'x' } });
    expect(s.bpm).toBeLessThanOrEqual(180);
    expect([1, 2, 4]).toContain(s.bars);
    expect(s.tracks).toHaveLength(3);
    for (const n of s.tracks[0].notes) expect(inRange(n.midi)).toBe(true);
    expect(normalizePocket(null)).toEqual(normalizePocket(blankPocket()));
  });
});

describe('starter pockets', () => {
  for (const st of POCKET_STARTERS) {
    it(`"${st.name}" is valid, playable and monophonic`, () => {
      expect(normalizePocket(st.song)).toEqual(st.song);
      for (const tr of st.song.tracks) {
        expect(monophonic(tr.notes)).toEqual(tr.notes);
        for (const n of tr.notes) {
          expect(inRange(n.midi)).toBe(true);
          expect(n.step + n.len).toBeLessThanOrEqual(stepsOf(st.song));
        }
      }
    });
  }
});

describe('follow-the-lights riffs', () => {
  for (const r of RIFFS) {
    it(`"${r.name}" fits on the keyboard`, () => {
      expect(r.notes.length).toBeGreaterThan(4);
      for (const n of r.notes) expect(inRange(n.midi)).toBe(true);
    });
  }
});

describe('the Stylus guide', () => {
  it('can be completed start to finish with "Show me"', () => {
    const ev = new Map([
      ['play', 1],
      ['slide', 1],
      ['note', 20],
      ['riff:done', 1],
      ['share', 1],
    ]);
    let song = blankPocket();
    for (const step of GUIDE) {
      if (step.start) song = normalizePocket(step.start(song));
      if (step.solve) song = normalizePocket(step.solve(song));
      expect(step.check(song, ev), step.id).toBe(true);
    }
  });

  it('does not count a step done before you do it', () => {
    let song = blankPocket();
    for (const step of GUIDE) {
      if (step.start) song = normalizePocket(step.start(song));
      if (step.solve) expect(step.check(song, new Map()), step.id).toBe(false);
      if (step.solve) song = normalizePocket(step.solve(song));
    }
  });

  it('starts its own pocket when you reach the build steps from a finished one', () => {
    const beatIdx = GUIDE.findIndex((g) => g.id === 'beat');
    pocketStore.replace(POCKET_STARTERS[0].song);
    expect(goToGuideStep(beatIdx)).toBe(true);
    expect(pocketStore.get().name).toBe(GUIDE_POCKET);
    expect(GUIDE[beatIdx].check(pocketStore.get(), new Map())).toBe(false);
    // Moving on keeps your work; undo brings the starter back.
    expect(goToGuideStep(beatIdx + 1)).toBe(false);
    pocketStore.undo();
    expect(pocketStore.get().name).toBe(POCKET_STARTERS[0].song.name);
  });

  it('fills in earlier build steps when you jump ahead', () => {
    const bassIdx = GUIDE.findIndex((g) => g.id === 'bass');
    const s = guidePocketAt(bassIdx);
    for (let j = GUIDE.findIndex((g) => g.id === 'beat'); j < bassIdx; j++) expect(GUIDE[j].check(s, new Map()), GUIDE[j].id).toBe(true);
    expect(GUIDE[bassIdx].check(s, new Map())).toBe(false);
  });
});
