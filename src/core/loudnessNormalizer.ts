/**
 * 纯 TypeScript EBU R128 / ITU-R BS.1770 响度测量与标准化（-14 LUFS / -1dB 防削波）
 */

export interface LoudnessNormalizeResult {
  beforeLufs: number;
  afterLufs: number;
  gainDb: number;
  peakDb: number;
  truePeakDb?: number;
}

export type LoudnessPresetId = 'bilibili' | 'douyin' | 'music' | 'original';

export interface LoudnessPreset {
  id: LoudnessPresetId;
  label: string;
  shortLabel: string;
  targetLufs: number | null;
  maxPeakDb: number;
  description: string;
}

export const LOUDNESS_PRESETS: LoudnessPreset[] = [
  {
    id: 'bilibili',
    label: 'B站 / YouTube',
    shortLabel: 'B站 -14',
    targetLufs: -14,
    maxPeakDb: -1.0,
    description: '主流视频平台标准响度 (-14 LUFS / -1dBTP)',
  },
  {
    id: 'douyin',
    label: '抖音 / 视频号 / 小红书',
    shortLabel: '抖音 -16',
    targetLufs: -16,
    maxPeakDb: -1.0,
    description: '短视频平台友好响度，避免二次压限发闷 (-16 LUFS / -1dBTP)',
  },
  {
    id: 'music',
    label: '网易云 / QQ 音乐',
    shortLabel: '音乐 -12',
    targetLufs: -12,
    maxPeakDb: -1.0,
    description: '流媒体听感更饱满紧凑 (-12 LUFS / -1dBTP)',
  },
  {
    id: 'original',
    label: '保留原动态',
    shortLabel: '原动态',
    targetLufs: null,
    maxPeakDb: -1.0,
    description: '不做响度增益调整，完整保留原始动态范围',
  },
];

export function getLoudnessPresetById(id: LoudnessPresetId): LoudnessPreset {
  return LOUDNESS_PRESETS.find((p) => p.id === id) ?? LOUDNESS_PRESETS[0];
}

export interface LoudnessSelfCheckReport {
  presetId: LoudnessPresetId;
  measuredLufs: number;
  peakDb: number;
  targetLufs: number | null;
  estimatedGainDb: number;
  status: 'ok' | 'too_quiet' | 'clipping_risk' | 'too_loud';
  hint: string;
}

export function evaluateLoudnessReport(
  measuredLufs: number,
  peakDb: number,
  presetId: LoudnessPresetId
): LoudnessSelfCheckReport {
  const preset = getLoudnessPresetById(presetId);
  const estimatedGainDb =
    preset.targetLufs !== null && measuredLufs > -65
      ? Number(Math.max(-18, Math.min(18, preset.targetLufs - measuredLufs)).toFixed(2))
      : 0;

  let status: LoudnessSelfCheckReport['status'] = 'ok';
  let hint = '';

  if (measuredLufs <= -65) {
    status = 'too_quiet';
    hint = '当前混音几乎无有效信号，请检查轨道是否静音或音量过低';
  } else if (peakDb >= -0.3) {
    status = 'clipping_risk';
    hint = '峰值接近 0 dBFS 存在削波风险，建议降低伴奏/轨道音量或开启平台响度标准化';
  } else if (preset.targetLufs !== null) {
    if (measuredLufs < preset.targetLufs - 8) {
      status = 'too_quiet';
      hint = `整体偏轻，导出时将自动提升约 +${Math.abs(estimatedGainDb).toFixed(1)} dB 至 ${preset.targetLufs} LUFS`;
    } else if (measuredLufs > preset.targetLufs + 4) {
      status = 'too_loud';
      hint = `整体偏响，导出时将自动衰减至 ${preset.targetLufs} LUFS 并做 -1.0 dBTP 限幅`;
    } else {
      status = 'ok';
      hint = `动态与电平健康，导出时将平滑匹配 ${preset.targetLufs} LUFS`;
    }
  } else {
    if (measuredLufs < -24) {
      status = 'too_quiet';
      hint = '原始响度偏轻，如发视频平台建议切换至 -14/-16 LUFS 预设';
    } else if (measuredLufs > -9) {
      status = 'too_loud';
      hint = '原始响度偏高，动态余量较小';
    } else {
      status = 'ok';
      hint = '原始动态范围健康，导出时将保持原样';
    }
  }

  return {
    presetId: preset.id,
    measuredLufs,
    peakDb,
    targetLufs: preset.targetLufs,
    estimatedGainDb,
    status,
    hint,
  };
}

export function formatExportLoudnessSummary(
  result: LoudnessNormalizeResult & { presetId: LoudnessPresetId; targetLufs: number | null }
): string {
  const tp = typeof result.truePeakDb === 'number' ? result.truePeakDb : result.peakDb;
  if (result.targetLufs === null) {
    return `原始响度导出：${result.beforeLufs.toFixed(1)} LUFS · 峰值 ${tp.toFixed(1)} dBTP`;
  }
  const sign = result.gainDb >= 0 ? '+' : '';
  return `响度已标准化：${result.beforeLufs.toFixed(1)} → ${result.afterLufs.toFixed(1)} LUFS (${sign}${result.gainDb.toFixed(1)} dB · 峰值 ${tp.toFixed(1)} dBTP)`;
}

/**
 * 4x 过采样三次 Hermite (Catmull-Rom) 插值测量真实峰值（True Peak, dBTP）
 */
export function measureTruePeakDb(channels: Float32Array[]): number {
  if (!channels.length || channels[0].length === 0) {
    return -99;
  }

  let maxAbs = 0;
  const subOffsets = [0.25, 0.5, 0.75];

  for (const ch of channels) {
    const len = ch.length;
    for (let i = 0; i < len; i++) {
      const a = Math.abs(ch[i]);
      if (a > maxAbs) maxAbs = a;
      if (i + 1 < len) {
        const p0 = i > 0 ? ch[i - 1] : ch[0];
        const p1 = ch[i];
        const p2 = ch[i + 1];
        const p3 = i + 2 < len ? ch[i + 2] : ch[len - 1];
        const m1 = 0.5 * (p2 - p0);
        const m2 = 0.5 * (p3 - p1);
        for (let k = 0; k < 3; k++) {
          const t = subOffsets[k];
          const t2 = t * t;
          const t3 = t2 * t;
          const v =
            (2 * t3 - 3 * t2 + 1) * p1 +
            (t3 - 2 * t2 + t) * m1 +
            (-2 * t3 + 3 * t2) * p2 +
            (t3 - t2) * m2;
          const av = Math.abs(v);
          if (av > maxAbs) maxAbs = av;
        }
      }
    }
  }

  return maxAbs > 1e-6 ? Number((20 * Math.log10(maxAbs)).toFixed(2)) : -99;
}

/**
 * 导出总线 True Peak 压限器：先以立体声联动包络平滑压限，再进行 4x True Peak 复检微调，
 * 确保输出严格满足 <= maxTruePeakDb（默认 -1.0 dBTP）。
 */
export function applyTruePeakBusLimiter(
  channels: Float32Array[],
  maxTruePeakDb = -1.0
): { peakDb: number; truePeakDb: number; gainReductionDb: number } {
  if (!channels.length || channels[0].length === 0) {
    return { peakDb: -99, truePeakDb: -99, gainReductionDb: 0 };
  }

  const len = channels[0].length;
  const ceiling = Math.pow(10, maxTruePeakDb / 20);
  const beforeTruePeakDb = measureTruePeakDb(channels);

  // 立体声联动快速起音/平滑释放包络限幅
  let env = 0;
  const releaseCoeff = 0.995;
  for (let i = 0; i < len; i++) {
    let linkedPeak = 0;
    for (let c = 0; c < channels.length; c++) {
      const a = Math.abs(channels[c][i]);
      if (a > linkedPeak) linkedPeak = a;
    }
    env = linkedPeak > env ? linkedPeak : env * releaseCoeff + linkedPeak * (1 - releaseCoeff);
    if (env > ceiling && env > 1e-9) {
      const limited = ceiling * Math.tanh(env / ceiling);
      const gain = Math.min(1, limited / env);
      for (let c = 0; c < channels.length; c++) {
        channels[c][i] *= gain;
      }
    }
  }

  // 4x True Peak 复检：若存在帧间过冲，施加线性微调缩放至严格 <= maxTruePeakDb
  let truePeakDb = measureTruePeakDb(channels);
  if (truePeakDb > maxTruePeakDb) {
    const linearTp = Math.pow(10, truePeakDb / 20);
    const trim = (ceiling * 0.999) / linearTp;
    for (let c = 0; c < channels.length; c++) {
      const ch = channels[c];
      for (let i = 0; i < len; i++) {
        ch[i] *= trim;
      }
    }
    truePeakDb = measureTruePeakDb(channels);
  }

  let samplePeak = 0;
  for (let c = 0; c < channels.length; c++) {
    const ch = channels[c];
    for (let i = 0; i < len; i++) {
      const a = Math.abs(ch[i]);
      if (a > samplePeak) samplePeak = a;
    }
  }
  const peakDb = samplePeak > 1e-6 ? Number((20 * Math.log10(samplePeak)).toFixed(2)) : -99;
  const gainReductionDb = Number(Math.max(0, beforeTruePeakDb - truePeakDb).toFixed(2));

  return { peakDb, truePeakDb, gainReductionDb };
}

/** 测量多声道音频的积分响度（LUFS）、采样峰值（dBFS）与真实峰值（dBTP） */
export function measureIntegratedLufs(
  channels: Float32Array[],
  sampleRate: number
): { lufs: number; peakDb: number; truePeakDb: number } {
  if (!channels.length || channels[0].length === 0 || sampleRate <= 0) {
    return { lufs: -70, peakDb: -99, truePeakDb: -99 };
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
    return {
      lufs: Number(lufs.toFixed(2)),
      peakDb: Number(peakDb.toFixed(2)),
      truePeakDb: measureTruePeakDb(channels),
    };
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
  const truePeakDb = measureTruePeakDb(channels);
  return { lufs: Number(lufs.toFixed(2)), peakDb: Number(peakDb.toFixed(2)), truePeakDb };
}

/**
 * 将音频通道标准化至目标响度（默认 -14 LUFS），并应用 True Peak 总线压限（默认 -1.0 dBTP）
 */
export function normalizeAudioChannelsToLufs(
  channels: Float32Array[],
  sampleRate: number,
  targetLufs = -14,
  maxPeakDb = -1.0
): LoudnessNormalizeResult {
  const { lufs: beforeLufs, peakDb: rawPeakDb, truePeakDb: rawTruePeakDb } = measureIntegratedLufs(
    channels,
    sampleRate
  );
  if (beforeLufs <= -65 || channels.length === 0 || channels[0].length === 0) {
    return {
      beforeLufs,
      afterLufs: beforeLufs,
      gainDb: 0,
      peakDb: rawPeakDb,
      truePeakDb: rawTruePeakDb,
    };
  }

  const desiredGainDb = Math.max(-18, Math.min(18, targetLufs - beforeLufs));
  const desiredGain = Math.pow(10, desiredGainDb / 20);

  const len = channels[0].length;
  for (const ch of channels) {
    for (let i = 0; i < len; i++) {
      ch[i] *= desiredGain;
    }
  }

  applyTruePeakBusLimiter(channels, maxPeakDb);
  const { lufs: afterLufs, peakDb, truePeakDb } = measureIntegratedLufs(channels, sampleRate);
  return {
    beforeLufs,
    afterLufs,
    gainDb: Number(desiredGainDb.toFixed(2)),
    peakDb,
    truePeakDb,
  };
}
