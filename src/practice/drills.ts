// Practice drills: hear a target, rebuild it by ear. Each lesson gets a set,
// then the "exercises" at the end put everything together.
//
// Targets are played with Woodshed's own sounds. Drum patterns credited to a
// record are transcriptions of that record's drum break (see RESEARCH.md for
// sources); everything else is original or public domain. Text supports **bold**.

import { type Part } from './check';
import { DRUM_IDS, type MelodyNote, type Song, type Vel, bassPat, emptyDrums, normalizeSong, pat } from '../music/song';
import { type Drill, type SongRef, drumParts, kit, n, practiceSong, setDrums } from './build';
import { STARTERS } from '../music/presets';
import { BREAK_DRILLS, MIXED_BREAK_DRILLS, PROGRESSION_DRILLS } from './records';

const nightDrive = () => normalizeSong({ ...STARTERS[0].song, name: 'Practice' });
const setMix = (s: Song, patch: Partial<Record<'drums' | 'bass' | 'keys' | 'lead', { mute?: boolean; solo?: boolean }>>): Song => {
  const mix = { ...s.mix };
  const tracks = { drums: [...DRUM_IDS], bass: ['bass'], keys: ['keys'], lead: ['lead'] } as const;
  for (const [layer, p] of Object.entries(patch)) for (const t of tracks[layer as keyof typeof tracks]) mix[t] = { ...mix[t], ...p };
  return { ...s, mix };
};

/** Every non-empty drum lane of a song, for "rebuild the whole beat" exercises. */
function usedLanes(s: Song): Part[] {
  return DRUM_IDS.filter((d) => s.drums[d].some(Boolean)).map((id) => ({ kind: 'drum', id }));
}

/** Rebuild a starter beat from nothing but its key, mood and sounds. */
function rebuild(starter: number, title: string, brief: string, hints: string[], takeaway: string): Drill {
  const src = () => normalizeSong({ ...STARTERS[starter].song, name: 'Practice', melody: [] });
  return {
    id: `mx-${STARTERS[starter].id}`,
    lesson: 'mixed',
    title,
    brief,
    setup: () => {
      const t = src();
      return { ...t, bpm: 80, swing: 50, drums: emptyDrums(), chords: [0, null, null, null, null, null, null, null], bass: bassPat('.'), comp: pat('.') };
    },
    target: () => src(),
    parts: [...usedLanes(src()), { kind: 'swing', tol: 3 }, { kind: 'bpm', tol: 4 }, { kind: 'chords' }, { kind: 'comp' }, { kind: 'bass' }],
    hints,
    takeaway,
  };
}

// ---------------------------------------------------------------------------
// The drills

const LISTEN: Drill[] = [
  {
    id: 'listen-missing',
    lesson: 'listen',
    title: "What's missing?",
    brief: 'The target is **Night Drive** with one layer switched off. Find it, and mute the same layer in yours.',
    setup: nightDrive,
    target: (s) => setMix(s, { bass: { mute: true } }),
    parts: [{ kind: 'layers' }],
    hints: ['Flip between **Target** and **Mine** while it plays. Which sound drops out?'],
    takeaway: 'Without the bass the bottom falls out: the drums and chords lose the thing that ties them together.',
    focus: 'layers',
  },
  {
    id: 'listen-rhythm',
    lesson: 'listen',
    title: 'The rhythm section',
    brief: 'Only two layers are playing in the target. Make yours match.',
    setup: nightDrive,
    target: (s) => setMix(s, { keys: { mute: true }, lead: { mute: true } }),
    parts: [{ kind: 'layers' }],
    takeaway: 'Drums plus bass is the **rhythm section**. The groove lives there; everything else sits on top.',
    focus: 'layers',
  },
  {
    id: 'listen-solo',
    lesson: 'listen',
    title: 'Who is alone?',
    brief: 'The target is one layer, on its own. **Solo** the same layer in yours.',
    setup: nightDrive,
    target: (s) => setMix(s, { keys: { solo: true } }),
    parts: [{ kind: 'layers' }],
    takeaway: 'Soloing one part at a time is how producers learn a beat, and how you will rebuild the ones in the next drills.',
    focus: 'layers',
  },
  {
    id: 'listen-harmony',
    lesson: 'listen',
    title: 'No rhythm, no tune',
    brief: 'The target has **two** layers switched off. Which two?',
    setup: nightDrive,
    target: (s) => setMix(s, { drums: { mute: true }, lead: { mute: true } }),
    parts: [{ kind: 'layers' }],
    takeaway: 'Bass and chords together are the **harmony**: the notes the melody and the rapper move over.',
    focus: 'layers',
  },
];

const BOOM_BAP: Drill[] = [
  {
    id: 'bb-push',
    lesson: 'boom-bap',
    title: 'A kick you have not used',
    brief: 'A boom-bap beat with a new kick. Rebuild the **kick** and the **snare**.',
    setup: () => practiceSong({ bpm: 90 }),
    target: (s) => setDrums(s, { kick: 'x......x..x.....', snare: '....x.......x...' }),
    parts: drumParts('kick', 'snare'),
    hints: ['Start with the snare: it is the easy one. Then count the kicks.'],
    takeaway: 'The kick on step 8, just before beat 3, pushes the groove forward into the next snare.',
    focus: 'row-kick',
  },
  ...BREAK_DRILLS.filter((d) => d.lesson === 'boom-bap'),
  {
    id: 'bb-tempo',
    lesson: 'boom-bap',
    title: 'Find the tempo',
    brief: 'Same beat, different speed. Set the **Tempo** so yours matches the target.',
    setup: () => practiceSong({ bpm: 72, drums: kit({ kick: 'x.x.......x.....', snare: '....x.......x...' }) }),
    target: (s) => ({ ...s, bpm: 96 }),
    parts: [{ kind: 'bpm', tol: 3 }],
    takeaway: 'Jazz rap mostly lives between 85 and 100 BPM: slow enough to rap over, quick enough to nod to.',
    focus: 'tempo',
  },
];

const BEAT_WITH_HATS = { kick: 'x.x.......x.....', snare: '....X.......X...', hat: 'xoxoxoxoxoxoxoxo' };

const SWING: Drill[] = [
  {
    id: 'sw-shuffle',
    lesson: 'swing',
    title: 'Straight or shuffle?',
    brief: 'The notes are the same; only the feel is different. Set **Swing** to match.',
    setup: () => practiceSong({ bpm: 88, swing: 50, drums: kit(BEAT_WITH_HATS) }),
    target: (s) => ({ ...s, swing: 66 }),
    parts: [{ kind: 'swing', tol: 3 }],
    takeaway: 'At 66% every second 16th lands on a triplet: a full shuffle, like a jazz drummer’s ride.',
    focus: 'swing',
  },
  {
    id: 'sw-nod',
    lesson: 'swing',
    title: 'Just a little',
    brief: 'This one is subtle. The target has a little swing. Find how much.',
    setup: () => practiceSong({ bpm: 92, swing: 50, drums: kit(BEAT_WITH_HATS) }),
    target: (s) => ({ ...s, swing: 59 }),
    parts: [{ kind: 'swing', tol: 3 }],
    hints: ['Try the extremes first: 50 (straight) and 66 (shuffle). The target is somewhere in between.'],
    takeaway: 'Around 58–62% is the head-nod: not obviously swung, just relaxed. That is the classic sampler setting.',
    focus: 'swing',
  },
  {
    id: 'sw-accents',
    lesson: 'swing',
    title: 'Loud, soft, loud, soft',
    brief: 'Rebuild the **hi-hat**. Listen for which hits are loud and which are soft, and use the brushes.',
    setup: () => practiceSong({ bpm: 90, swing: 58, drums: kit({ kick: 'x.x.......x.....', snare: '....X.......X...' }) }),
    target: (s) => setDrums(s, { hat: 'X.o.x.o.X.o.x.o.' }),
    parts: [{ kind: 'drum', id: 'hat', vel: true }],
    hints: ['The hats are on 8th notes: every second step. Now listen to which ones are loudest.'],
    takeaway: 'Accent on the beat, normal on the half-beat, ghosts in between: three levels make even one sound groove.',
    focus: 'row-hat',
  },
  {
    id: 'sw-ghosts',
    lesson: 'swing',
    title: 'Find the ghosts',
    brief: 'The backbeat is there. The target adds **ghost notes** on the snare. Find them.',
    setup: () => practiceSong({ bpm: 90, swing: 60, drums: kit(BEAT_WITH_HATS) }),
    target: (s) => setDrums(s, { snare: '....X..o.o..X..o' }),
    parts: [{ kind: 'drum', id: 'snare', vel: true }],
    hints: ['Click **Just the snare** and listen past the two loud hits.'],
    takeaway: 'Ghost notes sit right next to the backbeat. You feel them more than you hear them.',
    focus: 'row-snare',
  },
  {
    id: 'sw-open',
    lesson: 'swing',
    title: 'Sizzle',
    brief: 'The target opens the hi-hat twice per bar. Find where, and take the closed hat off those steps.',
    setup: () => practiceSong({ bpm: 92, swing: 58, drums: kit(BEAT_WITH_HATS) }),
    target: (s) => setDrums(s, { ohat: '......x.......x.', hat: 'xoxoxo.oxoxoxo.o' }),
    parts: drumParts('ohat', 'hat'),
    takeaway: 'An open hat on an off-beat “and” lifts the groove and pulls it into the next beat.',
    focus: 'row-ohat',
  },
  ...BREAK_DRILLS.filter((d) => d.lesson === 'swing'),
];

/** Night Drive's drums, comp and bass under whatever chords you pick. */
const chordBed = (patch: Partial<Song> = {}) => {
  const s = nightDrive();
  return { ...s, melody: [], chords: [0, null, null, null, null, null, null, null], ...patch } as Song;
};

const CHORDS: Drill[] = [
  {
    id: 'ch-second',
    lesson: 'chords',
    title: 'Where does it go?',
    brief: 'Bar 1 is chord **1**. In the target, bars 2 and 4 move somewhere else. Which chord?',
    setup: () => chordBed(),
    target: (s) => ({ ...s, chords: [0, null, 6, null, 0, null, 6, null] }),
    parts: [{ kind: 'chords' }],
    hints: ['Listen to the bass when bar 2 starts: does it go up or down from home?', 'It is one step down from home, wrapping around to the top of the palette.'],
    takeaway: 'Chord 1 to chord 7 is the big, open “modal” move: no pull home, just two colors trading places.',
    focus: 'chord-lane',
  },
  {
    id: 'ch-color',
    lesson: 'chords',
    title: 'Plain or fancy?',
    brief: 'Same chords, different **Color**. Match the target.',
    setup: () => chordBed({ chords: [0, null, 3, null, 0, null, 3, null], chordColor: 'ninth' }),
    target: (s) => ({ ...s, chordColor: 'triad' }),
    parts: [{ kind: 'color' }],
    takeaway: 'Triads sound plain and pop; 7ths and 9ths are what our ears hear as “jazzy”.',
    focus: 'chord-color',
  },
  {
    id: 'ch-mood',
    lesson: 'chords',
    title: 'Same numbers, new mood',
    brief: 'The chord numbers are the same, but the target is in a different **Mood**. Which one?',
    setup: () => chordBed({ chords: [0, null, 3, null, 0, null, 3, null] }),
    target: (s) => ({ ...s, mode: 'ionian' }),
    parts: [{ kind: 'mode' }],
    takeaway: 'The mood decides which notes are in the key, so chord 1 can be moody, dark or sunny.',
    focus: 'key',
  },
  {
    id: 'ch-push',
    lesson: 'chords',
    title: 'Push it',
    brief: 'The chords now hit three times a bar. Rebuild the chord **Rhythm**.',
    setup: () => chordBed({ chords: [0, null, 3, null, 0, null, 3, null], comp: pat('X...............') }),
    target: (s) => ({ ...s, comp: pat('X.....x.......x.') }),
    parts: [{ kind: 'comp' }],
    takeaway: 'Hits just before a beat are “pushes”. They make the loop lean forward.',
    focus: 'comp-row',
  },
  ...PROGRESSION_DRILLS,
  {
    id: 'ch-four',
    lesson: 'chords',
    title: 'Four bars, four chords',
    brief: 'A chord per bar. You get the first one: chord **1**. Find the other three.',
    setup: () => chordBed(),
    target: (s) => ({ ...s, chords: [0, null, 6, null, 5, null, 4, null] }),
    parts: [{ kind: 'chords' }],
    hints: ['Each chord is one step away from the one before.'],
    takeaway: 'A line of chords stepping down (1, 7, 6, 5) is a jazz-rap staple: the bass walks down a staircase.',
    focus: 'chord-lane',
  },
];

/** Night Drive without its bassline. */
const bassBed = (bass = '.') => ({ ...nightDrive(), melody: [], bass: bassPat(bass) });

const BASS: Drill[] = [
  {
    id: 'bs-kick',
    lesson: 'bass',
    title: 'Lock to the kick',
    brief: 'The target bass plays the **root**, every time the kick does. Rebuild it.',
    setup: () => bassBed(),
    target: (s) => ({ ...s, bass: bassPat('R . . . . . . . . . R . . . . R') }),
    parts: [{ kind: 'bass' }],
    takeaway: 'Bass on the kick makes one big, warm thump. It is the first thing to try on any beat.',
    focus: 'bass-row',
  },
  {
    id: 'bs-fifth',
    lesson: 'bass',
    title: 'Root and fifth',
    brief: 'Same rhythm as the kick, but one note changes. Which note, and where?',
    setup: () => bassBed('R . . . . . . . . . R . . . . .'),
    target: (s) => ({ ...s, bass: bassPat('R . . . . . . . . . 5 . . . . .') }),
    parts: [{ kind: 'bass' }],
    takeaway: 'Root then 5th is the oldest bass move there is. Strong, and never wrong.',
    focus: 'bass-row',
  },
  {
    id: 'bs-slide',
    lesson: 'bass',
    title: 'The slide in',
    brief: 'The target adds **one** note that slides into each chord change. Find it.',
    setup: () => bassBed('R . . . . . . . . . R . . . . .'),
    target: (s) => ({ ...s, bass: bassPat('R . . . . . . . . . R . . . . up') }),
    parts: [{ kind: 'bass' }],
    hints: ['It is the very last step before the chord changes.'],
    takeaway: 'A chromatic approach note, a half step from the next root, pulls your ear into the change.',
    focus: 'bass-row',
  },
  {
    id: 'bs-walk',
    lesson: 'bass',
    title: 'Walk it',
    brief: 'A note on every beat. Rebuild the **walking** bassline.',
    setup: () => bassBed(),
    target: (s) => ({ ...s, bass: bassPat('R . . . 3 . . . 5 . . . up . . .') }),
    parts: [{ kind: 'bass' }],
    hints: ['Four notes per bar, one on each beat. The first is the root.', 'It climbs the chord: root, 3rd, 5th, then slides into the next chord.'],
    takeaway: 'A walking bass climbs through the chord and steps into the next one. That is the jazz in jazz rap.',
    focus: 'bass-row',
  },
];

/** Night Drive without its melody. */
const melodyBed = (melody: MelodyNote[] = []) => ({ ...nightDrive(), melody, melodyScale: 'pentatonic' as const });
const CALL = [n(2, 7), n(4, 10), n(6, 12, 4)];

const MELODY: Drill[] = [
  {
    id: 'me-echo',
    lesson: 'melody',
    title: 'Echo the call',
    brief: 'The target plays a 3-note **call** in bar 1. Copy it.',
    setup: () => melodyBed(),
    target: (s) => ({ ...s, melody: CALL }),
    parts: [{ kind: 'melody' }],
    hints: ['Each note is higher than the one before.'],
    takeaway: 'Short, rising calls are easy to remember. Three notes is plenty.',
    focus: 'melody-grid',
  },
  {
    id: 'me-answer',
    lesson: 'melody',
    title: 'Answer it',
    brief: 'Your call is in bar 1. The target **answers** in bar 3: it starts the same and ends differently. Copy the answer.',
    setup: () => melodyBed(CALL),
    target: (s) => ({ ...s, melody: [...CALL, n(34, 7), n(36, 10), n(38, 5, 4)] }),
    parts: [{ kind: 'melody' }],
    hints: ['The first two notes of the answer are the same as the call.'],
    takeaway: 'Call and response: repeat the start so the listener recognises it, change the end so it goes somewhere.',
    focus: 'melody-grid',
  },
  {
    id: 'me-land',
    lesson: 'melody',
    title: 'Where does it land?',
    brief: 'The phrase is missing its last note: one long note at the start of bar 4. Find it.',
    setup: () => melodyBed([...CALL, n(34, 7), n(36, 10), n(38, 5, 4)]),
    target: (s) => ({ ...s, melody: [...s.melody, n(48, 0, 8)] }),
    parts: [{ kind: 'melody' }],
    hints: ['It lands on a glowing cell.', 'It sounds finished, like coming home.'],
    takeaway: 'Ending on the home note sounds settled. Ending anywhere else leaves the phrase hanging, which can be cool too.',
    focus: 'melody-grid',
  },
  {
    id: 'me-mary',
    lesson: 'melody',
    title: 'A tune you know',
    brief: 'The first line of **Mary Had a Little Lamb**, one note per 8th note. Play it by ear. It starts on **3** (E4), two rows above home.',
    setup: () =>
      practiceSong({
        bpm: 96,
        swing: 54,
        key: 0,
        mode: 'ionian',
        chordColor: 'seventh',
        chords: [0, null, null, null, null, null, null, null],
        comp: pat('X.......x.......'),
        drums: kit({ kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' }),
        melodyScale: 'pentatonic',
        sounds: { keys: 'rhodes', lead: 'vibes', bass: 'pizz', kit: 'jazz' },
      }),
    target: (s) => ({ ...s, melody: [n(0, 4), n(2, 2), n(4, 0), n(6, 2), n(8, 4), n(10, 4), n(12, 4, 4)] }),
    parts: [{ kind: 'melody' }],
    hints: ['It goes down step by step, back up, then repeats one note three times.'],
    takeaway: 'Most tunes move in small steps. Your ear can follow them one note at a time, and so can your hands.',
    focus: 'melody-grid',
  },
];

const cleanFx = { dust: 0.05, warmth: 0.1, wobble: 0, space: 0.1, punch: 0.1 };
const fxBed = () => ({ ...nightDrive(), fx: { ...cleanFx } });

const DUST: Drill[] = [
  {
    id: 'du-dust',
    lesson: 'dust',
    title: 'Off the shelf',
    brief: 'The target sounds like it came off an old record. Match its **Dust**.',
    setup: fxBed,
    target: (s) => ({ ...s, fx: { ...s.fx, dust: 0.8 } }),
    parts: [{ kind: 'fx', id: 'dust', tol: 0.15 }],
    takeaway: 'Crackle, a dull top end and 12-bit crunch: the sound of records through an old sampler.',
    focus: 'fx-dust',
  },
  {
    id: 'du-wobble',
    lesson: 'dust',
    title: 'Warped',
    brief: 'The target’s music drifts in pitch, like a tape that has been in a hot car. Match its **Wobble**.',
    setup: fxBed,
    target: (s) => ({ ...s, fx: { ...s.fx, wobble: 0.7 } }),
    parts: [{ kind: 'fx', id: 'wobble', tol: 0.15 }],
    hints: ['Listen to a long chord, not the drums: the drums never wobble.'],
    takeaway: 'A little wobble makes clean synths sound sampled. A lot makes them seasick.',
    focus: 'fx-wobble',
  },
  {
    id: 'du-punch',
    lesson: 'dust',
    title: 'The pump',
    brief: 'In the target the music ducks under every kick and the drums hit harder. Match its **Punch**.',
    setup: fxBed,
    target: (s) => ({ ...s, fx: { ...s.fx, punch: 0.85 } }),
    parts: [{ kind: 'fx', id: 'punch', tol: 0.15 }],
    hints: ['Listen to a chord when a kick lands: does it dip?'],
    takeaway: 'Squeezing everything through one compressor glues it into one sound that breathes with the kick.',
    focus: 'fx-punch',
  },
  {
    id: 'du-record',
    lesson: 'dust',
    title: 'Match the record',
    brief: 'Four knobs at once: **Dust**, **Wobble**, **Warmth** and **Punch**. Get them all close.',
    setup: fxBed,
    target: (s) => ({ ...s, fx: { ...s.fx, dust: 0.6, wobble: 0.4, warmth: 0.7, punch: 0.6 } }),
    parts: [
      { kind: 'fx', id: 'dust', tol: 0.2 },
      { kind: 'fx', id: 'wobble', tol: 0.2 },
      { kind: 'fx', id: 'warmth', tol: 0.2 },
      { kind: 'fx', id: 'punch', tol: 0.2 },
    ],
    hints: ['Do one knob at a time. Start with the one you can hear most clearly.'],
    takeaway: 'Texture is a recipe, not a single knob. You can now hear each ingredient.',
    focus: 'fx-dust',
  },
];

/** Change one bar of a 64-step lane. */
const inBar = (lane: Vel[], bar: number, p: string): Vel[] => {
  const b = pat(p);
  return lane.map((v, i) => (Math.floor(i / 16) === bar ? b[i % 16] : v));
};

const ARRANGE: Drill[] = [
  {
    id: 'ar-turn',
    lesson: 'arrange',
    title: 'Turnaround',
    brief: 'In the target, **bar 4** loses most of its kicks. Rebuild bar 4’s kick.',
    setup: nightDrive,
    target: (s) => ({ ...s, drums: { ...s.drums, kick: inBar(s.drums.kick, 3, 'X...............') } }),
    parts: drumParts('kick'),
    hints: ['Switch the drum grid to **Bar 4** before you edit, or you will change every bar.'],
    takeaway: 'Thinning out the last bar says “here comes the top again” without stopping the groove.',
    focus: 'bars',
  },
  {
    id: 'ar-fill',
    lesson: 'arrange',
    title: 'The fill',
    brief: 'The target ends **bar 4** with a little snare fill. Rebuild it.',
    setup: nightDrive,
    target: (s) => ({ ...s, drums: { ...s.drums, snare: inBar(s.drums.snare, 3, '....X.......Xxxx') } }),
    parts: drumParts('snare'),
    hints: ['Listen to the very last beat of the loop.'],
    takeaway: 'A fill is a drum roll into the next section. Even four 16ths on the last beat does the job.',
    focus: 'bars',
  },
  {
    id: 'ar-break',
    lesson: 'arrange',
    title: 'Breakdown',
    brief: 'In **bar 3** of the target, the kick and hi-hats drop out. Make yours match.',
    setup: nightDrive,
    target: (s) => ({
      ...s,
      drums: { ...s.drums, kick: inBar(s.drums.kick, 2, '................'), hat: inBar(s.drums.hat, 2, '................') },
    }),
    parts: drumParts('kick', 'hat'),
    takeaway: 'Taking things away is the strongest move in arranging. When they come back, they hit twice as hard.',
    focus: 'bars',
  },
  ...BREAK_DRILLS.filter((d) => d.lesson === 'arrange'),
];

const MIXED: Drill[] = [
  rebuild(
    0,
    'Rebuild Night Drive',
    'The whole thing, from nothing. Rebuild the drums, swing, tempo, chords, chord rhythm and bass of **Night Drive** by ear. The melody is not needed.',
    ['Go layer by layer: kick and snare, then hats, then swing and tempo. Then chords, then bass.', 'Use **Just the …** to hear one part at a time.'],
    'You just transcribed a whole beat by ear. That is the skill producers practise for years.',
  ),
  rebuild(
    1,
    'Rebuild Brownstone Steps',
    'A different beat: drums, swing, tempo, chords, chord rhythm and bass of **Brownstone Steps**.',
    ['The chords step down, one per bar.', 'There is a shaker. Listen for it with **Just the shaker**.'],
    'A descending chord line and a busy kick: a second full beat in your ears and hands.',
  ),
  rebuild(
    2,
    'Rebuild Sunday Vibes',
    'A brighter one, in a major key, with a jazz ride: rebuild **Sunday Vibes**.',
    ['The ride cymbal carries the time instead of the hi-hat.', 'The bass walks: a note on every beat.'],
    'Ride, walking bass, major key: the sunny side of jazz rap.',
  ),
  rebuild(
    3,
    'Rebuild Basement Tape',
    'Minor, dusty and slow: rebuild **Basement Tape**.',
    ['There is an open hat and a shaker, and no closed hat at all.', 'The chords barely move: listen for when the bass changes.'],
    'A two-chord minor loop can carry a whole song when the drums and bass keep it moving.',
  ),
  ...MIXED_BREAK_DRILLS,
];

export const DRILLS: Drill[] = [...LISTEN, ...BOOM_BAP, ...SWING, ...CHORDS, ...BASS, ...MELODY, ...DUST, ...ARRANGE, ...MIXED];

export type { Drill, SongRef };

export function drillById(id: string | null | undefined): Drill | undefined {
  return DRILLS.find((d) => d.id === id);
}

export function drillsFor(lesson: string): Drill[] {
  return DRILLS.filter((d) => d.lesson === lesson);
}

/** YouTube search link for a record (search, not a guessed video id). */
export function youtubeSearch(ref: SongRef): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${ref.artist} ${ref.title}`)}`;
}
