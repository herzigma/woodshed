// Starter beats. All original material written for Woodshed: the patterns use
// genre conventions (boom-bap backbeats, Dorian vamps, descending loops), not
// transcriptions of any record.

import { type MelodyNote, type Song, bassPat, blankSong, emptyDrums, pat } from './song';

function n(step: number, semi: number, len = 2, v: 1 | 2 | 3 = 2): MelodyNote {
  return { step, semi, len, v };
}

function song(p: Omit<Partial<Song>, 'drums'> & { drums?: Partial<Song['drums']> }): Song {
  const base = blankSong();
  return {
    ...base,
    ...p,
    drums: { ...emptyDrums(), ...(p.drums ?? {}) },
    sounds: { ...base.sounds, ...(p.sounds ?? {}) },
    fx: { ...base.fx, ...(p.fx ?? {}) },
  } as Song;
}

export interface Starter {
  id: string;
  name: string;
  blurb: string;
  song: Song;
}

export const STARTERS: Starter[] = [
  {
    id: 'night-drive',
    name: 'Night Drive',
    blurb: 'F Dorian vamp at 91 BPM. Rhodes, upright bass, a muted-trumpet line, swung hats. Late-night jazz rap.',
    song: song({
      name: 'Night Drive',
      bpm: 91,
      swing: 60,
      key: 5,
      mode: 'dorian',
      chordColor: 'ninth',
      chords: [0, null, 3, null, 0, null, 3, null],
      drums: {
        kick: pat('X.........X....x'),
        snare: pat('....X..o....X..o'),
        hat: pat('xoxoxoxoxoxoxo.o'),
        ohat: pat('..............x.'),
      },
      bass: bassPat('R . . . . . 5 . . . 8 . . 7 . up'),
      comp: pat('X......x........'),
      compLen: 0.95,
      melody: [
        n(6, 10),
        n(8, 12),
        n(10, 15, 3),
        n(14, 12),
        n(18, 10),
        n(20, 7, 6),
        n(38, 15),
        n(40, 17),
        n(42, 15),
        n(44, 12, 4),
        n(50, 10),
        n(52, 7),
        n(54, 3),
        n(56, 7, 6),
      ],
      melodyScale: 'pentatonic',
      sounds: { keys: 'rhodes', lead: 'horn', bass: 'pizz', kit: 'jazz' },
      fx: { dust: 0.45, warmth: 0.45, wobble: 0.3, space: 0.3, punch: 0.45 },
    }),
  },
  {
    id: 'brownstone',
    name: 'Brownstone Steps',
    blurb: 'A descending C Dorian loop at 96 BPM: the bass walks down as the chords fall. Flute answers in the gaps.',
    song: song({
      name: 'Brownstone Steps',
      bpm: 96,
      swing: 58,
      key: 0,
      mode: 'dorian',
      chordColor: 'ninth',
      chords: [0, null, 6, null, 5, null, 4, null],
      drums: {
        kick: pat('X.x...X...X.....'),
        snare: pat('....X.......X...'),
        hat: pat('x.x.x.xox.x.x.x.'),
        shaker: pat('..o...o...o...o.'),
      },
      bass: bassPat('R . . . . . . 5 . . R . . . . dn'),
      comp: pat('X.......x.......'),
      compLen: 0.6,
      melody: [n(18, 19), n(20, 17), n(22, 15), n(24, 12, 4), n(50, 15), n(52, 12), n(54, 10), n(56, 7, 6)],
      melodyScale: 'pentatonic',
      sounds: { keys: 'rhodes', lead: 'flute', bass: 'pizz', kit: 'jazz' },
      fx: { dust: 0.4, warmth: 0.4, wobble: 0.25, space: 0.3, punch: 0.5 },
    }),
  },
  {
    id: 'sunday',
    name: 'Sunday Vibes',
    blurb: 'A ii–V–I in E♭ major at 88 BPM with a jazz ride, walking bass and vibraphone. Bright and easy.',
    song: song({
      name: 'Sunday Vibes',
      bpm: 88,
      swing: 62,
      key: 3,
      mode: 'ionian',
      chordColor: 'ninth',
      chords: [1, null, 4, null, 0, null, 5, null],
      drums: {
        kick: pat('X.......X.x.....'),
        snare: pat('....X.......X..o'),
        ride: pat('x...x..xx...x..x'),
        hat: pat('....x.......x...'),
      },
      bass: bassPat('R . . . 3 . . . 5 . . . up . . .'),
      comp: pat('X.....x.....x...'),
      compLen: 0.5,
      melody: [n(2, 7), n(4, 9), n(6, 12, 4), n(22, 14), n(24, 12, 6), n(34, 16), n(36, 14), n(38, 12, 4), n(54, 9), n(56, 7, 6)],
      melodyScale: 'pentatonic',
      sounds: { keys: 'rhodes', lead: 'vibes', bass: 'pizz', kit: 'jazz' },
      fx: { dust: 0.3, warmth: 0.35, wobble: 0.2, space: 0.35, punch: 0.35 },
    }),
  },
  {
    id: 'basement',
    name: 'Basement Tape',
    blurb: 'A minor, organ and flute at 86 BPM, heavy dust. The i–iv minor loop that never gets old.',
    song: song({
      name: 'Basement Tape',
      bpm: 86,
      swing: 57,
      key: 9,
      mode: 'aeolian',
      chordColor: 'ninth',
      chords: [0, null, null, null, 3, null, null, null],
      drums: {
        kick: pat('X......xX.......'),
        snare: pat('....X.......X..o'),
        ohat: pat('..o...o...o...o.'),
        shaker: pat('xoxoxoxoxoxoxoxo'),
      },
      bass: bassPat('R . . . . . . R R . . . 5v . . up'),
      comp: pat('X...............'),
      compLen: 1,
      melody: [n(4, 12, 2), n(6, 15, 2), n(8, 17, 6), n(36, 19, 2), n(38, 17, 2), n(40, 15, 2), n(42, 12, 6)],
      melodyScale: 'pentatonic',
      sounds: { keys: 'organ', lead: 'flute', bass: 'pizz', kit: 'jazz' },
      fx: { dust: 0.6, warmth: 0.5, wobble: 0.35, space: 0.25, punch: 0.4 },
    }),
  },
  {
    id: 'empty',
    name: 'Empty crate',
    blurb: 'A blank page in D Dorian. Start from nothing.',
    song: song({ name: 'Untitled groove', swing: 58, chordColor: 'ninth', comp: pat('X...............') }),
  },
];

/** Chord loops that work in each mode (scale degrees, one per bar). */
export const PROGRESSIONS: Record<string, { name: string; bars: number[] }[]> = {
  dorian: [
    { name: 'Dorian vamp', bars: [0, 3, 0, 3] },
    { name: 'Slow vamp', bars: [0, 0, 3, 3] },
    { name: 'Steps down', bars: [0, 6, 5, 4] },
    { name: 'Up and back', bars: [0, 2, 3, 2] },
    { name: 'Wander', bars: [0, 4, 3, 6] },
  ],
  aeolian: [
    { name: 'i–iv', bars: [0, 3, 0, 3] },
    { name: 'Cinematic', bars: [0, 5, 2, 6] },
    { name: 'Rocking', bars: [0, 6, 5, 6] },
    { name: 'Rise', bars: [5, 6, 0, 0] },
  ],
  ionian: [
    { name: 'ii–V–I–vi', bars: [1, 4, 0, 5] },
    { name: 'Turnaround', bars: [0, 5, 1, 4] },
    { name: 'Step down', bars: [3, 2, 1, 0] },
    { name: 'I–IV', bars: [0, 3, 0, 3] },
  ],
  mixolydian: [
    { name: 'Soul vamp', bars: [0, 6, 3, 0] },
    { name: 'I–IV', bars: [0, 3, 0, 3] },
    { name: 'Gospel', bars: [0, 3, 6, 3] },
  ],
};
