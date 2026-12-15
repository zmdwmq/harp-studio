import { isTauriRuntime } from '../adapters/platformAdapter';
import {
  wasapiStartRecording,
  wasapiStopRecording,
} from '../adapters/tauriDspBridge';
import { recordDiagnosticEvent } from '../core/diagnostics';
import type { DspPresetId } from '../core/dspPresets';
import type { RecordedPitchPoint } from '../core/projectSerializer';
import { computeWaveformPeaks } from './audioEngineProjectIO';
import type { InternalHarpTrack, TrackMetaSnapshot } from './trackEditorService';

export interface PunchInHost {
  ensureContext: () => AudioContext;
  getTempoRate: () => number;
  getAudioBackend: () => 'webaudio' | 'wasapi';
  getLoopState: () => { enabled: boolean; a: number; b: number };
  setLoop: (enabled: boolean, aSec: number, bSec: number) => void;
  resetRecorderBuffers: (withPlayAlong: boolean) => void;
  setIsRecording: (recording: boolean) => void;
  startPlayback: (fromSec: number, includeTracks: boolean) => void;
  stopPlayback: (resetOffset: boolean) => void;
  stopNativeWasapiRecordingAndAddTrack: (
    overrideName?: string,
    suppressLatencyComp?: boolean
  ) => Promise<TrackMetaSnapshot[] | null>;
  flushRecorderWorkletIfNeeded: () => Promise<void>;
  stopRecording: () => TrackMetaSnapshot | null;
  finalizePunchTrack: (
    trackId: string,
    targetPunchSec: number,
    safeA: number,
    safeB: number
  ) => TrackMetaSnapshot | null;
}

export interface GainCheckHost {
  getAudioBackend: () => 'webaudio' | 'wasapi';
  hasMicStream: () => boolean;
  isBusy: () => boolean;
  setIsCalibrating: (v: boolean) => void;
  resetCalibratingChunks: () => void;
  takeCalibratingChunks: () => Float32Array[];
}

export interface LoopTakeHost {
  ensureContext: () => AudioContext;
  getLoopState: () => { a: number; b: number };
  getTempoRate: () => number;
  getAudioBackend: () => 'webaudio' | 'wasapi';
  setLoop: (enabled: boolean, aSec: number, bSec: number) => void;
  beginLoopTakeCapture: () => void;
  setIsRecording: (recording: boolean) => void;
  startPlayback: (fromSec: number, includeTracks: boolean) => void;
  stopPlayback: (resetOffset: boolean) => void;
  flushRecorderWorkletIfNeeded: () => Promise<void>;
  consumeWebRecordedAndPitch: (clearLivePeaks: boolean) => {
    chunks: Float32Array[];
    pitchSnap: RecordedPitchPoint[];
  };
  resetTakeTiming: (clearLivePeaks: boolean) => RecordedPitchPoint[];
  commitLoopTakeTrack: (
    buf: AudioBuffer,
    pitchSnap: RecordedPitchPoint[],
    takeNumber: number,
    a: number,
    b: number,
    muteNewTrack: boolean,
    previousCreatedIds: string[]
  ) => { id: string; meta: TrackMetaSnapshot; tracks: TrackMetaSnapshot[] };
}

/**
 * Punch-In 局部补录：预滚播放 -> 到达 A 点自动切入录音 -> 到达 B 点自动停止、精确裁剪并对齐。
 */
export function startPunchInSession(
  host: PunchInHost,
  preRollSec: number,
  punchASec: number,
  punchBSec: number,
  onPhaseChange: (phase: 'preroll' | 'recording' | 'done') => void,
  onAutoStop: (track: TrackMetaSnapshot | null) => void
): { cancel: () => void } {
  host.ensureContext();
  const safeA = Math.max(0, punchASec);
  const safeB = Math.max(safeA + 0.3, punchBSec);
  const startSec = Math.max(0, safeA - Math.max(0, preRollSec));
  const rate = Math.max(0.25, host.getTempoRate());
  const preRollMs = ((safeA - startSec) / rate) * 1000;
  const targetPunchSec = (safeB - safeA) / rate;
  const punchDurMs = targetPunchSec * 1000;
  const postRollSafetyMs = 120;
  const useWasapi = host.getAudioBackend() === 'wasapi' && isTauriRuntime();

  const prevLoop = host.getLoopState();
  if (prevLoop.enabled) {
    host.setLoop(false, prevLoop.a, prevLoop.b);
  }

  let canceled = false;
  let preTimer: number | null = null;
  let stopTimer: number | null = null;

  host.resetRecorderBuffers(true);
  host.setIsRecording(false);

  onPhaseChange('preroll');
  host.startPlayback(startSec, true);

  const beginPunchRecord = () => {
    if (canceled) return;
    host.resetRecorderBuffers(true);
    host.setIsRecording(true);
    if (useWasapi) {
      void wasapiStartRecording().catch((err) => {
        recordDiagnosticEvent('ERROR', 'punch-in-start', err instanceof Error ? err.message : String(err));
      });
    }
    onPhaseChange('recording');

    stopTimer = window.setTimeout(() => {
      void (async () => {
        if (canceled) return;
        let finalized: TrackMetaSnapshot | null = null;
        try {
          let meta: TrackMetaSnapshot | null = null;
          if (useWasapi) {
            host.setIsRecording(false);
            host.stopPlayback(true);
            const list = await host.stopNativeWasapiRecordingAndAddTrack(undefined, true);
            meta = list && list.length > 0 ? list[list.length - 1] : null;
          } else {
            await host.flushRecorderWorkletIfNeeded();
            meta = host.stopRecording();
          }
          finalized = meta
            ? host.finalizePunchTrack(meta.id, targetPunchSec, safeA, safeB) ?? meta
            : null;
        } catch (err) {
          recordDiagnosticEvent('ERROR', 'punch-in-stop', err instanceof Error ? err.message : String(err));
        } finally {
          host.setIsRecording(false);
          host.stopPlayback(true);
          if (prevLoop.enabled) {
            host.setLoop(true, prevLoop.a, prevLoop.b);
          }
          onPhaseChange('done');
          onAutoStop(finalized);
        }
      })();
    }, punchDurMs + postRollSafetyMs);
  };

  if (preRollMs <= 15) {
    beginPunchRecord();
  } else {
    preTimer = window.setTimeout(beginPunchRecord, preRollMs);
  }

  return {
    cancel: () => {
      canceled = true;
      if (preTimer !== null) window.clearTimeout(preTimer);
      if (stopTimer !== null) window.clearTimeout(stopTimer);
      host.setIsRecording(false);
      if (useWasapi) {
        void wasapiStopRecording().catch(() => {});
      }
      host.stopPlayback(true);
      if (prevLoop.enabled) {
        host.setLoop(true, prevLoop.a, prevLoop.b);
      }
    },
  };
}

/**
 * 3 秒试音定标向导：检测最大吹奏动态是否过载或过小。
 */
export async function runGainCheckSession(
  host: GainCheckHost,
  durationMs = 3000
): Promise<{
  ok: boolean;
  peakDbfs: number;
  rmsDbfs: number;
  status: 'too_hot' | 'optimal' | 'too_quiet' | 'no_signal';
}> {
  const useWasapi = host.getAudioBackend() === 'wasapi' && isTauriRuntime();
  if ((!useWasapi && !host.hasMicStream()) || host.isBusy()) {
    return { ok: false, peakDbfs: -96, rmsDbfs: -96, status: 'no_signal' };
  }
  let merged: Float32Array;
  if (useWasapi) {
    host.setIsCalibrating(true);
    try {
      await wasapiStartRecording();
      await new Promise((r) => window.setTimeout(r, durationMs));
      const payload = await wasapiStopRecording();
      if (payload.samples.length === 0) {
        return { ok: false, peakDbfs: -96, rmsDbfs: -96, status: 'no_signal' };
      }
      merged = new Float32Array(payload.samples);
    } catch {
      return { ok: false, peakDbfs: -96, rmsDbfs: -96, status: 'no_signal' };
    } finally {
      host.setIsCalibrating(false);
    }
  } else {
    host.resetCalibratingChunks();
    host.setIsCalibrating(true);
    await new Promise((r) => window.setTimeout(r, durationMs));
    host.setIsCalibrating(false);
    const chunks = host.takeCalibratingChunks();
    const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
    if (totalLen === 0) {
      return { ok: false, peakDbfs: -96, rmsDbfs: -96, status: 'no_signal' };
    }
    merged = new Float32Array(totalLen);
    let pos = 0;
    for (const c of chunks) {
      merged.set(c, pos);
      pos += c.length;
    }
  }

  let peak = 0;
  let sumSq = 0;
  for (let i = 0; i < merged.length; i++) {
    const av = Math.abs(merged[i]);
    if (av > peak) peak = av;
    sumSq += av * av;
  }
  const rms = Math.sqrt(sumSq / Math.max(1, merged.length));
  const peakDbfs = peak > 1e-6 ? 20 * Math.log10(peak) : -96;
  const rmsDbfs = rms > 1e-6 ? 20 * Math.log10(rms) : -96;
  let status: 'too_hot' | 'optimal' | 'too_quiet' | 'no_signal' = 'optimal';
  if (peak < 0.002) {
    status = 'no_signal';
  } else if (peakDbfs >= -1.5) {
    status = 'too_hot';
  } else if (peakDbfs < -18) {
    status = 'too_quiet';
  }
  return {
    ok: status !== 'no_signal',
    peakDbfs: Number(peakDbfs.toFixed(1)),
    rmsDbfs: Number(rmsDbfs.toFixed(1)),
    status,
  };
}

/**
 * AB 循环多遍叠录（Loop Take Lanes）：每遍循环结束自动切分并静音旧 Take，方便后续 Comping。
 */
export function startLoopTakeSession(
  host: LoopTakeHost,
  onTakeAdded: (tracks: TrackMetaSnapshot[], takeNumber: number) => void
): { stop: () => Promise<TrackMetaSnapshot | null> } {
  const ctx = host.ensureContext();
  const loop = host.getLoopState();
  const a = Math.max(0, loop.a);
  const b = Math.max(a + 0.5, loop.b);
  const rate = Math.max(0.25, host.getTempoRate());
  const spanMs = ((b - a) / rate) * 1000;
  const useWasapi = host.getAudioBackend() === 'wasapi' && isTauriRuntime();

  host.setLoop(true, a, b);
  host.beginLoopTakeCapture();
  host.setIsRecording(true);

  if (useWasapi) {
    void wasapiStartRecording().catch((err) => {
      recordDiagnosticEvent('ERROR', 'loop-take-start', err instanceof Error ? err.message : String(err));
    });
  }
  host.startPlayback(a, true);

  let takeIdx = 1;
  let stopped = false;
  const createdIds: string[] = [];

  const finalizeCurrentTake = async (restartNext: boolean) => {
    try {
      let buf: AudioBuffer | null = null;
      let pitchSnap: RecordedPitchPoint[] = [];

      if (useWasapi) {
        const payload = await wasapiStopRecording().catch(() => null);
        if (restartNext && !stopped) {
          void wasapiStartRecording().catch((err) => {
            recordDiagnosticEvent('ERROR', 'loop-take-restart', err instanceof Error ? err.message : String(err));
          });
        }
        if (payload && payload.samples.length > 0 && payload.sampleRate > 0) {
          buf = ctx.createBuffer(1, payload.samples.length, payload.sampleRate);
          buf.copyToChannel(new Float32Array(payload.samples), 0);
        }
        pitchSnap = host.resetTakeTiming(restartNext);
      } else {
        const webData = host.consumeWebRecordedAndPitch(restartNext);
        pitchSnap = webData.pitchSnap;
        const totalLen = webData.chunks.reduce((acc, c) => acc + c.length, 0);
        if (totalLen > 0) {
          const merged = new Float32Array(totalLen);
          let off = 0;
          for (const c of webData.chunks) {
            merged.set(c, off);
            off += c.length;
          }
          buf = ctx.createBuffer(1, totalLen, ctx.sampleRate);
          buf.copyToChannel(merged, 0);
        }
      }

      if (!buf) return null;
      const currentTake = takeIdx++;
      const committed = host.commitLoopTakeTrack(
        buf,
        pitchSnap,
        currentTake,
        a,
        b,
        restartNext,
        createdIds
      );
      createdIds.push(committed.id);
      onTakeAdded(committed.tracks, currentTake);
      return committed.meta;
    } catch (err) {
      recordDiagnosticEvent('ERROR', 'loop-take-finalize', err instanceof Error ? err.message : String(err));
      return null;
    }
  };

  const timer = window.setInterval(() => {
    if (stopped) return;
    void finalizeCurrentTake(true);
  }, spanMs);

  return {
    stop: async () => {
      if (stopped) return null;
      stopped = true;
      window.clearInterval(timer);
      try {
        host.setIsRecording(false);
        host.stopPlayback(true);
        if (!useWasapi) {
          await host.flushRecorderWorkletIfNeeded().catch(() => {});
        }
        return await finalizeCurrentTake(false);
      } finally {
        host.setIsRecording(false);
      }
    },
  };
}

export function buildLoopTakeInternalTrack(opts: {
  seq: number;
  takeNumber: number;
  a: number;
  b: number;
  presetId: DspPresetId;
  muted: boolean;
  latencyCompensationMs: number;
  buffer: AudioBuffer;
  pitchTrack?: RecordedPitchPoint[];
}): InternalHarpTrack {
  return {
    id: `track-${Date.now()}-${opts.seq}`,
    name: `Take ${opts.takeNumber} (${opts.a.toFixed(1)}-${opts.b.toFixed(1)}s)`,
    presetId: opts.presetId,
    volume: 1.0,
    muted: opts.muted,
    solo: false,
    offsetMs: Math.round(opts.a * 1000) - opts.latencyCompensationMs,
    fadeInMs: 20,
    fadeOutMs: 30,
    durationSec: opts.buffer.duration,
    peaks: computeWaveformPeaks(opts.buffer, 80),
    buffer: opts.buffer,
    pitchTrack: opts.pitchTrack && opts.pitchTrack.length > 0 ? opts.pitchTrack : undefined,
  };
}
