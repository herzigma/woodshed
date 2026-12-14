import { beforeAll, describe, expect, it, vi } from 'vitest';

/** In-memory stand-in for the browser's localStorage. */
class MemoryStorage {
  private m = new Map<string, string>();
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => void this.m.set(k, String(v));
  removeItem = (k: string) => void this.m.delete(k);
}

const ls = new MemoryStorage();
let session: typeof import('./session');
let store: typeof import('../state/store');

beforeAll(async () => {
  vi.stubGlobal('localStorage', ls);
  vi.useFakeTimers();
  store = await import('../state/store');
  session = await import('./session');
});

const saved = (key: string) => JSON.parse(ls.getItem(key) ?? 'null');

describe('setting your own beat aside while you drill', () => {
  it('swaps your beat out for the drill, and back when you leave', () => {
    store.songStore.replace({ ...store.songStore.get(), name: 'Mine', bpm: 77 });
    vi.runAllTimers();
    session.startDrill('bb-push', null);
    expect(store.songStore.get().name).toBe('Practice');
    expect(saved('woodshed.stash.v1').name).toBe('Mine');

    session.leavePractice();
    expect(store.songStore.get()).toMatchObject({ name: 'Mine', bpm: 77 });
  });

  it('has your beat saved before it drops the set-aside copy (a reload right after leaving lost it once)', () => {
    session.startDrill('bb-push', null);
    vi.runAllTimers(); // the drill's song is saved over yours
    expect(saved('woodshed.song.v1').name).toBe('Practice');

    session.leavePractice(); // no timers run after this: as if the page reloads at once
    expect(saved('woodshed.song.v1')).toMatchObject({ name: 'Mine', bpm: 77 });
    expect(ls.getItem('woodshed.stash.v1')).toBeNull();
  });

  it('never overwrites a set-aside beat when hopping between drills', () => {
    session.startDrill('bb-push', null);
    session.startDrill('ch-second');
    session.startDrill('me-mary');
    expect(saved('woodshed.stash.v1').name).toBe('Mine');
    session.closeDrill();
    expect(store.songStore.get().name).toBe('Mine');
  });
});
