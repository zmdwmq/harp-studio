/**
 * 统一的安全存储封装：所有读取在异常/损坏/类型不符时返回 fallback，
 * 所有写入在配额满或存储不可用时返回 false，绝不向调用方抛出异常。
 */

function resolveStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
    return null;
  } catch {
    return null;
  }
}

export function safeGetItem(key: string, storage?: Storage): string | null {
  try {
    return resolveStorage(storage)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function safeSetItem(key: string, value: string, storage?: Storage): boolean {
  try {
    const target = resolveStorage(storage);
    if (!target) return false;
    target.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeRemoveItem(key: string, storage?: Storage): void {
  try {
    resolveStorage(storage)?.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

export function safeGetJson<T>(
  key: string,
  fallback: T,
  validate?: (value: unknown) => value is T,
  storage?: Storage,
): T {
  const raw = safeGetItem(key, storage);
  if (raw === null || raw === '') return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (validate) return validate(parsed) ? parsed : fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function safeSetJson(key: string, value: unknown, storage?: Storage): boolean {
  try {
    return safeSetItem(key, JSON.stringify(value), storage);
  } catch {
    return false;
  }
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
