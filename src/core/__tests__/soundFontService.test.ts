// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { resolveMetronomeGsMidi } from '../../audio/Metronome';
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
import { computeFourBarLoopRange, parseJianpuTab } from '../tabParser';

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

  it('maps acoustic metronome sounds to GM percussion and keeps electronic/voice on native synth', () => {
    expect(resolveMetronomeGsMidi('woodblock', 'accent')).toBe(76);
    expect(resolveMetronomeGsMidi('woodblock', 'normal')).toBe(77);
    expect(resolveMetronomeGsMidi('drumkit', 'accent')).toBe(36);
    expect(resolveMetronomeGsMidi('drumkit', 'secondary')).toBe(37);
    expect(resolveMetronomeGsMidi('drumkit', 'normal')).toBe(42);
    expect(resolveMetronomeGsMidi('cowbell', 'normal')).toBe(56);
    expect(resolveMetronomeGsMidi('shaker', 'accent')).toBe(69);
    expect(resolveMetronomeGsMidi('electronic', 'accent')).toBeNull();
    expect(resolveMetronomeGsMidi('voice', 'accent')).toBeNull();
  });

  it('computes 4-bar quick loop range anchored at the current note measure', () => {
    const parsed = parseJianpuTab(
      '1 2 3 4 | 5 6 7 1 | 2 3 4 5 | 6 7 1 2 | 3 4 5 6 | 1 2 3 4',
      'diatonic10',
      'C',
    );
    // Anchor at measureIndex=1 (note index 4) -> measures 1..4 (note indices 4..19)
    const range = computeFourBarLoopRange(parsed, 4);
    expect(range).not.toBeNull();
    expect(range!.startMeasure).toBe(1);
    expect(range!.endMeasure).toBe(4);
    expect(parsed[range!.startIdx].measureIndex).toBe(1);
    expect(parsed[range!.endIdx].measureIndex).toBe(4);
  });
});
