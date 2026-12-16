// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  estimateJamRenderDurationSec,
  JAM_MAX_RENDER_DURATION_SEC,
  JamBandEngine,
  type JamConfig,
  type JamPosition,
} from '../../audio/jamBandEngine';
import { FakeAudioContext } from '../../test/fakeAudioContext';

function makeConfig(overrides: Partial<JamConfig> = {}): JamConfig {
  return {
    styleId: 'pop_ballad_piano',
    keyPc: 0,
    bpm: 120,
    progressionId: 'pop_1564',
    volumes: { drums: 0.8, bass: 0.8, comp: 0.8 },
    master: 0.8,
    loops: 0,
    ...overrides,
  };
}

describe('JamBandEngine integration (FakeAudioContext)', () => {
  let ctx: FakeAudioContext;
  let engine: JamBandEngine;

  beforeEach(() => {
    vi.useFakeTimers();
    ctx = new FakeAudioContext();
    engine = new JamBandEngine(() => ctx.asAudioContext());
  });

  afterEach(() => {
    engine.stop(false);
    vi.useRealTimers();
  });

  it('schedules events on the 16th-note grid and advances position monotonically across 2 bars', () => {
    const positions: JamPosition[] = [];
    const runningStates: boolean[] = [];
    engine.subscribePosition((p) => {
      if (p) positions.push(p);
    });
    engine.subscribeRunning((r) => runningStates.push(r));

    const started = engine.start(makeConfig({ bpm: 120 }));
    expect(started).toBe(true);
    expect(runningStates).toEqual([true]);

    // At 120 BPM, 1 bar (4/4) = 2.0s. Advance 4.1s (> 2 bars).
    ctx.advance(4.1, 20, (ms) => vi.advanceTimersByTime(ms));

    expect(ctx.scheduled.length).toBeGreaterThan(0);

    // Every scheduled event starts within a 16th-note step window after t0
    const t0 = 0.08;
    const stepDur = 60 / 120 / 4; // 0.125s
    for (const ev of ctx.scheduled) {
      expect(ev.time).toBeGreaterThanOrEqual(t0 - 0.001);
      expect(ev.time).toBeLessThanOrEqual(t0 + 4.25);
      const k = Math.floor((ev.time - t0 + 0.002) / stepDur);
      const gridTime = t0 + k * stepDur;
      const offset = ev.time - gridTime;
      expect(offset).toBeGreaterThanOrEqual(-0.002);
      expect(offset).toBeLessThan(stepDur);
    }

    // Check positions reached bar 0, beat 0..3 and bar 1, beat 0..3
    const barBeats = positions.map((p) => `${p.barIndex}:${p.beatInBar}`);
    expect(barBeats).toContain('0:0');
    expect(barBeats).toContain('0:3');
    expect(barBeats).toContain('1:0');
    expect(barBeats).toContain('1:3');

    // Verify monotonic bar/beat progression
    for (let i = 1; i < positions.length; i++) {
      const prev = positions[i - 1];
      const curr = positions[i];
      const prevTotal = prev.loop * prev.totalBars * 4 + prev.barIndex * 4 + prev.beatInBar;
      const currTotal = curr.loop * curr.totalBars * 4 + curr.barIndex * 4 + curr.beatInBar;
      expect(currTotal).toBeGreaterThan(prevTotal);
    }
  });

  it('adapts scheduling interval immediately when BPM is updated mid-playback', () => {
    const positions: JamPosition[] = [];
    engine.subscribePosition((p) => {
      if (p) positions.push(p);
    });

    engine.start(makeConfig({ bpm: 120 }));
    ctx.advance(0.6, 20, (ms) => vi.advanceTimersByTime(ms));
    const countBefore = ctx.scheduled.length;
    const lastTimeBefore = ctx.scheduled[countBefore - 1].time;

    // Double BPM to 240 (stepDur becomes 0.0625s)
    engine.update({ bpm: 240 });
    ctx.advance(1.0, 20, (ms) => vi.advanceTimersByTime(ms));

    const newEvents = ctx.scheduled.slice(countBefore);
    expect(newEvents.length).toBeGreaterThan(0);
    // Events after update should have times strictly increasing and denser
    expect(newEvents[newEvents.length - 1].time).toBeGreaterThan(lastTimeBefore);
    // At 240 BPM, 1 beat = 0.25s, so 1.0s should cover ~4 beats
    const uniqueBeats = new Set(positions.map((p) => `${p.loop}:${p.barIndex}:${p.beatInBar}`));
    expect(uniqueBeats.size).toBeGreaterThanOrEqual(4);
  });

  it('wraps bars within A-B loop range when setLoopRange is active', () => {
    const positions: JamPosition[] = [];
    engine.subscribePosition((p) => {
      if (p) positions.push(p);
    });

    engine.start(makeConfig({ bpm: 120 }));
    engine.setLoopRange({ startBar: 1, endBar: 2 });

    // 1 bar = 2s at 120 BPM. Advance 4.5s -> bar 1 -> bar 2 -> bar 1
    ctx.advance(4.5, 20, (ms) => vi.advanceTimersByTime(ms));

    const barsVisited = positions.map((p) => p.barIndex);
    expect(barsVisited.every((b) => b === 1 || b === 2)).toBe(true);
    // Should see transition 1 -> 2 -> 1
    const firstBar2 = barsVisited.indexOf(2);
    expect(firstBar2).toBeGreaterThan(0);
    const wrappedBackTo1 = barsVisited.indexOf(1, firstBar2);
    expect(wrappedBackTo1).toBeGreaterThan(firstBar2);
  });

  it('jumps immediately to target bar on seekBar without stale pre-scheduled beats', () => {
    const positions: JamPosition[] = [];
    engine.subscribePosition((p) => {
      if (p) positions.push(p);
    });

    engine.start(makeConfig({ bpm: 120 }));
    ctx.advance(0.3, 20, (ms) => vi.advanceTimersByTime(ms));

    positions.length = 0;
    engine.seekBar(3, 0);
    ctx.advance(0.5, 20, (ms) => vi.advanceTimersByTime(ms));

    expect(positions.length).toBeGreaterThan(0);
    expect(positions[0].barIndex).toBe(3);
    expect(positions[0].beatInBar).toBe(0);
  });

  it('stops cleanly, emits false running state, and schedules no further events', () => {
    const runningStates: boolean[] = [];
    const positions: (JamPosition | null)[] = [];
    engine.subscribeRunning((r) => runningStates.push(r));
    engine.subscribePosition((p) => positions.push(p));

    engine.start(makeConfig({ bpm: 120 }));
    ctx.advance(0.5, 20, (ms) => vi.advanceTimersByTime(ms));

    engine.stop(true);
    expect(engine.isRunning()).toBe(false);
    expect(runningStates).toEqual([true, false]);
    expect(positions[positions.length - 1]).toBeNull();

    const scheduledAtStop = ctx.scheduled.length;
    ctx.advance(1.5, 20, (ms) => vi.advanceTimersByTime(ms));
    expect(ctx.scheduled.length).toBe(scheduledAtStop);

    // Calling stop again is idempotent and does not throw
    expect(() => engine.stop(true)).not.toThrow();
  });

  it('supports live style switching (A/B audition path) without stopping', () => {
    engine.start(makeConfig({ styleId: 'pop_ballad_piano', bpm: 120 }));
    ctx.advance(0.5, 20, (ms) => vi.advanceTimersByTime(ms));
    const beforeCount = ctx.scheduled.length;

    engine.update({ styleId: 'bossa_nova' });
    expect(engine.isRunning()).toBe(true);
    expect(engine.getConfig()?.styleId).toBe('bossa_nova');

    ctx.advance(1.0, 20, (ms) => vi.advanceTimersByTime(ms));
    expect(ctx.scheduled.length).toBeGreaterThan(beforeCount);
  });

  it('caps export duration estimate at JAM_MAX_RENDER_DURATION_SEC (300s)', () => {
    const est = estimateJamRenderDurationSec(
      makeConfig({
        bpm: 40, // 6s per bar * 4 bars = 24s per loop; capped at 16 loops = 384s > 300s
        loops: 20,
      }),
    );
    expect(est.truncated).toBe(true);
    expect(est.effectiveSec).toBe(JAM_MAX_RENDER_DURATION_SEC);
  });
});
