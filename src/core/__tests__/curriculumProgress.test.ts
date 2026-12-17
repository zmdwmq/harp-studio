import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CURRICULUM_PASS_SCORE,
  evaluateCurriculumSessionOutcome,
  extractWeakHoleStatsFromReport,
  getRecommendedNextLesson,
  markCurriculumDayCompleted,
} from '../curriculumProgress';
import { loadCompletedCurriculumDays } from '../gradedCurriculum';
import { parseJianpuTab, type PracticeNoteDetail, type PracticeReport } from '../tabParser';

function makeMemoryStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k) => (store.has(k) ? store.get(k)! : null),
    key: (i) => Array.from(store.keys())[i] ?? null,
    removeItem: (k) => void store.delete(k),
    setItem: (k, v) => void store.set(k, v),
  };
}

function makeDetailsFromNotation(
  notation: string,
  specs: Array<{
    status: 'perfect' | 'good' | 'miss';
    hitRatio: number;
    avgAbsCents: number;
  }>,
): PracticeNoteDetail[] {
  const notes = parseJianpuTab(notation, 'diatonic10', 'C');
  return specs.map((spec, noteIndex) => ({
    noteIndex,
    note: notes[noteIndex],
    status: spec.status,
    hitRatio: spec.hitRatio,
    avgAbsCents: spec.avgAbsCents,
    avgSignedCents: spec.avgAbsCents,
    timingOffsetBeats: 0,
  }));
}

function makeReport(totalScore: number, details: PracticeNoteDetail[]): PracticeReport {
  return {
    songTitle: 'Day 1',
    totalNotes: details.length,
    perfectCount: details.filter((d) => d.status === 'perfect').length,
    goodCount: details.filter((d) => d.status === 'good').length,
    missCount: details.filter((d) => d.status === 'miss').length,
    hitRatePct: totalScore,
    avgAbsCents: 10,
    totalScore,
    grade: totalScore >= 90 ? 'S' : totalScore >= 75 ? 'A' : 'C',
    weakSpots: [],
    details,
    pitchCurve: [],
  };
}

describe('curriculumProgress', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('auto-completes passing day idempotently and recommends the next day', () => {
    vi.stubGlobal('localStorage', makeMemoryStorage());
    const passingDetails = makeDetailsFromNotation('1 2 3 4', [
      { status: 'perfect', hitRatio: 1, avgAbsCents: 5 },
      { status: 'perfect', hitRatio: 1, avgAbsCents: 6 },
      { status: 'good', hitRatio: 0.9, avgAbsCents: 10 },
      { status: 'good', hitRatio: 0.85, avgAbsCents: 12 },
    ]);

    const outcome = evaluateCurriculumSessionOutcome({
      activeDay: 1,
      track: 'diatonic',
      report: makeReport(CURRICULUM_PASS_SCORE, passingDetails),
      completedDays: [],
      harmonicaType: 'diatonic10',
      harpKey: 'C',
    });

    expect(outcome.passed).toBe(true);
    expect(outcome.newlyCompleted).toBe(true);
    expect(outcome.completedDays).toEqual([1]);
    expect(outcome.nextLesson?.day).toBe(2);
    expect(outcome.weakDrillPlan).toBeNull();

    // Idempotent second pass on same day
    const repeat = markCurriculumDayCompleted(1, 'diatonic');
    expect(repeat.newlyCompleted).toBe(false);
    expect(repeat.completedDays).toEqual([1]);
    // Chromatic track remains isolated
    expect(loadCompletedCurriculumDays('chromatic')).toEqual([]);
  });

  it('does not auto-complete when score is below threshold and generates weak-hole drill', () => {
    vi.stubGlobal('localStorage', makeMemoryStorage());
    const weakDetails = makeDetailsFromNotation('1 2 3 6', [
      { status: 'perfect', hitRatio: 1, avgAbsCents: 4 },
      { status: 'miss', hitRatio: 0, avgAbsCents: 40 },
      { status: 'good', hitRatio: 0.85, avgAbsCents: 10 },
      { status: 'miss', hitRatio: 0.2, avgAbsCents: 35 },
    ]);

    const weakStats = extractWeakHoleStatsFromReport(makeReport(62, weakDetails));
    expect(weakStats.map((s) => s.key)).toEqual(['4_draw', '6_draw']);

    const outcome = evaluateCurriculumSessionOutcome({
      activeDay: 2,
      track: 'diatonic',
      report: makeReport(62, weakDetails),
      completedDays: [1],
      harmonicaType: 'diatonic10',
      harpKey: 'C',
    });

    expect(outcome.passed).toBe(false);
    expect(outcome.newlyCompleted).toBe(false);
    expect(outcome.completedDays).toEqual([1]);
    expect(outcome.nextLesson).toBeNull();
    expect(outcome.weakDrillPlan).not.toBeNull();
    expect(outcome.weakDrillPlan?.notation.length).toBeGreaterThan(0);
  });

  it('handles full 30-day completion cleanly', () => {
    const allDays = Array.from({ length: 30 }, (_, i) => i + 1);
    const rec = getRecommendedNextLesson('chromatic', allDays);
    expect(rec.allCompleted).toBe(true);
    expect(rec.completedCount).toBe(30);
    expect(rec.lesson.day).toBe(30);
  });
});
