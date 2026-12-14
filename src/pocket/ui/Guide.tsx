import { useEffect, useState } from 'react';
import { engine } from '../../audio/engine';
import { Rich, cx } from '../../ui/common';
import { toast } from '../../ui/TopBar';
import { pocketEngine } from '../engine';
import { GUIDE, goToGuideStep } from '../guide';

function go(i: number) {
  if (goToGuideStep(i)) toast('Started a fresh pocket for the guide. Ctrl+Z brings yours back.');
}
import { type PocketSong, normalizePocket } from '../model';
import { pocketStore, pocketUi, usePocket, usePocketUi } from '../store';
import { useGuideDone } from './PFocus';

function HearIt({ solve }: { solve: (s: PocketSong) => PocketSong }) {
  const [on, setOn] = useState(false);
  const song = usePocket((s) => s);
  useEffect(() => () => pocketEngine.setOverride(null), []);
  useEffect(() => {
    if (on) pocketEngine.setOverride(normalizePocket(solve(song)));
  }, [on, song, solve]);
  return (
    <button
      className={cx('btn', on ? 'active' : 'ghost')}
      title="A/B: hear this step done, then switch back to yours"
      onClick={async () => {
        if (on) {
          pocketEngine.setOverride(null);
          setOn(false);
        } else {
          setOn(true);
          pocketEngine.setOverride(normalizePocket(solve(song)));
          await pocketEngine.ensure();
          if (!engine.playing) await engine.play();
        }
      }}
    >
      {on ? '◼ Back to mine' : '▶ Hear it'}
    </button>
  );
}

export function PocketGuide() {
  const idx = usePocketUi((u) => u.guideStep);
  const open = usePocketUi((u) => u.guideOpen);
  const done = useGuideDone();
  const [list, setList] = useState(false);
  const step = GUIDE[idx];
  if (!open) {
    return (
      <aside className="guide closed" aria-label="Stylus guide">
        <button className="btn ghost" onClick={() => pocketUi.set({ guideOpen: true })}>
          Show the guide ({idx + 1}/{GUIDE.length})
        </button>
      </aside>
    );
  }
  if (!step) return null;
  const last = idx === GUIDE.length - 1;
  return (
    <aside className="guide" aria-label="Stylus guide">
      <div className="guide-head">
        <div className="guide-top">
          <button className="guide-kicker" onClick={() => setList((v) => !v)} title="All steps">
            Stylus guide · step {idx + 1} of {GUIDE.length} <span className="caret">{list ? '▴' : '▾'}</span>
          </button>
          <button className="linkish" onClick={() => pocketUi.set({ guideOpen: false })} title="Hide the guide">
            Hide
          </button>
        </div>
        <h3>{step.title}</h3>
        <div className="steps-dots">
          {GUIDE.map((_, i) => (
            <span key={i} className={cx('sd', i < idx && 'past', i === idx && 'cur')} />
          ))}
        </div>
      </div>
      {list && (
        <ol className="lesson-list">
          {GUIDE.map((g, i) => (
            <li key={g.id}>
              <button
                className={cx(i === idx && 'cur')}
                onClick={() => {
                  setList(false);
                  go(i);
                }}
              >
                <span className="ll-check">{i < idx ? '✓' : i + 1}</span>
                <span>
                  <strong>{g.title}</strong>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
      <div key={idx} className="guide-step">
        <p className="guide-text">
          <Rich text={step.text} />
        </p>
        {step.why && (
          <p className="guide-why">
            <span>Why</span> <Rich text={step.why} />
          </p>
        )}
        <div className={cx('guide-status', done && 'done')} role="status">
          {done ? '✓ Nice. That’s it.' : 'Your move…'}
        </div>
        <div className="guide-actions">
          {step.solve && !done && <HearIt key={idx} solve={step.solve} />}
          {step.solve && !done && (
            <button
              className="btn ghost"
              title="Do this step for me"
              onClick={() => {
                pocketEngine.setOverride(null);
                pocketStore.update((s) => step.solve!(s));
              }}
            >
              Show me
            </button>
          )}
        </div>
      </div>
      <div className="guide-nav">
        <button className="btn ghost" onClick={() => go(idx - 1)} disabled={idx === 0}>
          ← Back
        </button>
        <div className="grow" />
        {!done && !last && (
          <button className="btn ghost skip" onClick={() => go(idx + 1)} title="Skip this step">
            Skip
          </button>
        )}
        {!last && (
          <button className={cx('btn', done ? 'primary' : 'ghost')} onClick={() => go(idx + 1)} disabled={!done}>
            Next →
          </button>
        )}
        {last && (
          <button className="btn primary" onClick={() => pocketUi.set({ guideOpen: false })} disabled={!done}>
            Finish
          </button>
        )}
      </div>
    </aside>
  );
}
