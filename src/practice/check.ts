// Drill checking: compare the learner's song to a target, part by part, and
// say what's off without giving the answer away. Hints get more specific each
// time they're asked for; the last resort fills a part in.

import {
  BASS_LABELS,
  DRUM_IDS,
  DRUM_LABELS,
  type DrumId,
  type Fx,
  STEPS_PER_BAR,
  type Song,
  type TrackId,
  TRACK_IDS,

  bassMidi,
  melodyMidi,
  resolvedDegrees,
} from '../music/song';
import { MODES, noteName, prefersFlats } from '../music/theory';

export type Part =
  | { kind: 'drum'; id: DrumId; /** Ghost/normal/accent must match too. */ vel?: boolean }
  | { kind: 'swing'; tol: number }
  | { kind: 'bpm'; tol: number }
  | { kind: 'chords' }
  | { kind: 'color' }
  | { kind: 'mode' }
  | { kind: 'comp' }
  | { kind: 'bass' }
  | { kind: 'melody' }
  | { kind: 'fx'; id: keyof Fx; tol: number }
  | { kind: 'layers' };

export interface PartResult {
  key: string;
  label: string;
  ok: boolean;
  /** What's off, without saying where. */
  detail: string;
}

const FX_LABELS: Record<keyof Fx, string> = { dust: 'Dust', warmth: 'Warmth', wobble: 'Wobble', space: 'Space', punch: 'Punch' };
const COLOR_LABELS = { triad: 'Triads (3 notes)', seventh: '7ths (4 notes)', ninth: '9ths (5 notes)' } as const;
const LAYERS: { id: string; name: string; tracks: TrackId[] }[] = [
  { id: 'drums', name: 'Drums', tracks: [...DRUM_IDS] },
  { id: 'bass', name: 'Bass', tracks: ['bass'] },
  { id: 'keys', name: 'Chords', tracks: ['keys'] },
  { id: 'lead', name: 'Melody', tracks: ['lead'] },
];

export function partKey(p: Part): string {
  return p.kind === 'drum' || p.kind === 'fx' ? `${p.kind}:${p.id}` : p.kind;
}

export function partLabel(p: Part): string {
  switch (p.kind) {
    case 'drum':
      return DRUM_LABELS[p.id];
    case 'swing':
      return 'Swing';
    case 'bpm':
      return 'Tempo';
    case 'chords':
      return 'Chords';
    case 'color':
      return 'Chord color';
    case 'mode':
      return 'Mood';
    case 'comp':
      return 'Chord rhythm';
    case 'bass':
      return 'Bass';
    case 'melody':
      return 'Melody';
    case 'fx':
      return FX_LABELS[p.id];
    case 'layers':
      return 'Layers';
  }
}

// ---------------------------------------------------------------------------
// Counting language: steps 1-16, beats "1 e & a".

/** "step 11 (the “and” of beat 3)" for a step index within a bar (0-15). */
export function stepName(i: number): string {
  const s = i % STEPS_PER_BAR;
  const beat = Math.floor(s / 4) + 1;
  const where = ['beat ' + beat, `the “e” of ${beat}`, `the “and” of ${beat}`, `the “a” of ${beat}`][s % 4];
  return `step ${s + 1} (${where})`;
}

function barOf(i: number) {
  return Math.floor(i / STEPS_PER_BAR) + 1;
}

/** Is a 64-step lane the same 16 steps in every bar? */
function repeatsEveryBar<T>(lane: T[]): boolean {
  for (let i = STEPS_PER_BAR; i < lane.length; i++) if (lane[i] !== lane[i % STEPS_PER_BAR]) return false;
  return true;
}

function where(i: number, perBar: boolean): string {
  return perBar ? stepName(i) : `bar ${barOf(i)}, ${stepName(i)}`;
}

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// ---------------------------------------------------------------------------
// Audibility (mute/solo) for layer drills.

function audible(s: Song, t: TrackId): boolean {
  const anySolo = TRACK_IDS.some((x) => s.mix[x].solo);
  return !s.mix[t].mute && (!anySolo || s.mix[t].solo);
}

function layerOn(s: Song, layer: (typeof LAYERS)[number]): boolean {
  return layer.tracks.some((t) => audible(s, t));
}

// ---------------------------------------------------------------------------
// Comparison

function laneDiff(mine: number[], target: number[], vel: boolean) {
  let right = 0;
  let wrongVel = 0;
  const missing: number[] = [];
  const extra: number[] = [];
  for (let i = 0; i < target.length; i++) {
    const a = mine[i] ?? 0;
    const b = target[i] ?? 0;
    if (b && a) {
      if (vel && a !== b) wrongVel++;
      else right++;
    } else if (b) missing.push(i);
    else if (a) extra.push(i);
  }
  return { right, wrongVel, missing, extra, total: target.filter(Boolean).length };
}

function bassNotes(s: Song): (number | null)[] {
  return s.bass.map((d, i) => (d ? bassMidi(s, i, d) : null));
}

function melodyKeyed(s: Song): Map<number, number> {
  const m = new Map<number, number>();
  for (const n of s.melody) m.set(n.step, melodyMidi(s, n.semi));
  return m;
}

export function comparePart(mine: Song, target: Song, p: Part): PartResult {
  const base = { key: partKey(p), label: partLabel(p) };
  switch (p.kind) {
    case 'drum':
    case 'comp': {
      const a = p.kind === 'drum' ? mine.drums[p.id] : mine.comp;
      const b = p.kind === 'drum' ? target.drums[p.id] : target.comp;
      const vel = p.kind === 'drum' && !!p.vel;
      const d = laneDiff(a, b, vel);
      const ok = d.missing.length === 0 && d.extra.length === 0 && d.wrongVel === 0;
      if (ok) {
        const per = repeatsEveryBar(b) ? b.slice(0, 16).filter(Boolean).length : 0;
        const detail = !d.total ? 'Empty, like the target.' : per ? `All right: ${plural(per, 'hit')} in each bar.` : `All ${plural(d.total, 'hit')} right.`;
        return { ...base, ok, detail };
      }
      // Edited only one bar of a pattern that repeats?
      if (repeatsEveryBar(b) && !repeatsEveryBar(a)) {
        const bar1 = laneDiff(a.slice(0, 16), b.slice(0, 16), vel);
        if (!bar1.missing.length && !bar1.extra.length && !bar1.wrongVel)
          return { ...base, ok, detail: 'Bar 1 is right, but the other bars differ. Edit with "All bars" selected.' };
      }
      // Both repeat every bar: count one bar, it reads better.
      const each = repeatsEveryBar(a) && repeatsEveryBar(b);
      const c = each ? laneDiff(a.slice(0, 16), b.slice(0, 16), vel) : d;
      const bits = [`${c.right} of ${c.total} right${each ? ' in each bar' : ''}`];
      if (c.missing.length) bits.push(`${c.missing.length} missing`);
      if (c.extra.length) bits.push(`${c.extra.length} extra`);
      if (c.wrongVel) bits.push(`${plural(c.wrongVel, 'hit')} at the wrong strength`);
      return { ...base, ok, detail: bits.join(' · ') + '.' };
    }
    case 'swing':
    case 'bpm': {
      const a = p.kind === 'swing' ? mine.swing : mine.bpm;
      const b = p.kind === 'swing' ? target.swing : target.bpm;
      const ok = Math.abs(a - b) <= p.tol;
      return { ...base, ok, detail: ok ? 'Close enough to sound the same.' : 'Not quite. Compare the two again.' };
    }
    case 'chords': {
      const a = resolvedDegrees(mine);
      const b = resolvedDegrees(target);
      const wrong = b.filter((x, h) => a[h] !== x).length;
      const ok = wrong === 0;
      return { ...base, ok, detail: ok ? 'Every chord right.' : `${plural(wrong, 'half bar')} of 8 ${wrong === 1 ? 'has' : 'have'} the wrong chord.` };
    }
    case 'color': {
      const ok = mine.chordColor === target.chordColor;
      return { ...base, ok, detail: ok ? 'Right color.' : 'Not that one.' };
    }
    case 'mode': {
      const ok = mine.mode === target.mode;
      return { ...base, ok, detail: ok ? 'Right mood.' : 'Not that one.' };
    }
    case 'bass': {
      const a = bassNotes(mine);
      const b = bassNotes(target);
      let right = 0;
      let wrongPitch = 0;
      let missing = 0;
      let extra = 0;
      b.forEach((n, i) => {
        if (n !== null && a[i] !== null) {
          if (a[i] === n) right++;
          else wrongPitch++;
        } else if (n !== null) missing++;
        else if (a[i] !== null) extra++;
      });
      const total = b.filter((n) => n !== null).length;
      const ok = !wrongPitch && !missing && !extra;
      if (ok) return { ...base, ok, detail: `All ${plural(total, 'note')} right.` };
      const bits = [`${right} of ${total} right`];
      if (wrongPitch) bits.push(`${wrongPitch} in the right place but the wrong note`);
      if (missing) bits.push(`${missing} missing`);
      if (extra) bits.push(`${extra} extra`);
      return { ...base, ok, detail: bits.join(' · ') + '.' };
    }
    case 'melody': {
      const a = melodyKeyed(mine);
      const b = melodyKeyed(target);
      let right = 0;
      let wrongPitch = 0;
      let missing = 0;
      for (const [step, m] of b) {
        if (!a.has(step)) missing++;
        else if (a.get(step) === m) right++;
        else wrongPitch++;
      }
      const extra = [...a.keys()].filter((s) => !b.has(s)).length;
      const ok = !wrongPitch && !missing && !extra;
      if (ok) return { ...base, ok, detail: `All ${plural(b.size, 'note')} right.` };
      const bits = [`${right} of ${b.size} right`];
      if (wrongPitch) bits.push(`${wrongPitch} start${wrongPitch === 1 ? 's' : ''} at the right time on the wrong note`);
      if (missing) bits.push(`${missing} missing`);
      if (extra) bits.push(`${extra} extra`);
      return { ...base, ok, detail: bits.join(' · ') + '.' };
    }
    case 'fx': {
      const ok = Math.abs(mine.fx[p.id] - target.fx[p.id]) <= p.tol;
      return { ...base, ok, detail: ok ? 'Close enough to sound the same.' : 'Not quite. Compare the two again.' };
    }
    case 'layers': {
      const wrong = LAYERS.filter((l) => layerOn(mine, l) !== layerOn(target, l));
      const ok = wrong.length === 0;
      return { ...base, ok, detail: ok ? 'Same layers playing.' : `${plural(wrong.length, 'layer')} still different.` };
    }
  }
}

export function compare(mine: Song, target: Song, parts: Part[]): PartResult[] {
  return parts.map((p) => comparePart(mine, target, p));
}

export function solved(mine: Song, target: Song, parts: Part[]): boolean {
  return parts.every((p) => comparePart(mine, target, p).ok);
}

// ---------------------------------------------------------------------------
// Hints, from vague (level 0) to specific (level 1). Level 2+ means "fill it in".

export const HINT_LEVELS = 2;

export function partHint(mine: Song, target: Song, p: Part, level: number): string {
  const flats = prefersFlats(target.key, target.mode);
  switch (p.kind) {
    case 'drum':
    case 'comp': {
      const name = p.kind === 'drum' ? DRUM_LABELS[p.id].toLowerCase() : 'chord';
      const a = p.kind === 'drum' ? mine.drums[p.id] : mine.comp;
      const b = p.kind === 'drum' ? target.drums[p.id] : target.comp;
      const perBar = repeatsEveryBar(b);
      const d = laneDiff(a, b, p.kind === 'drum' && !!p.vel);
      if (level === 0) {
        const n = perBar ? b.slice(0, 16).filter(Boolean).length : d.total;
        const ghosts = (perBar ? b.slice(0, 16) : b).filter((v) => v === 1).length;
        const span = perBar ? 'in each bar' : 'across the 4 bars';
        return `The ${name} plays ${plural(n, 'time')} ${span}${p.kind === 'drum' && p.vel && ghosts ? `, ${ghosts} of them soft (ghost notes)` : ''}. Click **Just the ${name}** under Listen to hear it alone.`;
      }
      if (d.missing.length) return `There's a ${name} on ${where(d.missing[0], perBar)}.`;
      if (d.extra.length) return `There's no ${name} on ${where(d.extra[0], perBar)}.`;
      const i = b.findIndex((v, k) => v && a[k] && v !== a[k]);
      return `The ${name} on ${where(i, perBar)} should be ${['', 'a soft ghost note', 'a normal hit', 'an accent'][b[i]]}.`;
    }
    case 'swing': {
      const more = target.swing > mine.swing;
      if (level === 0)
        return target.swing <= 51
          ? 'The target is dead straight: every 16th note evenly spaced.'
          : `The target swings ${more ? 'more' : 'less'} than yours. Listen to the hi-hats: swung hats lope, straight hats tick.`;
      const lo = Math.max(50, Math.floor((target.swing - 2) / 2) * 2);
      return `The target's swing is between ${lo}% and ${lo + 4}%.`;
    }
    case 'bpm': {
      if (level === 0) return `The target is ${target.bpm > mine.bpm ? 'faster' : 'slower'} than yours. Nod along to both.`;
      const lo = Math.floor(target.bpm / 5) * 5;
      return `The target is between ${lo} and ${lo + 5} BPM.`;
    }
    case 'chords': {
      const a = resolvedDegrees(mine);
      const b = resolvedDegrees(target);
      if (level === 0) {
        const changes = b.filter((x, h) => h === 0 || x !== b[h - 1]).length;
        return `The target starts on chord ${b[0] + 1} and uses ${plural(new Set(b).size, 'different chord')} (${plural(changes, 'chord change')} in 4 bars). Listen for where the bass moves.`;
      }
      const h = b.findIndex((x, k) => a[k] !== x);
      const at = h % 2 === 0 ? `bar ${h / 2 + 1}` : `the second half of bar ${(h - 1) / 2 + 1}`;
      return `In ${at} the chord is **${b[h] + 1}**.`;
    }
    case 'color':
      return level === 0
        ? 'Listen to how rich each chord is. Plain and open is a triad; smoother is a 7th; lush and blurry is a 9th.'
        : `The target uses **${COLOR_LABELS[target.chordColor]}**.`;
    case 'mode':
      return level === 0
        ? `Is it ${MODES[target.mode].minor ? 'minor (moody)' : 'major (bright)'}? That narrows it to two.`
        : `The target's mood is **${MODES[target.mode].name}**: ${MODES[target.mode].blurb}`;
    case 'bass': {
      const a = bassNotes(mine);
      const b = bassNotes(target);
      const perBar = repeatsEveryBar(target.bass);
      if (level === 0) {
        const n = perBar ? b.slice(0, 16).filter((x) => x !== null).length : b.filter((x) => x !== null).length;
        const kicks = target.bass.every((d, i) => !d || target.drums.kick[i]);
        return `The bass plays ${plural(n, 'note')} ${perBar ? 'in each bar' : 'across the 4 bars'}${kicks ? ', every one of them together with a kick' : ''}. Click **Just the bass** to hear it alone.`;
      }
      const i = b.findIndex((n, k) => n !== a[k]);
      if (b[i] === null) return `There's no bass note on ${where(i, perBar)}.`;
      return `On ${where(i, perBar)} the bass plays the **${BASS_LABELS[target.bass[i]!]}** (${noteName(b[i]!, flats, true)}).`;
    }
    case 'melody': {
      const a = melodyKeyed(mine);
      const notes = [...target.melody].sort((x, y) => x.step - y.step);
      if (level === 0) {
        const first = notes[0];
        return `The melody has ${plural(notes.length, 'note')}. The first starts on bar ${barOf(first.step)}, ${stepName(first.step)}. Click **Just the melody** to hear it alone.`;
      }
      const wrong = notes.find((n) => a.get(n.step) !== melodyMidi(target, n.semi));
      if (wrong)
        return `On bar ${barOf(wrong.step)}, ${stepName(wrong.step)} the melody plays **${noteName(melodyMidi(target, wrong.semi), flats, true)}**${wrong.semi === 0 || wrong.semi === 12 ? ' (the home note)' : ''}.`;
      const extra = [...a.keys()].find((s) => !target.melody.some((n) => n.step === s))!;
      return `There's no melody note on bar ${barOf(extra)}, ${stepName(extra)}.`;
    }
    case 'fx': {
      const more = target.fx[p.id] > mine.fx[p.id];
      if (level === 0) return `The target has ${more ? 'more' : 'less'} ${FX_LABELS[p.id]} than yours.`;
      return `${FX_LABELS[p.id]} is at about **${Math.round(target.fx[p.id] * 10) * 10}**.`;
    }
    case 'layers': {
      const wrong = LAYERS.filter((l) => layerOn(mine, l) !== layerOn(target, l));
      const onT = LAYERS.filter((l) => layerOn(target, l));
      if (level === 0) return `The target has ${plural(onT.length, 'layer')} playing; yours has ${LAYERS.filter((l) => layerOn(mine, l)).length}. Listen for what's missing.`;
      const l = wrong[0];
      return layerOn(target, l) ? `The target has the **${l.name}** playing.` : `The target has no **${l.name}**.`;
    }
  }
}

// ---------------------------------------------------------------------------
// Fill a part in (reveal), and which tracks a part is heard on.

export function applyPart(mine: Song, target: Song, p: Part): Song {
  switch (p.kind) {
    case 'drum':
      return { ...mine, drums: { ...mine.drums, [p.id]: target.drums[p.id].slice() } };
    case 'swing':
      return { ...mine, swing: target.swing };
    case 'bpm':
      return { ...mine, bpm: target.bpm };
    case 'chords':
      return { ...mine, chords: target.chords.slice() };
    case 'color':
      return { ...mine, chordColor: target.chordColor };
    case 'mode':
      return { ...mine, mode: target.mode };
    case 'comp':
      return { ...mine, comp: target.comp.slice() };
    case 'bass':
      return { ...mine, bass: target.bass.slice() };
    case 'melody':
      return { ...mine, melody: target.melody.map((n) => ({ ...n })), melodyScale: target.melodyScale };
    case 'fx':
      return { ...mine, fx: { ...mine.fx, [p.id]: target.fx[p.id] } };
    case 'layers':
      return { ...mine, mix: Object.fromEntries(TRACK_IDS.map((t) => [t, { ...mine.mix[t], mute: target.mix[t].mute, solo: target.mix[t].solo }])) as Song['mix'] };
  }
}

/** Tracks to hear for a part, or null when the part only makes sense in the full mix. */
export function partTracks(p: Part): TrackId[] | null {
  switch (p.kind) {
    case 'drum':
      return [p.id];
    case 'swing':
      return [...DRUM_IDS];
    case 'chords':
    case 'color':
    case 'mode':
    case 'comp':
      return ['keys'];
    case 'bass':
      return ['bass'];
    case 'melody':
      return ['lead'];
    default:
      return null;
  }
}

