/**
 * 伴奏「口琴专属中频让位」(Harp Pocket / Dynamic Mid-Band Ducking)
 * 纯 TypeScript、零平台依赖：
 * - 基于可听口琴轨实时/离线包络（Attack 15ms / Release 180ms），
 *   对伴奏 1.2kHz–3.8kHz 口琴核心泛音带进行平滑动态让位，
 *   完整保留底鼓/贝斯低频与空气感高频，避免“抽吸感”。
 */

export type HarpPocketMode = 'off' | 'gentle' | 'solo';

export interface HarpPocketPreset {
  id: HarpPocketMode;
  label: string;
  shortLabel: string;
  midCutDb: number;
  duckDb: number;
  description: string;
}

export const HARP_POCKET_PRESETS: HarpPocketPreset[] = [
  {
    id: 'off',
    label: '关闭让位',
    shortLabel: '关闭',
    midCutDb: 0,
    duckDb: 0,
    description: '伴奏保持原始频响与动态',
  },
  {
    id: 'gentle',
    label: '柔和贴合',
    shortLabel: '柔和贴合',
    midCutDb: -2.5,
    duckDb: -0.6,
    description: '口琴演奏时温柔让出 1.2–3.8kHz 中频空间 (-2.5dB)，适合日常翻奏融合',
  },
  {
    id: 'solo',
    label: '独奏突出',
    shortLabel: '独奏突出',
    midCutDb: -4.5,
    duckDb: -1.5,
    description: '显著衰减伴奏中频与轻微闪避 (-4.5dB)，让弱奏与压音颗粒清晰透出',
  },
];

export function getHarpPocketPreset(mode: HarpPocketMode): HarpPocketPreset {
  return HARP_POCKET_PRESETS.find((p) => p.id === mode) ?? HARP_POCKET_PRESETS[0];
}

export interface HarpSidechainTrackInput {
  samples: Float32Array;
  sampleRate: number;
  offsetMs: number;
  volume: number;
}

/**
 * 将多条可听口琴轨按 offsetMs 与 volume 混合为时间轴对齐的单声道侧链引导波形
 */
export function buildHarpSidechainGuide(
  tracks: HarpSidechainTrackInput[],
  totalFrames: number,
  targetSampleRate: number,
  tempoScale = 1.0
): Float32Array {
  const len = Math.max(0, Math.floor(totalFrames));
  const guide = new Float32Array(len);
  if (len === 0 || tracks.length === 0 || targetSampleRate <= 0) return guide;

  const safeTempo = Math.max(0.25, tempoScale);
  for (const track of tracks) {
    if (track.samples.length === 0 || track.volume <= 0.001 || track.sampleRate <= 0) continue;
    const startFrame = Math.round(((track.offsetMs / 1000) * safeTempo) * targetSampleRate);
    const rateStep = track.sampleRate / targetSampleRate;
    const mappedLen = Math.floor(track.samples.length / rateStep);

    const iStart = Math.max(0, -startFrame);
    const iEnd = Math.min(mappedLen, len - startFrame);
    for (let i = iStart; i < iEnd; i++) {
      const dstIdx = startFrame + i;
      const srcIdx = Math.min(track.samples.length - 1, Math.floor(i * rateStep));
      guide[dstIdx] += track.samples[srcIdx] * track.volume;
    }
  }
  return guide;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * 基于口琴侧链包络对伴奏声道执行 2.15kHz 中频带动态让位 + 轻微整体闪避
 */
export function applyHarpPocketToBacking(
  backingChannels: Float32Array[],
  harpGuide: Float32Array,
  sampleRate: number,
  mode: HarpPocketMode
): Float32Array[] {
  const preset = getHarpPocketPreset(mode);
  if (mode === 'off' || backingChannels.length === 0 || backingChannels[0].length === 0) {
    return backingChannels.map((ch) => new Float32Array(ch));
  }

  let guidePeak = 0;
  const checkLen = Math.min(harpGuide.length, backingChannels[0].length);
  for (let i = 0; i < checkLen; i++) {
    const a = Math.abs(harpGuide[i]);
    if (a > guidePeak) guidePeak = a;
  }
  if (guidePeak < 1e-4) {
    return backingChannels.map((ch) => new Float32Array(ch));
  }

  const sr = Math.max(8000, sampleRate);
  const frameCount = backingChannels[0].length;
  const attackCoeff = Math.exp(-1 / (0.015 * sr)); // 15ms Attack
  const releaseCoeff = Math.exp(-1 / (0.18 * sr)); // 180ms Release

  // 先预计算逐帧平滑深度 depth[i] ∈ [0, 1]，确保所有立体声道同步让位不偏声像
  const depthCurve = new Float32Array(frameCount);
  let env = 0;
  for (let i = 0; i < frameCount; i++) {
    const absGuide = i < harpGuide.length ? Math.abs(harpGuide[i]) : 0;
    const coeff = absGuide > env ? attackCoeff : releaseCoeff;
    env = coeff * env + (1 - coeff) * absGuide;
    const db = 20 * Math.log10(Math.max(1e-5, env));
    depthCurve[i] = smoothstep(-38, -16, db);
  }

  // 2-Pole RBJ Band-Pass (f0 = 2150Hz, Q = 0.85)，覆盖口琴核心泛音 1.2kHz–3.8kHz
  const f0 = Math.min(sr * 0.42, 2150);
  const w0 = (2 * Math.PI * f0) / sr;
  const alpha = Math.sin(w0) / (2 * 0.85);
  const cosW0 = Math.cos(w0);
  const a0 = 1 + alpha;
  const b0 = alpha / a0;
  const b1 = 0;
  const b2 = -alpha / a0;
  const a1 = (-2 * cosW0) / a0;
  const a2 = (1 - alpha) / a0;

  return backingChannels.map((src) => {
    const out = new Float32Array(frameCount);
    let x1 = 0;
    let x2 = 0;
    let y1 = 0;
    let y2 = 0;

    for (let i = 0; i < frameCount; i++) {
      const x = src[i];
      const midBand = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = midBand;

      const d = depthCurve[i];
      if (d <= 0.0005) {
        out[i] = x;
      } else {
        const midGain = Math.pow(10, (preset.midCutDb * d) / 20);
        const duckGain = Math.pow(10, (preset.duckDb * d) / 20);
        out[i] = (x + midBand * (midGain - 1)) * duckGain;
      }
    }
    return out;
  });
}
