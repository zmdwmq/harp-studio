import { wasapiStartRecording, wasapiStopRecording } from '../adapters/tauriDspBridge';

export interface TapBeatOffset {
  beatIndex: number;
  offsetMs: number | null;
}

export interface TapLatencyResult {
  ok: boolean;
  latencyMs?: number;
  beatOffsets?: TapBeatOffset[];
  usedCount?: number;
  reason?: 'no_mic' | 'too_few_beats' | 'cancelled';
}

export interface TapCalibrationDeps {
  useWasapi: boolean;
  hasWebAudioMic: boolean;
  ensureContext: () => AudioContext;
  setCalibrating: (active: boolean) => void;
  consumeWebAudioChunks: () => Float32Array[];
  onBeat?: (beatIndex: number, totalBeats: number) => void;
  isCancelled?: () => boolean;
}

export const TAP_CALIBRATION_BPM = 100;
export const TAP_CALIBRATION_BEATS = 8;
export const TAP_CALIBRATION_LEAD_IN_SEC = 0.35;
export const TAP_CALIBRATION_BEAT_INTERVAL_SEC = 60 / TAP_CALIBRATION_BPM; // 0.6s

/**
 * 分析戴耳机跟拍录制的 PCM 起音，计算相对于理论拍点的时间偏移中位数（ms）。
 */
export function analyzeTapCalibrationOffsets(
  samples: Float32Array,
  sampleRate: number,
  beatTimesSec: number[],
): TapLatencyResult {
  if (!samples.length || sampleRate <= 0 || beatTimesSec.length === 0) {
    return { ok: false, reason: 'too_few_beats', beatOffsets: [] };
  }

  // 采样首拍前的静默区（0 ~ 0.20s）作为环境底噪参考
  const preRollEnd = Math.min(samples.length, Math.floor(sampleRate * 0.2));
  let noisePeak = 0;
  for (let i = 0; i < preRollEnd; i++) {
    const v = Math.abs(samples[i]);
    if (v > noisePeak) noisePeak = v;
  }
  const threshold = Math.max(noisePeak * 4.0, 0.035);

  const beatOffsets: TapBeatOffset[] = [];
  for (let b = 0; b < beatTimesSec.length; b++) {
    const beatSec = beatTimesSec[b];
    const startIdx = Math.max(0, Math.floor((beatSec - 0.12) * sampleRate));
    const endIdx = Math.min(samples.length, Math.floor((beatSec + 0.36) * sampleRate));

    let detectedOffsetMs: number | null = null;
    for (let i = startIdx; i + 2 < endIdx; i++) {
      // 连续 3 个采样中有 2 个以上超过阈值，避免单点毛刺误触发
      let hits = 0;
      if (Math.abs(samples[i]) >= threshold) hits++;
      if (Math.abs(samples[i + 1]) >= threshold) hits++;
      if (Math.abs(samples[i + 2]) >= threshold) hits++;
      if (hits >= 2) {
        const onsetSec = i / sampleRate;
        detectedOffsetMs = Math.round((onsetSec - beatSec) * 1000);
        break;
      }
    }

    beatOffsets.push({
      beatIndex: b,
      offsetMs: detectedOffsetMs,
    });
  }

  // 优先丢弃第 1 拍（热身适应拍）；若有效拍不足则回退到全部有效拍
  const nonFirstValid = beatOffsets
    .slice(1)
    .map((x) => x.offsetMs)
    .filter((v): v is number => v !== null);
  const allValid = beatOffsets
    .map((x) => x.offsetMs)
    .filter((v): v is number => v !== null);

  const candidates = nonFirstValid.length >= 3 ? nonFirstValid : allValid;
  if (candidates.length < 2) {
    return { ok: false, reason: 'too_few_beats', beatOffsets };
  }

  const sorted = [...candidates].sort((a, b) => a - b);
  const rawMedian = sorted[Math.floor(sorted.length / 2)];
  const inliers =
    sorted.length >= 3 ? sorted.filter((v) => Math.abs(v - rawMedian) <= 120) : sorted;
  const finalPool = inliers.length >= 2 ? inliers : sorted;
  const finalMedian = finalPool[Math.floor(finalPool.length / 2)];
  const clamped = Math.max(-500, Math.min(500, Math.round(finalMedian)));

  return {
    ok: true,
    latencyMs: clamped,
    beatOffsets,
    usedCount: finalPool.length,
  };
}

/**
 * 播放 8 拍 100 BPM 节拍器（耳机监听），同时采集麦克风起音以测算真实延迟偏移。
 */
export async function runTapLatencyProbe(
  deps: TapCalibrationDeps,
): Promise<TapLatencyResult> {
  if (!deps.useWasapi && !deps.hasWebAudioMic) {
    return { ok: false, reason: 'no_mic' };
  }

  const ctx = deps.ensureContext();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }

  deps.setCalibrating(true);
  const beatTimesSec = Array.from(
    { length: TAP_CALIBRATION_BEATS },
    (_, k) => TAP_CALIBRATION_LEAD_IN_SEC + k * TAP_CALIBRATION_BEAT_INTERVAL_SEC,
  );
  const t0 = ctx.currentTime;

  if (deps.useWasapi) {
    try {
      await wasapiStartRecording();
    } catch {
      deps.setCalibrating(false);
      return { ok: false, reason: 'no_mic' };
    }
  }

  const timers: number[] = [];
  let merged: Float32Array;
  let sr = ctx.sampleRate;

  try {
    for (let k = 0; k < beatTimesSec.length; k++) {
      const dt = beatTimesSec[k];
      const clickAt = t0 + dt;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(k % 4 === 0 ? 960 : 720, clickAt);
      gain.gain.setValueAtTime(0.001, clickAt);
      gain.gain.linearRampToValueAtTime(0.55, clickAt + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.001, clickAt + 0.032);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(clickAt);
      osc.stop(clickAt + 0.035);

      const timer = window.setTimeout(() => {
        if (!deps.isCancelled?.()) {
          deps.onBeat?.(k, TAP_CALIBRATION_BEATS);
        }
      }, Math.max(0, Math.round(dt * 1000)));
      timers.push(timer);
    }

    const totalWaitMs = Math.round(
      (beatTimesSec[beatTimesSec.length - 1] + 0.45) * 1000,
    );
    await new Promise<void>((resolve) => {
      const checkInterval = 80;
      let elapsed = 0;
      const poll = () => {
        if (deps.isCancelled?.() || elapsed >= totalWaitMs) {
          resolve();
          return;
        }
        elapsed += checkInterval;
        const t = window.setTimeout(poll, checkInterval);
        timers.push(t);
      };
      const t = window.setTimeout(poll, checkInterval);
      timers.push(t);
    });
  } finally {
    for (const id of timers) {
      window.clearTimeout(id);
    }
    deps.setCalibrating(false);
  }

  if (deps.isCancelled?.()) {
    if (deps.useWasapi) {
      try {
        await wasapiStopRecording();
      } catch {
        // ignore
      }
    } else {
      deps.consumeWebAudioChunks();
    }
    return { ok: false, reason: 'cancelled' };
  }

  if (deps.useWasapi) {
    try {
      const payload = await wasapiStopRecording();
      if (!payload.samples.length || payload.sampleRate <= 0) {
        return { ok: false, reason: 'too_few_beats', beatOffsets: [] };
      }
      merged = new Float32Array(payload.samples);
      sr = payload.sampleRate;
    } catch {
      return { ok: false, reason: 'too_few_beats', beatOffsets: [] };
    }
  } else {
    const chunks = deps.consumeWebAudioChunks();
    const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
    if (totalLen === 0) {
      return { ok: false, reason: 'too_few_beats', beatOffsets: [] };
    }
    merged = new Float32Array(totalLen);
    let pos = 0;
    for (const chunk of chunks) {
      merged.set(chunk, pos);
      pos += chunk.length;
    }
  }

  return analyzeTapCalibrationOffsets(merged, sr, beatTimesSec);
}
