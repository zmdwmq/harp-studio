import {
  CurriculumDayLesson,
  CurriculumTrack,
  getCurriculumByTrack,
  loadCompletedCurriculumDays,
  saveCompletedCurriculumDays,
} from './gradedCurriculum';
import type {
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
} from './harmonicaMap';
import type { HoleDiagnosticStat } from './pluginSystem';
import type { PracticeReport } from './tabParser';
import { WeakHoleDrillPlan, buildWeakHoleDrillPlan } from './weakHoleDrill';

export const CURRICULUM_PASS_SCORE = 75;
export const CURRICULUM_MIN_NOTES = 4;

export interface RecommendedLessonResult {
  lesson: CurriculumDayLesson;
  allCompleted: boolean;
  completedCount: number;
  totalCount: number;
}

export interface CurriculumSessionOutcome {
  activeDay: number;
  track: CurriculumTrack;
  passed: boolean;
  newlyCompleted: boolean;
  completedDays: number[];
  nextLesson: CurriculumDayLesson | null;
  allCompleted: boolean;
  weakDrillPlan: WeakHoleDrillPlan | null;
}

/**
 * 幂等标记某一天课程已通关并持久化。
 */
export function markCurriculumDayCompleted(
  day: number,
  track: CurriculumTrack = 'diatonic',
): { completedDays: number[]; newlyCompleted: boolean } {
  const prev = loadCompletedCurriculumDays(track);
  if (prev.includes(day)) {
    return { completedDays: prev, newlyCompleted: false };
  }
  const completedDays = saveCompletedCurriculumDays([...prev, day], track);
  return {
    completedDays,
    newlyCompleted: completedDays.includes(day),
  };
}

/**
 * 查找指定轨道首个未通关课程作为「今日推荐课」；全部通关时返回最后一课。
 */
export function getRecommendedNextLesson(
  track: CurriculumTrack,
  completedDays: readonly number[],
): RecommendedLessonResult {
  const lessons = getCurriculumByTrack(track);
  const doneSet = new Set(completedDays);
  const firstPending = lessons.find((l) => !doneSet.has(l.day));
  return {
    lesson: firstPending ?? lessons[lessons.length - 1],
    allCompleted: !firstPending && lessons.length > 0,
    completedCount: completedDays.length,
    totalCount: lessons.length,
  };
}

/**
 * 从单次跟吹报告的音符明细中聚合明显薄弱的孔位统计，供专项加练生成使用。
 */
export function extractWeakHoleStatsFromReport(report: PracticeReport): HoleDiagnosticStat[] {
  const bucket = new Map<
    string,
    {
      key: string;
      label: string;
      count: number;
      hitSum: number;
      absCentsSum: number;
      signedCentsSum: number;
    }
  >();

  for (const detail of report.details) {
    const mapped = detail.note.mapped;
    if (detail.note.isRest || !mapped) continue;
    const key = `${mapped.holeLabel}_${mapped.action}`;
    const label = `${mapped.holeLabel} (${mapped.action})`;
    const cur = bucket.get(key) ?? {
      key,
      label,
      count: 0,
      hitSum: 0,
      absCentsSum: 0,
      signedCentsSum: 0,
    };
    cur.count += 1;
    cur.hitSum += detail.status === 'miss' ? 0 : detail.hitRatio;
    cur.absCentsSum += detail.avgAbsCents;
    cur.signedCentsSum += detail.avgSignedCents;
    bucket.set(key, cur);
  }

  const weak: HoleDiagnosticStat[] = [];
  for (const item of bucket.values()) {
    if (item.count === 0) continue;
    const inTunePct = Math.round((item.hitSum / item.count) * 100);
    const avgAbsCents = Math.round(item.absCentsSum / item.count);
    const avgCents = Math.round(item.signedCentsSum / item.count);
    if (inTunePct < 70 || avgAbsCents >= 22) {
      weak.push({
        key: item.key,
        label: item.label,
        frames: item.count,
        avgCents,
        avgAbsCents,
        inTunePct,
      });
    }
  }
  return weak;
}

/**
 * 结算课程模式下的跟吹结果：达标则自动通关并推荐下一课；若有薄弱孔位则生成专项加练。
 */
export function evaluateCurriculumSessionOutcome(params: {
  activeDay: number;
  track: CurriculumTrack;
  report: PracticeReport;
  completedDays: readonly number[];
  harmonicaType: HarmonicaType;
  harpKey: HarmonicaKey;
  diatonicTuning?: DiatonicTuning;
  chromaticTuning?: ChromaticTuning;
  customHolesC?: HarmonicaHole[];
}): CurriculumSessionOutcome {
  const {
    activeDay,
    track,
    report,
    completedDays,
    harmonicaType,
    harpKey,
    diatonicTuning,
    chromaticTuning,
    customHolesC,
  } = params;

  const nonRestNotesCount = report.details.filter((d) => !d.note.isRest).length;
  const passed =
    report.totalScore >= CURRICULUM_PASS_SCORE && nonRestNotesCount >= CURRICULUM_MIN_NOTES;

  let nextCompletedDays = [...completedDays];
  let newlyCompleted = false;
  if (passed) {
    const res = markCurriculumDayCompleted(activeDay, track);
    nextCompletedDays = res.completedDays;
    newlyCompleted = res.newlyCompleted;
  }

  const lessons = getCurriculumByTrack(track);
  const doneSet = new Set(nextCompletedDays);
  const sequentialNext = lessons.find((l) => l.day === activeDay + 1 && !doneSet.has(l.day));
  const fallbackNext = getRecommendedNextLesson(track, nextCompletedDays);
  const nextLesson = passed
    ? sequentialNext ?? (fallbackNext.allCompleted ? null : fallbackNext.lesson)
    : null;

  const weakStats = extractWeakHoleStatsFromReport(report);
  const weakDrillPlan =
    weakStats.length > 0
      ? buildWeakHoleDrillPlan({
          holeStats: weakStats,
          harmonicaType,
          harpKey,
          diatonicTuning,
          chromaticTuning,
          customHolesC,
        })
      : null;

  return {
    activeDay,
    track,
    passed,
    newlyCompleted,
    completedDays: nextCompletedDays,
    nextLesson,
    allCompleted: doneSet.size >= lessons.length,
    weakDrillPlan,
  };
}
