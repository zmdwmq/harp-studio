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
