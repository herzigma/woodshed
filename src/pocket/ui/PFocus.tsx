import type { ReactNode } from 'react';
import { cx } from '../../ui/common';
import { GUIDE, usePocketEvents } from '../guide';
import { usePocket, usePocketUi } from '../store';

/** Is the current guide step satisfied? */
export function useGuideDone(): boolean {
  const stepIdx = usePocketUi((u) => u.guideStep);
  const song = usePocket((s) => s);
  const ev = usePocketEvents();
  const step = GUIDE[stepIdx];
  return !!step && step.check(song, ev);
}

/** Pulses while the open guide step points at it and isn't done yet. */
export function PFocus({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  const open = usePocketUi((u) => u.guideOpen);
  const stepIdx = usePocketUi((u) => u.guideStep);
  const done = useGuideDone();
  const on = open && !done && GUIDE[stepIdx]?.focus === id;
  return (
    <div className={cx('focus-wrap', on && 'pulse', className)} data-focus={id}>
      {children}
    </div>
  );
}
