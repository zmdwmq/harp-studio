// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_GUIDE_PROGRAM,
  GUIDE_INSTRUMENT_PRESETS,
  getEffectiveSoundEngineMode,
  getGuideInstrumentProgram,
  setGuideInstrumentProgram,
  setSoundEngineMode,
  tryPlaySoundFontNote,
} from '../../audio/soundFontService';
import { __setLicenseStatusForTest } from '../license';

describe('soundFontService', () => {
  beforeEach(() => {
    localStorage.clear();
    __setLicenseStatusForTest({ isPro: false });
    setSoundEngineMode('gs');
    setGuideInstrumentProgram(DEFAULT_GUIDE_PROGRAM);
  });

  it('defaults guide instrument to Acoustic Piano (GM program 0) and persists selection', () => {
    expect(DEFAULT_GUIDE_PROGRAM).toBe(0);
    expect(GUIDE_INSTRUMENT_PRESETS[0].program).toBe(0);
    expect(getGuideInstrumentProgram()).toBe(0);

    setGuideInstrumentProgram(22);
    expect(getGuideInstrumentProgram()).toBe(22);
  });

  it('gates GS SoundFont engine to Pro users while allowing Pro users to toggle Lite Synth', () => {
    // Free user: always falls back to synth
    __setLicenseStatusForTest({ isPro: false });
    setSoundEngineMode('gs');
    expect(getEffectiveSoundEngineMode()).toBe('synth');

    // Pro user: GS enabled by default, can switch to synth
    __setLicenseStatusForTest({ isPro: true });
    expect(getEffectiveSoundEngineMode()).toBe('gs');
    setSoundEngineMode('synth');
    expect(getEffectiveSoundEngineMode()).toBe('synth');
  });

  it('returns false safely from tryPlaySoundFontNote when Free or uninitialized so fallback runs', () => {
    const fakeCtx = {} as AudioContext;
    expect(
      tryPlaySoundFontNote(fakeCtx, {
        channel: 0,
        program: 0,
        midi: 60,
        startTimeSec: 0,
        durationSec: 0.4,
      }),
    ).toBe(false);
  });
});
