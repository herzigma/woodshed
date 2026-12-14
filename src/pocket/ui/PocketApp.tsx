import { useEffect } from 'react';
import { pocketEngine } from '../engine';
import { POCKET_DRUMS } from '../model';
import { pocketUi, usePocketUi } from '../store';
import { BeatMachine } from './Beat';
import { PocketFxPanel, PocketTransport, toggleRec } from './Controls';
import { PocketGuide } from './Guide';
import { FollowLights, PC_KEYS, StylusKeyboard, liftStylus, playKey } from './Keyboard';
import { PocketLayers } from './Layers';
import { showAbout } from '../../ui/TopBar';

/** Computer keys play the stylus keyboard (last key wins), 1-8 hit pads, R toggles recording. */
function usePocketKeys() {
  useEffect(() => {
    const held: number[] = [];
    const typing = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      if (!el) return false;
      return (el.tagName === 'INPUT' && (el as HTMLInputElement).type !== 'range' && (el as HTMLInputElement).type !== 'checkbox') || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT';
    };
    const down = (e: KeyboardEvent) => {
      if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k in PC_KEYS) {
        e.preventDefault();
        if (e.repeat) return;
        const idx = PC_KEYS[k];
        if (!held.includes(idx)) held.push(idx);
        playKey(idx);
      } else if (/^[1-8]$/.test(k) && !e.repeat) {
        void pocketEngine.hitDrum(POCKET_DRUMS[Number(k) - 1], pocketUi.get().drumBrush);
      } else if (k === 'r' && !e.repeat) {
        void toggleRec();
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!(k in PC_KEYS)) return;
      const idx = PC_KEYS[k];
      const at = held.indexOf(idx);
      if (at >= 0) held.splice(at, 1);
      if (held.length) playKey(held[held.length - 1]);
      else liftStylus();
    };
    const blur = () => {
      held.length = 0;
      liftStylus();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      liftStylus();
    };
  }, []);
}

export function PocketApp() {
  usePocketKeys();
  const guideOpen = usePocketUi((u) => u.guideOpen);
  return (
    <div className={`main pocket-main ${guideOpen ? '' : 'no-guide'}`}>
      <div className="work">
        <PocketTransport />
        <StylusKeyboard />
        <FollowLights />
        <PocketLayers />
        <BeatMachine />
        <PocketFxPanel />
        <footer className="credits">
          Stylus mode is inspired by the pocket stylus synths of the late 1960s and their beat-making descendants. It is
          not affiliated with or endorsed by any maker of those instruments. All of its sounds are synthesized in your
          browser.{' '}
          <button className="linkish" onClick={() => showAbout()}>
            Why I built this
          </button>
        </footer>
      </div>
      <PocketGuide />
    </div>
  );
}
