import { runSettingsMigrations, safeStorageSetItem, SETTINGS_SCHEMA_VERSION } from './storageMigration';
import { STORAGE_KEYS, USER_BACKUP_EXACT_KEYS } from './storageKeys';
import { APP_VERSION } from './version';

export const BACKUP_FORMAT_ID = 'harpstudio-user-backup';

const BACKUP_EXACT_KEYS: readonly string[] = USER_BACKUP_EXACT_KEYS;

const EXCLUDED_KEY_SUBSTRINGS = ['license', 'pro_vault', 'request_code', 'corrupt_backup_'];

export interface BackupAssetSummary {
  totalKeys: number;
  practiceDays: number;
  customSongsCount: number;
  customPresetsCount: number;
  rankExamsPassed: number;
}

export interface HarpUserBackupFile {
  format: typeof BACKUP_FORMAT_ID;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  checksum: string;
  summary: BackupAssetSummary;
  entries: Record<string, string>;
}

export interface ParsedBackupResult {
  ok: true;
  backup: HarpUserBackupFile;
}

export interface ParsedBackupError {
  ok: false;
  error: string;
}

function resolveStorage(storageArg?: Storage): Storage | null {
  if (storageArg) return storageArg;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function isAllowedBackupKey(key: string): boolean {
  if (!key.startsWith('harpstudio_')) return false;
  const lower = key.toLowerCase();
  if (EXCLUDED_KEY_SUBSTRINGS.some((sub) => lower.includes(sub))) return false;
  if (BACKUP_EXACT_KEYS.includes(key)) return true;
  // Also allow future harpstudio_* user preference/progress keys safely
  return !lower.includes('temp') && !lower.includes('cache');
}

/** Deterministic FNV-1a 32-bit hex digest over canonical sorted entries. */
export function computeBackupChecksum(entries: Record<string, string>, schemaVersion: number): string {
  const keys = Object.keys(entries).sort();
  let hash = 0x811c9dc5;
  const feed = (str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
  };
  feed(`v${schemaVersion}:`);
  for (const k of keys) {
    feed(k);
    feed('=');
    feed(entries[k]);
    feed('\n');
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function safeParseJson<T>(raw: string | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function summarizeBackupEntries(entries: Record<string, string>): BackupAssetSummary {
  const practiceLog = safeParseJson<Record<string, unknown>>(entries[STORAGE_KEYS.practiceLog]);
  const importedSongs = safeParseJson<unknown[]>(entries[STORAGE_KEYS.importedJianpu]);
  const presets = safeParseJson<unknown[]>(
    entries[STORAGE_KEYS.customPresets] || entries[STORAGE_KEYS.customPresetsLegacy],
  );
  const rankExams = safeParseJson<Record<string, { passed?: boolean }>>(
    entries[STORAGE_KEYS.rankExams],
  );

  const practiceDays =
    practiceLog && typeof practiceLog === 'object' && !Array.isArray(practiceLog)
      ? Object.keys(practiceLog).length
      : 0;
  const customSongsCount = Array.isArray(importedSongs) ? importedSongs.length : 0;
  const customPresetsCount = Array.isArray(presets) ? presets.length : 0;
  const rankExamsPassed =
    rankExams && typeof rankExams === 'object'
      ? Object.values(rankExams).filter((r) => Boolean(r?.passed)).length
      : 0;

  return {
    totalKeys: Object.keys(entries).length,
    practiceDays,
    customSongsCount,
    customPresetsCount,
    rankExamsPassed,
  };
}

/** Collect all eligible user practice/preference entries into a portable backup payload. */
export function createUserDataBackup(storageArg?: Storage): HarpUserBackupFile {
  const storage = resolveStorage(storageArg);
  const entries: Record<string, string> = {};

  if (storage) {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (!key || !isAllowedBackupKey(key)) continue;
      const val = storage.getItem(key);
      if (typeof val === 'string') {
        entries[key] = val;
      }
    }
  }

  return {
    format: BACKUP_FORMAT_ID,
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    checksum: computeBackupChecksum(entries, SETTINGS_SCHEMA_VERSION),
    summary: summarizeBackupEntries(entries),
    entries,
  };
}

/** Parse and verify integrity of a `.harpbackup.json` string. */
export function parseAndValidateUserBackup(
  rawJson: string,
): ParsedBackupResult | ParsedBackupError {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: '备份文件不是有效的 JSON 格式。' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: '备份文件结构为空或格式无效。' };
  }

  const obj = parsed as Partial<HarpUserBackupFile>;
  if (obj.format !== BACKUP_FORMAT_ID) {
    return { ok: false, error: '不是 HarpStudio 个人数据备份文件 (.harpbackup.json)。' };
  }
  if (typeof obj.schemaVersion !== 'number' || !Number.isFinite(obj.schemaVersion)) {
    return { ok: false, error: '缺少有效的备份版本号 (schemaVersion)。' };
  }
  if (!obj.entries || typeof obj.entries !== 'object' || Array.isArray(obj.entries)) {
    return { ok: false, error: '备份文件中缺少配置条目 (entries)。' };
  }

  const cleanEntries: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj.entries)) {
    if (isAllowedBackupKey(k) && typeof v === 'string') {
      cleanEntries[k] = v;
    }
  }

  const expectedChecksum = computeBackupChecksum(cleanEntries, obj.schemaVersion);
  if (obj.checksum && obj.checksum !== expectedChecksum) {
    return { ok: false, error: '备份文件校验失败（checksum 不匹配），可能已损坏或被截断。' };
  }

  return {
    ok: true,
    backup: {
      format: BACKUP_FORMAT_ID,
      schemaVersion: obj.schemaVersion,
      appVersion: typeof obj.appVersion === 'string' ? obj.appVersion : 'unknown',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      checksum: expectedChecksum,
      summary: summarizeBackupEntries(cleanEntries),
      entries: cleanEntries,
    },
  };
}

export interface RestoreBackupReport {
  restoredKeys: number;
  skippedKeys: number;
  mode: 'merge' | 'overwrite';
}

/**
 * Restore validated backup entries into localStorage and run schema migrations.
 * Never touches offline Pro license files or non-backup keys.
 */
export function restoreUserDataBackup(
  backup: HarpUserBackupFile,
  mode: 'merge' | 'overwrite',
  storageArg?: Storage,
): RestoreBackupReport {
  const storage = resolveStorage(storageArg);
  if (!storage) {
    return { restoredKeys: 0, skippedKeys: 0, mode };
  }

  if (mode === 'overwrite') {
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && isAllowedBackupKey(key)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      storage.removeItem(key);
    }
  }

  let restoredKeys = 0;
  let skippedKeys = 0;

  for (const [key, value] of Object.entries(backup.entries)) {
    if (!isAllowedBackupKey(key) || typeof value !== 'string') {
      skippedKeys += 1;
      continue;
    }
    if (mode === 'merge' && storage.getItem(key) !== null) {
      skippedKeys += 1;
      continue;
    }
    if (safeStorageSetItem(key, value, storage)) {
      restoredKeys += 1;
    } else {
      skippedKeys += 1;
    }
  }

  runSettingsMigrations(storage);
  return { restoredKeys, skippedKeys, mode };
}
