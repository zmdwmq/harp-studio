/**
 * 伴奏多频段节拍与首拍相位分析（纯 TypeScript，零平台依赖）
 * - 低频 (200Hz 低通) + 中高频起音双通道能量差分
 * - 归一化自相关 + 倍频消歧 + 抛物线亚帧插值 (60–180 BPM)
 * - 梳状滤波首拍相位估计 (firstBeatSec) 与全曲拍点/小节线生成
 */

export interface BackingBeatGrid {
  bpm: number;
  confidence: number;
  firstBeatSec: number;
  beatsPerBar: number;
  beatTimesSec: number[];
  barTimesSec: number[];
}

export function analyzeBackingBeatGrid(
  samples: Float32Array,
  sampleRate: number,
  totalDurationSec?: number,
  beatsPerBar = 4
): BackingBeatGrid | null {
  if (!samples.length || sampleRate <= 0) return null;
  const maxSamples = Math.min(samples.length, Math.floor(sampleRate * 60));
  const hop = Math.max(1, Math.floor(sampleRate * 0.01)); // 10ms hop (~100Hz envelope)
  const frameCount = Math.floor(maxSamples / hop);
  if (frameCount < 250) return null;

  // 1-pole 200Hz 低通分离底鼓低频与中高频起音
  const lpAlpha = Math.min(0.95, (2 * Math.PI * 200) / sampleRate);
  const lowEnv = new Float32Array(frameCount);
  const highEnv = new Float32Array(frameCount);
  let lp = 0;

  for (let i = 0; i < frameCount; i++) {
    const start = i * hop;
    const end = Math.min(maxSamples, start + hop);
    let lowSum = 0;
    let highSum = 0;
    for (let j = start; j < end; j++) {
      const x = samples[j];
      lp += lpAlpha * (x - lp);
      const hi = x - lp;
      lowSum += lp * lp;
      highSum += hi * hi;
    }
    const cnt = Math.max(1, end - start);
    lowEnv[i] = Math.sqrt(lowSum / cnt);
    highEnv[i] = Math.sqrt(highSum / cnt);
  }

  const rawOnset = new Float32Array(frameCount);
  for (let i = 1; i < frameCount; i++) {
    const lowDiff = Math.max(0, lowEnv[i] - lowEnv[i - 1]);
    const highDiff = Math.max(0, highEnv[i] - highEnv[i - 1]);
    rawOnset[i] = 0.62 * lowDiff + 0.38 * highDiff;
  }

  // 0.25s 局部滑动均值自适应去噪，突出真实节拍脉冲
  const localHalfWin = Math.max(4, Math.round(0.125 * (sampleRate / hop)));
  const onset = new Float32Array(frameCount);
  let meanOnset = 0;
  for (let i = 0; i < frameCount; i++) {
    const lo = Math.max(0, i - localHalfWin);
    const hi = Math.min(frameCount - 1, i + localHalfWin);
    let localSum = 0;
    for (let k = lo; k <= hi; k++) localSum += rawOnset[k];
    const localMean = localSum / (hi - lo + 1);
    const val = Math.max(0, rawOnset[i] - localMean * 0.75);
    onset[i] = val;
    meanOnset += val;
  }
  meanOnset /= frameCount;
  if (meanOnset <= 1e-6) return null;

  const envRate = sampleRate / hop;
  const minLag = Math.max(2, Math.floor((envRate * 60) / 180));
  const maxLag = Math.min(Math.floor(frameCount / 2) - 2, Math.ceil((envRate * 60) / 60));
  if (maxLag <= minLag) return null;

  const acf = new Float32Array(maxLag * 2 + 2);
  let zeroLagEnergy = 0;
  for (let i = 0; i < frameCount; i++) {
    zeroLagEnergy += onset[i] * onset[i];
  }
  if (zeroLagEnergy <= 1e-9) return null;

  const maxComputeLag = Math.min(frameCount - 2, maxLag * 2 + 1);
  for (let lag = minLag; lag <= maxComputeLag; lag++) {
    let corr = 0;
    const n = frameCount - lag;
    for (let i = 0; i < n; i++) {
      corr += onset[i] * onset[i + lag];
    }
    acf[lag] = corr / zeroLagEnergy;
  }

  let bestLag = -1;
  let bestScore = -1;
  let secondScore = 0;
  const scores = new Float32Array(maxLag + 1);
  for (let lag = minLag; lag <= maxLag; lag++) {
    const doubleLag = lag * 2;
    const harmonicSupport = doubleLag <= maxComputeLag ? 0.45 * acf[doubleLag] : 0;
    const s = acf[lag] + harmonicSupport;
    scores[lag] = s;
    if (s > bestScore) {
      secondScore = bestScore;
      bestScore = s;
      bestLag = lag;
    } else if (s > secondScore && Math.abs(lag - bestLag) > 3) {
      secondScore = s;
    }
  }
  if (bestLag <= 0 || bestScore <= 0) return null;

  // 抛物线亚帧插值
  let refinedLag = bestLag;
  if (bestLag > minLag && bestLag < maxLag) {
    const y0 = scores[bestLag - 1];
    const y1 = scores[bestLag];
    const y2 = scores[bestLag + 1];
    const denom = 2 * (y0 - 2 * y1 + y2);
    if (Math.abs(denom) > 1e-7) {
      const delta = Math.max(-0.5, Math.min(0.5, (y0 - y2) / denom));
      refinedLag = bestLag + delta;
    }
  }

  let bpm = (envRate * 60) / refinedLag;
  while (bpm < 60) bpm *= 2;
  while (bpm > 180) bpm /= 2;
  bpm = Number(Math.max(60, Math.min(180, bpm)).toFixed(1));

  // 梳状滤波估计首拍相位 firstBeatSec
  const periodFrames = (envRate * 60) / bpm;
  let bestPhase = 0;
  let bestPhaseScore = -1;
  for (let p = 0; p < periodFrames; p += 0.5) {
    let sum = 0;
    let count = 0;
    for (let pos = p; pos < frameCount; pos += periodFrames) {
      const idx = Math.round(pos);
      if (idx >= 0 && idx < frameCount) {
        sum += onset[idx];
        count++;
      }
    }
    const avg = count > 0 ? sum / count : 0;
    if (avg > bestPhaseScore) {
      bestPhaseScore = avg;
      bestPhase = p;
    }
  }

  const periodSec = 60 / bpm;
  const rawFirstBeatSec = bestPhase / envRate;
  const firstBeatSec = Number((rawFirstBeatSec % periodSec).toFixed(3));
  const durationSec = Math.max(
    firstBeatSec + periodSec,
    totalDurationSec ?? samples.length / sampleRate
  );

  const beatTimesSec: number[] = [];
  const barTimesSec: number[] = [];
  const safeBeatsPerBar = Math.max(2, Math.min(12, Math.round(beatsPerBar)));
  let beatIdx = 0;
  for (let t = firstBeatSec; t <= durationSec + 1e-4; t += periodSec) {
    const rounded = Number(t.toFixed(3));
    beatTimesSec.push(rounded);
    if (beatIdx % safeBeatsPerBar === 0) {
      barTimesSec.push(rounded);
    }
    beatIdx++;
  }

  const rawConf = Math.min(1, bestScore * 1.6) * (0.65 + 0.35 * Math.min(1, (bestScore - secondScore) / Math.max(1e-5, bestScore)));
  const confidence = Number(Math.max(0.15, Math.min(0.99, rawConf)).toFixed(2));

  return {
    bpm,
    confidence,
    firstBeatSec,
    beatsPerBar: safeBeatsPerBar,
    beatTimesSec,
    barTimesSec,
  };
}

/** 将给定时间点吸附到最近的拍点上 */
export function snapTimeToBeatGrid(timeSec: number, grid: BackingBeatGrid | null | undefined): number {
  if (!grid || grid.beatTimesSec.length === 0) return timeSec;
  let best = grid.beatTimesSec[0];
  let bestDist = Math.abs(timeSec - best);
  for (let i = 1; i < grid.beatTimesSec.length; i++) {
    const cand = grid.beatTimesSec[i];
    const dist = Math.abs(timeSec - cand);
    if (dist < bestDist) {
      bestDist = dist;
      best = cand;
    } else if (cand > timeSec) {
      break;
    }
  }
  return best;
}
