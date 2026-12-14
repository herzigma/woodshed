// A tiny external store: the song (with undo/redo + autosave) and UI state.
// React components read it through useSyncExternalStore; the audio engine
// reads it directly every step, so playback never waits on React.

import { useSyncExternalStore } from 'react';
import { type Song, normalizeSong } from '../music/song';
import { STARTERS } from '../music/presets';

type Listener = () => void;

const LS_SONG = 'woodshed.song.v1';
const LS_UI = 'woodshed.ui.v1';

export class Store<T> {
  protected listeners = new Set<Listener>();
  protected state: T;
  constructor(state: T) {
    this.state = state;
  }
  get = () => this.state;
  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  protected emit() {
    for (const l of this.listeners) l();
  }
}

class SongStore extends Store<Song> {
  private past: Song[] = [];
  private future: Song[] = [];
  private lastKey = '';
  private lastTime = 0;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;

  /**
   * Apply a change. Changes sharing a `coalesce` key within a second (e.g.
   * dragging a slider) become a single undo step.
   */
  update = (fn: (s: Song) => Song, coalesce?: string) => {
    const next = fn(this.state);
    if (next === this.state) return;
    const now = performance.now();
    const merge = coalesce && coalesce === this.lastKey && now - this.lastTime < 1000;
    if (!merge) {
      this.past.push(this.state);
      if (this.past.length > 300) this.past.shift();
    }
    this.lastKey = coalesce ?? '';
    this.lastTime = now;
    this.future = [];
    this.state = next;
    this.emit();
    this.scheduleSave();
  };

  /** Replace the whole song (load, preset). Still undoable. */
  replace = (song: Song) => this.update(() => normalizeSong(song));

  undo = () => {
    const prev = this.past.pop();
    if (!prev) return;
    this.future.push(this.state);
    this.state = prev;
    this.lastKey = '';
    this.emit();
    this.scheduleSave();
  };

  redo = () => {
    const next = this.future.pop();
    if (!next) return;
    this.past.push(this.state);
    this.state = next;
    this.lastKey = '';
    this.emit();
    this.scheduleSave();
  };

  canUndo = () => this.past.length > 0;
  canRedo = () => this.future.length > 0;

  /** Save right now instead of in 400 ms (before deleting another copy of the song). */
  saveNow = () => {
    clearTimeout(this.saveTimer);
    localStorage.setItem(LS_SONG, JSON.stringify(this.state));
  };

  private scheduleSave() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(LS_SONG, JSON.stringify(this.state));
      } catch {
        /* storage full or blocked: not fatal */
      }
    }, 400);
  }
}

function loadSong(): Song {
  try {
    const hash = location.hash.startsWith('#s=') ? location.hash.slice(3) : '';
    if (hash) return normalizeSong(JSON.parse(decodeURIComponent(escape(atob(hash.replace(/-/g, '+').replace(/_/g, '/'))))));
  } catch {
    /* bad share link: fall through */
  }
  try {
    const raw = localStorage.getItem(LS_SONG);
    if (raw) return normalizeSong(JSON.parse(raw));
  } catch {
    /* ignore */
  }
  return normalizeSong(STARTERS[0].song);
}

export const songStore = new SongStore(loadSong());

// ---------------------------------------------------------------------------
// UI state

export type AppMode = 'learn' | 'practice' | 'studio' | 'stylus';

export interface UiState {
  mode: AppMode;
  lesson: number; // index into LESSONS
  lessonStep: number;
  completed: string[]; // lesson ids
  /** Which bar the step lanes edit; null = all bars at once (linked). */
  editBar: number | null;
  drumBrush: 1 | 2 | 3;
  bassBrush: import('../music/song').BassDeg;
  chordBrush: number;
  melodyLen: number;
  showAllNotes: boolean;
  advanced: boolean; // show detail controls (mixer, nudge, etc.)
  welcomed: boolean;
  /** The phone/tablet "best on a computer" notice was dismissed. */
  deviceNoticeDismissed: boolean;
}

function loadUi(): UiState {
  const base: UiState = {
    mode: 'learn',
    lesson: 0,
    lessonStep: 0,
    completed: [],
    editBar: null,
    drumBrush: 2,
    bassBrush: 'R',
    chordBrush: 3,
    melodyLen: 2,
    showAllNotes: false,
    advanced: false,
    welcomed: false,
    deviceNoticeDismissed: false,
  };
  try {
    const raw = localStorage.getItem(LS_UI);
    if (raw) return { ...base, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return base;
}

class UiStore extends Store<UiState> {
  set = (patch: Partial<UiState> | ((s: UiState) => Partial<UiState>)) => {
    const p = typeof patch === 'function' ? patch(this.state) : patch;
    this.state = { ...this.state, ...p };
    this.emit();
    try {
      localStorage.setItem(LS_UI, JSON.stringify(this.state));
    } catch {
      /* ignore */
    }
  };
}

export const uiStore = new UiStore(loadUi());

// ---------------------------------------------------------------------------
// Playback state (separate so the playhead doesn't re-render the world).

export type LayerHits = { drums: number; bass: number; keys: number; lead: number };

export interface PlayState {
  playing: boolean;
  /** Counters bumped each time a layer plays, to flash its card. */
  hits: LayerHits;
  step: number; // -1 when stopped
  audioReady: boolean;
  recording: boolean;
}

class PlayStore extends Store<PlayState> {
  set = (patch: Partial<PlayState>) => {
    this.state = { ...this.state, ...patch };
    this.emit();
  };
}

export const playStore = new PlayStore({
  playing: false,
  step: -1,
  audioReady: false,
  recording: false,
  hits: { drums: 0, bass: 0, keys: 0, lead: 0 },
});

// ---------------------------------------------------------------------------
// Hooks

export function useSong<T>(sel: (s: Song) => T): T {
  return useSyncExternalStore(songStore.subscribe, () => sel(songStore.get()));
}
export function useUi<T>(sel: (s: UiState) => T): T {
  return useSyncExternalStore(uiStore.subscribe, () => sel(uiStore.get()));
}
export function usePlay<T>(sel: (s: PlayState) => T): T {
  return useSyncExternalStore(playStore.subscribe, () => sel(playStore.get()));
}

export const updateSong = songStore.update;

export function encodeShare(song: Song): string {
  const json = JSON.stringify(song);
  return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
