import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildFeedbackIssueDraft,
  getLocalStatsSummary,
  isLocalStatsOptIn,
  recordLocalStatEvent,
  resetLocalStats,
  sanitizeDiagnosticText,
  setLocalStatsOptIn,
} from '../feedbackAndStats';

describe('M60: Opt-in Local Stats & Sanitized Feedback Draft', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      },
    });
  });

  it('keeps local stats disabled by default and only increments when opted in', () => {
    expect(isLocalStatsOptIn()).toBe(false);
    recordLocalStatEvent('exports_completed');
    expect(getLocalStatsSummary().counters.exports_completed).toBe(0);

    setLocalStatsOptIn(true);
    expect(isLocalStatsOptIn()).toBe(true);
    recordLocalStatEvent('exports_completed');
    recordLocalStatEvent('exports_completed');
    recordLocalStatEvent('practice_sessions');

    const summary = getLocalStatsSummary();
    expect(summary.optIn).toBe(true);
    expect(summary.counters.exports_completed).toBe(2);
    expect(summary.counters.practice_sessions).toBe(1);
    expect(summary.updatedAt).not.toBeNull();

    resetLocalStats();
    expect(getLocalStatsSummary().counters.exports_completed).toBe(0);
  });

  it('sanitizes local user home and Windows paths in feedback drafts', () => {
    const cleaned = sanitizeDiagnosticText(
      'Failed reading C:\\Users\\alice\\Documents\\song.harpproj and F:\\google\\harp-studio\\secret.txt'
    );
    expect(cleaned).not.toContain('alice');
    expect(cleaned).not.toContain('F:\\google');
    expect(cleaned).toContain('<USER_HOME>');
    expect(cleaned).toContain('<WIN_PATH>\\secret.txt');

    const draft = buildFeedbackIssueDraft({
      category: 'audio',
      summary: 'WASAPI glitch at C:\\Users\\bob\\Desktop\\take.wav',
      runtime: 'tauri',
      audioBackend: 'wasapi',
      sampleRate: 48000,
      recentWarnings: ['[soundfont] failed at D:\\audio\\test.sf2'],
    });
    expect(draft).toContain('音频/设备问题');
    expect(draft).toContain('wasapi (48000 Hz)');
    expect(draft).not.toContain('bob');
    expect(draft).not.toContain('D:\\audio');
  });
});
