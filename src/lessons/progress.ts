// Lesson state: which lesson/step is active, whether its goal is met, and a
// small log of things the learner did (auditioned a chord, rolled dice...).

import { useSyncExternalStore } from 'react';
import { engine } from '../audio/engine';
import { songStore, uiStore, usePlay, useSong, useUi } from '../state/store';
import { type Area, LESSONS, type LessonStep, revealedAreas, revealedDrums } from './lessons';
import type { DrumId } from '../music/song';
import { drillSongs, useActiveDrill, usePracticeView } from '../practice/session';
import { solved } from '../practice/check';

let events = new Set<string>();
const listeners = new Set<() => void>();

export function markEvent(name: string) {
  if (events.has(name)) return;
  events = new Set(events).add(name);
  listeners.forEach((l) => l());
}

function useEvents() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => events,
  );
}

export function currentStep(): { lesson: number; step: number; data: LessonStep | undefined } {
  const ui = uiStore.get();
  const l = LESSONS[ui.lesson];
  return { lesson: ui.lesson, step: ui.lessonStep, data: l?.steps[ui.lessonStep] };
}

/** Is the active step's goal met right now? */
export function useStepDone(): boolean {
  const ui = useUi((u) => u);
  const song = useSong((s) => s);
  const playing = usePlay((p) => p.playing);
  const ev = useEvents();
  const step = LESSONS[ui.lesson]?.steps[ui.lessonStep];
  if (!step) return true;
  if (!step.check) return true;
  return step.check(song, { playing, events: ev });
}

export function goToLesson(i: number) {
  const idx = Math.max(0, Math.min(LESSONS.length - 1, i));
  const ui = uiStore.get();
  const lesson = LESSONS[idx];
  if (engine.overriding) engine.setOverride(null);
  if (lesson.start && !ui.completed.includes(lesson.id)) {
    songStore.replace(lesson.start(songStore.get()));
  }
  events = new Set();
  listeners.forEach((l) => l());
  uiStore.set({ lesson: idx, lessonStep: 0, editBar: null });
}

export function completeLesson(i: number) {
  const { completed } = uiStore.get();
  const id = LESSONS[i]?.id;
  if (id && !completed.includes(id)) uiStore.set({ completed: [...completed, id] });
}

export function nextStep() {
  const ui = uiStore.get();
  const lesson = LESSONS[ui.lesson];
  if (engine.overriding) engine.setOverride(null);
  if (ui.lessonStep < lesson.steps.length - 1) {
    uiStore.set({ lessonStep: ui.lessonStep + 1 });
    return;
  }
  completeLesson(ui.lesson);
  if (ui.lesson < LESSONS.length - 1) goToLesson(ui.lesson + 1);
  else uiStore.set({ mode: 'studio' });
}

export function prevStep() {
  const ui = uiStore.get();
  if (engine.overriding) engine.setOverride(null);
  if (ui.lessonStep > 0) uiStore.set({ lessonStep: ui.lessonStep - 1 });
  else if (ui.lesson > 0) {
    const prev = LESSONS[ui.lesson - 1];
    uiStore.set({ lesson: ui.lesson - 1, lessonStep: prev.steps.length - 1 });
  }
}

/**
 * Is a UI area visible? Everything is visible in Studio mode; Practice shows
 * what the drill's lesson had unlocked, plus whatever the drill needs.
 */
export function useVisible(area: Area): boolean {
  const practice = usePracticeView();
  const learn = useUi((u) => u.mode === 'studio' || revealedAreas(u.lesson).has(area));
  if (practice.on) return !practice.view || practice.view.areas.has(area);
  return learn;
}

export function useVisibleDrums(): DrumId[] | 'all' {
  const mode = useUi((u) => u.mode);
  const lesson = useUi((u) => u.lesson);
  const practice = usePracticeView();
  if (practice.on) return practice.view ? practice.view.drums : 'all';
  if (mode === 'studio') return 'all';
  return [...revealedDrums(lesson)];
}

/** Should this element pulse to draw the learner's eye? */
export function useFocus(id: string): boolean {
  const mode = useUi((u) => u.mode);
  const lesson = useUi((u) => u.lesson);
  const step = useUi((u) => u.lessonStep);
  const done = useStepDone();
  const drill = useActiveDrill();
  const song = useSong((s) => s);
  if (mode === 'practice') return !!drill && drill.focus === id && !solved(song, drillSongs(drill).target, drill.parts);
  if (mode !== 'learn' || done) return false;
  return LESSONS[lesson]?.steps[step]?.focus === id;
}

