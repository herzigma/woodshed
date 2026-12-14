import { useRef } from 'react';
import { usePlay } from '../../state/store';
import { Seg, cellUnder, cx, newGesture } from '../../ui/common';
import { pocketEngine } from '../engine';
import {
  POCKET_DRUMS,
  POCKET_DRUM_HINTS,
  POCKET_DRUM_LABELS,
  type PVel,
  type PocketDrum,
  STEPS_PER_BAR,
  MAX_BARS,
} from '../model';
import { pocketUi, updatePocket, usePocket, usePocketLive, usePocketUi } from '../store';
import { PFocus } from './PFocus';

export const DRUM_COLORS: Record<PocketDrum, string> = {
  kick: '#f2a54a',
  snare: '#ec7a5f',
  hat: '#f2d36b',
  ohat: '#e9c46a',
  clap: '#ff8fa3',
  tom: '#b893ff',
  cowbell: '#8fd18b',
  zap: '#4fd1c5',
};

/** Write a step into every bar (linked) or just one. Always fills all 4 bars when linked. */
function setStep(lane: PVel[], step: number, v: PVel, bar: number | null): PVel[] {
  const out = lane.slice();
  if (bar === null) for (let b = 0; b < MAX_BARS; b++) out[b * STEPS_PER_BAR + step] = v;
  else out[bar * STEPS_PER_BAR + step] = v;
  return out;
}

export function BeatMachine() {
  const bars = usePocket((s) => s.bars);
  const editBar = usePocketUi((u) => u.editBar);
  const brush = usePocketUi((u) => u.drumBrush);
  const view = editBar !== null && editBar < bars ? editBar : null;
  return (
    <PFocus id="beat">
      <section className="section pocket-beat" style={{ ['--accent' as string]: 'var(--drums)' }}>
        <header className="section-head">
          <div className="section-title">
            <span className="dot" />
            <h2>Beat</h2>
            <span className="section-sub">tap the pads, or paint the grid</span>
          </div>
          <div className="section-tools">
            <Seg<number>
              small
              value={brush}
              onChange={(v) => pocketUi.set({ drumBrush: v as 1 | 2 | 3 })}
              title="How hard a click or a pad hits"
              options={[
                { value: 1, label: 'Soft' },
                { value: 2, label: 'Normal' },
                { value: 3, label: 'Accent' },
              ]}
            />
            {bars > 1 && (
              <Seg<string>
                small
                value={view === null ? 'all' : String(view)}
                onChange={(v) => pocketUi.set({ editBar: v === 'all' ? null : Number(v) })}
                title="Edit every bar at once, or one bar at a time"
                options={[
                  { value: 'all', label: 'All bars' },
                  ...Array.from({ length: bars }, (_, b) => ({ value: String(b), label: `Bar ${b + 1}` })),
                ]}
              />
            )}
            <button
              className="btn ghost"
              title="Clear the beat (Ctrl+Z to undo)"
              onClick={() =>
                updatePocket((s) => ({
                  ...s,
                  beat: Object.fromEntries(POCKET_DRUMS.map((d) => [d, s.beat[d].map(() => 0 as PVel)])) as typeof s.beat,
                }))
              }
            >
              Clear
            </button>
          </div>
        </header>
        <Pads />
        <div className="lanes">
          <div className="lane-row nums">
            <div className="lane-label ghost" />
            <div className="steps">
              {Array.from({ length: STEPS_PER_BAR }, (_, i) => (
                <div key={i} className={cx('stepnum', i % 4 === 0 && 'beat')}>
                  {i + 1}
                </div>
              ))}
            </div>
          </div>
          {POCKET_DRUMS.map((d) => (
            <DrumRow key={d} d={d} view={view} />
          ))}
        </div>
      </section>
    </PFocus>
  );
}

function Pads() {
  const brush = usePocketUi((u) => u.drumBrush);
  const hits = usePocketLive((l) => l.drumHit);
  return (
    <div className="pads" role="group" aria-label="Drum pads">
      {POCKET_DRUMS.map((d, i) => (
        <button
          key={d}
          className="ppad"
          style={{ ['--pad' as string]: DRUM_COLORS[d] }}
          title={`${POCKET_DRUM_HINTS[d]} (key ${i + 1})`}
          onPointerDown={(e) => {
            e.preventDefault();
            void pocketEngine.hitDrum(d, brush);
          }}
        >
          <span key={hits[d] ?? 0} className={cx('pflash', (hits[d] ?? 0) > 0 && 'go')} />
          <span className="plabel">{POCKET_DRUM_LABELS[d]}</span>
          <kbd>{i + 1}</kbd>
        </button>
      ))}
    </div>
  );
}

function DrumRow({ d, view }: { d: PocketDrum; view: number | null }) {
  const lane = usePocket((s) => s.beat[d]);
  const muted = usePocket((s) => !!s.drumMute[d]);
  const bars = usePocket((s) => s.bars);
  const brush = usePocketUi((u) => u.drumBrush);
  const step = usePlay((p) => p.step);
  const drag = useRef<{ mode: 'paint' | 'erase'; key: string } | null>(null);
  const b = view ?? 0;
  const cells = lane.slice(b * STEPS_PER_BAR, b * STEPS_PER_BAR + STEPS_PER_BAR);
  const cur = step < 0 || step >= bars * STEPS_PER_BAR ? -1 : view === null ? step % STEPS_PER_BAR : Math.floor(step / STEPS_PER_BAR) === view ? step % STEPS_PER_BAR : -1;

  const apply = (i: number, mode: 'paint' | 'erase', key: string) => {
    const v: PVel = mode === 'paint' ? brush : 0;
    if (cells[i] === v) return;
    updatePocket((s) => ({ ...s, beat: { ...s.beat, [d]: setStep(s.beat[d], i, v, view) } }), key);
    if (mode === 'paint') void pocketEngine.hitDrum(d, v);
  };

  return (
    <div className={cx('lane-row', muted && 'muted')} style={{ ['--accent' as string]: DRUM_COLORS[d] }}>
      <div className="lane-label drum-label">
        <button className="lname" title={`${POCKET_DRUM_HINTS[d]} Click to hear it.`} onClick={() => void pocketEngine.hitDrum(d, 2)}>
          {POCKET_DRUM_LABELS[d]}
        </button>
        <button
          className={cx('ms', muted && 'on')}
          title={muted ? 'Unmute' : 'Mute this sound (drop it out live)'}
          onClick={() => updatePocket((s) => ({ ...s, drumMute: { ...s.drumMute, [d]: !muted } }))}
        >
          M
        </button>
      </div>
      <div
        className="steps"
        onPointerDown={(e) => {
          const i = cellUnder(e, d);
          if (i === null) return;
          e.preventDefault();
          const mode = cells[i] === brush ? 'erase' : 'paint';
          drag.current = { mode, key: newGesture(`pb-${d}`) };
          apply(i, mode, drag.current.key);
        }}
        onPointerMove={(e) => {
          if (!drag.current || !e.buttons) return;
          const i = cellUnder(e, d);
          if (i !== null) apply(i, drag.current.mode, drag.current.key);
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {cells.map((v, i) => (
          <div
            key={i}
            data-step={i}
            data-row={d}
            className={cx('cell', i % 4 === 0 && 'beat', v > 0 && `on v${v}`, cur === i && 'now')}
            title={`Step ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}
