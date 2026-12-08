import { HarmonicaKey } from './harmonicaMap';

export interface DetectedKeyResult {
  key: HarmonicaKey;
  mode: 'major' | 'minor';
  songKeyIndex: number;
  relativeMajorKey: HarmonicaKey;
  relativeMajorIndex: number;
  recommendedPos1Key: HarmonicaKey;
  recommendedPos2Key: HarmonicaKey;
  confidence: number;
}

const PITCH_CLASS_TO_HARP_KEY: HarmonicaKey[] = [
  'C',
  'Db',
  'D',
  'Eb',
  'E',
  'F',
  'F#',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
];

// Krumhansl-Schmuckler 大小调音级权重轮廓
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function pearsonCorrelation(a: number[], b: number[]): number {
  const n = a.length;
  let sumA = 0;
  let sumB = 0;
  for (let i = 0; i < n; i++) {
    sumA += a[i];
    sumB += b[i];
  }
  const meanA = sumA / n;
  const meanB = sumB / n;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  const den = Math.sqrt(denA * denB);
  return den > 1e-12 ? num / den : 0;
}

function goertzelPower(frame: Float32Array, coeff: number): number {
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < frame.length; i++) {
    const s0 = frame[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  return Math.max(0, s1 * s1 + s2 * s2 - coeff * s1 * s2);
}

/**
 * 基于色度特征（Chromagram + Krumhansl-Schmuckler 轮廓）的纯前端伴奏自动测调。
 * 耗时通常 < 30ms，支持大调/小调识别并给出 1把位 / 2把位口琴推荐。
 */
export function detectBackingKey(
  samples: Float32Array,
  sampleRate: number,
  a4Hz = 440
): DetectedKeyResult | null {
  if (!samples || samples.length < 2048 || sampleRate <= 0) return null;

  const frameSize = 4096;
  const maxFrames = 24;
  const usableStart = samples.length > sampleRate * 2 ? Math.floor(sampleRate * 0.5) : 0;
  const usableLen = samples.length - usableStart;
  if (usableLen < frameSize) return null;

  const frameCount = Math.min(maxFrames, Math.max(1, Math.floor(usableLen / frameSize)));
  const hop = frameCount > 1 ? Math.floor((usableLen - frameSize) / (frameCount - 1)) : 0;

  // 预计算 Hann 窗与 MIDI 48 (C3) ~ 83 (B5) 的 Goertzel 系数
  const hann = new Float32Array(frameSize);
  for (let i = 0; i < frameSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (frameSize - 1)));
  }

  const bins: { pitchClass: number; coeff: number }[] = [];
  for (let midi = 48; midi <= 83; midi++) {
    const freq = a4Hz * Math.pow(2, (midi - 69) / 12);
    if (freq >= sampleRate * 0.45) continue;
    const omega = (2 * Math.PI * freq) / sampleRate;
    bins.push({
      pitchClass: midi % 12,
      coeff: 2 * Math.cos(omega),
    });
  }

  const chroma = new Array<number>(12).fill(0);
  const windowed = new Float32Array(frameSize);
  let activeFrames = 0;

  for (let f = 0; f < frameCount; f++) {
    const offset = usableStart + f * hop;
    let energy = 0;
    for (let i = 0; i < frameSize; i++) {
      const v = samples[offset + i];
      energy += v * v;
      windowed[i] = v * hann[i];
    }
    if (energy / frameSize < 1e-7) continue;
    activeFrames++;

    for (let b = 0; b < bins.length; b++) {
      const power = goertzelPower(windowed, bins[b].coeff);
      chroma[bins[b].pitchClass] += Math.sqrt(power);
    }
  }

  if (activeFrames === 0) return null;
  return detectKeyFromChroma(chroma);
}

/**
 * 基于 12 平均律音级直方图（Krumhansl-Schmuckler 算法）推断当前演奏/伴奏调性。
 */
export function detectKeyFromChroma(rawChroma: number[]): DetectedKeyResult | null {
  if (rawChroma.length < 12) return null;
  const chroma = new Array<number>(12);
  let chromaSum = 0;
  for (let i = 0; i < 12; i++) {
    const v = Math.max(0, rawChroma[i] || 0);
    chroma[i] = v;
    chromaSum += v;
  }
  if (chromaSum <= 1e-9) return null;
  for (let i = 0; i < 12; i++) chroma[i] /= chromaSum;

  let bestCorr = -Infinity;
  let secondCorr = -Infinity;
  let bestPc = 0;
  let bestMode: 'major' | 'minor' = 'major';

  for (let pc = 0; pc < 12; pc++) {
    const rotated = new Array<number>(12);
    for (let i = 0; i < 12; i++) {
      rotated[i] = chroma[(pc + i) % 12];
    }
    const majCorr = pearsonCorrelation(rotated, MAJOR_PROFILE);
    const minCorr = pearsonCorrelation(rotated, MINOR_PROFILE);

    for (const [mode, corr] of [
      ['major', majCorr],
      ['minor', minCorr],
    ] as const) {
      if (corr > bestCorr) {
        secondCorr = bestCorr;
        bestCorr = corr;
        bestPc = pc;
        bestMode = mode;
      } else if (corr > secondCorr) {
        secondCorr = corr;
      }
    }
  }

  const relMajorIdx = bestMode === 'major' ? bestPc : (bestPc + 3) % 12;
  const pos1Key = PITCH_CLASS_TO_HARP_KEY[relMajorIdx];
  const pos2Key = PITCH_CLASS_TO_HARP_KEY[(relMajorIdx + 5) % 12];
  const margin = Math.max(0, bestCorr - (Number.isFinite(secondCorr) ? secondCorr : 0));
  const confidence = Math.max(0, Math.min(1, 0.5 * bestCorr + 0.5 * Math.min(1, margin * 4)));

  return {
    key: PITCH_CLASS_TO_HARP_KEY[bestPc],
    mode: bestMode,
    songKeyIndex: bestPc,
    relativeMajorKey: pos1Key,
    relativeMajorIndex: relMajorIdx,
    recommendedPos1Key: pos1Key,
    recommendedPos2Key: pos2Key,
    confidence: Number(confidence.toFixed(2)),
  };
}
