import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EXPERIENCE_MODE_STORAGE_KEY,
  getExperienceModeVisibility,
  loadExperienceMode,
  saveExperienceMode,
} from '../experienceMode';
import { hasProEntitlement } from '../license';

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

describe('experienceMode', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defaults new users to guided and existing onboarded users to studio', () => {
    vi.stubGlobal('localStorage', makeMemoryStorage({}));
    expect(loadExperienceMode()).toBe('guided');

    vi.stubGlobal('localStorage', makeMemoryStorage({ harpstudio_onboarded_v1: '1' }));
    expect(loadExperienceMode()).toBe('studio');
  });

  it('respects saved mode, falls back on invalid value, and persists round-trip', () => {
    const store = makeMemoryStorage({ [EXPERIENCE_MODE_STORAGE_KEY]: 'invalid_mode' });
    vi.stubGlobal('localStorage', store);
    expect(loadExperienceMode()).toBe('guided');

    saveExperienceMode('studio');
    expect(loadExperienceMode()).toBe('studio');

    saveExperienceMode('guided');
    expect(loadExperienceMode()).toBe('guided');
  });

  it('computes visibility matrix orthogonally from commercial Pro entitlements', () => {
    const guided = getExperienceModeVisibility('guided');
    expect(guided.isGuided).toBe(true);
    expect(guided.showRightRail).toBe(true);
    expect(guided.showRecordingAdvancedControls).toBe(false);
    expect(guided.showEmptyWaveformPanel).toBe(false);
    expect(guided.showWorkspaceViewCapsule).toBe(false);
    expect(guided.showHeaderPluginsButton).toBe(false);
    expect(guided.showAdvancedAudioPrefs).toBe(false);
    expect(guided.showStudioOnlyDockTabs).toBe(false);
    expect(guided.showMetronomeAdvancedControls).toBe(false);

    const studio = getExperienceModeVisibility('studio');
    expect(studio.isGuided).toBe(false);
    expect(studio.showRightRail).toBe(true);
    expect(studio.showRecordingAdvancedControls).toBe(true);
    expect(studio.showEmptyWaveformPanel).toBe(true);
    expect(studio.showWorkspaceViewCapsule).toBe(true);
    expect(studio.showHeaderPluginsButton).toBe(true);
    expect(studio.showAdvancedAudioPrefs).toBe(true);
    expect(studio.showStudioOnlyDockTabs).toBe(true);
    expect(studio.showMetronomeAdvancedControls).toBe(true);

    // Pro entitlement checks remain purely driven by LicenseStatus
    expect(hasProEntitlement('soundfont_gs')).toBe(false);
  });
});
