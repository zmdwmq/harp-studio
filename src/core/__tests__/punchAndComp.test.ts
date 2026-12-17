import { describe, expect, it } from 'vitest';
import { compAudioSegments, punchInSpliceAudio } from '../audioEditing';

describe('punchInSpliceAudio & compAudioSegments', () => {
  const sr = 1000;

  it('splices punch audio into middle of base track with smooth crossfade', () => {
    const base = new Float32Array(2000).fill(0.2); // 2.0s @ 1000Hz
    const punch = new Float32Array(500).fill(0.8); // 0.5s @ 1000Hz

    const res = punchInSpliceAudio(base, punch, sr, 0, 0.5, 15);
    expect(res.offsetSec).toBe(0);
    expect(res.samples.length).toBe(2000);

    // Before punch: untouched base
    expect(res.samples[100]).toBeCloseTo(0.2, 4);
    // Middle of punch: replaced by punch
    expect(res.samples[750]).toBeCloseTo(0.8, 4);
    // After punch: untouched base
    expect(res.samples[1500]).toBeCloseTo(0.2, 4);

    // Entry crossfade region (500..515) should transition monotonically from ~0.2 to ~0.8
    expect(res.samples[500]).toBeGreaterThan(0.2);
    expect(res.samples[500]).toBeLessThan(0.8);
    expect(res.samples[507]).toBeGreaterThan(res.samples[500]);
  });

  it('expands track bounds when punch extends past base end or starts earlier', () => {
    const base = new Float32Array(1000).fill(0.3); // 1.0s..2.0s
    const punchLater = new Float32Array(500).fill(0.6); // 1.8s..2.3s
    const resLate = punchInSpliceAudio(base, punchLater, sr, 1.0, 1.8, 15);
    expect(resLate.offsetSec).toBe(1.0);
    expect(resLate.samples.length).toBe(1300);
    expect(resLate.samples[1250]).toBeCloseTo(0.6, 4);

    const punchEarly = new Float32Array(400).fill(0.5); // 0.5s..0.9s
    const resEarly = punchInSpliceAudio(base, punchEarly, sr, 1.0, 0.5, 15);
    expect(resEarly.offsetSec).toBe(0.5);
    expect(resEarly.samples.length).toBe(1500);
  });

  it('handles empty base or empty punch safely', () => {
    const punch = new Float32Array(200).fill(0.4);
    const resNoBase = punchInSpliceAudio(new Float32Array(0), punch, sr, 0, 1.2, 15);
    expect(resNoBase.offsetSec).toBe(1.2);
    expect(resNoBase.samples.length).toBe(200);

    const base = new Float32Array(300).fill(0.1);
    const resNoPunch = punchInSpliceAudio(base, new Float32Array(0), sr, 0.5, 0.6, 15);
    expect(resNoPunch.offsetSec).toBe(0.5);
    expect(resNoPunch.samples.length).toBe(300);
  });

  it('comps multiple segments with 15ms crossfade', () => {
    const take1 = new Float32Array(1000).fill(0.25);
    const take2 = new Float32Array(1000).fill(0.75);
    const out = compAudioSegments(
      [
        { samples: take1, startSec: 0, endSec: 0.5 },
        { samples: take2, startSec: 0.5, endSec: 1.0 },
      ],
      sr,
      15
    );
    expect(out.length).toBe(1000 - 15);
    expect(out[50]).toBeCloseTo(0.25, 4);
    expect(out[out.length - 50]).toBeCloseTo(0.75, 4);
  });
});
