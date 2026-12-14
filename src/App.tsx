import { useEffect, useRef } from 'react';
import { engine } from './audio/engine';
import { songStore, uiStore, useUi } from './state/store';
import { pocketEngine } from './pocket/engine';
import { openedFromShare, pocketStore } from './pocket/store';
import { togglePocketPlay } from './pocket/ui/Controls';
import { PocketApp } from './pocket/ui/PocketApp';
import { BassSection } from './ui/BassSection';
import { ChordSection } from './ui/ChordSection';
import { cx } from './ui/common';
import { DrumSection } from './ui/DrumSection';
import { Guide } from './ui/Guide';
import { Practice } from './ui/Practice';
import { leavePractice } from './practice/session';
import { Layers } from './ui/Layers';
import { MelodySection } from './ui/MelodySection';
import { DeviceNotice, Toast, TopBar, Welcome, showAbout } from './ui/TopBar';
import { TransportBar } from './ui/TransportBar';
import { VibeSection } from './ui/VibeSection';

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range';
      if (typing || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return;
      const mod = e.ctrlKey || e.metaKey;
      const stylus = uiStore.get().mode === 'stylus';
      const store = stylus ? pocketStore : songStore;
      if (e.code === 'Space' && !mod) {
        e.preventDefault();
        if (stylus) void togglePocketPlay();
        else void engine.toggle();
      } else if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        store.redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

// A Stylus share link opens straight into Stylus mode.
if (openedFromShare) uiStore.set({ mode: 'stylus', welcomed: true });

export default function App() {
  const mode = useUi((u) => u.mode);
  const lastMode = useRef(mode);
  useShortcuts();
  useEffect(() => {
    // A share link loads once; drop it from the address bar so reloads keep local edits.
    if (location.hash.startsWith('#s=') || location.hash.startsWith('#p=')) history.replaceState(null, '', location.pathname);
  }, []);
  useEffect(() => {
    // Stylus mode drives the shared transport with its own sequencer.
    if (mode === 'stylus') pocketEngine.activate();
    else pocketEngine.deactivate();
    // Leaving Practice gives you your own beat back.
    if (mode !== 'practice') leavePractice();
    // Each mode is its own page: open it at the top, where its first step is.
    if (lastMode.current !== mode) window.scrollTo(0, 0);
    lastMode.current = mode;
  }, [mode]);
  if (mode === 'stylus') {
    return (
      <div className="app stylus">
        <TopBar />
        <DeviceNotice />
        <PocketApp />
        <Welcome />
        <Toast />
      </div>
    );
  }
  return (
    <div className={cx('app', mode)}>
      <TopBar />
      <DeviceNotice />
      <div className="main">
        <div className="work">
          <TransportBar />
          <Layers />
          <DrumSection />
          <ChordSection />
          <BassSection />
          <MelodySection />
          <VibeSection />
          {mode === 'learn' && <div className="more-soon">More layers unlock as you go.</div>}
          <footer className="credits">
            Woodshed is free and open source. Keys, horns and pads are synthesized in your browser; the
            recorded jazz kit and upright bass come from public-domain (CC0) libraries by Versilian
            Studios, Karoryfer Samples and Dan Smolken.{' '}
            <button className="linkish" onClick={() => showAbout()}>
              Why I built this
            </button>
          </footer>
        </div>
        {mode === 'learn' && <Guide />}
        {mode === 'practice' && <Practice />}
      </div>
      <Welcome />
      <Toast />
    </div>
  );
}
