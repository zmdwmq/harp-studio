import { BreathAction } from './harmonicaMap';

export interface LivePitchSample {
  timeMs: number;
  freqHz: number | null;
  midiFloat: number | null;
  hole: number | null;
  holeLabel: string | null;
  action: BreathAction | null;
  targetMidi: number | null;
  centsOffset: number | null;
}

export interface LiveBendMetrics {
  active: boolean;
  holeLabel: string | null;
  baseMidi: number | null;
  bendSemitones: number;
  holdStabilityCents: number | null;
  overshootCents: number;
  lockLabel: string;
}

export interface LiveVibratoMetrics {
  active: boolean;
  rateHz: number | null;
  depthCents: number | null;
  regularityPct: number | null;
  statusLabel: string;
  detrendedCents: number[];
}

function getContiguousSameHoleTail(
  samples: LivePitchSample[],
  windowMs: number
): LivePitchSample[] {
  if (samples.length === 0) return [];
  const latestTime = samples[samples.length - 1].timeMs;
  const cutoff = latestTime - windowMs;

  let anchorHole: number | null = null;
  for (let i = samples.length - 1; i >= 0; i--) {
    if (samples[i].timeMs < cutoff) break;
    if (samples[i].hole !== null && samples[i].midiFloat !== null) {
      anchorHole = samples[i].hole;
      break;
    }
  }
  if (anchorHole === null) return [];

  const tail: LivePitchSample[] = [];
  for (let i = samples.length - 1; i >= 0; i--) {
    const s = samples[i];
    if (s.timeMs < cutoff) break;
    if (s.midiFloat === null || s.hole === null) {
      if (tail.length > 0) break;
      continue;
    }
    if (s.hole !== anchorHole) break;
    tail.push(s);
  }
  tail.reverse();
  return tail;
}

export function analyzeLiveBend(
  samples: LivePitchSample[],
  windowMs = 1500,
  straightMidi?: number | null
): LiveBendMetrics {
  const tail = getContiguousSameHoleTail(samples, windowMs);
  if (tail.length < 3) {
    return {
      active: false,
      holeLabel: null,
      baseMidi: null,
      bendSemitones: 0,
      holdStabilityCents: null,
      overshootCents: 0,
      lockLabel: '等待吹奏',
    };
  }

  const latest = tail[tail.length - 1];
  const midis = tail.map((s) => s.midiFloat as number);
  const maxMidi = Math.max(...midis);
  const refMidi =
    typeof straightMidi === 'number' && Number.isFinite(straightMidi)
      ? straightMidi
      : Math.round(maxMidi);

  const bendSemitones = Number(((latest.midiFloat as number) - refMidi).toFixed(2));
  const isBending =
    latest.action === 'draw_bend' ||
    latest.action === 'blow_bend' ||
    bendSemitones <= -0.18;

  // 近 600ms 稳音波动标准差
  const holdCutoff = latest.timeMs - 600;
  const holdMidis = tail.filter((s) => s.timeMs >= holdCutoff).map((s) => s.midiFloat as number);
  let holdStabilityCents: number | null = null;
  if (holdMidis.length >= 3) {
    const mean = holdMidis.reduce((a, b) => a + b, 0) / holdMidis.length;
    const variance =
      holdMidis.reduce((acc, m) => acc + (m - mean) * (m - mean), 0) / holdMidis.length;
    holdStabilityCents = Math.round(Math.sqrt(variance) * 100);
  }

  // 向下过冲后回弹检测
  const minMidi = Math.min(...midis);
  const reboundSemis = (latest.midiFloat as number) - minMidi;
  const overshootCents = reboundSemis > 0.12 ? Math.round(reboundSemis * 100) : 0;

  let lockLabel = '直音稳定';
  if (isBending) {
    if (overshootCents >= 22) {
      lockLabel = `压音过冲回弹 (${overshootCents}¢)`;
    } else if (holdStabilityCents !== null && holdStabilityCents <= 12) {
      lockLabel = '压音锁定极稳';
    } else if (holdStabilityCents !== null && holdStabilityCents <= 24) {
      lockLabel = '压音基本稳定';
    } else {
      lockLabel = '压音仍在晃动';
    }
  } else if (holdStabilityCents !== null && holdStabilityCents > 22) {
    lockLabel = '气息略有波动';
  }

  return {
    active: isBending,
    holeLabel: latest.holeLabel,
    baseMidi: refMidi,
    bendSemitones,
    holdStabilityCents,
    overshootCents,
    lockLabel,
  };
}

export function analyzeLiveVibrato(
  samples: LivePitchSample[],
  windowMs = 1800
): LiveVibratoMetrics {
  const tail = getContiguousSameHoleTail(samples, windowMs);
  if (tail.length < 12) {
    return {
      active: false,
      rateHz: null,
      depthCents: null,
      regularityPct: null,
      statusLabel: '持续长音并加入颤音以测量',
      detrendedCents: [],
    };
  }

  const spanMs = tail[tail.length - 1].timeMs - tail[0].timeMs;
  if (spanMs < 450) {
    return {
      active: false,
      rateHz: null,
      depthCents: null,
      regularityPct: null,
      statusLabel: '持续长音并加入颤音以测量',
      detrendedCents: [],
    };
  }

  // 线性去趋势（消除缓慢滑音/压音漂移）
  const n = tail.length;
  const t0 = tail[0].timeMs;
  const xs = tail.map((s) => (s.timeMs - t0) / 1000);
  const ys = tail.map((s) => (s.midiFloat as number) * 100);
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    num += dx * (ys[i] - meanY);
    den += dx * dx;
  }
  const slope = den > 1e-9 ? num / den : 0;
  const intercept = meanY - slope * meanX;
  const detrendedCents = ys.map((y, i) => Number((y - (slope * xs[i] + intercept)).toFixed(1)));

  // 有效振幅 (RMS * sqrt(2))
  const rmsCents = Math.sqrt(
    detrendedCents.reduce((acc, v) => acc + v * v, 0) / detrendedCents.length
  );
  const depthCents = Math.round(rmsCents * Math.SQRT2);
  if (depthCents < 10) {
    return {
      active: false,
      rateHz: null,
      depthCents,
      regularityPct: null,
      statusLabel: '音高平直（未检测到明显颤音）',
      detrendedCents,
    };
  }

  // 上穿零点插值计算周期
  const crossingsSec: number[] = [];
  for (let i = 1; i < n; i++) {
    const prev = detrendedCents[i - 1];
    const cur = detrendedCents[i];
    if (prev < 0 && cur >= 0) {
      const frac = cur - prev > 1e-6 ? -prev / (cur - prev) : 0;
      crossingsSec.push(xs[i - 1] + frac * (xs[i] - xs[i - 1]));
    }
  }

  const periods: number[] = [];
  for (let i = 1; i < crossingsSec.length; i++) {
    const p = crossingsSec[i] - crossingsSec[i - 1];
    if (p >= 0.09 && p <= 0.45) {
      periods.push(p);
    }
  }

  if (periods.length < 2) {
    return {
      active: false,
      rateHz: null,
      depthCents,
      regularityPct: null,
      statusLabel: '颤音周期不足，请继续保持长音',
      detrendedCents,
    };
  }

  const avgPeriod = periods.reduce((a, b) => a + b, 0) / periods.length;
  const rateHz = Number((1 / avgPeriod).toFixed(1));
  const varianceP =
    periods.reduce((acc, p) => acc + (p - avgPeriod) * (p - avgPeriod), 0) / periods.length;
  const cv = Math.sqrt(varianceP) / avgPeriod;
  const regularityPct = Math.max(0, Math.min(100, Math.round((1 - cv) * 100)));

  let statusLabel = `理想颤音 (${rateHz.toFixed(1)} Hz)`;
  if (rateHz < 4.0) {
    statusLabel = `颤音偏慢 (${rateHz.toFixed(1)} Hz)`;
  } else if (rateHz > 7.2) {
    statusLabel = `颤音偏急 (${rateHz.toFixed(1)} Hz)`;
  }

  return {
    active: true,
    rateHz,
    depthCents,
    regularityPct,
    statusLabel,
    detrendedCents,
  };
}
