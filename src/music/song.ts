// The song: one plain, serializable object. Everything the app plays comes
// from here, so saving, sharing and undo are just copies of it.

import {
  type ChordColor,
  type ChordInfo,
  type MelodyScaleId,
  type ModeId,
  type Voicing,
  bassRootMidi,
  buildChord,
  melodyTonicMidi,
  voiceProgression,
} from './theory';

export const STEPS_PER_BAR = 16;
export const BARS = 4;
export const TOTAL_STEPS = STEPS_PER_BAR * BARS;
export const HALVES = BARS * 2;

/** 0 off, 1 ghost, 2 normal, 3 accent */
export type Vel = 0 | 1 | 2 | 3;
export const VEL_GAIN = [0, 0.3, 0.72, 1];
export const VEL_NAMES = ['off', 'ghost', 'normal', 'accent'];

export const DRUM_IDS = ['kick', 'snare', 'rim', 'hat', 'ohat', 'ride', 'shaker'] as const;
export type DrumId = (typeof DRUM_IDS)[number];
export const DRUM_LABELS: Record<DrumId, string> = {
  kick: 'Kick',
  snare: 'Snare',
  rim: 'Rim',
  hat: 'Hi-hat',
  ohat: 'Open hat',
  ride: 'Ride',
  shaker: 'Shaker',
};
export const DRUM_HINTS: Record<DrumId, string> = {
  kick: 'The "boom". Low thump that anchors the groove.',
  snare: 'The "bap". Usually on beats 2 and 4.',
  rim: 'A woody click. Great for ghost notes and fills.',
  hat: 'Ticking time-keeper. Swing lives here.',
  ohat: 'A sizzle that opens up the groove. Cuts off the closed hat.',
  ride: 'Jazz cymbal shimmer.',
  shaker: 'Soft 16th-note motion underneath everything.',
};

export const BASS_DEGS = ['R', '3', '5', '7', '8', '5v', 'up', 'dn'] as const;
export type BassDeg = (typeof BASS_DEGS)[number];
export const BASS_LABELS: Record<BassDeg, string> = {
  R: 'Root',
  '3': '3rd',
  '5': '5th',
  '7': '7th',
  '8': 'Oct',
  '5v': '5th↓',
  up: '↗ next',
  dn: '↘ next',
};
export const BASS_HINTS: Record<BassDeg, string> = {
  R: "The chord's home note. Always safe.",
  '3': 'Tells your ear major or minor.',
  '5': 'Strong and neutral. Root + 5th is the classic bass move.',
  '7': 'Jazzy color. Use it as a passing tone.',
  '8': 'The root, an octave up. Adds bounce.',
  '5v': 'The 5th, below the root. A deep, walking feel.',
  up: 'Chromatic approach: a half step below the NEXT chord. Pulls you into the change.',
  dn: 'Chromatic approach from a half step above the next chord.',
};

export interface MelodyNote {
  step: number;
  len: number;
  semi: number; // semitones above the melody tonic
  v: Vel;
}

export type KeysSound = 'rhodes' | 'organ' | 'pad' | 'vibes';
export type LeadSound = 'vibes' | 'horn' | 'flute' | 'rhodes';
export type BassSound = 'pizz' | 'upright' | 'sub';
export type KitId = 'jazz' | 'dusty' | 'tight';

export const KEYS_SOUNDS: Record<KeysSound, string> = {
  rhodes: 'Electric piano',
  organ: 'Jazz organ',
  pad: 'Warm pad',
  vibes: 'Vibraphone',
};
export const LEAD_SOUNDS: Record<LeadSound, string> = {
  vibes: 'Vibraphone',
  horn: 'Muted trumpet',
  flute: 'Flute',
  rhodes: 'Electric piano',
};
export const BASS_SOUNDS: Record<BassSound, string> = {
  pizz: 'Upright bass (recorded)',
  upright: 'Upright bass (synth)',
  sub: 'Sub bass (synth)',
};
export const KITS: Record<KitId, string> = {
  jazz: 'Jazz kit (recorded)',
  dusty: 'Dusty kit (synth)',
  tight: 'Tight kit (synth)',
};

export type TrackId = DrumId | 'bass' | 'keys' | 'lead';
export const TRACK_IDS: TrackId[] = [...DRUM_IDS, 'bass', 'keys', 'lead'];

export interface Mix {
  vol: number; // 0..1
  mute: boolean;
  solo: boolean;
}

export interface Fx {
  dust: number;
  warmth: number;
  wobble: number;
  space: number;
  punch: number;
}

export interface Song {
  v: 1;
  name: string;
  bpm: number;
  swing: number; // MPC-style percent, 50 = straight, 66 = triplet
  humanize: number; // 0..1
  key: number; // tonic pitch class
  mode: ModeId;
  chordColor: ChordColor;
  /** One entry per half bar: scale degree, or null to keep the previous chord. */
  chords: (number | null)[];
  drums: Record<DrumId, Vel[]>;
  bass: (BassDeg | null)[];
  comp: Vel[];
  compLen: number; // 0.15..1, how long chord hits ring
  melody: MelodyNote[];
  melodyScale: MelodyScaleId;
  sounds: { keys: KeysSound; lead: LeadSound; bass: BassSound; kit: KitId };
  mix: Record<TrackId, Mix>;
  fx: Fx;
  /** Per-drum timing offset in ms (negative = early, positive = lazy). */
  nudge: Record<DrumId, number>;
}

// ---------------------------------------------------------------------------
// Builders

/** "x...x..o" -> velocities. x normal, X accent, o ghost, . off. Repeats to fill all bars. */
export function pat(s: string): Vel[] {
  const one = s.replace(/\s/g, '');
  const out: Vel[] = [];
  for (let i = 0; i < TOTAL_STEPS; i++) {
    const c = one[i % one.length];
    out.push(c === 'X' ? 3 : c === 'x' ? 2 : c === 'o' ? 1 : 0);
  }
  return out;
}

/** "R...5...R.....up" style bass pattern (tokens separated by spaces, "." = rest). */
export function bassPat(tokens: string): (BassDeg | null)[] {
  const t = tokens.trim().split(/\s+/);
  const out: (BassDeg | null)[] = [];
  for (let i = 0; i < TOTAL_STEPS; i++) {
    const tok = t[i % t.length];
    out.push(tok === '.' ? null : (tok as BassDeg));
  }
  return out;
}

export function emptyDrums(): Record<DrumId, Vel[]> {
  return Object.fromEntries(DRUM_IDS.map((d) => [d, pat('.')])) as Record<DrumId, Vel[]>;
}

const DEFAULT_VOL: Record<TrackId, number> = {
  kick: 0.9,
  snare: 0.8,
  rim: 0.6,
  hat: 0.55,
  ohat: 0.45,
  ride: 0.4,
  shaker: 0.4,
  bass: 0.8,
  keys: 0.62,
  lead: 0.6,
};

export function defaultMix(): Record<TrackId, Mix> {
  return Object.fromEntries(TRACK_IDS.map((t) => [t, { vol: DEFAULT_VOL[t], mute: false, solo: false }])) as Record<
    TrackId,
    Mix
  >;
}

export function blankSong(): Song {
  return {
    v: 1,
    name: 'Untitled groove',
    bpm: 90,
    swing: 50,
    humanize: 0.15,
    key: 2,
    mode: 'dorian',
    chordColor: 'seventh',
    chords: [0, null, null, null, 3, null, null, null],
    drums: emptyDrums(),
    bass: bassPat('.'),
    comp: pat('.'),
    compLen: 0.9,
    melody: [],
    melodyScale: 'pentatonic',
    sounds: { keys: 'rhodes', lead: 'vibes', bass: 'pizz', kit: 'jazz' },
    mix: defaultMix(),
    fx: { dust: 0.35, warmth: 0.4, wobble: 0.25, space: 0.3, punch: 0.4 },
    nudge: Object.fromEntries(DRUM_IDS.map((d) => [d, 0])) as Record<DrumId, number>,
  };
}

/** Fill in anything missing from an older or hand-edited song file. */
export function normalizeSong(raw: unknown): Song {
  const base = blankSong();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Song>;
  const fit = <T>(arr: T[] | undefined, fill: T, len: number): T[] => {
    const a = Array.isArray(arr) ? arr.slice(0, len) : [];
    while (a.length < len) a.push(fill);
    return a;
  };
  const drums = { ...base.drums };
  for (const d of DRUM_IDS) drums[d] = fit(r.drums?.[d], 0 as Vel, TOTAL_STEPS);
  const mix = defaultMix();
  for (const t of TRACK_IDS) if (r.mix?.[t]) mix[t] = { ...mix[t], ...r.mix[t] };
  return {
    ...base,
    ...r,
    v: 1,
    chords: fit(r.chords, null, HALVES),
    drums,
    bass: fit(r.bass, null, TOTAL_STEPS),
    comp: fit(r.comp, 0 as Vel, TOTAL_STEPS),
    melody: Array.isArray(r.melody) ? r.melody.filter((n) => n && n.step < TOTAL_STEPS) : [],
    sounds: { ...base.sounds, ...(r.sounds ?? {}) },
    mix,
    fx: { ...base.fx, ...(r.fx ?? {}) },
    nudge: { ...base.nudge, ...(r.nudge ?? {}) },
  };
}

// ---------------------------------------------------------------------------
// Derived data (cached per song object, which is immutable).

export interface Derived {
  /** Chord sounding in each half bar. */
  halfChords: ChordInfo[];
  /** Voicing for each half bar. */
  halfVoicings: Voicing[];
  /** Which half-bar slots start a new chord. */
  changes: boolean[];
  melodyAt: Map<number, MelodyNote[]>;
}

const cache = new WeakMap<Song, Derived>();
const chordCache = new Map<string, { halfChords: ChordInfo[]; halfVoicings: Voicing[]; changes: boolean[] }>();

export function resolvedDegrees(song: Song): number[] {
  const firstSet = song.chords.findIndex((c) => c !== null);
  const out: number[] = [];
  // Before the first explicit chord, wrap around to the last one.
  let cur = firstSet === -1 ? 0 : ([...song.chords].reverse().find((c) => c !== null) as number);
  for (let h = 0; h < HALVES; h++) {
    const c = song.chords[h];
    if (c !== null && c !== undefined) cur = c;
    out.push(cur);
  }
  return out;
}

export function derive(song: Song): Derived {
  const hit = cache.get(song);
  if (hit) return hit;
  const ckey = `${song.key}|${song.mode}|${song.chordColor}|${song.chords.join(',')}`;
  let chordPart = chordCache.get(ckey);
  if (!chordPart) {
    const degs = resolvedDegrees(song);
    const changes = degs.map((d, h) => h === 0 || d !== degs[h - 1] || song.chords[h] !== null);
    // Voice-lead the sequence of chord *changes*, then spread back over halves.
    const changeIdx: number[] = [];
    degs.forEach((_, h) => {
      if (changes[h]) changeIdx.push(h);
    });
    const seq = changeIdx.map((h) => buildChord(song.key, song.mode, degs[h], song.chordColor));
    const voiced = voiceProgression(seq);
    const halfChords: ChordInfo[] = [];
    const halfVoicings: Voicing[] = [];
    let k = -1;
    for (let h = 0; h < HALVES; h++) {
      if (changes[h]) k++;
      halfChords.push(seq[k]);
      halfVoicings.push(voiced[k]);
    }
    chordPart = { halfChords, halfVoicings, changes };
    if (chordCache.size > 200) chordCache.clear();
    chordCache.set(ckey, chordPart);
  }
  const melodyAt = new Map<number, MelodyNote[]>();
  for (const n of song.melody) {
    const list = melodyAt.get(n.step);
    if (list) list.push(n);
    else melodyAt.set(n.step, [n]);
  }
  const d: Derived = { ...chordPart, melodyAt };
  cache.set(song, d);
  return d;
}

export const halfOf = (step: number) => Math.floor(step / 8) % HALVES;

export function chordAt(song: Song, step: number): ChordInfo {
  return derive(song).halfChords[halfOf(step)];
}

/** Resolve a bass degree to a MIDI note at a given step. */
export function bassMidi(song: Song, step: number, deg: BassDeg): number {
  const d = derive(song);
  const h = halfOf(step);
  const c = d.halfChords[h];
  const root = bassRootMidi(c.rootPc);
  // "Next chord" = the chord at the next half bar that changes (or the next half).
  let nh = (h + 1) % HALVES;
  for (let i = 1; i <= HALVES; i++) {
    const cand = (h + i) % HALVES;
    if (d.changes[cand] && d.halfChords[cand] !== c) {
      nh = cand;
      break;
    }
  }
  const next = d.halfChords[nh];
  let nextRoot = bassRootMidi(next.rootPc);
  if (Math.abs(nextRoot + 12 - root) < Math.abs(nextRoot - root)) nextRoot += 12;
  switch (deg) {
    case 'R':
      return root;
    case '3':
      return root + c.third;
    case '5':
      return root + c.fifth;
    case '7':
      return root + c.seventh;
    case '8':
      return root + 12;
    case '5v': {
      const n = root + c.fifth - 12;
      return n < 28 ? n + 12 : n;
    }
    case 'up':
      return nextRoot - 1;
    case 'dn':
      return nextRoot + 1;
  }
}

export function melodyMidi(song: Song, semi: number): number {
  return melodyTonicMidi(song.key) + semi;
}

/** Is this melody pitch the root, 3rd or 5th of the chord at this step (the safest landing notes)? */
export function isTriadTone(song: Song, step: number, semi: number): boolean {
  const c = chordAt(song, step);
  const pc = (((melodyTonicMidi(song.key) + semi - c.rootPc) % 12) + 12) % 12;
  return pc === 0 || pc === c.third % 12 || pc === c.fifth % 12;
}

/** Is this melody pitch a tone of the chord sounding at this step? */
export function isChordTone(song: Song, step: number, semi: number): boolean {
  const c = chordAt(song, step);
  const pc = (((melodyTonicMidi(song.key) + semi - c.rootPc) % 12) + 12) % 12;
  return c.tones.some((t) => t % 12 === pc);
}
