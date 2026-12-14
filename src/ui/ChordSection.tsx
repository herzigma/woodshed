import { engine } from '../audio/engine';
import { markEvent, useVisible } from '../lessons/progress';
import { rollChords } from '../music/dice';
import { PROGRESSIONS } from '../music/presets';
import { BARS, derive, resolvedDegrees } from '../music/song';
import { type ChordColor, buildChord } from '../music/theory';
import { uiStore, updateSong, usePlay, useSong, useUi } from '../state/store';
import { Btn, Focus, Section, Seg, Select, Slider, cx } from './common';
import { BrushPicker, StepNumbers } from './DrumSection';
import { setLane } from './lanes';
import { VelRow } from './VelRow';

/** Every scale degree keeps one color everywhere in the app. */
export const DEG_COLORS = [
  'hsl(36 88% 60%)',
  'hsl(6 72% 64%)',
  'hsl(332 58% 66%)',
  'hsl(272 62% 72%)',
  'hsl(214 72% 67%)',
  'hsl(170 52% 54%)',
  'hsl(96 42% 58%)',
];

function Palette() {
  const key = useSong((s) => s.key);
  const mode = useSong((s) => s.mode);
  const color = useSong((s) => s.chordColor);
  const brush = useUi((u) => u.chordBrush);
  return (
    <Focus id="palette">
      <div className="palette" role="radiogroup" aria-label="Chord palette">
        {Array.from({ length: 7 }, (_, d) => {
          const c = buildChord(key, mode, d, color);
          return (
            <button
              key={d}
              role="radio"
              aria-checked={brush === d}
              className={cx('pad', brush === d && 'on')}
              style={{ ['--deg' as string]: DEG_COLORS[d] }}
              title={`${c.roman}: ${c.mood}. Click to hear and select, then click a bar.`}
              onClick={() => {
                uiStore.set({ chordBrush: d });
                void engine.auditionChord(d);
                markEvent('audition:chord');
              }}
            >
              <span className="pad-num">{d + 1}</span>
              <span className="pad-sym">{c.symbol}</span>
              <span className="pad-mood">{c.mood}</span>
            </button>
          );
        })}
      </div>
    </Focus>
  );
}

function ChordLane() {
  const song = useSong((s) => s);
  const brush = useUi((u) => u.chordBrush);
  const step = usePlay((p) => p.step);
  const degs = resolvedDegrees(song);
  const d = derive(song);
  const playingBar = step >= 0 ? Math.floor(step / 16) : -1;

  const setHalf = (h: number, v: number | null) => {
    updateSong((s) => {
      const chords = s.chords.slice();
      chords[h] = v;
      return { ...s, chords };
    });
  };

  return (
    <Focus id="chord-lane">
      <div className="chord-lane">
        {Array.from({ length: BARS }, (_, b) => {
          const h1 = b * 2;
          const h2 = h1 + 1;
          const split = song.chords[h2] !== null;
          const held = song.chords[h1] === null;
          const halves = split ? [h1, h2] : [h1];
          return (
            <div key={b} className={cx('bar', playingBar === b && 'now')}>
              <div className="bar-label">Bar {b + 1}</div>
              <div className="bar-body">
                {halves.map((h) => {
                  const c = d.halfChords[h];
                  return (
                    <button
                      key={h}
                      className={cx('chord-slot', h === h1 && held && 'held')}
                      style={{ ['--deg' as string]: DEG_COLORS[degs[h]] }}
                      title={h === h1 && held ? 'Holding the previous chord. Click to set the selected chord.' : 'Click to set the selected chord'}
                      onClick={() => {
                        setHalf(h, brush);
                        void engine.auditionChord(brush);
                      }}
                    >
                      <span className="slot-num">{degs[h] + 1}</span>
                      <span className="slot-sym">{c.symbol}</span>
                      {h === h1 && held && <span className="slot-held">held</span>}
                    </button>
                  );
                })}
                <button
                  className={cx('half-btn', split && 'on')}
                  title={split ? 'Remove the mid-bar chord change' : 'Change chord halfway through this bar'}
                  onClick={() => setHalf(h2, split ? null : brush)}
                >
                  {split ? '×' : '½'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </Focus>
  );
}

export function ChordSection() {
  const visible = useVisible('chords');
  const comp = useVisible('comp');
  const dice = useVisible('dice');
  const color = useSong((s) => s.chordColor);
  const mode = useSong((s) => s.mode);
  const lane = useSong((s) => s.comp);
  const compLen = useSong((s) => s.compLen);
  const editBar = useUi((u) => u.editBar);
  if (!visible) return null;
  const progs = PROGRESSIONS[mode] ?? [];
  return (
    <Section
      id="chords"
      title="Chords"
      accent="var(--chords)"
      subtitle="the color"
      right={
        <>
          <Focus id="chord-color">
            <Seg<ChordColor>
              small
              value={color}
              onChange={(v) => updateSong((s) => ({ ...s, chordColor: v }))}
              options={[
                { value: 'triad', label: 'Simple', title: 'Three-note chords (triads)' },
                { value: 'seventh', label: 'Jazzy 7ths', title: 'Add the 7th' },
                { value: 'ninth', label: 'Lush 9ths', title: 'Add the 7th and 9th' },
              ]}
            />
          </Focus>
          {dice && (
            <>
              <Select<number>
                value={-1}
                options={[{ value: -1, label: 'Chord loops…' }, ...progs.map((p, i) => ({ value: i, label: `${p.name} (${p.bars.map((b) => b + 1).join('–')})` }))]}
                onChange={(i) => {
                  if (i < 0) return;
                  const prog = progs[i];
                  updateSong((s) => ({ ...s, chords: prog.bars.flatMap((d, k) => [k > 0 && prog.bars[k - 1] === d ? null : d, null]) }));
                }}
              />
              <Btn
                kind="ghost"
                title="Roll a chord loop that suits this mood"
                onClick={() => {
                  updateSong((s) => ({ ...s, chords: rollChords(s) }));
                  markEvent('dice');
                }}
              >
                🎲 Roll
              </Btn>
            </>
          )}
        </>
      }
    >
      <div className="hint-line">Pick a chord, then click a bar. Numbers are positions in the key: 1 is home.</div>
      <Palette />
      <ChordLane />
      {comp && (
        <div className="comp">
          <div className="comp-head">
            <span className="sub-title">Rhythm</span>
            <span className="hint-inline">When the chords are played (the "comping")</span>
            <div className="grow" />
            <BrushPicker />
            <Slider
              label="Ring"
              value={Math.round(compLen * 100)}
              min={15}
              max={100}
              onChange={(v) => updateSong((s) => ({ ...s, compLen: v / 100 }), 'compLen')}
              format={(v) => (v < 40 ? 'stabs' : v < 75 ? 'medium' : 'long')}
              hint="How long each chord hit rings"
            />
          </div>
          <div className="lanes">
            <StepNumbers />
            <VelRow
              rowKey="comp"
              focusId="comp-row"
              label="Chord hits"
              title="Click steps to play the chord there (click to hear the chord)"
              lane={lane}
              onLabel={() => void engine.auditionChord(0)}
              onSet={(i, v, key) => updateSong((s) => ({ ...s, comp: setLane(s.comp, i, v, editBar) }), key)}
            />
          </div>
        </div>
      )}
    </Section>
  );
}
