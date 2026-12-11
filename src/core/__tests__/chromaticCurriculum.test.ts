import { describe, expect, it } from 'vitest';
import { CHROMATIC_GRADED_SONGS } from '../chromaticSongLibrary';
import {
  CHROMATIC_30_DAY_CURRICULUM,
  GRADED_30_DAY_CURRICULUM,
  getCurriculumByTrack,
  getCurriculumTierLabels,
  loadCompletedCurriculumDays,
  resolveCurriculumTrack,
  toggleCurriculumDayCompleted,
} from '../gradedCurriculum';
import { isJamProgressionId, isJamStyleId } from '../jamStyles';
import { parseJianpuTab } from '../tabParser';

describe('chromatic curriculum & graded song library', () => {
  it('provides 30 unique chromatic lessons (10 per tier) with valid jianpu notation and jam presets', () => {
    expect(CHROMATIC_30_DAY_CURRICULUM).toHaveLength(30);
    expect(CHROMATIC_30_DAY_CURRICULUM.filter((d) => d.tier === 'beginner')).toHaveLength(10);
    expect(CHROMATIC_30_DAY_CURRICULUM.filter((d) => d.tier === 'intermediate')).toHaveLength(10);
    expect(CHROMATIC_30_DAY_CURRICULUM.filter((d) => d.tier === 'advanced')).toHaveLength(10);

    const days = new Set(CHROMATIC_30_DAY_CURRICULUM.map((d) => d.day));
    expect(days.size).toBe(30);

    for (const lesson of CHROMATIC_30_DAY_CURRICULUM) {
      const notes = parseJianpuTab(
        lesson.notation,
        'chromatic12',
        'C',
        'richter',
        'solo',
        undefined,
        0,
        lesson.songKey,
      );
      const playable = notes.filter((n) => !n.isRest);
      expect(playable.length).toBeGreaterThan(0);
      if (lesson.jamStyleId) expect(isJamStyleId(lesson.jamStyleId)).toBe(true);
      if (lesson.jamProgressionId) expect(isJamProgressionId(lesson.jamProgressionId)).toBe(true);
    }
  });

  it('provides 36 graded chromatic songs (12 per tier) with valid jianpu notation and jam presets', () => {
    expect(CHROMATIC_GRADED_SONGS).toHaveLength(36);
    expect(CHROMATIC_GRADED_SONGS.filter((s) => s.tier === 'beginner')).toHaveLength(12);
    expect(CHROMATIC_GRADED_SONGS.filter((s) => s.tier === 'intermediate')).toHaveLength(12);
    expect(CHROMATIC_GRADED_SONGS.filter((s) => s.tier === 'advanced')).toHaveLength(12);

    const ids = new Set(CHROMATIC_GRADED_SONGS.map((s) => s.id));
    expect(ids.size).toBe(36);

    for (const song of CHROMATIC_GRADED_SONGS) {
      expect(song.harmonicaType).toBe('chromatic12');
      expect(isJamStyleId(song.jamStyleId)).toBe(true);
      expect(isJamProgressionId(song.jamProgressionId)).toBe(true);
      const notes = parseJianpuTab(
        song.notation,
        song.harmonicaType,
        'C',
        'richter',
        'solo',
        undefined,
        0,
        song.key,
      );
      const playable = notes.filter((n) => !n.isRest);
      expect(playable.length).toBeGreaterThan(0);
    }
  });

  it('resolves curriculum track by harp type and isolates diatonic vs chromatic completion', () => {
    expect(resolveCurriculumTrack('diatonic10')).toBe('diatonic');
    expect(resolveCurriculumTrack('tremolo24')).toBe('diatonic');
    expect(resolveCurriculumTrack('chromatic12')).toBe('chromatic');
    expect(resolveCurriculumTrack('chromatic14')).toBe('chromatic');
    expect(resolveCurriculumTrack('chromatic16')).toBe('chromatic');

    expect(getCurriculumByTrack('diatonic')).toBe(GRADED_30_DAY_CURRICULUM);
    expect(getCurriculumByTrack('chromatic')).toBe(CHROMATIC_30_DAY_CURRICULUM);
    expect(getCurriculumTierLabels('chromatic').beginner).toContain('推杆');

    // Mock minimal localStorage if running in pure node env
    const store = new Map<string, string>();
    const prevWin = globalThis.window;
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
        },
      },
      configurable: true,
    });

    try {
      expect(loadCompletedCurriculumDays('diatonic')).toEqual([]);
      expect(loadCompletedCurriculumDays('chromatic')).toEqual([]);

      toggleCurriculumDayCompleted(3, 'chromatic');
      expect(loadCompletedCurriculumDays('chromatic')).toEqual([3]);
      expect(loadCompletedCurriculumDays('diatonic')).toEqual([]);

      toggleCurriculumDayCompleted(1, 'diatonic');
      expect(loadCompletedCurriculumDays('diatonic')).toEqual([1]);
      expect(loadCompletedCurriculumDays('chromatic')).toEqual([3]);

      toggleCurriculumDayCompleted(3, 'chromatic');
      expect(loadCompletedCurriculumDays('chromatic')).toEqual([]);
    } finally {
      Object.defineProperty(globalThis, 'window', {
        value: prevWin,
        configurable: true,
      });
    }
  });
});
