import { BackingBeatGrid } from './beatGridAnalyzer';
import { DspPreset, DspPresetId } from './dspPresets';
import { BreathAction, HarmonicaKey, HarmonicaType } from './harmonicaMap';
import {
  JamProgressionId,
  JamStyleId,
  isJamProgressionId,
  isJamStyleId,
} from './jamStyles';
import { HarpPocketMode } from './mixPocket';
import { encodeWav } from './wavEncoder';

export interface SerializedJamConfig {
  styleId: JamStyleId;
  keyPc: number;
  bpm: number;
  progressionId: JamProgressionId;
  customText?: string;
  volumes: { drums: number; bass: number; comp: number };
  master: number;
  loops: number;
}

export interface BackingSectionMarker {
  id: string;
  label: string;
  startSec: number;
  endSec: number;
}

export interface RecordedPitchPoint {
  tSec: number;
  holeLabel: string;
  cents: number;
  isBend: boolean;
  targetMidi?: number;
  action?: BreathAction;
}

export interface SerializedTrack {
  id: string;
  name: string;
  presetId: DspPresetId;
  fxBypass?: boolean;
  volume: number;
  muted: boolean;
  solo: boolean;
  offsetMs?: number;
  fadeInMs?: number;
  fadeOutMs?: number;
  durationSec: number;
  wavBase64: string;
  pitchTrack?: RecordedPitchPoint[];
}

export const CURRENT_PROJECT_SCHEMA_VERSION = 2;

export type SongMasteryLevel = 'learning' | 'practicing' | 'mastered';

export interface SongLinkedScore {
  title: string;
  bpm: number;
  key: HarmonicaKey;
  notation: string;
  author?: string;
}

export interface SongProjectMeta {
  id: string;
  title: string;
  artist?: string;
  tags?: string[];
  bpm?: number;
  mastery?: SongMasteryLevel;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface HarpProjectFile {
  version: number;
  savedAt: string;
  harmonicaType: HarmonicaType;
  harmonicaKey: HarmonicaKey;
  a4Hz: number;
  backingTrack: {
    name: string;
    wavBase64: string;
  } | null;
  backingParams: {
    volume: number;
    tempoRate: number;
    pitchSemitones: number;
    loopEnabled: boolean;
    loopA: number;
    loopB: number;
    vocalCutStrength?: number;
    harpPocketMode?: HarpPocketMode;
    hqPitchEnabled?: boolean;
  };
  tracks: SerializedTrack[];
  customPresets: DspPreset[];
  sectionMarkers?: BackingSectionMarker[];
  songMeta?: SongProjectMeta;
  linkedScore?: SongLinkedScore;
  beatGrid?: BackingBeatGrid | null;
  jamConfig?: SerializedJamConfig;
}

export interface MigratedProjectResult {
  project: HarpProjectFile;
  warnings: string[];
}

/**
 * 校验并迁移历史/部分缺失字段的 `.harpproj` 工程结构，避免老工程升级后崩溃。
 */
export function migrateProjectData(raw: unknown): MigratedProjectResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid project root object');
  }
  const obj = raw as Record<string, unknown>;
  const warnings: string[] = [];

  const rawVersion = obj.version;
  if (rawVersion !== undefined && (typeof rawVersion !== 'number' || !Number.isFinite(rawVersion) || rawVersion < 1)) {
    throw new Error(`Unsupported project version: ${String(rawVersion)}`);
  }
  if (typeof rawVersion === 'number' && rawVersion > CURRENT_PROJECT_SCHEMA_VERSION) {
    throw new Error(`Project created by newer schema v${rawVersion} (current v${CURRENT_PROJECT_SCHEMA_VERSION})`);
  }
  if (rawVersion === undefined) {
    warnings.push('Legacy unversioned project migrated to v2');
  } else if (rawVersion === 1) {
    warnings.push('Migrated project schema v1 -> v2');
  }

  let harmonicaType = (typeof obj.harmonicaType === 'string' ? obj.harmonicaType : 'diatonic10') as HarmonicaType;
  if ((harmonicaType as string) === 'diatonic') {
    harmonicaType = 'diatonic10';
    warnings.push('Migrated harmonicaType "diatonic" -> "diatonic10"');
  } else if (!['diatonic10', 'chromatic12', 'chromatic14', 'chromatic16', 'tremolo24'].includes(harmonicaType)) {
    warnings.push(`Unknown harmonicaType "${String(harmonicaType)}" fallback -> "diatonic10"`);
    harmonicaType = 'diatonic10';
  }

  const harmonicaKey = (typeof obj.harmonicaKey === 'string' ? obj.harmonicaKey : 'C') as HarmonicaKey;
  const rawA4 = typeof obj.a4Hz === 'number' && Number.isFinite(obj.a4Hz) ? obj.a4Hz : 440;
  const a4Hz = Math.min(465, Math.max(415, rawA4));

  const bp = (obj.backingParams && typeof obj.backingParams === 'object'
    ? obj.backingParams
    : {}) as Record<string, unknown>;

  const numOr = (val: unknown, fallback: number) =>
    typeof val === 'number' && Number.isFinite(val) ? val : fallback;

  const backingTrackRaw = obj.backingTrack as Record<string, unknown> | null | undefined;
  const backingTrack =
    backingTrackRaw &&
    typeof backingTrackRaw.name === 'string' &&
    typeof backingTrackRaw.wavBase64 === 'string'
      ? { name: backingTrackRaw.name, wavBase64: backingTrackRaw.wavBase64 }
      : null;

  const rawTracks = Array.isArray(obj.tracks) ? obj.tracks : [];
  const tracks: SerializedTrack[] = rawTracks
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((tr, idx) => ({
      id: typeof tr.id === 'string' && tr.id ? tr.id : `migrated_track_${idx + 1}`,
      name: typeof tr.name === 'string' && tr.name ? tr.name : `Track ${idx + 1}`,
      presetId: (typeof tr.presetId === 'string' && tr.presetId ? tr.presetId : 'clean') as DspPresetId,
      fxBypass: Boolean(tr.fxBypass),
      volume: Math.min(2, Math.max(0, numOr(tr.volume, 1))),
      muted: Boolean(tr.muted),
      solo: Boolean(tr.solo),
      offsetMs: numOr(tr.offsetMs, 0),
      fadeInMs: Math.max(0, numOr(tr.fadeInMs, 0)),
      fadeOutMs: Math.max(0, numOr(tr.fadeOutMs, 0)),
      durationSec: Math.max(0, numOr(tr.durationSec, 0)),
      wavBase64: typeof tr.wavBase64 === 'string' ? tr.wavBase64 : '',
      pitchTrack: Array.isArray(tr.pitchTrack) ? (tr.pitchTrack as RecordedPitchPoint[]) : undefined,
    }))
    .filter((tr) => tr.wavBase64.length > 0);

  if (tracks.length !== rawTracks.length) {
    warnings.push('Skipped corrupted track entries without audio payload');
  }

  const customPresets = Array.isArray(obj.customPresets) ? (obj.customPresets as DspPreset[]) : [];
  const sectionMarkers = Array.isArray(obj.sectionMarkers)
    ? (obj.sectionMarkers as BackingSectionMarker[])
    : undefined;

  const vocalCutStrength =
    bp.vocalCutStrength !== undefined
      ? Math.min(1, Math.max(0, numOr(bp.vocalCutStrength, 0)))
      : undefined;
  const rawPocket = bp.harpPocketMode;
  const harpPocketMode: HarpPocketMode | undefined =
    rawPocket === 'off' || rawPocket === 'gentle' || rawPocket === 'solo' ? rawPocket : undefined;
  const hqPitchEnabled = typeof bp.hqPitchEnabled === 'boolean' ? bp.hqPitchEnabled : undefined;

  const rawSongMeta =
    obj.songMeta && typeof obj.songMeta === 'object' && !Array.isArray(obj.songMeta)
      ? (obj.songMeta as Record<string, unknown>)
      : null;
  const songMeta: SongProjectMeta | undefined =
    rawSongMeta && typeof rawSongMeta.id === 'string' && typeof rawSongMeta.title === 'string'
      ? {
          id: rawSongMeta.id,
          title: rawSongMeta.title,
          artist: typeof rawSongMeta.artist === 'string' ? rawSongMeta.artist : undefined,
          tags: Array.isArray(rawSongMeta.tags)
            ? rawSongMeta.tags.filter((tg): tg is string => typeof tg === 'string')
            : undefined,
          bpm: typeof rawSongMeta.bpm === 'number' && Number.isFinite(rawSongMeta.bpm)
            ? Math.min(240, Math.max(40, rawSongMeta.bpm))
            : undefined,
          mastery:
            rawSongMeta.mastery === 'learning' ||
            rawSongMeta.mastery === 'practicing' ||
            rawSongMeta.mastery === 'mastered'
              ? rawSongMeta.mastery
              : 'learning',
          notes: typeof rawSongMeta.notes === 'string' ? rawSongMeta.notes : undefined,
          createdAt: typeof rawSongMeta.createdAt === 'string' ? rawSongMeta.createdAt : undefined,
          updatedAt: typeof rawSongMeta.updatedAt === 'string' ? rawSongMeta.updatedAt : undefined,
        }
      : undefined;

  const rawLinkedScore =
    obj.linkedScore && typeof obj.linkedScore === 'object' && !Array.isArray(obj.linkedScore)
      ? (obj.linkedScore as Record<string, unknown>)
      : null;
  const linkedScore: SongLinkedScore | undefined =
    rawLinkedScore && typeof rawLinkedScore.notation === 'string'
      ? {
          title: typeof rawLinkedScore.title === 'string' ? rawLinkedScore.title : '关联简谱',
          bpm: Math.min(240, Math.max(40, numOr(rawLinkedScore.bpm, 100))),
          key: (typeof rawLinkedScore.key === 'string' ? rawLinkedScore.key : harmonicaKey) as HarmonicaKey,
          notation: rawLinkedScore.notation,
          author: typeof rawLinkedScore.author === 'string' ? rawLinkedScore.author : undefined,
        }
      : undefined;

  const rawBeatGrid =
    obj.beatGrid && typeof obj.beatGrid === 'object' && !Array.isArray(obj.beatGrid)
      ? (obj.beatGrid as Record<string, unknown>)
      : null;
  const beatGrid: BackingBeatGrid | null | undefined =
    rawBeatGrid &&
    typeof rawBeatGrid.bpm === 'number' &&
    Array.isArray(rawBeatGrid.beatTimesSec) &&
    Array.isArray(rawBeatGrid.barTimesSec)
      ? (rawBeatGrid as unknown as BackingBeatGrid)
      : undefined;

  const rawJam =
    obj.jamConfig && typeof obj.jamConfig === 'object' && !Array.isArray(obj.jamConfig)
      ? (obj.jamConfig as Record<string, unknown>)
      : null;
  const rawJamVols =
    rawJam?.volumes && typeof rawJam.volumes === 'object' && !Array.isArray(rawJam.volumes)
      ? (rawJam.volumes as Record<string, unknown>)
      : {};
  const jamConfig: SerializedJamConfig | undefined =
    rawJam && isJamStyleId(rawJam.styleId) && isJamProgressionId(rawJam.progressionId)
      ? {
          styleId: rawJam.styleId,
          keyPc: Math.max(0, Math.min(11, Math.floor(numOr(rawJam.keyPc, 0)))),
          bpm: Math.max(40, Math.min(220, Math.round(numOr(rawJam.bpm, 96)))),
          progressionId: rawJam.progressionId,
          customText: typeof rawJam.customText === 'string' ? rawJam.customText : undefined,
          volumes: {
            drums: Math.max(0, Math.min(1.5, numOr(rawJamVols.drums, 0.85))),
            bass: Math.max(0, Math.min(1.5, numOr(rawJamVols.bass, 0.85))),
            comp: Math.max(0, Math.min(1.5, numOr(rawJamVols.comp, 0.75))),
          },
          master: Math.max(0, Math.min(1.5, numOr(rawJam.master, 0.8))),
          loops:
            rawJam.loops === 0 || rawJam.loops === 2 || rawJam.loops === 4 || rawJam.loops === 8
              ? rawJam.loops
              : 0,
        }
      : undefined;

  return {
    project: {
      version: CURRENT_PROJECT_SCHEMA_VERSION,
      savedAt: typeof obj.savedAt === 'string' ? obj.savedAt : new Date().toISOString(),
      harmonicaType,
      harmonicaKey,
      a4Hz,
      backingTrack,
      backingParams: {
        volume: Math.min(2, Math.max(0, numOr(bp.volume, 0.8))),
        tempoRate: Math.min(2, Math.max(0.25, numOr(bp.tempoRate, 1))),
        pitchSemitones: Math.min(12, Math.max(-12, numOr(bp.pitchSemitones, 0))),
        loopEnabled: Boolean(bp.loopEnabled),
        loopA: Math.max(0, numOr(bp.loopA, 0)),
        loopB: Math.max(0, numOr(bp.loopB, 0)),
        vocalCutStrength,
        harpPocketMode,
        hqPitchEnabled,
      },
      tracks,
      customPresets,
      sectionMarkers,
      songMeta,
      linkedScore,
      beatGrid,
      jamConfig,
    },
    warnings,
  };
}

export function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

export function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function audioBufferToWavBase64(buffer: AudioBuffer): string {
  const channels: Float32Array[] = [];
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }
  const wav = encodeWav(channels, buffer.sampleRate);
  return uint8ToBase64(wav);
}

/** 使用浏览器原生 CompressionStream 将工程 JSON 压缩为 Gzip 字节流（零依赖） */
export async function compressProjectJson(jsonText: string): Promise<Uint8Array> {
  const rawBytes = new TextEncoder().encode(jsonText);
  if (typeof CompressionStream === 'undefined') {
    return rawBytes;
  }
  const cs = new CompressionStream('gzip');
  const writer = cs.writable.getWriter();
  await writer.write(rawBytes);
  await writer.close();
  const compressedBuffer = await new Response(cs.readable).arrayBuffer();
  return new Uint8Array(compressedBuffer);
}

/** 自动识别 Gzip（0x1f 0x8b）或旧版明文 JSON 并解码 */
export async function decompressProjectBytes(bytes: Uint8Array): Promise<string> {
  const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (isGzip && typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('gzip');
    const writer = ds.writable.getWriter();
    await writer.write(new Uint8Array(bytes));
    await writer.close();
    const decompressedBuffer = await new Response(ds.readable).arrayBuffer();
    return new TextDecoder().decode(decompressedBuffer);
  }
  return new TextDecoder().decode(bytes);
}
