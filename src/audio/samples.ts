// Recorded instruments: a CC0 jazz kit and a pizzicato upright bass.
// Loaded in the background after audio starts; until then (or if loading
// fails) the engine falls back to the synthesized voices.

import * as Tone from 'tone';
import type { DrumId } from '../music/song';

interface ManifestDrum {
  file: string;
  vel: 1 | 2 | 3;
  rr: number;
}
interface ManifestBass {
  file: string;
  midi: number;
  vel: 2 | 3;
}
interface Manifest {
  version: 1;
  drums: Partial<Record<DrumId, ManifestDrum[]>>;
  bass: ManifestBass[];
}

interface Loaded {
  buffer: AudioBuffer;
  /** 1 / peak, so every sample can be played at a designed level. */
  norm: number;
}

/** Relative level of each velocity layer (ghost, normal, accent). */
const LAYER = [0, 0.3, 0.7, 1];

/**
 * Peak level per instrument at full velocity. Calibrated by measurement to
 * match the synth kit's average loudness (RMS), not its peaks: real drums are
 * mostly transient and would otherwise sound weak next to the synths.
 */
const DRUM_TRIM: Partial<Record<DrumId, number>> = {
  kick: 0.65,
  snare: 0.95,
  rim: 0.3,
  hat: 0.26,
  ohat: 0.2,
  ride: 0.15,
};
const BASS_TRIM = 0.85;

function peakOf(b: AudioBuffer): number {
  let p = 0;
  for (let c = 0; c < b.numberOfChannels; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const a = Math.abs(d[i]);
      if (a > p) p = a;
    }
  }
  return p || 1;
}

class SampleBank {
  ready = false;
  failed = false;
  private loading: Promise<void> | null = null;
  private drums: Partial<Record<DrumId, Loaded[][]>> = {}; // [vel][rr]
  private rr: Partial<Record<DrumId, number>> = {};
  private bass: { midi: number; vel: number; s: Loaded }[] = [];
  private openHat: GainNode | null = null;
  private lastBass: GainNode | null = null;

  has(id: DrumId) {
    return this.ready && !!this.drums[id];
  }

  load(): Promise<void> {
    if (this.loading) return this.loading;
    this.loading = (async () => {
      try {
        const base = `${import.meta.env.BASE_URL}samples/`;
        const manifest = (await (await fetch(`${base}manifest.json`)).json()) as Manifest;
        const ctx = Tone.getContext();
        const get = async (file: string): Promise<Loaded> => {
          const res = await fetch(base + file);
          if (!res.ok) throw new Error(`${res.status} ${file}`);
          const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
          return { buffer, norm: 1 / peakOf(buffer) };
        };
        const drumJobs = Object.entries(manifest.drums).map(async ([id, list]) => {
          const layers: Loaded[][] = [[], [], [], []];
          await Promise.all(
            (list ?? []).map(async (d) => {
              layers[d.vel][d.rr - 1] = await get(d.file);
            }),
          );
          this.drums[id as DrumId] = layers.map((l) => l.filter(Boolean));
        });
        const bassJobs = manifest.bass.map(async (b) => ({ midi: b.midi, vel: b.vel, s: await get(b.file) }));
        const [, bass] = await Promise.all([Promise.all(drumJobs), Promise.all(bassJobs)]);
        this.bass = bass;
        this.ready = true;
      } catch (err) {
        this.failed = true;
        console.warn('Woodshed: recorded samples unavailable, using synthesized instruments.', err);
      }
    })();
    return this.loading;
  }

  private source(ctx: Tone.BaseContext, buffer: AudioBuffer, t: number, rate = 1): AudioBufferSourceNode {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    src.start(t);
    return src;
  }

  playDrum(ctx: Tone.BaseContext, out: AudioNode, id: DrumId, t: number, layer: number, human = 1) {
    const layers = this.drums[id];
    if (!layers) return;
    const L = Math.max(1, Math.min(3, layer));
    const list = layers[L].length ? layers[L] : layers.find((l) => l.length) ?? [];
    if (!list.length) return;
    const i = (this.rr[id] = ((this.rr[id] ?? -1) + 1) % list.length);
    const s = list[i];

    if (id === 'hat' && this.openHat) {
      // A closed hat chokes a ringing open hat, like a real hi-hat.
      this.openHat.gain.cancelScheduledValues(t);
      this.openHat.gain.setTargetAtTime(0, t, 0.012);
      this.openHat = null;
    }
    const g = ctx.createGain();
    g.gain.value = s.norm * LAYER[L] * (DRUM_TRIM[id] ?? 0.2) * human;
    const src = this.source(ctx, s.buffer, t);
    src.connect(g);
    g.connect(out);
    src.onended = () => {
      src.disconnect();
      g.disconnect();
    };
    if (id === 'ohat') this.openHat = g;
  }

  playBass(ctx: Tone.BaseContext, out: AudioNode, t: number, midi: number, v: number, dur: number) {
    if (!this.bass.length) return;
    if (this.lastBass) {
      this.lastBass.gain.cancelScheduledValues(t);
      this.lastBass.gain.setTargetAtTime(0, t, 0.015);
      this.lastBass = null;
    }
    const wantVel = v > 0.8 ? 3 : 2;
    let best = this.bass[0];
    let bestCost = Infinity;
    for (const b of this.bass) {
      // Prefer the nearest pitch; pitching down sounds more natural than up.
      const d = midi - b.midi;
      const cost = Math.abs(d) + (d < 0 ? 0.5 : 0) + (b.vel === wantVel ? 0 : 2.5);
      if (cost < bestCost) {
        bestCost = cost;
        best = b;
      }
    }
    const rate = Math.pow(2, (midi - best.midi) / 12);
    const g = ctx.createGain();
    const level = best.s.norm * BASS_TRIM * (best.vel === 3 ? 1 : 0.72) * (0.75 + 0.25 * v);
    g.gain.setValueAtTime(level, t);
    // Let go of the string: a quick, natural release at the end of the note.
    g.gain.setTargetAtTime(0, t + dur, 0.07);
    const src = this.source(ctx, best.s.buffer, t, rate);
    src.stop(t + dur + 0.6);
    src.connect(g);
    g.connect(out);
    src.onended = () => {
      src.disconnect();
      g.disconnect();
    };
    this.lastBass = g;
  }
}

export const bank = new SampleBank();
