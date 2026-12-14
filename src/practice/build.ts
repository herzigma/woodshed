// Shared pieces for writing drills: the Drill type and small builders.

import { type Part } from './check';
import { type DrumId, type MelodyNote, type Song, type Vel, blankSong, emptyDrums, normalizeSong, pat } from '../music/song';

export interface SongRef {
  artist: string;
  title: string;
  year: number;
  /** Where to listen, and what to listen for. */
  note: string;
}

export interface Drill {
  id: string;
  /** Lesson id, or 'mixed' for the exercises after the course. */
  lesson: string;
  title: string;
  brief: string;
  ref?: SongRef;
  /** What you start with. */
  setup: () => Song;
  /** The answer: the setup with the parts filled in. */
  target: (setup: Song) => Song;
  /** What gets compared. */
  parts: Part[];
  /** Hand-written hints, given before the automatic ones. */
  hints?: string[];
  /** Shown once you've got it: what the drill was about. */
  takeaway: string;
  /** A UI element to pulse while working (same ids as the lessons). */
  focus?: string;
}

export type Lanes = Partial<Record<DrumId, string>>;

export function kit(lanes: Lanes): Record<DrumId, Vel[]> {
  const d = emptyDrums();
  for (const [id, p] of Object.entries(lanes)) d[id as DrumId] = pat(p!);
  return d;
}

/** A drill song: drums only unless told otherwise. */
export function practiceSong(patch: Partial<Song> = {}): Song {
  return normalizeSong({ ...blankSong(), name: 'Practice', comp: pat('.'), ...patch });
}

export const setDrums = (s: Song, lanes: Lanes): Song => ({ ...s, drums: { ...s.drums, ...kit(lanes) } });
export const n = (step: number, semi: number, len = 2, v: 1 | 2 | 3 = 2): MelodyNote => ({ step, semi, len, v });
export const drumParts = (...ids: DrumId[]): Part[] => ids.map((id) => ({ kind: 'drum', id }));
