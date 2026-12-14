import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { engine } from '../audio/engine';
import { goToLesson, markEvent, useVisible } from '../lessons/progress';
import { STARTERS } from '../music/presets';
import { normalizeSong } from '../music/song';
import { encodeShare, songStore, uiStore, updateSong, usePlay, useSong, useUi } from '../state/store';
import { markPocket } from '../pocket/guide';
import { normalizePocket } from '../pocket/model';
import { PFocus } from '../pocket/ui/PFocus';
import { POCKET_STARTERS } from '../pocket/presets';
import { SHARE_PREFIX, encodePocket, pocketStore, updatePocket, usePocket } from '../pocket/store';
import { Btn, Focus, Seg, cx } from './common';

// --- toast -----------------------------------------------------------------
let toastMsg = '';
const toastListeners = new Set<() => void>();
export function toast(msg: string) {
  toastMsg = msg;
  toastListeners.forEach((l) => l());
  window.setTimeout(() => {
    if (toastMsg === msg) {
      toastMsg = '';
      toastListeners.forEach((l) => l());
    }
  }, 2600);
}
export function Toast() {
  const msg = useSyncExternalStore(
    (l) => {
      toastListeners.add(l);
      return () => toastListeners.delete(l);
    },
    () => toastMsg,
  );
  return <div className={cx('toast', msg && 'show')} role="status">{msg}</div>;
}

/** Shown on phones and tablets only (by CSS): Woodshed is laid out for a computer. */
export function DeviceNotice() {
  const dismissed = useUi((u) => u.deviceNoticeDismissed);
  if (dismissed) return null;
  return (
    <div className="device-notice" role="note">
      <p>
        <strong>Best on a computer.</strong> Woodshed is made for a laptop or desktop. On a phone or tablet, the step
        grids are too small to use.
      </p>
      <Btn kind="ghost" onClick={() => uiStore.set({ deviceNoticeDismissed: true })}>
        Got it
      </Btn>
    </div>
  );
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

const fileSafe = (s: string) => s.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'beat';

/** What the export menu works on: the main song, or a Stylus pocket. */
interface Doc {
  name: string;
  loopLabel: (loops: number) => string;
  json: () => unknown;
  shareUrl: () => string;
  open: (raw: unknown) => void;
  ext: string;
  mark: (e: string) => void;
}

function useDoc(): Doc {
  const mode = useUi((u) => u.mode);
  const name = useSong((s) => s.name);
  const pname = usePocket((s) => s.name);
  const pbars = usePocket((s) => s.bars);
  if (mode === 'stylus') {
    return {
      name: pname,
      loopLabel: (n) => `${n} loop${n > 1 ? 's' : ''} (${n * pbars} bar${n * pbars > 1 ? 's' : ''})`,
      json: () => ({ kind: 'woodshed-pocket', ...pocketStore.get() }),
      shareUrl: () => `${location.origin}${location.pathname}${SHARE_PREFIX}${encodePocket(pocketStore.get())}`,
      open: (raw) => pocketStore.replace(normalizePocket(raw)),
      ext: 'pocket.json',
      mark: (e) => markPocket(e),
    };
  }
  return {
    name,
    loopLabel: (n) => `${n} loop${n > 1 ? 's' : ''} (${n * 4} bars)`,
    json: () => songStore.get(),
    shareUrl: () => `${location.origin}${location.pathname}#s=${encodeShare(songStore.get())}`,
    open: (raw) => songStore.replace(normalizeSong(raw as Parameters<typeof normalizeSong>[0])),
    ext: 'woodshed.json',
    mark: (e) => markEvent(e),
  };
}

function ExportMenu() {
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const recording = usePlay((p) => p.recording);
  const doc = useDoc();
  const name = doc.name;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, [open]);

  const record = async (loops: number) => {
    setOpen(false);
    setProgress(0);
    try {
      const blob = await engine.recordWav(loops, setProgress);
      download(blob, `${fileSafe(name)}.wav`);
      doc.mark('export');
      toast('WAV saved to your downloads');
    } catch (err) {
      console.error(err);
      toast('Recording failed. See the console for details.');
    } finally {
      setProgress(null);
    }
  };

  const share = async () => {
    setOpen(false);
    const url = doc.shareUrl();
    try {
      await navigator.clipboard.writeText(url);
      toast('Share link copied. Anyone with it can open your beat.');
    } catch {
      window.prompt('Copy this link:', url);
    }
    doc.mark('share');
  };

  const saveFile = () => {
    setOpen(false);
    download(new Blob([JSON.stringify(doc.json(), null, 1)], { type: 'application/json' }), `${fileSafe(name)}.${doc.ext}`);
  };

  const openFile = () => {
    setOpen(false);
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return;
      try {
        doc.open(JSON.parse(await f.text()));
        toast(`Opened ${f.name}`);
      } catch {
        toast('That file could not be read as a Woodshed beat.');
      }
    };
    input.click();
  };

  return (
    <Focus id="export">
      <div className="menu-wrap" ref={ref}>
        <Btn kind="primary" onClick={() => setOpen((v) => !v)} disabled={recording} title="Export, share or save your beat">
          {progress !== null ? `● Recording ${Math.round(progress * 100)}%` : 'Export ▾'}
        </Btn>
        {open && (
          <div className="menu" role="menu">
            <div className="menu-label">Record a WAV (plays in real time)</div>
            {[1, 2, 4].map((n) => (
              <button key={n} onClick={() => void record(n)}>
                {doc.loopLabel(n)}
              </button>
            ))}
            <div className="menu-sep" />
            <button onClick={() => void share()}>Copy share link</button>
            <button onClick={saveFile}>Save beat file (.json)</button>
            <button onClick={openFile}>Open beat file…</button>
          </div>
        )}
      </div>
    </Focus>
  );
}

function Starters() {
  const visible = useVisible('starters');
  if (!visible) return null;
  return (
    <label className="select starters" title="Load a finished beat to study or remix (Ctrl+Z to go back)">
      <select
        value=""
        onChange={(e) => {
          const st = STARTERS.find((x) => x.id === e.target.value);
          if (st) {
            songStore.replace(st.song);
            toast(`Loaded "${st.name}". Ctrl+Z to go back.`);
          }
        }}
      >
        <option value="">Starter beats…</option>
        {STARTERS.map((s) => (
          <option key={s.id} value={s.id} title={s.blurb}>
            {s.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function PocketStarters() {
  return (
    <label className="select starters" title="Load a finished pocket to study or remix (Ctrl+Z to go back)">
      <select
        value=""
        onChange={(e) => {
          const st = POCKET_STARTERS.find((x) => x.id === e.target.value);
          if (st) {
            pocketStore.replace(st.song);
            toast(`Loaded "${st.name}". Ctrl+Z to go back.`);
          }
        }}
      >
        <option value="">Starter pockets…</option>
        {POCKET_STARTERS.map((s) => (
          <option key={s.id} value={s.id} title={s.blurb}>
            {s.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function TopBar() {
  const mode = useUi((u) => u.mode);
  const name = useSong((s) => s.name);
  const pname = usePocket((s) => s.name);
  useSong((s) => s); // re-render undo/redo state on any change
  usePocket((s) => s);
  const stylus = mode === 'stylus';
  const store = stylus ? pocketStore : songStore;
  return (
    <header className="topbar">
      <div className="brand">
        <span className="logo">Woodshed</span>
        <span className="tag">a beat machine that teaches</span>
      </div>
      <Seg
        value={mode}
        onChange={(m) => {
          uiStore.set({ mode: m });
          if (m === 'learn' && engine.overriding) engine.setOverride(null);
        }}
        options={[
          { value: 'learn', label: 'Learn', title: 'Guided lessons, one idea at a time' },
          { value: 'practice', label: 'Practice', title: 'Drills: hear a beat, rebuild it by ear' },
          { value: 'studio', label: 'Studio', title: 'Everything unlocked' },
          { value: 'stylus', label: 'Stylus', title: 'A pocket stylus synth and beat machine: play, loop, layer' },
        ]}
      />
      {mode === 'studio' && (
        <input
          className="song-name"
          value={name}
          aria-label="Beat name"
          onChange={(e) => updateSong((s) => ({ ...s, name: e.target.value }), 'name')}
        />
      )}
      {stylus && (
        <input
          className="song-name"
          value={pname}
          aria-label="Pocket name"
          onChange={(e) => updatePocket((s) => ({ ...s, name: e.target.value }), 'name')}
        />
      )}
      <div className="grow" />
      {stylus ? <PocketStarters /> : <Starters />}
      <Btn kind="ghost" title="Undo (Ctrl+Z)" onClick={store.undo} disabled={!store.canUndo()}>
        ↶
      </Btn>
      <Btn kind="ghost" title="Redo (Ctrl+Shift+Z)" onClick={store.redo} disabled={!store.canRedo()}>
        ↷
      </Btn>
      {stylus ? (
        <PFocus id="export">
          <ExportMenu />
        </PFocus>
      ) : (
        <ExportMenu />
      )}
    </header>
  );
}

// --- welcome / about ---------------------------------------------------------
// The welcome card shows once; "Why I built this" in the footer brings it back.
let aboutOpen = false;
const aboutListeners = new Set<() => void>();
export function showAbout(open = true) {
  aboutOpen = open;
  aboutListeners.forEach((l) => l());
}

const SLOWES_COMB = `https://www.youtube.com/results?search_query=${encodeURIComponent("Digable Planets Slowe's Comb")}`;

export function Welcome() {
  const welcomed = useUi((u) => u.welcomed);
  const about = useSyncExternalStore(
    (l) => {
      aboutListeners.add(l);
      return () => aboutListeners.delete(l);
    },
    () => aboutOpen,
  );
  const reopened = welcomed && about;
  const backRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!reopened) return;
    // Focus without scrolling, so a small screen opens at the top of the story.
    backRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') showAbout(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reopened]);
  if (welcomed && !about) return null;
  return (
    <div
      className="welcome"
      role="dialog"
      aria-modal
      aria-label={reopened ? 'About Woodshed' : 'Welcome'}
      onClick={(e) => {
        if (reopened && e.target === e.currentTarget) showAbout(false);
      }}
    >
      <div className="welcome-card">
        <div className="logo big">Woodshed</div>
        <p className="lede">
          <em>Woodshedding</em>: jazz slang for going off alone to practice until you get it.
        </p>
        <div className="welcome-cols">
          <section className="welcome-story" aria-labelledby="why-title">
            <h2 id="why-title">Why I built this</h2>
            <p>
              One night, driving home at 10:30, I had Digable Planets'{' '}
              <a href={SLOWES_COMB} target="_blank" rel="noopener noreferrer">
                "Slowe's Comb"
              </a>{' '}
              on: the brass fanfare that opens <em>Blowout Comb</em> (1994), some record crackle, then the drums kick
              in. I wanted to make something that sounds like that.
            </p>
            <p>
              Small problem: I'm not a musician. I played piano (badly) as a kid, and these days I play a little
              ukulele. That's the whole résumé.
            </p>
            <p>And the tools out there didn't help:</p>
            <ul>
              <li>Full-power music software is too complicated.</li>
              <li>Toy software sounds bad.</li>
              <li>Nothing has training wheels.</li>
            </ul>
            <p>
              So I built the thing I wanted: real sounds (recorded jazz drums and upright bass, warm keys, a little
              dust) with training wheels you can take off when you're ready.
            </p>
            <p>
              Then I finished all eight lessons and realized I still didn't really know what I was doing. (I know, I
              know.) So now there are drills, too.
            </p>
            <p>I wanted something that would let me make music I'd be proud of. I hope it does that for you.</p>
            <p className="sig">Josh</p>
          </section>
          <section className="welcome-main" aria-labelledby="inside-title">
            <h2 id="inside-title">What's inside</h2>
            <p>
              Learn to make layered, jazzy, boom-bap beats, the dusty early-'90s sound. Every sound is built in,
              nothing can sound "wrong", and a guide walks you through one idea at a time.
            </p>
            <ul className="welcome-list">
              <li>
                <strong>Learn</strong>: 8 short lessons. You will build a full beat from silence.
              </li>
              <li>
                <strong>Practice</strong>: drills for every lesson. Hear a beat, some from classic records, and rebuild
                it by ear, with hints when you're stuck.
              </li>
              <li>
                <strong>Studio</strong>: everything unlocked, with starter beats to take apart.
              </li>
              <li>
                <strong>Stylus</strong>: a pocket stylus synth and beat machine. Play it like a toy, loop it like a pro.
              </li>
            </ul>
            <div className="welcome-actions">
              {reopened ? (
                <button ref={backRef} className="btn primary big" onClick={() => showAbout(false)}>
                  Back to it
                </button>
              ) : (
                <>
                  <button
                    className="btn primary big"
                    onClick={async () => {
                      uiStore.set({ welcomed: true, mode: 'learn' });
                      goToLesson(0);
                      await engine.ensure();
                    }}
                  >
                    Start learning
                  </button>
                  <button
                    className="btn ghost big"
                    onClick={async () => {
                      uiStore.set({ welcomed: true, mode: 'studio' });
                      await engine.ensure();
                    }}
                  >
                    Go to the Studio
                  </button>
                  <button
                    className="btn ghost big"
                    onClick={async () => {
                      uiStore.set({ welcomed: true, mode: 'stylus' });
                      await engine.ensure();
                    }}
                  >
                    Play the Stylus
                  </button>
                </>
              )}
            </div>
            <p className="fine">
              Headphones or decent speakers recommended: the bass lives below what laptop speakers can play.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
