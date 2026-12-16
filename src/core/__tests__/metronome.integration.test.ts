// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as soundFontService from '../../audio/soundFontService';
import { Metronome, type MetronomeBeatMeta } from '../../audio/Metronome';
import { FakeAudioContext } from '../../test/fakeAudioContext';

describe('Metronome integration (FakeAudioContext)', () => {
  let ctx: FakeAudioContext;
  let metro: Metronome;

  beforeEach(() => {
    vi.useFakeTimers();
    ctx = new FakeAudioContext();
    metro = new Metronome();
  });

  afterEach(() => {
    metro.configure(() => ctx.asAudioContext(), { enabled: false });
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('triggers 4 beats per bar in 4/4 quarter mode with accented beat 1', () => {
    const beats: { beat: number; meta?: MetronomeBeatMeta }[] = [];
    metro.setOnBeatCallback((beat, meta) => {
      if (beat >= 0) beats.push({ beat, meta });
    });

    metro.configure(() => ctx.asAudioContext(), {
      enabled: true,
      bpm: 120,
      beatsPerBar: 4,
      subdivision: 'quarter',
      sound: 'electronic',
      volume: 0.7,
    });

    // At 120 BPM, 1 beat = 0.5s, 1 bar = 2.0s. Advance 2.1s.
    ctx.advance(2.1, 20, (ms) => vi.advanceTimersByTime(ms));

    expect(beats.map((b) => b.beat).slice(0, 4)).toEqual([0, 1, 2, 3]);
    // Beat 1 (accent) has a higher frequency than normal beats in electronic mode
    const firstFourOsc = ctx.scheduled.filter((e) => e.kind === 'osc').slice(0, 4);
    expect(firstFourOsc.length).toBe(4);
    expect(firstFourOsc[0].freq!).toBeGreaterThan(firstFourOsc[1].freq!);
  });

  it('schedules eighth, triplet, and swing subdivisions with expected ratios', () => {
    // Eighth: 2 clicks per beat
    metro.configure(() => ctx.asAudioContext(), {
      enabled: true,
      bpm: 120, // 0.5s per beat
      beatsPerBar: 4,
      subdivision: 'eighth',
      sound: 'electronic',
      volume: 0.7,
    });
    ctx.advance(1.05, 20, (ms) => vi.advanceTimersByTime(ms));
    const eighthTimes = ctx.scheduled.map((e) => e.time);
    expect(eighthTimes.length).toBeGreaterThanOrEqual(4);
    expect(eighthTimes[1] - eighthTimes[0]).toBeCloseTo(0.25, 3);

    // Swing: offbeat delayed by swingRatio (0.667)
    metro.configure(() => ctx.asAudioContext(), { enabled: false });
    ctx.scheduled.length = 0;
    metro.configure(() => ctx.asAudioContext(), {
      enabled: true,
      bpm: 120,
      beatsPerBar: 4,
      subdivision: 'swing',
      swingRatio: 0.667,
      sound: 'electronic',
      volume: 0.7,
    });
    ctx.advance(0.6, 20, (ms) => vi.advanceTimersByTime(ms));
    expect(ctx.scheduled.length).toBeGreaterThanOrEqual(2);
    expect(ctx.scheduled[1].time - ctx.scheduled[0].time).toBeCloseTo(0.5 * 0.667, 2);

    // Triplet: 3 clicks per beat
    metro.configure(() => ctx.asAudioContext(), { enabled: false });
    ctx.scheduled.length = 0;
    metro.configure(() => ctx.asAudioContext(), {
      enabled: true,
      bpm: 120,
      beatsPerBar: 4,
      subdivision: 'triplet',
      sound: 'electronic',
      volume: 0.7,
    });
    ctx.advance(0.6, 20, (ms) => vi.advanceTimersByTime(ms));
    expect(ctx.scheduled.length).toBeGreaterThanOrEqual(3);
    expect(ctx.scheduled[1].time - ctx.scheduled[0].time).toBeCloseTo(0.5 / 3, 2);
  });

  it('skips muted beats and increments BPM in speed trainer mode', () => {
    const metas: MetronomeBeatMeta[] = [];
    metro.setOnBeatCallback((beat, meta) => {
      if (beat >= 0 && meta) metas.push(meta);
    });

    metro.configure(() => ctx.asAudioContext(), {
      enabled: true,
      bpm: 120,
      beatsPerBar: 4,
      beatPattern: ['accent', 'mute', 'normal', 'normal'],
      subdivision: 'quarter',
      sound: 'electronic',
      volume: 0.7,
      trainer: {
        enabled: true,
        targetBpm: 140,
        stepBpm: 10,
        everyBars: 1,
        mode: 'up',
      },
    });

    // Bar 1 at 120 BPM = 2.0s. Advance 2.6s to enter bar 2 at 130 BPM.
    ctx.advance(2.6, 20, (ms) => vi.advanceTimersByTime(ms));

    // Beat 1 (index 1) was muted so bar 1 only scheduled 3 clicks (beats 0, 2, 3)
    const bar1Times = ctx.scheduled.filter((e) => e.time < 2.0).map((e) => e.time);
    expect(bar1Times.length).toBe(3);

    // Trainer increased BPM to 130 in bar 2
    const bar2Meta = metas.find((m) => m.barCount === 2);
    expect(bar2Meta?.bpm).toBe(130);
  });

  it('falls back to synthesized clicks when SoundFont is not ready (never silent)', () => {
    // Ensure GS path is exercised and returns false (not loaded)
    const originalAudioContext = globalThis.AudioContext;
    globalThis.AudioContext = FakeAudioContext as unknown as typeof AudioContext;
    const sfSpy = vi.spyOn(soundFontService, 'tryPlaySoundFontNote').mockReturnValue(false);

    try {
      metro.configure(() => ctx.asAudioContext(), {
        enabled: true,
        bpm: 120,
        beatsPerBar: 4,
        subdivision: 'quarter',
        sound: 'drumkit',
        volume: 0.8,
      });

      ctx.advance(1.1, 20, (ms) => vi.advanceTimersByTime(ms));

      expect(sfSpy).toHaveBeenCalled();
      expect(ctx.scheduled.length).toBeGreaterThanOrEqual(2);
    } finally {
      globalThis.AudioContext = originalAudioContext;
    }
  });

  it('leaves zero active timers after repeated start/stop cycles', () => {
    for (let i = 0; i < 3; i++) {
      metro.configure(() => ctx.asAudioContext(), {
        enabled: true,
        bpm: 120,
        sound: 'woodblock',
      });
      ctx.advance(0.4, 20, (ms) => vi.advanceTimersByTime(ms));
      metro.configure(() => ctx.asAudioContext(), { enabled: false });
    }

    expect(vi.getTimerCount()).toBe(0);
  });
});
