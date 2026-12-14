import { useRef } from 'react';
import { engine } from '../audio/engine';
import { markEvent, useVisible } from '../lessons/progress';
import { rollMelody } from '../music/dice';
import { HALVES, type MelodyNote, type Song, TOTAL_STEPS, derive, melodyMidi } from '../music/song';
import { MODES, type MelodyScaleId, melodyRows, mod12, noteName, prefersFlats } from '../music/theory';
import { uiStore, updateSong, usePlay, useSong, useUi } from '../state/store';
import { Btn, Focus, Section, Select, cx, newGesture } from './common';
import { DEG_COLORS } from './ChordSection';

const DEGREE_NAMES = ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'];

/** Insert a note keeping the line monophonic (one note at a time). */
function place(melody: MelodyNote[], note: MelodyNote): MelodyNote[] {
  const end = note.step + note.len;
  const out: MelodyNote[] = [];
  for (const n of melody) {
    if (n.step >= note.step && n.step < end) continue; // starts inside the new note
    if (n.step < note.step && n.step + n.len > note.step) {
      out.push({ ...n, len: note.step - n.step }); // ringing into it: cut short
      continue;
    }
    out.push(n);
  }
  out.push(note);
  return out.sort((a, b) => a.step - b.step);
}

const same = (a: MelodyNote, b: MelodyNote) => a.step === b.step && a.semi === b.semi && a.len === b.len;

function Playhead() {
  const step = usePlay((p) => p.step);
  if (step < 0) return null;
  return <div className="mel-playhead" style={{ gridColumn: `${step + 1} / span 1` }} />;
}

function rowsFor(song: Song, scale: MelodyScaleId): number[] {
  const rows = new Set(melodyRows(song.mode, scale));
  for (const n of song.melody) rows.add(n.semi);
  return [...rows].sort((a, b) => b - a);
}

function Grid() {
  const song = useSong((s) => s);
  const defLen = useUi((u) => u.melodyLen);
  const rows = rowsFor(song, song.melodyScale);
  const inScale = new Set(melodyRows(song.mode, song.melodyScale));
  const flats = prefersFlats(song.key, song.mode);
  const d = derive(song);
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    kind: 'create' | 'move' | 'resize';
    key: string;
    orig: MelodyNote;
    cur: MelodyNote;
    col0: number;
    row0: number;
    moved: boolean;
  } | null>(null);

  const locate = (e: { clientX: number; clientY: number }) => {
    const r = ref.current!.getBoundingClientRect();
    const col = Math.floor(((e.clientX - r.left) / r.width) * TOTAL_STEPS);
    const row = Math.floor(((e.clientY - r.top) / r.height) * rows.length);
    return {
      col: Math.max(0, Math.min(TOTAL_STEPS - 1, col)),
      row: Math.max(0, Math.min(rows.length - 1, row)),
      frac: ((e.clientX - r.left) / r.width) * TOTAL_STEPS - col,
    };
  };

  const swap = (from: MelodyNote | null, to: MelodyNote | null, key: string) => {
    updateSong((s) => {
      let mel = from ? s.melody.filter((n) => !same(n, from)) : s.melody;
      if (to) mel = place(mel, to);
      return { ...s, melody: mel };
    }, key);
  };

  const modeIntervals = MODES[song.mode].intervals;
  const degColor = (semi: number) => {
    const i = modeIntervals.indexOf(mod12(semi));
    return i >= 0 ? DEG_COLORS[i] : 'var(--dim)';
  };

  return (
    <Focus id="melody-grid">
      <div className="mel-wrap">
        <div className="mel-labels" style={{ gridTemplateRows: `repeat(${rows.length}, var(--mel-row))` }}>
          {rows.map((semi) => (
            <button
              key={semi}
              className={cx('mel-label', mod12(semi) === 0 && 'home', !inScale.has(semi) && 'out')}
              onClick={() => void engine.auditionNote(semi)}
              title={`Scale degree ${DEGREE_NAMES[mod12(semi)]}. Click to hear.`}
            >
              <span className="deg-dot" style={{ background: degColor(semi) }} />
              <span className="deg">{DEGREE_NAMES[mod12(semi)]}</span>
              <span className="nn">{noteName(melodyMidi(song, semi), flats, true)}</span>
            </button>
          ))}
        </div>
        <div className="mel-scroll">
          <div className="mel-bars" aria-hidden>
            {[1, 2, 3, 4].map((b) => (
              <div key={b}>Bar {b}</div>
            ))}
          </div>
          <div
            ref={ref}
            className="mel-grid"
            style={{ gridTemplateRows: `repeat(${rows.length}, var(--mel-row))` }}
            onPointerDown={(e) => {
              e.preventDefault();
              const { col, row, frac } = locate(e);
              const semi = rows[row];
              const key = newGesture('mel');
              const hit = song.melody.find((n) => n.semi === semi && col >= n.step && col < n.step + n.len);
              ref.current!.setPointerCapture(e.pointerId);
              if (hit) {
                const edge = col === hit.step + hit.len - 1 && (hit.len > 1 ? frac > 0.4 : frac > 0.6);
                drag.current = { kind: edge ? 'resize' : 'move', key, orig: hit, cur: hit, col0: col, row0: row, moved: false };
              } else {
                const note: MelodyNote = { step: col, semi, len: Math.min(defLen, TOTAL_STEPS - col), v: 2 };
                swap(null, note, key);
                drag.current = { kind: 'create', key, orig: note, cur: note, col0: col, row0: row, moved: false };
                void engine.auditionNote(semi, 0.3);
              }
            }}
            onPointerMove={(e) => {
              const dr = drag.current;
              if (!dr) return;
              const { col, row } = locate(e);
              let next = dr.cur;
              if (dr.kind === 'create' || dr.kind === 'resize') {
                const len = Math.max(1, Math.min(TOTAL_STEPS - dr.cur.step, col - dr.cur.step + 1));
                if (dr.kind === 'create' && col <= dr.cur.step) return;
                next = { ...dr.cur, len };
              } else {
                const step = Math.max(0, Math.min(TOTAL_STEPS - dr.orig.len, dr.orig.step + (col - dr.col0)));
                const semi = rows[Math.max(0, Math.min(rows.length - 1, dr.row0 + (row - dr.row0)))];
                next = { ...dr.orig, step, semi };
                if (semi !== dr.cur.semi) void engine.auditionNote(semi, 0.25);
              }
              if (same(next, dr.cur)) return;
              dr.moved = true;
              swap(dr.cur, next, dr.key);
              dr.cur = next;
            }}
            onPointerUp={() => {
              const dr = drag.current;
              drag.current = null;
              if (dr && dr.kind === 'move' && !dr.moved) swap(dr.cur, null, dr.key);
              if (dr && dr.kind === 'create') uiStore.set({ melodyLen: dr.cur.len });
            }}
            onPointerCancel={() => (drag.current = null)}
          >
            {rows.map((semi, r) => (
              <div
                key={`row${semi}`}
                className={cx('mel-row', mod12(semi) === 0 && 'home', !inScale.has(semi) && 'out')}
                style={{ gridRow: r + 1, gridColumn: '1 / -1' }}
              />
            ))}
            {/* Chord tones glow: the safest notes for each half bar. */}
            {Array.from({ length: HALVES }, (_, h) =>
              rows.map((semi, r) => {
                const c = d.halfChords[h];
                const pc = mod12(melodyMidi(song, semi) - c.rootPc);
                if (pc !== 0 && pc !== c.third % 12 && pc !== c.fifth % 12) return null;
                return (
                  <div
                    key={`ct${h}-${semi}`}
                    className={cx('chord-tone', pc === 0 && 'root')}
                    style={{ gridRow: r + 1, gridColumn: `${h * 8 + 1} / span 8`, ['--deg' as string]: DEG_COLORS[c.degree] }}
                  />
                );
              }),
            )}
            {song.melody.map((n) => {
              const r = rows.indexOf(n.semi);
              if (r < 0) return null;
              return (
                <div
                  key={`${n.step}-${n.semi}`}
                  className={cx('mel-note', n.v === 3 && 'accent')}
                  style={{ gridRow: r + 1, gridColumn: `${n.step + 1} / span ${n.len}`, ['--deg' as string]: degColor(n.semi) }}
                  title={`${noteName(melodyMidi(song, n.semi), flats, true)}, ${n.len} step${n.len > 1 ? 's' : ''}. Drag to move, drag the right edge to resize, click to delete.`}
                />
              );
            })}
            <Playhead />
          </div>
        </div>
      </div>
    </Focus>
  );
}

export function MelodySection() {
  const visible = useVisible('melody');
  const dice = useVisible('dice');
  const scale = useSong((s) => s.melodyScale);
  const mode = useSong((s) => s.mode);
  const len = useUi((u) => u.melodyLen);
  if (!visible) return null;
  const minor = MODES[mode].minor;
  return (
    <Section
      id="melody"
      title="Melody"
      accent="var(--melody)"
      subtitle="the hook"
      right={
        <>
          <Select<MelodyScaleId>
            value={scale}
            onChange={(v) => updateSong((s) => ({ ...s, melodyScale: v }))}
            options={[
              { value: 'pentatonic', label: `${minor ? 'Minor' : 'Major'} pentatonic (no wrong notes)` },
              { value: 'blues', label: 'Blues (adds the "blue" note)' },
              { value: 'mode', label: `Full ${MODES[mode].name} scale` },
              { value: 'chromatic', label: 'All 12 notes' },
            ]}
          />
          <Select<number>
            value={len}
            onChange={(v) => uiStore.set({ melodyLen: v })}
            options={[
              { value: 1, label: 'New notes: 16th' },
              { value: 2, label: 'New notes: 8th' },
              { value: 4, label: 'New notes: beat' },
              { value: 8, label: 'New notes: half bar' },
            ]}
          />
          <Btn
            kind="ghost"
            title="Copy bars 1–2 into bars 3–4"
            onClick={() =>
              updateSong((s) => ({
                ...s,
                melody: [...s.melody.filter((n) => n.step < 32), ...s.melody.filter((n) => n.step < 32).map((n) => ({ ...n, step: n.step + 32 }))],
              }))
            }
          >
            ⧉ 1–2 → 3–4
          </Btn>
          {dice && (
            <Btn
              kind="ghost"
              title="Roll a call-and-response melody"
              onClick={() => {
                updateSong((s) => ({ ...s, melody: rollMelody(s) }));
                markEvent('dice');
              }}
            >
              🎲 Roll
            </Btn>
          )}
          <Btn kind="ghost" title="Clear the melody" onClick={() => updateSong((s) => ({ ...s, melody: [] }))}>
            Clear
          </Btn>
        </>
      }
    >
      <div className="hint-line">
        Click to place a note, drag right to hold it longer. <span className="glow-key">Glowing</span> cells are the
        root, 3rd and 5th of the chord underneath: the safest places to land.
      </div>
      <Grid />
    </Section>
  );
}
