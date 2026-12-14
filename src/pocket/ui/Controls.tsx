import { engine } from '../../audio/engine';
import { KEY_LABELS } from '../../music/theory';
import { usePlay } from '../../state/store';
import { Seg, Select, Slider, cx } from '../../ui/common';
import { pocketEngine } from '../engine';
import { markPocket } from '../guide';
import { type PocketFx, SCALES, type ScaleId, STEPS_PER_BAR } from '../model';
import { pocketUi, updatePocket, usePocket, usePocketUi } from '../store';
import { PFocus } from './PFocus';

export async function togglePocketPlay() {
  await pocketEngine.ensure();
  if (!engine.playing) {
    pocketEngine.newTake();
    markPocket('play');
  }
  await engine.toggle();
}

export async function toggleRec() {
  const on = !pocketUi.get().rec;
  pocketUi.set({ rec: on });
  if (on) {
    pocketEngine.newTake();
    if (!engine.playing) await togglePocketPlay();
  }
}

function Counter() {
  const step = usePlay((p) => p.step);
  const bars = usePocket((s) => s.bars);
  return (
    <div className="counter" aria-label="Position">
      {Array.from({ length: bars }, (_, b) => (
        <div key={b} className={cx('cbar', step >= 0 && Math.floor(step / STEPS_PER_BAR) === b && 'on')}>
          {Array.from({ length: 4 }, (_, q) => (
            <span
              key={q}
              className={cx('cbeat', step >= 0 && Math.floor(step / 4) === b * 4 + q && 'on')}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function PocketTransport() {
  const playing = usePlay((p) => p.playing);
  const rec = usePocketUi((u) => u.rec);
  const metronome = usePocketUi((u) => u.metronome);
  const quantize = usePocketUi((u) => u.quantize);
  const bpm = usePocket((s) => s.bpm);
  const swing = usePocket((s) => s.swing);
  const key = usePocket((s) => s.key);
  const scale = usePocket((s) => s.scale);
  const bars = usePocket((s) => s.bars);
  return (
    <div className="transport pocket-transport">
      <PFocus id="play">
        <button
          className={cx('play', playing && 'on')}
          onClick={() => void togglePocketPlay()}
          title={playing ? 'Stop (Space)' : 'Play (Space)'}
          aria-label={playing ? 'Stop' : 'Play'}
        >
          {playing ? (
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
              <rect x="3" y="3" width="12" height="12" rx="2" fill="currentColor" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
              <path d="M5 3 L17 10 L5 17 Z" fill="currentColor" />
            </svg>
          )}
        </button>
      </PFocus>
      <PFocus id="rec">
        <button
          className={cx('rec', rec && 'on', rec && playing && 'live')}
          onClick={() => void toggleRec()}
          title="Record what you play (stylus and pads) into the loop. Each pass layers on top. (R)"
          aria-pressed={rec}
        >
          ● Rec
        </button>
      </PFocus>
      <Counter />
      <Slider label="Tempo" value={bpm} min={60} max={180} onChange={(v) => updatePocket((s) => ({ ...s, bpm: v }), 'bpm')} format={(v) => `${v} BPM`} hint="Beats per minute." />
      <Slider label="Swing" value={swing} min={50} max={70} onChange={(v) => updatePocket((s) => ({ ...s, swing: v }), 'swing')} format={(v) => `${v}%`} hint="50% is straight; higher pushes every second 16th later for a shuffle." />
      <Select<number>
        label="Key"
        value={key}
        onChange={(v) => updatePocket((s) => ({ ...s, key: v }))}
        options={KEY_LABELS.map((l, i) => ({ value: i, label: l }))}
      />
      <Select<ScaleId>
        label="Scale"
        value={scale}
        onChange={(v) => updatePocket((s) => ({ ...s, scale: v }))}
        options={(Object.keys(SCALES) as ScaleId[]).map((k) => ({ value: k, label: SCALES[k].label }))}
      />
      <Seg<number>
        small
        value={bars}
        title="Loop length"
        onChange={(v) => updatePocket((s) => ({ ...s, bars: v as 1 | 2 | 4 }))}
        options={[
          { value: 1, label: '1 bar' },
          { value: 2, label: '2' },
          { value: 4, label: '4' },
        ]}
      />
      <Seg<number>
        small
        value={quantize}
        title="Recording snaps to this grid. Coarser is more forgiving."
        onChange={(v) => pocketUi.set({ quantize: v as 1 | 2 | 4 })}
        options={[
          { value: 4, label: '♩', title: 'Snap to quarter notes' },
          { value: 2, label: '♪', title: 'Snap to 8th notes' },
          { value: 1, label: '𝅘𝅥𝅯', title: 'Snap to 16th notes' },
        ]}
      />
      <label className="toggle" title="A click on every beat while recording">
        <input type="checkbox" checked={metronome} onChange={(e) => pocketUi.set({ metronome: e.target.checked })} />
        Click
      </label>
    </div>
  );
}

const FX: { k: keyof PocketFx; label: string; hint: string }[] = [
  { k: 'echo', label: 'Echo', hint: 'Repeats in time with the beat (dotted 8ths). Makes a tiny instrument sound huge.' },
  { k: 'space', label: 'Space', hint: 'A room around everything.' },
  { k: 'crunch', label: 'Crunch', hint: 'Bit-crush and drive, for an 8-bit, overdriven edge.' },
  { k: 'warmth', label: 'Warmth', hint: 'Tape-style saturation that rounds off the harsh edges.' },
];

export function PocketFxPanel() {
  const fx = usePocket((s) => s.fx);
  const beatVol = usePocket((s) => s.beatVol);
  return (
    <PFocus id="fx">
      <section className="section" style={{ ['--accent' as string]: 'var(--vibe)' }}>
        <header className="section-head">
          <div className="section-title">
            <span className="dot" />
            <h2>Effects</h2>
            <span className="section-sub">one knob each</span>
          </div>
        </header>
        <div className="macros">
          {FX.map(({ k, label, hint }) => (
            <Slider
              key={k}
              wide
              label={label}
              hint={hint}
              value={Math.round(fx[k] * 100)}
              min={0}
              max={100}
              onChange={(v) => updatePocket((s) => ({ ...s, fx: { ...s.fx, [k]: v / 100 } }), `fx-${k}`)}
            />
          ))}
          <Slider
            wide
            label="Beat level"
            hint="How loud the drums sit under the stylus layers."
            value={Math.round(beatVol * 100)}
            min={0}
            max={100}
            onChange={(v) => updatePocket((s) => ({ ...s, beatVol: v / 100 }), 'beatVol')}
          />
        </div>
      </section>
    </PFocus>
  );
}
