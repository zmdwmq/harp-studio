import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyTruePeakBusLimiter,
  measureTruePeakDb,
  normalizeAudioChannelsToLufs,
} from '../loudnessNormalizer';
import {
  buildAudioDeviceFingerprint,
  lookupDeviceLatencyProfile,
  saveDeviceLatencyProfile,
} from '../deviceLatencyProfile';
import { schedulePlaybackGraph } from '../../audio/audioEnginePlayback';
import { DSP_PRESETS } from '../dspPresets';

describe('M57: True Peak Bus Limiter & Device Latency Profile', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      },
    });
  });

  it('detects 4x inter-sample overshoot and limits output strictly <= -1.0 dBTP', () => {
    const len = 4800;
    const left = new Float32Array(len);
    const right = new Float32Array(len);
    const pattern = [0.95, 0.95, -0.95, -0.95];
    for (let i = 0; i < len; i++) {
      left[i] = pattern[i % 4];
      right[i] = pattern[i % 4];
    }

    // 采样峰值仅 -0.45 dBFS，但 4x 帧间真实峰值超过 0 dBTP
    const rawTruePeakDb = measureTruePeakDb([left, right]);
    expect(rawTruePeakDb).toBeGreaterThan(0);

    const limited = applyTruePeakBusLimiter([left, right], -1.0);
    expect(limited.truePeakDb).toBeLessThanOrEqual(-1.0);
    expect(limited.gainReductionDb).toBeGreaterThan(0);
    expect(measureTruePeakDb([left, right])).toBeLessThanOrEqual(-1.0);

    const norm = normalizeAudioChannelsToLufs([left, right], 48000, -12, -1.0);
    expect(norm.truePeakDb ?? 0).toBeLessThanOrEqual(-1.0);
  });

  it('skips DSP chain creation and preserves raw dry buffer samples when track.fxBypass is true', () => {
    const rawSamples = new Float32Array([0.1, -0.25, 0.4, -0.15]);
    const drySnapshot = new Float32Array(rawSamples);
    const buffer = {
      duration: 0.5,
      length: rawSamples.length,
      numberOfChannels: 1,
      sampleRate: 48000,
      getChannelData: () => rawSamples,
    } as unknown as AudioBuffer;

    const createBiquadFilter = vi.fn();
    const connectCalls: unknown[] = [];
    const gainParam = {
      value: 1,
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
    };
    const tGain = { gain: gainParam, connect: vi.fn((dest: unknown) => connectCalls.push(dest)) };
    const tSrc = {
      buffer: null as AudioBuffer | null,
      connect: vi.fn((dest: unknown) => connectCalls.push(dest)),
      start: vi.fn(),
      onended: null as (() => void) | null,
    };
    const destination = { id: 'dest' };
    const ctx = {
      destination,
      createBufferSource: () => tSrc,
      createGain: () => tGain,
      createBiquadFilter,
    } as unknown as AudioContext;

    const preset = DSP_PRESETS.warm_chromatic;

    const sources = schedulePlaybackGraph({
      ctx,
      startOffset: 0,
      startAt: 0,
      includeTracks: true,
      effectiveBacking: null,
      backingGain: null,
      cachedHq: null,
      tempoRate: 1,
      pitchSemitones: 0,
      loopEnabled: false,
      loopA: 0,
      loopB: 0,
      harpPocketMode: 'off',
      audibleTracks: [
        {
          id: 't1',
          name: 'Take 1',
          presetId: 'warm',
          fxBypass: true,
          volume: 1,
          muted: false,
          solo: false,
          offsetMs: 0,
          fadeInMs: 0,
          fadeOutMs: 0,
          durationSec: 0.5,
          peaks: [0.4],
          buffer,
        },
      ],
      noiseGateEnabled: false,
      noiseGateThresholdDb: -45,
      resolvePreset: () => preset,
      onBackingUsingHqChange: vi.fn(),
      onBackingSourceCreated: vi.fn(),
      onBackingPitchNodeCreated: vi.fn(),
      onTrackSourceCreated: vi.fn(),
      onAllNonLoopSourcesEnded: vi.fn(),
    });

    expect(sources).toBe(1);
    expect(createBiquadFilter).not.toHaveBeenCalled();
    expect(tSrc.connect).toHaveBeenCalledWith(tGain);
    expect(Array.from(rawSamples)).toEqual(Array.from(drySnapshot));
  });

  it('matches device latency profile across browser prefix variations and restores calibrated latency', () => {
    const fp1 = buildAudioDeviceFingerprint({
      backend: 'wasapi',
      inputLabel: 'Default - Focusrite Scarlett Solo (USB Audio)',
      outputLabel: 'Speakers (Focusrite USB Audio)',
      sampleRate: 48000,
    });
    const fp2 = buildAudioDeviceFingerprint({
      backend: 'wasapi',
      inputLabel: 'Focusrite Scarlett Solo (USB Audio)',
      outputLabel: '默认 - Speakers (Focusrite USB Audio)',
      sampleRate: 48000,
    });
    expect(fp1).toBe(fp2);

    saveDeviceLatencyProfile(
      {
        backend: 'wasapi',
        inputLabel: 'Default - Focusrite Scarlett Solo (USB Audio)',
        outputLabel: 'Speakers (Focusrite USB Audio)',
        sampleRate: 48000,
      },
      14,
      'loopback'
    );

    const restored = lookupDeviceLatencyProfile({
      backend: 'wasapi',
      inputLabel: 'Focusrite Scarlett Solo (USB Audio)',
      outputLabel: 'Speakers (Focusrite USB Audio)',
      sampleRate: 48000,
    });
    expect(restored).not.toBeNull();
    expect(restored?.latencyMs).toBe(14);
    expect(restored?.method).toBe('loopback');
  });
});
