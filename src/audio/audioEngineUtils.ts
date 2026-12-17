import type { DspPresetId } from '../core/dspPresets';
import { punchInSpliceAudio } from '../core/audioEditing';
import type { RecordedPitchPoint } from '../core/projectSerializer';
import type { InputChannelMode } from './recorderWorklet';
import { computeWaveformPeaks } from './audioEngineProjectIO';
import type { InternalHarpTrack, TrackMetaSnapshot } from './trackEditorService';

/**
 * 合并多个 Float32Array PCM 分片为单一连续缓冲区。
 */
export function mergeFloat32Chunks(chunks: readonly Float32Array[]): Float32Array {
  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return merged;
}

/**
 * 将多声道 AudioBuffer 均混为单声道 Float32Array（单声道直接返回副本）。
 */
export function mixAudioBufferToMono(buffer: AudioBuffer): Float32Array {
  if (buffer.numberOfChannels <= 1) {
    return buffer.getChannelData(0).slice();
  }
  const len = buffer.length;
  const chCount = buffer.numberOfChannels;
  const mono = new Float32Array(len);
  for (let c = 0; c < chCount; c++) {
    const ch = buffer.getChannelData(c);
    for (let i = 0; i < len; i++) {
      mono[i] += ch[i];
    }
  }
  const inv = 1 / chCount;
  for (let i = 0; i < len; i++) {
    mono[i] *= inv;
  }
  return mono;
}

/**
 * 根据输入通道模式从双声道输入提取单声道 PCM。
 */
export function demuxStereoToMono(
  ch0: Float32Array,
  ch1: Float32Array,
  channelCount: number,
  mode: InputChannelMode,
): Float32Array {
  const out = new Float32Array(ch0.length);
  if (mode === 'ch2') {
    out.set(ch1);
  } else if (mode === 'mix' && channelCount > 1) {
    for (let i = 0; i < ch0.length; i++) {
      out[i] = 0.5 * (ch0[i] + ch1[i]);
    }
  } else {
    out.set(ch0);
  }
  return out;
}

/**
 * 将内部音轨对象转换为对外暴露的元数据快照。
 */
export function toTrackMeta(t: InternalHarpTrack): TrackMetaSnapshot {
  return {
    id: t.id,
    name: t.name,
    presetId: t.presetId,
    fxBypass: Boolean(t.fxBypass),
    volume: t.volume,
    pan: t.pan ?? 0,
    muted: t.muted,
    solo: t.solo,
    offsetMs: t.offsetMs,
    fadeInMs: t.fadeInMs,
    fadeOutMs: t.fadeOutMs,
    durationSec: t.durationSec,
    peaks: t.peaks,
    pitchTrack: t.pitchTrack,
  };
}

/**
 * 计算当前所有音轨 PCM 缓冲区占用的总字节数（float32 = 4 bytes/sample）。
 */
export function computeTracksMemoryBytes(tracks: readonly InternalHarpTrack[]): number {
  return tracks.reduce(
    (sum, tr) => sum + tr.buffer.length * Math.max(1, tr.buffer.numberOfChannels) * 4,
    0,
  );
}

/**
 * 计算跟奏录音的自动延迟补偿偏移（毫秒）。
 */
export function computeAutoLatencyOffsetMs(
  recordingWithPlayAlong: boolean,
  latencyCompensationMs: number,
): number {
  return recordingWithPlayAlong && latencyCompensationMs !== 0 ? -latencyCompensationMs : 0;
}

/**
 * 将声像值限制在 [-1, 1] 区间内。
 */
export function clampPan(pan: number | undefined): number {
  return Math.max(-1, Math.min(1, pan ?? 0));
}

export interface BuildRecordedTrackOptions {
  id: string;
  name: string;
  presetId: DspPresetId;
  offsetMs: number;
  buffer: AudioBuffer;
  pitchFrames: readonly RecordedPitchPoint[];
}

/**
 * 构造新录制的内部音轨对象。
 */
export function buildRecordedInternalTrack(opts: BuildRecordedTrackOptions): InternalHarpTrack {
  return {
    id: opts.id,
    name: opts.name,
    presetId: opts.presetId,
    volume: 1.0,
    muted: false,
    solo: false,
    offsetMs: opts.offsetMs,
    fadeInMs: 15,
    fadeOutMs: 30,
    durationSec: opts.buffer.duration,
    peaks: computeWaveformPeaks(opts.buffer, 80),
    buffer: opts.buffer,
    pitchTrack: opts.pitchFrames.length > 0 ? [...opts.pitchFrames] : undefined,
  };
}

/**
 * 裁剪 Punch-In 补录轨道并在指定目标音轨上执行无缝交叉淡入淡出覆盖拼接。
 */
export function finalizePunchTrackBuffer(opts: {
  ctx: AudioContext;
  created: InternalHarpTrack;
  punchTarget: InternalHarpTrack | null;
  targetPunchSec: number;
  safeA: number;
  safeB: number;
  latencyCompensationMs: number;
}): { resultTrack: InternalHarpTrack; removeCreatedId?: string } {
  const { ctx, created, punchTarget, targetPunchSec, safeA, safeB, latencyCompensationMs } = opts;
  const maxSamples = Math.max(1, Math.round(targetPunchSec * created.buffer.sampleRate));
  if (created.buffer.length > maxSamples) {
    const trimmed = ctx.createBuffer(1, maxSamples, created.buffer.sampleRate);
    trimmed.copyToChannel(created.buffer.getChannelData(0).subarray(0, maxSamples), 0);
    created.buffer = trimmed;
    created.durationSec = trimmed.duration;
    created.peaks = computeWaveformPeaks(trimmed, 80);
  }

  if (punchTarget) {
    const baseCh = punchTarget.buffer.getChannelData(0);
    const punchCh = created.buffer.getChannelData(0);
    const punchStartSec = Math.max(0, safeA - latencyCompensationMs / 1000);
    const baseOffsetSec = punchTarget.offsetMs / 1000;
    const spliced = punchInSpliceAudio(
      baseCh,
      punchCh,
      punchTarget.buffer.sampleRate,
      baseOffsetSec,
      punchStartSec,
      15,
    );
    const nextBuf = ctx.createBuffer(1, spliced.samples.length, punchTarget.buffer.sampleRate);
    nextBuf.copyToChannel(new Float32Array(spliced.samples), 0);
    punchTarget.buffer = nextBuf;
    punchTarget.offsetMs = Math.round(spliced.offsetSec * 1000);
    punchTarget.durationSec = nextBuf.duration;
    punchTarget.peaks = computeWaveformPeaks(nextBuf, 80);
    return { resultTrack: punchTarget, removeCreatedId: created.id };
  }

  created.name = `补录 ${safeA.toFixed(1)}s-${safeB.toFixed(1)}s`;
  created.offsetMs = Math.round(safeA * 1000) - latencyCompensationMs;
  created.fadeInMs = 25;
  created.fadeOutMs = 35;
  return { resultTrack: created };
}

