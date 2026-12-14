import { type ReactNode, useRef } from 'react';
import type { Vel } from '../music/song';
import { usePlay, useUi } from '../state/store';
import { Focus, cellUnder, cx, newGesture } from './common';
import { playCol, viewLane } from './lanes';

/**
 * A 16-step row you can click or drag across. Painting uses the current
 * velocity brush; starting a drag on a cell that already has the brush's
 * velocity erases instead.
 */
export function VelRow({
  rowKey,
  label,
  title,
  lane,
  onSet,
  onLabel,
  onPaintSound,
  extra,
  focusId,
}: {
  rowKey: string;
  label: ReactNode;
  title?: string;
  lane: Vel[];
  onSet: (i: number, v: Vel, gestureKey: string) => void;
  onLabel?: () => void;
  onPaintSound?: (v: Vel) => void;
  extra?: ReactNode;
  focusId?: string;
}) {
  const editBar = useUi((u) => u.editBar);
  const brush = useUi((u) => u.drumBrush);
  const step = usePlay((p) => p.step);
  const cur = playCol(step, editBar);
  const view = viewLane(lane, editBar);
  const drag = useRef<{ mode: 'paint' | 'erase'; key: string } | null>(null);

  const apply = (i: number, mode: 'paint' | 'erase', key: string) => {
    const v: Vel = mode === 'paint' ? brush : 0;
    if (view[i] === v) return;
    onSet(i, v, key);
    if (mode === 'paint') onPaintSound?.(v);
  };

  return (
    <Focus id={focusId ?? `row-${rowKey}`}>
      <div className="lane-row">
        <button className="lane-label" title={title} onClick={onLabel}>
          {label}
        </button>
        <div
          className="steps"
          onPointerDown={(e) => {
            const i = cellUnder(e, rowKey);
            if (i === null) return;
            e.preventDefault();
            const mode = view[i] === brush ? 'erase' : 'paint';
            drag.current = { mode, key: newGesture(rowKey) };
            apply(i, mode, drag.current.key);
          }}
          onPointerMove={(e) => {
            if (!drag.current || !e.buttons) return;
            const i = cellUnder(e, rowKey);
            if (i !== null) apply(i, drag.current.mode, drag.current.key);
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          {view.map((v, i) => (
            <div
              key={i}
              data-step={i}
              data-row={rowKey}
              className={cx('cell', i % 4 === 0 && 'beat', v > 0 && `on v${v}`, cur === i && 'now')}
              title={`Step ${i + 1}`}
            />
          ))}
        </div>
        {extra}
      </div>
    </Focus>
  );
}
