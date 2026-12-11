import type { HarmonicaType } from './harmonicaMap';
import type { PracticePbRecord } from '../components/followAlong/followAlongStorage';

export const RANK_EXAM_STORAGE_KEY = 'harpstudio_rank_exams_v1';
export const RANK_EXAM_UPDATED_EVENT = 'harpstudio:rank-exam-updated';

export type RankInstrumentTrack = 'diatonic' | 'chromatic';
export type RankLevel = 1 | 2 | 3;

export interface RankExamDefinition {
  id: string;
  track: RankInstrumentTrack;
  level: RankLevel;
  name: string;
  titleBadge: string;
  minScore: number;
  description: string;
  requiredSongIds: readonly string[];
}

export interface RankExamRecord {
  rankId: string;
  passed: boolean;
  passedAt?: string;
  bestAvgScore: number;
  attempts: number;
  songBestScores: Record<string, number>;
  lastAttemptAt?: string;
}

export interface RankExamSongProgress {
  songId: string;
  examBestScore: number;
  pbBestScore: number;
  effectiveScore: number;
  passed: boolean;
}

export interface RankExamStatus {
  definition: RankExamDefinition;
  passed: boolean;
  passedAt?: string;
  attempts: number;
  bestAvgScore: number;
  passedSongsCount: number;
  totalSongsCount: number;
  songProgress: RankExamSongProgress[];
}

export interface TrackRankSummary {
  track: RankInstrumentTrack;
  trackLabel: string;
  statuses: RankExamStatus[];
  passedCount: number;
  totalCount: number;
  highestPassedRank: RankExamDefinition | null;
  earnedTitles: string[];
  nextTargetRank: RankExamDefinition | null;
}

export const RANK_EXAM_DEFINITIONS: readonly RankExamDefinition[] = [
  // 十孔布鲁斯口琴段位
  {
    id: 'diatonic_rank_1',
    track: 'diatonic',
    level: 1,
    name: '一阶 · 初识单音',
    titleBadge: '单音入门',
    minScore: 60,
    description: '掌握十孔口琴中音区清晰单音吹吸，完成基础儿歌跟吹（精准度 ≥ 60%）。',
    requiredSongIds: ['tab_twinkle_star', 'tab_ode_to_joy'],
  },
  {
    id: 'diatonic_rank_2',
    track: 'diatonic',
    level: 2,
    name: '二阶 · 民谣律动',
    titleBadge: '民谣乐手',
    minScore: 80,
    description: '稳定控制跨孔跳跃、长音气息与二把位入门律动（精准度 ≥ 80%）。',
    requiredSongIds: ['tab_farewell_song', 'tab_jasmine_flower', 'blues_ch_01_root_groove'],
  },
  {
    id: 'diatonic_rank_3',
    track: 'diatonic',
    level: 3,
    name: '三阶 · 布鲁斯进阶',
    titleBadge: '布鲁斯达人',
    minScore: 92,
    description: '驾驭二把位压音与十二小节布鲁斯综合独奏，达到满星准音（精准度 ≥ 92%）。',
    requiredSongIds: ['tab_blues_scale_drill', 'blues_ch_03_3draw_bend', 'blues_ch_06_12bar_showcase'],
  },
  // 半音阶口琴段位
  {
    id: 'chromatic_rank_1',
    track: 'chromatic',
    level: 1,
    name: '一阶 · 中音入门',
    titleBadge: '半音初阶',
    minScore: 60,
    description: '建立半音阶标准口型与中音区吹吸切换，完成入门曲目（精准度 ≥ 60%）。',
    requiredSongIds: ['chr_song_ode_to_joy', 'chr_song_twinkle_var', 'chr_song_farewell'],
  },
  {
    id: 'chromatic_rank_2',
    track: 'chromatic',
    level: 2,
    name: '二阶 · 推杆进阶',
    titleBadge: '推杆好手',
    minScore: 80,
    description: '准确配合推杆升降半音与连音换气，演绎经典抒情旋律（精准度 ≥ 80%）。',
    requiredSongIds: ['chr_song_greensleeves', 'chr_song_amazing_grace', 'chr_song_scarborough_fair'],
  },
  {
    id: 'chromatic_rank_3',
    track: 'chromatic',
    level: 3,
    name: '三阶 · 经典演奏',
    titleBadge: '半音阶大师',
    minScore: 92,
    description: '胜任高音区、快速推杆切分与爵士和声旋律（精准度 ≥ 92%）。',
    requiredSongIds: ['chr_song_canon_variation', 'chr_song_fur_elise', 'chr_song_autumn_ii_v_i'],
  },
] as const;

export function resolveRankTrack(harmonicaType: HarmonicaType): RankInstrumentTrack {
  return harmonicaType === 'diatonic10' ? 'diatonic' : 'chromatic';
}

export function getRankDefinitionsForTrack(track: RankInstrumentTrack): readonly RankExamDefinition[] {
  return RANK_EXAM_DEFINITIONS.filter((d) => d.track === track);
}

export function getRankDefinitionById(rankId: string): RankExamDefinition | undefined {
  return RANK_EXAM_DEFINITIONS.find((d) => d.id === rankId);
}

function emitRankExamUpdated(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(RANK_EXAM_UPDATED_EVENT));
  }
}

export function loadRankExamRecords(): Record<string, RankExamRecord> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(RANK_EXAM_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, RankExamRecord> = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
      const rec = val as Partial<RankExamRecord>;
      const songBestScores: Record<string, number> = {};
      if (rec.songBestScores && typeof rec.songBestScores === 'object') {
        for (const [sid, sc] of Object.entries(rec.songBestScores)) {
          if (typeof sc === 'number' && Number.isFinite(sc)) {
            songBestScores[sid] = Math.max(0, Math.min(100, sc));
          }
        }
      }
      result[key] = {
        rankId: typeof rec.rankId === 'string' ? rec.rankId : key,
        passed: Boolean(rec.passed),
        passedAt: typeof rec.passedAt === 'string' ? rec.passedAt : undefined,
        bestAvgScore:
          typeof rec.bestAvgScore === 'number' && Number.isFinite(rec.bestAvgScore)
            ? Math.max(0, Math.min(100, rec.bestAvgScore))
            : 0,
        attempts:
          typeof rec.attempts === 'number' && Number.isFinite(rec.attempts)
            ? Math.max(0, Math.round(rec.attempts))
            : 0,
        songBestScores,
        lastAttemptAt: typeof rec.lastAttemptAt === 'string' ? rec.lastAttemptAt : undefined,
      };
    }
    return result;
  } catch {
    return {};
  }
}

export function saveRankExamRecords(records: Record<string, RankExamRecord>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(RANK_EXAM_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // ignore storage errors
  }
}

export function evaluateRankExamStatus(
  definition: RankExamDefinition,
  record?: RankExamRecord,
  pbMap?: Record<string, PracticePbRecord>,
): RankExamStatus {
  const songProgress: RankExamSongProgress[] = definition.requiredSongIds.map((songId) => {
    const examBestScore = Math.max(0, Math.min(100, record?.songBestScores?.[songId] ?? 0));
    const pbBestScore = Math.max(0, Math.min(100, pbMap?.[songId]?.bestScore ?? 0));
    const effectiveScore = Math.max(examBestScore, pbBestScore);
    return {
      songId,
      examBestScore,
      pbBestScore,
      effectiveScore,
      passed: effectiveScore >= definition.minScore,
    };
  });

  const passedSongsCount = songProgress.filter((s) => s.passed).length;
  const totalSongsCount = songProgress.length;
  const allSongsPassed = totalSongsCount > 0 && passedSongsCount === totalSongsCount;
  const passed = Boolean(record?.passed) || allSongsPassed;
  const currentAvg =
    totalSongsCount > 0
      ? Math.round(songProgress.reduce((sum, s) => sum + s.effectiveScore, 0) / totalSongsCount)
      : 0;
  const bestAvgScore = Math.max(record?.bestAvgScore ?? 0, currentAvg);

  return {
    definition,
    passed,
    passedAt: record?.passedAt,
    attempts: record?.attempts ?? 0,
    bestAvgScore,
    passedSongsCount,
    totalSongsCount,
    songProgress,
  };
}

export function recordRankExamSongAttempt(params: {
  rankId: string;
  songId: string;
  score: number;
  pbMap?: Record<string, PracticePbRecord>;
  nowIso?: string;
}): { record: RankExamRecord; justPassed: boolean } {
  const def = getRankDefinitionById(params.rankId);
  const clampedScore = Math.max(0, Math.min(100, Math.round(params.score)));
  const nowIso = params.nowIso ?? new Date().toISOString();
  const records = loadRankExamRecords();
  const prev = records[params.rankId];

  const nextSongScores: Record<string, number> = {
    ...(prev?.songBestScores ?? {}),
    [params.songId]: Math.max(prev?.songBestScores?.[params.songId] ?? 0, clampedScore),
  };

  const draftRecord: RankExamRecord = {
    rankId: params.rankId,
    passed: Boolean(prev?.passed),
    passedAt: prev?.passedAt,
    bestAvgScore: prev?.bestAvgScore ?? 0,
    attempts: (prev?.attempts ?? 0) + 1,
    songBestScores: nextSongScores,
    lastAttemptAt: nowIso,
  };

  if (def) {
    const status = evaluateRankExamStatus(def, draftRecord, params.pbMap);
    draftRecord.bestAvgScore = status.bestAvgScore;
    const allMet = status.passedSongsCount === status.totalSongsCount && status.totalSongsCount > 0;
    const justPassed = !prev?.passed && allMet;
    if (allMet) {
      draftRecord.passed = true;
      draftRecord.passedAt = prev?.passedAt ?? nowIso;
    }
    records[params.rankId] = draftRecord;
    saveRankExamRecords(records);
    emitRankExamUpdated();
    return { record: draftRecord, justPassed };
  }

  records[params.rankId] = draftRecord;
  saveRankExamRecords(records);
  emitRankExamUpdated();
  return { record: draftRecord, justPassed: false };
}

export function buildTrackRankSummary(
  track: RankInstrumentTrack,
  records: Record<string, RankExamRecord> = loadRankExamRecords(),
  pbMap?: Record<string, PracticePbRecord>,
): TrackRankSummary {
  const defs = getRankDefinitionsForTrack(track);
  const statuses = defs.map((def) => evaluateRankExamStatus(def, records[def.id], pbMap));
  const passedStatuses = statuses.filter((s) => s.passed);
  const highestPassedRank =
    passedStatuses.length > 0
      ? passedStatuses[passedStatuses.length - 1].definition
      : null;
  const nextTargetRank = statuses.find((s) => !s.passed)?.definition ?? null;

  return {
    track,
    trackLabel: track === 'diatonic' ? '十孔布鲁斯口琴' : '半音阶口琴',
    statuses,
    passedCount: passedStatuses.length,
    totalCount: statuses.length,
    highestPassedRank,
    earnedTitles: passedStatuses.map((s) => s.definition.titleBadge),
    nextTargetRank,
  };
}
