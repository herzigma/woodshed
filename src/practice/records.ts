// Drills built on real records: drum breaks and chord progressions, as
// documented by the sources in RESEARCH.md ("Records in the drills"). Only the
// patterns are used; the sounds are Woodshed's own. Where sources disagree
// about a hit, the hit is left out.
//
// Steps in the comments are 1-16, as drummers count them; pattern strings are
// one character per 16th: x normal, X accent, o ghost, . rest.

import { type Drill, drumParts, kit, practiceSong } from './build';
import { STARTERS } from '../music/presets';
import { type Song, normalizeSong } from '../music/song';
import { type ModeId } from '../music/theory';

const HEIN = 'Transcription: Ethan Hein’s breakbeat collection.';

// ---------------------------------------------------------------- breaks

/** Impeach the President, opening bar: kick 1 8 9 15, snare 5 13, hat 1 3 5 7 8 9 13 15, open hat 11. */
const IMPEACH = { kick: 'x......xx.....x.', snare: '....x.......x...', hat: 'x.x.x.xxx...x.x.', ohat: '..........x.....' };
/** When the Levee Breaks, the drum intro: kick 1 8 11 12, snare 5 13, hat on the 8ths. */
const LEVEE = { kick: 'x......x..xx....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' };
/** The Big Beat, intro: kick 1 4 7 9, snare (flammed, with hand claps) 5 13, no hats. */
const BIG_BEAT = { kick: 'x..x..x.x.......', snare: '....X.......X...' };
/** It's a New Day, opening drums: kick 1 3 11 12 16, snare 5 13, hat on the 8ths. */
const NEW_DAY = { kick: 'x.x.......xx...x', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' };
/** Funky Drummer, the part every source agrees on: kick 1 3 11 14, snare 5 13 with ghosts 8 10 12, hats on every 16th, open on 14. */
const FUNKY = { kick: 'x.x.......x..x..', snare: '....x..o.o.ox...', hat: 'xxxxxxxxxxxxx.xx', ohat: '.............x..' };
/** Ashley's Roachclip, 3:30: kick 1 3 7 10 11, snare 5 13, hat 1 3 5 7 9 13 15, open hat 11, tambourine on every 16th. */
const ROACHCLIP = { kick: 'x.x...x..xx.....', snare: '....x.......x...', hat: 'x.x.x.x.x...x.x.', ohat: '..........x.....', shaker: 'oxoxoxoxoxoxoxox' };
/** Synthetic Substitution, the intro: kick 1 3 8 10 11 12 16, snare 5 13, hat on the 8ths. */
const SYNTH_SUB = { kick: 'x.x....x.xxx...x', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' };
/** Take Me to the Mardi Gras, the 2-bar intro (without its bells). */
const MARDI_GRAS = {
  kick: 'x.........x..x..' + 'x..x......x.....',
  snare: '....x.......x...' + '....x..x.x..x...',
  hat: 'x.x.x.xxx.x.x.xx' + 'x...x.xxx.x.x...',
  ohat: '................' + '..............x.',
};
/** Amen, Brother: four bars. Bars 1-2 are the same; 3 and 4 vary. Ride on the 8ths. */
const AMEN_12 = { kick: 'x.x.......xx....', snare: '....x..x.x..x..x', ride: 'x.x.x.x.x.x.x.x.' };
const AMEN = {
  kick: AMEN_12.kick.repeat(2) + 'x.x.......x.....' + '..xx......x.....',
  snare: AMEN_12.snare.repeat(2) + '....x..x.x....x.' + '.x..x..x.x....x.',
  ride: AMEN_12.ride.repeat(3) + 'x.x.x.x.x...x.x.',
  ohat: '................'.repeat(3) + '..........x.....',
};

export const BREAK_DRILLS: Drill[] = [
  {
    id: 'rec-impeach',
    lesson: 'boom-bap',
    title: 'Impeach the President',
    brief: 'One of the most sampled breaks in hip-hop. The hi-hats and snare are done: rebuild the **kick**.',
    ref: {
      artist: 'The Honey Drippers',
      title: 'Impeach the President',
      year: 1973,
      note: `The break is the opening bar. Digable Planets built “Rebirth of Slick” on it, and MC Shan, Audio Two and Biggie used it too. ${HEIN}`,
    },
    setup: () => practiceSong({ bpm: 96, drums: kit({ snare: IMPEACH.snare, hat: IMPEACH.hat, ohat: IMPEACH.ohat }) }),
    target: (s) => ({ ...s, drums: kit(IMPEACH) }),
    parts: drumParts('kick'),
    hints: ['Two of the kicks are right next to each other, just before beat 3.', 'The last kick comes just before the loop starts again.'],
    takeaway: 'A kick right before beat 3 and another right before the top: the beat keeps tipping forward. That’s why everyone sampled it.',
    focus: 'row-kick',
  },
  {
    id: 'rec-levee',
    lesson: 'boom-bap',
    title: 'When the Levee Breaks',
    brief: 'John Bonham’s huge, slow drums. The hats are done: rebuild the **kick** and **snare**.',
    ref: {
      artist: 'Led Zeppelin',
      title: 'When the Levee Breaks',
      year: 1971,
      note: `The drums play alone for the first two bars. The Beastie Boys, Dr. Dre and Eminem all sampled it. The record swings hard and drags the snare; Woodshed’s swing is an approximation. Transcriptions: Roland and Ethan Hein.`,
    },
    setup: () => practiceSong({ bpm: 72, swing: 60, drums: kit({ hat: LEVEE.hat }) }),
    target: (s) => ({ ...s, drums: kit(LEVEE) }),
    parts: drumParts('kick', 'snare'),
    hints: ['The snare is the plain backbeat. The kick is the interesting part.', 'After beat 3 the kick plays twice in a row.'],
    takeaway: 'At 72 BPM, two kicks in a row after beat 3 sound enormous. Slow tempos leave room for every hit.',
    focus: 'row-kick',
  },
  {
    id: 'rec-big-beat',
    lesson: 'boom-bap',
    title: 'The Big Beat',
    brief: 'No hi-hats at all, just kick and snare. Rebuild both.',
    ref: {
      artist: 'Billy Squier',
      title: 'The Big Beat',
      year: 1980,
      note: `Listen to the intro. A Tribe Called Quest, Run-DMC, Big Daddy Kane and Jay-Z (“99 Problems”) sampled it. ${HEIN}`,
    },
    setup: () => practiceSong({ bpm: 102 }),
    target: (s) => ({ ...s, drums: kit(BIG_BEAT) }),
    parts: drumParts('kick', 'snare'),
    hints: ['The kick pattern is evenly spaced at first: every 3 steps.', 'Four kicks, all in the first half of the bar.'],
    takeaway: 'Kicks every three 16ths go across the beat instead of on it. With nothing else playing, that one figure is the whole groove.',
    focus: 'row-kick',
  },
  {
    id: 'rec-new-day',
    lesson: 'boom-bap',
    title: 'It’s a New Day',
    brief: 'A break that Digable Planets sampled too. The hats are done: rebuild the **kick** and **snare**.',
    ref: {
      artist: 'Skull Snaps',
      title: 'It’s a New Day',
      year: 1973,
      note: `The drums open the song. Stezo used it first (1989), then Eric B. & Rakim, Digable Planets and DJ Shadow. Woodshed plays it at 92 BPM. ${HEIN}`,
    },
    setup: () => practiceSong({ bpm: 92, swing: 56, drums: kit({ hat: NEW_DAY.hat }) }),
    target: (s) => ({ ...s, drums: kit(NEW_DAY) }),
    parts: drumParts('kick', 'snare'),
    hints: ['Five kicks in a bar. Two of them are back to back.', 'The last kick is on the very last 16th of the bar.'],
    takeaway: 'A kick on the last 16th of the bar leads straight into the next downbeat. Listen for that hiccup in other breaks.',
    focus: 'row-kick',
  },
  {
    id: 'rec-funky',
    lesson: 'swing',
    title: 'Funky Drummer: the ghosts',
    brief: 'Clyde Stubblefield’s break, minus its ghost notes. Add the **ghost snares** (use the Ghost brush).',
    ref: {
      artist: 'James Brown',
      title: 'Funky Drummer',
      year: 1970,
      note: `The break comes late in the track; it is longest on the 9-minute version. Public Enemy and Eric B. & Rakim sampled it. This is the part every transcription agrees on (Roland, Drumeo, Ethan Hein). Swing is set to 54%: Roger Linn’s “loosen it up without sounding swung”.`,
    },
    setup: () => practiceSong({ bpm: 98, swing: 54, drums: kit({ ...FUNKY, snare: '....x.......x...' }) }),
    target: (s) => ({ ...s, drums: kit(FUNKY) }),
    parts: [{ kind: 'drum', id: 'snare', vel: true }],
    hints: ['Use **Just the snare** and listen between the two loud hits.', 'Three ghosts, all in the second half of beat 2 and in beat 3.'],
    takeaway: 'Three quiet snares between the backbeats turn a plain beat into funk. Ghost notes are felt more than heard.',
    focus: 'brush',
  },
  {
    id: 'rec-roachclip',
    lesson: 'swing',
    title: 'Ashley’s Roachclip',
    brief: 'The kick, snare and tambourine are done. Rebuild the **hi-hat** and the **open hat**.',
    ref: {
      artist: 'The Soul Searchers',
      title: 'Ashley’s Roachclip',
      year: 1974,
      note: `The break is at about 3:30. Eric B. & Rakim’s “Paid in Full” is built on it. The tambourine plays on Woodshed’s shaker. Woodshed plays it at 94 BPM. ${HEIN}`,
    },
    setup: () => practiceSong({ bpm: 94, drums: kit({ kick: ROACHCLIP.kick, snare: ROACHCLIP.snare, shaker: ROACHCLIP.shaker }) }),
    target: (s) => ({ ...s, drums: kit(ROACHCLIP) }),
    parts: drumParts('hat', 'ohat'),
    hints: ['The closed hat plays 8th notes, with one gap.', 'The open hat fills the gap.'],
    takeaway: 'An open hat in place of a closed one, once a bar, is a lift: it breathes out before the next snare.',
    focus: 'row-ohat',
  },
  {
    id: 'rec-amen',
    lesson: 'arrange',
    title: 'The Amen break',
    brief: 'Bars 1 and 2 are right. In the target, **bars 3 and 4** change. Rebuild them, one bar at a time.',
    ref: {
      artist: 'The Winstons',
      title: 'Amen, Brother',
      year: 1969,
      note: `Gregory C. Coleman’s 4-bar break, about 1:26 into the B-side of “Color Him Father”. Possibly the most sampled recording ever. The record runs at about 136 BPM; Woodshed plays it at 100 so you can hear every hit. Transcriptions: Elephant Drums and Ethan Hein.`,
    },
    setup: () => practiceSong({ bpm: 100, drums: kit(AMEN_12) }),
    target: (s) => ({ ...s, drums: kit(AMEN) }),
    parts: drumParts('kick', 'snare', 'ride', 'ohat'),
    hints: [
      'Pick **Bar 3** above the grid before you edit, then **Bar 4**.',
      'Bar 4 starts late: its first kick is on step 3. And one cymbal is open.',
    ],
    takeaway: 'Two bars of groove, then two bars that change: that is why the Amen works as a whole phrase and not just a loop.',
    focus: 'bars',
  },
];

/** Whole breaks from an empty grid, for after the course. */
export const MIXED_BREAK_DRILLS: Drill[] = [
  {
    id: 'rec-mx-funky',
    lesson: 'mixed',
    title: 'Funky Drummer, all of it',
    brief: 'From an empty grid: **kick, snare (with ghosts), hi-hat and open hat**.',
    ref: {
      artist: 'James Brown',
      title: 'Funky Drummer',
      year: 1970,
      note: 'Clyde Stubblefield’s break, the part every transcription agrees on (Roland, Drumeo, Ethan Hein).',
    },
    setup: () => practiceSong({ bpm: 98, swing: 54 }),
    target: (s) => ({ ...s, drums: kit(FUNKY) }),
    parts: [...drumParts('kick'), { kind: 'drum', id: 'snare', vel: true }, ...drumParts('hat', 'ohat')],
    hints: ['The hats play every 16th but one: that’s where the open hat goes.', 'Ghosts use the Ghost brush.'],
    takeaway: 'Four lanes, ghosts and all, by ear. That’s a break you could now play on any drum machine.',
  },
  {
    id: 'rec-mx-synth-sub',
    lesson: 'mixed',
    title: 'Synthetic Substitution',
    brief: 'Bernard Purdie’s busy kick. From an empty grid: **kick, snare and hi-hat**.',
    ref: {
      artist: 'Melvin Bliss',
      title: 'Synthetic Substitution',
      year: 1973,
      note: `The 2-bar drum intro. Wu-Tang Clan (“Bring da Ruckus”), Ultramagnetic MCs and the Pharcyde sampled it. Woodshed plays it at 92 BPM and leaves out the open hat, which the sources disagree on. ${HEIN}`,
    },
    setup: () => practiceSong({ bpm: 92 }),
    target: (s) => ({ ...s, drums: kit(SYNTH_SUB) }),
    parts: drumParts('kick', 'snare', 'hat'),
    hints: ['Seven kicks. Three of them in a row, right after beat 3.'],
    takeaway: 'A busy kick under a simple snare and hats: the drums do the talking.',
  },
  {
    id: 'rec-mx-mardi-gras',
    lesson: 'mixed',
    title: 'Take Me to the Mardi Gras',
    brief: 'A 2-bar break: bar 2 is different from bar 1. Rebuild the **kick, snare, hi-hat and open hat**.',
    ref: {
      artist: 'Bob James',
      title: 'Take Me to the Mardi Gras',
      year: 1975,
      note: `The bell-and-drum intro (Woodshed leaves the bells out). Run-DMC (“Peter Piper”), N.W.A and the Beastie Boys sampled it. ${HEIN}`,
    },
    setup: () => practiceSong({ bpm: 106 }),
    target: (s) => ({ ...s, drums: kit(MARDI_GRAS) }),
    parts: drumParts('kick', 'snare', 'hat', 'ohat'),
    hints: ['Get bar 1 right in **All bars**, then fix bars 2 and 4 one at a time.', 'The only open hat is near the end of bar 2.'],
    takeaway: 'A 2-bar pattern is a question and an answer. Most breaks worth sampling are two bars, not one.',
    focus: 'bars',
  },
];

// ---------------------------------------------------------------- progressions

/** Night Drive's drums, comp and bass under a record's key and tempo. The bass follows the chords. */
function progressionBed(key: number, mode: ModeId, bpm: number, chordColor: Song['chordColor'], first: number): Song {
  return normalizeSong({
    ...STARTERS[0].song,
    name: 'Practice',
    key,
    mode,
    bpm,
    chordColor,
    melody: [],
    chords: [first, null, null, null, null, null, null, null],
  });
}

const HOOKTHEORY = 'Chords: Hooktheory TheoryTab.';

export const PROGRESSION_DRILLS: Drill[] = [
  {
    id: 'rec-troy',
    lesson: 'chords',
    title: 'They Reminisce Over You',
    brief: 'Pete Rock’s two-bar loop in C, Cool mood. You get chord **1**. Find the others: chords change every half bar.',
    ref: {
      artist: 'Pete Rock & CL Smooth',
      title: 'They Reminisce Over You (T.R.O.Y.)',
      year: 1992,
      note: `Sampled from Tom Scott’s “Today”. On the record the chords change half a beat early, on the “and” of 2; Woodshed changes on beat 3. ${HOOKTHEORY}`,
    },
    setup: () => progressionBed(0, 'dorian', 101, 'seventh', 0),
    target: (s) => ({ ...s, chords: [0, 6, null, 4, 0, 6, null, 4] }),
    parts: [{ kind: 'chords' }],
    hints: ['It goes down, not up: the second chord is one step below home.', 'Two bars, played twice. Bar 2 holds the chord from the end of bar 1, then drops further.'],
    takeaway: '1, then down to 7, then down to 5: a minor loop that keeps sinking and coming home. Pete Rock made a classic out of three chords.',
    focus: 'chord-lane',
  },
  {
    id: 'rec-aruarian',
    lesson: 'chords',
    title: 'Aruarian Dance',
    brief: 'Nujabes, in F♯ major: two chords, a bar each. You get the first, chord **2**. Find the second.',
    ref: {
      artist: 'Nujabes',
      title: 'Aruarian Dance',
      year: 2004,
      note: `From the *Samurai Champloo* soundtrack. The record’s second chord is a 13th; Woodshed’s 9ths are close. ${HOOKTHEORY}`,
    },
    setup: () => progressionBed(6, 'ionian', 100, 'ninth', 1),
    target: (s) => ({ ...s, chords: [1, null, 4, null, 1, null, 4, null] }),
    parts: [{ kind: 'chords' }],
    hints: ['The second chord pulls hard back to the first. Try 4, 5 and 6.'],
    takeaway: '2 to 5, over and over: the “two-five”, the most-played move in jazz. It never quite lands on 1, so it floats.',
    focus: 'chord-lane',
  },
  {
    id: 'rec-luv',
    lesson: 'chords',
    title: 'Luv (Sic.) Part 3',
    brief: 'Nujabes, in A♭ major: four chords, a bar each. You get the first, chord **6**.',
    ref: {
      artist: 'Nujabes feat. Shing02',
      title: 'Luv (Sic.) Part 3',
      year: 2005,
      note: `From *Modal Soul*. The record adds suspended chords and a passing chord at the very end; Woodshed plays the four main ones. ${HOOKTHEORY}`,
    },
    setup: () => progressionBed(8, 'ionian', 95, 'seventh', 5),
    target: (s) => ({ ...s, chords: [5, null, 1, null, 4, null, 0, null] }),
    parts: [{ kind: 'chords' }],
    hints: ['It ends on home, chord 1.', 'Each chord’s root is a 5th above the next: 6, then 2, then 5, then 1.'],
    takeaway: '6–2–5–1 is the jazz turnaround: every chord falls into the next, and the last one is home.',
    focus: 'chord-lane',
  },
  {
    id: 'rec-93',
    lesson: 'chords',
    title: '93 ’til Infinity',
    brief: 'Souls of Mischief, in E major: four chords, a bar each. You get the first, chord **6**.',
    ref: {
      artist: 'Souls of Mischief',
      title: '93 ’til Infinity',
      year: 1993,
      note: `Sampled from Billy Cobham’s “Heather”. The record’s chords are suspended (a dreamier sound than Woodshed’s plain 7ths), but the numbers are the same. ${HOOKTHEORY}`,
    },
    setup: () => progressionBed(4, 'ionian', 104, 'seventh', 5),
    target: (s) => ({ ...s, chords: [5, null, 1, null, 4, null, 1, null] }),
    parts: [{ kind: 'chords' }],
    hints: ['One chord comes back: bars 2 and 4 are the same.', 'It starts like the 6–2–5–1 turnaround, but never reaches 1.'],
    takeaway: '6–2–5–2 dodges home, so the loop never resolves. That’s how a four-bar sample can run for a whole song.',
    focus: 'chord-lane',
  },
];
