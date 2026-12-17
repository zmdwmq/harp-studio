import type { AccuracyDailyRecord } from './pluginSystem';
import type { PracticePbRecord } from '../components/followAlong/followAlongStorage';
import {
  computeSongMasteryStars,
  type PracticeDailyLogEntry,
  type PracticeSourceKind,
  type SongMasteryStars,
} from './practiceStats';
import { formatDateKeyLocal } from './practiceSummary';
import type { TechniqueHistoryEntry } from './techniqueHistory';

export type InsightTimeframe = 'week' | 'month';

export interface DailyInsightPoint {
  date: string;
  seconds: number;
  minutes: number;
  sessions: number;
  accuracyPct: number | null;
}

export interface TechniqueTrendSummary {
  sessionCount: number;
  overallAvg: number | null;
  overallDelta: number | null;
  vibratoAvg: number | null;
  vibratoDelta: number | null;
  bendAvg: number | null;
  bendDelta: number | null;
  bendSampleCount: number;
  articulationAvg: number | null;
  articulationDelta: number | null;
  weakestSkill: 'bend' | 'vibrato' | 'articulation' | null;
}

export interface WeakHoleInsightItem {
  hole: string;
  count: number;
}

export interface MasteryOverview {
  totalTrackedSongs: number;
  star3Count: number;
  star2Count: number;
  star1Count: number;
  star0Count: number;
  totalStarsEarned: number;
  nextPromotionSong: {
    songId: string;
    bestScore: number;
    playCount: number;
    currentStars: SongMasteryStars;
  } | null;
}

export interface PracticeInsightReport {
  timeframe: InsightTimeframe;
  windowDays: number;
  startDateKey: string;
  endDateKey: string;
  totalSeconds: number;
  totalMinutes: number;
  activeDays: number;
  avgDailyMinutes: number;
  avgAccuracyPct: number | null;
  prevTotalMinutes: number;
  minutesDelta: number;
  minutesDeltaPct: number | null;
  accuracyDeltaPct: number | null;
  sourceMinutes: Partial<Record<PracticeSourceKind, number>>;
  dailySeries: DailyInsightPoint[];
  technique: TechniqueTrendSummary;
  weakHolesTop: WeakHoleInsightItem[];
  mastery: MasteryOverview;
}

/** 将 YYYY-MM-DD 按天数偏移，使用 UTC 正午规避夏令时跨日偏差。 */
export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return dateKey;
  }
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function buildDateWindow(endDateKey: string, days: number): string[] {
  const list: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    list.push(shiftDateKey(endDateKey, -i));
  }
  return list;
}

function toLocalDateKey(isoOrTs: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrTs)) return isoOrTs;
  const parsed = new Date(isoOrTs);
  if (Number.isNaN(parsed.getTime())) return isoOrTs.slice(0, 10);
  return formatDateKeyLocal(parsed);
}

function avgRounded(values: number[]): number | null {
  if (values.length === 0) return null;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return Math.round(sum / values.length);
}

function deltaOrNull(curr: number | null, prev: number | null): number | null {
  if (curr === null || prev === null) return null;
  return curr - prev;
}

function summarizeTechniqueWindow(entries: TechniqueHistoryEntry[]) {
  const overallAvg = avgRounded(entries.map((e) => e.overallScore));
  const vibratoAvg = avgRounded(entries.map((e) => e.vibratoScore));
  const bendEntries = entries.filter((e) => e.hasBend);
  const bendAvg = avgRounded(bendEntries.map((e) => e.bendScore));
  const articulationAvg = avgRounded(entries.map((e) => e.articulationScore));
  return {
    overallAvg,
    vibratoAvg,
    bendAvg,
    bendSampleCount: bendEntries.length,
    articulationAvg,
  };
}

function summarizePeriodStats(
  dates: string[],
  logByDate: Map<string, PracticeDailyLogEntry>,
  accByDate: Map<string, AccuracyDailyRecord>,
) {
  let totalSeconds = 0;
  let activeDays = 0;
  let accWeightedSum = 0;
  let accWeightedCount = 0;
  const sourceSeconds: Partial<Record<PracticeSourceKind, number>> = {};

  const dailySeries: DailyInsightPoint[] = dates.map((date) => {
    const log = logByDate.get(date);
    const acc = accByDate.get(date);
    const seconds = Math.max(0, log?.seconds ?? 0);
    const sessions = Math.max(0, log?.sessions ?? 0);
    if (seconds > 0 || sessions > 0) {
      activeDays++;
    }
    totalSeconds += seconds;

    if (log?.sources) {
      for (const [k, v] of Object.entries(log.sources)) {
        const key = k as PracticeSourceKind;
        sourceSeconds[key] = (sourceSeconds[key] ?? 0) + Math.max(0, v ?? 0);
      }
    }

    let dayAccuracy: number | null = null;
    if (log?.accuracyCount && log.accuracyCount > 0 && typeof log.accuracySum === 'number') {
      dayAccuracy = Math.round(log.accuracySum / log.accuracyCount);
      accWeightedSum += log.accuracySum;
      accWeightedCount += log.accuracyCount;
    } else if (acc && typeof acc.accuracyPct === 'number') {
      dayAccuracy = Math.round(acc.accuracyPct);
      accWeightedSum += acc.accuracyPct;
      accWeightedCount += 1;
    }

    return {
      date,
      seconds,
      minutes: Math.round(seconds / 60),
      sessions,
      accuracyPct: dayAccuracy,
    };
  });

  const sourceMinutes: Partial<Record<PracticeSourceKind, number>> = {};
  for (const [k, sec] of Object.entries(sourceSeconds)) {
    if (sec && sec > 0) {
      sourceMinutes[k as PracticeSourceKind] = Math.max(1, Math.round(sec / 60));
    }
  }

  return {
    totalSeconds,
    totalMinutes: Math.round(totalSeconds / 60),
    activeDays,
    avgAccuracyPct: accWeightedCount > 0 ? Math.round(accWeightedSum / accWeightedCount) : null,
    sourceMinutes,
    dailySeries,
  };
}

/**
 * 构建周报（7 天）/ 月报（30 天）练习洞察报告，包含环比、断档日补零、技巧三维与薄弱孔位。
 */
export function buildPracticeInsightReport(params: {
  timeframe: InsightTimeframe;
  referenceDateKey?: string;
  practiceLog: PracticeDailyLogEntry[];
  accuracyHistory: AccuracyDailyRecord[];
  techniqueHistory: TechniqueHistoryEntry[];
  pbRecords: Record<string, PracticePbRecord>;
}): PracticeInsightReport {
  const windowDays = params.timeframe === 'week' ? 7 : 30;
  const endDateKey = params.referenceDateKey ?? formatDateKeyLocal(new Date());
  const currDates = buildDateWindow(endDateKey, windowDays);
  const startDateKey = currDates[0];
  const prevEndDateKey = shiftDateKey(startDateKey, -1);
  const prevDates = buildDateWindow(prevEndDateKey, windowDays);
  const currDateSet = new Set(currDates);
  const prevDateSet = new Set(prevDates);

  const logByDate = new Map<string, PracticeDailyLogEntry>();
  for (const entry of params.practiceLog) {
    logByDate.set(entry.date, entry);
  }
  const accByDate = new Map<string, AccuracyDailyRecord>();
  for (const rec of params.accuracyHistory) {
    accByDate.set(rec.date, rec);
  }

  const currPeriod = summarizePeriodStats(currDates, logByDate, accByDate);
  const prevPeriod = summarizePeriodStats(prevDates, logByDate, accByDate);

  const minutesDelta = currPeriod.totalMinutes - prevPeriod.totalMinutes;
  const minutesDeltaPct =
    prevPeriod.totalMinutes > 0
      ? Math.round((minutesDelta / prevPeriod.totalMinutes) * 100)
      : null;

  const currTechEntries = params.techniqueHistory.filter((e) =>
    currDateSet.has(toLocalDateKey(e.timestamp)),
  );
  const prevTechEntries = params.techniqueHistory.filter((e) =>
    prevDateSet.has(toLocalDateKey(e.timestamp)),
  );

  const currTech = summarizeTechniqueWindow(currTechEntries);
  const prevTech = summarizeTechniqueWindow(prevTechEntries);

  const skillCandidates: Array<{ key: 'bend' | 'vibrato' | 'articulation'; score: number }> = [];
  if (currTech.bendAvg !== null) skillCandidates.push({ key: 'bend', score: currTech.bendAvg });
  if (currTech.vibratoAvg !== null) {
    skillCandidates.push({ key: 'vibrato', score: currTech.vibratoAvg });
  }
  if (currTech.articulationAvg !== null) {
    skillCandidates.push({ key: 'articulation', score: currTech.articulationAvg });
  }
  skillCandidates.sort((a, b) => a.score - b.score);

  const weakHoleCounts = new Map<string, number>();
  for (const entry of currTechEntries) {
    for (const rawHole of entry.weakHoles ?? []) {
      const hole = rawHole.trim();
      if (!hole) continue;
      weakHoleCounts.set(hole, (weakHoleCounts.get(hole) ?? 0) + 1);
    }
  }
  const weakHolesTop: WeakHoleInsightItem[] = Array.from(weakHoleCounts.entries())
    .map(([hole, count]) => ({ hole, count }))
    .sort((a, b) => b.count - a.count || a.hole.localeCompare(b.hole))
    .slice(0, 5);

  let star3Count = 0;
  let star2Count = 0;
  let star1Count = 0;
  let star0Count = 0;
  let totalStarsEarned = 0;
  let nextPromotionSong: MasteryOverview['nextPromotionSong'] = null;

  for (const [songId, pb] of Object.entries(params.pbRecords)) {
    const stars = computeSongMasteryStars(pb.bestScore, pb.playCount);
    totalStarsEarned += stars;
    if (stars === 3) star3Count++;
    else if (stars === 2) star2Count++;
    else if (stars === 1) star1Count++;
    else star0Count++;

    if (stars < 3) {
      if (
        !nextPromotionSong ||
        pb.bestScore > nextPromotionSong.bestScore ||
        (pb.bestScore === nextPromotionSong.bestScore && pb.playCount > nextPromotionSong.playCount)
      ) {
        nextPromotionSong = {
          songId,
          bestScore: pb.bestScore,
          playCount: pb.playCount,
          currentStars: stars,
        };
      }
    }
  }

  return {
    timeframe: params.timeframe,
    windowDays,
    startDateKey,
    endDateKey,
    totalSeconds: currPeriod.totalSeconds,
    totalMinutes: currPeriod.totalMinutes,
    activeDays: currPeriod.activeDays,
    avgDailyMinutes: Math.round(currPeriod.totalMinutes / windowDays),
    avgAccuracyPct: currPeriod.avgAccuracyPct,
    prevTotalMinutes: prevPeriod.totalMinutes,
    minutesDelta,
    minutesDeltaPct,
    accuracyDeltaPct: deltaOrNull(currPeriod.avgAccuracyPct, prevPeriod.avgAccuracyPct),
    sourceMinutes: currPeriod.sourceMinutes,
    dailySeries: currPeriod.dailySeries,
    technique: {
      sessionCount: currTechEntries.length,
      overallAvg: currTech.overallAvg,
      overallDelta: deltaOrNull(currTech.overallAvg, prevTech.overallAvg),
      vibratoAvg: currTech.vibratoAvg,
      vibratoDelta: deltaOrNull(currTech.vibratoAvg, prevTech.vibratoAvg),
      bendAvg: currTech.bendAvg,
      bendDelta: deltaOrNull(currTech.bendAvg, prevTech.bendAvg),
      bendSampleCount: currTech.bendSampleCount,
      articulationAvg: currTech.articulationAvg,
      articulationDelta: deltaOrNull(currTech.articulationAvg, prevTech.articulationAvg),
      weakestSkill: skillCandidates[0]?.key ?? null,
    },
    weakHolesTop,
    mastery: {
      totalTrackedSongs: Object.keys(params.pbRecords).length,
      star3Count,
      star2Count,
      star1Count,
      star0Count,
      totalStarsEarned,
      nextPromotionSong,
    },
  };
}
