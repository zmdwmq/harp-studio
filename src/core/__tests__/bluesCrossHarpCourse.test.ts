// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  BLUES_CROSS_HARP_SONGS,
  loadCompletedBluesCourseSteps,
  toggleBluesCourseStepCompleted,
} from '../bluesCrossHarpCourse';
import { JAM_PROGRESSIONS, JAM_STYLES } from '../jamStyles';
import { parseJianpuTab } from '../tabParser';

describe('bluesCrossHarpCourse', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('provides 6 progressive Cross Harp lessons with valid Jam styles and full C-harp hole mappings', () => {
    expect(BLUES_CROSS_HARP_SONGS).toHaveLength(6);
    const validStyles = new Set(JAM_STYLES.map((s) => s.id));
    const validProgressions = new Set(JAM_PROGRESSIONS.map((p) => p.id));
    const seenIds = new Set<string>();

    BLUES_CROSS_HARP_SONGS.forEach((lesson, idx) => {
      expect(lesson.step).toBe(idx + 1);
      expect(seenIds.has(lesson.id)).toBe(false);
      seenIds.add(lesson.id);
      expect(lesson.harmonicaType).toBe('diatonic10');
      expect(lesson.key).toBe('G');
      expect(validStyles.has(lesson.jamStyleId)).toBe(true);
      expect(validProgressions.has(lesson.jamProgressionId)).toBe(true);

      const notes = parseJianpuTab(
        lesson.notation,
        'diatonic10',
        'C',
        'richter',
        'solo',
        undefined,
        0,
        lesson.key,
      );
      expect(notes.length).toBeGreaterThanOrEqual(16);
      for (const n of notes) {
        if (!n.isRest) {
          expect(n.mapped, `${lesson.id} note ${n.rawToken}`).not.toBeNull();
        }
      }
    });
  });

  it('persists completed Cross Harp course steps cleanly', () => {
    expect(loadCompletedBluesCourseSteps()).toEqual([]);
    expect(toggleBluesCourseStepCompleted(1)).toEqual([1]);
    expect(toggleBluesCourseStepCompleted(3)).toEqual([1, 3]);
    expect(toggleBluesCourseStepCompleted(1)).toEqual([3]);
    expect(loadCompletedBluesCourseSteps()).toEqual([3]);
  });
});
