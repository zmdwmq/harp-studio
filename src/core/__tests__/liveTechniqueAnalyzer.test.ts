import { describe, expect, it } from 'vitest';
import {
  LivePitchSample,
  analyzeLiveBend,
  analyzeLiveVibrato,
} from '../liveTechniqueAnalyzer';

function makeSample(
  timeMs: number,
  midiFloat: number,
  overrides: Partial<LivePitchSample> = {}
): LivePitchSample {
  return {
    timeMs,
    freqHz: 440 * Math.pow(2, (midiFloat - 69) / 12),
    midiFloat,
    hole: 3,
    holeLabel: '3',
    action: 'draw',
    targetMidi: Math.round(midiFloat),
    centsOffset: 0,
    ...overrides,
  };
}

describe('liveTechniqueAnalyzer', () => {
  it('detects steady straight note vs locked bend vs overshoot rebound', () => {
    const straight: LivePitchSample[] = Array.from({ length: 15 }, (_, i) =>
      makeSample(i * 33, 71.0)
    );
    const straightRes = analyzeLiveBend(straight, 1500, 71);
    expect(straightRes.active).toBe(false);
    expect(straightRes.bendSemitones).toBeCloseTo(0, 1);
    expect(straightRes.holdStabilityCents).toBeLessThanOrEqual(5);

    const lockedBend: LivePitchSample[] = Array.from({ length: 15 }, (_, i) =>
      makeSample(i * 33, 70.0, { action: 'draw_bend', targetMidi: 70 })
    );
    const bendRes = analyzeLiveBend(lockedBend, 1500, 71);
    expect(bendRes.active).toBe(true);
    expect(bendRes.bendSemitones).toBeCloseTo(-1.0, 1);
    expect(bendRes.lockLabel).toContain('极稳');

    const overshootSamples: LivePitchSample[] = [
      makeSample(0, 71.0),
      makeSample(100, 70.3, { action: 'draw_bend', targetMidi: 70 }),
      makeSample(200, 69.65, { action: 'draw_bend', targetMidi: 70 }), // over-bent by 35¢
      makeSample(300, 70.0, { action: 'draw_bend', targetMidi: 70 }),
      makeSample(400, 70.0, { action: 'draw_bend', targetMidi: 70 }),
    ];
    const overRes = analyzeLiveBend(overshootSamples, 1500, 71);
    expect(overRes.active).toBe(true);
    expect(overRes.overshootCents).toBeGreaterThanOrEqual(30);
    expect(overRes.lockLabel).toContain('过冲');
  });

  it('measures synthetic 5.5 Hz ±28c vibrato accurately', () => {
    const samples: LivePitchSample[] = [];
    const dtMs = 25; // 40 fps
    const totalFrames = 60; // 1.5s
    for (let i = 0; i < totalFrames; i++) {
      const tSec = (i * dtMs) / 1000;
      const cents = 28 * Math.sin(2 * Math.PI * 5.5 * tSec);
      samples.push(makeSample(i * dtMs, 72 + cents / 100, { hole: 4, holeLabel: '4', action: 'blow' }));
    }

    const vib = analyzeLiveVibrato(samples, 1800);
    expect(vib.active).toBe(true);
    expect(vib.rateHz).not.toBeNull();
    expect(vib.rateHz!).toBeGreaterThanOrEqual(5.1);
    expect(vib.rateHz!).toBeLessThanOrEqual(5.9);
    expect(vib.depthCents).toBeGreaterThanOrEqual(24);
    expect(vib.depthCents).toBeLessThanOrEqual(32);
    expect(vib.regularityPct!).toBeGreaterThanOrEqual(85);
  });

  it('reports inactive vibrato on flat steady tone', () => {
    const flat = Array.from({ length: 40 }, (_, i) =>
      makeSample(i * 30, 72.0, { hole: 4, holeLabel: '4', action: 'blow' })
    );
    const vib = analyzeLiveVibrato(flat, 1800);
    expect(vib.active).toBe(false);
  });
});
