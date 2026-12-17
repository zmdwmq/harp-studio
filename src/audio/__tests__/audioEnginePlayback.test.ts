import { describe, expect, it, vi } from 'vitest';
import { DSP_PRESETS, type DspPreset, type DspPresetId } from '../../core/dspPresets';
import { schedulePlaybackGraph } from '../audioEnginePlayback';
import type { InternalHarpTrack } from '../trackEditorService';

vi.mock('../DspChain', () => ({
  createDspChain: vi.fn(() => ({
    input: { connect: vi.fn() },
    output: { connect: vi.fn() },
  })),
}));

vi.mock('../mixRenderer', () => ({
  applyNoiseGateToBuffer: vi.fn((_ctx: AudioContext, buf: AudioBuffer) => buf),
  applyTrackFadeEnvelope: vi.fn(),
}));

vi.mock('../pitchShifterWorklet', () => ({
  createPitchShifterNode: vi.fn(() => ({
    connect: vi.fn(),
  })),
}));

interface MockSourceNode {
  buffer: AudioBuffer | null;
  playbackRate: { value: number };
  detune: { value: number };
  loop: boolean;
  loopStart: number;
  loopEnd: number;
  onended: (() => void) | null;
  connect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
}

function makeAudioBuffer(durationSec = 4, sampleRate = 48000, channels = 1): AudioBuffer {
  const length = Math.floor(durationSec * sampleRate);
  const channelData = Array.from({ length: channels }, () => new Float32Array(length));
  return {
    duration: durationSec,
    length,
    numberOfChannels: channels,
    sampleRate,
    getChannelData: (c: number) => channelData[c] ?? channelData[0],
    copyToChannel: (src: Float32Array, c: number) => {
      channelData[c]?.set(src);
    },
  } as unknown as AudioBuffer;
}

function createMockAudioContext() {
  const sources: MockSourceNode[] = [];
  const ctx = {
    currentTime: 10,
    destination: { id: 'dest' },
    createBufferSource: vi.fn(() => {
      const src: MockSourceNode = {
        buffer: null,
        playbackRate: { value: 1 },
        detune: { value: 0 },
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        onended: null,
        connect: vi.fn(),
        start: vi.fn(),
      };
      sources.push(src);
      return src;
    }),
    createGain: vi.fn(() => ({
      gain: {
        value: 1,
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
    })),
    createStereoPanner: vi.fn(() => ({
      pan: { value: 0 },
      connect: vi.fn(),
    })),
    createBuffer: vi.fn((ch: number, len: number, sr: number) =>
      makeAudioBuffer(len / sr, sr, ch),
    ),
  } as unknown as AudioContext;
  return { ctx, sources };
}

const dummyPreset: DspPreset = DSP_PRESETS.dry;

function makeTrack(id: string, durationSec = 2, offsetMs = 0): InternalHarpTrack {
  return {
    id,
    name: id,
    buffer: makeAudioBuffer(durationSec),
    volume: 0.8,
    pan: 0.25,
    muted: false,
    solo: false,
    presetId: dummyPreset.id as DspPresetId,
    offsetMs,
    fadeInMs: 0,
    fadeOutMs: 0,
    durationSec,
    peaks: [0.1, 0.2],
  };
}

describe('audioEnginePlayback.schedulePlaybackGraph', () => {
  it('schedules backing + audible tracks and fires onAllNonLoopSourcesEnded once all end', () => {
    const { ctx, sources } = createMockAudioContext();
    const backingBuf = makeAudioBuffer(8);
    const backingGain = ctx.createGain();
    const onAllEnded = vi.fn();
    const onTrackCreated = vi.fn();
    const onBackingCreated = vi.fn();
    const onUsingHq = vi.fn();

    const remaining = schedulePlaybackGraph({
      ctx,
      startOffset: 0,
      startAt: 10.05,
      includeTracks: true,
      effectiveBacking: backingBuf,
      backingGain,
      cachedHq: null,
      tempoRate: 1.0,
      pitchSemitones: 0,
      loopEnabled: false,
      loopA: 0,
      loopB: 0,
      harpPocketMode: 'off',
      audibleTracks: [makeTrack('t1', 3, 500), makeTrack('t2', 2, 0)],
      noiseGateEnabled: true,
      noiseGateThresholdDb: -50,
      resolvePreset: () => dummyPreset,
      onBackingUsingHqChange: onUsingHq,
      onBackingSourceCreated: onBackingCreated,
      onBackingPitchNodeCreated: vi.fn(),
      onTrackSourceCreated: onTrackCreated,
      onAllNonLoopSourcesEnded: onAllEnded,
    });

    expect(remaining).toBe(3);
    expect(onUsingHq).toHaveBeenCalledWith(false);
    expect(onBackingCreated).toHaveBeenCalledTimes(1);
    expect(onTrackCreated).toHaveBeenCalledTimes(2);
    expect(sources).toHaveLength(3);

    // Trigger onended for first two sources: callback should NOT fire yet
    sources[0].onended?.();
    sources[1].onended?.();
    expect(onAllEnded).not.toHaveBeenCalled();

    // Trigger onended for the final source
    sources[2].onended?.();
    expect(onAllEnded).toHaveBeenCalledTimes(1);
  });

  it('configures HQ cached loop bounds scaled by tempoRate and creates pitch node when rate != 1', () => {
    const { ctx, sources } = createMockAudioContext();
    const hqBuf = makeAudioBuffer(10);
    const backingGain = ctx.createGain();
    const onAllEnded = vi.fn();
    const onUsingHq = vi.fn();

    const remaining = schedulePlaybackGraph({
      ctx,
      startOffset: 2.0,
      startAt: 10.05,
      includeTracks: false,
      effectiveBacking: makeAudioBuffer(10),
      backingGain,
      cachedHq: hqBuf,
      tempoRate: 0.8,
      pitchSemitones: 0,
      loopEnabled: true,
      loopA: 1.6,
      loopB: 6.4,
      harpPocketMode: 'off',
      audibleTracks: [],
      noiseGateEnabled: false,
      noiseGateThresholdDb: -50,
      resolvePreset: () => dummyPreset,
      onBackingUsingHqChange: onUsingHq,
      onBackingSourceCreated: vi.fn(),
      onBackingPitchNodeCreated: vi.fn(),
      onTrackSourceCreated: vi.fn(),
      onAllNonLoopSourcesEnded: onAllEnded,
    });

    expect(remaining).toBe(0);
    expect(onUsingHq).toHaveBeenCalledWith(true);
    expect(sources[0].loop).toBe(true);
    expect(sources[0].loopStart).toBeCloseTo(2.0, 5);
    expect(sources[0].loopEnd).toBeCloseTo(8.0, 5);
    expect(sources[0].start).toHaveBeenCalledWith(10.05, 2.5);
  });

  it('attaches pitch shifter node when pitchSemitones != 0 without cachedHq', () => {
    const { ctx } = createMockAudioContext();
    const onPitchCreated = vi.fn();

    schedulePlaybackGraph({
      ctx,
      startOffset: 0,
      startAt: 10.05,
      includeTracks: false,
      effectiveBacking: makeAudioBuffer(5),
      backingGain: ctx.createGain(),
      cachedHq: null,
      tempoRate: 1.0,
      pitchSemitones: 2,
      loopEnabled: false,
      loopA: 0,
      loopB: 0,
      harpPocketMode: 'off',
      audibleTracks: [],
      noiseGateEnabled: false,
      noiseGateThresholdDb: -50,
      resolvePreset: () => dummyPreset,
      onBackingUsingHqChange: vi.fn(),
      onBackingSourceCreated: vi.fn(),
      onBackingPitchNodeCreated: onPitchCreated,
      onTrackSourceCreated: vi.fn(),
      onAllNonLoopSourcesEnded: vi.fn(),
    });

    expect(onPitchCreated).toHaveBeenCalledTimes(1);
  });
});
