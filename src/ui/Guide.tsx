import { useEffect, useState } from 'react';
import { engine } from '../audio/engine';
import { LESSONS } from '../lessons/lessons';
import { goToLesson, nextStep, prevStep, useStepDone } from '../lessons/progress';
import { normalizeSong } from '../music/song';
import { songStore, uiStore, updateSong, useSong, useUi } from '../state/store';
import { Rich, cx } from './common';
import { drillsFor } from '../practice/drills';
import { practiceLesson, usePractice } from '../practice/session';

/** At the end of a lesson: drills that test it by ear. */
function PracticeCta({ lessonId, last }: { lessonId: string; last: boolean }) {
  const best = usePractice((s) => s.best);
  const list = drillsFor(lessonId);
  const mixed = drillsFor('mixed');
  if (!list.length) return null;
  const done = list.filter((d) => best[d.id] !== undefined).length;
  const stars = list.reduce((n, d) => n + (best[d.id] ?? 0), 0);
  return (
    <div className="practice-cta">
      <div className="pc-top">
        <strong>Practice</strong>
        <span>
          {done}/{list.length} drills · {stars}/{list.length * 3} ★
        </span>
      </div>
      <p>Hear a beat, rebuild it by ear. This is where it sinks in.</p>
      <button className="btn primary" onClick={() => practiceLesson(lessonId)}>
        {done ? 'Keep practising' : 'Start the drills'} →
      </button>
      {last && mixed.length > 0 && (
        <>
          <p>
            Then the final exercises: rebuild {mixed.length} whole beats from nothing.
          </p>
          <button className="btn ghost" onClick={() => practiceLesson('mixed')}>
            Rebuild whole beats →
          </button>
        </>
      )}
    </div>
  );
}

function HearIt({ solve }: { solve: (s: ReturnType<typeof songStore.get>) => ReturnType<typeof songStore.get> }) {
  const [on, setOn] = useState(false);
  const song = useSong((s) => s);
  useEffect(() => () => engine.setOverride(null), []);
  useEffect(() => {
    if (on) engine.setOverride(normalizeSong(solve(song)));
  }, [on, song, solve]);
  return (
    <button
      className={cx('btn', on ? 'active' : 'ghost')}
      title="A/B: hear what this step sounds like when it's done, then switch back to yours"
      onClick={async () => {
        if (on) {
          engine.setOverride(null);
          setOn(false);
        } else {
          setOn(true);
          engine.setOverride(normalizeSong(solve(song)));
          if (!engine.playing) await engine.play();
        }
      }}
    >
      {on ? '◼ Back to mine' : '▶ Hear it'}
    </button>
  );
}

export function Guide() {
  const lessonIdx = useUi((u) => u.lesson);
  const stepIdx = useUi((u) => u.lessonStep);
  const completed = useUi((u) => u.completed);
  const done = useStepDone();
  const [showList, setShowList] = useState(false);
  const lesson = LESSONS[lessonIdx];
  const step = lesson?.steps[stepIdx];
  if (!lesson || !step) return null;
  const last = lessonIdx === LESSONS.length - 1 && stepIdx === lesson.steps.length - 1;

  return (
    <aside className="guide" aria-label="Lesson guide">
      <div className="guide-head">
        <button className="guide-kicker" onClick={() => setShowList((v) => !v)} title="All lessons">
          Lesson {lessonIdx + 1} of {LESSONS.length} <span className="caret">{showList ? '▴' : '▾'}</span>
        </button>
        <h3>{lesson.title}</h3>
        <div className="guide-tag">{lesson.tagline}</div>
        <div className="steps-dots">
          {lesson.steps.map((_, i) => (
            <span key={i} className={cx('sd', i < stepIdx && 'past', i === stepIdx && 'cur')} />
          ))}
        </div>
      </div>

      {showList && (
        <ol className="lesson-list">
          {LESSONS.map((l, i) => (
            <li key={l.id}>
              <button
                className={cx(i === lessonIdx && 'cur')}
                onClick={() => {
                  setShowList(false);
                  goToLesson(i);
                }}
              >
                <span className="ll-check">{completed.includes(l.id) ? '✓' : i + 1}</span>
                <span>
                  <strong>{l.title}</strong>
                  <em>{l.tagline}</em>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}

      <div key={`${lessonIdx}-${stepIdx}`} className="guide-step">
        <p className="guide-text">
          <Rich text={step.text} />
        </p>
        {step.why && (
          <p className="guide-why">
            <span>Why</span> <Rich text={step.why} />
          </p>
        )}
        {step.check && (
          <div className={cx('guide-status', done && 'done')} role="status">
            {done ? '✓ Nice. That’s it.' : 'Your move…'}
          </div>
        )}
        {stepIdx === lesson.steps.length - 1 && <PracticeCta lessonId={lesson.id} last={lessonIdx === LESSONS.length - 1} />}
        <div className="guide-actions">
          {step.solve && !done && <HearIt key={`${lessonIdx}-${stepIdx}`} solve={step.solve} />}
          {step.solve && !done && (
            <button className="btn ghost" title="Do this step for me" onClick={() => updateSong((s) => step.solve!(s))}>
              Show me
            </button>
          )}
        </div>
      </div>

      <div className="guide-nav">
        <button className="btn ghost" onClick={prevStep} disabled={lessonIdx === 0 && stepIdx === 0}>
          ← Back
        </button>
        <div className="grow" />
        {!done && step.check && (
          <button className="btn ghost skip" onClick={nextStep} title="Skip this step">
            Skip
          </button>
        )}
        <button className={cx('btn', done ? 'primary' : 'ghost')} onClick={nextStep} disabled={!done && !!step.check}>
          {last ? 'Open the Studio →' : stepIdx === lesson.steps.length - 1 ? 'Next lesson →' : 'Next →'}
        </button>
      </div>

      <div className="guide-foot">
        <button className="linkish" onClick={() => uiStore.set({ mode: 'studio' })}>
          Skip ahead to the full Studio
        </button>
      </div>
    </aside>
  );
}
