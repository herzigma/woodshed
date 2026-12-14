// State for the Stylus mode: the pocket song (undo/redo, autosave, share
// links) and its UI state. Same pattern as the main song store.

import { useSyncExternalStore } from 'react';
import { Store } from '../state/store';
import { type PocketSong, normalizePocket } from './model';
import { POCKET_STARTERS } from './presets';

const LS_SONG = 'woodshed.pocket.v1';
const LS_UI = 'woodshed.pocketui.v1';
export const SHARE_PREFIX = '#p=';

class PocketStore extends Store<PocketSong> {
  private past: PocketSong[] = [];
  private future: PocketSong[] = [];
  private lastKey = '';
  private lastTime = 0;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;

  /**
   * Apply a change. Changes sharing a `coalesce` key within a second become one
   * undo step; keys starting with "take:" always merge (a whole recording pass
   * is one undo step, however long it runs).
   */
  update = (fn: (s: PocketSong) => PocketSong, coalesce?: string) => {
    const next = fn(this.state);
    if (next === this.state) return;
    const now = performance.now();
    const merge =
      !!coalesce && coalesce === this.lastKey && (coalesce.startsWith('take:') || now - this.lastTime < 1000);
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

  replace = (song: PocketSong) => this.update(() => normalizePocket(song));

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

export function decodeShare(hash: string): unknown {
  return JSON.parse(decodeURIComponent(escape(atob(hash.replace(/-/g, '+').replace(/_/g, '/')))));
}

/** A share link in the address bar (#p=...) means the app should open in Stylus mode. */
export const openedFromShare = typeof location !== 'undefined' && location.hash.startsWith(SHARE_PREFIX);

function loadPocket(): PocketSong {
  try {
    if (openedFromShare) return normalizePocket(decodeShare(location.hash.slice(SHARE_PREFIX.length)));
  } catch {
    /* bad share link: fall through */
  }
  try {
    const raw = localStorage.getItem(LS_SONG);
    if (raw) return normalizePocket(JSON.parse(raw));
  } catch {
    /* ignore */
  }
  return normalizePocket(POCKET_STARTERS[0].song);
}

export const pocketStore = new PocketStore(loadPocket());
export const updatePocket = pocketStore.update;

// ---------------------------------------------------------------------------
// UI state

export interface PocketUi {
  armed: number; // which layer the stylus plays into (0..2)
  rec: boolean; // record what you play while the loop runs
  safeKeys: boolean; // out-of-scale keys snap to the nearest safe note
  metronome: boolean; // click while recording
  drumBrush: 1 | 2 | 3;
  editBar: number | null; // beat grid: null = all bars linked
  quantize: 1 | 2 | 4; // recorded notes snap to 16ths, 8ths or quarters
  guideStep: number;
  guideOpen: boolean;
  riff: string | null; // practicing a "follow the lights" riff
  riffPos: number;
}

function loadUi(): PocketUi {
  const base: PocketUi = {
    armed: 1,
    rec: false,
    safeKeys: true,
    metronome: true,
    drumBrush: 2,
    editBar: null,
    quantize: 2,
    guideStep: 0,
    guideOpen: true,
    riff: null,
    riffPos: 0,
  };
  try {
    const raw = localStorage.getItem(LS_UI);
    if (raw) return { ...base, ...JSON.parse(raw), rec: false, riff: null, riffPos: 0 };
  } catch {
    /* ignore */
  }
  return base;
}

class PocketUiStore extends Store<PocketUi> {
  set = (patch: Partial<PocketUi> | ((s: PocketUi) => Partial<PocketUi>)) => {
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

export const pocketUi = new PocketUiStore(loadUi());

// ---------------------------------------------------------------------------
// Live state: which keys are lit, which layers just played (not persisted).

export interface PocketLive {
  /** Keyboard index under the stylus, or -1. */
  touching: number;
  /** Keys lit by playback, by keyboard index. */
  lit: Set<number>;
  hits: number[]; // per layer: 0..2 tracks, 3 = beat
  drumHit: Record<string, number>;
}

class LiveStore extends Store<PocketLive> {
  set = (patch: Partial<PocketLive>) => {
    this.state = { ...this.state, ...patch };
    this.emit();
  };
}

export const pocketLive = new LiveStore({ touching: -1, lit: new Set(), hits: [0, 0, 0, 0], drumHit: {} });

export function usePocket<T>(sel: (s: PocketSong) => T): T {
  return useSyncExternalStore(pocketStore.subscribe, () => sel(pocketStore.get()));
}
export function usePocketUi<T>(sel: (s: PocketUi) => T): T {
  return useSyncExternalStore(pocketUi.subscribe, () => sel(pocketUi.get()));
}
export function usePocketLive<T>(sel: (s: PocketLive) => T): T {
  return useSyncExternalStore(pocketLive.subscribe, () => sel(pocketLive.get()));
}

export function encodePocket(song: PocketSong): string {
  const json = JSON.stringify(song);
  return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
