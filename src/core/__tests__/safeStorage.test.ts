import { describe, expect, it } from 'vitest';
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
