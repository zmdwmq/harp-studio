import { wasapiStartRecording, wasapiStopRecording } from '../adapters/tauriDspBridge';

export interface LoopbackLatencyResult {
  ok: boolean;
  latencyMs?: number;
  reason?: 'no_mic' | 'no_signal';
}

export interface LoopbackProbeDeps {
  useWasapi: boolean;
  hasWebAudioMic: boolean;
  ensureContext: () => AudioContext;
  setCalibrating: (active: boolean) => void;
  consumeWebAudioChunks: () => Float32Array[];
}

/**
 * 播放 3 声 1600Hz 短促探测脉冲并采集回环信号，计算往返延迟中位数（ms）。
 */
export async function measureLoopbackLatencyProbe(
  deps: LoopbackProbeDeps,
): Promise<LoopbackLatencyResult> {
  if (!deps.useWasapi && !deps.hasWebAudioMic) {
    return { ok: false, reason: 'no_mic' };
  }
  const ctx = deps.ensureContext();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }

  deps.setCalibrating(true);
  const t0 = ctx.currentTime + 0.18;
  const clickOffsetsSec = [0, 0.42, 0.84];

  if (deps.useWasapi) {
    try {
      await wasapiStartRecording();
    } catch {
      deps.setCalibrating(false);
      return { ok: false, reason: 'no_mic' };
    }
  }

  let merged: Float32Array;
  let sr = ctx.sampleRate;

  try {
    for (const dt of clickOffsetsSec) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1600, t0 + dt);
      gain.gain.setValueAtTime(0.001, t0 + dt);
      gain.gain.linearRampToValueAtTime(0.65, t0 + dt + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dt + 0.018);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0 + dt);
      osc.stop(t0 + dt + 0.02);
    }

    await new Promise((resolve) => window.setTimeout(resolve, 1450));
  } finally {
    deps.setCalibrating(false);
  }

  if (deps.useWasapi) {
    try {
      const payload = await wasapiStopRecording();
      if (!payload.samples.length || payload.sampleRate <= 0) {
        return { ok: false, reason: 'no_signal' };
      }
      merged = new Float32Array(payload.samples);
      sr = payload.sampleRate;
    } catch {
      return { ok: false, reason: 'no_signal' };
    }
  } else {
    const chunks = deps.consumeWebAudioChunks();
    const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
    if (totalLen === 0) return { ok: false, reason: 'no_signal' };
    merged = new Float32Array(totalLen);
    let pos = 0;
    for (const chunk of chunks) {
      merged.set(chunk, pos);
      pos += chunk.length;
    }
  }

  const noiseSamples = Math.min(merged.length, Math.floor(sr * 0.12));
  let noisePeak = 0;
  for (let i = 0; i < noiseSamples; i++) {
    const v = Math.abs(merged[i]);
    if (v > noisePeak) noisePeak = v;
  }
  const threshold = Math.max(noisePeak * 3.5, 0.03);

  const measuredList: number[] = [];
  const searchLen = Math.floor(sr * 0.32);
  for (const dt of clickOffsetsSec) {
    const emitIdx = Math.floor((0.18 + dt) * sr);
    const endIdx = Math.min(merged.length, emitIdx + searchLen);
    for (let i = emitIdx; i < endIdx; i++) {
      if (Math.abs(merged[i]) >= threshold) {
        const delayMs = ((i - emitIdx) / sr) * 1000;
        if (delayMs >= 4 && delayMs <= 300) {
          measuredList.push(delayMs);
        }
        break;
      }
    }
  }

  if (measuredList.length === 0) {
    return { ok: false, reason: 'no_signal' };
  }
  measuredList.sort((a, b) => a - b);
  const median = Math.round(measuredList[Math.floor(measuredList.length / 2)]);
  return { ok: true, latencyMs: median };
}
