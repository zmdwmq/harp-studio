import { describe, expect, it } from 'vitest';
import {
  clampPan,
  computeAutoLatencyOffsetMs,
  computeTracksMemoryBytes,
  demuxStereoToMono,
  mergeFloat32Chunks,
  mixAudioBufferToMono,
  toTrackMeta,
} from '../audioEngineUtils';
import type { InternalHarpTrack } from '../trackEditorService';

function fakeAudioBuffer(channels: Float32Array[], sampleRate = 48000): AudioBuffer {
  const length = channels[0]?.length ?? 0;
  return {
    sampleRate,
    length,
    duration: length / sampleRate,
    numberOfChannels: channels.length,
    getChannelData: (c: number) => channels[c],
    copyFromChannel: () => {},
    copyToChannel: () => {},
  } as unknown as AudioBuffer;
}

describe('audioEngineUtils', () => {
  it('merges Float32Array chunks in order', () => {
    const merged = mergeFloat32Chunks([
      new Float32Array([0.1, 0.2]),
      new Float32Array(),
      new Float32Array([-0.3, 0.4]),
    ]);
    expect(Array.from(merged).map((n) => Number(n.toFixed(2)))).toEqual([0.1, 0.2, -0.3, 0.4]);
  });

  it('mixes multi-channel AudioBuffer to mono and copies mono buffer', () => {
    const stereo = fakeAudioBuffer([
      new Float32Array([0.6, -0.4]),
      new Float32Array([0.2, 0.4]),
    ]);
    expect(Array.from(mixAudioBufferToMono(stereo)).map((n) => Number(n.toFixed(2)))).toEqual([
      0.4, 0,
    ]);

    const monoSrc = new Float32Array([0.5, -0.5]);
    const mono = fakeAudioBuffer([monoSrc]);
    const mixedMono = mixAudioBufferToMono(mono);
    expect(Array.from(mixedMono)).toEqual([0.5, -0.5]);
    expect(mixedMono).not.toBe(monoSrc);
  });

  it('demuxes stereo input according to channel mode', () => {
    const ch0 = new Float32Array([0.8, -0.2]);
    const ch1 = new Float32Array([0.2, 0.6]);
    expect(Array.from(demuxStereoToMono(ch0, ch1, 2, 'ch1'))).toEqual(Array.from(ch0));
    expect(Array.from(demuxStereoToMono(ch0, ch1, 2, 'ch2'))).toEqual(Array.from(ch1));
    expect(Array.from(demuxStereoToMono(ch0, ch1, 2, 'mix')).map((n) => Number(n.toFixed(2)))).toEqual([
      0.5, 0.2,
    ]);
  });

  it('computes latency offset, clamps pan, converts track meta, and sums memory', () => {
    expect(computeAutoLatencyOffsetMs(true, 42)).toBe(-42);
    expect(computeAutoLatencyOffsetMs(false, 42)).toBe(0);
    expect(computeAutoLatencyOffsetMs(true, 0)).toBe(0);

    expect(clampPan(undefined)).toBe(0);
    expect(clampPan(-2.5)).toBe(-1);
    expect(clampPan(3)).toBe(1);
    expect(clampPan(0.35)).toBe(0.35);

    const buf = fakeAudioBuffer([new Float32Array(100), new Float32Array(100)]);
    const track: InternalHarpTrack = {
      id: 't1',
      name: 'Track 1',
      presetId: 'bright_folk',
      volume: 0.9,
      muted: false,
      solo: false,
      offsetMs: -15,
      fadeInMs: 10,
      fadeOutMs: 20,
      durationSec: 1,
      peaks: [0.2, 0.5],
      buffer: buf,
    };
    const meta = toTrackMeta(track);
    expect(meta.pan).toBe(0);
    expect(meta.name).toBe('Track 1');
    expect('buffer' in meta).toBe(false);
    expect(computeTracksMemoryBytes([track])).toBe(100 * 2 * 4);
  });
});
