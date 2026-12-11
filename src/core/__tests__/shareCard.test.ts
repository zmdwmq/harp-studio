import { describe, expect, it } from 'vitest';
import {
  buildAchievementCardData,
  getShareCardPalette,
  resolveShareCardTheme,
} from '../shareCard';
import type { PracticeMotivationSnapshot } from '../practiceStats';
import type { TrackRankSummary } from '../rankExam';

function makeEmptySnapshot(): PracticeMotivationSnapshot {
  return {
    todayDateKey: '2026-12-11',
    todaySeconds: 0,
    todayMinutes: 0,
    dailyGoalMinutes: 15,
    todayGoalPct: 0,
    streak: {
      currentStreak: 0,
      longestStreak: 0,
      practicedToday: false,
      todaySeconds: 0,
      todayGoalMinutes: 15,
      todayGoalPct: 0,
      totalActiveDays: 0,
      totalPracticeSeconds: 0,
    },
    masterySummary: {
      totalSongs: 20,
      star1Count: 0,
      star2Count: 0,
      star3Count: 0,
      totalStarsEarned: 0,
      maxStarsPossible: 60,
    },
    badges: [
      { id: 'b1', title: '初次打卡', description: 'd1', category: 'streak', unlocked: false, progressText: '0/1', progressPct: 0 },
      { id: 'b2', title: '七日坚持', description: 'd2', category: 'streak', unlocked: false, progressText: '0/7', progressPct: 0 },
    ],
    unlockedBadgeCount: 0,
    weeklyMinutes: 0,
    weeklyActiveDays: 0,
    weeklyAvgAccuracyPct: 0,
    recent7Days: [],
  };
}

function makeEmptyTrack(track: 'diatonic' | 'chromatic'): TrackRankSummary {
  return {
    track,
    trackLabel: track === 'diatonic' ? '十孔布鲁斯口琴' : '半音阶口琴',
    statuses: [],
    passedCount: 0,
    totalCount: 3,
    highestPassedRank: null,
    earnedTitles: [],
    nextTargetRank: null,
  };
}

describe('shareCard', () => {
  it('handles empty practice snapshot and no ranks gracefully', () => {
    const data = buildAchievementCardData({
      snapshot: makeEmptySnapshot(),
      diatonicRank: makeEmptyTrack('diatonic'),
      chromaticRank: makeEmptyTrack('chromatic'),
      appVersion: 'v0.67',
      dateLabel: '2026-12-11',
    });

    expect(data.currentStreak).toBe(0);
    expect(data.totalMinutes).toBe(0);
    expect(data.unlockedBadgeTitles).toEqual([]);
    expect(data.diatonicRankName).toBeNull();
    expect(data.chromaticRankName).toBeNull();
    expect(data.appVersion).toBe('v0.67');
  });

  it('summarizes single-track rank and multiple unlocked badges', () => {
    const snapshot = makeEmptySnapshot();
    snapshot.streak.currentStreak = 12;
    snapshot.streak.longestStreak = 20;
    snapshot.streak.totalActiveDays = 25;
    snapshot.streak.totalPracticeSeconds = 7520;
    snapshot.masterySummary.totalStarsEarned = 34;
    snapshot.badges = [
      { id: 'b1', title: '初次打卡', description: 'd1', category: 'streak', unlocked: true, progressText: '1/1', progressPct: 100 },
      { id: 'b2', title: '七日坚持', description: 'd2', category: 'streak', unlocked: true, progressText: '7/7', progressPct: 100 },
      { id: 'b3', title: '音准达人', description: 'd3', category: 'skill', unlocked: true, progressText: '1/1', progressPct: 100 },
      { id: 'b4', title: '十曲三星', description: 'd4', category: 'mastery', unlocked: false, progressText: '3/10', progressPct: 30 },
    ];
    snapshot.unlockedBadgeCount = 3;

    const diatonicRank = makeEmptyTrack('diatonic');
    diatonicRank.passedCount = 2;
    diatonicRank.highestPassedRank = {
      id: 'diatonic_rank_2',
      track: 'diatonic',
      level: 2,
      name: '二阶 · 民谣律动',
      titleBadge: '民谣乐手',
      minScore: 80,
      description: 'desc',
      requiredSongIds: ['tab_farewell_song'],
    };

    const data = buildAchievementCardData({
      snapshot,
      diatonicRank,
      chromaticRank: makeEmptyTrack('chromatic'),
    });

    expect(data.totalMinutes).toBe(125);
    expect(data.unlockedBadgeCount).toBe(3);
    expect(data.unlockedBadgeTitles).toEqual(['初次打卡', '七日坚持', '音准达人']);
    expect(data.diatonicRankName).toBe('二阶 · 民谣律动');
    expect(data.diatonicTitle).toBe('民谣乐手');
    expect(data.chromaticRankName).toBeNull();
  });

  it('resolves theme preferences including warm_paper and system fallback', () => {
    expect(resolveShareCardTheme('warm_paper')).toBe('warm_paper');
    expect(resolveShareCardTheme('light')).toBe('light');
    expect(resolveShareCardTheme('vintage')).toBe('vintage');
    expect(resolveShareCardTheme('system', false)).toBe('light');
    expect(resolveShareCardTheme('system', true)).toBe('dark');
    expect(getShareCardPalette('warm_paper').bgStart).toBe('#fdf8f0');
  });
});
