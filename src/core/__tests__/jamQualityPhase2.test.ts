import { describe, expect, it } from 'vitest';
import {
  buildJamEventTimeline,
  selectActiveCompEvents,
  type JamConfig,
} from '../../audio/jamBandEngine';
import {
  getSoundFontDiagnostics,
  releaseSoundFontCache,
  renderOfflineSoundFontEvents,
} from '../../audio/soundFontService';
import { getJamStyle } from '../jamStyles';
import {
  computeHumanizedStepTiming,
  computeStrumSpreadSec,
  resolveJamBarSection,
} from '../jamHumanizer';

const BASE_CONFIG: JamConfig = {
  styleId: 'pop_ballad',
  keyPc: 0,
  bpm: 92,
  progressionId: 'pop_1564',
  volumes: { drums: 0.8, bass: 0.85, comp: 0.75 },
  master: 0.9,
  loops: 3, // 3 * 4 = 12 bars -> crosses sectionBStartBar (8)
  humanizeSeed: 1337,
  humanizeAmount: 1,
};

describe('M58: Accompaniment Quality Phase 2', () => {
  it('produces 100% deterministic seeded offline timelines across repeated runs', () => {
    const runA = buildJamEventTimeline(BASE_CONFIG);
    const runB = buildJamEventTimeline(BASE_CONFIG);

    expect(runA.totalBars).toBe(12);
    expect(runA.events.length).toBeGreaterThan(100);
    expect(runA.events).toEqual(runB.events);
    expect(runA.sectionTransitions).toEqual(runB.sectionTransitions);
    expect(runA.sectionTransitions).toContain(8);

    // Every note event has valid non-negative timestamp and MIDI velocity in [1, 127]
    for (const ev of runA.events) {
      expect(ev.timeSec).toBeGreaterThanOrEqual(0);
      if (ev.type === 'noteOn') {
        expect(ev.b).toBeGreaterThanOrEqual(1);
        expect(ev.b).toBeLessThanOrEqual(127);
      }
    }

    // Different seed changes micro-timing/velocity while keeping totalBars & structure
    const runDiffSeed = buildJamEventTimeline({ ...BASE_CONFIG, humanizeSeed: 9001 });
    expect(runDiffSeed.totalBars).toBe(runA.totalBars);
    expect(runDiffSeed.events.length).toBe(runA.events.length);
    expect(runDiffSeed.events).not.toEqual(runA.events);
  });

  it('supports explicit section switching (auto, verse_a, chorus_b, bridge_lift) and role humanization', () => {
    const style = getJamStyle('pop_ballad');
    expect(resolveJamBarSection(2, 8, 'auto').section).toBe('A');
    expect(resolveJamBarSection(8, 8, 'auto').section).toBe('B');
    expect(resolveJamBarSection(10, 8, 'verse_a').section).toBe('A');
    expect(resolveJamBarSection(1, 8, 'chorus_b').section).toBe('B');
    expect(resolveJamBarSection(3, 8, 'bridge_lift')).toMatchObject({
      section: 'C',
      isSectionTransitionBar: true,
    });

    const autoEarly = selectActiveCompEvents(style, 0, 'auto');
    const forcedChorus = selectActiveCompEvents(style, 0, 'chorus_b');
    if (style.compB) {
      expect(autoEarly).toBe(style.comp);
      expect(forcedChorus).toBe(style.compB);
    }

    const kickHum = computeHumanizedStepTiming({
      seed: 42,
      barIndex: 3,
      step: 2,
      stepsPerBar: 8,
      maxMs: 12,
      role: 'kick',
    });
    expect(kickHum.offsetSec).toBeGreaterThanOrEqual(0);
    expect(kickHum.offsetSec).toBeLessThanOrEqual(0.012);
    expect(computeStrumSpreadSec(2, 4, 'strum_down')).toBeCloseTo(0.018, 5);
    expect(computeStrumSpreadSec(0, 4, 'strum_up')).toBeCloseTo(0.027, 5);
  });

  it('exposes SoundFont memory diagnostics, safe cache release, and empty/non-pro fallbacks', async () => {
    releaseSoundFontCache();
    const diag = getSoundFontDiagnostics();
    expect(diag.bufferBytes).toBe(0);
    expect(diag.hasParsedBank).toBe(false);

    const emptyRes = await renderOfflineSoundFontEvents([], 1.0, 44100);
    expect(emptyRes).toBeNull();
  });
});
