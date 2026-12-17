import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_METRONOME_PREFS,
  loadCustomMetronomePresets,
  loadMetronomePrefs,
  loadTodayMetroStats,
} from '../metronomePresets';
import { DEFAULT_PEDAL_BINDINGS, loadPedalBindings } from '../pedalController';
import {
  DAILY_MINUTES_GOAL_STORAGE_KEY,
  DEFAULT_DAILY_MINUTES_GOAL,
  PRACTICE_LOG_STORAGE_KEY,
  loadDailyMinutesGoal,
  loadPracticeDailyLog,
} from '../practiceStats';
import { PROJECT_HUB_FAVORITES_KEY, loadFavoriteProjectIds } from '../projectHubPrefs';
import { RANK_EXAM_STORAGE_KEY, loadRankExamRecords } from '../rankExam';
import { TECHNIQUE_HISTORY_STORAGE_KEY, loadTechniqueHistory } from '../techniqueHistory';
import {
  DEFAULT_VIDEO_EXPORT_CONFIG,
  VIDEO_EXPORT_CONFIG_STORAGE_KEY,
  loadSavedVideoExportConfig,
} from '../videoExportPresets';
import {
  isPlainObject,
  safeGetItem,
  safeGetJson,
  safeRemoveItem,
  safeSetItem,
  safeSetJson,
} from '../safeStorage';

function memoryStorage(initial: Record<string, string> = {}): Storage {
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

function throwingStorage(): Storage {
  const fail = () => {
    throw new Error('QuotaExceededError');
  };
  return {
    length: 0,
    clear: fail,
    getItem: fail,
    key: fail,
    removeItem: fail,
    setItem: fail,
  };
}

describe('safeStorage', () => {
  it('round-trips strings and JSON values', () => {
    const s = memoryStorage();
    expect(safeSetItem('a', '1', s)).toBe(true);
    expect(safeGetItem('a', s)).toBe('1');
    expect(safeSetJson('j', { x: [1, 2] }, s)).toBe(true);
    expect(safeGetJson('j', null, undefined, s)).toEqual({ x: [1, 2] });
    safeRemoveItem('a', s);
    expect(safeGetItem('a', s)).toBeNull();
  });

  it('returns fallback for corrupted JSON and failed validation', () => {
    const s = memoryStorage({ bad: '{oops', arr: '[1,2]' });
    expect(safeGetJson('bad', { ok: true }, undefined, s)).toEqual({ ok: true });
    expect(safeGetJson('missing', 7, undefined, s)).toBe(7);
    expect(
      safeGetJson<Record<string, unknown>>('arr', {}, isPlainObject, s),
    ).toEqual({});
  });

  it('never throws when storage is unavailable or quota is exceeded', () => {
    const s = throwingStorage();
    expect(safeGetItem('k', s)).toBeNull();
    expect(safeSetItem('k', 'v', s)).toBe(false);
    expect(safeSetJson('k', { a: 1 }, s)).toBe(false);
    expect(safeGetJson('k', 'fb', undefined, s)).toBe('fb');
    expect(() => safeRemoveItem('k', s)).not.toThrow();
  });

  it('returns false for non-serializable values', () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(safeSetJson('c', circular, memoryStorage())).toBe(false);
  });
});

describe('migrated modules corrupted localStorage fallback', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('falls back to defaults for corrupted batch-1 core state', () => {
    vi.stubGlobal(
      'localStorage',
      memoryStorage({
        harpstudio_metro_prefs_v1: '{corrupt',
        harpstudio_metro_custom_presets_v1: '{"not":"array"}',
        harpstudio_metro_daily_stats_v1: '[1,2,3]',
        [DAILY_MINUTES_GOAL_STORAGE_KEY]: 'NaN',
        [PRACTICE_LOG_STORAGE_KEY]: '{"bad":true}',
        [TECHNIQUE_HISTORY_STORAGE_KEY]: 'not-json',
      }),
    );

    expect(loadMetronomePrefs()).toEqual(DEFAULT_METRONOME_PREFS);
    expect(loadCustomMetronomePresets()).toEqual([]);
    expect(loadTodayMetroStats().bars).toBe(0);
    expect(loadDailyMinutesGoal()).toBe(DEFAULT_DAILY_MINUTES_GOAL);
    expect(loadPracticeDailyLog()).toEqual([]);
    expect(loadTechniqueHistory()).toEqual([]);
  });

  it('falls back to defaults for corrupted batch-2 core modules', () => {
    vi.stubGlobal(
      'localStorage',
      memoryStorage({
        [RANK_EXAM_STORAGE_KEY]: '[]',
        harpstudio_pedal_bindings_v1: '{bad-json',
        [VIDEO_EXPORT_CONFIG_STORAGE_KEY]: '"string-instead-of-object"',
        [PROJECT_HUB_FAVORITES_KEY]: '{"a":1}',
      }),
    );

    expect(loadRankExamRecords()).toEqual({});
    expect(loadPedalBindings()).toEqual(DEFAULT_PEDAL_BINDINGS);
    expect(loadSavedVideoExportConfig()).toEqual(DEFAULT_VIDEO_EXPORT_CONFIG);
    expect(loadFavoriteProjectIds()).toEqual([]);
  });

  it('never throws when localStorage getter throws', () => {
    vi.stubGlobal('localStorage', throwingStorage());

    expect(() => loadMetronomePrefs()).not.toThrow();
    expect(() => loadPracticeDailyLog()).not.toThrow();
    expect(() => loadTechniqueHistory()).not.toThrow();
    expect(() => loadRankExamRecords()).not.toThrow();
    expect(() => loadPedalBindings()).not.toThrow();
    expect(() => loadSavedVideoExportConfig()).not.toThrow();
    expect(() => loadFavoriteProjectIds()).not.toThrow();
  });
});
