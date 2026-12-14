import * as Tone from 'tone';

// Bit-depth reduction (the "SP grit" in Dust and Crunch) on a native WaveShaper.
// Tone.BitCrusher does the same rounding in an AudioWorklet, which runs
// JavaScript on the audio thread for every sample and made slower machines
// crackle. A WaveShaper only looks up a curve, in the browser's own code.
//
// The curve covers ±HEADROOM (scaled down going in, back up coming out), so a
// hot bus passes the way it did through Tone's crusher instead of clipping at 1.
const HEADROOM = 2;
const SIZE = 1 << 17;

/** Tone.BitCrusher's rounding, step = 0.5^(bits - 1), as a WaveShaper curve. */
export function crushCurve(bits: number, size = SIZE): Float32Array<ArrayBuffer> {
  const step = Math.pow(0.5, bits - 1);
  const curve = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const x = ((i / (size - 1)) * 2 - 1) * HEADROOM;
    curve[i] = (step * Math.floor(x / step + 0.5)) / HEADROOM;
  }
  return curve;
}

/** What a WaveShaperNode outputs for x, per the Web Audio spec (linear interpolation, clamped). */
export function shapeAt(curve: Float32Array, x: number): number {
  const v = ((curve.length - 1) * (x + 1)) / 2;
  if (v <= 0) return curve[0];
  if (v >= curve.length - 1) return curve[curve.length - 1];
  const k = Math.floor(v);
  const f = v - k;
  return (1 - f) * curve[k] + f * curve[k + 1];
}

export class Crusher {
  readonly input = new Tone.Gain(1 / HEADROOM);
  readonly output = new Tone.Gain(HEADROOM);
  private readonly shaper = new Tone.WaveShaper();
  private bits = NaN;

  constructor(bits = 16) {
    this.input.chain(this.shaper, this.output);
    this.setBits(bits);
  }

  /** Rebuilds the curve, so call it when a setting changes, not per note. */
  setBits(bits: number) {
    const b = Math.round(bits * 100) / 100;
    if (b === this.bits) return;
    this.bits = b;
    this.shaper.curve = crushCurve(b);
  }
}
