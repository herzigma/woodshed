// The Stylus mode's guided path: small steps from "touch the keys" to a
// layered loop. Each step has a check; most can be heard (A/B) or done for you.

import { useSyncExternalStore } from 'react';
import { type PocketSong, type PVel, type StylusNote, blankPocket, emptyBeat, normalizePocket } from './model';
import { pocketStore, pocketUi } from './store';

export interface GuideStep {
  id: string;
  title: string;
  text: string;
  why?: string;
  check: (s: PocketSong, ev: ReadonlyMap<string, number>) => boolean;
  solve?: (s: PocketSong) => PocketSong;
  /** Applied the first time you reach the step. */
  start?: (s: PocketSong) => PocketSong;
  focus?: string;
}

const N = (...t: [number, number, number][]): StylusNote[] => t.map(([step, len, midi]) => ({ step, len, midi }));
const setLane = (s: PocketSong, d: keyof PocketSong['beat'], steps: number[], v: PVel = 2): PocketSong => ({
  ...s,
  beat: { ...s.beat, [d]: s.beat[d].map((x, i) => (steps.includes(i % 16) ? (x || v) : x)) },
});
const setNotes = (s: PocketSong, i: number, notes: StylusNote[]): PocketSong => ({
  ...s,
  tracks: s.tracks.map((t, k) => (k === i ? { ...t, notes } : t)),
});

export const GUIDE: GuideStep[] = [
  {
    id: 'listen',
    title: 'Hear where you are headed',
    text: 'Press **Play** to hear *Robot Picnic*: a pocket beat plus two layers played with a stylus. Watch the keys light up.',
    why: 'Every layer you hear was played on the keyboard below. By the end of this guide you will have made one like it.',
    check: (_s, ev) => ev.has('play'),
    focus: 'play',
  },
  {
    id: 'slide',
    title: 'Touch the metal',
    text: '**Press and drag** along the keyboard, all the way from one end to the other. (Your computer keys work too: A W S E D F T G Y H U J K.)',
    why: 'That stepped glide is the signature sound of a stylus synth: each key is its own note, with no pitch in between.',
    check: (_s, ev) => ev.has('slide'),
    focus: 'keyboard',
  },
  {
    id: 'safe',
    title: 'Safe keys',
    text: 'The **glowing keys** fit the song. With **Safe keys** on, the others jump to the nearest glowing note, so nothing sounds wrong. Play any **8 notes**: short taps, slides, whatever you like.',
    why: 'Training wheels. Turn Safe keys off any time to use all 12 notes.',
    check: (_s, ev) => (ev.get('note') ?? 0) >= 8,
    focus: 'keyboard',
  },
  {
    id: 'riff',
    title: 'Follow the lights',
    text: 'Pick **Twinkle, Twinkle** under **Follow the lights**, then touch each key as it lights up. Press **Play it** first if you want to hear it.',
    why: 'Copying tunes by ear and by touch is how most players learn. Your hand learns the distances between notes.',
    check: (_s, ev) => ev.has('riff:done'),
    focus: 'riffs',
  },
  {
    id: 'beat',
    title: 'A beat of your own',
    text: "Here's an empty pocket. In the **Beat** grid, put the **Kick** on steps **1** and **9** and the **Snare** on **5** and **13**.",
    why: 'Kick on 1 and 3, snare on 2 and 4: the backbone of almost every beat. Steps are 16th notes, so the beats are steps 1, 5, 9 and 13.',
    start: () => normalizePocket({ ...blankPocket(), name: GUIDE_POCKET, bpm: 104, beat: emptyBeat() }),
    check: (s) => !!(s.beat.kick[0] && s.beat.kick[8] && s.beat.snare[4] && s.beat.snare[12]),
    solve: (s) => setLane(setLane(s, 'kick', [0, 8], 3), 'snare', [4, 12], 3),
    focus: 'beat',
  },
  {
    id: 'hats',
    title: 'Keep time with hats',
    text: 'Add a **Hi-hat** on every other step (1, 3, 5, 7...). Drag along the row to paint them in.',
    why: 'Hats fill the gaps and set the speed you feel. Try the soft brush on every second one.',
    check: (s) => [0, 2, 4, 6, 8, 10, 12, 14].filter((i) => s.beat.hat[i]).length >= 6,
    solve: (s) => setLane(s, 'hat', [0, 2, 4, 6, 8, 10, 12, 14]),
    focus: 'beat',
  },
  {
    id: 'bass',
    title: 'Record a bassline',
    text: 'Pick the **Bass** layer, press **● Rec**, then **Play**. Tap low notes along with the kick. The loop keeps going, so take as many passes as you need; new notes replace old ones.',
    why: 'Recording while the loop plays is how loop-based music gets built: one layer at a time, each played along with the last.',
    check: (s) => s.tracks[0].notes.length >= 4,
    solve: (s) => setNotes(s, 0, N([0, 3, 45], [6, 2, 45], [8, 3, 52], [14, 2, 50], [16, 3, 45], [22, 2, 48], [24, 3, 52], [30, 2, 55])),
    focus: 'layers',
  },
  {
    id: 'riff-layer',
    title: 'Answer it',
    text: 'Now pick the **Riff** layer and record a short phrase in the gaps of the bassline: a few quick taps and one little slide.',
    why: 'Call and response: one part says something, another answers. Leaving space is what makes it groove.',
    check: (s) => s.tracks[1].notes.length >= 4,
    solve: (s) => setNotes(s, 1, N([4, 1, 57], [5, 1, 60], [6, 2, 62], [12, 2, 60], [20, 1, 57], [21, 1, 60], [22, 2, 64], [28, 3, 62])),
    focus: 'layers',
  },
  {
    id: 'lead',
    title: 'Sing on top',
    text: 'Turn on **Vibrato** for the **Lead** layer and record two or three long notes over the top.',
    why: 'Vibrato is a fast wobble in pitch. It turns a buzzy tone into something that sounds sung.',
    check: (s) => s.tracks[2].vibrato && s.tracks[2].notes.length >= 2,
    solve: (s) => {
      const withNotes = setNotes(s, 2, N([0, 8, 64], [8, 6, 62], [16, 8, 60], [24, 8, 57]));
      return { ...withNotes, tracks: withNotes.tracks.map((t, i) => (i === 2 ? { ...t, vibrato: true } : t)) };
    },
    focus: 'layers',
  },
  {
    id: 'fx',
    title: 'Send it to space',
    text: 'Turn **Echo** up past halfway and add some **Space**. A touch of **Crunch** makes it gritty.',
    why: 'Echo repeats each note in time with the beat. It makes a tiny instrument sound huge.',
    check: (s) => s.fx.echo >= 0.4 && s.fx.space >= 0.3,
    solve: (s) => ({ ...s, fx: { ...s.fx, echo: Math.max(s.fx.echo, 0.5), space: Math.max(s.fx.space, 0.35) } }),
    focus: 'fx',
  },
  {
    id: 'share',
    title: 'Take it with you',
    text: 'You made a track. Use **Export** to save a WAV or copy a share link. Then load a **starter** and remix it, or start a new pocket.',
    check: (_s, ev) => ev.has('export') || ev.has('share'),
    focus: 'export',
  },
];

// ---------------------------------------------------------------------------
// Events ("slide", "note", "riff:done", ...) for the current step.

let events = new Map<string, number>();
const listeners = new Set<() => void>();
let version = 0;

export function markPocket(e: string) {
  events = new Map(events);
  events.set(e, (events.get(e) ?? 0) + 1);
  version++;
  listeners.forEach((l) => l());
}

function resetEvents() {
  events = new Map();
  version++;
  listeners.forEach((l) => l());
}

export function usePocketEvents(): ReadonlyMap<string, number> {
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
  );
  return events;
}

/** The pocket you build from step 5 on (play-along steps before it use whatever is loaded). */
export const GUIDE_POCKET = 'My first pocket';
const BUILD_FROM = GUIDE.findIndex((g) => g.start);

/**
 * The guide's own pocket as it would be on arriving at step `idx`: fresh, with
 * every earlier build step already done for you.
 */
export function guidePocketAt(idx: number): PocketSong {
  let s = GUIDE[BUILD_FROM].start!(blankPocket());
  for (let j = BUILD_FROM; j < idx; j++) if (GUIDE[j].solve) s = normalizePocket(GUIDE[j].solve!(s));
  return s;
}

/**
 * Move the guide. Entering the build steps from any other pocket starts the
 * guide's own (undoable). Returns true when it did.
 */
export function goToGuideStep(i: number): boolean {
  const idx = Math.max(0, Math.min(GUIDE.length - 1, i));
  let fresh = false;
  if (idx >= BUILD_FROM && pocketStore.get().name !== GUIDE_POCKET) {
    pocketStore.replace(guidePocketAt(idx));
    fresh = true;
  }
  resetEvents();
  pocketUi.set({ guideStep: idx });
  return fresh;
}
