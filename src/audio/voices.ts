// Synthesized instruments, built from raw Web Audio nodes (created through
// Tone's context so they plug into Tone's effects). Each voice is a one-shot:
// it schedules its own envelope and cleans itself up.
//
// Design notes:
// - Drums are modeled on sampled acoustic funk drums (the boom-bap source),
//   not drum machines: short pitch-swept kick with a beater knock, a snare with
//   body + rattle, soft noisy hats.
// - Keys are FM (Rhodes) and additive (vibes/organ). Velocity changes the
//   *tone*, not just the volume, which is the main thing that separates
//   "real" from "toy".

import * as Tone from 'tone';
import { mtof } from '../music/theory';

type Ctx = Tone.BaseContext;
type Dest = AudioNode;

export interface VoiceHandle {
  kill(t: number): void;
  end: number;
}

let noiseBuf: AudioBuffer | null = null;
export function noise(ctx: Ctx): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
  const len = Math.floor(ctx.sampleRate * 2);
  const b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  noiseBuf = b;
  return b;
}

export function noiseSrc(ctx: Ctx, t: number, dur: number): AudioBufferSourceNode {
  const s = ctx.createBufferSource();
  s.buffer = noise(ctx);
  s.start(t, Math.random() * 1.5);
  s.stop(t + dur);
  return s;
}

export function osc(ctx: Ctx, type: OscillatorType, freq: number, t: number, dur: number, detune = 0): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (detune) o.detune.setValueAtTime(detune, t);
  o.start(t);
  o.stop(t + dur);
  return o;
}

export function gain(ctx: Ctx, v = 1): GainNode {
  const g = ctx.createGain();
  g.gain.value = v;
  return g;
}

export function filter(ctx: Ctx, type: BiquadFilterType, freq: number, q = 0.707): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

/** Percussive envelope: fast attack then exponential-ish decay toward 0. */
export function perc(g: AudioParam, t: number, peak: number, tau: number, attack = 0.001) {
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(peak, t + attack);
  g.setTargetAtTime(0, t + attack, tau);
}

export function chain(...nodes: AudioNode[]) {
  for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
}

/** Disconnect a group of nodes once a source ends (keeps the graph small). */
export function cleanup(src: AudioScheduledSourceNode, nodes: AudioNode[]) {
  src.onended = () => {
    for (const n of nodes) {
      try {
        n.disconnect();
      } catch {
        /* already gone */
      }
    }
  };
}

const shaperCache = new Map<string, Float32Array>();
function softClip(ctx: Ctx, drive: number): WaveShaperNode {
  const key = drive.toFixed(2);
  let curve = shaperCache.get(key);
  if (!curve) {
    const n = 1024;
    curve = new Float32Array(n);
    const norm = Math.tanh(drive);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(drive * x) / norm;
    }
    shaperCache.set(key, curve);
  }
  const ws = ctx.createWaveShaper();
  ws.curve = curve as Float32Array<ArrayBuffer>;
  return ws;
}

/**
 * Output trims, calibrated by rendering one note of each voice offline
 * (Tone.Offline) and measuring peak/RMS. Targets at normal velocity: kick
 * about -8 dBFS peak, snare -9, bass -10, melodic voices about -20 dB RMS per
 * note, so the mix keeps headroom before the master bus.
 */
const LEVEL = {
  kick: 0.4,
  snare: 0.55,
  rim: 0.54,
  upright: 0.43,
  sub: 0.3,
};

// ---------------------------------------------------------------------------
// Drums. `v` is 0..1. `tight` selects the crisper kit.

export function kick(ctx: Ctx, out: Dest, t: number, v: number, tight: boolean) {
  const dur = 0.9;
  // A sampled-funk-kick shape: punchy around 55-65 Hz rather than an 808's long sub boom.
  const body = osc(ctx, 'sine', tight ? 130 : 150, t, dur);
  body.frequency.setValueAtTime(tight ? 140 : 155, t);
  body.frequency.exponentialRampToValueAtTime(tight ? 62 : 64, t + 0.045);
  body.frequency.exponentialRampToValueAtTime(tight ? 54 : 56, t + 0.3);
  const bg = gain(ctx, 0);
  perc(bg.gain, t, 1.0 * v, tight ? 0.09 : 0.115, 0.002);
  const drive = softClip(ctx, tight ? 1.5 : 2.6);

  // Beater "knock": a short triangle thud that makes the kick audible on laptop speakers.
  const knock = osc(ctx, 'triangle', tight ? 150 : 128, t, 0.14);
  knock.frequency.exponentialRampToValueAtTime(78, t + 0.06);
  const kg = gain(ctx, 0);
  perc(kg.gain, t, 0.6 * v, 0.03);

  // Click of the beater on the head.
  const n = noiseSrc(ctx, t, 0.03);
  const nf = filter(ctx, 'bandpass', tight ? 4500 : 3000, 0.9);
  const ng = gain(ctx, 0);
  perc(ng.gain, t, (tight ? 0.4 : 0.25) * v, 0.005);

  const lp = filter(ctx, 'lowpass', tight ? 9000 : 5200, 0.5);
  const L = gain(ctx, LEVEL.kick);
  chain(body, bg, drive);
  chain(knock, kg, drive);
  chain(n, nf, ng, drive);
  chain(drive, lp, L, out);
  cleanup(body, [body, bg, drive, knock, kg, n, nf, ng, lp, L]);
}

/** A quiet sine "boom" tucked under the recorded kick for boom-bap weight. */
export function kickSub(ctx: Ctx, out: Dest, t: number, v: number) {
  const o = osc(ctx, 'sine', 110, t, 0.7);
  o.frequency.setValueAtTime(115, t);
  o.frequency.exponentialRampToValueAtTime(58, t + 0.05);
  o.frequency.exponentialRampToValueAtTime(52, t + 0.4);
  const g = gain(ctx, 0);
  perc(g.gain, t, 0.4 * v, 0.17, 0.004);
  chain(o, g, out);
  cleanup(o, [o, g]);
}

export function snare(ctx: Ctx, out: Dest, t: number, v: number, tight: boolean) {
  const ghost = v < 0.45;
  // Drum head body: two modes with a quick pitch drop.
  const o1 = osc(ctx, 'triangle', 200, t, 0.3);
  o1.frequency.setValueAtTime(260, t);
  o1.frequency.exponentialRampToValueAtTime(tight ? 205 : 185, t + 0.03);
  const o2 = osc(ctx, 'sine', 340, t, 0.2);
  o2.frequency.setValueAtTime(420, t);
  o2.frequency.exponentialRampToValueAtTime(330, t + 0.025);
  const g1 = gain(ctx, 0);
  const g2 = gain(ctx, 0);
  perc(g1.gain, t, 0.5 * v, 0.045);
  perc(g2.gain, t, 0.28 * v, 0.03);

  // Snare wires: band-limited noise with a longer tail.
  const nz = noiseSrc(ctx, t, 0.6);
  const hp = filter(ctx, 'highpass', tight ? 1400 : 900, 0.6);
  const lp = filter(ctx, 'lowpass', tight ? 11000 : 7200, 0.5);
  const peak = filter(ctx, 'peaking', 3200, 0.9);
  peak.gain.value = tight ? 5 : 3;
  const ng = gain(ctx, 0);
  perc(ng.gain, t, (ghost ? 0.5 : 0.75) * v, ghost ? 0.05 : tight ? 0.075 : 0.1, 0.0015);

  // Stick crack.
  const cz = noiseSrc(ctx, t, 0.05);
  const cf = filter(ctx, 'bandpass', 2200, 1.4);
  const cg = gain(ctx, 0);
  perc(cg.gain, t, 0.55 * v, 0.01);

  const sum = gain(ctx, 1);
  const drive = softClip(ctx, 1.8);
  chain(o1, g1, sum);
  chain(o2, g2, sum);
  chain(nz, hp, peak, lp, ng, sum);
  chain(cz, cf, cg, sum);
  const L = gain(ctx, LEVEL.snare);
  chain(sum, drive, L, out);
  cleanup(nz, [o1, o2, g1, g2, nz, hp, lp, peak, ng, cz, cf, cg, sum, drive, L]);
}

export function rim(ctx: Ctx, out: Dest, t: number, v: number) {
  const a = osc(ctx, 'triangle', 1700, t, 0.08);
  const b = osc(ctx, 'square', 480, t, 0.06);
  const bf = filter(ctx, 'bandpass', 1600, 2);
  const ga = gain(ctx, 0);
  const gb = gain(ctx, 0);
  perc(ga.gain, t, 0.3 * v, 0.012);
  perc(gb.gain, t, 0.35 * v, 0.009);
  const n = noiseSrc(ctx, t, 0.03);
  const nf = filter(ctx, 'bandpass', 5000, 1.5);
  const ng = gain(ctx, 0);
  perc(ng.gain, t, 0.25 * v, 0.004);
  const hp = filter(ctx, 'highpass', 300);
  const L = gain(ctx, LEVEL.rim);
  chain(a, ga, hp);
  chain(b, bf, gb, hp);
  chain(n, nf, ng, hp);
  chain(hp, L, out);
  cleanup(a, [a, b, bf, ga, gb, n, nf, ng, hp, L]);
}

// Metallic partials from the classic analog hat recipe, softened for a sampled feel.
const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];

function metal(ctx: Ctx, t: number, dur: number, mult: number, into: AudioNode) {
  const srcs: OscillatorNode[] = [];
  for (const f of METAL) {
    const o = osc(ctx, 'square', f * mult, t, dur);
    o.connect(into);
    srcs.push(o);
  }
  return srcs;
}

let openHatGain: GainNode | null = null;

function hatCore(ctx: Ctx, out: Dest, t: number, v: number, tau: number, dur: number, tight: boolean): GainNode {
  const mix = gain(ctx, 0.18);
  const srcs = metal(ctx, t, dur, tight ? 1.75 : 1.55, mix);
  const n = noiseSrc(ctx, t, dur);
  const ng = gain(ctx, tight ? 0.6 : 0.9);
  n.connect(ng);
  ng.connect(mix);
  const bp = filter(ctx, 'bandpass', tight ? 10500 : 8500, 0.7);
  const hp = filter(ctx, 'highpass', tight ? 7500 : 6000, 0.6);
  const lp = filter(ctx, 'lowpass', tight ? 15000 : 11000, 0.5);
  const amp = gain(ctx, 0);
  perc(amp.gain, t, v, tau, 0.0008);
  chain(mix, bp, hp, lp, amp, out);
  cleanup(n, [...srcs, mix, n, ng, bp, hp, lp, amp]);
  return amp;
}

export function hat(ctx: Ctx, out: Dest, t: number, v: number, tight: boolean) {
  // A closed hat chokes a ringing open hat, like a real hi-hat.
  if (openHatGain) {
    openHatGain.gain.cancelScheduledValues(t);
    openHatGain.gain.setTargetAtTime(0, t, 0.01);
    openHatGain = null;
  }
  hatCore(ctx, out, t, 0.9 * v, tight ? 0.016 : 0.022, 0.25, tight);
}

export function openHat(ctx: Ctx, out: Dest, t: number, v: number, tight: boolean) {
  openHatGain = hatCore(ctx, out, t, 0.6 * v, tight ? 0.16 : 0.22, 1.2, tight);
}

export function ride(ctx: Ctx, out: Dest, t: number, v: number) {
  const mix = gain(ctx, 0.15);
  const srcs: OscillatorNode[] = [];
  for (const f of [340, 456, 530, 695, 820, 1110]) {
    const o = osc(ctx, 'square', f * 1.27, t, 2.2);
    o.connect(mix);
    srcs.push(o);
  }
  const bp = filter(ctx, 'bandpass', 5200, 0.5);
  const hp = filter(ctx, 'highpass', 2600);
  const amp = gain(ctx, 0);
  perc(amp.gain, t, 0.14 * v, 0.45, 0.001);
  // The "ping" of the stick on the bow.
  const ping = osc(ctx, 'sine', 3150, t, 0.6);
  const pg = gain(ctx, 0);
  perc(pg.gain, t, 0.035 * v, 0.12);
  const n = noiseSrc(ctx, t, 0.8);
  const nf = filter(ctx, 'highpass', 7000);
  const ngain = gain(ctx, 0);
  perc(ngain.gain, t, 0.047 * v, 0.2);
  chain(mix, bp, hp, amp, out);
  chain(ping, pg, out);
  chain(n, nf, ngain, out);
  cleanup(srcs[0], [...srcs, mix, bp, hp, amp, ping, pg, n, nf, ngain]);
}

export function shaker(ctx: Ctx, out: Dest, t: number, v: number) {
  const n = noiseSrc(ctx, t, 0.2);
  const bp = filter(ctx, 'bandpass', 6200, 1.3);
  const hp = filter(ctx, 'highpass', 3500);
  const amp = gain(ctx, 0);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(0.1 * v, t + 0.014);
  amp.gain.setTargetAtTime(0, t + 0.014, 0.03);
  chain(n, bp, hp, amp, out);
  cleanup(n, [n, bp, hp, amp]);
}

// ---------------------------------------------------------------------------
// Bass

let lastBass: GainNode | null = null;

function chokeBass(t: number) {
  if (lastBass) {
    lastBass.gain.cancelScheduledValues(t);
    lastBass.gain.setTargetAtTime(0, t, 0.012);
    lastBass = null;
  }
}

export function uprightBass(ctx: Ctx, out: Dest, t: number, midi: number, v: number, dur: number) {
  chokeBass(t);
  const f = mtof(midi);
  const end = t + dur + 0.5;
  // Plucked string: saw through a closing lowpass + a sine for weight.
  const saw = osc(ctx, 'sawtooth', f, t, end - t);
  saw.frequency.setValueAtTime(f * 1.012, t);
  saw.frequency.exponentialRampToValueAtTime(f, t + 0.04); // string stretch on the pluck
  const sine = osc(ctx, 'sine', f, t, end - t);
  sine.frequency.setValueAtTime(f * 1.012, t);
  sine.frequency.exponentialRampToValueAtTime(f, t + 0.04);
  const lp = filter(ctx, 'lowpass', f * 6, 1.1);
  lp.frequency.setValueAtTime(Math.min(f * 9 + 900 * v, 5000), t);
  lp.frequency.setTargetAtTime(f * 2.6 + 120, t + 0.005, 0.09);
  const sg = gain(ctx, 0.55);
  const wg = gain(ctx, 0.35);
  const amp = gain(ctx, 0);
  const peak = 0.85 * (0.55 + 0.45 * v);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(peak, t + 0.006);
  amp.gain.setTargetAtTime(peak * 0.55, t + 0.01, 0.07);
  amp.gain.setTargetAtTime(0, t + 0.12, 0.9);
  amp.gain.setTargetAtTime(0, t + dur, 0.05);
  // Finger thump.
  const n = noiseSrc(ctx, t, 0.05);
  const nf = filter(ctx, 'bandpass', 650, 1.2);
  const ng = gain(ctx, 0);
  perc(ng.gain, t, 0.22 * v, 0.012);
  const drive = softClip(ctx, 1.4);
  const L = gain(ctx, LEVEL.upright);
  chain(saw, lp, wg, amp);
  chain(sine, sg, amp);
  chain(n, nf, ng, amp);
  chain(amp, drive, L, out);
  lastBass = amp;
  cleanup(saw, [saw, sine, lp, sg, wg, amp, n, nf, ng, drive, L]);
}

export function subBass(ctx: Ctx, out: Dest, t: number, midi: number, v: number, dur: number) {
  chokeBass(t);
  const f = mtof(midi);
  const end = t + dur + 0.2;
  const o = osc(ctx, 'sine', f, t, end - t);
  const o2 = osc(ctx, 'triangle', f * 2, t, end - t);
  const g2 = gain(ctx, 0.12);
  const amp = gain(ctx, 0);
  const peak = 0.8 * (0.6 + 0.4 * v);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(peak, t + 0.008);
  amp.gain.setTargetAtTime(peak * 0.8, t + 0.01, 0.3);
  amp.gain.setTargetAtTime(0, t + dur, 0.06);
  const drive = softClip(ctx, 1.6);
  const L = gain(ctx, LEVEL.sub);
  chain(o, amp);
  chain(o2, g2, amp);
  chain(amp, drive, L, out);
  lastBass = amp;
  cleanup(o, [o, o2, g2, amp, drive, L]);
}

// ---------------------------------------------------------------------------
// Keys & leads

/** FM electric piano. Two operator pairs: a warm body and a bell-like tine. */
export function rhodes(ctx: Ctx, out: Dest, t: number, midi: number, v: number, dur: number) {
  const f = mtof(midi);
  const tau = Math.min(3.2, Math.max(0.7, 1.7 * (1 + (60 - midi) / 40)));
  const end = t + dur + 0.6;
  // Body: carrier 1:1 with modulator 1:1. Harder hits = more modulation = more "bark".
  const c1 = osc(ctx, 'sine', f, t, end - t);
  const m1 = osc(ctx, 'sine', f, t, end - t);
  const m1g = gain(ctx, 0);
  const i1 = f * (0.5 + 2.4 * v * v);
  m1g.gain.setValueAtTime(i1, t);
  m1g.gain.setTargetAtTime(f * 0.25, t + 0.002, 0.35);
  chain(m1, m1g);
  m1g.connect(c1.frequency);
  // Tine: carrier slightly detuned, modulator at 14x with a very fast decay (the "ding").
  const c2 = osc(ctx, 'sine', f, t, end - t, 3);
  const m2 = osc(ctx, 'sine', f * 14, t, 0.4);
  const m2g = gain(ctx, 0);
  m2g.gain.setValueAtTime(f * 14 * (0.12 + 0.55 * v), t);
  m2g.gain.setTargetAtTime(0, t + 0.001, 0.035);
  chain(m2, m2g);
  m2g.connect(c2.frequency);
  const c2g = gain(ctx, 0.22 + 0.12 * v);
  const amp = gain(ctx, 0);
  const peak = 0.186 * (0.35 + 0.65 * v);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(peak, t + 0.003);
  amp.gain.setTargetAtTime(0, t + 0.004, tau);
  amp.gain.setTargetAtTime(0, t + dur, 0.14);
  chain(c1, amp);
  chain(c2, c2g, amp);
  amp.connect(out);
  cleanup(c1, [c1, m1, m1g, c2, m2, m2g, c2g, amp]);
}

/** Vibraphone: tuned bar partials (1, ~4, ~10) with fast-dying overtones. */
export function vibes(ctx: Ctx, out: Dest, t: number, midi: number, v: number, dur: number) {
  const f = mtof(midi);
  const end = t + dur + 1.0;
  const amp = gain(ctx, 1);
  amp.gain.setValueAtTime(1, t);
  amp.gain.setTargetAtTime(0, t + dur, 0.3);
  const parts: [number, number, number][] = [
    [1, 0.165, 3.2],
    [3.98, 0.052 * (0.4 + v), 0.6],
    [9.94, 0.019 * (0.3 + v), 0.15],
  ];
  const nodes: AudioNode[] = [amp];
  let first: OscillatorNode | null = null;
  for (const [ratio, lvl, tau] of parts) {
    if (f * ratio > 16000) continue;
    const o = osc(ctx, 'sine', f * ratio, t, end - t);
    const g = gain(ctx, 0);
    perc(g.gain, t, lvl * (0.45 + 0.55 * v), tau, 0.0015);
    chain(o, g, amp);
    nodes.push(o, g);
    first ??= o;
  }
  // Soft mallet contact.
  const n = noiseSrc(ctx, t, 0.03);
  const nf = filter(ctx, 'bandpass', 2400, 1);
  const ng = gain(ctx, 0);
  perc(ng.gain, t, 0.019 * v, 0.004);
  chain(n, nf, ng, amp);
  amp.connect(out);
  if (first) cleanup(first, [...nodes, n, nf, ng]);
}

/** Jazz organ: drawbars 16', 8', 5 1/3' plus the percussive 3rd harmonic. */
export function organ(ctx: Ctx, out: Dest, t: number, midi: number, v: number, dur: number) {
  const f = mtof(midi);
  const end = t + dur + 0.1;
  const amp = gain(ctx, 0);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(0.051, t + 0.006);
  amp.gain.setValueAtTime(0.051, t + dur);
  amp.gain.linearRampToValueAtTime(0, t + dur + 0.04);
  const nodes: AudioNode[] = [amp];
  const bars: [number, number][] = [
    [0.5, 0.8],
    [1, 1],
    [1.5, 0.7],
    [2, 0.25],
  ];
  let first: OscillatorNode | null = null;
  for (const [r, lvl] of bars) {
    const o = osc(ctx, 'sine', f * r, t, end - t);
    const g = gain(ctx, lvl);
    chain(o, g, amp);
    nodes.push(o, g);
    first ??= o;
  }
  const p = osc(ctx, 'sine', f * 3, t, 0.6);
  const pg = gain(ctx, 0);
  perc(pg.gain, t, 0.6 * v, 0.12);
  chain(p, pg, amp);
  const click = noiseSrc(ctx, t, 0.01);
  const cg = gain(ctx, 0);
  perc(cg.gain, t, 0.08, 0.002);
  chain(click, cg, amp);
  amp.connect(out);
  if (first) cleanup(first, [...nodes, p, pg, click, cg]);
}

/** Warm pad: detuned saws, slow attack, gently filtered. */
export function pad(ctx: Ctx, out: Dest, t: number, midi: number, v: number, dur: number) {
  const f = mtof(midi);
  const end = t + dur + 1.2;
  const a = osc(ctx, 'sawtooth', f, t, end - t, -7);
  const b = osc(ctx, 'sawtooth', f, t, end - t, 7);
  const lp = filter(ctx, 'lowpass', 900 + f, 0.4);
  lp.frequency.setValueAtTime(500 + f * 0.5, t);
  lp.frequency.linearRampToValueAtTime(900 + f * 1.5 + 600 * v, t + 0.6);
  const amp = gain(ctx, 0);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(0.09, t + 0.35);
  amp.gain.setTargetAtTime(0.068, t + 0.35, 0.5);
  amp.gain.setTargetAtTime(0, t + dur, 0.4);
  chain(a, lp);
  chain(b, lp);
  chain(lp, amp, out);
  cleanup(a, [a, b, lp, amp]);
}

/** Muted trumpet: brassy saw through a harmon-mute style resonance, with a scoop and delayed vibrato. */
export function horn(ctx: Ctx, out: Dest, t: number, midi: number, v: number, dur: number) {
  const f = mtof(midi);
  const end = t + dur + 0.3;
  const a = osc(ctx, 'sawtooth', f, t, end - t);
  const b = osc(ctx, 'sawtooth', f, t, end - t, 6);
  for (const o of [a, b]) {
    o.frequency.setValueAtTime(f * 0.965, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
  }
  // Delayed vibrato.
  const lfo = osc(ctx, 'sine', 5.3, t, end - t);
  const lg = gain(ctx, 0);
  lg.gain.setValueAtTime(0, t);
  lg.gain.linearRampToValueAtTime(0, t + 0.22);
  lg.gain.linearRampToValueAtTime(f * 0.006, t + 0.6);
  chain(lfo, lg);
  lg.connect(a.frequency);
  lg.connect(b.frequency);
  const lp = filter(ctx, 'lowpass', 900, 0.8);
  lp.frequency.setValueAtTime(500, t);
  lp.frequency.linearRampToValueAtTime(1600 + 1600 * v, t + 0.06);
  lp.frequency.setTargetAtTime(1300 + 900 * v, t + 0.06, 0.2);
  const mute = filter(ctx, 'peaking', 1500, 2.2);
  mute.gain.value = 9;
  const hp = filter(ctx, 'highpass', 380, 0.7);
  const amp = gain(ctx, 0);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(0.147 * (0.5 + 0.5 * v), t + 0.045);
  amp.gain.setTargetAtTime(0.115 * (0.5 + 0.5 * v), t + 0.05, 0.15);
  amp.gain.setTargetAtTime(0, t + dur, 0.06);
  // Breath.
  const n = noiseSrc(ctx, t, Math.min(end - t, 1.9));
  const nf = filter(ctx, 'bandpass', 1800, 0.9);
  const ng = gain(ctx, 0.05);
  chain(a, lp);
  chain(b, lp);
  chain(lp, mute, hp, amp);
  chain(n, nf, ng, amp);
  amp.connect(out);
  cleanup(a, [a, b, lfo, lg, lp, mute, hp, amp, n, nf, ng]);
}

/** Breathy flute. */
export function flute(ctx: Ctx, out: Dest, t: number, midi: number, v: number, dur: number) {
  const f = mtof(midi);
  const end = t + dur + 0.3;
  const o = osc(ctx, 'sine', f, t, end - t);
  const o2 = osc(ctx, 'triangle', f * 2, t, end - t);
  const lfo = osc(ctx, 'sine', 4.8, t, end - t);
  const lg = gain(ctx, 0);
  lg.gain.setValueAtTime(0, t + 0.18);
  lg.gain.linearRampToValueAtTime(f * 0.005, t + 0.5);
  chain(lfo, lg);
  lg.connect(o.frequency);
  lg.connect(o2.frequency);
  const g2 = gain(ctx, 0.12);
  const amp = gain(ctx, 0);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(0.176 * (0.55 + 0.45 * v), t + 0.07);
  amp.gain.setTargetAtTime(0, t + dur, 0.09);
  // Chiff + breath.
  const n = noiseSrc(ctx, t, Math.min(end - t, 1.9));
  const nf = filter(ctx, 'bandpass', Math.min(f * 2.2, 9000), 2.5);
  const ng = gain(ctx, 0);
  ng.gain.setValueAtTime(0.25, t);
  ng.gain.setTargetAtTime(0.06, t + 0.02, 0.06);
  chain(o, amp);
  chain(o2, g2, amp);
  chain(n, nf, ng, amp);
  amp.connect(out);
  cleanup(o, [o, o2, lfo, lg, g2, amp, n, nf, ng]);
}

export type Tonal = (ctx: Ctx, out: Dest, t: number, midi: number, v: number, dur: number) => void;

export const KEYS_VOICES: Record<string, Tonal> = { rhodes, organ, pad, vibes };
export const LEAD_VOICES: Record<string, Tonal> = { vibes, horn, flute, rhodes };
export const BASS_VOICES: Record<string, Tonal> = { upright: uprightBass, sub: subBass };

/** A short crackle/hiss buffer for the vinyl layer. */
export function makeVinyl(ctx: Ctx, seconds = 7): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const b = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      // Low rumble-ish hiss bed.
      lp = lp * 0.97 + (Math.random() * 2 - 1) * 0.03;
      d[i] = lp * 0.25;
    }
    // Crackles: small dense ticks plus occasional bigger pops.
    const ticks = Math.floor(seconds * 38);
    for (let k = 0; k < ticks; k++) {
      const pos = Math.floor(Math.random() * (len - 200));
      const big = Math.random() < 0.06;
      const amp = (big ? 0.5 + Math.random() * 0.4 : 0.05 + Math.random() * 0.22) * (Math.random() < 0.5 ? -1 : 1);
      const w = big ? 30 + Math.random() * 60 : 4 + Math.random() * 14;
      for (let j = 0; j < w * 3; j++) d[pos + j] += amp * Math.exp(-j / w) * (j % 2 ? -0.6 : 1);
    }
  }
  return b;
}
