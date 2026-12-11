// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  RANK_EXAM_DEFINITIONS,
  RANK_EXAM_STORAGE_KEY,
  buildTrackRankSummary,
  evaluateRankExamStatus,
  getRankDefinitionsForTrack,
  loadRankExamRecords,
  recordRankExamSongAttempt,
  resolveRankTrack,
} from '../rankExam';
import { BLUES_CROSS_HARP_SONGS } from '../bluesCrossHarpCourse';
import { CHROMATIC_GRADED_SONGS } from '../chromaticSongLibrary';
import { BUILTIN_FOLLOW_ALONG_PLUGIN } from '../pluginSystem';

describe('rankExam core', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('defines separate 3-tier ranks for diatonic and chromatic with valid song IDs', () => {
    expect(resolveRankTrack('diatonic10')).toBe('diatonic');
    expect(resolveRankTrack('chromatic12')).toBe('chromatic');
    expect(resolveRankTrack('chromatic16')).toBe('chromatic');

    const diatonicRanks = getRankDefinitionsForTrack('diatonic');
    const chromaticRanks = getRankDefinitionsForTrack('chromatic');
    expect(diatonicRanks.map((r) => r.minScore)).toEqual([60, 80, 92]);
    expect(chromaticRanks.map((r) => r.minScore)).toEqual([60, 80, 92]);

    const diatonicSongIds = new Set([
      ...(BUILTIN_FOLLOW_ALONG_PLUGIN.tabs?.map((t) => t.id) ?? []),
      ...BLUES_CROSS_HARP_SONGS.map((s) => s.id),
    ]);
    const chromaticSongIds = new Set(CHROMATIC_GRADED_SONGS.map((s) => s.id));

    for (const def of RANK_EXAM_DEFINITIONS) {
      expect(def.requiredSongIds.length).toBeGreaterThanOrEqual(2);
      for (const songId of def.requiredSongIds) {
        if (def.track === 'diatonic') {
          expect(diatonicSongIds.has(songId)).toBe(true);
        } else {
          expect(chromaticSongIds.has(songId)).toBe(true);
        }
      }
    }
  });

  it('records attempts, keeps best scores, and transitions to passed when all songs meet threshold', () => {
    const first = recordRankExamSongAttempt({
      rankId: 'diatonic_rank_1',
      songId: 'tab_twinkle_star',
      score: 72,
      nowIso: '2026-12-11T10:00:00.000Z',
    });
    expect(first.justPassed).toBe(false);
    expect(first.record.passed).toBe(false);
    expect(first.record.attempts).toBe(1);

    // Second song below threshold -> still not passed
    const secondLow = recordRankExamSongAttempt({
      rankId: 'diatonic_rank_1',
      songId: 'tab_ode_to_joy',
      score: 55,
      nowIso: '2026-12-11T10:02:00.000Z',
    });
    expect(secondLow.justPassed).toBe(false);
    expect(secondLow.record.passed).toBe(false);

    // Retry second song and pass >= 60 -> transitions to passed
    const secondPass = recordRankExamSongAttempt({
      rankId: 'diatonic_rank_1',
      songId: 'tab_ode_to_joy',
      score: 88,
      nowIso: '2026-12-11T10:05:00.000Z',
    });
    expect(secondPass.justPassed).toBe(true);
    expect(secondPass.record.passed).toBe(true);
    expect(secondPass.record.passedAt).toBe('2026-12-11T10:05:00.000Z');
    expect(secondPass.record.bestAvgScore).toBe(80); // (72 + 88) / 2

    // Lower retry later does not erase best score or passedAt
    const lowerRetry = recordRankExamSongAttempt({
      rankId: 'diatonic_rank_1',
      songId: 'tab_twinkle_star',
      score: 40,
      nowIso: '2026-12-11T10:10:00.000Z',
    });
    expect(lowerRetry.justPassed).toBe(false);
    expect(lowerRetry.record.songBestScores.tab_twinkle_star).toBe(72);
    expect(lowerRetry.record.passedAt).toBe('2026-12-11T10:05:00.000Z');

    const stored = loadRankExamRecords();
    expect(localStorage.getItem(RANK_EXAM_STORAGE_KEY)).toBeTruthy();
    expect(stored.diatonic_rank_1.passed).toBe(true);
  });

  it('evaluates track summaries independently and incorporates PB scores', () => {
    const records = loadRankExamRecords();
    const pbMap = {
      chr_song_ode_to_joy: { bestScore: 65, bestGrade: 'B' as const, playCount: 1, lastScores: [65] },
      chr_song_twinkle_var: { bestScore: 70, bestGrade: 'B' as const, playCount: 1, lastScores: [70] },
      chr_song_farewell: { bestScore: 62, bestGrade: 'B' as const, playCount: 1, lastScores: [62] },
    };

    const chrSummary = buildTrackRankSummary('chromatic', records, pbMap);
    expect(chrSummary.passedCount).toBe(1);
    expect(chrSummary.highestPassedRank?.id).toBe('chromatic_rank_1');
    expect(chrSummary.earnedTitles).toEqual(['半音初阶']);
    expect(chrSummary.nextTargetRank?.id).toBe('chromatic_rank_2');

    // Diatonic track remains unaffected
    const diaSummary = buildTrackRankSummary('diatonic', records, pbMap);
    expect(diaSummary.passedCount).toBe(0);
    expect(diaSummary.highestPassedRank).toBeNull();
    expect(diaSummary.nextTargetRank?.id).toBe('diatonic_rank_1');

    const rank2Status = evaluateRankExamStatus(chrSummary.statuses[1].definition, undefined, pbMap);
    expect(rank2Status.passed).toBe(false);
    expect(rank2Status.passedSongsCount).toBe(0);
  });
});
