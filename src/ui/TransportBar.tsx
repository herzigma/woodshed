import { engine } from '../audio/engine';
import { useVisible } from '../lessons/progress';
import { type Song, TOTAL_STEPS } from '../music/song';
import { KEY_LABELS, MODES, type ModeId, melodyScale, mod12 } from '../music/theory';
import { updateSong, usePlay, useSong } from '../state/store';
import { Focus, Select, Slider, cx } from './common';

export const MOOD_LABELS: Record<ModeId, string> = {
  dorian: 'Cool (Dorian)',
  aeolian: 'Dark (minor)',
  ionian: 'Sunny (major)',
  mixolydian: 'Soulful (Mixolydian)',
};

/** Changing mode: nudge melody notes that fell out of the scale to the nearest scale note. */
function withMode(s: Song, mode: ModeId): Song {
  const pcs = melodyScale(mode, s.melodyScale === 'chromatic' ? 'chromatic' : s.melodyScale);
  const melody = s.melody.map((n) => {
    if (pcs.includes(mod12(n.semi))) return n;
    for (const d of [-1, 1, -2, 2]) if (pcs.includes(mod12(n.semi + d))) return { ...n, semi: n.semi + d };
    return n;
  });
  return { ...s, mode, melody };
}

export function PlayButton() {
  const playing = usePlay((p) => p.playing);
  const recording = usePlay((p) => p.recording);
  return (
    <Focus id="play">
      <button
        className={cx('play', playing && 'on')}
        disabled={recording}
        onClick={() => void engine.toggle()}
        title="Play / stop (spacebar)"
        aria-label={playing ? 'Stop' : 'Play'}
      >
        {playing ? (
          <svg viewBox="0 0 24 24" width="22" height="22">
            <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="24" height="24">
            <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
          </svg>
        )}
      </button>
    </Focus>
  );
}

function BarCounter() {
  const step = usePlay((p) => p.step);
  const bar = step < 0 ? 0 : Math.floor(step / 16) + 1;
  const beat = step < 0 ? 0 : Math.floor((step % 16) / 4) + 1;
  return (
    <div className="counter" aria-label="Position">
      {Array.from({ length: TOTAL_STEPS / 16 }, (_, b) => (
        <div key={b} className={cx('cbar', bar === b + 1 && 'on')}>
          {[0, 1, 2, 3].map((k) => (
            <span key={k} className={cx('cbeat', bar === b + 1 && beat === k + 1 && 'on')} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function TransportBar() {
  const bpm = useSong((s) => s.bpm);
  const swing = useSong((s) => s.swing);
  const key = useSong((s) => s.key);
  const mode = useSong((s) => s.mode);
  const showTempo = useVisible('tempo');
  const showSwing = useVisible('swing');
  const showKey = useVisible('key');
  return (
    <div className="transport">
      <PlayButton />
      <BarCounter />
      {showTempo && (
        <Slider
          label="Tempo"
          value={bpm}
          min={60}
          max={130}
          onChange={(v) => updateSong((s) => ({ ...s, bpm: v }), 'bpm')}
          format={(v) => `${v} BPM`}
          hint="Beats per minute. Jazz rap usually sits around 85–100."
          focusId="tempo"
        />
      )}
      {showSwing && (
        <Slider
          label="Swing"
          value={swing}
          min={50}
          max={75}
          onChange={(v) => updateSong((s) => ({ ...s, swing: v }), 'swing')}
          format={(v) => `${v}%${v === 50 ? ' straight' : v >= 65 ? ' shuffle' : ''}`}
          hint="Delays every second 16th note. 50% = straight, 58–62% = the boom-bap head-nod, 66% = triplet shuffle."
          focusId="swing"
        />
      )}
      {showKey && (
        <Focus id="key" className="keymode">
          <Select<number>
            label="Key"
            value={key}
            onChange={(v) => updateSong((s) => ({ ...s, key: v }))}
            options={KEY_LABELS.map((l, i) => ({ value: i, label: l }))}
          />
          <Select<ModeId>
            label="Mood"
            value={mode}
            onChange={(v) => updateSong((s) => withMode(s, v))}
            options={(Object.keys(MODES) as ModeId[]).map((m) => ({ value: m, label: MOOD_LABELS[m] }))}
          />
        </Focus>
      )}
    </div>
  );
}
