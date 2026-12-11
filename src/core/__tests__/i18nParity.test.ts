import { describe, expect, it } from 'vitest';
import { TRANSLATIONS } from '../i18n';

function collectLeafKeys(obj: unknown, prefix = ''): string[] {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
    return prefix ? [prefix] : [];
  }
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v, next));
    } else {
      keys.push(next);
    }
  }
  return keys.sort();
}

function getByPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, seg) => {
    if (acc && typeof acc === 'object') {
      return (acc as Record<string, unknown>)[seg];
    }
    return undefined;
  }, obj);
}

describe('i18n trilingual key parity', () => {
  it('ensures zh, en, and ja have identical leaf key sets', () => {
    const zhKeys = collectLeafKeys(TRANSLATIONS.zh);
    const enKeys = collectLeafKeys(TRANSLATIONS.en);
    const jaKeys = collectLeafKeys(TRANSLATIONS.ja);

    expect(enKeys).toEqual(zhKeys);
    expect(jaKeys).toEqual(zhKeys);
  });

  it('ensures no locale has empty string values', () => {
    const zhKeys = collectLeafKeys(TRANSLATIONS.zh);
    for (const locale of ['zh', 'en', 'ja'] as const) {
      const dict = TRANSLATIONS[locale];
      for (const key of zhKeys) {
        if (key === 'overdubSuffix' && locale !== 'zh') continue;
        const val = getByPath(dict, key);
        if (typeof val === 'string') {
          expect(val.trim().length, `${locale}.${key} should not be empty`).toBeGreaterThan(0);
        }
      }
    }
  });
});
