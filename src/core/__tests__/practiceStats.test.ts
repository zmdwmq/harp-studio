// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DAILY_MINUTES_GOAL_STORAGE_KEY,
  PRACTICE_LOG_STORAGE_KEY,
  buildPracticeMotivationSnapshot,
  computeSongMasteryStars,
  computeStrictStreak,
  evaluatePracticeBadges,
  getNextStarRequirement,
  loadDailyMinutesGoal,
  loadPracticeDailyLog,
  recordPracticeSession,
  saveDailyMinutesGoal,
  summarizeSongMastery,
} from '../practiceStats';

describe('practiceStats', () => {
  beforeEach(() => {
    localStorage.removeItem(PRACTICE_LOG_STORAGE_KEY);
    localStorage.removeItem(DAILY_MINUTES_GOAL_STORAGE_KEY);
  });

  it('records daily sessions, ignores sub-5s noise, and persists goal minutes', () => {
    expect(loadDailyMinutesGoal()).toBe(15);
    expect(saveDailyMinutesGoal(25)).toBe(25);
    expect(loadDailyMinutesGoal()).toBe(25);

    // Too short (< 5s) -> ignored
    recordPracticeSession({ source: 'followAlong', seconds: 3, dateKey: '2026-12-10' });
    expect(loadPracticeDailyLog()).toEqual([]);

    recordPracticeSession({
      source: 'followAlong',
      seconds: 90,
      accuracyPct: 88,
      dateKey: '2026-12-10',
    });
    recordPracticeSession({
      source: 'improv',
      seconds: 60,
      accuracyPct: 92,
      dateKey: '2026-12-10',
    });

    const logs = loadPracticeDailyLog();
    expect(logs).toHaveLength(1);
    expect(logs[0].seconds).toBe(150);
    expect(logs[0].sessions).toBe(2);
    expect(logs[0].sources).toEqual({ followAlong: 90, improv: 60 });
    expect(logs[0].accuracySum).toBe(180);
    expect(logs[0].accuracyCount).toBe(2);
  });

  it('computes strict streak without retroactive make-up', () => {
    const dailyLog = [
      { date: '2026-12-06', seconds: 120, sessions: 1, sources: {} },
      // 2026-12-07 missed -> breaks streak!
      { date: '2026-12-08', seconds: 45, sessions: 1, sources: {} }, // < 60s threshold -> not valid check-in
      { date: '2026-12-09', seconds: 180, sessions: 1, sources: {} },
      { date: '2026-12-10', seconds: 240, sessions: 2, sources: {} },
    ];

    const on10th = computeStrictStreak({
      dailyLog,
      dailyGoalMinutes: 10,
      todayKey: '2026-12-10',
    });
    expect(on10th.practicedToday).toBe(true);
    expect(on10th.currentStreak).toBe(2); // 12-09 & 12-10 (12-08 < 60s did not count)
    expect(on10th.longestStreak).toBe(2);
    expect(on10th.todayGoalPct).toBe(40); // 240 / 600 = 40%

    // On 12-11 before practicing today: preserves 2-day streak waiting for today
    const on11thMorning = computeStrictStreak({
      dailyLog,
      dailyGoalMinutes: 10,
      todayKey: '2026-12-11',
    });
    expect(on11thMorning.practicedToday).toBe(false);
    expect(on11thMorning.currentStreak).toBe(2);

    // On 12-12 after missing 12-11: streak strictly resets to 0
    const on12thBroken = computeStrictStreak({
      dailyLog,
      dailyGoalMinutes: 10,
      todayKey: '2026-12-12',
    });
    expect(on12thBroken.practicedToday).toBe(false);
    expect(on12thBroken.currentStreak).toBe(0);
    expect(on12thBroken.longestStreak).toBe(2);
  });

  it('evaluates song mastery stars using dual score + playCount criteria', () => {
    expect(computeSongMasteryStars(59, 5)).toBe(0);
    expect(computeSongMasteryStars(95, 0)).toBe(0);
    // High score on first play -> capped at 1★ until played more times
    expect(computeSongMasteryStars(96, 1)).toBe(1);
    expect(computeSongMasteryStars(96, 2)).toBe(2);
    expect(computeSongMasteryStars(92, 3)).toBe(3);
    // Many plays but low accuracy -> capped at 1★
    expect(computeSongMasteryStars(78, 10)).toBe(1);

    const req = getNextStarRequirement(95, 1);
    expect(req.stars).toBe(1);
    expect(req.nextStars).toBe(2);
    expect(req.needPlays).toBe(1);
    expect(req.needScore).toBeNull();

    const summary = summarizeSongMastery(
      {
        s1: { bestScore: 94, bestGrade: 'S', playCount: 3, lastScores: [90, 92, 94] },
        s2: { bestScore: 84, bestGrade: 'A', playCount: 2, lastScores: [80, 84] },
        s3: { bestScore: 70, bestGrade: 'B', playCount: 1, lastScores: [70] },
      },
      10,
    );
    expect(summary.star3Count).toBe(1);
    expect(summary.star2Count).toBe(1);
    expect(summary.star1Count).toBe(1);
    expect(summary.totalStarsEarned).toBe(6);
    expect(summary.maxStarsPossible).toBe(30);
  });

  it('unlocks badges and builds motivation snapshot accurately', () => {
    const dailyLog = [
      { date: '2026-12-08', seconds: 300, sessions: 2, sources: {}, accuracySum: 170, accuracyCount: 2 },
      { date: '2026-12-09', seconds: 600, sessions: 3, sources: {}, accuracySum: 270, accuracyCount: 3 },
      { date: '2026-12-10', seconds: 900, sessions: 3, sources: {}, accuracySum: 279, accuracyCount: 3 },
    ];
    const snapshot = buildPracticeMotivationSnapshot({
      dailyLog,
      dailyGoalMinutes: 15,
      pbMap: {
        song1: { bestScore: 95, bestGrade: 'S', playCount: 3, lastScores: [95] },
        song2: { bestScore: 85, bestGrade: 'A', playCount: 2, lastScores: [85] },
      },
      totalSongsCount: 20,
      completedCurriculumDaysCount: 5,
      improvHistory: [
        {
          id: '1',
          createdAt: 1,
          styleId: 'blues_shuffle',
          keyPc: 0,
          bpm: 90,
          harpType: 'diatonic10',
          totalNotes: 20,
          chordToneRate: 60,
          scaleToneRate: 90,
          rhythmFitRate: 80,
          rangeSpanSemitones: 12,
          lowPct: 30,
          midPct: 40,
          highPct: 30,
          score: 88,
          grade: 'A',
          summary: '',
        },
        {
          id: '2',
          createdAt: 2,
          styleId: 'blues_shuffle',
          keyPc: 0,
          bpm: 90,
          harpType: 'diatonic10',
          totalNotes: 20,
          chordToneRate: 60,
          scaleToneRate: 90,
          rhythmFitRate: 80,
          rangeSpanSemitones: 12,
          lowPct: 30,
          midPct: 40,
          highPct: 30,
          score: 88,
          grade: 'A',
          summary: '',
        },
        {
          id: '3',
          createdAt: 3,
          styleId: 'blues_shuffle',
          keyPc: 0,
          bpm: 90,
          harpType: 'diatonic10',
          totalNotes: 20,
          chordToneRate: 60,
          scaleToneRate: 90,
          rhythmFitRate: 80,
          rangeSpanSemitones: 12,
          lowPct: 30,
          midPct: 40,
          highPct: 30,
          score: 88,
          grade: 'A',
          summary: '',
        },
      ],
      techniqueHistory: [{ grade: 'S' }],
      todayKey: '2026-12-10',
    });

    expect(snapshot.streak.currentStreak).toBe(3);
    expect(snapshot.todayMinutes).toBe(15);
    expect(snapshot.todayGoalPct).toBe(100);
    expect(snapshot.weeklyActiveDays).toBe(3);
    expect(snapshot.weeklyMinutes).toBe(30); // (300+600+900)/60
    expect(snapshot.weeklyAvgAccuracyPct).toBe(90); // (170+270+279)/(2+3+3)=89.875 -> 90

    const byId = new Map(snapshot.badges.map((b) => [b.id, b.unlocked]));
    expect(byId.get('first_note')).toBe(true);
    expect(byId.get('streak_3')).toBe(true);
    expect(byId.get('streak_7')).toBe(false);
    expect(byId.get('star_collector_5')).toBe(true); // 3 + 2 = 5 stars
    expect(byId.get('three_star_master')).toBe(false); // only 1 three-star song
    expect(byId.get('chromatic_explorer')).toBe(true);
    expect(byId.get('improv_jammer')).toBe(true);
    expect(byId.get('technique_s_rank')).toBe(true);

    // Also sanity check evaluatePracticeBadges directly
    const direct = evaluatePracticeBadges({
      dailyLog: [],
      streak: computeStrictStreak({ dailyLog: [], todayKey: '2026-12-10' }),
      masterySummary: summarizeSongMastery({}, 0),
      completedCurriculumDaysCount: 0,
      improvSessionsCount: 0,
      techniqueHistory: [],
    });
    expect(direct.every((b) => !b.unlocked)).toBe(true);
  });
});
