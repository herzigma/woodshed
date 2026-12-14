// Starter pockets. All original, except "Mountain King Hop", which borrows
// Edvard Grieg's 1875 theme from Peer Gynt (public domain).

import { type PocketSong, type StylusNote, blankPocket, defaultTracks, emptyBeat, normalizePocket, pp } from './model';

export interface PocketStarter {
  id: string;
  name: string;
  blurb: string;
  song: PocketSong;
}

/** Notes from [step, len, midi] triples. */
const N = (...t: [number, number, number][]): StylusNote[] => t.map(([step, len, midi]) => ({ step, len, midi }));

function pocket(p: Partial<Omit<PocketSong, 'beat'>> & { beat?: Partial<PocketSong['beat']>; notes?: StylusNote[][] }) {
  const b = blankPocket();
  const tracks = defaultTracks().map((t, i) => ({ ...t, ...(p.tracks?.[i] ?? {}), notes: p.notes?.[i] ?? [] }));
  return normalizePocket({ ...b, ...p, beat: { ...emptyBeat(), ...(p.beat ?? {}) }, tracks });
}

// Keyboard notes, bottom A to top E (the layer's range sets the octave you hear).
const A = 45, Bb = 46, B = 47, C = 48, D = 50, Eb = 51, E = 52, F = 53, G = 55, a = 57, c = 60, d = 62, e = 64;

export const POCKET_STARTERS: PocketStarter[] = [
  {
    id: 'robot-picnic',
    name: 'Robot Picnic',
    blurb: 'Bouncy electro in A minor: a buzzy bass, a call-and-answer riff, an empty Lead layer for you.',
    song: pocket({
      name: 'Robot Picnic',
      bpm: 116,
      swing: 54,
      bars: 2,
      key: 9,
      scale: 'minorPent',
      tracks: defaultTracks().map((t, i) => (i === 1 ? { ...t, octave: 1 as const } : t)),
      beat: {
        kick: pp('X.....x.X.......X.....x.X.x.....'),
        snare: pp('....X.......X.......X.......X...'),
        clap: pp('............................x...'),
        hat: pp('x.o.x.o.x.o.x.o.x.o.x.o.x.o.x...'),
        ohat: pp('..............................x.'),
        zap: pp('...............................o'),
      },
      notes: [
        N([0, 2, A], [3, 1, A], [6, 1, a], [8, 2, E], [11, 1, G], [12, 2, A], [14, 2, C],
          [16, 2, A], [19, 1, A], [22, 1, a], [24, 2, D], [27, 1, E], [28, 2, G], [30, 2, E]),
        N([2, 1, a], [3, 1, c], [4, 2, d], [7, 1, c], [8, 2, a], [10, 1, G], [12, 3, a],
          [18, 1, a], [19, 1, c], [20, 2, e], [23, 1, d], [24, 1, c], [25, 1, a], [26, 2, G], [28, 4, E]),
        [],
      ],
      fx: { echo: 0.25, space: 0.18, crunch: 0.12, warmth: 0.3 },
    }),
  },
  {
    id: 'space-postcard',
    name: 'Space Postcard',
    blurb: 'Slow and dreamy in D minor: a long vibrato melody floating on echo.',
    song: pocket({
      name: 'Space Postcard',
      bpm: 84,
      swing: 50,
      bars: 4,
      key: 2,
      scale: 'minor',
      beat: {
        kick: pp('X.........x.....'),
        clap: pp('....x.......x...'),
        hat: pp('o.o.o.o.o.o.o.o.'),
        ohat: pp('..............................o.'),
      },
      notes: [
        N([0, 6, D], [6, 2, D], [10, 4, D], [16, 6, Bb], [22, 2, Bb], [26, 4, Bb],
          [32, 6, F], [38, 2, F], [42, 4, F], [48, 6, C], [54, 2, C], [58, 4, C]),
        [],
        N([0, 6, a], [6, 2, G], [8, 4, F], [12, 4, E], [16, 8, D], [24, 4, F], [28, 4, G],
          [32, 6, a], [38, 2, c], [40, 4, a], [44, 4, F], [48, 6, G], [54, 2, E], [56, 8, D]),
      ],
      fx: { echo: 0.55, space: 0.45, crunch: 0.05, warmth: 0.4 },
    }),
  },
  {
    id: 'mountain-king',
    name: 'Mountain King Hop',
    blurb: "Grieg's In the Hall of the Mountain King (1875, public domain) on a four-on-the-floor beat.",
    song: pocket({
      name: 'Mountain King Hop',
      bpm: 124,
      swing: 52,
      bars: 4,
      key: 9,
      scale: 'chromatic',
      beat: {
        kick: pp('X...x...X...x...'),
        snare: pp('....X.......X...'),
        hat: pp('xoxoxoxoxoxoxoxo'),
        tom: pp('............................................................x.xx'),
        cowbell: pp('..x...........................x.'),
      },
      notes: [
        N([0, 2, A], [4, 2, A], [8, 2, A], [12, 2, A], [16, 2, B], [20, 2, B], [24, 2, Bb], [28, 2, Bb],
          [32, 2, A], [36, 2, A], [40, 2, A], [44, 2, A], [48, 2, E], [52, 2, E], [56, 2, E], [60, 2, E]),
        N([0, 2, A], [2, 2, B], [4, 2, C], [6, 2, D], [8, 2, E], [10, 2, C], [12, 4, E],
          [16, 2, Eb], [18, 2, B], [20, 4, Eb], [24, 2, D], [26, 2, Bb], [28, 4, D],
          [32, 2, A], [34, 2, B], [36, 2, C], [38, 2, D], [40, 2, E], [42, 2, C], [44, 2, E], [46, 2, a],
          [48, 2, G], [50, 2, E], [52, 2, C], [54, 2, E], [56, 8, G]),
        [],
      ],
      fx: { echo: 0.15, space: 0.2, crunch: 0.2, warmth: 0.3 },
    }),
  },
  {
    id: 'blank',
    name: 'Empty pocket',
    blurb: 'Just a simple beat, so you can start jamming right away.',
    song: pocket({
      name: 'My pocket jam',
      bpm: 100,
      bars: 2,
      beat: {
        kick: pp('X.......X.x.....'),
        snare: pp('....X.......X...'),
        hat: pp('x.x.x.x.x.x.x.x.'),
      },
    }),
  },
];
