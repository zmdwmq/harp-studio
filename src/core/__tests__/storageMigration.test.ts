import { describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../storageKeys';
import { runSettingsMigrations, SETTINGS_SCHEMA_VERSION } from '../storageMigration';
import {
  createUserDataBackup,
  parseAndValidateUserBackup,
  restoreUserDataBackup,
} from '../userDataBackup';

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

describe('storageMigration v6 & userDataBackup', () => {
  it('runs ordered v5->v6 legacy alias migrations without overwriting existing v1 keys', () => {
    const storage = makeMemoryStorage({
      [STORAGE_KEYS.settingsSchema]: JSON.stringify({ version: 5 }),
      [STORAGE_KEYS.localeLegacy]: 'en',
      [STORAGE_KEYS.customPresetsLegacy]: JSON.stringify([{ id: 'p1', name: 'Old' }]),
      [STORAGE_KEYS.latencyLegacyMs]: '-35',
    });

    const report = runSettingsMigrations(storage);
    expect(report.previousVersion).toBe(5);
    expect(report.currentVersion).toBe(SETTINGS_SCHEMA_VERSION);
    expect(report.appliedVersions).toContain(6);
    expect(storage.getItem(STORAGE_KEYS.locale)).toBe('en');
    expect(storage.getItem(STORAGE_KEYS.latencyWebAudioMs)).toBe('-35');
    expect(JSON.parse(storage.getItem(STORAGE_KEYS.customPresets)!)).toEqual([
      { id: 'p1', name: 'Old' },
    ]);

    // Does not overwrite if canonical key already exists
    storage.setItem(STORAGE_KEYS.settingsSchema, JSON.stringify({ version: 5 }));
    storage.setItem(STORAGE_KEYS.locale, 'ja');
    runSettingsMigrations(storage);
    expect(storage.getItem(STORAGE_KEYS.locale)).toBe('ja');
  });

  it('quarantines corrupted JSON keys and clamps out-of-range numeric/enum settings', () => {
    const storage = makeMemoryStorage({
      [STORAGE_KEYS.metroPrefs]: '{corrupt-json',
      [STORAGE_KEYS.dailyMinutesGoal]: '9999',
      [STORAGE_KEYS.experienceMode]: 'unknown_mode',
      [STORAGE_KEYS.wasapiBufferFrames]: '999',
    });

    const report = runSettingsMigrations(storage);
    expect(report.repairedKeys).toContain(STORAGE_KEYS.metroPrefs);
    expect(report.repairedKeys).toContain(STORAGE_KEYS.dailyMinutesGoal);
    expect(report.repairedKeys).toContain(STORAGE_KEYS.experienceMode);
    expect(report.repairedKeys).toContain(STORAGE_KEYS.wasapiBufferFrames);

    expect(storage.getItem(STORAGE_KEYS.metroPrefs)).toBeNull();
    expect(storage.getItem(`${STORAGE_KEYS.metroPrefs}__corrupt_backup`)).toBe('{corrupt-json');
    expect(storage.getItem(STORAGE_KEYS.dailyMinutesGoal)).toBe('15');
    expect(storage.getItem(STORAGE_KEYS.experienceMode)).toBe('guided');
    expect(storage.getItem(STORAGE_KEYS.wasapiBufferFrames)).toBe('0');
  });

  it('round-trips full user backup export and restore with checksum verification', () => {
    const srcStorage = makeMemoryStorage({
      [STORAGE_KEYS.locale]: 'en',
      [STORAGE_KEYS.experienceMode]: 'guided',
      [STORAGE_KEYS.curriculumChromaticDone]: JSON.stringify([1, 2, 3]),
      [STORAGE_KEYS.practiceLog]: JSON.stringify({ '2026-12-17': 600 }),
      harpstudio_license_secret_v1: 'should-never-be-exported',
    });

    const backup = createUserDataBackup(srcStorage);
    expect(backup.entries['harpstudio_license_secret_v1']).toBeUndefined();
    expect(backup.entries[STORAGE_KEYS.experienceMode]).toBe('guided');

    const rawJson = JSON.stringify(backup);
    const parsed = parseAndValidateUserBackup(rawJson);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const targetStorage = makeMemoryStorage({});
    const restored = restoreUserDataBackup(parsed.backup, 'overwrite', targetStorage);
    expect(restored.restoredKeys).toBe(4);
    expect(targetStorage.getItem(STORAGE_KEYS.locale)).toBe('en');
    expect(targetStorage.getItem(STORAGE_KEYS.experienceMode)).toBe('guided');
    expect(JSON.parse(targetStorage.getItem(STORAGE_KEYS.curriculumChromaticDone)!)).toEqual([
      1, 2, 3,
    ]);

    // Tampered checksum should fail validation
    const tampered = JSON.parse(rawJson);
    tampered.entries[STORAGE_KEYS.locale] = 'ja';
    const invalid = parseAndValidateUserBackup(JSON.stringify(tampered));
    expect(invalid.ok).toBe(false);
  });
});
