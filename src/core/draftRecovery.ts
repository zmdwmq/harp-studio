import {
  compressProjectJson,
  decompressProjectBytes,
  migrateProjectData,
  type HarpProjectFile,
} from './projectSerializer';
import { isPlainObject, safeGetJson, safeRemoveItem, safeSetJson } from './safeStorage';
import { STORAGE_KEYS } from './storageKeys';

const RECOVERY_DB_NAME = 'harpstudio_recovery_db_v1';
const RECOVERY_STORE_NAME = 'drafts';
const RECOVERY_DRAFT_KEY = 'latest_project_draft';

export interface RecoveryDraftMeta {
  savedAt: string;
  tracksCount: number;
  hasBacking: boolean;
  title?: string;
}

function isRecoveryDraftMeta(value: unknown): value is RecoveryDraftMeta {
  if (!isPlainObject(value)) return false;
  return (
    typeof value.savedAt === 'string' &&
    typeof value.tracksCount === 'number' &&
    typeof value.hasBacking === 'boolean'
  );
}

function openRecoveryDb(idbFactory?: IDBFactory): Promise<IDBDatabase> {
  const factory = idbFactory ?? (typeof indexedDB !== 'undefined' ? indexedDB : undefined);
  return new Promise((resolve, reject) => {
    if (!factory) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = factory.open(RECOVERY_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(RECOVERY_STORE_NAME)) {
        db.createObjectStore(RECOVERY_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open recovery IndexedDB'));
  });
}

async function idbPutDraftBytes(bytes: Uint8Array, idbFactory?: IDBFactory): Promise<void> {
  const db = await openRecoveryDb(idbFactory);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(RECOVERY_STORE_NAME, 'readwrite');
    tx.objectStore(RECOVERY_STORE_NAME).put(bytes.slice().buffer, RECOVERY_DRAFT_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to write recovery draft'));
    };
  });
}

async function idbGetDraftBytes(idbFactory?: IDBFactory): Promise<Uint8Array | null> {
  const db = await openRecoveryDb(idbFactory);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(RECOVERY_STORE_NAME, 'readonly');
    const req = tx.objectStore(RECOVERY_STORE_NAME).get(RECOVERY_DRAFT_KEY);
    req.onsuccess = () => {
      db.close();
      const val = req.result;
      if (!val) {
        resolve(null);
        return;
      }
      resolve(new Uint8Array(val as ArrayBuffer));
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Failed to read recovery draft'));
    };
  });
}

async function idbDeleteDraftBytes(idbFactory?: IDBFactory): Promise<void> {
  const db = await openRecoveryDb(idbFactory);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(RECOVERY_STORE_NAME, 'readwrite');
    tx.objectStore(RECOVERY_STORE_NAME).delete(RECOVERY_DRAFT_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to delete recovery draft'));
    };
  });
}

export function loadRecoveryDraftMeta(storage?: Storage): RecoveryDraftMeta | null {
  const meta = safeGetJson<RecoveryDraftMeta | null>(
    STORAGE_KEYS.recoveryDraftMeta,
    null,
    isRecoveryDraftMeta,
    storage,
  );
  if (!meta) return null;
  if (meta.tracksCount <= 0 && !meta.hasBacking) return null;
  return meta;
}

export async function saveRecoveryDraft(
  project: HarpProjectFile,
  opts?: { title?: string; idbFactory?: IDBFactory; storage?: Storage },
): Promise<boolean> {
  const tracksCount = project.tracks.length;
  const hasBacking = Boolean(project.backingTrack);
  if (tracksCount === 0 && !hasBacking) {
    await clearRecoveryDraft({ idbFactory: opts?.idbFactory, storage: opts?.storage });
    return false;
  }

  try {
    const json = JSON.stringify(project);
    const bytes = await compressProjectJson(json);
    await idbPutDraftBytes(bytes, opts?.idbFactory);
    const meta: RecoveryDraftMeta = {
      savedAt: new Date().toISOString(),
      tracksCount,
      hasBacking,
      title: opts?.title || project.songMeta?.title || project.backingTrack?.name,
    };
    safeSetJson(STORAGE_KEYS.recoveryDraftMeta, meta, opts?.storage);
    return true;
  } catch {
    return false;
  }
}

export async function loadRecoveryDraftProject(opts?: {
  idbFactory?: IDBFactory;
}): Promise<HarpProjectFile | null> {
  try {
    const bytes = await idbGetDraftBytes(opts?.idbFactory);
    if (!bytes) return null;
    const raw = await decompressProjectBytes(bytes);
    const parsed: unknown = JSON.parse(raw);
    return migrateProjectData(parsed).project;
  } catch {
    return null;
  }
}

export async function clearRecoveryDraft(opts?: {
  idbFactory?: IDBFactory;
  storage?: Storage;
}): Promise<void> {
  safeRemoveItem(STORAGE_KEYS.recoveryDraftMeta, opts?.storage);
  try {
    await idbDeleteDraftBytes(opts?.idbFactory);
  } catch {
    // ignore IndexedDB unavailability
  }
}
