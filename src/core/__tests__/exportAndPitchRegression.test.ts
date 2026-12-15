import { describe, expect, it } from 'vitest';
import { encodeAudioBufferToFlac } from '../../audio/exportPipeline';
import {
  computeTimeDomainMeter,
  smoothAndMatchPitchFrame,
} from '../../audio/meterPitchProcessor';
import {
  buildDiagnosticsBundle,
  getExportOutcomes,
  recordExportOutcome,
  setDiagnosticsContextSnapshot,
} from '../diagnostics';
import { detectPitchYin } from '../pitchYin';

describe('exportPipeline & diagnostics regressions', () => {
  it('rejects oversized FLAC export before hitting native IPC limit', async () => {
    const win = globalThis as unknown as { window?: { __TAURI_INTERNALS__?: unknown } };
    const hadWindow = 'window' in win;
    const prevTauri = win.window?.__TAURI_INTERNALS__;
    if (!win.window) {
      win.window = {};
    }
    win.window.__TAURI_INTERNALS__ = {};

    try {
      const fakeLongBuffer = {
        sampleRate: 48000,
        numberOfChannels: 2,
        length: 48000 * 60 * 15, // 15 min stereo f32 > 256 MiB
        getChannelData: () => new Float32Array(0),
      } as unknown as AudioBuffer;

      await expect(encodeAudioBufferToFlac(fakeLongBuffer)).rejects.toThrow(/256 MB/);
    } finally {
      if (!hadWindow) {
        delete win.window;
      } else if (win.window) {
        if (prevTauri === undefined) {
          delete win.window.__TAURI_INTERNALS__;
        } else {
          win.window.__TAURI_INTERNALS__ = prevTauri;
        }
      }
    }
  });

  it('captures export outcomes and runtime context snapshot in diagnostics bundle', async () => {
    recordExportOutcome({
      kind: 'audio',
      format: 'wav',
      status: 'ok',
      durationMs: 124.6,
      bytes: 102400,
    });
    setDiagnosticsContextSnapshot({
      audioBackend: 'wasapi',
      bufferFrames: 256,
      micActive: true,
    });

    const outcomes = getExportOutcomes();
    expect(outcomes.length).toBeGreaterThan(0);
    expect(outcomes[outcomes.length - 1]).toMatchObject({
      kind: 'audio',
      format: 'wav',
      status: 'ok',
      durationMs: 125,
      bytes: 102400,
    });

    const bundle = await buildDiagnosticsBundle({ locale: 'zh' });
    expect(bundle.recentExports.length).toBeGreaterThan(0);
    expect(bundle.audioContext).toMatchObject({
      audioBackend: 'wasapi',
      bufferFrames: 256,
      micActive: true,
      locale: 'zh',
    });
  });
});

describe('meterPitchProcessor & YIN performance baseline', () => {
  it('computes RMS, peak, clipping and EMA-smoothed pitch match', () => {
    const buf = new Float32Array([0, 0.5, -1.0, 0.5]);
    const meter = computeTimeDomainMeter(buf);
    expect(meter.peak).toBeCloseTo(1.0, 5);
    expect(meter.clipping).toBe(true);
    expect(meter.rms).toBeCloseTo(Math.sqrt(1.5 / 4), 5);

    const lowConf = smoothAndMatchPitchFrame({
      rms: 0.1,
      peak: 0.2,
      clipping: false,
      rawFreq: 440,
      confidence: 0.5,
      prevSmoothedPitchHz: 438,
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
      a4Hz: 440,
      diatonicTuning: 'richter',
      chromaticTuning: 'solo',
    });
    expect(lowConf.nextSmoothedPitchHz).toBeNull();
    expect(lowConf.frame.pitchHz).toBeNull();

    const matched = smoothAndMatchPitchFrame({
      rms: 0.1,
      peak: 0.2,
      clipping: false,
      rawFreq: 440,
      confidence: 0.95,
      prevSmoothedPitchHz: 430,
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
      a4Hz: 440,
      diatonicTuning: 'richter',
      chromaticTuning: 'solo',
    });
    expect(matched.nextSmoothedPitchHz).toBeCloseTo(436.5, 4);
    expect(matched.frame.tuner?.noteName).toBe('A4');
  });

  it('detects 440Hz across 100 frames within performance regression budget', () => {
    const sampleRate = 48000;
    const frameSize = 2048;
    const sine = new Float32Array(frameSize);
    for (let i = 0; i < frameSize; i++) {
      sine[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / sampleRate);
    }

    const t0 = performance.now();
    let lastFreq = 0;
    for (let k = 0; k < 100; k++) {
      const res = detectPitchYin(sine, sampleRate);
      if (res) lastFreq = res.frequency;
    }
    const elapsedMs = performance.now() - t0;

    expect(lastFreq).toBeGreaterThan(437);
    expect(lastFreq).toBeLessThan(443);
    expect(elapsedMs).toBeLessThan(1500);
  });
});
