/**
 * 纯 TypeScript 音轨精修算法（借鉴 Audacity）：
 * 1. 选区静音（Silence Region，带微淡入淡出防咔哒）
 * 2. 选区裁剪（Trim Region）
 * 3. 瞬态消咔哒（De-Clicker，消除半音阶推杆机械声与口水音尖峰）
 */

export function silenceAudioRegion(
  samples: Float32Array,
  sampleRate: number,
  startSec: number,
  endSec: number,
  fadeMs = 15
): Float32Array {
  const out = new Float32Array(samples);
  if (out.length === 0 || sampleRate <= 0) return out;

  const sIdx = Math.max(0, Math.min(out.length, Math.floor(startSec * sampleRate)));
  const eIdx = Math.max(sIdx, Math.min(out.length, Math.floor(endSec * sampleRate)));
  if (eIdx <= sIdx) return out;

  const fadeSamples = Math.min(
    Math.floor((eIdx - sIdx) / 2),
    Math.max(1, Math.floor((fadeMs / 1000) * sampleRate))
  );

  for (let i = 0; i < fadeSamples; i++) {
    const g = 1 - i / fadeSamples;
    out[sIdx + i] *= g;
  }
  for (let i = sIdx + fadeSamples; i < eIdx - fadeSamples; i++) {
    out[i] = 0;
  }
  for (let i = 0; i < fadeSamples; i++) {
    const g = i / fadeSamples;
    out[eIdx - fadeSamples + i] *= g;
  }
  return out;
}

export function trimAudioRegion(
  samples: Float32Array,
  sampleRate: number,
  startSec: number,
  endSec: number,
  fadeMs = 10
): Float32Array {
  if (samples.length === 0 || sampleRate <= 0) return new Float32Array(samples);
  const sIdx = Math.max(0, Math.min(samples.length - 1, Math.floor(startSec * sampleRate)));
  const eIdx = Math.max(sIdx + 1, Math.min(samples.length, Math.floor(endSec * sampleRate)));
  const out = samples.slice(sIdx, eIdx);

  const fadeSamples = Math.min(
    Math.floor(out.length / 4),
    Math.max(1, Math.floor((fadeMs / 1000) * sampleRate))
  );
  for (let i = 0; i < fadeSamples; i++) {
    const g = i / fadeSamples;
    out[i] *= g;
    out[out.length - 1 - i] *= g;
  }
  return out;
}

/**
 * 瞬态消咔哒（De-Clicker）：检测极短时长（<= maxClickMs）且显著高于局部 RMS 的异常尖峰并线性插值平滑。
 */
export function removeClicksDeClicker(
  samples: Float32Array,
  sampleRate: number,
  sensitivity = 6.0,
  maxClickMs = 4
): { output: Float32Array; clicksRemoved: number } {
  const n = samples.length;
  const output = new Float32Array(samples);
  if (n < 64 || sampleRate <= 0) {
    return { output, clicksRemoved: 0 };
  }

  const winLen = Math.max(32, Math.floor(sampleRate * 0.012)); // 12ms 局部背景窗口
  const maxSpikeSamples = Math.max(4, Math.floor((maxClickMs / 1000) * sampleRate));
  let clicksRemoved = 0;

  let i = winLen;
  while (i < n - winLen) {
    // 估算当前点周围 12ms 背景 RMS（跳过当前点附近）
    let sumSq = 0;
    let cnt = 0;
    for (let k = i - winLen; k < i - 4; k++) {
      const v = output[k];
      sumSq += v * v;
      cnt++;
    }
    const localRms = Math.sqrt(sumSq / Math.max(1, cnt));
    const threshold = Math.max(0.06, localRms * sensitivity);

    if (Math.abs(output[i]) > threshold) {
      // 查找尖峰结束位置
      let end = i + 1;
      while (end < n - 2 && end - i <= maxSpikeSamples && Math.abs(output[end]) > threshold * 0.6) {
        end++;
      }
      const spikeLen = end - i;
      if (spikeLen <= maxSpikeSamples) {
        // 仅当后续回归正常电平（确认为瞬态咔哒而非持续强音）才插值修复
        const afterPeak = Math.max(
          Math.abs(output[Math.min(n - 1, end + 2)]),
          Math.abs(output[Math.min(n - 1, end + 4)])
        );
        if (afterPeak < threshold * 0.75) {
          const leftVal = output[Math.max(0, i - 1)];
          const rightVal = output[Math.min(n - 1, end)];
          for (let j = 0; j < spikeLen; j++) {
            const t = (j + 1) / (spikeLen + 1);
            output[i + j] = leftVal + (rightVal - leftVal) * t;
          }
          clicksRemoved++;
          i = end + 4;
          continue;
        }
      }
    }
    i++;
  }

  return { output, clicksRemoved };
}

/**
 * 智能压呼吸声（De-Breath）：识别非乐音的换气声段（中低 RMS + 高过零率无调性气声），
 * 平滑衰减指定分贝（默认 -12dB），保留自然空气感而不产生死静音断层。
 */
export function attenuateBreathSegments(
  samples: Float32Array,
  sampleRate: number,
  attenuationDb = 12
): { output: Float32Array; breathRegions: number } {
  const n = samples.length;
  const output = new Float32Array(samples);
  if (n < 256 || sampleRate <= 0) {
    return { output, breathRegions: 0 };
  }

  const frameLen = Math.max(64, Math.floor(sampleRate * 0.02)); // 20ms
  const hop = Math.max(32, Math.floor(sampleRate * 0.01)); // 10ms
  const numFrames = Math.floor((n - frameLen) / hop) + 1;
  if (numFrames <= 0) return { output, breathRegions: 0 };

  const isBreathFrame = new Uint8Array(numFrames);
  const minRms = 0.003; // ~ -50 dBFS
  const maxRms = 0.14; // ~ -17 dBFS (强吹乐音通常高于此或过零率较低)

  for (let f = 0; f < numFrames; f++) {
    const start = f * hop;
    let sumSq = 0;
    let zc = 0;
    let prev = samples[start];
    for (let i = 0; i < frameLen; i++) {
      const cur = samples[start + i];
      sumSq += cur * cur;
      if (i > 0 && ((cur >= 0 && prev < 0) || (cur < 0 && prev >= 0))) {
        zc++;
      }
      prev = cur;
    }
    const rms = Math.sqrt(sumSq / frameLen);
    const zcr = zc / frameLen;
    if (rms >= minRms && rms <= maxRms && zcr >= 0.14) {
      isBreathFrame[f] = 1;
    }
  }

  // 合并短间隔并过滤过短孤立帧（至少连续 4 帧 ≈ 50ms）
  const targetGain = Math.pow(10, -Math.max(3, attenuationDb) / 20);
  const gainCurve = new Float32Array(n).fill(1.0);
  let breathRegions = 0;
  let f = 0;
  while (f < numFrames) {
    if (isBreathFrame[f] === 1) {
      let endF = f + 1;
      while (endF < numFrames && isBreathFrame[endF] === 1) {
        endF++;
      }
      if (endF - f >= 4) {
        breathRegions++;
        const sIdx = f * hop;
        const eIdx = Math.min(n, endF * hop + frameLen);
        for (let i = sIdx; i < eIdx; i++) {
          gainCurve[i] = Math.min(gainCurve[i], targetGain);
        }
      }
      f = endF;
    } else {
      f++;
    }
  }

  if (breathRegions === 0) return { output, breathRegions: 0 };

  // 25ms 平滑包络防止增益突变咔哒
  const smoothAlpha = Math.exp(-1 / Math.max(1, sampleRate * 0.015));
  let smoothed = 1.0;
  for (let i = 0; i < n; i++) {
    smoothed = smoothAlpha * smoothed + (1 - smoothAlpha) * gainCurve[i];
    output[i] *= smoothed;
  }
  return { output, breathRegions };
}

/**
 * 动态防喷麦（Dynamic De-Pop）：检测 120Hz 以下极低频气流冲击短脉冲，仅在喷麦瞬间动态衰减低频。
 */
export function suppressAirPops(
  samples: Float32Array,
  sampleRate: number,
  attenuationDb = 10
): { output: Float32Array; popsSuppressed: number } {
  const n = samples.length;
  const output = new Float32Array(samples);
  if (n < 256 || sampleRate <= 0) {
    return { output, popsSuppressed: 0 };
  }

  // 分离 <120Hz 低频气流与 >120Hz 高通乐音
  const lpAlpha = 1 - Math.exp((-2 * Math.PI * 120) / sampleRate);
  const lowBand = new Float32Array(n);
  const highBand = new Float32Array(n);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    lp += lpAlpha * (samples[i] - lp);
    lowBand[i] = lp;
    highBand[i] = samples[i] - lp;
  }

  const frameLen = Math.max(64, Math.floor(sampleRate * 0.02));
  const hop = Math.max(32, Math.floor(sampleRate * 0.01));
  const numFrames = Math.floor((n - frameLen) / hop) + 1;
  const targetLowGain = Math.pow(10, -Math.max(3, attenuationDb) / 20);
  const lowGainCurve = new Float32Array(n).fill(1.0);
  let popsSuppressed = 0;

  for (let f = 0; f < numFrames; f++) {
    const start = f * hop;
    let lowSq = 0;
    let highSq = 0;
    for (let i = 0; i < frameLen; i++) {
      const l = lowBand[start + i];
      const h = highBand[start + i];
      lowSq += l * l;
      highSq += h * h;
    }
    const lowRms = Math.sqrt(lowSq / frameLen);
    const highRms = Math.sqrt(highSq / frameLen);
    if (lowRms > 0.08 && lowRms > highRms * 1.8) {
      popsSuppressed++;
      const end = Math.min(n, start + frameLen);
      for (let i = start; i < end; i++) {
        lowGainCurve[i] = Math.min(lowGainCurve[i], targetLowGain);
      }
    }
  }

  if (popsSuppressed === 0) return { output, popsSuppressed: 0 };

  const smoothAlpha = Math.exp(-1 / Math.max(1, sampleRate * 0.01));
  let smoothed = 1.0;
  for (let i = 0; i < n; i++) {
    smoothed = smoothAlpha * smoothed + (1 - smoothAlpha) * lowGainCurve[i];
    output[i] = highBand[i] + lowBand[i] * smoothed;
  }
  return { output, popsSuppressed };
}

/**
 * 多轨试唱精选拼合（Comping）：将多段切片按顺序以平滑交叉淡入淡出（Crossfade）无缝拼接。
 */
export function compAudioSegments(
  segments: { samples: Float32Array; startSec: number; endSec: number }[],
  sampleRate: number,
  crossfadeMs = 15
): Float32Array {
  if (segments.length === 0 || sampleRate <= 0) return new Float32Array(0);

  const slices: Float32Array[] = [];
  for (const seg of segments) {
    const len = seg.samples.length;
    if (len === 0) continue;
    const sIdx = Math.max(0, Math.min(len - 1, Math.floor(seg.startSec * sampleRate)));
    const eIdx = Math.max(sIdx + 1, Math.min(len, Math.floor(seg.endSec * sampleRate)));
    slices.push(seg.samples.slice(sIdx, eIdx));
  }
  if (slices.length === 0) return new Float32Array(0);

  const fadeSamples = Math.max(1, Math.floor((crossfadeMs / 1000) * sampleRate));
  let totalLen = slices[0].length;
  for (let i = 1; i < slices.length; i++) {
    const overlap = Math.min(fadeSamples, Math.floor(slices[i - 1].length / 2), Math.floor(slices[i].length / 2));
    totalLen += slices[i].length - overlap;
  }

  const out = new Float32Array(totalLen);
  out.set(slices[0], 0);
  let writePos = slices[0].length;

  for (let i = 1; i < slices.length; i++) {
    const prev = slices[i - 1];
    const cur = slices[i];
    const overlap = Math.min(fadeSamples, Math.floor(prev.length / 2), Math.floor(cur.length / 2));
    const spliceStart = writePos - overlap;

    for (let k = 0; k < overlap; k++) {
      const t = (k + 1) / (overlap + 1);
      const fadeOut = Math.cos(t * Math.PI * 0.5);
      const fadeIn = Math.sin(t * Math.PI * 0.5);
      out[spliceStart + k] = out[spliceStart + k] * fadeOut + cur[k] * fadeIn;
    }
    out.set(cur.subarray(overlap), writePos);
    writePos += cur.length - overlap;
  }
  return out;
}

/**
 * 局部补录无缝拼接（Punch-In Splice）：将新录制的片段按时间对齐替换进原音轨对应区间，
 * 并在切入/切出点应用等功率交叉淡入淡出（Crossfade），同时自动扩展超出原轨边界的缓冲。
 */
export function punchInSpliceAudio(
  baseSamples: Float32Array,
  punchSamples: Float32Array,
  sampleRate: number,
  baseOffsetSec: number,
  punchStartSec: number,
  crossfadeMs = 15
): { samples: Float32Array; offsetSec: number } {
  if (sampleRate <= 0) {
    return { samples: new Float32Array(baseSamples), offsetSec: baseOffsetSec };
  }
  if (punchSamples.length === 0) {
    return { samples: new Float32Array(baseSamples), offsetSec: baseOffsetSec };
  }
  if (baseSamples.length === 0) {
    return { samples: new Float32Array(punchSamples), offsetSec: punchStartSec };
  }

  const baseEndSec = baseOffsetSec + baseSamples.length / sampleRate;
  const punchEndSec = punchStartSec + punchSamples.length / sampleRate;
  const newOffsetSec = Math.min(baseOffsetSec, punchStartSec);
  const newEndSec = Math.max(baseEndSec, punchEndSec);
  const totalSamples = Math.max(1, Math.round((newEndSec - newOffsetSec) * sampleRate));

  const out = new Float32Array(totalSamples);
  const baseWriteIdx = Math.max(0, Math.round((baseOffsetSec - newOffsetSec) * sampleRate));
  out.set(
    baseSamples.subarray(0, Math.min(baseSamples.length, totalSamples - baseWriteIdx)),
    baseWriteIdx
  );

  const punchWriteIdx = Math.max(0, Math.round((punchStartSec - newOffsetSec) * sampleRate));
  const punchLen = Math.min(punchSamples.length, totalSamples - punchWriteIdx);
  if (punchLen <= 0) {
    return { samples: out, offsetSec: newOffsetSec };
  }

  const fadeSamples = Math.min(
    Math.floor(punchLen / 3),
    Math.max(1, Math.floor((crossfadeMs / 1000) * sampleRate))
  );

  for (let k = 0; k < fadeSamples; k++) {
    const t = (k + 1) / (fadeSamples + 1);
    const fadeOut = Math.cos(t * Math.PI * 0.5);
    const fadeIn = Math.sin(t * Math.PI * 0.5);
    const idx = punchWriteIdx + k;
    out[idx] = out[idx] * fadeOut + punchSamples[k] * fadeIn;
  }

  const midEnd = punchLen - fadeSamples;
  for (let k = fadeSamples; k < midEnd; k++) {
    out[punchWriteIdx + k] = punchSamples[k];
  }

  for (let k = 0; k < fadeSamples; k++) {
    const pIdx = midEnd + k;
    const oIdx = punchWriteIdx + pIdx;
    const t = (k + 1) / (fadeSamples + 1);
    const fadeOut = Math.cos(t * Math.PI * 0.5);
    const fadeIn = Math.sin(t * Math.PI * 0.5);
    out[oIdx] = punchSamples[pIdx] * fadeOut + out[oIdx] * fadeIn;
  }

  return { samples: out, offsetSec: newOffsetSec };
}
