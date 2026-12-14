import { useEffect, useMemo, useState } from 'react';
import { engine } from '../audio/engine';
import { LESSONS } from '../lessons/lessons';
import { completeLesson, goToLesson } from '../lessons/progress';
import { type Song, TRACK_IDS, type TrackId } from '../music/song';
import { type Part, partLabel, partTracks } from '../practice/check';
import { DRILLS, type Drill, drillsFor, youtubeSearch } from '../practice/drills';
import {
  checkDrill,
  closeDrill,
  drillSongs,
  fillInPart,
  finishedLesson,
  giveHint,
  leavePractice,
  markSolved,
  nextDrill,
  nextWrongLabel,
  practiceLesson,
  restartDrill,
  showAnswer,
  startDrill,
  useActiveDrill,
  useDrillSolved,
  usePractice,
} from '../practice/session';
import { uiStore, usePlay, useSong, useUi } from '../state/store';
import { Rich, cx } from './common';

const GROUPS = [
  ...LESSONS.map((l, i) => ({ id: l.id, kicker: `Lesson ${i + 1}`, title: l.title })),
  { id: 'mixed', kicker: 'Exercises', title: 'Rebuild whole beats' },
];
const groupOf = (lesson: string) => GROUPS.find((g) => g.id === lesson)!;

export function Stars({ n, of = 3 }: { n: number | undefined; of?: number }) {
  return (
    <span className="stars" aria-label={n === undefined ? 'Not done yet' : `${n} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={cx('star', n !== undefined && i < n && 'on')}>
          ★
        </span>
      ))}
    </span>
  );
}

export function Practice() {
  const d = useActiveDrill();
  return (
    <aside className="guide practice" aria-label="Practice">
      {d ? <DrillCard key={d.id} d={d} /> : <DrillList />}
    </aside>
  );
}

// ---------------------------------------------------------------------------

function DrillList() {
  const best = usePractice((s) => s.best);
  const completed = new Set(useUi((u) => u.completed));
  const [open, setOpen] = useState<string | null>(() => GROUPS.find((g) => drillsFor(g.id).some((d) => best[d.id] === undefined))?.id ?? null);
  const done = DRILLS.filter((d) => best[d.id] !== undefined).length;
  return (
    <>
      <div className="guide-head">
        <div className="guide-kicker">Practice · {done} of {DRILLS.length} done</div>
        <h3>Rebuild it by ear</h3>
        <div className="guide-tag">
          Each drill plays you a target. Rebuild it, then press Check. Three stars on your own, two with hints, one if you
          fill parts in.
        </div>
      </div>
      <div className="drill-groups">
        {GROUPS.map((g) => {
          const list = drillsFor(g.id);
          if (!list.length) return null;
          const n = list.filter((d) => best[d.id] !== undefined).length;
          const isOpen = open === g.id;
          return (
            <div key={g.id} className={cx('dgroup', isOpen && 'open')}>
              <button className="dgroup-head" onClick={() => setOpen(isOpen ? null : g.id)} aria-expanded={isOpen}>
                <span className="dg-kicker">{g.kicker}</span>
                <strong>{g.title}</strong>
                <span className={cx('dg-count', n === list.length && 'all')}>
                  {n}/{list.length}
                </span>
              </button>
              {isOpen && (
                <ol className="drill-list">
                  {list.map((d) => (
                    <li key={d.id}>
                      <button onClick={() => startDrill(d.id, null)}>
                        <span className="dl-title">
                          {d.title}
                          {d.ref && <em>{d.ref.artist}</em>}
                        </span>
                        <Stars n={best[d.id]} />
                      </button>
                    </li>
                  ))}
                </ol>
              )}
              {isOpen && g.id !== 'mixed' && !completed.has(g.id) && <div className="fine">Best after the lesson.</div>}
            </div>
          );
        })}
      </div>
      <div className="guide-foot">
        <button className="linkish" onClick={() => uiStore.set({ mode: 'learn' })}>
          Back to the lessons
        </button>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------

/** An instrument the drill asks about, with its own mute and solo for listening. */
interface ListenPart {
  key: string;
  label: string;
  tracks: TrackId[];
}

/** One row per instrument the drill's parts cover (swing counts only when no single drum is asked about). */
function listenParts(parts: Part[]): ListenPart[] {
  const anyDrum = parts.some((p) => p.kind === 'drum');
  const out: ListenPart[] = [];
  for (const p of parts) {
    const tracks = partTracks(p);
    if (!tracks || (p.kind === 'swing' && anyDrum)) continue;
    const key = tracks.join('+');
    if (out.some((x) => x.key === key)) continue;
    const label = p.kind === 'drum' || p.kind === 'bass' || p.kind === 'melody' ? partLabel(p) : p.kind === 'swing' ? 'Drums' : 'Chords';
    out.push({ key, label, tracks });
  }
  return out;
}

/** Tracks to silence: everything outside the soloed parts, plus the muted ones. */
function silencedTracks(parts: ListenPart[], mute: string[], solo: string[]): Set<TrackId> {
  const out = new Set<TrackId>();
  const soloed = parts.filter((p) => solo.includes(p.key));
  if (soloed.length) {
    const keep = new Set(soloed.flatMap((p) => p.tracks));
    for (const t of TRACK_IDS) if (!keep.has(t)) out.add(t);
  }
  for (const p of parts) if (mute.includes(p.key)) p.tracks.forEach((t) => out.add(t));
  return out;
}

/**
 * Target or yours, with mute and solo per instrument. The M/S apply to both,
 * so you can solo the kick and flip between the two. They only change what you
 * hear, never your beat.
 */
function useListen(target: Song, parts: ListenPart[]) {
  const [source, setSource] = useState<'mine' | 'target'>('mine');
  const [mute, setMute] = useState<string[]>([]);
  const [solo, setSolo] = useState<string[]>([]);
  const playing = usePlay((p) => p.playing);
  const silenced = useMemo(() => silencedTracks(parts, mute, solo), [parts, mute, solo]);
  useEffect(() => engine.setSilenced(silenced), [silenced]);
  useEffect(
    () => () => {
      engine.setOverride(null);
      engine.setSilenced([]);
    },
    [],
  );
  const play = async (src: 'mine' | 'target') => {
    setSource(src);
    engine.setOverride(src === 'target' ? target : null);
    if (!engine.playing) await engine.play();
  };
  const toggle = (list: string[], key: string) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);
  return {
    mode: playing ? source : null,
    target: () => play('target'),
    mine: () => play('mine'),
    stop: () => {
      engine.stop();
      engine.setOverride(null);
      setSource('mine');
    },
    muted: (key: string) => mute.includes(key),
    soloed: (key: string) => solo.includes(key),
    heard: (p: ListenPart) => p.tracks.some((t) => !silenced.has(t)),
    toggleMute: (key: string) => setMute((m) => toggle(m, key)),
    toggleSolo: (key: string) => setSolo((s) => toggle(s, key)),
  };
}

/** Done with a lesson's drills: back to the course, on to the next lesson (or, after the last, the whole beats). */
function moveOn(lesson: number) {
  completeLesson(lesson);
  if (lesson < LESSONS.length - 1) {
    leavePractice(); // your lesson beat comes back before the next lesson builds on it
    uiStore.set({ mode: 'learn' });
    goToLesson(lesson + 1);
  } else practiceLesson('mixed');
}

function DrillCard({ d }: { d: Drill }) {
  const { target } = drillSongs(d);
  const attempt = usePractice((s) => s.attempt);
  const best = usePractice((s) => s.best);
  const from = usePractice((s) => s.from);
  const song = useSong((s) => s);
  const isSolved = useDrillSolved();
  const parts = useMemo(() => listenParts(d.parts), [d]);
  const listen = useListen(target, parts);
  const group = groupOf(d.lesson);
  const list = drillsFor(d.lesson);
  const idx = list.findIndex((x) => x.id === d.id);
  const wrongLabel = isSolved ? null : nextWrongLabel(song);

  useEffect(() => {
    if (isSolved) markSolved();
  }, [isSolved]);

  const lessonDone = finishedLesson();
  const next = nextDrill();
  return (
    <>
      <div className="guide-head">
        <div className="guide-top">
          <button className="guide-kicker" onClick={closeDrill} title="All drills">
            {group.kicker} · {group.title} · drill {idx + 1} of {list.length}
          </button>
        </div>
        <h3>{d.title}</h3>
        <div className="steps-dots">
          {list.map((x) => (
            <button
              key={x.id}
              className={cx('sd', best[x.id] !== undefined && 'past', x.id === d.id && 'cur')}
              title={x.title}
              aria-label={x.title}
              onClick={() => startDrill(x.id)}
            />
          ))}
        </div>
      </div>

      <div className="guide-step">
        <p className="guide-text">
          <Rich text={d.brief} />
        </p>
        {d.ref && (
          <div className="record-ref">
            <span className="rr-kicker">From the record</span>
            <strong>
              {d.ref.title}
            </strong>
            <span>
              {d.ref.artist}, {d.ref.year}
            </span>
            <p>
              <Rich text={d.ref.note} />
            </p>
            <a href={youtubeSearch(d.ref)} target="_blank" rel="noopener noreferrer">
              Hear the original on YouTube ↗
            </a>
          </div>
        )}

        <div className="listen">
          <div className="listen-top">
            <span className="listen-label">Listen</span>
            <button className={cx('btn', listen.mode === 'target' ? 'active' : 'ghost')} onClick={() => void listen.target()} title="Play the target you're rebuilding">
              ▶ Target
            </button>
            <button className={cx('btn', listen.mode === 'mine' ? 'active' : 'ghost')} onClick={() => void listen.mine()} title="Play yours">
              ▶ Mine
            </button>
            {listen.mode && (
              <button className="btn ghost" onClick={listen.stop} title="Stop (Space)">
                ◼
              </button>
            )}
          </div>
          {parts.length > 0 && (
            <div className="listen-parts">
              {parts.map((p) => {
                const name = p.label.toLowerCase();
                return (
                  <div key={p.key} className={cx('lpart', !listen.heard(p) && 'off')}>
                    <span>{p.label}</span>
                    <button
                      className={cx('ms', listen.muted(p.key) && 'on')}
                      title={listen.muted(p.key) ? `Unmute the ${name}` : `Mute the ${name}, in the target and yours`}
                      onClick={() => listen.toggleMute(p.key)}
                    >
                      M
                    </button>
                    <button
                      className={cx('ms solo', listen.soloed(p.key) && 'on')}
                      title={listen.soloed(p.key) ? 'Un-solo' : `Solo: hear only the ${name}, in the target and yours`}
                      onClick={() => listen.toggleSolo(p.key)}
                    >
                      S
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {isSolved ? (
          <div className="drill-win" role="status">
            <div className="win-top">
              <span>{attempt.answer ? 'That’s the answer.' : attempt.reveals ? '✓ Done, with help.' : attempt.hints.length ? '✓ Got it.' : '✓ Nailed it, on your own.'}</span>
              <Stars n={attempt.stars ?? 0} />
            </div>
            <p>
              <Rich text={d.takeaway} />
            </p>
            {attempt.answer && <p className="fine">Play both to hear it, then try it again from scratch for the stars.</p>}
          </div>
        ) : (
          attempt.results && (
            <ul className="drill-results" aria-label="Check results">
              {attempt.results.map((r) => (
                <li key={r.key} className={cx(r.ok && 'ok')}>
                  <span className="dr-mark">{r.ok ? '✓' : '✗'}</span>
                  <strong>{r.label}</strong> <span>{r.detail}</span>
                </li>
              ))}
            </ul>
          )
        )}

        {attempt.hints.length > 0 && (
          <ol className="drill-hints" aria-label="Hints">
            {attempt.hints.map((h, i) => (
              <li key={i}>
                <Rich text={h} />
              </li>
            ))}
          </ol>
        )}

        {!isSolved && (
          <div className="guide-actions">
            <button className="btn primary" onClick={checkDrill}>
              Check
            </button>
            <button className="btn ghost" onClick={giveHint} title="A nudge (you'll get 2 stars instead of 3)">
              Hint
            </button>
            {wrongLabel && (
              <button className="btn ghost" onClick={fillInPart} title="Do this part for me (1 star)">
                Fill in the {wrongLabel.toLowerCase()}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="guide-nav">
        {isSolved ? (
          <>
            <button className="btn ghost" onClick={restartDrill}>
              ↺ Again
            </button>
            <div className="grow" />
            {lessonDone !== null ? (
              <button className="btn primary" onClick={() => moveOn(lessonDone)}>
                {LESSONS[lessonDone + 1] ? `Next lesson: ${LESSONS[lessonDone + 1].title}` : 'Next: rebuild whole beats'} →
              </button>
            ) : (
              next && (
                <button className="btn primary" onClick={() => startDrill(next.id)}>
                  Next: {next.title} →
                </button>
              )
            )}
          </>
        ) : (
          <>
            <button className="btn ghost" onClick={closeDrill}>
              ← All drills
            </button>
            <div className="grow" />
            <button className="linkish" onClick={showAnswer} title="Show me the answer (no stars)">
              Show answer
            </button>
          </>
        )}
      </div>
      <div className="guide-foot">
        {from === 'learn' ? (
          <button className="linkish" onClick={() => uiStore.set({ mode: 'learn' })}>
            Back to the lesson
          </button>
        ) : (
          <span className="fine">Your own beat is set aside while you drill, and comes back when you leave.</span>
        )}
      </div>
    </>
  );
}
