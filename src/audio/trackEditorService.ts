import { DspPreset, DspPresetId } from '../core/dspPresets';
import { RecordedPitchPoint } from '../core/projectSerializer';
import { SmartMasterResult, analyzeTrackForMastering, detectAudioTakes } from '../core/audioAnalysis';
import {
  applySpectralNoiseReduction,
  estimateNoiseProfileAuto,
} from '../core/spectralNoiseReduction';
import {
  attenuateBreathSegments,
  compAudioSegments,
  removeClicksDeClicker,
  silenceAudioRegion,
  suppressAirPops,
  trimAudioRegion,
} from '../core/audioEditing';
import { isTauriRuntime } from '../adapters/platformAdapter';
import {
  dspDenoiseChannelRust,
  dspEstimateNoiseProfileAutoRust,
} from '../adapters/tauriDspBridge';
import { computeWaveformPeaks } from './audioEngineProjectIO';

export interface TrackMetaSnapshot {
  id: string;
  name: string;
  presetId: DspPresetId;
  fxBypass?: boolean;
  volume: number;
  pan?: number;
  muted: boolean;
  solo: boolean;
  offsetMs: number;
  fadeInMs: number;
  fadeOutMs: number;
  durationSec: number;
  peaks: number[];
  pitchTrack?: RecordedPitchPoint[];
}

export interface InternalHarpTrack extends TrackMetaSnapshot {
  buffer: AudioBuffer;
}

/** 音轨编辑撤销/重做栈（默认最多保留 12 步且限制独立音频缓存上限，避免长曲目内存飙升） */
export class TrackUndoHistory<T extends { peaks: number[] }> {
  private undoStack: T[][] = [];
  private redoStack: T[][] = [];
  private readonly maxSteps: number;
  private readonly maxRetainedBytes: number;
  private readonly estimateItemBytes?: (item: T) => number;
  private readonly getBufferKey?: (item: T) => unknown;

  constructor(
    maxSteps = 12,
    maxRetainedBytes = 128 * 1024 * 1024,
    estimateItemBytes?: (item: T) => number,
    getBufferKey?: (item: T) => unknown
  ) {
    this.maxSteps = Math.max(1, maxSteps);
    this.maxRetainedBytes = Math.max(0, maxRetainedBytes);
    this.estimateItemBytes = estimateItemBytes;
    this.getBufferKey = getBufferKey;
  }

  private cloneSnapshot(items: T[]): T[] {
    return items.map((item) => ({ ...item, peaks: [...item.peaks] }));
  }

  getUniqueRetainedBytes(activeItems: T[] = []): number {
    if (!this.estimateItemBytes) return 0;
    const activeKeys = new Set<unknown>();
    if (this.getBufferKey) {
      for (const item of activeItems) {
        activeKeys.add(this.getBufferKey(item));
      }
    }
    const seen = new Set<unknown>();
    let total = 0;
    for (const stack of [this.undoStack, this.redoStack]) {
      for (const snap of stack) {
        for (const item of snap) {
          const key = this.getBufferKey ? this.getBufferKey(item) : item;
          if (activeKeys.has(key) || seen.has(key)) continue;
          seen.add(key);
          total += this.estimateItemBytes(item);
        }
      }
    }
    return total;
  }

  push(items: T[]): void {
    this.undoStack.push(this.cloneSnapshot(items));
    this.redoStack = [];
    while (
      this.undoStack.length > 1 &&
      (this.undoStack.length > this.maxSteps ||
        (this.maxRetainedBytes > 0 && this.getUniqueRetainedBytes([]) > this.maxRetainedBytes))
    ) {
      this.undoStack.shift();
    }
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  undo(current: T[]): T[] | null {
    const prev = this.undoStack.pop();
    if (!prev) return null;
    this.redoStack.push(this.cloneSnapshot(current));
    return prev;
  }

  redo(current: T[]): T[] | null {
    const next = this.redoStack.pop();
    if (!next) return null;
    this.undoStack.push(this.cloneSnapshot(current));
    return next;
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
}

export async function denoiseTrackBuffer(
  ctx: BaseAudioContext,
  sourceBuffer: AudioBuffer,
  capturedNoiseProfile: Float32Array | null
): Promise<{ buffer: AudioBuffer; peaks: number[]; usedCapturedProfile: boolean }> {
  const sr = sourceBuffer.sampleRate;
  const usedCapturedProfile = capturedNoiseProfile !== null;
  const useRust = isTauriRuntime();
  const profile =
    capturedNoiseProfile ??
    (useRust
      ? await dspEstimateNoiseProfileAutoRust(sourceBuffer.getChannelData(0)).catch(() =>
          estimateNoiseProfileAuto(sourceBuffer.getChannelData(0))
        )
      : estimateNoiseProfileAuto(sourceBuffer.getChannelData(0)));

  const outBuf = ctx.createBuffer(sourceBuffer.numberOfChannels, sourceBuffer.length, sr);
  for (let c = 0; c < sourceBuffer.numberOfChannels; c++) {
    const chData = sourceBuffer.getChannelData(c);
    const denoised = useRust
      ? await dspDenoiseChannelRust(chData, profile).catch(() =>
          applySpectralNoiseReduction(chData, profile)
        )
      : applySpectralNoiseReduction(chData, profile);
    outBuf.copyToChannel(new Float32Array(denoised), c);
  }
  return { buffer: outBuf, peaks: computeWaveformPeaks(outBuf, 80), usedCapturedProfile };
}

export function silenceTrackBuffer(
  ctx: BaseAudioContext,
  sourceBuffer: AudioBuffer,
  startSec: number,
  endSec: number
): { buffer: AudioBuffer; peaks: number[] } {
  const sr = sourceBuffer.sampleRate;
  const outBuf = ctx.createBuffer(sourceBuffer.numberOfChannels, sourceBuffer.length, sr);
  for (let c = 0; c < sourceBuffer.numberOfChannels; c++) {
    const processed = silenceAudioRegion(sourceBuffer.getChannelData(c), sr, startSec, endSec);
    outBuf.copyToChannel(new Float32Array(processed), c);
  }
  return { buffer: outBuf, peaks: computeWaveformPeaks(outBuf, 80) };
}

export function trimTrackBuffer(
  ctx: BaseAudioContext,
  sourceBuffer: AudioBuffer,
  startSec: number,
  endSec: number
): { buffer: AudioBuffer; peaks: number[]; offsetDeltaMs: number } | null {
  const sr = sourceBuffer.sampleRate;
  const firstTrimmed = trimAudioRegion(sourceBuffer.getChannelData(0), sr, startSec, endSec);
  if (firstTrimmed.length < 64) return null;
  const outBuf = ctx.createBuffer(sourceBuffer.numberOfChannels, firstTrimmed.length, sr);
  outBuf.copyToChannel(new Float32Array(firstTrimmed), 0);
  for (let c = 1; c < sourceBuffer.numberOfChannels; c++) {
    const chTrimmed = trimAudioRegion(sourceBuffer.getChannelData(c), sr, startSec, endSec);
    outBuf.copyToChannel(new Float32Array(chTrimmed), c);
  }
  return {
    buffer: outBuf,
    peaks: computeWaveformPeaks(outBuf, 80),
    offsetDeltaMs: Math.round(Math.max(0, startSec) * 1000),
  };
}

export function declickTrackBuffer(
  ctx: BaseAudioContext,
  sourceBuffer: AudioBuffer
): { buffer: AudioBuffer; peaks: number[]; clicksRemoved: number } {
  const sr = sourceBuffer.sampleRate;
  const outBuf = ctx.createBuffer(sourceBuffer.numberOfChannels, sourceBuffer.length, sr);
  let totalClicks = 0;
  for (let c = 0; c < sourceBuffer.numberOfChannels; c++) {
    const res = removeClicksDeClicker(sourceBuffer.getChannelData(c), sr);
    totalClicks += res.clicksRemoved;
    outBuf.copyToChannel(new Float32Array(res.output), c);
  }
  return { buffer: outBuf, peaks: computeWaveformPeaks(outBuf, 80), clicksRemoved: totalClicks };
}

export function debreathTrackBuffer(
  ctx: BaseAudioContext,
  sourceBuffer: AudioBuffer
): { buffer: AudioBuffer; peaks: number[]; breathRegions: number } {
  const sr = sourceBuffer.sampleRate;
  const outBuf = ctx.createBuffer(sourceBuffer.numberOfChannels, sourceBuffer.length, sr);
  let totalRegions = 0;
  for (let c = 0; c < sourceBuffer.numberOfChannels; c++) {
    const res = attenuateBreathSegments(sourceBuffer.getChannelData(c), sr, 12);
    totalRegions += res.breathRegions;
    outBuf.copyToChannel(new Float32Array(res.output), c);
  }
  return { buffer: outBuf, peaks: computeWaveformPeaks(outBuf, 80), breathRegions: totalRegions };
}

export function depopTrackBuffer(
  ctx: BaseAudioContext,
  sourceBuffer: AudioBuffer
): { buffer: AudioBuffer; peaks: number[]; popsSuppressed: number } {
  const sr = sourceBuffer.sampleRate;
  const outBuf = ctx.createBuffer(sourceBuffer.numberOfChannels, sourceBuffer.length, sr);
  let totalPops = 0;
  for (let c = 0; c < sourceBuffer.numberOfChannels; c++) {
    const res = suppressAirPops(sourceBuffer.getChannelData(c), sr, 10);
    totalPops += res.popsSuppressed;
    outBuf.copyToChannel(new Float32Array(res.output), c);
  }
  return { buffer: outBuf, peaks: computeWaveformPeaks(outBuf, 80), popsSuppressed: totalPops };
}

export function compTrackSegments(
  ctx: BaseAudioContext,
  resolved: { track: InternalHarpTrack; startSec: number; endSec: number }[],
  nextTrackId: string,
  nextTrackSeq: number
): InternalHarpTrack | null {
  if (resolved.length === 0) return null;
  const sr = resolved[0].track.buffer.sampleRate;
  const comped = compAudioSegments(
    resolved.map((r) => ({
      samples: r.track.buffer.getChannelData(0),
      startSec: r.startSec,
      endSec: r.endSec,
    })),
    sr,
    15
  );
  if (comped.length === 0) return null;

  const outBuf = ctx.createBuffer(1, comped.length, sr);
  outBuf.copyToChannel(new Float32Array(comped), 0);
  return {
    id: nextTrackId,
    name: `Comp 精选主轨 #${nextTrackSeq}`,
    presetId: resolved[0].track.presetId,
    volume: 1.0,
    muted: false,
    solo: false,
    offsetMs: Math.round(Math.max(0, resolved[0].startSec) * 1000),
    fadeInMs: 15,
    fadeOutMs: 30,
    durationSec: outBuf.duration,
    peaks: computeWaveformPeaks(outBuf, 80),
    buffer: outBuf,
  };
}

export function smartMasterTrackBuffer(target: InternalHarpTrack): {
  result: SmartMasterResult;
  customPreset: DspPreset;
} {
  const ch0 = target.buffer.getChannelData(0);
  const result = analyzeTrackForMastering(ch0, target.buffer.sampleRate);
  const customPreset: DspPreset = {
    ...result.preset,
    id: `smart_master_${target.id}`,
    name: `母带·${target.name.slice(0, 8)}`,
  };
  return { result: { ...result, preset: customPreset }, customPreset };
}

export function splitTrackIntoTakeBuffers(
  ctx: BaseAudioContext,
  target: InternalHarpTrack,
  allocSeq: () => number
): { createdTracks: InternalHarpTrack[]; splitCount: number } {
  const sr = target.buffer.sampleRate;
  const ch0 = target.buffer.getChannelData(0);
  const segments = detectAudioTakes(ch0, sr);
  if (segments.length <= 1) {
    return { createdTracks: [], splitCount: segments.length };
  }

  const createdTracks: InternalHarpTrack[] = segments.map((seg, idx) => {
    const len = Math.max(1, seg.endSample - seg.startSample);
    const segBuf = ctx.createBuffer(target.buffer.numberOfChannels, len, sr);
    for (let c = 0; c < target.buffer.numberOfChannels; c++) {
      const srcData = target.buffer.getChannelData(c);
      segBuf.copyToChannel(srcData.slice(seg.startSample, seg.endSample), c);
    }
    const trackNum = allocSeq();
    return {
      id: `track-${Date.now()}-${trackNum}-${idx}`,
      name: `${target.name} · Take ${idx + 1}`,
      presetId: target.presetId,
      volume: target.volume,
      muted: idx !== 0, // 默认只开启 Take 1，其余静音方便试听对比
      solo: false,
      offsetMs: target.offsetMs + Math.round(seg.startSec * 1000),
      fadeInMs: 15,
      fadeOutMs: 30,
      durationSec: segBuf.duration,
      peaks: computeWaveformPeaks(segBuf, 80),
      buffer: segBuf,
    };
  });

  return { createdTracks, splitCount: segments.length };
}
