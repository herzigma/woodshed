// The Stylus mode's data: a pocket beat (drum steps) plus up to three
// monophonic stylus layers recorded or drawn onto a 16th-note grid.

import { mod12 } from '../music/theory';

export const STEPS_PER_BAR = 16;
export const MAX_BARS = 4;
export const MAX_STEPS = STEPS_PER_BAR * MAX_BARS;

// --- The keyboard ------------------------------------------------------------
// A metal keyboard played with a stylus: 20 chromatic keys from A to E, like
// the classic pocket stylus synths (A2-E4 in the middle range). Each layer
// picks a range: Low (an octave down, for bass), Mid, or High (for leads).
export const KEY_LOW = 45; // A2
export const KEY_COUNT = 20; // A2 .. E4

/**
 * Stylus-synth tab numbers: naturals 1-12 from the bottom A, sharps as
 * "x.5" (A# = 1.5). Lets players read the many tabs written for these instruments.
 */
export const KEY_TABS = ['1', '1.5', '2', '3', '3.5', '4', '4.5', '5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '10', '10.5', '11', '11.5', '12'];
export const isSharpKey = (k: number) => KEY_TABS[k].includes('.');
export const RANGE_LABELS: Record<-1 | 0 | 1, string> = { [-1]: 'Low', 0: 'Mid', 1: 'High' };

export type ScaleId = 'minorPent' | 'majorPent' | 'minor' | 'major' | 'blues' | 'chromatic';
export const SCALES: Record<ScaleId, { label: string; steps: number[]; hint: string }> = {
  minorPent: { label: 'Minor pentatonic', steps: [0, 3, 5, 7, 10], hint: 'Five notes, no wrong ones. Moody and bluesy.' },
  majorPent: { label: 'Major pentatonic', steps: [0, 2, 4, 7, 9], hint: 'Five notes, no wrong ones. Bright and folky.' },
  minor: { label: 'Minor', steps: [0, 2, 3, 5, 7, 8, 10], hint: 'Seven notes. Dark, cinematic.' },
  major: { label: 'Major', steps: [0, 2, 4, 5, 7, 9, 11], hint: 'Seven notes. Happy, sing-song.' },
  blues: { label: 'Blues', steps: [0, 3, 5, 6, 7, 10], hint: 'Minor pentatonic plus the "blue" note.' },
  chromatic: { label: 'All 12 notes', steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], hint: 'Every key, no safety net.' },
};

export function inScale(midi: number, key: number, scale: ScaleId): boolean {
  return SCALES[scale].steps.includes(mod12(midi - key));
}

/** Nearest in-scale note (ties go down), for "safe keys". */
export function snapToScale(midi: number, key: number, scale: ScaleId): number {
  if (inScale(midi, key, scale)) return midi;
  for (let d = 1; d < 12; d++) {
    if (inScale(midi - d, key, scale)) return midi - d;
    if (inScale(midi + d, key, scale)) return midi + d;
  }
  return midi;
}

// --- Sounds --------------------------------------------------------------------
export type StylusSound = 'vintage' | 'square' | 'mellow' | 'whistle';
export const STYLUS_SOUNDS: Record<StylusSound, { label: string; hint: string }> = {
  vintage: { label: 'Vintage', hint: 'The late-60s original: a thin, nasal buzz from a narrow pulse wave.' },
  square: { label: 'Square', hint: 'The later models: a fuller, hollow square-wave buzz.' },
  mellow: { label: 'Mellow', hint: 'Rounder and darker, like the line output. Great for bass.' },
  whistle: { label: 'Whistle', hint: 'Soft and pure, almost a flute.' },
};

export type PocketDrum = 'kick' | 'snare' | 'hat' | 'ohat' | 'clap' | 'tom' | 'cowbell' | 'zap';
export const POCKET_DRUMS: PocketDrum[] = ['kick', 'snare', 'hat', 'ohat', 'clap', 'tom', 'cowbell', 'zap'];
export const POCKET_DRUM_LABELS: Record<PocketDrum, string> = {
  kick: 'Kick',
  snare: 'Snare',
  hat: 'Hi-hat',
  ohat: 'Open hat',
  clap: 'Clap',
  tom: 'Tom',
  cowbell: 'Cowbell',
  zap: 'Zap',
};
export const POCKET_DRUM_HINTS: Record<PocketDrum, string> = {
  kick: 'The thump. Start here: beats 1 and 3.',
  snare: 'The crack on beats 2 and 4.',
  hat: 'Ticks that keep time. Try every 8th note.',
  ohat: 'A longer "tsss". A closed hat cuts it off.',
  clap: 'Stack it on the snare, or use it instead.',
  tom: 'A pitched drum for fills.',
  cowbell: 'More cowbell. Sparingly.',
  zap: 'A laser blip for punctuation.',
};

export type PVel = 0 | 1 | 2 | 3;
export const PVEL_GAIN = [0, 0.4, 0.75, 1];

export interface StylusNote {
  step: number;
  len: number;
  /** MIDI note as played (the track's octave shift is added at playback). */
  midi: number;
}

export interface StylusTrack {
  name: string;
  sound: StylusSound;
  octave: -1 | 0 | 1;
  vibrato: boolean;
  notes: StylusNote[];
  vol: number;
  mute: boolean;
  solo: boolean;
}

export interface PocketFx {
  echo: number; // tempo-synced delay
  space: number; // reverb
  crunch: number; // bit crush + drive
  warmth: number; // master tape warmth
}

export interface PocketSong {
  v: 1;
  name: string;
  bpm: number;
  swing: number; // 50 = straight
  bars: 1 | 2 | 4;
  key: number; // 0 = C
  scale: ScaleId;
  beat: Record<PocketDrum, PVel[]>;
  /** Per-sound mutes, for dropping parts in and out live. */
  drumMute: Partial<Record<PocketDrum, boolean>>;
  beatVol: number;
  beatMute: boolean;
  beatSolo: boolean;
  tracks: StylusTrack[];
  fx: PocketFx;
}

export const TRACK_COUNT = 3;
export const TRACK_COLORS = ['#ec7a5f', '#4fd1c5', '#b893ff'];

export function emptyBeat(): Record<PocketDrum, PVel[]> {
  return Object.fromEntries(POCKET_DRUMS.map((d) => [d, new Array(MAX_STEPS).fill(0)])) as Record<PocketDrum, PVel[]>;
}

export function defaultTracks(): StylusTrack[] {
  return [
    { name: 'Bass', sound: 'mellow', octave: -1, vibrato: false, notes: [], vol: 0.85, mute: false, solo: false },
    { name: 'Riff', sound: 'square', octave: 0, vibrato: false, notes: [], vol: 0.75, mute: false, solo: false },
    { name: 'Lead', sound: 'vintage', octave: 1, vibrato: true, notes: [], vol: 0.7, mute: false, solo: false },
  ];
}

export function blankPocket(): PocketSong {
  return {
    v: 1,
    name: 'Pocket jam',
    bpm: 112,
    swing: 50,
    bars: 2,
    key: 9, // A
    scale: 'minorPent',
    beat: emptyBeat(),
    drumMute: {},
    beatVol: 0.85,
    beatMute: false,
    beatSolo: false,
    tracks: defaultTracks(),
    fx: { echo: 0.2, space: 0.2, crunch: 0.1, warmth: 0.3 },
  };
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);

/** Repair anything loaded from storage, a file or a link. */
export function normalizePocket(raw: unknown): PocketSong {
  const b = blankPocket();
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<PocketSong>;
  const lane = (a: unknown): PVel[] => {
    const out = new Array(MAX_STEPS).fill(0) as PVel[];
    if (Array.isArray(a)) a.slice(0, MAX_STEPS).forEach((v, i) => (out[i] = clamp(Math.round(num(v, 0)), 0, 3) as PVel));
    return out;
  };
  const beat = emptyBeat();
  for (const d of POCKET_DRUMS) beat[d] = lane((r.beat as Record<string, unknown> | undefined)?.[d]);
  const tracks = defaultTracks().map((dt, i) => {
    const t = (Array.isArray(r.tracks) ? r.tracks[i] : undefined) as Partial<StylusTrack> | undefined;
    if (!t) return dt;
    const notes = Array.isArray(t.notes)
      ? t.notes
          .map((n) => ({
            step: clamp(Math.round(num(n?.step, 0)), 0, MAX_STEPS - 1),
            len: clamp(Math.round(num(n?.len, 1)), 1, MAX_STEPS),
            midi: clamp(Math.round(num(n?.midi, 52)), KEY_LOW, KEY_LOW + KEY_COUNT - 1),
          }))
          .sort((a, c) => a.step - c.step)
      : [];
    return {
      name: typeof t.name === 'string' ? t.name.slice(0, 24) : dt.name,
      sound: t.sound && t.sound in STYLUS_SOUNDS ? t.sound : dt.sound,
      octave: ([-1, 0, 1] as const).includes(t.octave as -1) ? (t.octave as -1 | 0 | 1) : dt.octave,
      vibrato: typeof t.vibrato === 'boolean' ? t.vibrato : dt.vibrato,
      notes: monophonic(notes),
      vol: clamp(num(t.vol, dt.vol), 0, 1),
      mute: !!t.mute,
      solo: !!t.solo,
    };
  });
  const fx = (r.fx ?? {}) as Partial<PocketFx>;
  return {
    v: 1,
    name: typeof r.name === 'string' ? r.name.slice(0, 60) : b.name,
    bpm: clamp(Math.round(num(r.bpm, b.bpm)), 60, 180),
    swing: clamp(num(r.swing, b.swing), 50, 70),
    bars: ([1, 2, 4] as const).includes(r.bars as 1) ? (r.bars as 1 | 2 | 4) : b.bars,
    key: clamp(Math.round(num(r.key, b.key)), 0, 11),
    scale: r.scale && r.scale in SCALES ? r.scale : b.scale,
    beat,
    drumMute: Object.fromEntries(
      POCKET_DRUMS.filter((d) => (r.drumMute as Record<string, unknown> | undefined)?.[d] === true).map((d) => [d, true]),
    ),
    beatVol: clamp(num(r.beatVol, b.beatVol), 0, 1),
    beatMute: !!r.beatMute,
    beatSolo: !!r.beatSolo,
    tracks,
    fx: {
      echo: clamp(num(fx.echo, b.fx.echo), 0, 1),
      space: clamp(num(fx.space, b.fx.space), 0, 1),
      crunch: clamp(num(fx.crunch, b.fx.crunch), 0, 1),
      warmth: clamp(num(fx.warmth, b.fx.warmth), 0, 1),
    },
  };
}

/** Keep a layer playable by one stylus: later notes cut earlier ones short. */
export function monophonic(notes: StylusNote[]): StylusNote[] {
  const sorted = notes.slice().sort((a, b) => a.step - b.step);
  const out: StylusNote[] = [];
  for (const n of sorted) {
    const prev = out[out.length - 1];
    if (prev && prev.step === n.step) out.pop();
    else if (prev && prev.step + prev.len > n.step) prev.len = n.step - prev.step;
    out.push({ ...n });
  }
  return out;
}

/** Write a note into a layer, replacing whatever it overlaps (overdub). */
export function writeNote(notes: StylusNote[], n: StylusNote, loopSteps: number): StylusNote[] {
  const len = Math.max(1, Math.min(n.len, loopSteps - n.step));
  const end = n.step + len;
  const kept = notes.filter((m) => m.step >= end || m.step + m.len <= n.step || m.step < n.step);
  // A note that started earlier and runs into the new one gets cut short.
  const trimmed = kept.map((m) => (m.step < n.step && m.step + m.len > n.step ? { ...m, len: n.step - m.step } : m));
  return monophonic([...trimmed, { step: n.step, len, midi: n.midi }]);
}

export function stepsOf(song: PocketSong): number {
  return song.bars * STEPS_PER_BAR;
}

/** Is any layer soloed? Then only soloed layers play. */
export function audibleTrack(song: PocketSong, i: number): boolean {
  const anySolo = song.beatSolo || song.tracks.some((t) => t.solo);
  const t = song.tracks[i];
  if (t.mute) return false;
  return !anySolo || t.solo;
}
export function audibleBeat(song: PocketSong): boolean {
  const anySolo = song.beatSolo || song.tracks.some((t) => t.solo);
  if (song.beatMute) return false;
  return !anySolo || song.beatSolo;
}

/** Pattern shorthand for presets: x normal, X accent, o soft, anything else rest. */
export function pp(str: string): PVel[] {
  const s = str.replace(/\s+/g, '');
  const out = new Array(MAX_STEPS).fill(0) as PVel[];
  for (let i = 0; i < MAX_STEPS; i++) {
    const c = s[i % s.length];
    out[i] = c === 'X' ? 3 : c === 'x' ? 2 : c === 'o' ? 1 : 0;
  }
  return out;
}
