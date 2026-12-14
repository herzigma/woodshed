import { useEffect, useRef, useState } from 'react';
import { noteName, prefersFlats } from '../../music/theory';
import { Btn, cx } from '../../ui/common';
import { toast } from '../../ui/TopBar';
import { pocketEngine } from '../engine';
import { markPocket } from '../guide';
import {
  KEY_COUNT,
  KEY_LOW,
  KEY_TABS,
  RANGE_LABELS,
  SCALES,
  STYLUS_SOUNDS,
  TRACK_COLORS,
  inScale,
  isSharpKey,
} from '../model';
import { RIFFS } from '../riffs';
import { pocketLive, pocketUi, updatePocket, usePocket, usePocketLive, usePocketUi } from '../store';
import { PFocus } from './PFocus';

// --- geometry: naturals on the bottom row, sharps on the top row ---------------
const KEYS = [...Array(KEY_COUNT).keys()];
const NATURALS = KEYS.filter((k) => !isSharpKey(k));
const SHARPS = KEYS.filter((k) => isSharpKey(k));
const natIndex = (k: number) => NATURALS.indexOf(k);
/** A sharp sits on the boundary after the natural below it (in natural-key units). */
const sharpCenter = (k: number) => natIndex(k - 1) + 1;
const SHARP_W = 0.64;
const TOP_ROW = 0.42; // share of the plate's height

function keyAt(x01: number, y01: number): number {
  const nx = Math.min(0.9999, Math.max(0, x01)) * NATURALS.length;
  if (y01 < TOP_ROW) {
    for (const k of SHARPS) if (Math.abs(nx - sharpCenter(k)) <= SHARP_W / 2) return k;
  }
  return NATURALS[Math.floor(nx)];
}

// --- playing -------------------------------------------------------------------

/** Advance "follow the lights" practice when the right key is played. */
function riffInput(midi: number) {
  const ui = pocketUi.get();
  const riff = RIFFS.find((r) => r.id === ui.riff);
  if (!riff || ui.riffPos >= riff.notes.length) return;
  if (midi !== riff.notes[ui.riffPos].midi) return;
  const pos = ui.riffPos + 1;
  pocketUi.set({ riffPos: pos });
  if (pos === riff.notes.length) {
    markPocket('riff:done');
    toast(`You played ${riff.name}!`);
  }
}

/** The stylus is on keyboard key `k`. */
export function playKey(k: number) {
  const midi = pocketEngine.noteFor(k);
  pocketLive.set({ touching: midi - KEY_LOW });
  void pocketEngine.touch(midi);
  markPocket('note');
  riffInput(midi);
}

export function liftStylus() {
  pocketEngine.release();
  pocketLive.set({ touching: -1 });
}

/** Computer keys, piano style: A = C, W = C#, S = D ... ; Z X C are the bottom A, A#, B. */
export const PC_KEYS: Record<string, number> = {
  z: 0, x: 1, c: 2, a: 3, w: 4, s: 5, e: 6, d: 7, f: 8, t: 9, g: 10, y: 11,
  h: 12, u: 13, j: 14, k: 15, o: 16, l: 17, p: 18, ';': 19,
};

// --- the keyboard --------------------------------------------------------------

export function StylusKeyboard() {
  const key = usePocket((s) => s.key);
  const scale = usePocket((s) => s.scale);
  const armed = usePocketUi((u) => u.armed);
  const track = usePocket((s) => s.tracks[armed]);
  const safe = usePocketUi((u) => u.safeKeys);
  const riffId = usePocketUi((u) => u.riff);
  const riffPos = usePocketUi((u) => u.riffPos);
  const touching = usePocketLive((l) => l.touching);
  const lit = usePocketLive((l) => l.lit);
  const plate = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ cur: number; keys: Set<number>; slid: boolean } | null>(null);
  const flats = prefersFlats(key, scale.startsWith('major') ? 'ionian' : 'aeolian');

  const riff = RIFFS.find((r) => r.id === riffId);
  const next = riff && riffPos < riff.notes.length ? riff.notes[riffPos].midi - KEY_LOW : -1;
  const after = riff && riffPos + 1 < riff.notes.length ? riff.notes[riffPos + 1].midi - KEY_LOW : -1;

  const at = (e: { clientX: number; clientY: number }) => {
    const r = plate.current!.getBoundingClientRect();
    return keyAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  };
  const move = (k: number) => {
    const g = gesture.current;
    if (!g || k === g.cur) return;
    g.cur = k;
    g.keys.add(k);
    playKey(k);
    if (!g.slid && g.keys.size >= 8) {
      g.slid = true;
      markPocket('slide');
    }
  };
  const end = () => {
    if (!gesture.current) return;
    gesture.current = null;
    liftStylus();
  };

  const color = TRACK_COLORS[armed];
  const renderKey = (k: number) => {
    const midi = KEY_LOW + k;
    const sharp = isSharpKey(k);
    const ok = inScale(midi, key, scale);
    const style = sharp
      ? { left: `${((sharpCenter(k) - SHARP_W / 2) / NATURALS.length) * 100}%`, width: `${(SHARP_W / NATURALS.length) * 100}%` }
      : { left: `${(natIndex(k) / NATURALS.length) * 100}%`, width: `${(1 / NATURALS.length) * 100}%` };
    return (
      <div
        key={k}
        className={cx(
          'skey',
          sharp ? 'sharp' : 'nat',
          ok && !riff && 'safe',
          !ok && safe && !riff && 'out',
          midi % 12 === key && !riff && 'home',
          lit.has(k) && 'lit',
          touching === k && 'touch',
          next === k && 'next',
          after === k && after !== next && 'after',
        )}
        style={style}
        title={`${noteName(midi, flats, true)} (tab ${KEY_TABS[k]})`}
      >
        <span className="tab">{KEY_TABS[k]}</span>
        <span className="nn">{noteName(midi, flats)}</span>
      </div>
    );
  };

  return (
    <PFocus id="keyboard">
      <section className="section stylus" style={{ ['--accent' as string]: color }}>
        <header className="section-head">
          <div className="section-title">
            <span className="dot" />
            <h2>Stylus</h2>
            <span className="section-sub">
              playing into <strong style={{ color }}>{track.name}</strong> · {STYLUS_SOUNDS[track.sound].label} ·{' '}
              {RANGE_LABELS[track.octave]}
              {track.vibrato ? ' · vibrato' : ''}
            </span>
          </div>
          <div className="section-tools">
            <label className="toggle" title={SCALES[scale].hint}>
              <input type="checkbox" checked={safe} onChange={(e) => pocketUi.set({ safeKeys: e.target.checked })} />
              Safe keys
            </label>
            <button
              className={cx('btn', track.vibrato ? 'active' : 'ghost')}
              title="Vibrato: a fast wobble in pitch (for the layer you're playing into)"
              onClick={() =>
                updatePocket((s) => ({
                  ...s,
                  tracks: s.tracks.map((t, i) => (i === armed ? { ...t, vibrato: !t.vibrato } : t)),
                }))
              }
            >
              〰 Vibrato
            </button>
          </div>
        </header>
        <div
          className={cx('plate', riff && 'practicing')}
          ref={plate}
          onPointerDown={(e) => {
            e.preventDefault();
            plate.current?.setPointerCapture(e.pointerId);
            gesture.current = { cur: -1, keys: new Set(), slid: false };
            move(at(e));
          }}
          onPointerMove={(e) => {
            if (gesture.current) move(at(e));
          }}
          onPointerUp={end}
          onPointerCancel={end}
          onLostPointerCapture={end}
        >
          <div className="row top">{SHARPS.map(renderKey)}</div>
          <div className="row bottom">{NATURALS.map(renderKey)}</div>
          {touching >= 0 && <Stylus k={touching} />}
        </div>
        <div className="hint-line">
          Press and drag along the keys, or use your computer keys (A W S E D F T G Y H U J K). Numbers are stylus-synth
          tab numbers: naturals 1–12, sharps .5.
          {riff ? '' : safe ? ' Glowing keys fit the song; the others snap to the nearest one.' : ''}
        </div>
      </section>
    </PFocus>
  );
}

/** The stylus itself, resting on the key being played. */
function Stylus({ k }: { k: number }) {
  const sharp = isSharpKey(k);
  const x = sharp ? sharpCenter(k) : natIndex(k) + 0.5;
  return (
    <svg
      className={cx('stylus-pen', sharp && 'on-sharp')}
      style={{ left: `${(x / NATURALS.length) * 100}%` }}
      viewBox="0 0 40 120"
      aria-hidden
    >
      <path d="M20 118 L14 92 L26 92 Z" fill="#cfd3d6" />
      <rect x="13" y="20" width="14" height="74" rx="6" fill="#1b1612" stroke="#5a4a3c" />
      <rect x="15" y="26" width="3" height="60" rx="1.5" fill="#3b3027" />
      <path d="M20 20 C 20 8, 32 4, 36 0" stroke="#6b5a4a" strokeWidth="2" fill="none" />
    </svg>
  );
}

// --- follow the lights -----------------------------------------------------------

export function FollowLights() {
  const riffId = usePocketUi((u) => u.riff);
  const pos = usePocketUi((u) => u.riffPos);
  const [demoing, setDemoing] = useState(false);
  const timers = useRef<number[]>([]);
  const riff = RIFFS.find((r) => r.id === riffId);
  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setDemoing(false);
    pocketLive.set({ lit: new Set() });
  };
  useEffect(() => clear, []);

  const demo = async () => {
    if (!riff) return;
    clear();
    setDemoing(true);
    const sixteenth = 60 / riff.bpm / 4;
    let t = 0;
    for (const n of riff.notes) {
      const dur = n.len * sixteenth;
      void pocketEngine.demoNote(n.midi, dur * 0.88, t);
      const at = t;
      timers.current.push(window.setTimeout(() => pocketLive.set({ lit: new Set([n.midi - KEY_LOW]) }), at * 1000));
      t += dur;
    }
    timers.current.push(
      window.setTimeout(() => {
        setDemoing(false);
        pocketLive.set({ lit: new Set() });
      }, t * 1000 + 150),
    );
  };

  return (
    <PFocus id="riffs">
      <section className="section riffs" style={{ ['--accent' as string]: 'var(--vibe)' }}>
        <header className="section-head">
          <div className="section-title">
            <span className="dot" />
            <h2>Follow the lights</h2>
            <span className="section-sub">learn a tune by touch</span>
          </div>
          {riff && (
            <div className="section-tools">
              <Btn kind="ghost" onClick={() => void demo()} disabled={demoing} title="Hear it played, with the keys lit">
                ▶ Play it
              </Btn>
              <Btn kind="ghost" onClick={() => pocketUi.set({ riffPos: 0 })} title="Start over">
                ↺ Restart
              </Btn>
              <Btn
                kind="ghost"
                onClick={() => {
                  clear();
                  pocketUi.set({ riff: null, riffPos: 0 });
                }}
              >
                ✕ Done
              </Btn>
            </div>
          )}
        </header>
        {!riff ? (
          <div className="riff-list">
            {RIFFS.map((r) => (
              <button
                key={r.id}
                className="riff-btn"
                onClick={() => {
                  clear();
                  pocketUi.set({ riff: r.id, riffPos: 0 });
                }}
              >
                <strong>{r.name}</strong>
                <em>{r.credit}</em>
              </button>
            ))}
          </div>
        ) : (
          <div className="riff-now">
            <div className="riff-tabs" aria-label="Tab">
              {riff.notes.map((n, i) => (
                <span key={i} className={cx('rt', i < pos && 'past', i === pos && 'cur')}>
                  {KEY_TABS[n.midi - KEY_LOW]}
                </span>
              ))}
            </div>
            <div className="hint-line">
              {pos >= riff.notes.length
                ? `🎉 That's ${riff.name}. Restart to play it again, faster each time.`
                : `Touch the glowing key (${pos + 1} of ${riff.notes.length}). The faint one is next after that.`}
            </div>
          </div>
        )}
      </section>
    </PFocus>
  );
}
