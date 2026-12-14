import { useVisible } from '../lessons/progress';
import type { Fx } from '../music/song';
import { updateSong, useSong, useUi } from '../state/store';
import { Section, Slider } from './common';

const MACROS: { id: keyof Fx; label: string; hint: string }[] = [
  { id: 'dust', label: 'Dust', hint: 'Vinyl crackle, a softer top end and 12-bit crunch. Sounds like it came off a record.' },
  { id: 'warmth', label: 'Warmth', hint: 'Tape saturation and a warmer tilt. Glues everything together.' },
  { id: 'wobble', label: 'Wobble', hint: 'Warped-tape wow and flutter on the music (not the drums).' },
  { id: 'punch', label: 'Punch', hint: 'Squeezes the drums and makes the music duck under each kick.' },
  { id: 'space', label: 'Space', hint: 'Puts the band in a room. A little goes a long way.' },
];

export function VibeSection() {
  const visible = useVisible('vibe');
  const fx = useSong((s) => s.fx);
  const humanize = useSong((s) => s.humanize);
  const nudge = useSong((s) => s.nudge);
  const studio = useUi((u) => u.mode === 'studio');
  if (!visible) return null;
  return (
    <Section id="vibe" title="Vibe" accent="var(--vibe)" subtitle="the record feel">
      <div className="macros">
        {MACROS.map((m) => (
          <Slider
            key={m.id}
            wide
            label={m.label}
            value={Math.round(fx[m.id] * 100)}
            min={0}
            max={100}
            onChange={(v) => updateSong((s) => ({ ...s, fx: { ...s.fx, [m.id]: v / 100 } }), `fx-${m.id}`)}
            format={(v) => `${v}`}
            hint={m.hint}
            focusId={`fx-${m.id}`}
          />
        ))}
      </div>
      {studio && (
        <div className="macros feel">
          <Slider
            wide
            label="Human feel"
            value={Math.round(humanize * 100)}
            min={0}
            max={100}
            onChange={(v) => updateSong((s) => ({ ...s, humanize: v / 100 }), 'humanize')}
            hint="Tiny random changes in timing and loudness, like a real player."
          />
          <Slider
            wide
            label="Lazy snare"
            value={nudge.snare}
            min={-20}
            max={40}
            onChange={(v) => updateSong((s) => ({ ...s, nudge: { ...s.nudge, snare: v } }), 'nudge-snare')}
            format={(v) => `${v > 0 ? '+' : ''}${v} ms`}
            hint="Drag the snare a few milliseconds late for a laid-back, behind-the-beat pocket."
          />
          <Slider
            wide
            label="Hat push"
            value={nudge.hat}
            min={-20}
            max={30}
            onChange={(v) => updateSong((s) => ({ ...s, nudge: { ...s.nudge, hat: v, ohat: v } }), 'nudge-hat')}
            format={(v) => `${v > 0 ? '+' : ''}${v} ms`}
            hint="Move the hats early (pushing) or late (dragging) against the kick and snare."
          />
        </div>
      )}
    </Section>
  );
}
