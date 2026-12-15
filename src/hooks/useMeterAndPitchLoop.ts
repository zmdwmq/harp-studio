import React from 'react';
import type { AudioEngine, MeterAndPitchFrame } from '../audio/AudioEngine';
import type { PluginManager } from '../core/pluginSystem';

export const UI_METER_INTERVAL_MS = 33;

export interface UseMeterAndPitchLoopArgs {
  engine: AudioEngine;
  pluginManager: PluginManager;
  micActive: boolean;
  isPlaying: boolean;
  isRecording: boolean;
  loopEnabled: boolean;
  metroAbLockEnabled: boolean;
  metroEnabled: boolean;
  metroBeat1OffsetMs: number;
  prevPlayTimeRef: React.MutableRefObject<number>;
  setMeter: React.Dispatch<React.SetStateAction<MeterAndPitchFrame>>;
  setCurrentTimeSec: React.Dispatch<React.SetStateAction<number>>;
  syncLiveRecordingPeaks: () => void;
}

/**
 * 30Hz 节流的主舞台电平/音高与播放游标轮询循环（空闲时自动停止 rAF）。
 */
export function useMeterAndPitchLoop({
  engine,
  pluginManager,
  micActive,
  isPlaying,
  isRecording,
  loopEnabled,
  metroAbLockEnabled,
  metroEnabled,
  metroBeat1OffsetMs,
  prevPlayTimeRef,
  setMeter,
  setCurrentTimeSec,
  syncLiveRecordingPeaks,
}: UseMeterAndPitchLoopArgs): void {
  React.useEffect(() => {
    if (!micActive && !isPlaying && !isRecording) return;
    let rafId = 0;
    let lastMeterAt = -UI_METER_INTERVAL_MS;
    let lastPlayUiAt = -UI_METER_INTERVAL_MS;
    let lastRenderedTimeSec = -1;

    const tick = (now: number) => {
      if (micActive && now - lastMeterAt >= UI_METER_INTERVAL_MS) {
        lastMeterAt = now;
        const frame = engine.pollMeterAndPitch();
        pluginManager.emitPitch(frame.match, frame.pitchHz);
        setMeter((prev) => {
          if (
            prev.pitchHz === null &&
            frame.pitchHz === null &&
            Math.abs(prev.rms - frame.rms) < 0.002 &&
            Math.abs(prev.peak - frame.peak) < 0.002 &&
            prev.clipping === frame.clipping
          ) {
            return prev;
          }
          return frame;
        });
      }
      if (isPlaying || isRecording) {
        const nextSec = engine.getCurrentPlayTimeSec();
        if (
          isPlaying &&
          loopEnabled &&
          metroAbLockEnabled &&
          metroEnabled &&
          prevPlayTimeRef.current - nextSec > 0.25
        ) {
          engine.resyncMetronomeBeatOne(metroBeat1OffsetMs);
        }
        prevPlayTimeRef.current = nextSec;
        if (now - lastPlayUiAt >= UI_METER_INTERVAL_MS) {
          lastPlayUiAt = now;
          if (Math.abs(nextSec - lastRenderedTimeSec) >= 0.005) {
            lastRenderedTimeSec = nextSec;
            setCurrentTimeSec(nextSec);
          }
          if (isRecording) {
            syncLiveRecordingPeaks();
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    engine,
    pluginManager,
    micActive,
    isPlaying,
    isRecording,
    loopEnabled,
    metroAbLockEnabled,
    metroEnabled,
    metroBeat1OffsetMs,
    prevPlayTimeRef,
    setMeter,
    setCurrentTimeSec,
    syncLiveRecordingPeaks,
  ]);
}
