import { ReverbType } from './dspPresets';
import { encodeWav } from './wavEncoder';
import { base64ToArrayBuffer, uint8ToBase64 } from './projectSerializer';

export const CUSTOM_IR_STORAGE_KEY = 'harpstudio_custom_ir_v1';
export const MAX_CUSTOM_IR_SEC = 6.0;
export const MAX_PERSISTED_IR_SR = 24000;

export interface CustomIrData {
  name: string;
  sampleRate: number;
  durationSec: number;
  channels: Float32Array[];
}

let activeCustomIr: CustomIrData | null = null;

/** 确定性 Mulberry32 伪随机数生成器，保证左右声道去相关与可复现测试 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function resampleChannelLinear(src: Float32Array, srcRate: number, dstRate: number): Float32Array {
  if (src.length === 0 || srcRate <= 0 || dstRate <= 0 || srcRate === dstRate) {
    return new Float32Array(src);
  }
  const outLen = Math.max(1, Math.round((src.length * dstRate) / srcRate));
  const out = new Float32Array(outLen);
  const ratio = (src.length - 1) / Math.max(1, outLen - 1);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const idx0 = Math.floor(pos);
    const idx1 = Math.min(src.length - 1, idx0 + 1);
    const frac = pos - idx0;
    out[i] = src[idx0] * (1 - frac) + src[idx1] * frac;
  }
  return out;
}

/** 清理 NaN、截断至最大长度并对卷积脉冲能量做安全 RMS 归一化 */
export function normalizeIrChannels(
  channels: Float32Array[],
  sampleRate = 48000,
  targetRms = 0.085
): Float32Array[] {
  if (channels.length === 0 || channels[0].length === 0) {
    return [];
  }
  const maxSamples = Math.max(1, Math.floor(Math.max(8000, sampleRate) * MAX_CUSTOM_IR_SEC));
  const len = Math.min(channels[0].length, maxSamples);

  const cleaned = channels.slice(0, 2).map((ch) => {
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const v = ch[i];
      out[i] = Number.isFinite(v) ? v : 0;
    }
    return out;
  });

  let sumSq = 0;
  let totalCount = 0;
  for (const ch of cleaned) {
    for (let i = 0; i < ch.length; i++) {
      sumSq += ch[i] * ch[i];
    }
    totalCount += ch.length;
  }
  const rms = Math.sqrt(sumSq / Math.max(1, totalCount));
  if (rms > 1e-6) {
    const scale = Math.min(8.0, targetRms / rms);
    let peak = 0;
    for (const ch of cleaned) {
      for (let i = 0; i < ch.length; i++) {
        ch[i] *= scale;
        const a = Math.abs(ch[i]);
        if (a > peak) peak = a;
      }
    }
    if (peak > 0.98) {
      const clampScale = 0.98 / peak;
      for (const ch of cleaned) {
        for (let i = 0; i < ch.length; i++) {
          ch[i] *= clampScale;
        }
      }
    }
  }
  return cleaned;
}

function addEarlyReflections(
  buf: Float32Array,
  sampleRate: number,
  taps: { delayMs: number; gain: number }[]
): void {
  for (const tap of taps) {
    const idx = Math.floor((tap.delayMs / 1000) * sampleRate);
    if (idx >= 0 && idx < buf.length) {
      buf[idx] += tap.gain;
    }
  }
}

/** 合成经典算法与真实物理早期反射/箱体模态声学脉冲响应 */
export function generateAcousticIrChannels(
  sampleRate: number,
  decaySec: number,
  reverbType: ReverbType
): { left: Float32Array; right: Float32Array } {
  const rate = Math.max(8000, Math.round(sampleRate));
  const resolvedType: ReverbType = reverbType === 'custom_ir' ? 'warm_studio' : reverbType;
  const effectiveDecay =
    resolvedType === 'vintage_amp_cab'
      ? Math.max(0.22, Math.min(0.65, decaySec * 0.45))
      : resolvedType === 'intimate_club'
        ? Math.max(0.25, Math.min(1.35, decaySec))
        : Math.max(0.2, Math.min(6.0, decaySec));
  const length = Math.max(64, Math.floor(rate * effectiveDecay));

  const left = new Float32Array(length);
  const right = new Float32Array(length);
  const chBuffers = [left, right];

  for (let ch = 0; ch < 2; ch++) {
    const data = chBuffers[ch];
    const rng = createSeededRng(ch === 0 ? 0x9e3779b9 : 0x517cc1b7);

    if (resolvedType === 'warm_studio') {
      // 6–38ms 木质录音棚不对称早期反射 + 高低频双段阻尼尾音
      const baseTaps =
        ch === 0
          ? [6.2, 11.4, 16.8, 22.1, 28.5, 34.7]
          : [7.5, 12.9, 18.2, 24.4, 30.8, 37.9];
      addEarlyReflections(
        data,
        rate,
        baseTaps.map((ms, idx) => ({
          delayMs: ms,
          gain: (idx % 2 === 0 ? 1 : -1) * (0.48 - idx * 0.055),
        }))
      );
      let lowLp = 0;
      let airLp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / rate;
        const norm = i / length;
        const white = rng() * 2 - 1;
        lowLp += 0.14 * (white - lowLp);
        airLp += 0.42 * (white - airLp);
        const lowEnv = Math.pow(1 - norm, 2.2);
        const highEnv = Math.pow(1 - norm, 3.6);
        const fadeIn = Math.min(1, t / 0.008);
        data[i] += (lowLp * lowEnv * 0.65 + (airLp - lowLp) * highEnv * 0.45) * fadeIn;
      }
    } else if (resolvedType === 'concert_hall') {
      // 18–75ms 大音乐厅宽阔早期反射 + 平滑渐起预包络 + 空气吸收滚降
      const hallTaps =
        ch === 0
          ? [18.5, 29.0, 41.2, 54.6, 68.3]
          : [21.3, 33.7, 45.8, 59.1, 74.2];
      addEarlyReflections(
        data,
        rate,
        hallTaps.map((ms, idx) => ({
          delayMs: ms,
          gain: (idx % 2 === 0 ? 1 : -1) * (0.36 - idx * 0.045),
        }))
      );
      let lp = 0;
      let airLp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / rate;
        const norm = i / length;
        const white = rng() * 2 - 1;
        lp += 0.22 * (white - lp);
        airLp += 0.08 * (lp - airLp);
        const env = Math.pow(1 - norm, 1.95) * Math.min(1, t / 0.025);
        const highMix = Math.max(0.15, 1 - norm * 0.85);
        data[i] += (airLp * (1 - highMix) + lp * highMix) * env;
      }
    } else if (resolvedType === 'intimate_club') {
      // 5–26ms 爵士小酒馆紧凑暖反射
      const clubTaps =
        ch === 0 ? [5.1, 9.8, 15.2, 21.7] : [6.4, 11.3, 17.6, 25.4];
      addEarlyReflections(
        data,
        rate,
        clubTaps.map((ms, idx) => ({
          delayMs: ms,
          gain: (idx % 2 === 0 ? 1 : -1) * (0.52 - idx * 0.08),
        }))
      );
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const norm = i / length;
        const white = rng() * 2 - 1;
        lp += 0.18 * (white - lp);
        const env = Math.pow(1 - norm, 2.75);
        data[i] += lp * env;
      }
    } else if (resolvedType === 'vintage_amp_cab') {
      // 电子管吉他音箱纸盆谐振模态（180Hz / 880Hz / 2.3kHz）+ 4.8kHz 滚降 + 短弹簧尾音
      const cabLen = Math.min(length, Math.floor(rate * 0.065));
      let lp = 0;
      let lp2 = 0;
      for (let i = 0; i < length; i++) {
        const t = i / rate;
        const norm = i / length;
        const white = rng() * 2 - 1;
        lp += 0.34 * (white - lp);
        lp2 += 0.18 * (lp - lp2);
        let cabRes = 0;
        if (i < cabLen) {
          const cabEnv = Math.exp(-t * 82.0);
          const chPhase = ch * 0.35;
          cabRes =
            (0.45 * Math.sin(2 * Math.PI * 180 * t + chPhase) +
              0.55 * Math.sin(2 * Math.PI * 880 * t + chPhase * 1.4) +
              0.38 * Math.sin(2 * Math.PI * 2300 * t - chPhase)) *
            cabEnv;
        }
        const springMod = 0.72 + 0.28 * Math.sin(2 * Math.PI * 46 * t + ch * 0.8);
        const tailEnv = Math.pow(1 - norm, 2.8) * springMod;
        data[i] = cabRes + lp2 * tailEnv * 0.48;
      }
    } else {
      // 经典 Plate / Hall / Spring（保留原始声学风味 + 确定性 RNG）
      const lpAlpha = resolvedType === 'hall' ? 0.25 : resolvedType === 'spring' ? 0.42 : 0.35;
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / rate;
        const norm = i / length;
        let env = Math.pow(1 - norm, resolvedType === 'hall' ? 2.1 : 2.5);
        if (resolvedType === 'hall') {
          env *= Math.min(1, t / 0.035);
        } else if (resolvedType === 'spring') {
          env *= 0.72 + 0.28 * Math.sin(2 * Math.PI * 44 * t + ch * 0.7);
        }
        const white = rng() * 2 - 1;
        lp = lp + lpAlpha * (white - lp);
        data[i] = lp * env;
      }
    }
  }

  const normalized = normalizeIrChannels([left, right], rate, 0.08);
  return {
    left: normalized[0] ?? left,
    right: normalized[1] ?? right,
  };
}

export function getActiveCustomIr(): CustomIrData | null {
  return activeCustomIr;
}

export function setActiveCustomIr(entry: CustomIrData | null): void {
  activeCustomIr = entry;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (!entry) {
      window.localStorage.removeItem(CUSTOM_IR_STORAGE_KEY);
      return;
    }
    const persistRate = Math.min(entry.sampleRate, MAX_PERSISTED_IR_SR);
    const persistChs = entry.channels.map((c) =>
      persistRate === entry.sampleRate ? c : resampleChannelLinear(c, entry.sampleRate, persistRate)
    );
    const wavBytes = encodeWav(persistChs, persistRate);
    const wavBase64 = uint8ToBase64(wavBytes);
    window.localStorage.setItem(
      CUSTOM_IR_STORAGE_KEY,
      JSON.stringify({
        name: entry.name,
        sampleRate: persistRate,
        wavBase64,
      })
    );
  } catch {
    // localStorage 配额超限或序列化失败时仅保留内存态，不中断主流程
  }
}

export async function loadCustomIrFromArrayBuffer(
  ctx: BaseAudioContext,
  name: string,
  arrayBuffer: ArrayBuffer
): Promise<CustomIrData> {
  const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
  if (decoded.length === 0 || decoded.sampleRate <= 0) {
    throw new Error('脉冲响应文件为空或格式不支持');
  }
  const rawChs: Float32Array[] = [];
  for (let c = 0; c < Math.min(2, decoded.numberOfChannels); c++) {
    rawChs.push(new Float32Array(decoded.getChannelData(c)));
  }
  if (rawChs.length === 1) {
    rawChs.push(new Float32Array(rawChs[0]));
  }
  const normalized = normalizeIrChannels(rawChs, decoded.sampleRate);
  const entry: CustomIrData = {
    name,
    sampleRate: decoded.sampleRate,
    durationSec: (normalized[0]?.length ?? 0) / decoded.sampleRate,
    channels: normalized,
  };
  setActiveCustomIr(entry);
  return entry;
}

export async function hydrateCustomIrFromStorage(
  ctx: BaseAudioContext
): Promise<CustomIrData | null> {
  if (activeCustomIr) return activeCustomIr;
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(CUSTOM_IR_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { name?: string; wavBase64?: string };
    if (!parsed?.wavBase64 || typeof parsed.wavBase64 !== 'string') return null;
    const buf = base64ToArrayBuffer(parsed.wavBase64);
    const decoded = await ctx.decodeAudioData(buf);
    if (decoded.length === 0) return null;
    const rawChs: Float32Array[] = [];
    for (let c = 0; c < Math.min(2, decoded.numberOfChannels); c++) {
      rawChs.push(new Float32Array(decoded.getChannelData(c)));
    }
    if (rawChs.length === 1) rawChs.push(new Float32Array(rawChs[0]));
    const normalized = normalizeIrChannels(rawChs, decoded.sampleRate);
    activeCustomIr = {
      name: typeof parsed.name === 'string' && parsed.name ? parsed.name : 'Custom IR.wav',
      sampleRate: decoded.sampleRate,
      durationSec: (normalized[0]?.length ?? 0) / decoded.sampleRate,
      channels: normalized,
    };
    return activeCustomIr;
  } catch {
    return null;
  }
}

export function buildCustomIrAudioBuffer(ctx: BaseAudioContext): AudioBuffer | null {
  if (!activeCustomIr || activeCustomIr.channels.length === 0) return null;
  const targetSr = ctx.sampleRate;
  const srcSr = activeCustomIr.sampleRate;
  const chs = activeCustomIr.channels.map((ch) =>
    srcSr === targetSr ? ch : resampleChannelLinear(ch, srcSr, targetSr)
  );
  const len = chs[0]?.length ?? 0;
  if (len === 0) return null;
  const out = ctx.createBuffer(2, len, targetSr);
  out.copyToChannel(new Float32Array(chs[0]), 0);
  out.copyToChannel(new Float32Array(chs[1] ?? chs[0]), 1);
  return out;
}
