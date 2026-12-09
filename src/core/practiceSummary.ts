import type { AccuracyDailyRecord } from './pluginSystem';
import type { PracticePbRecord } from '../components/followAlong/followAlongStorage';

const DAILY_GOAL_STORAGE_KEY = 'harpstudio_daily_goal_frames_v1';
const DETECTED_KEYS_STORAGE_KEY = 'harpstudio_detected_keys_v1';

export const DAILY_GOAL_PRESETS = [150, 300, 600, 1200] as const;

export interface DetectedKeyUsageItem {
  label: string;
  count: number;
}

export interface PracticeStreakResult {
  currentStreak: number;
  longestStreak: number;
  practicedToday: boolean;
}

export interface SongProgressTrendItem {
  id: string;
  bestScore: number;
  bestGrade: string;
  playCount: number;
  deltaScore: number;
}

export interface WeeklyPracticeReport {
  activeDays: number;
  weeklyFrames: number;
  weeklyAccuracyPct: number;
  todayFrames: number;
  dailyGoalFrames: number;
  todayGoalPct: number;
  followAlongSongs: number;
  followAlongPlays: number;
  followAlongBestAvg: number;
  songTrends: SongProgressTrendItem[];
  todayMetroBars: number;
  topDetectedKeys: DetectedKeyUsageItem[];
  streak: PracticeStreakResult;
}

export function formatDateKeyLocal(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return formatDateKeyLocal(dt);
}

/**
 * 基于每日记录计算当前连续打卡天数（若今日尚未开始但昨日已打卡，则保留昨日连续天数）与历史最长连击。
 */
export function computePracticeStreak(
  history: Pick<AccuracyDailyRecord, 'date' | 'totalFrames'>[],
  todayKey: string = formatDateKeyLocal(),
): PracticeStreakResult {
  const activeDates = new Set(
    history.filter((h) => h.totalFrames > 0 && /^\d{4}-\d{2}-\d{2}$/.test(h.date)).map((h) => h.date),
  );
  const practicedToday = activeDates.has(todayKey);

  let currentStreak = 0;
  let cursor = practicedToday ? todayKey : addDaysToDateKey(todayKey, -1);
  while (activeDates.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }

  const sorted = Array.from(activeDates).sort();
  let longestStreak = 0;
  let run = 0;
  let prevDate: string | null = null;
  for (const dt of sorted) {
    if (prevDate && addDaysToDateKey(prevDate, 1) === dt) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDate = dt;
  }

  return { currentStreak, longestStreak, practicedToday };
}

export function loadDailyGoalFrames(): number {
  try {
    if (typeof localStorage === 'undefined') return 300;
    const raw = Number(localStorage.getItem(DAILY_GOAL_STORAGE_KEY));
    return Number.isFinite(raw) && raw >= 50 ? Math.round(raw) : 300;
  } catch {
    return 300;
  }
}

export function saveDailyGoalFrames(frames: number): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(DAILY_GOAL_STORAGE_KEY, String(Math.max(50, Math.round(frames))));
  } catch {
    // ignore storage errors
  }
}

export function loadDetectedKeyUsage(): DetectedKeyUsageItem[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(DETECTED_KEYS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, number>;
    if (!parsed || typeof parsed !== 'object') return [];
    return Object.entries(parsed)
      .filter(([, count]) => typeof count === 'number' && count > 0)
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
  } catch {
    return [];
  }
}

export function recordDetectedKeyUsage(key: string, mode: 'major' | 'minor'): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const label = `${key} ${mode === 'major' ? '大调' : '小调'}`;
    const raw = localStorage.getItem(DETECTED_KEYS_STORAGE_KEY);
    const map: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[label] = (map[label] ?? 0) + 1;
    localStorage.setItem(DETECTED_KEYS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function buildWeeklyPracticeReport(params: {
  history: AccuracyDailyRecord[];
  todayFrames: number;
  dailyGoalFrames: number;
  pbMap: Record<string, PracticePbRecord>;
  todayMetroBars: number;
  detectedKeys: DetectedKeyUsageItem[];
  todayKey?: string;
}): WeeklyPracticeReport {
  const todayKey = params.todayKey ?? formatDateKeyLocal();
  const minWeekDate = addDaysToDateKey(todayKey, -6);

  const weekEntries = params.history.filter((h) => h.date >= minWeekDate && h.date <= todayKey);
  const activeDays = weekEntries.filter((h) => h.totalFrames > 0).length;
  const weeklyFrames = weekEntries.reduce((acc, h) => acc + h.totalFrames, 0);
  const weeklyInTune = weekEntries.reduce((acc, h) => acc + h.inTuneFrames, 0);
  const weeklyAccuracyPct = weeklyFrames > 0 ? Math.round((weeklyInTune / weeklyFrames) * 100) : 0;

  const pbValues = Object.values(params.pbMap);
  const followAlongSongs = pbValues.length;
  const followAlongPlays = pbValues.reduce((acc, item) => acc + (item.playCount || 0), 0);
  const followAlongBestAvg =
    pbValues.length > 0
      ? Math.round(pbValues.reduce((acc, item) => acc + (item.bestScore || 0), 0) / pbValues.length)
      : 0;

  const goal = Math.max(50, params.dailyGoalFrames);
  const todayGoalPct = Math.min(100, Math.round((params.todayFrames / goal) * 100));

  const songTrends: SongProgressTrendItem[] = Object.entries(params.pbMap)
    .map(([id, item]) => {
      const scores = Array.isArray(item.lastScores) ? item.lastScores : [];
      const deltaScore = scores.length >= 2 ? scores[scores.length - 1] - scores[0] : 0;
      return {
        id,
        bestScore: item.bestScore || 0,
        bestGrade: item.bestGrade || 'C',
        playCount: item.playCount || 0,
        deltaScore,
      };
    })
    .sort((a, b) => b.playCount - a.playCount || b.bestScore - a.bestScore)
    .slice(0, 4);

  return {
    activeDays,
    weeklyFrames,
    weeklyAccuracyPct,
    todayFrames: params.todayFrames,
    dailyGoalFrames: goal,
    todayGoalPct,
    followAlongSongs,
    followAlongPlays,
    followAlongBestAvg,
    songTrends,
    todayMetroBars: params.todayMetroBars,
    topDetectedKeys: params.detectedKeys.slice(0, 3),
    streak: computePracticeStreak(params.history, todayKey),
  };
}
