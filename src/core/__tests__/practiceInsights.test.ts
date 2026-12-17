import { describe, expect, it } from 'vitest';
import { buildPracticeInsightReport, shiftDateKey } from '../practiceInsights';
import { buildPracticeMotivationSnapshot, type PracticeDailyLogEntry } from '../practiceStats';
import type { TechniqueHistoryEntry } from '../techniqueHistory';

function makeTechEntry(overrides: Partial<TechniqueHistoryEntry>): TechniqueHistoryEntry {
  return {
    id: overrides.id ?? 't1',
    timestamp: overrides.timestamp ?? '2026-12-17T10:00:00.000Z',
    songTitle: overrides.songTitle ?? '小星星',
    trackName: overrides.trackName ?? 'Track 1',
    harmonicaType: 'diatonic10',
    harmonicaKey: 'C',
    overallScore: overrides.overallScore ?? 80,
    grade: overrides.grade ?? 'A',
    vibratoScore: overrides.vibratoScore ?? 78,
    bendScore: overrides.bendScore ?? 70,
    hasBend: overrides.hasBend ?? true,
    articulationScore: overrides.articulationScore ?? 85,
    weakHoles: overrides.weakHoles ?? [],
  };
}

describe('practiceInsights', () => {
  it('handles completely empty data and zero-fills gap days without NaN', () => {
    const report = buildPracticeInsightReport({
      timeframe: 'week',
      referenceDateKey: '2026-12-17',
      practiceLog: [],
      accuracyHistory: [],
      techniqueHistory: [],
      pbRecords: {},
    });

    expect(report.windowDays).toBe(7);
    expect(report.startDateKey).toBe('2026-12-11');
    expect(report.endDateKey).toBe('2026-12-17');
    expect(report.dailySeries).toHaveLength(7);
    expect(report.dailySeries.every((d) => d.minutes === 0 && d.accuracyPct === null)).toBe(true);
    expect(report.totalMinutes).toBe(0);
    expect(report.activeDays).toBe(0);
    expect(report.avgAccuracyPct).toBeNull();
    expect(report.technique.weakestSkill).toBeNull();
  });

  it('matches practiceStats weekly totals and computes period-over-period deltas', () => {
    const log: PracticeDailyLogEntry[] = [
      // Previous week (Dec 4..Dec 10): 20 mins
      { date: '2026-12-05', seconds: 1200, sessions: 2, sources: { followAlong: 1200 } },
      // Current week (Dec 11..Dec 17): 45 mins across 2 active days, 5 gap days
      {
        date: '2026-12-12',
        seconds: 900,
        sessions: 1,
        sources: { curriculum: 900 },
        accuracySum: 80,
        accuracyCount: 1,
      },
      {
        date: '2026-12-17',
        seconds: 1800,
        sessions: 2,
        sources: { followAlong: 1800 },
        accuracySum: 90,
        accuracyCount: 1,
      },
    ];

    const report = buildPracticeInsightReport({
      timeframe: 'week',
      referenceDateKey: '2026-12-17',
      practiceLog: log,
      accuracyHistory: [],
      techniqueHistory: [],
      pbRecords: {
        twinkle: { bestScore: 92, bestGrade: 'S', playCount: 3, lastScores: [92] },
        ode: { bestScore: 78, bestGrade: 'B', playCount: 1, lastScores: [78] },
      },
    });

    const motivation = buildPracticeMotivationSnapshot({
      dailyLog: log,
      legacyHistory: [],
      dailyGoalMinutes: 15,
      pbMap: {},
      completedCurriculumDaysCount: 0,
      improvHistory: [],
      techniqueHistory: [],
      todayKey: '2026-12-17',
    });

    expect(report.totalMinutes).toBe(motivation.weeklyMinutes);
    expect(report.activeDays).toBe(motivation.weeklyActiveDays);
    expect(report.prevTotalMinutes).toBe(20);
    expect(report.minutesDelta).toBe(25);
    expect(report.minutesDeltaPct).toBe(125);
    expect(report.avgAccuracyPct).toBe(85);
    expect(report.mastery.star3Count).toBe(1);
    expect(report.mastery.star1Count).toBe(1);
  });

  it('aggregates 30-day technique trends, ignores non-bend entries for bendAvg, and ranks weak holes', () => {
    const ref = '2026-12-17';
    const prevDate = shiftDateKey(ref, -35);

    const techHistory: TechniqueHistoryEntry[] = [
      makeTechEntry({
        id: 'prev1',
        timestamp: `${prevDate}T12:00:00`,
        bendScore: 60,
        hasBend: true,
        vibratoScore: 70,
        articulationScore: 80,
      }),
      makeTechEntry({
        id: 'curr1',
        timestamp: '2026-12-15T12:00:00',
        bendScore: 74,
        hasBend: true,
        vibratoScore: 82,
        articulationScore: 88,
        weakHoles: ['-3压音', '+4'],
      }),
      makeTechEntry({
        id: 'curr2',
        timestamp: '2026-12-17T12:00:00',
        bendScore: 0,
        hasBend: false,
        vibratoScore: 84,
        articulationScore: 90,
        weakHoles: ['-3压音', '-2'],
      }),
    ];

    const report = buildPracticeInsightReport({
      timeframe: 'month',
      referenceDateKey: ref,
      practiceLog: [],
      accuracyHistory: [],
      techniqueHistory: techHistory,
      pbRecords: {},
    });

    expect(report.windowDays).toBe(30);
    expect(report.dailySeries).toHaveLength(30);
    expect(report.technique.sessionCount).toBe(2);
    expect(report.technique.bendSampleCount).toBe(1);
    expect(report.technique.bendAvg).toBe(74);
    expect(report.technique.bendDelta).toBe(14);
    expect(report.technique.vibratoAvg).toBe(83);
    expect(report.technique.weakestSkill).toBe('bend');
    expect(report.weakHolesTop[0]).toEqual({ hole: '-3压音', count: 2 });
  });
});
