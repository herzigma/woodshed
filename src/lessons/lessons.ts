// The guided path. Each lesson follows Use -> Modify -> Create:
// hear it, change it, then make your own version. Lessons build ONE beat
// that the learner keeps, starting from lesson 2.
//
// Text supports **bold** only.

import {
  type DrumId,
  type MelodyNote,
  type Song,
  type Vel,
  blankSong,
  normalizeSong,
  pat,
  resolvedDegrees,
  isTriadTone,
} from '../music/song';
import { STARTERS } from '../music/presets';

export type Area =
  | 'play'
  | 'layers'
  | 'tempo'
  | 'swing'
  | 'key'
  | 'drums'
  | 'brush'
  | 'chords'
  | 'comp'
  | 'bass'
  | 'melody'
  | 'sounds'
  | 'vibe'
  | 'bars'
  | 'dice'
  | 'mixer'
  | 'export'
  | 'starters';

export interface CheckCtx {
  playing: boolean;
  events: Set<string>;
}

export interface LessonStep {
  text: string;
  why?: string;
  check?: (s: Song, c: CheckCtx) => boolean;
  /** Apply the answer ("Show me"); also what "Hear it" plays. */
  solve?: (s: Song) => Song;
  focus?: string;
}

export interface Lesson {
  id: string;
  title: string;
  tagline: string;
  reveal: Area[];
  drums?: DrumId[];
  /** Applied the first time the lesson is opened. */
  start?: (s: Song) => Song;
  steps: LessonStep[];
}

// ---------------------------------------------------------------------------
// Helpers

const bar1 = (a: Vel[]) => a.slice(0, 16);
const setSteps = (a: Vel[], steps: number[], v: Vel): Vel[] => a.map((x, i) => (steps.includes(i % 16) ? v : x));
const drums = (s: Song, id: DrumId, fn: (a: Vel[]) => Vel[]): Song => ({ ...s, drums: { ...s.drums, [id]: fn(s.drums[id]) } });
const count = <T>(a: T[], f: (x: T) => boolean) => a.filter(f).length;
const allMuted = (s: Song, ids: string[]) => ids.every((i) => s.mix[i as DrumId].mute);
const DRUMS: DrumId[] = ['kick', 'snare', 'rim', 'hat', 'ohat', 'ride', 'shaker'];
const noMutes = (s: Song) => Object.values(s.mix).every((m) => !m.mute && !m.solo);
const setMix = (s: Song, ids: string[], patch: { mute?: boolean; solo?: boolean }): Song => {
  const mix = { ...s.mix };
  for (const id of ids) mix[id as DrumId] = { ...mix[id as DrumId], ...patch };
  return { ...s, mix };
};
const clearMix = (s: Song): Song => setMix(s, Object.keys(s.mix), { mute: false, solo: false });
const addNotes = (s: Song, notes: MelodyNote[]): Song => {
  const keep = s.melody.filter((m) => !notes.some((n) => m.step < n.step + n.len && n.step < m.step + m.len));
  return { ...s, melody: [...keep, ...notes].sort((a, b) => a.step - b.step) };
};

function myFirstBeat(): Song {
  const b = blankSong();
  return normalizeSong({
    ...b,
    name: 'My first beat',
    bpm: 90,
    swing: 50,
    key: 5,
    mode: 'dorian',
    chordColor: 'seventh',
    chords: [0, null, null, null, 0, null, null, null],
    comp: pat('.'),
    sounds: { keys: 'rhodes', lead: 'vibes', bass: 'pizz', kit: 'jazz' },
    fx: { dust: 0.3, warmth: 0.4, wobble: 0.15, space: 0.25, punch: 0.3 },
  });
}

// ---------------------------------------------------------------------------

export const LESSONS: Lesson[] = [
  {
    id: 'listen',
    title: 'Take it apart',
    tagline: 'Hear how a beat is built from layers',
    reveal: ['play', 'layers'],
    start: () => normalizeSong(STARTERS[0].song),
    steps: [
      {
        text: 'Press **Play** (or hit the spacebar). This is **Night Drive**, a finished beat made entirely in Woodshed.',
        why: 'Before you build anything, listen like a producer. Nod along and find beat 1, where the loop starts over.',
        check: (_s, c) => c.playing,
        focus: 'play',
      },
      {
        text: 'Every beat is a stack of layers. **Mute the Drums** layer and listen to what is left.',
        why: 'Without drums, the music floats. Drums are the "body" of hip-hop.',
        check: (s) => allMuted(s, DRUMS),
        solve: (s) => setMix(clearMix(s), DRUMS, { mute: true }),
        focus: 'layer-drums',
      },
      {
        text: 'Unmute the drums, then **Solo the Bass**. Hear how it changes notes when the chords change?',
        why: 'The bass is the bridge between the rhythm (drums) and the harmony (chords).',
        check: (s) => s.mix.bass.solo && !allMuted(s, DRUMS),
        solve: (s) => setMix(clearMix(s), ['bass'], { solo: true }),
        focus: 'layer-bass',
      },
      {
        text: 'Clear the solo, then try muting **Chords** and **Melody** one at a time. What does the beat lose each time? End with everything on.',
        check: (s, c) => (c.events.has('mute:keys') || c.events.has('mute:lead')) && noMutes(s),
        focus: 'layers',
      },
      {
        text: "That's the whole recipe: **drums, bass, chords, melody**, plus a little dust. Next, you'll build every layer yourself, starting from silence.",
      },
    ],
  },
  {
    id: 'boom-bap',
    title: 'Boom & bap',
    tagline: 'Kick and snare: the backbone',
    reveal: ['drums', 'tempo'],
    drums: ['kick', 'snare'],
    start: () => myFirstBeat(),
    steps: [
      {
        text: 'A fresh beat, all yours. Press play: silence. The **snare** (the "bap") goes on beats 2 and 4. Click steps **5** and **13** in the Snare row.',
        why: 'Steps are 16th notes, so beats land on steps 1, 5, 9 and 13. The backbeat on 2 and 4 is what your head nods to.',
        check: (s) => s.drums.snare[4] > 0 && s.drums.snare[12] > 0,
        solve: (s) => drums(s, 'snare', (a) => setSteps(a, [4, 12], 3)),
        focus: 'row-snare',
      },
      {
        text: 'The **kick** (the "boom") starts the bar. Put a kick on step **1**.',
        check: (s) => s.drums.kick[0] > 0,
        solve: (s) => drums(s, 'kick', (a) => setSteps(a, [0], 3)),
        focus: 'row-kick',
      },
      {
        text: 'Boom-bap kicks bounce around the snare. Add kicks on steps **3**, **7** and **11**.',
        why: 'Kicks between the snares are what make it boom-bap instead of a march. Steps 3, 7 and 11 are the classic pocket.',
        check: (s) => [2, 6, 10].every((i) => s.drums.kick[i] > 0),
        solve: (s) => drums(s, 'kick', (a) => setSteps(setSteps(a, [0], 3), [2, 6, 10], 2)),
        focus: 'row-kick',
      },
      {
        text: 'Your turn. Move a kick, add one, take one away. Click a drum name to hear it alone. If your head nods, it is right.',
        why: 'Try also the **Tempo**: most jazz rap lives between 85 and 100 BPM.',
      },
    ],
  },
  {
    id: 'swing',
    title: 'The swing',
    tagline: 'Hi-hats, ghost notes and the head-nod',
    reveal: ['swing', 'brush'],
    drums: ['hat', 'ohat'],
    steps: [
      {
        text: 'Add the **hi-hat** on every step, all 16. Tip: click and drag across the row.',
        why: 'Sixteen hats per bar is the clock ticking. Swing will bend it in a second.',
        check: (s) => count(bar1(s.drums.hat), (v) => v > 0) >= 15,
        solve: (s) => drums(s, 'hat', (a) => a.map(() => 2)),
        focus: 'row-hat',
      },
      {
        text: 'Sounds robotic. Pick the **Ghost** brush (above the grid) and paint over the even steps (2, 4, 6 … 16) so every other hat is soft.',
        why: "Real drummers don't hit every note the same. Soft-loud-soft-loud makes a pattern breathe.",
        check: (s) => {
          const h = bar1(s.drums.hat);
          return h.filter((v, i) => i % 2 === 1 && v === 1).length >= 6 && h.filter((v, i) => i % 2 === 0 && v >= 2).length >= 6;
        },
        solve: (s) => drums(s, 'hat', (a) => a.map((_, i) => ((i % 2 === 0 ? 2 : 1) as Vel))),
        focus: 'brush',
      },
      {
        text: 'Now the secret sauce. Drag **Swing** to around **58–62%**. Listen to the hats loosen up.',
        why: 'Swing delays every second 16th note. 50% is straight, 66% is a full triplet shuffle. Late-80s and early-90s producers dialed this in on their samplers; it is the head-nod.',
        check: (s) => s.swing >= 56 && s.swing <= 67,
        solve: (s) => ({ ...s, swing: 60 }),
        focus: 'swing',
      },
      {
        text: 'Ghost notes on the snare: with the **Ghost** brush, add soft snares on steps **8** and/or **16**.',
        why: 'Ghost notes are felt more than heard. They fill the gaps around the backbeat; keep them off steps 5 and 13.',
        check: (s) => bar1(s.drums.snare).some((v, i) => v === 1 && i !== 4 && i !== 12),
        solve: (s) => drums(s, 'snare', (a) => setSteps(a, [7, 15], 1)),
        focus: 'row-snare',
      },
      {
        text: 'Put an **open hat** on step **15**, and clear the closed hat on that step. Hear it sizzle into the next bar?',
        check: (s) => s.drums.ohat[14] > 0,
        solve: (s) => drums(drums(s, 'ohat', (a) => setSteps(a, [14], 2)), 'hat', (a) => setSteps(a, [14], 0)),
        focus: 'row-ohat',
      },
      {
        text: 'Play with it: swing at 50, then 66. Swap a ghost note. Pick the feel you like best.',
      },
    ],
  },
  {
    id: 'chords',
    title: 'Chords',
    tagline: 'The color of the beat',
    reveal: ['chords', 'comp', 'key', 'layers'],
    start: (s) => ({ ...s, comp: s.comp.some((v) => v) ? s.comp : pat('X...............'), chordColor: 'seventh' }),
    steps: [
      {
        text: 'Chords are numbered by where they live in the key. **1** is home. Click a few chords in the **palette** to hear them.',
        why: 'Numbers work in every key, so you learn patterns instead of note names. Each number keeps its color everywhere.',
        check: (_s, c) => c.events.has('audition:chord'),
        focus: 'palette',
      },
      {
        text: 'The classic jazz-rap move is a two-chord vamp. Set the bars to **1 – 4 – 1 – 4**: pick chord 4, then click bars 2 and 4.',
        why: 'In this "cool minor" mood (Dorian), chord 4 is a major chord. Rocking between 1 and 4 is the sound of a lot of 90s jazz rap.',
        check: (s) => {
          const d = resolvedDegrees(s);
          return d[0] === 0 && d[2] === 3 && d[4] === 0 && d[6] === 3;
        },
        solve: (s) => ({ ...s, chords: [0, null, 3, null, 0, null, 3, null] }),
        focus: 'chord-lane',
      },
      {
        text: 'Change the chord **Color** from 7ths to **9ths**. Hear how much lusher it gets?',
        why: 'Plain triads sound like pop. Adding 7ths and 9ths is what our ears hear as "jazzy".',
        check: (s) => s.chordColor === 'ninth',
        solve: (s) => ({ ...s, chordColor: 'ninth' }),
        focus: 'chord-color',
      },
      {
        text: 'Give the chords a rhythm. In the chord **Rhythm** row add a second hit, e.g. on step **8** or **15**.',
        why: 'A chord that pushes in just before the beat (a "push") makes the loop lean forward.',
        check: (s) => count(bar1(s.comp), (v) => v > 0) >= 2,
        solve: (s) => ({ ...s, comp: setSteps(s.comp, [0], 3).map((v, i) => (i % 16 === 7 ? 2 : v) as Vel) }),
        focus: 'comp-row',
      },
      {
        text: 'Explore: change the **Mood** and **Key** in the top bar. Everything follows along, even your bass and melody later.',
      },
    ],
  },
  {
    id: 'bass',
    title: 'Bass',
    tagline: 'Lock in with the kick, walk with the chords',
    reveal: ['bass'],
    steps: [
      {
        text: 'The bass reads the chords for you. With the **Root** brush, click step **1** in the bass row.',
        why: 'The root is the chord\'s home note. It always fits.',
        check: (s) => s.bass[0] === 'R',
        solve: (s) => ({ ...s, bass: s.bass.map((b, i) => (i % 16 === 0 ? 'R' : b)) }),
        focus: 'bass-row',
      },
      {
        text: 'Bass and kick are partners. Put bass notes on the **same steps as your kicks**.',
        why: 'When the bass lands with the kick, the low end hits as one big, warm thump.',
        check: (s) => {
          const kicks = bar1(s.drums.kick)
            .map((v, i) => (v ? i : -1))
            .filter((i) => i >= 0);
          return kicks.filter((i) => s.bass[i]).length >= Math.min(2, kicks.length);
        },
        solve: (s) => ({ ...s, bass: s.bass.map((b, i) => (s.drums.kick[i % 16] ? b ?? 'R' : b)) }),
        focus: 'bass-row',
      },
      {
        text: 'Pick the **5th** brush and add a note somewhere between the kicks.',
        why: 'Root and 5th is the oldest bass move there is. Strong, never wrong.',
        check: (s) => s.bass.slice(0, 16).includes('5'),
        solve: (s) => ({ ...s, bass: s.bass.map((b, i) => (i % 16 === 7 && !b ? '5' : b)) }),
        focus: 'bass-brush',
      },
      {
        text: 'The jazz move: put **↗ next** on step **16**. It slides in a half step below the next chord.',
        why: 'A chromatic "approach note" pulls your ear into the chord change. Jazz bassists do this constantly.',
        check: (s) => s.bass[15] === 'up' || s.bass[15] === 'dn',
        solve: (s) => ({ ...s, bass: s.bass.map((b, i) => (i % 16 === 15 ? 'up' : b)) }),
        focus: 'bass-row',
      },
      {
        text: 'Try the **7th**, **Oct** and **5th↓** brushes. A bass that moves is a bass that grooves.',
        check: (s) => new Set(s.bass.filter(Boolean)).size >= 3,
        solve: (s) => ({ ...s, bass: s.bass.map((b, i) => (i % 16 === 12 && !b ? '7' : i % 16 === 10 && !b ? '8' : b)) }),
      },
    ],
  },
  {
    id: 'melody',
    title: 'Melody',
    tagline: 'Call and response, no wrong notes',
    reveal: ['melody', 'sounds'],
    steps: [
      {
        text: 'This grid only shows notes from the **pentatonic** scale, so nothing sounds wrong. **Glowing** cells are the root, 3rd and 5th of the chord underneath, the safest landing spots. Put **3 to 5 notes** in **bar 1**. Starting off the beat (step 3 or 7) sounds great.',
        why: 'Drag right while placing a note to make it longer. Click a note to delete it.',
        check: (s) => count(s.melody, (n) => n.step < 16) >= 3,
        solve: (s) =>
          addNotes(s, [
            { step: 2, semi: 7, len: 2, v: 2 },
            { step: 4, semi: 10, len: 2, v: 2 },
            { step: 6, semi: 12, len: 3, v: 3 },
            { step: 10, semi: 10, len: 2, v: 2 },
          ]),
        focus: 'melody-grid',
      },
      {
        text: "That's your **call**. Leave bar 2 mostly empty, because space is part of the music. Now **answer** in **bar 3**: something like bar 1, with a different ending.",
        why: 'Call and response comes from church music and the blues. Horns call, vibes answer, the MC raps in the gaps.',
        check: (s) => count(s.melody, (n) => n.step >= 32 && n.step < 48) >= 2,
        solve: (s) =>
          addNotes(s, [
            { step: 34, semi: 7, len: 2, v: 2 },
            { step: 36, semi: 10, len: 2, v: 2 },
            { step: 38, semi: 15, len: 4, v: 3 },
          ]),
        focus: 'melody-grid',
      },
      {
        text: 'Finish the phrase in **bar 4** with a **long note on a glowing cell**.',
        why: 'Ending on a chord tone sounds settled. Once that feels easy, try ending on a non-glowing note for a cooler, unresolved jazz feel.',
        check: (s) => s.melody.some((n) => n.step >= 48 && n.len >= 3 && isTriadTone(s, n.step, n.semi)),
        solve: (s) => {
          const semi = [7, 12, 0, 3, 15, 5, 10, 2, 9, 4].find((x) => isTriadTone(s, 50, x)) ?? 0;
          return addNotes(s, [{ step: 50, semi, len: 6, v: 2 }]);
        },
        focus: 'melody-grid',
      },
      {
        text: 'Pick a voice for your melody in the **Melody** layer: vibraphone, muted trumpet or flute.',
        check: (_s, c) => c.events.has('sound:lead'),
        focus: 'layer-lead',
      },
    ],
  },
  {
    id: 'dust',
    title: 'Dust it off',
    tagline: 'Make it sound like a record',
    reveal: ['vibe'],
    steps: [
      {
        text: 'Turn up **Dust**: vinyl crackle, a softer top end, a little crunch.',
        why: 'Jazz rap was built from old records played through 12-bit samplers. The grit is part of the sound.',
        check: (s) => s.fx.dust >= 0.55,
        solve: (s) => ({ ...s, fx: { ...s.fx, dust: 0.6 } }),
        focus: 'fx-dust',
      },
      {
        text: '**Wobble** adds a warped-tape drift to the music (not the drums).',
        check: (s) => s.fx.wobble >= 0.35,
        solve: (s) => ({ ...s, fx: { ...s.fx, wobble: 0.4 } }),
        focus: 'fx-wobble',
      },
      {
        text: '**Punch** squeezes the drums and makes the music duck under every kick. That is the pump.',
        why: 'Producers squashed drums and samples together through compressors. The music "breathing" with the kick glues everything into one sound.',
        check: (s) => s.fx.punch >= 0.55,
        solve: (s) => ({ ...s, fx: { ...s.fx, punch: 0.6 } }),
        focus: 'fx-punch',
      },
      {
        text: '**Warmth** and **Space** finish it off. A little goes a long way. Set them by ear.',
      },
    ],
  },
  {
    id: 'arrange',
    title: 'Make it yours',
    tagline: 'Variation, dice and sharing',
    reveal: ['bars', 'dice', 'mixer', 'export', 'starters'],
    steps: [
      {
        text: 'Until now every bar played the same drums. Above the drum grid, switch to **Bar 4** and change it: drop the kick, or add a fill.',
        why: 'A small change in the last bar tells the listener "here comes the top again". Producers call it a turnaround.',
        check: (s) => DRUMS.some((d) => s.drums[d].slice(48, 64).join() !== s.drums[d].slice(0, 16).join()),
        solve: (s) =>
          drums(
            drums(s, 'kick', (a) => a.map((v, i) => (i >= 48 && i % 16 !== 0 ? 0 : v) as Vel)),
            'snare',
            (a) => a.map((v, i) => (i === 61 || i === 62 || i === 63 ? (1 as Vel) : v)),
          ),
        focus: 'bars',
      },
      {
        text: 'Roll the **dice** on any lane for a fresh idea. Do not like it? **Undo** (Ctrl+Z).',
        why: 'The dice stay in key and in style, so a roll is a starting point you can edit.',
        check: (_s, c) => c.events.has('dice'),
      },
      {
        text: '**Export** your beat as a WAV file, or copy a **Share** link.',
        check: (_s, c) => c.events.has('export') || c.events.has('share'),
        focus: 'export',
      },
      {
        text: "You built a full beat from silence. Switch to **Studio** to get everything unlocked, or load a starter beat and take it apart. Keep woodshedding.",
      },
    ],
  },
];

export function revealedAreas(lessonIdx: number): Set<Area> {
  const out = new Set<Area>();
  for (let i = 0; i <= Math.min(lessonIdx, LESSONS.length - 1); i++) LESSONS[i].reveal.forEach((a) => out.add(a));
  return out;
}

export function revealedDrums(lessonIdx: number): Set<DrumId> {
  const out = new Set<DrumId>();
  for (let i = 0; i <= Math.min(lessonIdx, LESSONS.length - 1); i++) LESSONS[i].drums?.forEach((d) => out.add(d));
  return out;
}

