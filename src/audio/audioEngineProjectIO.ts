import { BackingBeatGrid } from '../core/beatGridAnalyzer';
import { DspPreset, DspPresetId } from '../core/dspPresets';
import { HarmonicaKey, HarmonicaType } from '../core/harmonicaMap';
import { detectBackingKey } from '../core/keyDetector';
import { HarpPocketMode } from '../core/mixPocket';
import {
  BackingSectionMarker,
  CURRENT_PROJECT_SCHEMA_VERSION,
  HarpProjectFile,
  RecordedPitchPoint,
  SerializedJamConfig,
  SongLinkedScore,
  SongProjectMeta,
  audioBufferToWavBase64,
  base64ToArrayBuffer,
} from '../core/projectSerializer';

export interface ProjectTrackSnapshot {
  id: string;
  name: string;
  presetId: DspPresetId;
  volume: number;
  muted: boolean;
  solo: boolean;
  offsetMs: number;
  fadeInMs: number;
  fadeOutMs: number;
  durationSec: number;
  peaks: number[];
  buffer: AudioBuffer;
  pitchTrack?: RecordedPitchPoint[];
}

/** 计算波形缩略图峰值数组 */
export function computeWaveformPeaks(buffer: AudioBuffer, bars = 220): number[] {
  const ch0 = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(ch0.length / bars));
  const peaks: number[] = [];
  for (let i = 0; i < bars; i++) {
    let max = 0;
    const start = i * step;
    const end = Math.min(ch0.length, start + step);
    for (let j = start; j < end; j++) {
      const v = Math.abs(ch0[j]);
      if (v > max) max = v;
    }
    peaks.push(max);
  }
  return peaks;
}

export function serializeEngineProject(params: {
  harmonicaType: HarmonicaType;
  harmonicaKey: HarmonicaKey;
  a4Hz: number;
  backingBuffer: AudioBuffer | null;
  backingTrackName: string;
  backingVolume: number;
  tempoRate: number;
  pitchSemitones: number;
  loopEnabled: boolean;
  loopA: number;
  loopB: number;
  vocalCutStrength?: number;
  harpPocketMode?: HarpPocketMode;
  hqPitchEnabled?: boolean;
  beatGrid?: BackingBeatGrid | null;
  sectionMarkers?: BackingSectionMarker[];
  songMeta?: SongProjectMeta;
  linkedScore?: SongLinkedScore;
  jamConfig?: SerializedJamConfig;
  tracks: ProjectTrackSnapshot[];
  customPresets: DspPreset[];
}): HarpProjectFile {
  return {
    version: CURRENT_PROJECT_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    harmonicaType: params.harmonicaType,
    harmonicaKey: params.harmonicaKey,
    a4Hz: params.a4Hz,
    backingTrack: params.backingBuffer
      ? {
          name: params.backingTrackName || 'backing.wav',
          wavBase64: audioBufferToWavBase64(params.backingBuffer),
        }
      : null,
    backingParams: {
      volume: params.backingVolume,
      tempoRate: params.tempoRate,
      pitchSemitones: params.pitchSemitones,
      loopEnabled: params.loopEnabled,
      loopA: params.loopA,
      loopB: params.loopB,
      vocalCutStrength: params.vocalCutStrength,
      harpPocketMode: params.harpPocketMode,
      hqPitchEnabled: params.hqPitchEnabled,
    },
    tracks: params.tracks.map((t) => ({
      id: t.id,
      name: t.name,
      presetId: t.presetId,
      volume: t.volume,
      muted: t.muted,
      solo: t.solo,
      offsetMs: t.offsetMs,
      fadeInMs: t.fadeInMs,
      fadeOutMs: t.fadeOutMs,
      durationSec: t.durationSec,
      wavBase64: audioBufferToWavBase64(t.buffer),
      pitchTrack: t.pitchTrack,
    })),
    customPresets: params.customPresets,
    sectionMarkers: params.sectionMarkers,
    songMeta: params.songMeta,
    linkedScore: params.linkedScore,
    beatGrid: params.beatGrid,
    jamConfig: params.jamConfig,
  };
}

const yieldToUi = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

export async function serializeEngineProjectAsync(
  params: Parameters<typeof serializeEngineProject>[0],
  onProgress?: (progress: number, stage: string) => void
): Promise<HarpProjectFile> {
  const totalSteps = (params.backingBuffer ? 1 : 0) + params.tracks.length;
  let doneSteps = 0;

  let backingTrack: HarpProjectFile['backingTrack'] = null;
  if (params.backingBuffer) {
    onProgress?.(0.08, '正在打包伴奏音频...');
    await yieldToUi();
    backingTrack = {
      name: params.backingTrackName || 'backing.wav',
      wavBase64: audioBufferToWavBase64(params.backingBuffer),
    };
    doneSteps++;
    onProgress?.(0.1 + (doneSteps / Math.max(1, totalSteps)) * 0.55, '伴奏音频打包完成');
  }

  const encodedTracks: HarpProjectFile['tracks'] = [];
  for (let i = 0; i < params.tracks.length; i++) {
    const t = params.tracks[i];
    onProgress?.(
      0.1 + (doneSteps / Math.max(1, totalSteps)) * 0.55,
      `正在打包音轨 (${i + 1}/${params.tracks.length})：${t.name}`
    );
    await yieldToUi();
    encodedTracks.push({
      id: t.id,
      name: t.name,
      presetId: t.presetId,
      volume: t.volume,
      muted: t.muted,
      solo: t.solo,
      offsetMs: t.offsetMs,
      fadeInMs: t.fadeInMs,
      fadeOutMs: t.fadeOutMs,
      durationSec: t.durationSec,
      wavBase64: audioBufferToWavBase64(t.buffer),
      pitchTrack: t.pitchTrack,
    });
    doneSteps++;
  }

  onProgress?.(0.68, '正在整理工程元数据...');
  await yieldToUi();

  return {
    version: CURRENT_PROJECT_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    harmonicaType: params.harmonicaType,
    harmonicaKey: params.harmonicaKey,
    a4Hz: params.a4Hz,
    backingTrack,
    backingParams: {
      volume: params.backingVolume,
      tempoRate: params.tempoRate,
      pitchSemitones: params.pitchSemitones,
      loopEnabled: params.loopEnabled,
      loopA: params.loopA,
      loopB: params.loopB,
      vocalCutStrength: params.vocalCutStrength,
      harpPocketMode: params.harpPocketMode,
      hqPitchEnabled: params.hqPitchEnabled,
    },
    tracks: encodedTracks,
    customPresets: params.customPresets,
    sectionMarkers: params.sectionMarkers,
    songMeta: params.songMeta,
    linkedScore: params.linkedScore,
    beatGrid: params.beatGrid,
    jamConfig: params.jamConfig,
  };
}

export async function deserializeEngineProject(
  ctx: AudioContext,
  project: HarpProjectFile
): Promise<{
  a4Hz: number;
  backingTrackName: string;
  backingBuffer: AudioBuffer | null;
  backingPeakInfo: {
    name: string;
    durationSec: number;
    sampleRate: number;
    peaks: number[];
    detectedKey: ReturnType<typeof detectBackingKey>;
  } | null;
  tracks: ProjectTrackSnapshot[];
}> {
  const a4Hz = project.a4Hz || 440;
  let backingTrackName = '';
  let backingBuffer: AudioBuffer | null = null;
  let backingPeakInfo: {
    name: string;
    durationSec: number;
    sampleRate: number;
    peaks: number[];
    detectedKey: ReturnType<typeof detectBackingKey>;
  } | null = null;

  if (project.backingTrack) {
    const ab = base64ToArrayBuffer(project.backingTrack.wavBase64);
    const decoded = await ctx.decodeAudioData(ab);
    backingTrackName = project.backingTrack.name;
    backingBuffer = decoded;
    backingPeakInfo = {
      name: project.backingTrack.name,
      durationSec: decoded.duration,
      sampleRate: decoded.sampleRate,
      peaks: computeWaveformPeaks(decoded, 220),
      detectedKey: detectBackingKey(decoded.getChannelData(0), decoded.sampleRate, a4Hz),
    };
  }

  const tracks: ProjectTrackSnapshot[] = [];
  for (const st of project.tracks) {
    const ab = base64ToArrayBuffer(st.wavBase64);
    const decoded = await ctx.decodeAudioData(ab);
    tracks.push({
      id: st.id,
      name: st.name,
      presetId: st.presetId,
      volume: st.volume,
      muted: st.muted,
      solo: st.solo,
      offsetMs: st.offsetMs ?? 0,
      fadeInMs: st.fadeInMs ?? 0,
      fadeOutMs: st.fadeOutMs ?? 0,
      durationSec: decoded.duration,
      peaks: computeWaveformPeaks(decoded, 80),
      buffer: decoded,
      pitchTrack: st.pitchTrack,
    });
  }

  return {
    a4Hz,
    backingTrackName,
    backingBuffer,
    backingPeakInfo,
    tracks,
  };
}
