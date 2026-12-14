// Sounds for the Stylus mode.
//
// The stylus synth is a single, always-running oscillator per layer (like the
// real thing: touching a key just connects a different resistor to it). Moving
// the stylus to another key jumps the pitch with no glide; lifting it closes
// the gate with a short fade. The late-60s original was a relaxation
// oscillator (a narrow pulse); later models used a 555 timer (a square).
// Vibrato is a free-running ~7 Hz LFO that eases in over about half a second.
// A small-speaker EQ follows, scaled so low notes keep their fundamental.
//
// The pocket drums are synthesized analog-machine style (sine-sweep kick,
// noise snare, six-square metallic hats and cowbell) to sit with it.

import * as Tone from 'tone';
import { chain, cleanup, filter, gain, noiseSrc, osc, perc } from '../audio/voices';
import { mtof } from '../music/theory';
import type { PocketDrum, StylusSound } from './model';

type Ctx = Tone.BaseContext;

// --- Waveforms -----------------------------------------------------------------

/** Fourier series of a pulse wave with duty `d`, edges rounded by an RC-style rolloff. */
function pulseWave(ctx: Ctx, d: number, soften: number, harmonics = 64, extra?: (n: number) => number): PeriodicWave {
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  for (let n = 1; n <= harmonics; n++) {
    const a = ((2 / (n * Math.PI)) * Math.sin(n * Math.PI * d)) / (1 + (n / soften) ** 2);
    // A cosine series keeps the pulse centered; sign doesn't matter to the ear.
    real[n] = a + (extra ? extra(n) : 0);
  }
  return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
}

const waves = new WeakMap<object, Record<StylusSound, PeriodicWave>>();
function wavesFor(ctx: Ctx): Record<StylusSound, PeriodicWave> {
  const key = ctx.rawContext as unknown as object;
  let w = waves.get(key);
  if (!w) {
    w = {
      // A ~10% pulse: the thin, nasal buzz of the relaxation-oscillator original.
      vintage: pulseWave(ctx, 0.1, 28),
      // A square with slightly softened corners: the 555-timer models.
      square: pulseWave(ctx, 0.5, 24),
      // A square with its upper harmonics rolled off, like the filtered line out.
      mellow: pulseWave(ctx, 0.5, 6),
      // Mostly fundamental plus a whisper of 2nd and 3rd: soft, whistly.
      whistle: pulseWave(ctx, 0.5, 1.6, 8, (n) => (n === 2 ? 0.06 : 0)),
    };
    waves.set(key, w);
  }
  return w;
}

interface SoundShape {
  hp: number; // small-speaker low cut
  peakF: number;
  peakGain: number;
  peakQ: number;
  lp: number;
  level: number; // loudness match between sounds
  click: number; // stylus contact noise
}

/** Calibrated (K-weighted, at Mid range) so every sound plays at about the same loudness. */
const SHAPES: Record<StylusSound, SoundShape> = {
  vintage: { hp: 240, peakF: 1400, peakGain: 4, peakQ: 1, lp: 4300, level: 0.7, click: 0.04 },
  square: { hp: 170, peakF: 1000, peakGain: 2.5, peakQ: 0.9, lp: 5000, level: 0.22, click: 0.04 },
  mellow: { hp: 40, peakF: 420, peakGain: 1.5, peakQ: 0.8, lp: 1200, level: 0.3, click: 0.02 },
  whistle: { hp: 200, peakF: 2000, peakGain: 1, peakQ: 0.8, lp: 3600, level: 0.31, click: 0.02 },
};

const VIBRATO_HZ = 7;
const VIBRATO_CENTS = 38;

/**
 * One stylus, always running. `on` while already on just moves the pitch
 * (a slide); `off` lifts the stylus.
 */
export class StylusVoice {
  private ctx: Ctx;
  private osc: OscillatorNode;
  private lfo: OscillatorNode;
  private vib: GainNode;
  private hp: BiquadFilterNode;
  private hp2: BiquadFilterNode;
  private peak: BiquadFilterNode;
  private lp: BiquadFilterNode;
  private gate: GainNode;
  private level: GainNode;
  private clickIn: GainNode;
  private sound: StylusSound | null = null;
  private vibOn: boolean | null = null;
  /** Pitch currently held (schedule time), -1 when lifted. */
  held = -1;

  constructor(ctx: Ctx, out: AudioNode) {
    this.ctx = ctx;
    this.osc = ctx.createOscillator();
    this.osc.frequency.value = 220;
    this.lfo = ctx.createOscillator();
    this.lfo.type = 'triangle';
    this.lfo.frequency.value = VIBRATO_HZ;
    this.vib = gain(ctx, 0);
    this.lfo.connect(this.vib);
    this.vib.connect(this.osc.detune);
    this.gate = gain(ctx, 0);
    this.hp = filter(ctx, 'highpass', 190, 0.7);
    this.hp2 = filter(ctx, 'highpass', 190, 0.7);
    this.peak = filter(ctx, 'peaking', 1600, 0.9);
    this.lp = filter(ctx, 'lowpass', 6000, 0.7);
    this.level = gain(ctx, 0.2);
    this.clickIn = gain(ctx, 1);
    chain(this.osc, this.gate, this.hp, this.hp2, this.peak, this.lp, this.level, out);
    this.clickIn.connect(this.hp);
    this.osc.start();
    this.lfo.start();
  }

  setSound(sound: StylusSound, t: number) {
    if (sound === this.sound) return;
    this.sound = sound;
    const s = SHAPES[sound];
    this.osc.setPeriodicWave(wavesFor(this.ctx)[sound]);
    this.hp.frequency.setValueAtTime(s.hp, t);
    this.hp2.frequency.setValueAtTime(s.hp, t);
    this.peak.frequency.setValueAtTime(s.peakF, t);
    this.peak.gain.setValueAtTime(s.peakGain, t);
    this.peak.Q.setValueAtTime(s.peakQ, t);
    this.lp.frequency.setValueAtTime(s.lp, t);
    this.level.gain.setValueAtTime(s.level, t);
  }

  setVibrato(on: boolean, t: number) {
    if (on === this.vibOn) return;
    this.vibOn = on;
    this.vib.gain.cancelScheduledValues(t);
    // Eases in over about half a second, like the original's vibrato circuit.
    this.vib.gain.setTargetAtTime(on ? VIBRATO_CENTS : 0, t, on ? 0.15 : 0.04);
  }

  on(t: number, midi: number) {
    const f = mtof(midi);
    this.osc.frequency.setValueAtTime(f, t);
    // A tiny speaker can't play deep notes, but a bass line still needs its
    // fundamental: keep the low cut below the note.
    const hp = Math.min(SHAPES[this.sound ?? 'square'].hp, f * 0.7);
    this.hp.frequency.setValueAtTime(hp, t);
    this.hp2.frequency.setValueAtTime(hp, t);
    if (this.held < 0) {
      this.gate.gain.cancelScheduledValues(t);
      this.gate.gain.setValueAtTime(0, t);
      this.gate.gain.linearRampToValueAtTime(1, t + 0.012);
      this.click(t);
    }
    this.held = midi;
  }

  /** Same key again: lift and land so the note re-articulates. */
  retrigger(t: number, midi: number) {
    this.off(t);
    this.on(t + 0.014, midi);
  }

  off(t: number) {
    if (this.held < 0) return;
    this.gate.gain.cancelScheduledValues(t);
    this.gate.gain.setTargetAtTime(0, t, 0.008);
    this.held = -1;
  }

  /** Lift immediately and forget anything scheduled (transport stop). */
  silence() {
    const t = this.ctx.currentTime;
    this.gate.gain.cancelScheduledValues(t);
    this.gate.gain.setTargetAtTime(0, t, 0.01);
    this.held = -1;
  }

  /** The scratch of the stylus landing on metal. */
  private click(t: number) {
    const amt = SHAPES[this.sound ?? 'square'].click;
    if (amt <= 0) return;
    const n = noiseSrc(this.ctx, t, 0.012);
    const bp = filter(this.ctx, 'bandpass', 3200, 1.2);
    const g = gain(this.ctx, 0);
    perc(g.gain, t, amt, 0.0025, 0.0005);
    chain(n, bp, g, this.clickIn);
    cleanup(n, [n, bp, g]);
  }
}

// --- Pocket drums ----------------------------------------------------------------

/** Six detuned square waves: the classic analog-machine metallic source. */
const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];

function metal(ctx: Ctx, t: number, dur: number, out: AudioNode) {
  const sum = gain(ctx, 1 / METAL.length);
  const oscs = METAL.map((f) => {
    const o = osc(ctx, 'square', f, t, dur);
    o.connect(sum);
    return o;
  });
  sum.connect(out);
  cleanup(oscs[0], [...oscs, sum]);
}

/** Drum level trims, calibrated so a basic beat sits at a sensible loudness. */
const DRUM_LEVEL: Record<PocketDrum, number> = {
  kick: 0.95,
  snare: 0.6,
  hat: 0.42,
  ohat: 0.34,
  clap: 0.6,
  tom: 0.65,
  cowbell: 0.3,
  zap: 0.32,
};

let openHat: GainNode | null = null;

export function pocketDrum(ctx: Ctx, out: AudioNode, d: PocketDrum, t: number, v: number) {
  const L = gain(ctx, DRUM_LEVEL[d] * v);
  L.connect(out);
  switch (d) {
    case 'kick': {
      const o = osc(ctx, 'sine', 160, t, 0.6);
      o.frequency.setValueAtTime(165, t);
      o.frequency.exponentialRampToValueAtTime(58, t + 0.07);
      o.frequency.exponentialRampToValueAtTime(48, t + 0.5);
      const g = gain(ctx, 0);
      perc(g.gain, t, 1, 0.16, 0.002);
      const sh = ctx.createWaveShaper();
      sh.curve = softClipCurve(1.8);
      const click = osc(ctx, 'square', 1100, t, 0.006);
      const cg = gain(ctx, 0);
      perc(cg.gain, t, 0.12, 0.0015, 0.0003);
      chain(o, g, sh, L);
      chain(click, cg, L);
      cleanup(o, [o, g, sh, click, cg, L]);
      break;
    }
    case 'snare': {
      const body = osc(ctx, 'triangle', 190, t, 0.25);
      body.frequency.exponentialRampToValueAtTime(160, t + 0.05);
      const bg = gain(ctx, 0);
      perc(bg.gain, t, 0.55, 0.045);
      const n = noiseSrc(ctx, t, 0.3);
      const bp = filter(ctx, 'bandpass', 2200, 0.6);
      const hp = filter(ctx, 'highpass', 700);
      const ng = gain(ctx, 0);
      perc(ng.gain, t, 0.8, 0.07);
      chain(body, bg, L);
      chain(n, bp, hp, ng, L);
      cleanup(n, [body, bg, n, bp, hp, ng, L]);
      break;
    }
    case 'hat':
    case 'ohat': {
      if (openHat) {
        // A closed hat (or a new open one) chokes the ringing open hat.
        openHat.gain.cancelScheduledValues(t);
        openHat.gain.setTargetAtTime(0, t, 0.01);
        openHat = null;
      }
      const dur = d === 'hat' ? 0.12 : 0.6;
      const bp = filter(ctx, 'bandpass', 10000, 0.9);
      const hp = filter(ctx, 'highpass', 7000);
      const g = gain(ctx, 0);
      perc(g.gain, t, 1, d === 'hat' ? 0.028 : 0.16, 0.0008);
      metal(ctx, t, dur, bp);
      chain(bp, hp, g, L);
      const tail = osc(ctx, 'sine', 1, t, dur + 0.05); // keeps cleanup timing simple
      cleanup(tail, [bp, hp, g, L, tail]);
      if (d === 'ohat') openHat = g;
      break;
    }
    case 'clap': {
      const n = noiseSrc(ctx, t, 0.4);
      const bp = filter(ctx, 'bandpass', 1250, 1.1);
      const g = gain(ctx, 0);
      // Three quick slaps then a short room tail.
      g.gain.setValueAtTime(0, t);
      for (const k of [0, 0.011, 0.023]) {
        g.gain.setValueAtTime(0.9, t + k);
        g.gain.setTargetAtTime(0.05, t + k + 0.001, 0.003);
      }
      g.gain.setValueAtTime(0.75, t + 0.034);
      g.gain.setTargetAtTime(0, t + 0.035, 0.065);
      chain(n, bp, g, L);
      cleanup(n, [n, bp, g, L]);
      break;
    }
    case 'tom': {
      const o = osc(ctx, 'sine', 200, t, 0.5);
      o.frequency.setValueAtTime(210, t);
      o.frequency.exponentialRampToValueAtTime(128, t + 0.25);
      const g = gain(ctx, 0);
      perc(g.gain, t, 1, 0.13, 0.002);
      chain(o, g, L);
      cleanup(o, [o, g, L]);
      break;
    }
    case 'cowbell': {
      const a = osc(ctx, 'square', 540, t, 0.4);
      const b = osc(ctx, 'square', 800, t, 0.4);
      const bp = filter(ctx, 'bandpass', 2640, 0.9);
      const g = gain(ctx, 0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1, t + 0.001);
      g.gain.setTargetAtTime(0.35, t + 0.002, 0.012);
      g.gain.setTargetAtTime(0, t + 0.03, 0.08);
      a.connect(bp);
      b.connect(bp);
      chain(bp, g, L);
      cleanup(a, [a, b, bp, g, L]);
      break;
    }
    case 'zap': {
      const o = osc(ctx, 'square', 1800, t, 0.16);
      o.frequency.setValueAtTime(1900, t);
      o.frequency.exponentialRampToValueAtTime(110, t + 0.09);
      const lp = filter(ctx, 'lowpass', 3500);
      const g = gain(ctx, 0);
      perc(g.gain, t, 1, 0.04, 0.001);
      chain(o, lp, g, L);
      cleanup(o, [o, lp, g, L]);
      break;
    }
  }
}

/** A gentle tick for the record metronome. */
export function metronomeClick(ctx: Ctx, out: AudioNode, t: number, accent: boolean) {
  const o = osc(ctx, 'sine', accent ? 1760 : 1320, t, 0.05);
  const g = gain(ctx, 0);
  perc(g.gain, t, accent ? 0.22 : 0.14, 0.012, 0.0008);
  chain(o, g, out);
  cleanup(o, [o, g]);
}

function softClipCurve(k: number): Float32Array<ArrayBuffer> {
  const n = 1024;
  const c = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(k * x) / Math.tanh(k);
  }
  return c;
}
