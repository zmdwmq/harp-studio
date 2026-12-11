import type { AccuracyDailyRecord } from './pluginSystem';
import { formatDateKeyLocal } from './practiceSummary';
import type { PracticePbRecord } from '../components/followAlong/followAlongStorage';
import type { ImprovSessionReport } from './improvCoach';
import type { TechniqueHistoryEntry } from './techniqueHistory';

export const PRACTICE_LOG_STORAGE_KEY = 'harpstudio_practice_log_v1';
export const DAILY_MINUTES_GOAL_STORAGE_KEY = 'harpstudio_daily_minutes_goal_v1';
export const PRACTICE_STATS_UPDATED_EVENT = 'harpstudio:practice-stats-updated';

export const DAILY_MINUTES_GOAL_PRESETS = [10, 15, 30, 45, 60] as const;
export const DEFAULT_DAILY_MINUTES_GOAL = 15;
/** Minimum seconds in a day to count as a valid check-in day (no retroactive make-up allowed). */
export const MIN_DAILY_CHECKIN_SECONDS = 60;
/** Legacy pitch-tracker frames fallback threshold (~2s active pitch sampling). */
export const MIN_LEGACY_CHECKIN_FRAMES = 60;
const MAX_STORED_DAYS = 365;

export type PracticeSourceKind =
  | 'followAlong'
  | 'curriculum'
  | 'improv'
  | 'recording'
  | 'jam'
  | 'pitchMonitor';

export interface PracticeDailyLogEntry {
  date: string; // YYYY-MM-DD (local time)
  seconds: number;
  sessions: number;
  sources: Partial<Record<PracticeSourceKind, number>>;
  accuracySum?: number;
  accuracyCount?: number;
}

export interface RecordPracticeSessionInput {
  source: PracticeSourceKind;
  seconds: number;
  accuracyPct?: number;
  /** Optional explicit dateKey for testing; UI callers must omit so only today is recorded (no make-up). */
  dateKey?: string;
}

export interface StrictStreakResult {
  currentStreak: number;
  longestStreak: number;
  practicedToday: boolean;
  todaySeconds: number;
  todayGoalMinutes: number;
  todayGoalPct: number;
  totalActiveDays: number;
  totalPracticeSeconds: number;
}

export type SongMasteryStars = 0 | 1 | 2 | 3;

export interface SongMasteryRequirement {
  stars: SongMasteryStars;
  nextStars: 1 | 2 | 3 | null;
  needScore: number | null;
  needPlays: number | null;
  hint: string;
}

export interface SongMasterySummary {
  totalSongs: number;
  star1Count: number;
  star2Count: number;
  star3Count: number;
  totalStarsEarned: number;
  maxStarsPossible: number;
}

export type BadgeCategory = 'streak' | 'mastery' | 'skill' | 'dedication';

export interface PracticeBadgeDefinition {
  id: string;
  title: string;
  description: string;
  category: BadgeCategory;
}

export interface PracticeBadgeStatus extends PracticeBadgeDefinition {
  unlocked: boolean;
  progressText: string;
  progressPct: number;
}

export interface PracticeMotivationSnapshot {
  todayDateKey: string;
  todaySeconds: number;
  todayMinutes: number;
  dailyGoalMinutes: number;
  todayGoalPct: number;
  streak: StrictStreakResult;
  masterySummary: SongMasterySummary;
  badges: PracticeBadgeStatus[];
  unlockedBadgeCount: number;
  weeklyMinutes: number;
  weeklyActiveDays: number;
  weeklyAvgAccuracyPct: number;
  recent7Days: Array<{
    date: string;
    minutes: number;
    seconds: number;
    checkedIn: boolean;
  }>;
}

export const PRACTICE_BADGE_DEFINITIONS: readonly PracticeBadgeDefinition[] = [
  {
    id: 'first_note',
    title: '初试啼声',
    description: '完成首次有效练习记录',
    category: 'dedication',
  },
  {
    id: 'streak_3',
    title: '三日养成',
    description: '连续 3 天完成每日打卡（不可补签）',
    category: 'streak',
  },
  {
    id: 'streak_7',
    title: '七日连击',
    description: '连续 7 天完成每日打卡',
    category: 'streak',
  },
  {
    id: 'streak_30',
    title: '月度坚持',
    description: '连续 30 天完成每日打卡',
    category: 'streak',
  },
  {
    id: 'star_collector_5',
    title: '曲库新星',
    description: '在曲目跟吹中累计获得 5 颗星',
    category: 'mastery',
  },
  {
    id: 'three_star_master',
    title: '三星大师',
    description: '至少 3 首曲目达到 3★ 满星掌握',
    category: 'mastery',
  },
  {
    id: 'chromatic_explorer',
    title: '课程行者',
    description: '完成 30 天分级课程中的任意 5 课',
    category: 'skill',
  },
  {
    id: 'improv_jammer',
    title: '即兴乐手',
    description: '完成 3 次 Jam 即兴伴奏练习',
    category: 'skill',
  },
  {
    id: 'technique_s_rank',
    title: '技巧 S 级',
    description: '在录音技巧教练中取得 S 级评分',
    category: 'skill',
  },
  {
    id: 'hours_5',
    title: '五小时里程碑',
    description: '累计有效练习时长达到 300 分钟',
    category: 'dedication',
  },
] as const;

function addDaysToKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return formatDateKeyLocal(dt);
}

function isValidDateKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function emitStatsUpdated(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(PRACTICE_STATS_UPDATED_EVENT));
  }
}

export function loadDailyMinutesGoal(): number {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_DAILY_MINUTES_GOAL;
    const raw = Number(localStorage.getItem(DAILY_MINUTES_GOAL_STORAGE_KEY));
    return Number.isFinite(raw) && raw >= 5 && raw <= 180
      ? Math.round(raw)
      : DEFAULT_DAILY_MINUTES_GOAL;
  } catch {
    return DEFAULT_DAILY_MINUTES_GOAL;
  }
}

export function saveDailyMinutesGoal(minutes: number): number {
  const clamped = Math.max(5, Math.min(180, Math.round(minutes)));
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DAILY_MINUTES_GOAL_STORAGE_KEY, String(clamped));
      emitStatsUpdated();
    }
  } catch {
    // ignore storage errors
  }
  return clamped;
}

export function loadPracticeDailyLog(): PracticeDailyLogEntry[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(PRACTICE_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is PracticeDailyLogEntry =>
          Boolean(item) &&
          typeof item === 'object' &&
          isValidDateKey((item as PracticeDailyLogEntry).date) &&
          typeof (item as PracticeDailyLogEntry).seconds === 'number' &&
          (item as PracticeDailyLogEntry).seconds >= 0,
      )
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-MAX_STORED_DAYS);
  } catch {
    return [];
  }
}

export function savePracticeDailyLog(entries: PracticeDailyLogEntry[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const normalized = [...entries]
      .filter((e) => isValidDateKey(e.date) && e.seconds >= 0)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-MAX_STORED_DAYS);
    localStorage.setItem(PRACTICE_LOG_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage errors
  }
}

/**
 * 记录一次练习事件到当日日志中（严格使用本地今日日期，不允许对过去日期补签）。
 */
export function recordPracticeSession(input: RecordPracticeSessionInput): PracticeDailyLogEntry[] {
  const addedSeconds = Math.max(0, Math.round(input.seconds));
  if (addedSeconds < 5) {
    return loadPracticeDailyLog();
  }
  const todayKey = formatDateKeyLocal();
  const targetKey = input.dateKey && isValidDateKey(input.dateKey) ? input.dateKey : todayKey;
  // 防补签护栏：即使外部传入了未来或更早日期之外的异常调用，UI 默认只传 todayKey；
  // 仅当显式测试传入 dateKey 时使用该 dateKey。
  const entries = loadPracticeDailyLog();
  const existingIdx = entries.findIndex((e) => e.date === targetKey);

  if (existingIdx >= 0) {
    const prev = entries[existingIdx];
    const nextSources = { ...(prev.sources ?? {}) };
    nextSources[input.source] = (nextSources[input.source] ?? 0) + addedSeconds;
    const hasAcc = typeof input.accuracyPct === 'number' && Number.isFinite(input.accuracyPct);
    const nextEntry: PracticeDailyLogEntry = {
      ...prev,
      seconds: prev.seconds + addedSeconds,
      sessions: (prev.sessions || 0) + 1,
      sources: nextSources,
      accuracySum: (prev.accuracySum ?? 0) + (hasAcc ? Math.max(0, Math.min(100, input.accuracyPct!)) : 0),
      accuracyCount: (prev.accuracyCount ?? 0) + (hasAcc ? 1 : 0),
    };
    entries[existingIdx] = nextEntry;
  } else {
    const hasAcc = typeof input.accuracyPct === 'number' && Number.isFinite(input.accuracyPct);
    entries.push({
      date: targetKey,
      seconds: addedSeconds,
      sessions: 1,
      sources: { [input.source]: addedSeconds },
      accuracySum: hasAcc ? Math.max(0, Math.min(100, input.accuracyPct!)) : 0,
      accuracyCount: hasAcc ? 1 : 0,
    });
  }

  savePracticeDailyLog(entries);
  emitStatsUpdated();
  return loadPracticeDailyLog();
}

/**
 * 严格计算连续打卡天数（不允许补签）：
 * 某日仅当 `log.seconds >= MIN_DAILY_CHECKIN_SECONDS` 或历史音高采样 `totalFrames >= MIN_LEGACY_CHECKIN_FRAMES` 时视为有效打卡日。
 * 中断任意一天即重置连击；今日未打卡但昨日已打卡时保留截至昨日的连击数，等待今日完成。
 */
export function computeStrictStreak(params: {
  dailyLog: PracticeDailyLogEntry[];
  legacyHistory?: Pick<AccuracyDailyRecord, 'date' | 'totalFrames'>[];
  dailyGoalMinutes?: number;
  todayKey?: string;
}): StrictStreakResult {
  const todayKey = params.todayKey ?? formatDateKeyLocal();
  const dailyGoalMinutes = Math.max(5, params.dailyGoalMinutes ?? DEFAULT_DAILY_MINUTES_GOAL);

  const secondsByDate = new Map<string, number>();
  const activeDates = new Set<string>();

  for (const entry of params.dailyLog) {
    if (!isValidDateKey(entry.date)) continue;
    secondsByDate.set(entry.date, (secondsByDate.get(entry.date) ?? 0) + entry.seconds);
    if (entry.seconds >= MIN_DAILY_CHECKIN_SECONDS) {
      activeDates.add(entry.date);
    }
  }

  for (const rec of params.legacyHistory ?? []) {
    if (!isValidDateKey(rec.date)) continue;
    if (rec.totalFrames >= MIN_LEGACY_CHECKIN_FRAMES) {
      activeDates.add(rec.date);
    }
  }

  const practicedToday = activeDates.has(todayKey);
  let currentStreak = 0;
  let cursor = practicedToday ? todayKey : addDaysToKey(todayKey, -1);
  while (activeDates.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysToKey(cursor, -1);
  }

  const sortedDates = Array.from(activeDates).sort();
  let longestStreak = 0;
  let run = 0;
  let prev: string | null = null;
  for (const dt of sortedDates) {
    if (prev && addDaysToKey(prev, 1) === dt) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = dt;
  }

  const todaySeconds = secondsByDate.get(todayKey) ?? 0;
  const goalSeconds = dailyGoalMinutes * 60;
  const todayGoalPct = Math.min(100, Math.round((todaySeconds / goalSeconds) * 100));
  const totalPracticeSeconds = Array.from(secondsByDate.values()).reduce((sum, s) => sum + s, 0);

  return {
    currentStreak,
    longestStreak,
    practicedToday,
    todaySeconds,
    todayGoalMinutes: dailyGoalMinutes,
    todayGoalPct,
    totalActiveDays: activeDates.size,
    totalPracticeSeconds,
  };
}

/**
 * 曲目掌握星级（准确度 + 完成次数双条件）：
 * - 1★：完成 >= 1 次 且 最佳得分 >= 60
 * - 2★：完成 >= 2 次 且 最佳得分 >= 80
 * - 3★：完成 >= 3 次 且 最佳得分 >= 92
 */
export function computeSongMasteryStars(bestScore: number, playCount: number): SongMasteryStars {
  const score = Number.isFinite(bestScore) ? bestScore : 0;
  const plays = Number.isFinite(playCount) ? playCount : 0;
  if (plays >= 3 && score >= 92) return 3;
  if (plays >= 2 && score >= 80) return 2;
  if (plays >= 1 && score >= 60) return 1;
  return 0;
}

export function getNextStarRequirement(bestScore: number, playCount: number): SongMasteryRequirement {
  const stars = computeSongMasteryStars(bestScore, playCount);
  if (stars === 3) {
    return {
      stars: 3,
      nextStars: null,
      needScore: null,
      needPlays: null,
      hint: '已达成 3★ 满星掌握',
    };
  }
  const targets: Record<0 | 1 | 2, { next: 1 | 2 | 3; score: number; plays: number }> = {
    0: { next: 1, score: 60, plays: 1 },
    1: { next: 2, score: 80, plays: 2 },
    2: { next: 3, score: 92, plays: 3 },
  };
  const target = targets[stars];
  const needPlays = Math.max(0, target.plays - (playCount || 0));
  const needScore = (bestScore || 0) < target.score ? target.score : null;

  const parts: string[] = [];
  if (needPlays > 0) parts.push(`再完成 ${needPlays} 次`);
  if (needScore !== null) parts.push(`得分 ≥ ${needScore}%`);

  return {
    stars,
    nextStars: target.next,
    needScore,
    needPlays,
    hint: `升至 ${target.next}★：${parts.join(' 且 ')}`,
  };
}

export function summarizeSongMastery(
  pbMap: Record<string, PracticePbRecord>,
  totalSongs?: number,
): SongMasterySummary {
  const records = Object.values(pbMap);
  let star1Count = 0;
  let star2Count = 0;
  let star3Count = 0;
  let totalStarsEarned = 0;

  for (const rec of records) {
    const stars = computeSongMasteryStars(rec.bestScore, rec.playCount);
    if (stars === 1) star1Count += 1;
    else if (stars === 2) star2Count += 1;
    else if (stars === 3) star3Count += 1;
    totalStarsEarned += stars;
  }

  const effectiveTotal = Math.max(totalSongs ?? records.length, records.length);
  return {
    totalSongs: effectiveTotal,
    star1Count,
    star2Count,
    star3Count,
    totalStarsEarned,
    maxStarsPossible: effectiveTotal * 3,
  };
}

export function evaluatePracticeBadges(params: {
  dailyLog: PracticeDailyLogEntry[];
  streak: StrictStreakResult;
  masterySummary: SongMasterySummary;
  completedCurriculumDaysCount: number;
  improvSessionsCount: number;
  techniqueHistory: Pick<TechniqueHistoryEntry, 'grade'>[];
}): PracticeBadgeStatus[] {
  const totalSessions = params.dailyLog.reduce((sum, e) => sum + (e.sessions || 0), 0);
  const totalMinutes = Math.floor(params.streak.totalPracticeSeconds / 60);
  const bestStreak = Math.max(params.streak.currentStreak, params.streak.longestStreak);
  const hasTechniqueS = params.techniqueHistory.some((t) => t.grade === 'S');

  const progressFor = (id: string): { unlocked: boolean; text: string; pct: number } => {
    switch (id) {
      case 'first_note': {
        const done = totalSessions >= 1 || params.streak.totalActiveDays >= 1;
        return { unlocked: done, text: done ? '已完成' : '0/1 次', pct: done ? 100 : 0 };
      }
      case 'streak_3': {
        const pct = Math.min(100, Math.round((bestStreak / 3) * 100));
        return { unlocked: bestStreak >= 3, text: `${Math.min(bestStreak, 3)}/3 天`, pct };
      }
      case 'streak_7': {
        const pct = Math.min(100, Math.round((bestStreak / 7) * 100));
        return { unlocked: bestStreak >= 7, text: `${Math.min(bestStreak, 7)}/7 天`, pct };
      }
      case 'streak_30': {
        const pct = Math.min(100, Math.round((bestStreak / 30) * 100));
        return { unlocked: bestStreak >= 30, text: `${Math.min(bestStreak, 30)}/30 天`, pct };
      }
      case 'star_collector_5': {
        const stars = params.masterySummary.totalStarsEarned;
        const pct = Math.min(100, Math.round((stars / 5) * 100));
        return { unlocked: stars >= 5, text: `${Math.min(stars, 5)}/5 ★`, pct };
      }
      case 'three_star_master': {
        const c3 = params.masterySummary.star3Count;
        const pct = Math.min(100, Math.round((c3 / 3) * 100));
        return { unlocked: c3 >= 3, text: `${Math.min(c3, 3)}/3 首`, pct };
      }
      case 'chromatic_explorer': {
        const days = params.completedCurriculumDaysCount;
        const pct = Math.min(100, Math.round((days / 5) * 100));
        return { unlocked: days >= 5, text: `${Math.min(days, 5)}/5 课`, pct };
      }
      case 'improv_jammer': {
        const count = params.improvSessionsCount;
        const pct = Math.min(100, Math.round((count / 3) * 100));
        return { unlocked: count >= 3, text: `${Math.min(count, 3)}/3 次`, pct };
      }
      case 'technique_s_rank': {
        return {
          unlocked: hasTechniqueS,
          text: hasTechniqueS ? '已达成' : '待达成',
          pct: hasTechniqueS ? 100 : 0,
        };
      }
      case 'hours_5': {
        const pct = Math.min(100, Math.round((totalMinutes / 300) * 100));
        return { unlocked: totalMinutes >= 300, text: `${Math.min(totalMinutes, 300)}/300 分`, pct };
      }
      default:
        return { unlocked: false, text: '0%', pct: 0 };
    }
  };

  return PRACTICE_BADGE_DEFINITIONS.map((def) => {
    const p = progressFor(def.id);
    return {
      ...def,
      unlocked: p.unlocked,
      progressText: p.text,
      progressPct: p.pct,
    };
  });
}

export function buildPracticeMotivationSnapshot(params: {
  dailyLog: PracticeDailyLogEntry[];
  legacyHistory?: AccuracyDailyRecord[];
  dailyGoalMinutes: number;
  pbMap: Record<string, PracticePbRecord>;
  totalSongsCount?: number;
  completedCurriculumDaysCount: number;
  improvHistory: ImprovSessionReport[];
  techniqueHistory: Pick<TechniqueHistoryEntry, 'grade'>[];
  todayKey?: string;
}): PracticeMotivationSnapshot {
  const todayKey = params.todayKey ?? formatDateKeyLocal();
  const streak = computeStrictStreak({
    dailyLog: params.dailyLog,
    legacyHistory: params.legacyHistory,
    dailyGoalMinutes: params.dailyGoalMinutes,
    todayKey,
  });

  const masterySummary = summarizeSongMastery(params.pbMap, params.totalSongsCount);
  const badges = evaluatePracticeBadges({
    dailyLog: params.dailyLog,
    streak,
    masterySummary,
    completedCurriculumDaysCount: params.completedCurriculumDaysCount,
    improvSessionsCount: params.improvHistory.length,
    techniqueHistory: params.techniqueHistory,
  });

  const byDate = new Map(params.dailyLog.map((e) => [e.date, e]));
  const recent7Days: PracticeMotivationSnapshot['recent7Days'] = [];
  let weeklySeconds = 0;
  let weeklyActiveDays = 0;
  let accSum = 0;
  let accCount = 0;

  for (let offset = -6; offset <= 0; offset += 1) {
    const key = addDaysToKey(todayKey, offset);
    const entry = byDate.get(key);
    const seconds = entry?.seconds ?? 0;
    const checkedIn = seconds >= MIN_DAILY_CHECKIN_SECONDS;
    if (checkedIn) weeklyActiveDays += 1;
    weeklySeconds += seconds;
    if (entry?.accuracyCount && entry.accuracyCount > 0 && typeof entry.accuracySum === 'number') {
      accSum += entry.accuracySum;
      accCount += entry.accuracyCount;
    }
    recent7Days.push({
      date: key,
      seconds,
      minutes: Math.round(seconds / 60),
      checkedIn,
    });
  }

  return {
    todayDateKey: todayKey,
    todaySeconds: streak.todaySeconds,
    todayMinutes: Math.round(streak.todaySeconds / 60),
    dailyGoalMinutes: streak.todayGoalMinutes,
    todayGoalPct: streak.todayGoalPct,
    streak,
    masterySummary,
    badges,
    unlockedBadgeCount: badges.filter((b) => b.unlocked).length,
    weeklyMinutes: Math.round(weeklySeconds / 60),
    weeklyActiveDays,
    weeklyAvgAccuracyPct: accCount > 0 ? Math.round(accSum / accCount) : 0,
    recent7Days,
  };
}
