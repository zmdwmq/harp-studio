import { invoke } from '@tauri-apps/api/core';
import { isTauriRuntime } from './platformAdapter';
import type { SongMasteryLevel } from '../core/projectSerializer';

export interface ProjectHubConfig {
  rootDir: string;
  defaultDir: string;
  usingFallback: boolean;
  fallbackReason: string | null;
  isCustomDir: boolean;
}

export interface SongProjectSummary {
  id: string;
  title: string;
  artist: string;
  harmonicaType: string;
  harmonicaKey: string;
  bpm: number;
  trackCount: number;
  hasBacking: boolean;
  hasScore: boolean;
  tags: string[];
  mastery: SongMasteryLevel;
  fileBytes: number;
  createdAt: string;
  updatedAt: string;
  discoveredFromDisk: boolean;
}

export interface SongMetaPatch {
  title?: string;
  artist?: string;
  tags?: string[];
  mastery?: SongMasteryLevel;
}

export function makeSafeProjectId(title: string): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
  const prefix = ascii ? `song_${ascii}` : 'song';
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

// ---------- Web / Preview IndexedDB Fallback ----------

const IDB_NAME = 'harpstudio_project_hub_db_v1';
const IDB_STORE_BLOBS = 'project_blobs';
const WEB_INDEX_STORAGE_KEY = 'harpstudio_project_hub_index_v1';

function openWebHubDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE_BLOBS)) {
        db.createObjectStore(IDB_STORE_BLOBS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function idbPutBlob(id: string, bytes: Uint8Array): Promise<void> {
  const db = await openWebHubDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_BLOBS, 'readwrite');
    tx.objectStore(IDB_STORE_BLOBS).put(bytes.slice().buffer, id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB write error'));
    };
  });
}

async function idbGetBlob(id: string): Promise<Uint8Array> {
  const db = await openWebHubDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_BLOBS, 'readonly');
    const req = tx.objectStore(IDB_STORE_BLOBS).get(id);
    req.onsuccess = () => {
      db.close();
      const val = req.result;
      if (!val) {
        reject(new Error('本地浏览器仓库未找到该曲目工程数据'));
        return;
      }
      resolve(new Uint8Array(val as ArrayBuffer));
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('IndexedDB read error'));
    };
  });
}

async function idbDeleteBlob(id: string): Promise<void> {
  const db = await openWebHubDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_BLOBS, 'readwrite');
    tx.objectStore(IDB_STORE_BLOBS).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB delete error'));
    };
  });
}

function readWebIndex(): SongProjectSummary[] {
  try {
    const raw = localStorage.getItem(WEB_INDEX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SongProjectSummary[]) : [];
  } catch {
    return [];
  }
}

function writeWebIndex(items: SongProjectSummary[]): void {
  try {
    localStorage.setItem(WEB_INDEX_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore quota issues
  }
}

// ---------- Unified Hub API ----------

export async function getProjectHubConfig(): Promise<ProjectHubConfig> {
  if (isTauriRuntime()) {
    return invoke<ProjectHubConfig>('project_hub_get_config');
  }
  return {
    rootDir: '浏览器本地仓库 (IndexedDB)',
    defaultDir: '浏览器本地仓库 (IndexedDB)',
    usingFallback: false,
    fallbackReason: null,
    isCustomDir: false,
  };
}

export async function setProjectHubDir(customDir: string | null): Promise<ProjectHubConfig> {
  if (isTauriRuntime()) {
    return invoke<ProjectHubConfig>('project_hub_set_dir', { customDir });
  }
  return getProjectHubConfig();
}

export async function pickProjectHubDir(): Promise<ProjectHubConfig | null> {
  if (isTauriRuntime()) {
    return invoke<ProjectHubConfig | null>('project_hub_pick_dir');
  }
  return null;
}

export async function openProjectHubDir(): Promise<void> {
  if (isTauriRuntime()) {
    await invoke<void>('project_hub_open_dir');
  }
}

export async function listHubProjects(): Promise<SongProjectSummary[]> {
  if (isTauriRuntime()) {
    return invoke<SongProjectSummary[]>('project_hub_list');
  }
  return readWebIndex().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveHubProject(
  summary: SongProjectSummary,
  projectBytes: Uint8Array
): Promise<SongProjectSummary> {
  if (isTauriRuntime()) {
    const metaBytes = new TextEncoder().encode(JSON.stringify(summary));
    const packed = new Uint8Array(4 + metaBytes.length + projectBytes.length);
    new DataView(packed.buffer).setUint32(0, metaBytes.length, true);
    packed.set(metaBytes, 4);
    packed.set(projectBytes, 4 + metaBytes.length);
    return invoke<SongProjectSummary>('project_hub_save', packed);
  }

  const now = new Date().toISOString();
  const savedSummary: SongProjectSummary = {
    ...summary,
    fileBytes: projectBytes.byteLength,
    createdAt: summary.createdAt || now,
    updatedAt: now,
    discoveredFromDisk: false,
  };
  await idbPutBlob(summary.id, projectBytes);
  const items = readWebIndex().filter((it) => it.id !== summary.id);
  items.unshift(savedSummary);
  writeWebIndex(items);
  return savedSummary;
}

export async function loadHubProjectBytes(id: string): Promise<Uint8Array> {
  if (isTauriRuntime()) {
    const buf = await invoke<ArrayBuffer>('project_hub_load', { id });
    return new Uint8Array(buf);
  }
  return idbGetBlob(id);
}

export async function deleteHubProject(id: string): Promise<boolean> {
  if (isTauriRuntime()) {
    return invoke<boolean>('project_hub_delete', { id });
  }
  await idbDeleteBlob(id).catch(() => {});
  const prev = readWebIndex();
  const next = prev.filter((it) => it.id !== id);
  writeWebIndex(next);
  return next.length !== prev.length;
}

export async function updateHubProjectMeta(
  id: string,
  patch: SongMetaPatch
): Promise<SongProjectSummary | null> {
  if (isTauriRuntime()) {
    return invoke<SongProjectSummary | null>('project_hub_update_meta', { id, patch });
  }
  const items = readWebIndex();
  let updated: SongProjectSummary | null = null;
  for (let i = 0; i < items.length; i++) {
    if (items[i].id === id) {
      items[i] = {
        ...items[i],
        title: patch.title?.trim() ? patch.title.trim() : items[i].title,
        artist: patch.artist !== undefined ? patch.artist.trim() : items[i].artist,
        tags: patch.tags ?? items[i].tags,
        mastery: patch.mastery ?? items[i].mastery,
        updatedAt: new Date().toISOString(),
      };
      updated = items[i];
      break;
    }
  }
  if (updated) writeWebIndex(items);
  return updated;
}
