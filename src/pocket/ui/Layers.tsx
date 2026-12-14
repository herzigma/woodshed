import { noteName } from '../../music/theory';
import { Seg, Select, cx } from '../../ui/common';
import {
  KEY_COUNT,
  KEY_LOW,
  KEY_TABS,
  RANGE_LABELS,
  STEPS_PER_BAR,
  STYLUS_SOUNDS,
  type StylusSound,
  type StylusTrack,
  TRACK_COLORS,
  stepsOf,
} from '../model';
import { pocketUi, updatePocket, usePocket, usePocketLive, usePocketUi } from '../store';
import { usePlay } from '../../state/store';
import { PFocus } from './PFocus';

const ROLE: string[] = ['low notes on the kick', 'a hook in the gaps', 'long notes on top'];

function setTrack(i: number, patch: Partial<StylusTrack>, key?: string) {
  updatePocket((s) => ({ ...s, tracks: s.tracks.map((t, k) => (k === i ? { ...t, ...patch } : t)) }), key);
}

export function PocketLayers() {
  const count = usePocket((s) => s.tracks.length);
  return (
    <PFocus id="layers">
      <section className="section pocket-layers" style={{ ['--accent' as string]: 'var(--melody)' }}>
        <header className="section-head">
          <div className="section-title">
            <span className="dot" />
            <h2>Layers</h2>
            <span className="section-sub">pick one, then play the stylus into it</span>
          </div>
        </header>
        <div className="players">
          {Array.from({ length: count }, (_, i) => (
            <LayerRow key={i} i={i} />
          ))}
        </div>
      </section>
    </PFocus>
  );
}

function LayerRow({ i }: { i: number }) {
  const t = usePocket((s) => s.tracks[i]);
  const anySolo = usePocket((s) => s.beatSolo || s.tracks.some((x) => x.solo));
  const armed = usePocketUi((u) => u.armed) === i;
  const rec = usePocketUi((u) => u.rec);
  const hits = usePocketLive((l) => l.hits[i]);
  const color = TRACK_COLORS[i];
  const quiet = t.mute || (anySolo && !t.solo);
  return (
    <div className={cx('player', armed && 'armed', quiet && 'muted')} style={{ ['--accent' as string]: color }}>
      <button
        className="arm"
        onClick={() => pocketUi.set({ armed: i })}
        title={armed ? 'The stylus is playing into this layer' : 'Play the stylus into this layer'}
        aria-pressed={armed}
      >
        <span key={hits} className={cx('dot', hits > 0 && 'blink')} />
        <span className="pname">{t.name}</span>
        <span className="prole">{armed ? (rec ? '● recording here' : '✎ playing here') : ROLE[i]}</span>
      </button>
      <div className="player-ctl">
        <Select<StylusSound>
          value={t.sound}
          onChange={(v) => setTrack(i, { sound: v })}
          options={(Object.keys(STYLUS_SOUNDS) as StylusSound[]).map((k) => ({ value: k, label: STYLUS_SOUNDS[k].label }))}
        />
        <Seg<number>
          small
          value={t.octave}
          onChange={(v) => setTrack(i, { octave: v as -1 | 0 | 1 })}
          title="Range: Low is an octave down (bass), High an octave up (leads)"
          options={([-1, 0, 1] as const).map((o) => ({ value: o, label: RANGE_LABELS[o] }))}
        />
        <button
          className={cx('ms vib', t.vibrato && 'on')}
          title="Vibrato"
          onClick={() => setTrack(i, { vibrato: !t.vibrato })}
        >
          〰
        </button>
        <input
          className="mini-vol"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={t.vol}
          aria-label={`${t.name} volume`}
          style={{ ['--pct' as string]: `${t.vol * 100}%` }}
          onChange={(e) => setTrack(i, { vol: Number(e.target.value) }, `vol${i}`)}
        />
        <button className={cx('ms', t.mute && 'on')} title="Mute" onClick={() => setTrack(i, { mute: !t.mute })}>
          M
        </button>
        <button className={cx('ms solo', t.solo && 'on')} title="Solo" onClick={() => setTrack(i, { solo: !t.solo })}>
          S
        </button>
        <button
          className="ms clear"
          title={`Clear the ${t.name} layer (Ctrl+Z to undo)`}
          onClick={() => setTrack(i, { notes: [] })}
          disabled={!t.notes.length}
        >
          ✕
        </button>
      </div>
      <NoteLane i={i} />
    </div>
  );
}

/** A mini piano roll of the layer: click a note to delete it. */
function NoteLane({ i }: { i: number }) {
  const notes = usePocket((s) => s.tracks[i].notes);
  const loop = usePocket((s) => stepsOf(s));
  const step = usePlay((p) => p.step);
  const bars = loop / STEPS_PER_BAR;
  return (
    <div className="lane-roll" aria-label="Recorded notes">
      {Array.from({ length: bars * 4 }, (_, b) => (
        <span key={b} className={cx('beatline', b % 4 === 0 && 'bar')} style={{ left: `${(b / (bars * 4)) * 100}%` }} />
      ))}
      {notes
        .filter((n) => n.step < loop)
        .map((n) => {
          const k = n.midi - KEY_LOW;
          return (
            <button
              key={`${n.step}-${n.midi}`}
              className="lnote"
              style={{
                left: `${(n.step / loop) * 100}%`,
                width: `calc(${(Math.min(n.len, loop - n.step) / loop) * 100}% - 1px)`,
                bottom: `${(k / (KEY_COUNT - 1)) * 78 + 6}%`,
              }}
              title={`${noteName(n.midi, false, true)} (tab ${KEY_TABS[k] ?? '?'}), ${n.len} step${n.len > 1 ? 's' : ''}. Click to delete.`}
              onClick={() =>
                updatePocket((s) => ({
                  ...s,
                  tracks: s.tracks.map((t, k2) =>
                    k2 === i ? { ...t, notes: t.notes.filter((m) => !(m.step === n.step && m.midi === n.midi)) } : t,
                  ),
                }))
              }
            />
          );
        })}
      {step >= 0 && step < loop && <span className="lplay" style={{ left: `${(step / loop) * 100}%` }} />}
      {!notes.length && <span className="lempty">Empty. Arm it, press ● Rec and Play, then play along.</span>}
    </div>
  );
}
