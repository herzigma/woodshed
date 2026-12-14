// Music theory helpers: keys, modes, diatonic jazz chords, voice leading.
// Everything is expressed in semitones so the rest of the app never has to
// think about note names.

export type ModeId = 'dorian' | 'aeolian' | 'ionian' | 'mixolydian';
export type ChordColor = 'triad' | 'seventh' | 'ninth';
export type MelodyScaleId = 'pentatonic' | 'blues' | 'mode' | 'chromatic';

export interface ModeInfo {
  name: string;
  short: string;
  intervals: number[];
  minor: boolean;
  blurb: string;
}

export const MODES: Record<ModeId, ModeInfo> = {
  dorian: {
    name: 'Dorian',
    short: 'dor',
    intervals: [0, 2, 3, 5, 7, 9, 10],
    minor: true,
    blurb: 'Minor with a bright 6th: moody but never gloomy. The classic jazz-rap color.',
  },
  aeolian: {
    name: 'Natural minor',
    short: 'min',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    minor: true,
    blurb: 'Darker and more melancholy than Dorian.',
  },
  ionian: {
    name: 'Major',
    short: 'maj',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    minor: false,
    blurb: 'Bright, settled, sunny.',
  },
  mixolydian: {
    name: 'Mixolydian',
    short: 'mix',
    intervals: [0, 2, 4, 5, 7, 9, 10],
    minor: false,
    blurb: 'Major with a flat 7th: soulful, a little bluesy.',
  },
};

const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
export const KEY_LABELS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

export const mod12 = (n: number) => ((n % 12) + 12) % 12;
export const mtof = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Pick sharps or flats the way a musician would for this key. */
export function prefersFlats(key: number, mode: ModeId): boolean {
  const relMajor = mod12(key - { dorian: 2, aeolian: 9, ionian: 0, mixolydian: 7 }[mode]);
  return [5, 10, 3, 8, 1, 6].includes(relMajor);
}

export function noteName(midiOrPc: number, flats = false, withOctave = false): string {
  const pc = mod12(midiOrPc);
  const name = (flats ? FLAT_NAMES : SHARP_NAMES)[pc];
  if (!withOctave) return name;
  return name + (Math.floor(midiOrPc / 12) - 1);
}

export type ChordQuality = 'maj' | 'min' | 'dim' | 'aug' | 'maj7' | 'm7' | '7' | 'm7b5' | 'dim7' | 'mMaj7';

export interface ChordInfo {
  degree: number; // 0..6 scale degree
  rootSemi: number; // semitones above the key tonic (0..11)
  rootPc: number; // absolute pitch class
  /** Chord tones in semitones above the chord root, low to high (root first). */
  tones: number[];
  /** Named chord tones (same order as tones) so the bass can ask for "the 5th". */
  third: number;
  fifth: number;
  seventh: number;
  quality: ChordQuality;
  symbol: string; // e.g. "Dm9"
  roman: string; // e.g. "i7"
  mood: string; // plain-English flavor
}

function qualityOf(third: number, fifth: number, seventh: number): { triad: ChordQuality; sev: ChordQuality } {
  if (third === 4 && fifth === 7) return { triad: 'maj', sev: seventh === 11 ? 'maj7' : '7' };
  if (third === 3 && fifth === 7) return { triad: 'min', sev: seventh === 10 ? 'm7' : 'mMaj7' };
  if (third === 3 && fifth === 6) return { triad: 'dim', sev: seventh === 10 ? 'm7b5' : 'dim7' };
  return { triad: 'aug', sev: 'maj7' };
}

const MOODS: Record<ChordQuality, string> = {
  maj: 'bright, stable',
  min: 'mellow, a little sad',
  dim: 'tense, unstable',
  aug: 'dreamy, unresolved',
  maj7: 'dreamy, wistful',
  m7: 'mellow, smoky',
  '7': 'bluesy, wants to move',
  m7b5: 'tense, searching',
  dim7: 'very tense',
  mMaj7: 'mysterious',
};

/** Build the diatonic chord on a scale degree, jazz-style. */
export function buildChord(key: number, mode: ModeId, degree: number, color: ChordColor): ChordInfo {
  const sc = MODES[mode].intervals;
  const tone = (i: number) => sc[(degree + i) % 7] + 12 * Math.floor((degree + i) / 7) - sc[degree];
  const third = tone(2);
  const fifth = tone(4);
  const seventh = tone(6);
  let ninth = tone(8);
  const { triad, sev } = qualityOf(third, fifth, seventh);
  const rootSemi = sc[degree];
  const rootPc = mod12(key + rootSemi);
  const flats = prefersFlats(key, mode);
  const rootName = noteName(rootPc, flats);

  let tones: number[];
  let suffix: string;
  let quality: ChordQuality;
  if (color === 'triad') {
    tones = [0, third, fifth];
    quality = triad;
    suffix = { maj: '', min: 'm', dim: '°', aug: '+' }[triad as 'maj'] ?? '';
  } else {
    quality = sev;
    const base7 = { maj7: 'maj7', m7: 'm7', '7': '7', m7b5: 'm7♭5', dim7: '°7', mMaj7: 'm(maj7)' }[sev as 'm7'] ?? '7';
    if (color === 'seventh') {
      tones = [0, third, fifth, seventh];
      suffix = base7;
    } else {
      // A flat-9 sounds harsh in this style. Swap it for an 11th on minor
      // chords (m11 is a jazz-rap staple) and drop it everywhere else.
      if (ninth - 12 === 1) {
        if (sev === 'm7') {
          const eleventh = tone(10);
          tones = [0, third, fifth, seventh, eleventh];
          suffix = 'm11';
        } else {
          tones = [0, third, fifth, seventh];
          suffix = base7;
        }
      } else {
        if (ninth - 12 === 3) ninth = 14; // never a #9 here
        tones = [0, third, fifth, seventh, ninth];
        suffix = { maj7: 'maj9', m7: 'm9', '7': '9', m7b5: 'm9♭5', dim7: '°9', mMaj7: 'm(maj9)' }[sev as 'm7'] ?? '9';
      }
    }
  }

  // Roman numeral relative to the major scale (so Dorian's 3rd chord reads ♭III).
  const acc = rootSemi - MAJOR[degree];
  const accStr = acc < 0 ? '♭' : acc > 0 ? '♯' : '';
  const isMinor = third === 3;
  let numeral = ROMAN[degree];
  if (isMinor) numeral = numeral.toLowerCase();
  let rSuffix = '';
  if (color === 'triad') rSuffix = triad === 'dim' ? '°' : '';
  else rSuffix = { maj7: 'maj7', m7: '7', '7': '7', m7b5: 'ø7', dim7: '°7', mMaj7: '(maj7)' }[sev as 'm7'] ?? '7';

  return {
    degree,
    rootSemi,
    rootPc,
    tones,
    third,
    fifth,
    seventh,
    quality,
    symbol: rootName + suffix,
    roman: accStr + numeral + rSuffix,
    mood: MOODS[quality],
  };
}

/** Pitch classes (relative to the tonic) available to the melody lane. */
export function melodyScale(mode: ModeId, kind: MelodyScaleId): number[] {
  const minor = MODES[mode].minor;
  switch (kind) {
    case 'pentatonic':
      return minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
    case 'blues':
      return minor ? [0, 3, 5, 6, 7, 10] : [0, 2, 3, 4, 7, 9];
    case 'mode':
      return MODES[mode].intervals;
    case 'chromatic':
      return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  }
}

export const MELODY_LOW = -5;
export const MELODY_HIGH = 19;

/** Semitone offsets (from tonic) shown as rows in the melody grid, high to low. */
export function melodyRows(mode: ModeId, kind: MelodyScaleId): number[] {
  const pcs = melodyScale(mode, kind);
  const rows: number[] = [];
  for (let s = MELODY_HIGH; s >= MELODY_LOW; s--) if (pcs.includes(mod12(s))) rows.push(s);
  return rows;
}

/** MIDI note of the tonic used as the melody's home row. */
export function melodyTonicMidi(key: number): number {
  return 60 + key - (key > 6 ? 12 : 0); // C4..F#4, then G3..B3
}

/** Lowest comfortable upright-bass root for a pitch class (A1..G#2). */
export function bassRootMidi(pc: number): number {
  return 33 + mod12(pc - 9);
}

// ---------------------------------------------------------------------------
// Voice leading. Given the upper chord tones, find the voicing that moves the
// least from the previous chord. This one trick is most of the difference
// between "beginner chords" and "sounds like a record".

const UPPER_LO = 53; // F3
const UPPER_HI = 79; // G5

function closedVoicings(pcs: number[]): number[][] {
  const out: number[][] = [];
  const sorted = [...pcs].sort((a, b) => a - b);
  for (let r = 0; r < sorted.length; r++) {
    const rot = [...sorted.slice(r), ...sorted.slice(0, r)];
    for (let base = UPPER_LO; base < UPPER_LO + 24; base++) {
      if (mod12(base) !== rot[0]) continue;
      const v = [base];
      for (let i = 1; i < rot.length; i++) {
        let n = v[i - 1] + 1;
        while (mod12(n) !== rot[i]) n++;
        v.push(n);
      }
      if (v[v.length - 1] <= UPPER_HI) out.push(v);
    }
  }
  return out;
}

function drop2(v: number[]): number[] | null {
  if (v.length < 4) return null;
  const d = [...v];
  d[d.length - 2] -= 12;
  d.sort((a, b) => a - b);
  return d[0] >= UPPER_LO - 3 ? d : null;
}

function voicingCost(v: number[], prev: number[] | null): number {
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  let cost = 0;
  if (prev && prev.length) {
    if (prev.length === v.length) {
      for (let i = 0; i < v.length; i++) cost += Math.abs(v[i] - prev[i]);
    } else {
      const pm = prev.reduce((a, b) => a + b, 0) / prev.length;
      cost += Math.abs(mean - pm) * v.length;
      cost += 2;
    }
    cost += Math.abs(mean - 65) * 0.35; // gentle pull back to the middle
  } else {
    cost += Math.abs(mean - 64) * 2;
  }
  const top = v[v.length - 1];
  if (top > 76) cost += (top - 76) * 2;
  // Avoid muddy seconds in the low register.
  if (v.length > 1 && v[0] < 58 && v[1] - v[0] < 3) cost += 5;
  return cost;
}

export interface Voicing {
  bass: number; // left-hand root
  upper: number[];
}

/** Pick voicings for a looped progression with smooth voice leading. */
export function voiceProgression(chords: ChordInfo[]): Voicing[] {
  if (!chords.length) return [];
  const uppers = chords.map((c) => {
    // Rootless-ish upper structure: drop the root (the left hand / bass has it)
    // and, on 5-note chords, the 5th.
    let t = c.tones.slice(1);
    if (c.tones.length >= 5) t = t.filter((x) => x !== c.fifth);
    if (c.tones.length === 3) t = c.tones; // triads keep the root up top
    return t.map((x) => mod12(c.rootPc + x));
  });
  let result: number[][] = [];
  // Two passes so the first chord also leads smoothly from the last (it's a loop).
  for (let pass = 0; pass < 2; pass++) {
    const next: number[][] = [];
    let prev: number[] | null = pass === 0 ? null : result[result.length - 1];
    for (let i = 0; i < uppers.length; i++) {
      const cands = closedVoicings(uppers[i]);
      const all = [...cands, ...(cands.map(drop2).filter(Boolean) as number[][])];
      let best = all[0];
      let bestCost = Infinity;
      for (const v of all) {
        const c = voicingCost(v, prev);
        if (c < bestCost) {
          bestCost = c;
          best = v;
        }
      }
      next.push(best);
      prev = best;
    }
    result = next;
  }
  return chords.map((c, i) => ({
    bass: 43 + mod12(c.rootPc - 7), // G2..F#3
    upper: result[i],
  }));
}
