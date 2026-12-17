import { DspPreset } from './dspPresets';
import {
  ChromaticTuning,
  DiatonicTuning,
  HARMONICA_KEYS,
  HarmonicaKey,
  HarmonicaType,
} from './harmonicaMap';
import {
  BackingSectionMarker,
  SongLinkedScore,
  compressProjectJson,
  decompressProjectBytes,
} from './projectSerializer';
import { parseJianpuTab } from './tabParser';

export const CURRENT_HARPPACK_VERSION = 1;
export const MAX_HARPPACK_COMPRESSED_BYTES = 16 * 1024 * 1024;
export const MAX_HARPPACK_JSON_CHARS = 32 * 1024 * 1024;

const VALID_HARMONICA_TYPES = new Set<HarmonicaType>([
  'diatonic10',
  'chromatic12',
  'chromatic14',
  'chromatic16',
  'tremolo24',
]);
const VALID_HARMONICA_KEYS = new Set<string>(HARMONICA_KEYS.map((k) => k.key));

function cleanTextField(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!cleaned) return undefined;
  return cleaned.slice(0, maxLen);
}

function isValidWavBase64(b64: string): boolean {
  const trimmed = b64.trim();
  if (trimmed.length < 16 || trimmed.length % 4 === 1) return false;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(trimmed)) return false;
  try {
    const headB64 = trimmed.slice(0, 16);
    const bin = atob(headB64);
    if (bin.length < 12) return false;
    return bin.slice(0, 4) === 'RIFF' && bin.slice(8, 12) === 'WAVE';
  } catch {
    return false;
  }
}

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
  const rawType = typeof obj.harmonicaType === 'string' ? obj.harmonicaType : 'diatonic10';
  let harmonicaType: HarmonicaType;
  if (rawType === 'diatonic') {
    harmonicaType = 'diatonic10';
    warnings.push('Normalized legacy harmonicaType "diatonic" -> "diatonic10"');
  } else if (VALID_HARMONICA_TYPES.has(rawType as HarmonicaType)) {
    harmonicaType = rawType as HarmonicaType;
  } else {
    throw new Error(`不支持的口琴类型: ${rawType}`);
  }

  const rawKey = typeof obj.harmonicaKey === 'string' ? obj.harmonicaKey : 'C';
  if (!VALID_HARMONICA_KEYS.has(rawKey)) {
    throw new Error(`不支持的口琴调性: ${rawKey}`);
  }
  const harmonicaKey = rawKey as HarmonicaKey;

  const rawBpm = typeof obj.bpm === 'number' && Number.isFinite(obj.bpm) ? obj.bpm : 100;
  const bpm = Math.min(240, Math.max(40, Math.round(rawBpm)));

  const sanitizeAudio = (
    val: unknown,
    fieldName: string,
  ): { name: string; wavBase64: string } | null => {
    if (val === null || val === undefined) return null;
    if (typeof val !== 'object' || Array.isArray(val)) {
      throw new Error(`分享包中的 ${fieldName} 音频结构无效`);
    }
    const rec = val as Record<string, unknown>;
    if (typeof rec.name !== 'string' || typeof rec.wavBase64 !== 'string' || !rec.wavBase64) {
      throw new Error(`分享包中的 ${fieldName} 缺少有效音频内容`);
    }
    if (!isValidWavBase64(rec.wavBase64)) {
      throw new Error(`分享包中的 ${fieldName} WAV 音频头已损坏`);
    }
    return {
      name: cleanTextField(rec.name, 120) ?? `${fieldName}.wav`,
      wavBase64: rec.wavBase64.trim(),
    };
  };

  let linkedScore: SongLinkedScore | undefined;
  if (obj.linkedScore !== undefined && obj.linkedScore !== null) {
    if (typeof obj.linkedScore !== 'object' || Array.isArray(obj.linkedScore)) {
      throw new Error('分享包中的关联简谱结构无效');
    }
    const rawScore = obj.linkedScore as Record<string, unknown>;
    if (typeof rawScore.notation === 'string' && rawScore.notation.trim()) {
      const scoreKeyRaw = typeof rawScore.key === 'string' ? rawScore.key : harmonicaKey;
      if (!VALID_HARMONICA_KEYS.has(scoreKeyRaw)) {
        throw new Error(`分享包关联简谱包含无效调性: ${scoreKeyRaw}`);
      }
      const scoreKey = scoreKeyRaw as HarmonicaKey;
      const parsedNotes = parseJianpuTab(rawScore.notation, harmonicaType, scoreKey);
      if (parsedNotes.filter((n) => !n.isRest).length === 0) {
        throw new Error('分享包中的简谱未包含有效可吹奏音符');
      }
      linkedScore = {
        title: cleanTextField(rawScore.title, 120) ?? cleanTextField(obj.title, 120) ?? '分享简谱',
        bpm:
          typeof rawScore.bpm === 'number' && Number.isFinite(rawScore.bpm)
            ? Math.min(240, Math.max(40, Math.round(rawScore.bpm)))
            : bpm,
        key: scoreKey,
        notation: rawScore.notation.slice(0, 32000),
        author: cleanTextField(rawScore.author, 80),
      };
    }
  }

  const pack: HarpPackFile = {
    format: 'harppack',
    version: CURRENT_HARPPACK_VERSION,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    title: cleanTextField(obj.title, 120) ?? '导入的练琴分享包',
    artist: cleanTextField(obj.artist, 80),
    description: cleanTextField(obj.description, 500),
    harmonicaType,
    harmonicaKey,
    diatonicTuning: typeof obj.diatonicTuning === 'string' ? (obj.diatonicTuning as DiatonicTuning) : undefined,
    chromaticTuning: typeof obj.chromaticTuning === 'string' ? (obj.chromaticTuning as ChromaticTuning) : undefined,
    bpm,
    tags: Array.isArray(obj.tags)
      ? obj.tags
          .map((t) => cleanTextField(t, 40))
          .filter((t): t is string => Boolean(t))
          .slice(0, 10)
      : undefined,
    sectionMarkers: Array.isArray(obj.sectionMarkers)
      ? (obj.sectionMarkers as BackingSectionMarker[])
      : undefined,
    linkedScore,
    dspPreset:
      obj.dspPreset && typeof obj.dspPreset === 'object' && !Array.isArray(obj.dspPreset)
        ? (obj.dspPreset as DspPreset)
        : undefined,
    backingTrack: sanitizeAudio(obj.backingTrack, 'backingTrack'),
    referenceTrack: sanitizeAudio(obj.referenceTrack, 'referenceTrack'),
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
  if (!bytes || bytes.byteLength === 0) {
    throw new Error('空文件，无法解析 .harppack 分享包');
  }
  if (bytes.byteLength > MAX_HARPPACK_COMPRESSED_BYTES) {
    throw new Error('分享包体积超过 16 MB 上限，已拒绝导入');
  }
  const json = await decompressProjectBytes(bytes);
  if (json.length > MAX_HARPPACK_JSON_CHARS) {
    throw new Error('分享包解压后内容异常膨胀，已拒绝导入');
  }
  const raw = JSON.parse(json) as unknown;
  return parseAndValidateHarpPack(raw);
}
