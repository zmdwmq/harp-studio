import { recordDiagnosticEvent } from './diagnostics';
import { JSON_SCHEMA_KEYS, LEGACY_KEY_ALIASES, STORAGE_KEYS } from './storageKeys';
import { APP_VERSION } from './version';

export const SETTINGS_SCHEMA_VERSION = 6;
const SETTINGS_SCHEMA_META_KEY = STORAGE_KEYS.settingsSchema;

export interface SettingsMigrationReport {
  previousVersion: number;
  currentVersion: number;
  appliedVersions: number[];
  repairedKeys: string[];
  migratedKeys: string[];
  migratedAt: string;
}

type MigrationHandler = (storage: Storage, migratedKeys: string[]) => void;

/**
 * 有序版本迁移注册表：key 表示目标版本号（从 key-1 升级到 key）。
 */
const MIGRATION_STEPS: Record<number, MigrationHandler> = {
  6: (storage, migratedKeys) => {
    for (const { from, to } of LEGACY_KEY_ALIASES) {
      try {
        const oldVal = storage.getItem(from);
        const curVal = storage.getItem(to);
        if (oldVal !== null && oldVal !== '' && (curVal === null || curVal === '')) {
          storage.setItem(to, oldVal);
          migratedKeys.push(`${from}->${to}`);
        }
      } catch {
        // ignore storage quota errors
      }
    }
  },
};

function getStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

/**
 * 在应用启动时执行设置项版本号检查与损坏 JSON 隔离备份，
 * 确保老版本用户升级后不会因旧格式或坏数据导致白屏。
 */
export function runSettingsMigrations(storageArg?: Storage): SettingsMigrationReport {
  const storage = getStorage(storageArg);
  const nowIso = new Date().toISOString();
  const repairedKeys: string[] = [];
  const migratedKeys: string[] = [];
  const appliedVersions: number[] = [];

  if (!storage) {
    return {
      previousVersion: SETTINGS_SCHEMA_VERSION,
      currentVersion: SETTINGS_SCHEMA_VERSION,
      appliedVersions,
      repairedKeys,
      migratedKeys,
      migratedAt: nowIso,
    };
  }

  let previousVersion = 1;
  try {
    const metaRaw = storage.getItem(SETTINGS_SCHEMA_META_KEY);
    if (metaRaw) {
      const parsed = JSON.parse(metaRaw) as { version?: number };
      if (typeof parsed?.version === 'number' && Number.isFinite(parsed.version)) {
        previousVersion = parsed.version;
      }
    }
  } catch {
    previousVersion = 1;
  }

  // 0. 按版本号依次执行增量迁移步骤
  for (let targetVer = Math.max(2, Math.floor(previousVersion) + 1); targetVer <= SETTINGS_SCHEMA_VERSION; targetVer++) {
    const step = MIGRATION_STEPS[targetVer];
    if (step) {
      step(storage, migratedKeys);
      appliedVersions.push(targetVer);
    }
  }

  // 1. 校验并保护关键 JSON 存储键：无法解析时保留备份并移除坏键
  for (const key of JSON_SCHEMA_KEYS) {
    const raw = storage.getItem(key);
    if (raw == null || raw === '') continue;
    try {
      const parsed = JSON.parse(raw);
      if (parsed === null || (typeof parsed !== 'object' && !Array.isArray(parsed))) {
        throw new Error('Unexpected primitive JSON root');
      }
    } catch {
      try {
        storage.setItem(`${key}__corrupt_backup`, raw.slice(0, 4096));
      } catch {
        // ignore quota errors
      }
      storage.removeItem(key);
      repairedKeys.push(key);
    }
  }

  // 2. 数值型配置越界修正
  const clampNumberKey = (key: string, min: number, max: number, fallback: number) => {
    const raw = storage.getItem(key);
    if (raw == null) return;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < min || n > max) {
      storage.setItem(key, String(fallback));
      repairedKeys.push(key);
    }
  };

  clampNumberKey(STORAGE_KEYS.dailyGoalFrames, 50, 10000, 300);
  clampNumberKey(STORAGE_KEYS.dailyMinutesGoal, 5, 240, 15);
  clampNumberKey(STORAGE_KEYS.a4Hz, 415, 465, 440);
  clampNumberKey(STORAGE_KEYS.songKey, -1, 11, -1);
  clampNumberKey(STORAGE_KEYS.latencyLegacyMs, -500, 500, 0);
  clampNumberKey(STORAGE_KEYS.latencyWebAudioMs, -500, 500, 0);
  clampNumberKey(STORAGE_KEYS.latencyWasapiMs, -500, 500, 0);
  clampNumberKey(STORAGE_KEYS.noiseGateDb, -90, -10, -45);

  const validateEnumKey = (key: string, allowed: string[], fallback: string) => {
    const raw = storage.getItem(key);
    if (raw == null) return;
    if (!allowed.includes(raw)) {
      storage.setItem(key, fallback);
      repairedKeys.push(key);
    }
  };

  validateEnumKey(STORAGE_KEYS.wasapiBufferFrames, ['0', '64', '128', '256', '512'], '0');
  validateEnumKey(STORAGE_KEYS.uiScale, ['standard', 'large', 'xlarge'], 'standard');
  validateEnumKey(STORAGE_KEYS.inputChannelMode, ['ch1', 'ch2', 'mix'], 'ch1');
  validateEnumKey(STORAGE_KEYS.experienceMode, ['guided', 'studio'], 'guided');

  // 3. 记录迁移元信息
  try {
    storage.setItem(
      SETTINGS_SCHEMA_META_KEY,
      JSON.stringify({
        version: SETTINGS_SCHEMA_VERSION,
        lastAppVersion: APP_VERSION,
        migratedAt: nowIso,
        appliedVersions,
        migratedKeys,
        repairedKeys,
      }),
    );
  } catch {
    // ignore quota errors
  }

  return {
    previousVersion,
    currentVersion: SETTINGS_SCHEMA_VERSION,
    appliedVersions,
    repairedKeys,
    migratedKeys,
    migratedAt: nowIso,
  };
}

/** Safe localStorage setter that catches QuotaExceededError and records diagnostic warning. */
export function safeStorageSetItem(
  key: string,
  value: string,
  storageArg?: Storage,
): boolean {
  const storage = getStorage(storageArg);
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch (err) {
    recordDiagnosticEvent(
      'WARN',
      'storage-quota',
      `Failed writing "${key}": ${err instanceof Error ? err.message : String(err)}`,
    );
    return false;
  }
}
