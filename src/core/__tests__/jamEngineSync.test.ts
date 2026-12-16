import { describe, expect, it } from 'vitest';
import {
  clampJamLoopRange,
  computeCompStepDurSteps,
  nextJamBarIndex,
  resolveBassToneForStep,
  selectActiveCompEvents,
  shouldTriggerPadAtStep,
} from '../../audio/jamBandEngine';
import { getJamStyle, parseChordSymbol } from '../jamStyles';

describe('jamBandEngine A-B loop & bar sync helpers', () => {
  it('clamps A-B loop ranges safely within totalBars', () => {
    expect(clampJamLoopRange(null, 16)).toBeNull();
    expect(clampJamLoopRange({ startBar: 4, endBar: 7 }, 16)).toEqual({ startBar: 4, endBar: 7 });
    expect(clampJamLoopRange({ startBar: -2, endBar: 30 }, 16)).toEqual({ startBar: 0, endBar: 15 });
    expect(clampJamLoopRange({ startBar: 10, endBar: 3 }, 16)).toEqual({ startBar: 10, endBar: 10 });
  });

  it('advances and wraps bar indices inside A-B loop range', () => {
    const loop = { startBar: 4, endBar: 7 };
    expect(nextJamBarIndex(4, 16, loop)).toEqual({ nextBar: 5, wrapped: false });
    expect(nextJamBarIndex(6, 16, loop)).toEqual({ nextBar: 7, wrapped: false });
    expect(nextJamBarIndex(7, 16, loop)).toEqual({ nextBar: 4, wrapped: true });
    expect(nextJamBarIndex(1, 16, loop)).toEqual({ nextBar: 4, wrapped: true });
  });

  it('advances and wraps normally when A-B loop is disabled', () => {
    expect(nextJamBarIndex(0, 16, null)).toEqual({ nextBar: 1, wrapped: false });
    expect(nextJamBarIndex(15, 16, null)).toEqual({ nextBar: 0, wrapped: true });
  });

  it('extends arpeggio note sustain up to chord boundary when arpeggioSustain is enabled', () => {
    const ev = { step: 0, durSteps: 1, voicing: 'full' as const, mode: 'arp_note' as const, arpIndex: 0 };
    expect(computeCompStepDurSteps(ev, 0, 4, true)).toBe(4);
    expect(computeCompStepDurSteps(ev, 2, 4, true)).toBe(2);
    expect(computeCompStepDurSteps(ev, 0, 8, true)).toBe(4);
    expect(computeCompStepDurSteps(ev, 0, 4, false)).toBe(1);
  });

  it('locks bass to root and retriggers pad on mid-bar chord changes', () => {
    const bar = {
      chords: [parseChordSymbol('C')!, parseChordSymbol('G')!],
    };
    const bassEv = { step: 4, tone: 'fifth' as const, durSteps: 2 };
    expect(
      resolveBassToneForStep(bassEv, 1, 2, 4, bar, 8, bar.chords[1], bar.chords[0], false),
    ).toBe(0);
    expect(shouldTriggerPadAtStep(bar, 0, 8)).toBe(true);
    expect(shouldTriggerPadAtStep(bar, 2, 8)).toBe(false);
    expect(shouldTriggerPadAtStep(bar, 4, 8)).toBe(true);
  });

  it('switches to section B comp pattern at sectionBStartBar', () => {
    const canon = getJamStyle('baroque_canon');
    expect(selectActiveCompEvents(canon, 0)).toBe(canon.comp);
    expect(selectActiveCompEvents(canon, 4)).toBe(canon.compB);
  });
});
