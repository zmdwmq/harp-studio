import { describe, expect, it } from 'vitest';
import { estimateJamRenderDurationSec, JAM_MAX_RENDER_DURATION_SEC } from '../../audio/jamBandEngine';
import { buildJamMixExportTrackName, resolveJamConfigForMixExport } from '../jamExportHelper';

describe('jamExportHelper', () => {
  it('prefers live engine JamConfig over stored config', () => {
    const engineCfg = {
      styleId: 'blues_rock' as const,
      keyPc: 7,
      bpm: 112,
      progressionId: 'blues12' as const,
      volumes: { drums: 0.9, bass: 0.8, comp: 0.7 },
      master: 0.85,
      loops: 2,
    };
    const storedCfg = {
      styleId: 'pop_ballad' as const,
      keyPc: 0,
      bpm: 80,
      progressionId: 'pop_1564' as const,
      volumes: { drums: 0.5, bass: 0.5, comp: 0.5 },
      master: 0.6,
      loops: 1,
    };

    const resolved = resolveJamConfigForMixExport(engineCfg, storedCfg);
    expect(resolved?.styleId).toBe('blues_rock');
    expect(resolved?.bpm).toBe(112);
    expect(buildJamMixExportTrackName(resolved!)).toBe('即兴伴奏_blues_rock_112BPM.wav');
  });

  it('falls back safely when only stored config is present', () => {
    const resolved = resolveJamConfigForMixExport(null, {
      styleId: 'unknown_style' as never,
      keyPc: 2,
      bpm: 96,
      progressionId: 'blues12',
      volumes: { drums: 0.8, bass: 0.85, comp: 0.7 },
      master: 0.8,
      loops: 0,
    });
    expect(resolved).not.toBeNull();
    expect(resolved?.styleId).toBe('blues_shuffle');
    expect(resolved?.loops).toBe(2);
    expect(resolveJamConfigForMixExport(null, undefined)).toBeNull();
  });

  it('detects when Jam render duration exceeds the 300s engine cap', () => {
    const shortEst = estimateJamRenderDurationSec({
      styleId: 'blues_shuffle',
      keyPc: 0,
      bpm: 120,
      progressionId: 'blues12',
      volumes: { drums: 0.85, bass: 0.85, comp: 0.75 },
      master: 0.8,
      loops: 2,
    });
    expect(shortEst.truncated).toBe(false);
    expect(shortEst.totalSec).toBeLessThan(JAM_MAX_RENDER_DURATION_SEC);

    const longEst = estimateJamRenderDurationSec({
      styleId: 'blues_shuffle',
      keyPc: 0,
      bpm: 45,
      progressionId: 'blues12',
      volumes: { drums: 0.85, bass: 0.85, comp: 0.75 },
      master: 0.8,
      loops: 16,
    });
    expect(longEst.truncated).toBe(true);
    expect(longEst.totalSec).toBeGreaterThan(JAM_MAX_RENDER_DURATION_SEC);
    expect(longEst.effectiveSec).toBe(JAM_MAX_RENDER_DURATION_SEC);
  });
});
