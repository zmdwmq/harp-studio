/**
 * 纯 TypeScript 采样级频谱降噪（FFT Spectral Noise Reduction）
 * 借鉴 Audacity Noise Reduction 思路：提取环境底噪频谱轮廓，在 STFT 频域柔和扣除底噪。
 */

const FFT_SIZE = 1024;
const HOP_SIZE = 256;
const NUM_BINS = FFT_SIZE / 2 + 1;

function createHannWindow(size: number): Float32Array {
  const win = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (size - 1)));
  }
  return win;
}

const HANN_WINDOW = createHannWindow(FFT_SIZE);

/** 原地基-2 Cooley-Tukey FFT（inverse=true 时执行 IFFT 并除以 N） */
function fftInPlace(re: Float32Array, im: Float32Array, inverse = false): void {
  const n = re.length;
  // 位反转置换
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }

  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angle = (sign * 2 * Math.PI) / len;
    const wStepRe = Math.cos(angle);
    const wStepIm = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nextWRe = wRe * wStepRe - wIm * wStepIm;
        wIm = wRe * wStepIm + wIm * wStepRe;
        wRe = nextWRe;
      }
    }
  }

  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

/** 从一段纯环境底噪录音中提取 513-bin 平均幅度谱轮廓 */
export function estimateNoiseProfile(noiseSamples: Float32Array): Float32Array {
  const profile = new Float32Array(NUM_BINS);
  if (!noiseSamples || noiseSamples.length < FFT_SIZE) return profile;

  const re = new Float32Array(FFT_SIZE);
  const im = new Float32Array(FFT_SIZE);
  let frameCount = 0;

  for (let offset = 0; offset + FFT_SIZE <= noiseSamples.length; offset += HOP_SIZE) {
    for (let i = 0; i < FFT_SIZE; i++) {
      re[i] = noiseSamples[offset + i] * HANN_WINDOW[i];
      im[i] = 0;
    }
    fftInPlace(re, im, false);
    for (let k = 0; k < NUM_BINS; k++) {
      profile[k] += Math.hypot(re[k], im[k]);
    }
    frameCount++;
  }

  if (frameCount > 0) {
    for (let k = 0; k < NUM_BINS; k++) {
      profile[k] /= frameCount;
    }
  }
  return profile;
}

/** 若用户未手动采样底噪，从整轨中自动挑选能量最低的 15% 帧估算底噪轮廓 */
export function estimateNoiseProfileAuto(samples: Float32Array): Float32Array {
  const profile = new Float32Array(NUM_BINS);
  if (!samples || samples.length < FFT_SIZE) return profile;

  const frames: { offset: number; energy: number }[] = [];
  for (let offset = 0; offset + FFT_SIZE <= samples.length; offset += HOP_SIZE) {
    let e = 0;
    for (let i = 0; i < FFT_SIZE; i++) {
      const v = samples[offset + i];
      e += v * v;
    }
    frames.push({ offset, energy: e });
  }
  if (frames.length === 0) return profile;

  frames.sort((a, b) => a.energy - b.energy);
  const keepCount = Math.max(1, Math.floor(frames.length * 0.15));
  const re = new Float32Array(FFT_SIZE);
  const im = new Float32Array(FFT_SIZE);

  for (let f = 0; f < keepCount; f++) {
    const off = frames[f].offset;
    for (let i = 0; i < FFT_SIZE; i++) {
      re[i] = samples[off + i] * HANN_WINDOW[i];
      im[i] = 0;
    }
    fftInPlace(re, im, false);
    for (let k = 0; k < NUM_BINS; k++) {
      profile[k] += Math.hypot(re[k], im[k]);
    }
  }

  for (let k = 0; k < NUM_BINS; k++) {
    profile[k] /= keepCount;
  }
  return profile;
}

/**
 * 对音频通道执行频谱降噪（STFT Overlap-Add + 频域平滑增益抑制，保留弱奏与长音尾音）
 */
export function applySpectralNoiseReduction(
  samples: Float32Array,
  noiseProfile: Float32Array,
  reductionDb = 14,
  sensitivity = 1.45
): Float32Array {
  const n = samples.length;
  if (n < FFT_SIZE || noiseProfile.length < NUM_BINS) {
    return new Float32Array(samples);
  }

  const floorGain = Math.pow(10, -Math.max(3, reductionDb) / 20);
  const out = new Float32Array(n);
  const norm = new Float32Array(n);
  const re = new Float32Array(FFT_SIZE);
  const im = new Float32Array(FFT_SIZE);
  const rawGains = new Float32Array(NUM_BINS);
  const smoothGains = new Float32Array(NUM_BINS);

  for (let offset = 0; offset + FFT_SIZE <= n; offset += HOP_SIZE) {
    for (let i = 0; i < FFT_SIZE; i++) {
      re[i] = samples[offset + i] * HANN_WINDOW[i];
      im[i] = 0;
    }
    fftInPlace(re, im, false);

    for (let k = 0; k < NUM_BINS; k++) {
      const mag = Math.hypot(re[k], im[k]);
      const thresh = noiseProfile[k] * sensitivity;
      if (thresh <= 1e-8 || mag >= thresh * 2.2) {
        rawGains[k] = 1.0;
      } else if (mag <= thresh * 0.6) {
        rawGains[k] = floorGain;
      } else {
        const t = (mag - thresh * 0.6) / (thresh * 1.6);
        rawGains[k] = floorGain + (1 - floorGain) * t * t;
      }
    }

    // 3-bin 频域平滑抑制音乐噪声
    for (let k = 0; k < NUM_BINS; k++) {
      const prev = rawGains[Math.max(0, k - 1)];
      const cur = rawGains[k];
      const next = rawGains[Math.min(NUM_BINS - 1, k + 1)];
      smoothGains[k] = 0.25 * prev + 0.5 * cur + 0.25 * next;
    }

    for (let k = 0; k < NUM_BINS; k++) {
      const g = smoothGains[k];
      re[k] *= g;
      im[k] *= g;
      if (k > 0 && k < FFT_SIZE / 2) {
        re[FFT_SIZE - k] *= g;
        im[FFT_SIZE - k] *= g;
      }
    }

    fftInPlace(re, im, true);
    for (let i = 0; i < FFT_SIZE; i++) {
      const w = HANN_WINDOW[i];
      out[offset + i] += re[i] * w;
      norm[offset + i] += w * w;
    }
  }

  for (let i = 0; i < n; i++) {
    out[i] = norm[i] > 1e-6 ? out[i] / norm[i] : samples[i];
  }
  return out;
}
