import { describe, expect, it } from 'vitest';
import { crushCurve, shapeAt } from './crush';

// The crusher must sound like Tone.BitCrusher, which it replaced: same rounding,
// step = 0.5^(bits - 1). The input is scaled by 1/2 and the output by 2 around
// the WaveShaper, so emulate that here.
const toneCrush = (x: number, bits: number) => {
  const step = Math.pow(0.5, bits - 1);
  return step * Math.floor(x / step + 0.5);
};

const db = (x: number) => 20 * Math.log10(x);

describe('crusher curve', () => {
  // The full range Dust (drums 16 → 10 bits, music 16 → 8.5) and Crunch (16 → 7) can reach.
  // A WaveShaper can't jump between levels, so an input right at a step boundary
  // gets an in-between value. Measured: -69 dB from Tone at 7 bits, -84 dB at the
  // starter beats' 12.6, and always well under the grit the crusher adds on purpose.
  for (const bits of [7, 8.5, 10, 12.6, 13.4, 16]) {
    it(`sounds like Tone.BitCrusher at ${bits} bits`, () => {
      const curve = crushCurve(bits);
      let sig = 0;
      let err = 0;
      let grit = 0;
      const n = 48000;
      for (let i = 0; i < n; i++) {
        // A 0.9 sine plus a little ramp, so samples land everywhere between steps.
        const x = 0.9 * Math.sin((2 * Math.PI * 97.3 * i) / 48000) + (i / n) * 1e-3;
        const ref = toneCrush(x, bits);
        const out = 2 * shapeAt(curve, x / 2);
        sig += x * x;
        err += (out - ref) ** 2;
        grit += (ref - x) ** 2;
      }
      expect(db(Math.sqrt(err / sig))).toBeLessThan(-65);
      // Where the crush is audible, the difference hides at least 15 dB under it.
      if (bits <= 10) expect(db(Math.sqrt(grit / err))).toBeGreaterThan(15);
    });
  }

  it('passes peaks up to +6 dB instead of clipping at 1', () => {
    const curve = crushCurve(12);
    for (const x of [1.2, -1.5, 1.9]) expect(Math.abs(2 * shapeAt(curve, x / 2) - toneCrush(x, 12))).toBeLessThan(1e-3);
  });
});
