import {
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
  ChromaticTunerResult,
  detectChromaticNote,
  matchFrequencyToHarmonica,
} from '../core/harmonicaMap';

export interface MeterAndPitchFrameSnapshot {
  rms: number;
  peak: number;
  clipping: boolean;
  pitchHz: number | null;
  confidence: number;
  match: PitchMatchResult | null;
  tuner: ChromaticTunerResult | null;
}

export const EMPTY_METER_PITCH_FRAME: MeterAndPitchFrameSnapshot = {
  rms: 0,
  peak: 0,
  clipping: false,
  pitchHz: null,
  confidence: 0,
  match: null,
  tuner: null,
};

/**
 * 计算时域采样缓冲的 RMS、峰值与削波标记。
 */
export function computeTimeDomainMeter(buf: Float32Array): {
  rms: number;
  peak: number;
  clipping: boolean;
} {
  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < buf.length; i++) {
    const v = Math.abs(buf[i]);
    sumSq += v * v;
    if (v > peak) peak = v;
  }
  const rms = buf.length > 0 ? Math.sqrt(sumSq / buf.length) : 0;
  return { rms, peak, clipping: peak >= 0.98 };
}

export interface PitchMatchInput {
  rms: number;
  peak: number;
  clipping: boolean;
  rawFreq: number | null;
  confidence: number;
  prevSmoothedPitchHz: number | null;
  harmonicaType: HarmonicaType;
  harmonicaKey: HarmonicaKey;
  a4Hz: number;
  diatonicTuning: DiatonicTuning;
  chromaticTuning: ChromaticTuning;
  customTuningHolesC?: HarmonicaHole[];
}

/**
 * 对原始基频执行 EMA 平滑，并计算口琴孔位匹配与十二平均律调音结果。
 */
export function smoothAndMatchPitchFrame(input: PitchMatchInput): {
  frame: MeterAndPitchFrameSnapshot;
  nextSmoothedPitchHz: number | null;
} {
  if (input.rawFreq === null || input.confidence < 0.78) {
    return {
      nextSmoothedPitchHz: null,
      frame: {
        rms: input.rms,
        peak: input.peak,
        clipping: input.clipping,
        pitchHz: null,
        confidence: 0,
        match: null,
        tuner: null,
      },
    };
  }

  const alpha = input.harmonicaType === 'tremolo24' ? 0.35 : 0.65;
  const smoothed =
    input.prevSmoothedPitchHz === null
      ? input.rawFreq
      : input.prevSmoothedPitchHz * (1 - alpha) + input.rawFreq * alpha;

  const match = matchFrequencyToHarmonica(
    smoothed,
    input.harmonicaType,
    input.harmonicaKey,
    input.a4Hz,
    input.diatonicTuning,
    input.chromaticTuning,
    input.customTuningHolesC
  );
  const tuner = detectChromaticNote(smoothed, input.a4Hz);

  return {
    nextSmoothedPitchHz: smoothed,
    frame: {
      rms: input.rms,
      peak: input.peak,
      clipping: input.clipping,
      pitchHz: smoothed,
      confidence: input.confidence,
      match,
      tuner,
    },
  };
}
