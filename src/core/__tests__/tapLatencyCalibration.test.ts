import { describe, expect, it } from 'vitest';
import {
  TAP_CALIBRATION_BEATS,
  TAP_CALIBRATION_BEAT_INTERVAL_SEC,
  TAP_CALIBRATION_LEAD_IN_SEC,
  analyzeTapCalibrationOffsets,
} from '../../audio/tapLatencyCalibration';

function makeBeatTimes(): number[] {
  return Array.from(
    { length: TAP_CALIBRATION_BEATS },
    (_, k) => TAP_CALIBRATION_LEAD_IN_SEC + k * TAP_CALIBRATION_BEAT_INTERVAL_SEC,
  );
}

function injectPulse(buf: Float32Array, sr: number, timeSec: number, amp = 0.5) {
  const start = Math.max(0, Math.round(timeSec * sr));
  for (let i = 0; i < 64 && start + i < buf.length; i++) {
    buf[start + i] = amp;
  }
}

describe('analyzeTapCalibrationOffsets', () => {
  it('computes median offset while ignoring beat 1 and an outlier', () => {
    const sr = 48000;
    const totalSec = 5.2;
    const buf = new Float32Array(Math.floor(sr * totalSec));
    const beats = makeBeatTimes();

    // Beat 0: warm-up way off (+200ms) -> should be dropped
    injectPulse(buf, sr, beats[0] + 0.2);
    // Beats 1..5: steady ~+42ms
    injectPulse(buf, sr, beats[1] + 0.042);
    injectPulse(buf, sr, beats[2] + 0.04);
    injectPulse(buf, sr, beats[3] + 0.044);
    injectPulse(buf, sr, beats[4] + 0.042);
    injectPulse(buf, sr, beats[5] + 0.041);
    // Beat 6: outlier (+280ms) -> filtered out
    injectPulse(buf, sr, beats[6] + 0.28);
    // Beat 7: +43ms
    injectPulse(buf, sr, beats[7] + 0.043);

    const res = analyzeTapCalibrationOffsets(buf, sr, beats);
    expect(res.ok).toBe(true);
    expect(res.latencyMs).toBeGreaterThanOrEqual(41);
    expect(res.latencyMs).toBeLessThanOrEqual(43);
    expect(res.usedCount).toBe(6);
  });

  it('supports negative (slightly early) offsets', () => {
    const sr = 48000;
    const buf = new Float32Array(Math.floor(sr * 5.2));
    const beats = makeBeatTimes();
    for (let k = 1; k < 6; k++) {
      injectPulse(buf, sr, beats[k] - 0.025);
    }

    const res = analyzeTapCalibrationOffsets(buf, sr, beats);
    expect(res.ok).toBe(true);
    expect(res.latencyMs).toBe(-25);
  });

  it('returns too_few_beats when signal is silent', () => {
    const sr = 48000;
    const buf = new Float32Array(Math.floor(sr * 5.2));
    const res = analyzeTapCalibrationOffsets(buf, sr, makeBeatTimes());
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('too_few_beats');
  });
});
