import './audio/context';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import * as Tone from 'tone';
import './index.css';
import App from './App.tsx';
import { engine } from './audio/engine';
import * as voices from './audio/voices';
import { bank } from './audio/samples';
import { songStore, playStore, uiStore } from './state/store';
import { pocketEngine } from './pocket/engine';
import { pocketStore, pocketUi, pocketLive } from './pocket/store';
import * as practice from './practice/session';

if (import.meta.env.DEV) {
  // Handy for poking at the engine from the browser console.
  Object.assign(window, { __ws: { engine, Tone, songStore, playStore, uiStore, voices, bank, pocketEngine, pocketStore, pocketUi, pocketLive, practice } });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
