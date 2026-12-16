// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startPunchInSession, type PunchInHost } from '../../audio/recordingOrchestrator';
import {
  loadGeneralUserSf2Buffer,
  renderOfflineSoundFontEvents,
  resetSoundFontRetryCooldown,
  tryPlaySoundFontNote,
} from '../../audio/soundFontService';
import { __setLicenseStatusForTest } from '../license';
import { migrateProjectData } from '../projectSerializer';
import { GuideMelodySynth } from '../../audio/guideSynth';
import { JamBandEngine } from '../../audio/jamBandEngine';
import { getAvailableKeysForHarmonicaType, normalizeKeyForHarmonicaType } from '../harmonicaMap';
import { safeStorageSetItem } from '../storageMigration';

describe('M24 stability hardening', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    resetSoundFontRetryCooldown();
  });

  it('1. soundFontService applies retry cooldown on fetch failure and guards closed AudioContext', async () => {
    __setLicenseStatusForTest({ isPro: true });
    const fetchMock = vi.fn().mockRejectedValue(new Error('network error'));
    vi.stubGlobal('fetch', fetchMock);

    const first = await loadGeneralUserSf2Buffer();
    expect(first).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Within cooldown window, should not hammer fetch again
    const second = await loadGeneralUserSf2Buffer();
    expect(second).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Clearing cooldown permits retry
    resetSoundFontRetryCooldown();
    await loadGeneralUserSf2Buffer();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Closed AudioContext silently falls back to false
    const closedCtx = { state: 'closed', currentTime: 0 } as unknown as AudioContext;
    expect(
      tryPlaySoundFontNote(closedCtx, {
        channel: 0,
        midi: 60,
        startTimeSec: 0,
        durationSec: 0.2,
      }),
    ).toBe(false);

    // Invalid offline render durations return null cleanly
    expect(await renderOfflineSoundFontEvents([], 0)).toBeNull();
    expect(await renderOfflineSoundFontEvents([], -3)).toBeNull();
  });

  it('2. startPunchInSession restores loop and clears recording state even if stop throws', async () => {
    vi.useFakeTimers();
    let isRecording = false;
    const setLoop = vi.fn();
    const stopPlayback = vi.fn();
    const onPhase = vi.fn();
    const onAutoStop = vi.fn();

    const host: PunchInHost = {
      ensureContext: () => ({} as AudioContext),
      getTempoRate: () => 1,
      getAudioBackend: () => 'web' as unknown as 'webaudio',
      getLoopState: () => ({ enabled: true, a: 2, b: 6 }),
      setLoop,
      resetRecorderBuffers: vi.fn(),
      setIsRecording: (v) => {
        isRecording = v;
      },
      startPlayback: vi.fn(),
      stopPlayback,
      stopNativeWasapiRecordingAndAddTrack: vi.fn(),
      flushRecorderWorkletIfNeeded: vi.fn().mockRejectedValue(new Error('worklet crash')),
      stopRecording: vi.fn(),
      finalizePunchTrack: vi.fn(),
    };

    startPunchInSession(host, 0, 2, 3, onPhase, onAutoStop);
    expect(isRecording).toBe(true);

    await vi.advanceTimersByTimeAsync(1500);
    expect(isRecording).toBe(false);
    expect(stopPlayback).toHaveBeenCalledWith(true);
    expect(setLoop).toHaveBeenLastCalledWith(true, 2, 6);
    expect(onPhase).toHaveBeenLastCalledWith('done');
    expect(onAutoStop).toHaveBeenCalledWith(null);
  });

  it('3. safeStorageSetItem catches QuotaExceededError without throwing', () => {
    const quotaStorage = {
      setItem: () => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      },
    } as unknown as Storage;

    expect(safeStorageSetItem('harpstudio_test_key', 'payload', quotaStorage)).toBe(false);
  });

  it('4. migrateProjectData clamps extreme parameters, keeps chromatic14, and drops corrupted tracks', () => {
    const { project, warnings } = migrateProjectData({
      harmonicaType: 'chromatic14',
      a4Hz: 999,
      backingParams: { tempoRate: 10, pitchSemitones: -99, volume: -5 },
      tracks: [
        { id: 'bad', name: 'Corrupt', wavBase64: '' },
        { id: 'good', name: 'Valid', wavBase64: 'UklGRg==' },
      ],
    });

    expect(project.harmonicaType).toBe('chromatic14');
    expect(project.a4Hz).toBe(465);
    expect(project.backingParams.tempoRate).toBe(2);
    expect(project.backingParams.pitchSemitones).toBe(-12);
    expect(project.backingParams.volume).toBe(0);
    expect(project.tracks.length).toBe(1);
    expect(warnings.length).toBeGreaterThan(0);
  });

  it('5. GuideMelodySynth disposes safely with external context and JamBandEngine notifies subscribers', () => {
    const closeMock = vi.fn().mockResolvedValue(undefined);
    const fakeSharedCtx = { state: 'running', close: closeMock, currentTime: 0 } as unknown as AudioContext;
    const synth = new GuideMelodySynth(() => fakeSharedCtx);
    synth.dispose();
    expect(closeMock).not.toHaveBeenCalled();

    const engine = new JamBandEngine(() => fakeSharedCtx);
    const states: boolean[] = [];
    const unsub = engine.subscribeRunning((running) => states.push(running));
    engine.stop(false);
    expect(states).toEqual([]);
    unsub();
  });

  it('6. filters out Low keys for chromatic and tremolo harmonicas and normalizes Low keys on switch', () => {
    const diatonicKeys = getAvailableKeysForHarmonicaType('diatonic10').map((k) => k.key);
    expect(diatonicKeys).toContain('Low C');
    expect(diatonicKeys).toContain('Low F');

    for (const nonDiatonic of ['chromatic12', 'chromatic14', 'chromatic16', 'tremolo24'] as const) {
      const keys = getAvailableKeysForHarmonicaType(nonDiatonic).map((k) => k.key);
      expect(keys.some((k) => k.startsWith('Low'))).toBe(false);
      expect(keys).toHaveLength(12);
    }

    expect(normalizeKeyForHarmonicaType('chromatic12', 'Low C')).toBe('C');
    expect(normalizeKeyForHarmonicaType('chromatic14', 'Low Eb')).toBe('Eb');
    expect(normalizeKeyForHarmonicaType('chromatic16', 'Low F')).toBe('F');
    expect(normalizeKeyForHarmonicaType('tremolo24', 'Low D')).toBe('D');
    expect(normalizeKeyForHarmonicaType('diatonic10', 'Low C')).toBe('Low C');
  });
});
