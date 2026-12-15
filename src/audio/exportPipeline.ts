import {
  LoudnessNormalizeResult,
  LoudnessPresetId,
  LoudnessSelfCheckReport,
  evaluateLoudnessReport,
  getLoudnessPresetById,
  measureIntegratedLufs,
  normalizeAudioChannelsToLufs,
} from '../core/loudnessNormalizer';
import { encodeWav } from '../core/wavEncoder';
import { encodeMp3, encodeMp3Async } from '../core/mp3Encoder';
import { isTauriRuntime } from '../adapters/platformAdapter';
import { dspEncodeFlacRust } from '../adapters/tauriDspBridge';
import { OfflineMixParams, renderOfflineMix } from './mixRenderer';

export type ExportLoudnessSummary = LoudnessNormalizeResult & {
  presetId: LoudnessPresetId;
  targetLufs: number | null;
};

export async function analyzeMixLoudnessReport(
  params: OfflineMixParams,
  loudnessPresetId: LoudnessPresetId
): Promise<LoudnessSelfCheckReport | null> {
  const rendered = await renderOfflineMix(params);
  if (!rendered) return null;
  const { lufs, peakDb } = measureIntegratedLufs(
    [rendered.getChannelData(0), rendered.getChannelData(1)],
    rendered.sampleRate
  );
  return evaluateLoudnessReport(lufs, peakDb, loudnessPresetId);
}

export async function renderAndNormalizeMix(
  params: OfflineMixParams,
  loudnessPresetId: LoudnessPresetId,
  onStage?: (stage: 'render' | 'loudness') => void
): Promise<{ buffer: AudioBuffer | null; loudnessResult: ExportLoudnessSummary | null }> {
  onStage?.('render');
  const rendered = await renderOfflineMix(params);
  if (!rendered) {
    return { buffer: null, loudnessResult: null };
  }
  if (params.onlyTracks) {
    return { buffer: rendered, loudnessResult: null };
  }

  onStage?.('loudness');
  await new Promise<void>((r) => setTimeout(r, 0));
  const preset = getLoudnessPresetById(loudnessPresetId);
  const ch0 = rendered.getChannelData(0);
  const ch1 = rendered.getChannelData(1);

  if (preset.targetLufs !== null) {
    const result = normalizeAudioChannelsToLufs(
      [ch0, ch1],
      rendered.sampleRate,
      preset.targetLufs,
      preset.maxPeakDb
    );
    return {
      buffer: rendered,
      loudnessResult: {
        ...result,
        presetId: preset.id,
        targetLufs: preset.targetLufs,
      },
    };
  }

  const { lufs, peakDb } = measureIntegratedLufs([ch0, ch1], rendered.sampleRate);
  return {
    buffer: rendered,
    loudnessResult: {
      beforeLufs: lufs,
      afterLufs: lufs,
      gainDb: 0,
      peakDb,
      presetId: preset.id,
      targetLufs: null,
    },
  };
}

export function encodeAudioBufferToWav(buffer: AudioBuffer): Uint8Array {
  return encodeWav([buffer.getChannelData(0), buffer.getChannelData(1)], buffer.sampleRate);
}

export function encodeAudioBufferToMp3(buffer: AudioBuffer, kbps = 320): Uint8Array {
  return encodeMp3([buffer.getChannelData(0), buffer.getChannelData(1)], buffer.sampleRate, kbps);
}

export async function encodeAudioBufferToMp3Async(
  buffer: AudioBuffer,
  kbps = 320,
  onProgress?: (ratio: number) => void
): Promise<Uint8Array> {
  return encodeMp3Async(
    [buffer.getChannelData(0), buffer.getChannelData(1)],
    buffer.sampleRate,
    kbps,
    onProgress
  );
}

export async function encodeAudioBufferToFlac(buffer: AudioBuffer): Promise<Uint8Array | null> {
  if (!isTauriRuntime()) return null;
  return dspEncodeFlacRust([buffer.getChannelData(0), buffer.getChannelData(1)], buffer.sampleRate);
}
