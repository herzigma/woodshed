import { type ReactNode, useId } from 'react';
import { useFocus } from '../lessons/progress';

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ');
}

/** Render **bold** and *italic* markup from lesson text. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('**') ? (
          <strong key={i}>{p.slice(2, -2)}</strong>
        ) : p.length > 2 && p.startsWith('*') && p.endsWith('*') ? (
          <em key={i}>{p.slice(1, -1)}</em>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export function Section({
  id,
  title,
  accent,
  subtitle,
  right,
  children,
}: {
  id: string;
  title: string;
  accent: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="section" id={`sec-${id}`} style={{ ['--accent' as string]: accent }}>
      <header className="section-head">
        <div className="section-title">
          <span className="dot" />
          <h2>{title}</h2>
          {subtitle && <span className="section-sub">{subtitle}</span>}
        </div>
        <div className="section-tools">{right}</div>
      </header>
      {children}
    </section>
  );
}

/** Wrapper that pulses when the current lesson step points at it. */
export function Focus({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  const on = useFocus(id);
  return (
    <div className={cx('focus-wrap', on && 'pulse', className)} data-focus={id}>
      {children}
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  hint,
  focusId,
  wide,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  hint?: string;
  focusId?: string;
  wide?: boolean;
}) {
  const id = useId();
  const pulse = useFocus(focusId ?? '__none__');
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className={cx('slider', pulse && 'pulse', wide && 'wide')} title={hint} data-focus={focusId}>
      <div className="slider-top">
        <label htmlFor={id}>{label}</label>
        <span className="slider-val">{format ? format(value) : value}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ['--pct' as string]: `${pct}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint && wide && <div className="slider-hint">{hint}</div>}
    </div>
  );
}

export function Seg<T extends string | number>({
  options,
  value,
  onChange,
  small,
  title,
}: {
  options: { value: T; label: ReactNode; title?: string }[];
  value: T;
  onChange: (v: T) => void;
  small?: boolean;
  title?: string;
}) {
  return (
    <div className={cx('seg', small && 'small')} role="radiogroup" title={title}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          role="radio"
          aria-checked={o.value === value}
          className={cx(o.value === value && 'on')}
          title={o.title}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Select<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label?: string;
}) {
  return (
    <label className="select">
      {label && <span>{label}</span>}
      <select
        value={String(value)}
        onChange={(e) => {
          const o = options.find((x) => String(x.value) === e.target.value);
          if (o) onChange(o.value);
        }}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Btn({
  children,
  onClick,
  title,
  kind,
  disabled,
  active,
}: {
  children: ReactNode;
  onClick?: () => void;
  title?: string;
  kind?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button className={cx('btn', kind, active && 'active')} onClick={onClick} title={title} disabled={disabled}>
      {children}
    </button>
  );
}

/** Find the [data-step] cell under the pointer (for drag-painting). */
export function cellUnder(e: { clientX: number; clientY: number }, rowKey: string): number | null {
  const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
  const cell = el?.closest('[data-step]') as HTMLElement | null;
  if (!cell || cell.dataset.row !== rowKey) return null;
  return Number(cell.dataset.step);
}

let gesture = 0;
/** A coalesce key so one drag gesture = one undo step. */
export function newGesture(prefix: string) {
  gesture++;
  return `${prefix}-${gesture}`;
}
