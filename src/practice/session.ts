// A practice session: which drill is open, how it's going, and the learner's
// own beat, set aside while they drill and given back when they leave.

import { useSyncExternalStore } from 'react';
import { engine } from '../audio/engine';
import { type Area, LESSONS, revealedAreas, revealedDrums } from '../lessons/lessons';
import { DRUM_IDS, type DrumId, type Song, normalizeSong } from '../music/song';
import { Store, songStore, uiStore, useSong, useUi } from '../state/store';
import { HINT_LEVELS, type Part, type PartResult, applyPart, compare, partHint, partKey, partLabel, solved } from './check';
import { DRILLS, type Drill, drillById } from './drills';

const LS_STASH = 'woodshed.stash.v1';
const LS_PRACTICE = 'woodshed.practice.v1';

// ---------------------------------------------------------------------------
// Targets (pure, cached per drill)

const targets = new Map<string, { setup: Song; target: Song }>();

export function drillSongs(d: Drill): { setup: Song; target: Song } {
  let hit = targets.get(d.id);
  if (!hit) {
    const setup = normalizeSong(d.setup());
    hit = { setup, target: normalizeSong(d.target(setup)) };
    targets.set(d.id, hit);
  }
  return hit;
}

// ---------------------------------------------------------------------------
// State

export interface Attempt {
  /** Hint texts shown so far, newest last. */
  hints: string[];
  /** How specific the hints for each part have got. */
  levels: Record<string, number>;
  authored: number;
  reveals: number;
  answer: boolean;
  results: PartResult[] | null;
  /** Stars earned, once solved. */
  stars: number | null;
}

export interface PracticeState {
  drill: string | null;
  attempt: Attempt;
  /** Best stars per drill (0-3). A drill that's in here has been finished. */
  best: Record<string, number>;
  /** Where "back" goes: the lesson that sent you here, if any. */
  from: 'learn' | null;
}

const freshAttempt = (): Attempt => ({ hints: [], levels: {}, authored: 0, reveals: 0, answer: false, results: null, stars: null });

function load(): PracticeState {
  const base: PracticeState = { drill: null, attempt: freshAttempt(), best: {}, from: null };
  try {
    const raw = localStorage.getItem(LS_PRACTICE);
    if (raw) {
      const r = JSON.parse(raw) as Partial<PracticeState>;
      return { ...base, ...r, drill: drillById(r.drill) ? r.drill! : null, attempt: { ...freshAttempt(), ...(r.attempt ?? {}) } };
    }
  } catch {
    /* ignore */
  }
  return base;
}

class PracticeStore extends Store<PracticeState> {
  set = (patch: Partial<PracticeState>) => {
    this.state = { ...this.state, ...patch };
    this.emit();
    try {
      localStorage.setItem(LS_PRACTICE, JSON.stringify(this.state));
    } catch {
      /* ignore */
    }
  };
  attempt = (patch: Partial<Attempt>) => this.set({ attempt: { ...this.state.attempt, ...patch } });
}

export const practiceStore = new PracticeStore(load());

export function usePractice<T>(sel: (s: PracticeState) => T): T {
  return useSyncExternalStore(practiceStore.subscribe, () => sel(practiceStore.get()));
}

// ---------------------------------------------------------------------------
// Your own beat, set aside while drilling

function stash() {
  // Throws if storage is blocked: better to refuse to start a drill than to
  // overwrite a beat we couldn't set aside.
  if (!localStorage.getItem(LS_STASH)) localStorage.setItem(LS_STASH, JSON.stringify(songStore.get()));
}

function unstash() {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(LS_STASH);
  } catch {
    return;
  }
  if (!raw) return;
  songStore.replace(normalizeSong(JSON.parse(raw)));
  // Save your beat for real before dropping the set-aside copy, so a reload or
  // a closed tab in between can't lose it.
  try {
    songStore.saveNow();
    localStorage.removeItem(LS_STASH);
  } catch {
    /* storage blocked: keep the copy */
  }
}

// ---------------------------------------------------------------------------
// Actions

export function startDrill(id: string, from: 'learn' | null = practiceStore.get().from) {
  const d = drillById(id);
  if (!d) return;
  if (engine.overriding) engine.setOverride(null);
  stash();
  songStore.replace(drillSongs(d).setup);
  practiceStore.set({ drill: id, attempt: freshAttempt(), from });
  uiStore.set({ mode: 'practice', editBar: null });
}

/** Back to the list: your own beat comes back. */
export function closeDrill() {
  if (engine.overriding) engine.setOverride(null);
  unstash();
  practiceStore.set({ drill: null, attempt: freshAttempt() });
}

/** Leaving Practice mode altogether (called when the mode changes). */
export function leavePractice() {
  if (practiceStore.get().drill || localStorage.getItem(LS_STASH)) closeDrill();
  practiceStore.set({ from: null });
}

export function restartDrill() {
  const id = practiceStore.get().drill;
  if (id) startDrill(id);
}

function active(): { d: Drill; setup: Song; target: Song } | null {
  const d = drillById(practiceStore.get().drill);
  return d ? { d, ...drillSongs(d) } : null;
}

export function checkDrill() {
  const a = active();
  if (!a) return;
  practiceStore.attempt({ results: compare(songStore.get(), a.target, a.d.parts) });
}

function firstWrong(a: { d: Drill; target: Song }): Part | undefined {
  const song = songStore.get();
  return compare(song, a.target, a.d.parts)
    .map((r, i) => (r.ok ? null : a.d.parts[i]))
    .find(Boolean) as Part | undefined;
}

export function giveHint() {
  const a = active();
  if (!a) return;
  const at = practiceStore.get().attempt;
  const authored = a.d.hints ?? [];
  if (at.authored < authored.length) {
    practiceStore.attempt({ hints: [...at.hints, authored[at.authored]], authored: at.authored + 1 });
    return;
  }
  const p = firstWrong(a);
  if (!p) return;
  const key = partKey(p);
  const level = at.levels[key] ?? 0;
  const text =
    level < HINT_LEVELS
      ? partHint(songStore.get(), a.target, p, level)
      : `That's every hint for the **${partLabel(p)}**. Press **Fill in** to have it done for you, then carry on with the rest.`;
  if (at.hints[at.hints.length - 1] === text) return;
  practiceStore.attempt({ hints: [...at.hints, text], levels: { ...at.levels, [key]: level + 1 } });
}

/** The next part still wrong, for the "Fill in" button's label. */
export function nextWrongLabel(song: Song): string | null {
  const a = active();
  if (!a) return null;
  const i = compare(song, a.target, a.d.parts).findIndex((r) => !r.ok);
  return i < 0 ? null : partLabel(a.d.parts[i]);
}

export function fillInPart() {
  const a = active();
  if (!a) return;
  const p = firstWrong(a);
  if (!p) return;
  songStore.update((s) => applyPart(s, a.target, p));
  const at = practiceStore.get().attempt;
  practiceStore.attempt({ reveals: at.reveals + 1, hints: [...at.hints, `Filled in the **${partLabel(p)}** for you.`], results: null });
}

export function showAnswer() {
  const a = active();
  if (!a) return;
  songStore.update((s) => a.d.parts.reduce((acc, p) => applyPart(acc, a.target, p), s));
  practiceStore.attempt({ answer: true, results: null });
}

/** Stars for a finished attempt: 3 on your own, 2 with hints, 1 with parts filled in, 0 if you looked. */
export function starsFor(at: Attempt): number {
  if (at.answer) return 0;
  if (at.reveals) return 1;
  if (at.hints.length) return 2;
  return 3;
}

/** Record a solve (once per attempt). */
export function markSolved() {
  const st = practiceStore.get();
  if (!st.drill || st.attempt.stars !== null) return;
  const stars = starsFor(st.attempt);
  const prev = st.best[st.drill];
  practiceStore.set({
    best: { ...st.best, [st.drill]: prev === undefined ? stars : Math.max(prev, stars) },
    attempt: { ...st.attempt, stars },
  });
}

export function nextDrill(): Drill | undefined {
  const st = practiceStore.get();
  const i = DRILLS.findIndex((d) => d.id === st.drill);
  const cur = DRILLS[i];
  const same = DRILLS.filter((d) => d.lesson === cur?.lesson);
  const after = [...DRILLS.slice(i + 1), ...DRILLS.slice(0, i)];
  return (
    after.find((d) => d.lesson === cur?.lesson && st.best[d.id] === undefined) ??
    (same.every((d) => st.best[d.id] !== undefined) ? after.find((d) => st.best[d.id] === undefined) : undefined) ??
    DRILLS[i + 1]
  );
}

/**
 * Sent here by a lesson and its drills are all done: the lesson's index, so
 * "next" can go on to the next lesson rather than the next lesson's drills.
 */
export function finishedLesson(): number | null {
  const st = practiceStore.get();
  const d = drillById(st.drill);
  if (!d || st.from !== 'learn') return null;
  const i = LESSONS.findIndex((l) => l.id === d.lesson);
  if (i < 0) return null; // the whole-beat exercises come after the course
  return DRILLS.every((x) => x.lesson !== d.lesson || st.best[x.id] !== undefined) ? i : null;
}

/** Open the first unfinished drill of a lesson (from the lesson guide). */
export function practiceLesson(lessonId: string) {
  const st = practiceStore.get();
  const list = DRILLS.filter((d) => d.lesson === lessonId);
  const d = list.find((x) => st.best[x.id] === undefined) ?? list[0];
  if (d) startDrill(d.id, 'learn');
}

// ---------------------------------------------------------------------------
// Hooks

export function useActiveDrill(): Drill | undefined {
  return drillById(usePractice((s) => s.drill));
}

export function useDrillSolved(): boolean {
  const d = useActiveDrill();
  const song = useSong((s) => s);
  if (!d) return false;
  return solved(song, drillSongs(d).target, d.parts);
}

// ---------------------------------------------------------------------------
// What to show while drilling: the lesson's sections, plus whatever the drill needs.

const PART_AREAS: Record<Part['kind'], Area[]> = {
  drum: ['drums'],
  swing: ['swing'],
  bpm: ['tempo'],
  chords: ['chords'],
  color: ['chords'],
  mode: ['key'],
  comp: ['comp'],
  bass: ['bass'],
  melody: ['melody'],
  fx: ['vibe'],
  layers: ['layers'],
};

const viewCache = new Map<string, { areas: Set<Area>; drums: DrumId[] }>();

/** Areas and drum lanes visible for a drill; null = everything (no drill open). */
export function drillView(id: string | null): { areas: Set<Area>; drums: DrumId[] } | null {
  const d = drillById(id);
  if (!d) return null;
  let v = viewCache.get(d.id);
  if (!v) {
    const li = d.lesson === 'mixed' ? LESSONS.length - 1 : Math.max(0, LESSONS.findIndex((l) => l.id === d.lesson));
    const areas = revealedAreas(li);
    for (const p of d.parts) PART_AREAS[p.kind].forEach((x) => areas.add(x));
    if (d.parts.some((p) => p.kind === 'drum' && p.vel)) areas.add('brush');
    const { setup, target } = drillSongs(d);
    const drums = new Set(revealedDrums(li));
    for (const id of DRUM_IDS) if (setup.drums[id].some(Boolean) || target.drums[id].some(Boolean)) drums.add(id);
    v = { areas, drums: DRUM_IDS.filter((x) => drums.has(x)) };
    viewCache.set(d.id, v);
  }
  return v;
}

/** Used by the lesson hooks: in Practice mode, is this area visible? */
export function usePracticeView() {
  const mode = useUi((u) => u.mode);
  const drill = usePractice((s) => s.drill);
  return mode === 'practice' ? { on: true, view: drillView(drill) } : { on: false, view: null };
}
