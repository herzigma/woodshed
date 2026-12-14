import { useRef } from 'react';
import { engine } from '../audio/engine';
import { markEvent, useVisible } from '../lessons/progress';
import { rollBass } from '../music/dice';
import { BASS_DEGS, BASS_HINTS, BASS_LABELS, type BassDeg, bassMidi, derive } from '../music/song';
import { noteName, prefersFlats } from '../music/theory';
import { uiStore, updateSong, usePlay, useSong, useUi } from '../state/store';
import { Btn, Focus, Section, cellUnder, cx, newGesture } from './common';
import { DEG_COLORS } from './ChordSection';
import { BarPicker, StepNumbers } from './DrumSection';
import { playCol, setLane, viewLane } from './lanes';

function BassBrushes() {
  const brush = useUi((u) => u.bassBrush);
  return (
    <Focus id="bass-brush">
      <div className="bass-brushes" role="radiogroup" aria-label="Bass note brush">
        {BASS_DEGS.map((d) => (
          <button
            key={d}
            role="radio"
            aria-checked={brush === d}
            className={cx('bb', brush === d && 'on', (d === 'up' || d === 'dn') && 'approach')}
            title={BASS_HINTS[d]}
            onClick={() => {
              uiStore.set({ bassBrush: d });
              void engine.auditionBass(0, d);
            }}
          >
            {BASS_LABELS[d]}
          </button>
        ))}
      </div>
    </Focus>
  );
}

function BassRow() {
  const song = useSong((s) => s);
  const editBar = useUi((u) => u.editBar);
  const brush = useUi((u) => u.bassBrush);
  const step = usePlay((p) => p.step);
  const cur = playCol(step, editBar);
  const view = viewLane(song.bass, editBar);
  const barOff = (editBar ?? 0) * 16;
  const flats = prefersFlats(song.key, song.mode);
  const d = derive(song);
  const drag = useRef<{ mode: 'paint' | 'erase'; key: string } | null>(null);

  const apply = (i: number, mode: 'paint' | 'erase', key: string) => {
    const v: BassDeg | null = mode === 'paint' ? brush : null;
    if (view[i] === v) return;
    updateSong((s) => ({ ...s, bass: setLane(s.bass, i, v, editBar) }), key);
    if (v) void engine.auditionBass(barOff + i, v);
  };

  return (
    <Focus id="bass-row">
      {/* Which chord is under each half of the bar, so the brush labels make sense. */}
      <div className="lane-row chord-hint" aria-hidden>
        <div className="lane-label ghost">chord</div>
        <div className="steps two">
          {[0, 1].map((k) => {
            const h = (barOff + k * 8) / 8;
            const c = d.halfChords[h];
            return (
              <div key={k} className="ch" style={{ ['--deg' as string]: DEG_COLORS[c.degree] }}>
                {c.symbol}
              </div>
            );
          })}
        </div>
      </div>
      <div className="lane-row">
        <button className="lane-label" title="Click to hear the root" onClick={() => void engine.auditionBass(barOff, 'R')}>
          Bass
        </button>
        <div
          className="steps"
          onPointerDown={(e) => {
            const i = cellUnder(e, 'bass');
            if (i === null) return;
            e.preventDefault();
            const mode = view[i] === brush ? 'erase' : 'paint';
            drag.current = { mode, key: newGesture('bass') };
            apply(i, mode, drag.current.key);
          }}
          onPointerMove={(e) => {
            if (!drag.current || !e.buttons) return;
            const i = cellUnder(e, 'bass');
            if (i !== null) apply(i, drag.current.mode, drag.current.key);
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          {view.map((v, i) => (
            <div
              key={i}
              data-step={i}
              data-row="bass"
              className={cx('cell bass', i % 4 === 0 && 'beat', v && 'on', v && (v === 'up' || v === 'dn') && 'approach', cur === i && 'now')}
              title={v ? `${BASS_LABELS[v]} = ${noteName(bassMidi(song, barOff + i, v), flats, true)}` : `Step ${i + 1}`}
            >
              {v && <span className="bl">{BASS_LABELS[v].replace(' next', '')}</span>}
            </div>
          ))}
        </div>
      </div>
    </Focus>
  );
}

export function BassSection() {
  const visible = useVisible('bass');
  const dice = useVisible('dice');
  if (!visible) return null;
  return (
    <Section
      id="bass"
      title="Bass"
      accent="var(--bass)"
      subtitle="the bridge"
      right={
        <>
          <BarPicker />
          {dice && (
            <Btn
              kind="ghost"
              title="Roll a bassline that locks with your kick"
              onClick={() => {
                updateSong((s) => ({ ...s, bass: rollBass(s) }));
                markEvent('dice');
              }}
            >
              🎲 Roll
            </Btn>
          )}
          <Btn kind="ghost" title="Clear the bassline" onClick={() => updateSong((s) => ({ ...s, bass: s.bass.map(() => null) }))}>
            Clear
          </Btn>
        </>
      }
    >
      <div className="hint-line">Brushes are relative to the chord: "5th" is always the right 5th, whatever chord is playing.</div>
      <BassBrushes />
      <div className="lanes">
        <StepNumbers />
        <BassRow />
      </div>
    </Section>
  );
}
