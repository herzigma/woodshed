import { describe, expect, it } from 'vitest';
import { blankSong, normalizeSong } from '../music/song';
import { LESSONS } from './lessons';

// Walk the whole course the way a learner who presses "Show me" would, and
// make sure every goal is reachable and every answer satisfies its own check.
describe('the guided course', () => {
  const ctx = {
    playing: true,
    events: new Set(['audition:chord', 'mute:keys', 'mute:lead', 'sound:lead', 'dice', 'export', 'share']),
  };

  it('can be completed start to finish with "Show me"', () => {
    let song = blankSong();
    for (const lesson of LESSONS) {
      if (lesson.start) song = normalizeSong(lesson.start(song));
      lesson.steps.forEach((step, i) => {
        if (!step.check) return;
        // The L1 "everything back on" step needs the mixer cleared first.
        if (lesson.id === 'listen' && i === 3) song = normalizeSong({ ...song, mix: undefined });
        if (step.solve) song = normalizeSong(step.solve(song));
        expect(step.check(song, ctx), `${lesson.id} step ${i + 1}: ${step.text.slice(0, 60)}`).toBe(true);
      });
    }
  });

  it('does not pass a goal before the learner has done anything', () => {
    for (const lesson of LESSONS) {
      if (!lesson.start) continue;
      const fresh = normalizeSong(lesson.start(blankSong()));
      const first = lesson.steps.find((s) => s.check && s.solve);
      if (!first?.check) continue;
      expect(first.check(fresh, { playing: false, events: new Set() }), lesson.id).toBe(false);
    }
  });

  it('every lesson reveals something and has steps', () => {
    for (const l of LESSONS) {
      expect(l.steps.length).toBeGreaterThan(0);
      expect(l.reveal.length).toBeGreaterThan(0);
    }
  });
});
