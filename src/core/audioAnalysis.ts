import { DspPreset } from './dspPresets';

export interface SmartMasterResult {
  preset: DspPreset;
  rmsDb: number;
  peakDb: number;
  crestFactorDb: number;
  recommendedVolume: number;
  summary: string;
}

export interface AudioTakeSegment {
  startSample: number;
  endSample: number;
  startSec: number;
  endSec: number;
}

/**
 * 纯前端分析口琴干声的峰值、动态范围、低频轰鸣与高频刺耳能量，
 * 自动生成一套防刺耳、均衡润泽的母带级 DSP 预设。
 */
export function analyzeTrackForMastering(
  samples: Float32Array,
  sampleRate: number
): SmartMasterResult {
  const n = samples.length;
  if (n === 0 || sampleRate <= 0) {
    return {
      preset: {
        id: 'smart_master_auto',
        name: '智能母带润色',
        subtitle: '[智能母带] 均衡压缩与空间润色',
        highPassHz: 100,
        lowPassHz: 14500,
        eqLowDb: 0.5,
        eqMidFreq: 3200,
        eqMidDb: -1.5,
        eqHighDb: 1.5,
        compThresholdDb: -18,
        compRatio: 3.0,
        overdriveAmount: 0.04,
        reverbWet: 0.24,
        reverbDecaySec: 1.6,
        delayMs: 0,
        delayFeedback: 0,
      },
      rmsDb: -24,
      peakDb: -6,
      crestFactorDb: 18,
      recommendedVolume: 1.0,
      summary: '默认均衡压缩 + 柔和空间混响',
    };
  }

  let peak = 0;
  let activeSumSq = 0;
  let activeCount = 0;

  // 1-pole 低通 (~160Hz) 与高通差分能量估算
  const lpAlpha = Math.min(0.95, (2 * Math.PI * 160) / sampleRate);
  let lpState = 0;
  let lowEnergySum = 0;
  let highEnergySum = 0;
  let totalEnergySum = 0;
  let prev = 0;

  const hop = Math.max(1, Math.floor(sampleRate * 0.02));
  for (let i = 0; i < n; i += hop) {
    const end = Math.min(n, i + hop);
    let winSq = 0;
    for (let j = i; j < end; j++) {
      const x = samples[j];
      const absX = Math.abs(x);
      if (absX > peak) peak = absX;
      winSq += x * x;

      lpState += lpAlpha * (x - lpState);
      lowEnergySum += lpState * lpState;

      const diff = x - prev;
      prev = x;
      highEnergySum += diff * diff;
      totalEnergySum += x * x;
    }
    const winRms = Math.sqrt(winSq / Math.max(1, end - i));
    if (winRms > 0.005) {
      activeSumSq += winSq;
      activeCount += end - i;
    }
  }

  const rms = activeCount > 0 ? Math.sqrt(activeSumSq / activeCount) : Math.sqrt(totalEnergySum / n);
  const rmsDb = 20 * Math.log10(Math.max(1e-5, rms));
  const peakDb = 20 * Math.log10(Math.max(1e-5, peak));
  const crestFactorDb = Math.max(3, peakDb - rmsDb);

  const lowRatio = totalEnergySum > 1e-9 ? lowEnergySum / totalEnergySum : 0;
  const highRatio = totalEnergySum > 1e-9 ? highEnergySum / totalEnergySum : 0;

  const highPassHz = lowRatio > 0.25 ? 130 : 95;
  const lowPassHz = highRatio > 0.35 ? 12500 : 15500;
  const eqLowDb = lowRatio > 0.28 ? -1.5 : lowRatio < 0.12 ? 1.5 : 0;
  const eqMidDb = highRatio > 0.28 ? -3.0 : highRatio > 0.18 ? -1.5 : -0.5;
  const eqHighDb = highRatio < 0.14 ? 2.5 : highRatio > 0.32 ? -0.5 : 1.0;
  const compThresholdDb = Math.round(Math.max(-24, Math.min(-12, rmsDb + 3)));
  const compRatio = crestFactorDb > 14 ? 3.8 : 2.8;

  // 若整体电平偏低，温和补偿轨道音量（上限 1.6）
  const recommendedVolume =
    rmsDb < -22 ? Number(Math.min(1.6, Math.pow(10, (-18 - rmsDb) / 20)).toFixed(2)) : 1.0;

  const notes: string[] = [`峰值 ${peakDb.toFixed(1)}dB`];
  if (eqMidDb <= -2) notes.push('3.2kHz 刺耳衰减');
  if (highPassHz >= 120) notes.push('低频切轰鸣');
  if (eqHighDb >= 2) notes.push('高频提亮');
  notes.push(`压缩 ${compRatio}:1`);

  return {
    preset: {
      id: 'smart_master_auto',
      name: '智能母带润色',
      subtitle: `[智能母带] ${notes.join(' · ')}`,
      highPassHz,
      lowPassHz,
      eqLowDb,
      eqMidFreq: 3200,
      eqMidDb,
      eqHighDb,
      compThresholdDb,
      compRatio,
      overdriveAmount: 0.05,
      reverbWet: 0.24,
      reverbDecaySec: 1.6,
      delayMs: 0,
      delayFeedback: 0,
    },
    rmsDb: Number(rmsDb.toFixed(1)),
    peakDb: Number(peakDb.toFixed(1)),
    crestFactorDb: Number(crestFactorDb.toFixed(1)),
    recommendedVolume,
    summary: notes.join(' · '),
  };
}

/**
 * 按静音停顿自动将长干声切分为多个独立 Take 片段，便于对比挑选最佳一遍。
 */
export function detectAudioTakes(
  samples: Float32Array,
  sampleRate: number,
  options?: {
    silenceDb?: number;
    minSilenceSec?: number;
    minTakeSec?: number;
    paddingSec?: number;
  }
): AudioTakeSegment[] {
  if (!samples || samples.length === 0 || sampleRate <= 0) return [];

  const silenceAmp = Math.pow(10, (options?.silenceDb ?? -42) / 20);
  const minSilenceFrames = Math.max(1, Math.round((options?.minSilenceSec ?? 0.65) / 0.025));
  const minTakeSec = options?.minTakeSec ?? 0.8;
  const paddingSamples = Math.round((options?.paddingSec ?? 0.08) * sampleRate);

  const frameLen = Math.max(64, Math.floor(sampleRate * 0.025));
  const numFrames = Math.floor(samples.length / frameLen);
  if (numFrames === 0) return [];

  const active = new Uint8Array(numFrames);
  for (let f = 0; f < numFrames; f++) {
    const start = f * frameLen;
    let sumSq = 0;
    for (let i = 0; i < frameLen; i++) {
      const v = samples[start + i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / frameLen);
    if (rms >= silenceAmp) active[f] = 1;
  }

  // 合并短于 minSilenceFrames 的静音间隙
  let silenceRun = 0;
  for (let f = 0; f < numFrames; f++) {
    if (active[f] === 0) {
      silenceRun++;
    } else {
      if (silenceRun > 0 && silenceRun < minSilenceFrames && f - silenceRun > 0) {
        for (let k = f - silenceRun; k < f; k++) active[k] = 1;
      }
      silenceRun = 0;
    }
  }

  const segments: AudioTakeSegment[] = [];
  let inSeg = false;
  let segStartFrame = 0;

  for (let f = 0; f <= numFrames; f++) {
    const isAct = f < numFrames && active[f] === 1;
    if (isAct && !inSeg) {
      inSeg = true;
      segStartFrame = f;
    } else if (!isAct && inSeg) {
      inSeg = false;
      const rawStart = segStartFrame * frameLen;
      const rawEnd = f * frameLen;
      const startSample = Math.max(0, rawStart - paddingSamples);
      const endSample = Math.min(samples.length, rawEnd + paddingSamples);
      const startSec = startSample / sampleRate;
      const endSec = endSample / sampleRate;
      if (endSec - startSec >= minTakeSec) {
        segments.push({
          startSample,
          endSample,
          startSec: Number(startSec.toFixed(2)),
          endSec: Number(endSec.toFixed(2)),
        });
      }
    }
  }

  return segments;
}
