import { engine } from '../audio/engine';
import { markEvent, useVisible, useVisibleDrums } from '../lessons/progress';
import { rollDrums } from '../music/dice';
import { DRUM_HINTS, DRUM_IDS, DRUM_LABELS, type DrumId, KITS, type KitId, pat } from '../music/song';
import { uiStore, updateSong, useSong, useUi } from '../state/store';
import { Btn, Focus, Section, Seg, Select, cx } from './common';
import { barsDiffer, setLane } from './lanes';
import { VelRow } from './VelRow';

export function BarPicker() {
  const editBar = useUi((u) => u.editBar);
  const visible = useVisible('bars');
  if (!visible) return null;
  return (
    <Focus id="bars">
      <Seg<number>
        small
        title="Edit all bars together, or one bar at a time"
        value={editBar ?? -1}
        onChange={(v) => uiStore.set({ editBar: v === -1 ? null : v })}
        options={[
          { value: -1, label: 'All bars', title: 'Edits apply to every bar' },
          { value: 0, label: 'Bar 1' },
          { value: 1, label: '2' },
          { value: 2, label: '3' },
          { value: 3, label: '4' },
        ]}
      />
    </Focus>
  );
}

export function BrushPicker() {
  const brush = useUi((u) => u.drumBrush);
  const visible = useVisible('brush');
  if (!visible) return null;
  return (
    <Focus id="brush">
      <Seg<1 | 2 | 3>
        small
        title="Brush: how hard a click hits"
        value={brush}
        onChange={(v) => uiStore.set({ drumBrush: v })}
        options={[
          { value: 1, label: <span className="brush b1">Ghost</span>, title: 'Soft hits, felt more than heard' },
          { value: 2, label: <span className="brush b2">Normal</span> },
          { value: 3, label: <span className="brush b3">Accent</span>, title: 'Hard hits' },
        ]}
      />
    </Focus>
  );
}

function MiniMix({ id }: { id: DrumId }) {
  const mix = useSong((s) => s.mix[id]);
  const toggle = (k: 'mute' | 'solo') =>
    updateSong((s) => ({ ...s, mix: { ...s.mix, [id]: { ...s.mix[id], [k]: !s.mix[id][k] } } }));
  return (
    <div className="mini-mix">
      <button className={cx('ms', mix.mute && 'on')} title="Mute" onClick={() => toggle('mute')}>
        M
      </button>
      <button className={cx('ms solo', mix.solo && 'on')} title="Solo" onClick={() => toggle('solo')}>
        S
      </button>
    </div>
  );
}

function DrumRow({ id }: { id: DrumId }) {
  const lane = useSong((s) => s.drums[id]);
  const editBar = useUi((u) => u.editBar);
  const mixer = useVisible('mixer');
  return (
    <VelRow
      rowKey={id}
      label={DRUM_LABELS[id]}
      title={`${DRUM_HINTS[id]} (click to hear)`}
      lane={lane}
      onLabel={() => void engine.auditionDrum(id, 2)}
      onPaintSound={(v) => void engine.auditionDrum(id, v)}
      onSet={(i, v, key) =>
        updateSong((s) => ({ ...s, drums: { ...s.drums, [id]: setLane(s.drums[id], i, v, editBar) } }), key)
      }
      extra={mixer ? <MiniMix id={id} /> : null}
    />
  );
}

export function StepNumbers({ label = '' }: { label?: string }) {
  return (
    <div className="lane-row numbers" aria-hidden>
      <div className="lane-label ghost">{label}</div>
      <div className="steps">
        {Array.from({ length: 16 }, (_, i) => (
          <div key={i} className={cx('num', i % 4 === 0 && 'beat')}>
            {i + 1}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DrumSection() {
  const visible = useVisible('drums');
  const rows = useVisibleDrums();
  const dice = useVisible('dice');
  const kit = useSong((s) => s.sounds.kit);
  const drums = useSong((s) => s.drums);
  const editBar = useUi((u) => u.editBar);
  if (!visible) return null;
  const shown = rows === 'all' ? DRUM_IDS : DRUM_IDS.filter((d) => rows.includes(d));
  const varied = editBar === null && DRUM_IDS.some((d) => barsDiffer(drums[d]));
  return (
    <Section
      id="drums"
      title="Drums"
      accent="var(--drums)"
      subtitle="the body"
      right={
        <>
          <BrushPicker />
          <BarPicker />
          {rows === 'all' && (
            <Select<KitId>
              value={kit}
              options={Object.entries(KITS).map(([value, label]) => ({ value: value as KitId, label }))}
              onChange={(v) => updateSong((s) => ({ ...s, sounds: { ...s.sounds, kit: v } }))}
            />
          )}
          {dice && (
            <Btn
              kind="ghost"
              title="Roll a new boom-bap pattern (Ctrl+Z to undo)"
              onClick={() => {
                updateSong((s) => ({ ...s, drums: rollDrums(s) }));
                markEvent('dice');
              }}
            >
              🎲 Roll
            </Btn>
          )}
          {rows === 'all' && (
            <Btn
              kind="ghost"
              title="Clear all drums"
              onClick={() =>
                updateSong((s) => ({
                  ...s,
                  drums: Object.fromEntries(DRUM_IDS.map((d) => [d, pat('.')])) as typeof s.drums,
                }))
              }
            >
              Clear
            </Btn>
          )}
        </>
      }
    >
      <div className="lanes">
        <StepNumbers />
        {shown.map((d) => (
          <DrumRow key={d} id={d} />
        ))}
      </div>
      {varied && <div className="note-line">Some bars have their own variations. Pick a bar above to see them.</div>}
    </Section>
  );
}
