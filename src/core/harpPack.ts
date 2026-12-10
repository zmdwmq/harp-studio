import { DspPreset } from './dspPresets';
import { ChromaticTuning, DiatonicTuning, HarmonicaKey, HarmonicaType } from './harmonicaMap';
import {
  BackingSectionMarker,
  SongLinkedScore,
  compressProjectJson,
  decompressProjectBytes,
} from './projectSerializer';

export const CURRENT_HARPPACK_VERSION = 1;

export interface HarpPackFile {
  format: 'harppack';
  version: number;
  exportedAt: string;
  title: string;
  artist?: string;
  description?: string;
  harmonicaType: HarmonicaType;
  harmonicaKey: HarmonicaKey;
  diatonicTuning?: DiatonicTuning;
  chromaticTuning?: ChromaticTuning;
  bpm: number;
  tags?: string[];
  sectionMarkers?: BackingSectionMarker[];
  linkedScore?: SongLinkedScore;
  dspPreset?: DspPreset;
  backingTrack?: {
    name: string;
    wavBase64: string;
  } | null;
  referenceTrack?: {
    name: string;
    wavBase64: string;
  } | null;
}

export interface BuildHarpPackInput {
  title: string;
  artist?: string;
  description?: string;
  harmonicaType: HarmonicaType;
  harmonicaKey: HarmonicaKey;
  diatonicTuning?: DiatonicTuning;
  chromaticTuning?: ChromaticTuning;
  bpm: number;
  tags?: string[];
  sectionMarkers?: BackingSectionMarker[];
  linkedScore?: SongLinkedScore;
  dspPreset?: DspPreset;
  backingTrack?: { name: string; wavBase64: string } | null;
  referenceTrack?: { name: string; wavBase64: string } | null;
}

/**
 * 构建用于琴友/师生间一键分享的 `.harppack` 练琴包结构。
 */
export function buildHarpPack(input: BuildHarpPackInput): HarpPackFile {
  const safeTitle = input.title.trim() || '未命名口琴分享包';
  const safeBpm = Math.min(240, Math.max(40, Math.round(input.bpm || 100)));
  const cleanTags = (input.tags ?? [])
    .map((tg) => tg.trim())
    .filter(Boolean)
    .slice(0, 10);

  return {
    format: 'harppack',
    version: CURRENT_HARPPACK_VERSION,
    exportedAt: new Date().toISOString(),
    title: safeTitle,
    artist: input.artist?.trim() || undefined,
    description: input.description?.trim() || undefined,
    harmonicaType: input.harmonicaType,
    harmonicaKey: input.harmonicaKey,
    diatonicTuning: input.diatonicTuning,
    chromaticTuning: input.chromaticTuning,
    bpm: safeBpm,
    tags: cleanTags.length > 0 ? cleanTags : undefined,
    sectionMarkers: input.sectionMarkers?.length ? input.sectionMarkers : undefined,
    linkedScore: input.linkedScore,
    dspPreset: input.dspPreset,
    backingTrack: input.backingTrack ?? null,
    referenceTrack: input.referenceTrack ?? null,
  };
}

/**
 * 校验并规范化导入的 `.harppack` 分享包数据。
 */
export function parseAndValidateHarpPack(raw: unknown): {
  pack: HarpPackFile;
  warnings: string[];
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('无效的 .harppack 文件格式');
  }
  const obj = raw as Record<string, unknown>;
  if (obj.format !== 'harppack') {
    throw new Error('文件不是有效的 HarpStudio .harppack 分享包');
  }
  const version = typeof obj.version === 'number' ? obj.version : 1;
  if (!Number.isFinite(version) || version < 1) {
    throw new Error(`不支持的分享包版本号: ${String(obj.version)}`);
  }
  if (version > CURRENT_HARPPACK_VERSION) {
    throw new Error(
      `该分享包由更高版本格式 (v${version}) 生成，当前版本仅支持 <= v${CURRENT_HARPPACK_VERSION}`
    );
  }

  const warnings: string[] = [];
  let harmonicaType = (typeof obj.harmonicaType === 'string' ? obj.harmonicaType : 'diatonic10') as HarmonicaType;
  if ((harmonicaType as string) === 'diatonic') {
    harmonicaType = 'diatonic10';
    warnings.push('Normalized legacy harmonicaType "diatonic" -> "diatonic10"');
  }
  const harmonicaKey = (typeof obj.harmonicaKey === 'string' ? obj.harmonicaKey : 'C') as HarmonicaKey;
  const rawBpm = typeof obj.bpm === 'number' && Number.isFinite(obj.bpm) ? obj.bpm : 100;
  const bpm = Math.min(240, Math.max(40, Math.round(rawBpm)));

  const sanitizeAudio = (val: unknown): { name: string; wavBase64: string } | null => {
    if (!val || typeof val !== 'object' || Array.isArray(val)) return null;
    const rec = val as Record<string, unknown>;
    if (typeof rec.name !== 'string' || typeof rec.wavBase64 !== 'string' || !rec.wavBase64) {
      warnings.push('Ignored malformed audio entry in .harppack');
      return null;
    }
    return { name: rec.name, wavBase64: rec.wavBase64 };
  };

  const rawScore =
    obj.linkedScore && typeof obj.linkedScore === 'object' && !Array.isArray(obj.linkedScore)
      ? (obj.linkedScore as Record<string, unknown>)
      : null;
  const linkedScore: SongLinkedScore | undefined =
    rawScore && typeof rawScore.notation === 'string' && rawScore.notation.trim()
      ? {
          title: typeof rawScore.title === 'string' ? rawScore.title : String(obj.title || '分享简谱'),
          bpm:
            typeof rawScore.bpm === 'number' && Number.isFinite(rawScore.bpm)
              ? Math.min(240, Math.max(40, rawScore.bpm))
              : bpm,
          key: (typeof rawScore.key === 'string' ? rawScore.key : harmonicaKey) as HarmonicaKey,
          notation: rawScore.notation,
          author: typeof rawScore.author === 'string' ? rawScore.author : undefined,
        }
      : undefined;

  const pack: HarpPackFile = {
    format: 'harppack',
    version: CURRENT_HARPPACK_VERSION,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : '导入的练琴分享包',
    artist: typeof obj.artist === 'string' && obj.artist.trim() ? obj.artist.trim() : undefined,
    description: typeof obj.description === 'string' ? obj.description : undefined,
    harmonicaType,
    harmonicaKey,
    diatonicTuning: typeof obj.diatonicTuning === 'string' ? (obj.diatonicTuning as DiatonicTuning) : undefined,
    chromaticTuning: typeof obj.chromaticTuning === 'string' ? (obj.chromaticTuning as ChromaticTuning) : undefined,
    bpm,
    tags: Array.isArray(obj.tags)
      ? obj.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : undefined,
    sectionMarkers: Array.isArray(obj.sectionMarkers)
      ? (obj.sectionMarkers as BackingSectionMarker[])
      : undefined,
    linkedScore,
    dspPreset:
      obj.dspPreset && typeof obj.dspPreset === 'object' && !Array.isArray(obj.dspPreset)
        ? (obj.dspPreset as DspPreset)
        : undefined,
    backingTrack: sanitizeAudio(obj.backingTrack),
    referenceTrack: sanitizeAudio(obj.referenceTrack),
  };

  return { pack, warnings };
}

export async function compressHarpPack(pack: HarpPackFile): Promise<Uint8Array> {
  return compressProjectJson(JSON.stringify(pack));
}

export async function decompressHarpPack(bytes: Uint8Array): Promise<{
  pack: HarpPackFile;
  warnings: string[];
}> {
  const json = await decompressProjectBytes(bytes);
  const raw = JSON.parse(json) as unknown;
  return parseAndValidateHarpPack(raw);
}
