import { recordDiagnosticEvent } from './diagnostics';
import { APP_VERSION } from './version';

export const SETTINGS_SCHEMA_VERSION = 5;
const SETTINGS_SCHEMA_META_KEY = 'harpstudio_settings_schema_v1';

const JSON_STORAGE_KEYS = [
  'harpstudio_custom_presets',
  'harpstudio_custom_presets_v1',
  'harpstudio_practice_stats_v1',
  'harpstudio_pitch_accuracy_v1',
  'harpstudio_practice_log_v1',
  'harpstudio_rank_exams_v1',
  'harpstudio_improv_history_v1',
  'harpstudio_technique_history_v1',
  'harpstudio_plugins_v1',
  'harpstudio_pedal_bindings_v1',
  'harpstudio_metronome_prefs_v1',
  'harpstudio_chromatic_mastery_v1',
  'harpstudio_chromatic_templates_v1',
  'harpstudio_chromatic_custom_licks_v1',
  'harpstudio_blues_course_done_v1',
  'harpstudio_follow_pb_v1',
  'harpstudio_imported_jianpu_v1',
  'harpstudio_ear_stats_v1',
  'harpstudio_detected_keys_v1',
  'harpstudio_custom_ir_v1',
];

export interface SettingsMigrationReport {
  previousVersion: number;
  currentVersion: number;
  repairedKeys: string[];
  migratedAt: string;
}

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

  if (!storage) {
    return {
      previousVersion: SETTINGS_SCHEMA_VERSION,
      currentVersion: SETTINGS_SCHEMA_VERSION,
      repairedKeys,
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

  // 1. 校验并保护关键 JSON 存储键：无法解析时保留备份并移除坏键
  for (const key of JSON_STORAGE_KEYS) {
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

  clampNumberKey('harpstudio_daily_goal_frames_v1', 50, 10000, 300);
  clampNumberKey('harpstudio_daily_minutes_goal_v1', 5, 240, 15);
  clampNumberKey('harpstudio_a4_hz', 415, 465, 440);
  clampNumberKey('harpstudio_song_key_v1', -1, 11, -1);
  clampNumberKey('harpstudio_latency_ms_v1', -500, 500, 0);
  clampNumberKey('harpstudio_noisegate_db_v1', -90, -10, -45);

  const validateEnumKey = (key: string, allowed: string[], fallback: string) => {
    const raw = storage.getItem(key);
    if (raw == null) return;
    if (!allowed.includes(raw)) {
      storage.setItem(key, fallback);
      repairedKeys.push(key);
    }
  };

  validateEnumKey('harpstudio_wasapi_buf_v1', ['0', '64', '128', '256', '512'], '0');
  validateEnumKey('harpstudio_ui_scale_v1', ['standard', 'large', 'xlarge'], 'standard');
  validateEnumKey('harpstudio_input_ch_v1', ['ch1', 'ch2', 'mix'], 'ch1');

  // 3. 记录迁移元信息
  try {
    storage.setItem(
      SETTINGS_SCHEMA_META_KEY,
      JSON.stringify({
        version: SETTINGS_SCHEMA_VERSION,
        lastAppVersion: APP_VERSION,
        migratedAt: nowIso,
        repairedKeys,
      }),
    );
  } catch {
    // ignore quota errors
  }

  return {
    previousVersion,
    currentVersion: SETTINGS_SCHEMA_VERSION,
    repairedKeys,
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
