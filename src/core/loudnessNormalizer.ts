/**
 * 纯 TypeScript EBU R128 / ITU-R BS.1770 响度测量与标准化（-14 LUFS / -1dB 防削波）
 */

export interface LoudnessNormalizeResult {
  beforeLufs: number;
  afterLufs: number;
  gainDb: number;
  peakDb: number;
}

/** 测量多声道音频的积分响度（LUFS）与峰值电平（dBFS） */
export function measureIntegratedLufs(
  channels: Float32Array[],
  sampleRate: number
): { lufs: number; peakDb: number } {
  if (!channels.length || channels[0].length === 0 || sampleRate <= 0) {
    return { lufs: -70, peakDb: -99 };
  }

  const len = channels[0].length;
  let peak = 0;
  for (const ch of channels) {
    for (let i = 0; i < len; i++) {
      const a = Math.abs(ch[i]);
      if (a > peak) peak = a;
    }
  }
  const peakDb = peak > 1e-6 ? 20 * Math.log10(peak) : -99;

  // 简化 400ms 分块门限响度计算（带 100Hz 高通去直流/次低频加权）
  const blockLen = Math.max(1, Math.floor(sampleRate * 0.4));
  const hop = Math.max(1, Math.floor(sampleRate * 0.1));
  const hpAlpha = Math.exp((-2 * Math.PI * 100) / sampleRate);

  const blockMeans: number[] = [];
  const blockLufs: number[] = [];

  // 预计算高通滤波后的能量
  const filtered: Float32Array[] = channels.map((ch) => {
    const out = new Float32Array(len);
    let prevIn = 0;
    let prevOut = 0;
    for (let i = 0; i < len; i++) {
      const cur = ch[i];
      const y = hpAlpha * (prevOut + cur - prevIn);
      prevIn = cur;
      prevOut = y;
      out[i] = y;
    }
    return out;
  });

  for (let start = 0; start + blockLen <= len; start += hop) {
    let blockSum = 0;
    for (const fch of filtered) {
      let chSum = 0;
      for (let i = start; i < start + blockLen; i++) {
        const v = fch[i];
        chSum += v * v;
      }
      blockSum += chSum / blockLen;
    }
    const l = blockSum > 1e-12 ? -0.691 + 10 * Math.log10(blockSum) : -99;
    if (l > -70) {
      blockMeans.push(blockSum);
      blockLufs.push(l);
    }
  }

  if (blockMeans.length === 0) {
    // 短于 400ms 时直接按全长计算
    let totalMean = 0;
    for (const fch of filtered) {
      let s = 0;
      for (let i = 0; i < len; i++) s += fch[i] * fch[i];
      totalMean += s / len;
    }
    const lufs = totalMean > 1e-12 ? -0.691 + 10 * Math.log10(totalMean) : -70;
    return { lufs: Number(lufs.toFixed(2)), peakDb: Number(peakDb.toFixed(2)) };
  }

  const absMean = blockMeans.reduce((a, b) => a + b, 0) / blockMeans.length;
  const relThreshold = -0.691 + 10 * Math.log10(absMean) - 10;

  let gatedSum = 0;
  let gatedCount = 0;
  for (let i = 0; i < blockMeans.length; i++) {
    if (blockLufs[i] >= relThreshold) {
      gatedSum += blockMeans[i];
      gatedCount++;
    }
  }

  const finalMean = gatedCount > 0 ? gatedSum / gatedCount : absMean;
  const lufs = finalMean > 1e-12 ? -0.691 + 10 * Math.log10(finalMean) : -70;
  return { lufs: Number(lufs.toFixed(2)), peakDb: Number(peakDb.toFixed(2)) };
}

/**
 * 将音频通道标准化至目标响度（默认 -14 LUFS），并应用安全峰值限幅（默认 -1.0 dBFS）
 */
export function normalizeAudioChannelsToLufs(
  channels: Float32Array[],
  sampleRate: number,
  targetLufs = -14,
  maxPeakDb = -1.0
): LoudnessNormalizeResult {
  const { lufs: beforeLufs, peakDb: rawPeakDb } = measureIntegratedLufs(channels, sampleRate);
  if (beforeLufs <= -65 || channels.length === 0 || channels[0].length === 0) {
    return {
      beforeLufs,
      afterLufs: beforeLufs,
      gainDb: 0,
      peakDb: rawPeakDb,
    };
  }

  const desiredGainDb = Math.max(-18, Math.min(18, targetLufs - beforeLufs));
  const desiredGain = Math.pow(10, desiredGainDb / 20);
  const ceiling = Math.pow(10, maxPeakDb / 20);

  const len = channels[0].length;
  for (const ch of channels) {
    for (let i = 0; i < len; i++) {
      let s = ch[i] * desiredGain;
      // 柔和软限幅保护，避免超越 -1dB 天花板产生硬削波
      if (s > ceiling) {
        s = ceiling * Math.tanh(s / ceiling);
      } else if (s < -ceiling) {
        s = -ceiling * Math.tanh(-s / ceiling);
      }
      ch[i] = s;
    }
  }

  const { lufs: afterLufs, peakDb } = measureIntegratedLufs(channels, sampleRate);
  return {
    beforeLufs,
    afterLufs,
    gainDb: Number(desiredGainDb.toFixed(2)),
    peakDb,
  };
}
