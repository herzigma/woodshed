// "Follow the lights" practice riffs: the keyboard lights the next key, you
// touch it, it moves on. Public-domain tunes and originals only.
// Notes are keyboard MIDI (A2 = 45 is the bottom key); `len` is in 16th notes.

export interface Riff {
  id: string;
  name: string;
  credit: string;
  bpm: number;
  notes: { midi: number; len: number }[];
}

const R = (s: string): Riff['notes'] =>
  s
    .trim()
    .split(/\s+/)
    .map((tok) => {
      const [m, l] = tok.split(':');
      return { midi: Number(m), len: Number(l ?? 2) };
    });

export const RIFFS: Riff[] = [
  {
    id: 'twinkle',
    name: 'Twinkle, Twinkle',
    credit: 'Traditional',
    bpm: 100,
    notes: R('48:4 48:4 55:4 55:4 57:4 57:4 55:8 53:4 53:4 52:4 52:4 50:4 50:4 48:8'),
  },
  {
    id: 'ode',
    name: 'Ode to Joy',
    credit: 'Beethoven, 1824',
    bpm: 110,
    notes: R('52:4 52:4 53:4 55:4 55:4 53:4 52:4 50:4 48:4 48:4 50:4 52:4 52:6 50:2 50:8'),
  },
  {
    id: 'frere',
    name: 'Frère Jacques',
    credit: 'Traditional',
    bpm: 110,
    notes: R('53:4 55:4 57:4 53:4 53:4 55:4 57:4 53:4 57:4 58:4 60:8 57:4 58:4 60:8'),
  },
  {
    id: 'mountain',
    name: 'Mountain King',
    credit: 'Grieg, 1875',
    bpm: 124,
    notes: R('45 47 48 50 52 48 52:4 51 47 51:4 50 46 50:4 45 47 48 50 52 48 52 57 55 52 48 52 55:8'),
  },
  {
    id: 'robot',
    name: 'Robot Picnic riff',
    credit: 'Woodshed original',
    bpm: 116,
    notes: R('57:1 60:1 62:2 60:1 57:2 55:1 57:3 57:1 60:1 64:2 62:1 60:1 57:1 55:2 52:4'),
  },
];
