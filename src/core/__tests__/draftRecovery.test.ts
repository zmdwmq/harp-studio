import { describe, expect, it } from 'vitest';
import {
  clearRecoveryDraft,
  loadRecoveryDraftMeta,
  loadRecoveryDraftProject,
  saveRecoveryDraft,
} from '../draftRecovery';
import type { HarpProjectFile } from '../projectSerializer';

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

function makeFakeIdbFactory(): IDBFactory {
  const stores = new Map<string, Map<string, unknown>>();
  const ensureStore = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    return stores.get(name)!;
  };
  return {
    open: (_dbName: string) => {
      const req: Record<string, unknown> = {
        result: {
          objectStoreNames: { contains: () => true },
          createObjectStore: () => {},
          close: () => {},
          transaction: (storeName: string) => {
            const map = ensureStore(storeName);
            const tx: Record<string, unknown> = {
              objectStore: () => ({
                put: (val: unknown, key: string) => {
                  map.set(key, val);
                  queueMicrotask(() => (tx.oncomplete as (() => void) | undefined)?.());
                },
                get: (key: string) => {
                  const getReq: Record<string, unknown> = { result: map.get(key) };
                  queueMicrotask(() => (getReq.onsuccess as (() => void) | undefined)?.());
                  return getReq;
                },
                delete: (key: string) => {
                  map.delete(key);
                  queueMicrotask(() => (tx.oncomplete as (() => void) | undefined)?.());
                },
              }),
            };
            return tx;
          },
        },
      };
      queueMicrotask(() => (req.onsuccess as (() => void) | undefined)?.());
      return req as unknown as IDBOpenDBRequest;
    },
  } as unknown as IDBFactory;
}

const SAMPLE_PROJECT: HarpProjectFile = {
  version: 2,
  savedAt: '2026-12-17T00:00:00.000Z',
  harmonicaType: 'diatonic10',
  harmonicaKey: 'C',
  a4Hz: 440,
  backingTrack: null,
  backingParams: {
    volume: 0.8,
    tempoRate: 1.0,
    pitchSemitones: 0,
    loopEnabled: false,
    loopA: 0,
    loopB: 0,
  },
  tracks: [
    {
      id: 'trk-1',
      name: 'Take 1',
      presetId: 'bright_folk',
      volume: 1,
      muted: false,
      solo: false,
      offsetMs: 0,
      fadeInMs: 10,
      fadeOutMs: 20,
      durationSec: 2.5,
      wavBase64: 'UklGRg==',
    },
  ],
  customPresets: [],
};

describe('draftRecovery', () => {
  it('saves, reads meta/project, and clears recovery draft cleanly', async () => {
    const storage = makeMemoryStorage();
    const idbFactory = makeFakeIdbFactory();

    const saved = await saveRecoveryDraft(SAMPLE_PROJECT, {
      title: 'Draft Song',
      idbFactory,
      storage,
    });
    expect(saved).toBe(true);

    const meta = loadRecoveryDraftMeta(storage);
    expect(meta).not.toBeNull();
    expect(meta?.tracksCount).toBe(1);
    expect(meta?.title).toBe('Draft Song');

    const loaded = await loadRecoveryDraftProject({ idbFactory });
    expect(loaded).not.toBeNull();
    expect(loaded?.tracks).toHaveLength(1);
    expect(loaded?.tracks[0].name).toBe('Take 1');

    await clearRecoveryDraft({ idbFactory, storage });
    expect(loadRecoveryDraftMeta(storage)).toBeNull();
    expect(await loadRecoveryDraftProject({ idbFactory })).toBeNull();
  });

  it('skips empty projects and degrades gracefully when IndexedDB is unavailable', async () => {
    const storage = makeMemoryStorage();
    const emptyProj: HarpProjectFile = { ...SAMPLE_PROJECT, tracks: [] };

    expect(await saveRecoveryDraft(emptyProj, { storage })).toBe(false);
    expect(await saveRecoveryDraft(SAMPLE_PROJECT, { storage })).toBe(false);
    expect(loadRecoveryDraftMeta(storage)).toBeNull();
    expect(await loadRecoveryDraftProject()).toBeNull();
    await expect(clearRecoveryDraft({ storage })).resolves.toBeUndefined();
  });
});
