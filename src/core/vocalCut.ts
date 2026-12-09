export interface VocalCutOptions {
  /** 消原唱强度 0.0（原曲）~ 1.0（最大衰减中置人声频段） */
  strength: number;
  /** 低频保留截止频率（默认 180 Hz，保留底鼓与贝斯） */
  lowPreserveHz?: number;
  /** 高频保留起始频率（默认 5500 Hz，保留沙锤与空气感） */
  highPreserveHz?: number;
}

export const VOCAL_CUT_PRESETS = [
  { id: 'off', label: '原曲', strength: 0 },
  { id: 'light', label: '轻度', strength: 0.55 },
  { id: 'standard', label: '标准', strength: 0.8 },
  { id: 'strong', label: '强力', strength: 1.0 },
] as const;

/**
 * 基于频段限制的 Mid-Side 伴奏消原唱处理（纯 TypeScript，零平台依赖）。
 * 仅对立体声中置通道 (Mid) 的 180 Hz – 5.5 kHz 核心人声频段进行可调衰减，
 * 尽量保留低频鼓点/贝斯与左右声道泛音及立体声伴奏乐器。
 */
export function applyMidSideVocalCut(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  options: VocalCutOptions
): { left: Float32Array; right: Float32Array } {
  const clampedStrength = Math.max(0, Math.min(1, options.strength));
  const len = left.length;
  const outL = new Float32Array(len);
  const outR = new Float32Array(len);

  if (len === 0 || right.length !== len || clampedStrength <= 0.001 || sampleRate <= 0) {
    outL.set(left);
    if (right.length === len) {
      outR.set(right);
    } else {
      outR.set(left);
    }
    return { left: outL, right: outR };
  }

  const lowHz = Math.max(40, options.lowPreserveHz ?? 180);
  const highHz = Math.max(lowHz + 200, options.highPreserveHz ?? 5500);
  const lpLowAlpha = 1 - Math.exp((-2 * Math.PI * lowHz) / sampleRate);
  const lpHighAlpha = 1 - Math.exp((-2 * Math.PI * highHz) / sampleRate);

  let midLow = 0;
  let midVocal = 0;

  for (let i = 0; i < len; i++) {
    const l = left[i];
    const r = right[i];
    const mid = 0.5 * (l + r);
    const side = 0.5 * (l - r);

    midLow += lpLowAlpha * (mid - midLow);
    const midRest = mid - midLow;
    midVocal += lpHighAlpha * (midRest - midVocal);
    const midHigh = midRest - midVocal;

    const midOut = midLow + midVocal * (1 - clampedStrength) + midHigh;
    const yL = midOut + side;
    const yR = midOut - side;

    outL[i] = yL > 1 ? 1 : yL < -1 ? -1 : yL;
    outR[i] = yR > 1 ? 1 : yR < -1 ? -1 : yR;
  }

  return { left: outL, right: outR };
}
