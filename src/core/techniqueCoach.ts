import { downsampleMonoForPitch } from './audioToJianpu';
import {
  BreathAction,
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
  hzToMidiFloat,
  matchFrequencyToHarmonica,
  midiToNoteName,
} from './harmonicaMap';
import { detectPitchYin } from './pitchYin';
import type { HoleDiagnosticStat } from './pluginSystem';

export interface VibratoInstance {
  startSec: number;
  endSec: number;
  holeLabel: string;
  noteName: string;
  rateHz: number;
  depthCents: number;
  regularityPct: number;
  score: number;
  centsCurve: number[];
}

export interface VibratoMetrics {
  score: number;
  detectedCount: number;
  sustainedCount: number;
  avgRateHz: number | null;
  avgDepthCents: number | null;
  regularityPct: number;
  instances: VibratoInstance[];
}

export interface BendInstance {
  startSec: number;
  endSec: number;
  hole: number;
  holeLabel: string;
  action: BreathAction;
  noteName: string;
  targetMidi: number;
  lockTimeMs: number;
  overshootCents: number;
  holdStabilityCents: number;
  avgCentsOffset: number;
  score: number;
  curveCents: number[];
}

export interface BendMetrics {
  score: number;
  detectedCount: number;
  avgLockTimeMs: number | null;
  avgOvershootCents: number | null;
  avgHoldStabilityCents: number | null;
  avgAccuracyCents: number | null;
  instances: BendInstance[];
}

export interface MuddyArticulationSpot {
  startSec: number;
  endSec: number;
  attackMs: number;
  holeLabel: string;
}

export interface ArticulationMetrics {
  score: number;
  noteCount: number;
  avgAttackMs: number;
  crispAttackPct: number;
  separationPct: number;
  airLeakPct: number;
  muddySpots: MuddyArticulationSpot[];
}

export interface TechniqueSpot {
  id: string;
  category: 'vibrato' | 'bend' | 'articulation' | 'slide';
  severity: 'good' | 'warn' | 'issue';
  title: string;
  detail: string;
  startSec: number;
  endSec: number;
  holeLabel?: string;
}

export interface ChromaticTechniqueMetrics {
  slideCleanlinessScore: number;
  slideTransitionCount: number;
  avgSlideGlitchMs: number | null;
  avgSlideSlipCents: number | null;
  repeatHoleBreathScore: number;
  repeatHoleTransitionCount: number;
  avgBreathGapMs: number | null;
  octaveAccuracyScore: number;
  octaveLeapCount: number;
  avgOctaveErrorCents: number | null;
  vibratoScore: number;
}

export interface TechniqueCoachOptions {
  trackName?: string;
  harmonicaType: HarmonicaType;
  harmonicaKey: HarmonicaKey;
  diatonicTuning?: DiatonicTuning;
  chromaticTuning?: ChromaticTuning;
  customHolesC?: HarmonicaHole[];
  a4Hz?: number;
}

export interface TechniqueCoachReport {
  trackName: string;
  durationSec: number;
  harmonicaType: HarmonicaType;
  harmonicaKey: HarmonicaKey;
  overallScore: number;
  grade: 'S' | 'A' | 'B' | 'C';
  vibrato: VibratoMetrics;
  bend: BendMetrics;
  articulation: ArticulationMetrics;
  highlights: TechniqueSpot[];
  weakHoleStats: HoleDiagnosticStat[];
  chromatic?: ChromaticTechniqueMetrics;
  summary: string;
}

interface FineFrame {
  tSec: number;
  rms: number;
  freqHz: number | null;
  midiFloat: number | null;
  confidence: number;
  match: PitchMatchResult | null;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function downsampleCurve(values: number[], maxPoints = 48): number[] {
  if (values.length <= maxPoints) {
    return values.map((v) => Math.round(v));
  }
  const out: number[] = [];
  const step = (values.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i++) {
    out.push(Math.round(values[Math.round(i * step)]));
  }
  return out;
}

function medianNumber(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return 0.5 * (sorted[mid - 1] + sorted[mid]);
}

function extractFineFrames(
  samples: Float32Array,
  sampleRate: number,
  options: TechniqueCoachOptions
): { frames: FineFrame[]; hopSec: number; rmsGate: number } {
  const ds = downsampleMonoForPitch(samples, sampleRate, 16000);
  const mono = ds.samples;
  const sr = ds.sampleRate;
  const winSize = 512;
  const hopSize = Math.max(64, Math.round(sr * 0.01)); // 10ms hop (~100Hz)
  const hopSec = hopSize / sr;
  if (mono.length < winSize) {
    return { frames: [], hopSec, rmsGate: 0.008 };
  }

  const frameCount = Math.floor((mono.length - winSize) / hopSize) + 1;
  const frameRms = new Float32Array(frameCount);
  let peakRms = 0;
  for (let f = 0; f < frameCount; f++) {
    const start = f * hopSize;
    let sumSq = 0;
    for (let i = 0; i < winSize; i++) {
      const x = mono[start + i];
      sumSq += x * x;
    }
    const rms = Math.sqrt(sumSq / winSize);
    frameRms[f] = rms;
    if (rms > peakRms) peakRms = rms;
  }

  const rmsGate = Math.max(0.008, peakRms * 0.055);
  const a4Hz = options.a4Hz ?? 440;
  const rawMidis: Array<number | null> = new Array(frameCount).fill(null);
  const rawFreqs: Array<number | null> = new Array(frameCount).fill(null);
  const rawConfs = new Float32Array(frameCount);
  const slice = new Float32Array(winSize);

  for (let f = 0; f < frameCount; f++) {
    if (frameRms[f] < rmsGate) continue;
    const start = f * hopSize;
    slice.set(mono.subarray(start, start + winSize));
    const yin = detectPitchYin(slice, sr, 0.16);
    if (!yin) continue;
    rawConfs[f] = yin.confidence;
    if (yin.frequency >= 110 && yin.frequency <= 3500 && yin.confidence >= 0.62) {
      rawFreqs[f] = yin.frequency;
      rawMidis[f] = hzToMidiFloat(yin.frequency, a4Hz);
    }
  }

  // 仅剔除孤立单帧八度毛刺，不做中值平滑，完整保留颤音波动与压音滑入过渡
  for (let i = 1; i < frameCount - 1; i++) {
    const prev = rawMidis[i - 1];
    const cur = rawMidis[i];
    const next = rawMidis[i + 1];
    if (prev === null || cur === null || next === null) continue;
    if (Math.abs(prev - next) <= 1.2 && Math.abs(cur - prev) >= 11.0) {
      const repairedMidi = 0.5 * (prev + next);
      rawMidis[i] = repairedMidi;
      rawFreqs[i] = a4Hz * Math.pow(2, (repairedMidi - 69) / 12);
    }
  }

  const diatonicTuning = options.diatonicTuning ?? 'richter';
  const chromaticTuning = options.chromaticTuning ?? 'solo';
  const frames: FineFrame[] = new Array(frameCount);
  for (let f = 0; f < frameCount; f++) {
    const freqHz = rawFreqs[f];
    const match =
      freqHz !== null
        ? matchFrequencyToHarmonica(
            freqHz,
            options.harmonicaType,
            options.harmonicaKey,
            a4Hz,
            diatonicTuning,
            chromaticTuning,
            options.customHolesC
          )
        : null;
    frames[f] = {
      tSec: (f * hopSize + winSize * 0.5) / sr,
      rms: frameRms[f],
      freqHz,
      midiFloat: rawMidis[f],
      confidence: rawConfs[f],
      match,
    };
  }

  return { frames, hopSec, rmsGate };
}

function analyzeVibrato(frames: FineFrame[], hopSec: number): VibratoMetrics {
  const sustainedSegments: Array<{ startIdx: number; endIdx: number }> = [];
  let segStart = -1;
  let segMidis: number[] = [];
  let lastVoicedIdx = -1;

  const flushSeg = () => {
    if (segStart >= 0 && lastVoicedIdx > segStart) {
      const dur = frames[lastVoicedIdx].tSec - frames[segStart].tSec;
      if (dur >= 0.45 && segMidis.length >= 40) {
        sustainedSegments.push({ startIdx: segStart, endIdx: lastVoicedIdx });
      }
    }
    segStart = -1;
    segMidis = [];
    lastVoicedIdx = -1;
  };

  for (let i = 0; i < frames.length; i++) {
    const fr = frames[i];
    if (fr.midiFloat === null) {
      if (segStart >= 0 && fr.tSec - frames[lastVoicedIdx].tSec > 0.04) {
        flushSeg();
      }
      continue;
    }

    if (segStart < 0) {
      segStart = i;
      lastVoicedIdx = i;
      segMidis = [fr.midiFloat];
      continue;
    }

    const refMidi = medianNumber(segMidis);
    if (Math.abs(fr.midiFloat - refMidi) <= 1.15) {
      lastVoicedIdx = i;
      segMidis.push(fr.midiFloat);
    } else {
      flushSeg();
      segStart = i;
      lastVoicedIdx = i;
      segMidis = [fr.midiFloat];
    }
  }
  flushSeg();

  const frameRate = 1 / Math.max(1e-4, hopSec);
  const instances: VibratoInstance[] = [];

  for (const seg of sustainedSegments) {
    // 剔除前 50ms 起音与后 40ms 收尾
    const trimHead = Math.round(0.05 * frameRate);
    const trimTail = Math.round(0.04 * frameRate);
    const coreStart = seg.startIdx + trimHead;
    const coreEnd = seg.endIdx - trimTail;
    const midis: number[] = [];
    const matches: PitchMatchResult[] = [];
    for (let k = coreStart; k <= coreEnd; k++) {
      if (frames[k].midiFloat !== null) {
        midis.push(frames[k].midiFloat!);
        if (frames[k].match) matches.push(frames[k].match!);
      }
    }
    if (midis.length < 32) continue;

    // 线性去趋势（避免轻微气息飘高/飘低掩盖颤音周期）
    const n = midis.length;
    const meanMidi = midis.reduce((a, b) => a + b, 0) / n;
    const rawCents = midis.map((m) => (m - meanMidi) * 100);
    let sx = 0;
    let sy = 0;
    let sxx = 0;
    let sxy = 0;
    for (let i = 0; i < n; i++) {
      sx += i;
      sy += rawCents[i];
      sxx += i * i;
      sxy += i * rawCents[i];
    }
    const denom = n * sxx - sx * sx;
    const slope = Math.abs(denom) > 1e-9 ? (n * sxy - sx * sy) / denom : 0;
    const intercept = sy / n - slope * (sx / n);
    const detrended = rawCents.map((c, i) => c - (intercept + slope * i));

    const rmsCents = Math.sqrt(detrended.reduce((acc, v) => acc + v * v, 0) / n);
    const depthCents = Number((Math.SQRT2 * rmsCents).toFixed(1));
    if (depthCents < 10) continue;

    const minLag = Math.max(4, Math.floor(frameRate / 8.5));
    const maxLag = Math.min(Math.floor(n * 0.55), Math.ceil(frameRate / 3.0));
    if (maxLag <= minLag + 1) continue;

    const acf = new Float32Array(maxLag + 1);
    for (let lag = minLag; lag <= maxLag; lag++) {
      let num = 0;
      let e1 = 0;
      let e2 = 0;
      const limit = n - lag;
      for (let i = 0; i < limit; i++) {
        const a = detrended[i];
        const b = detrended[i + lag];
        num += a * b;
        e1 += a * a;
        e2 += b * b;
      }
      const norm = Math.sqrt(e1 * e2);
      acf[lag] = norm > 1e-6 ? num / norm : 0;
    }

    let bestLag = -1;
    let bestAcf = -1;
    for (let lag = minLag + 1; lag < maxLag; lag++) {
      if (acf[lag] > acf[lag - 1] && acf[lag] >= acf[lag + 1] && acf[lag] > bestAcf) {
        bestAcf = acf[lag];
        bestLag = lag;
      }
    }
    if (bestLag < 0) {
      for (let lag = minLag; lag <= maxLag; lag++) {
        if (acf[lag] > bestAcf) {
          bestAcf = acf[lag];
          bestLag = lag;
        }
      }
    }

    if (bestLag <= 0 || bestAcf < 0.42) continue;

    // 抛物线亚帧插值求更精确的颤音速率
    let refinedLag = bestLag;
    if (bestLag > minLag && bestLag < maxLag) {
      const y0 = acf[bestLag - 1];
      const y1 = acf[bestLag];
      const y2 = acf[bestLag + 1];
      const pDenom = 2 * (y0 - 2 * y1 + y2);
      if (Math.abs(pDenom) > 1e-6) {
        refinedLag = bestLag + clamp((y0 - y2) / pDenom, -0.5, 0.5);
      }
    }

    const rateHz = Number((frameRate / refinedLag).toFixed(2));
    if (rateHz < 3.2 || rateHz > 8.2) continue;

    const regularityPct = Math.round(clamp(bestAcf, 0, 1) * 100);
    const rateScore =
      rateHz >= 4.5 && rateHz <= 6.5
        ? 100
        : clamp(100 - Math.min(Math.abs(rateHz - 4.5), Math.abs(rateHz - 6.5)) * 25, 30, 100);
    const depthScore =
      depthCents >= 18 && depthCents <= 50
        ? 100
        : depthCents < 18
          ? clamp(100 - (18 - depthCents) * 4, 35, 100)
          : clamp(100 - (depthCents - 50) * 1.8, 35, 100);
    const regScore = clamp(bestAcf * 115, 25, 100);
    const score = Math.round(0.35 * rateScore + 0.30 * depthScore + 0.35 * regScore);

    const midMatch = matches[Math.floor(matches.length / 2)];
    instances.push({
      startSec: Number(frames[seg.startIdx].tSec.toFixed(2)),
      endSec: Number(frames[seg.endIdx].tSec.toFixed(2)),
      holeLabel: midMatch?.holeLabel ?? '?',
      noteName: midMatch?.noteName ?? midiToNoteName(Math.round(meanMidi)),
      rateHz,
      depthCents,
      regularityPct,
      score,
      centsCurve: downsampleCurve(detrended, 48),
    });
  }

  if (instances.length === 0) {
    return {
      score: sustainedSegments.length > 0 ? 55 : 0,
      detectedCount: 0,
      sustainedCount: sustainedSegments.length,
      avgRateHz: null,
      avgDepthCents: null,
      regularityPct: 0,
      instances: [],
    };
  }

  const avgRateHz = Number(
    (instances.reduce((s, it) => s + it.rateHz, 0) / instances.length).toFixed(2)
  );
  const avgDepthCents = Number(
    (instances.reduce((s, it) => s + it.depthCents, 0) / instances.length).toFixed(1)
  );
  const regularityPct = Math.round(
    instances.reduce((s, it) => s + it.regularityPct, 0) / instances.length
  );
  const score = Math.round(instances.reduce((s, it) => s + it.score, 0) / instances.length);

  return {
    score,
    detectedCount: instances.length,
    sustainedCount: sustainedSegments.length,
    avgRateHz,
    avgDepthCents,
    regularityPct,
    instances,
  };
}

function analyzeBends(frames: FineFrame[], hopSec: number): BendMetrics {
  const instances: BendInstance[] = [];
  let i = 0;

  while (i < frames.length) {
    const m = frames[i].match;
    if (!m || (m.action !== 'draw_bend' && m.action !== 'blow_bend')) {
      i++;
      continue;
    }

    const targetHole = m.hole;
    const targetMidi = m.targetMidi;
    const targetAction = m.action;
    const runStart = i;
    let runEnd = i;
    let gapFrames = 0;

    for (let j = i + 1; j < frames.length; j++) {
      const jm = frames[j].match;
      if (jm && jm.hole === targetHole && jm.targetMidi === targetMidi && jm.action === targetAction) {
        runEnd = j;
        gapFrames = 0;
      } else if (!frames[j].midiFloat && gapFrames < 2) {
        gapFrames++;
      } else {
        break;
      }
    }

    const bendFramesCount = runEnd - runStart + 1;
    if (bendFramesCount >= 10) {
      // 向上回溯最多 0.32s 查找由本音滑入压音的起音段
      const maxLookback = Math.round(0.32 / Math.max(1e-4, hopSec));
      let entryStart = runStart;
      for (let b = runStart - 1; b >= Math.max(0, runStart - maxLookback); b--) {
        const bf = frames[b];
        if (bf.midiFloat === null) break;
        if (runStart - b > 1 && frames[b + 1].tSec - bf.tSec > 0.03) break;
        if (bf.midiFloat > targetMidi + 0.18 && bf.midiFloat <= targetMidi + 2.4) {
          entryStart = b;
        } else {
          break;
        }
      }

      const relCents: number[] = [];
      for (let k = entryStart; k <= runEnd; k++) {
        const mf = frames[k].midiFloat;
        if (mf !== null) {
          relCents.push((mf - targetMidi) * 100);
        }
      }

      if (relCents.length >= 8) {
        // 锁定耗时：从滑入开始到连续 3 帧稳定进入 ±22 cents 区间
        let lockIdx = relCents.length - 1;
        for (let k = 0; k <= relCents.length - 3; k++) {
          if (
            Math.abs(relCents[k]) <= 22 &&
            Math.abs(relCents[k + 1]) <= 25 &&
            Math.abs(relCents[k + 2]) <= 25
          ) {
            lockIdx = k;
            break;
          }
        }
        const lockTimeMs = Math.round(lockIdx * hopSec * 1000);
        const overshootCents = Math.round(Math.max(0, -Math.min(...relCents)));

        const holdEnd = Math.max(lockIdx + 3, relCents.length - 3);
        const holdSlice = relCents.slice(lockIdx, holdEnd);
        const holdMean =
          holdSlice.reduce((a, b) => a + b, 0) / Math.max(1, holdSlice.length);
        const holdVar =
          holdSlice.reduce((a, b) => a + (b - holdMean) * (b - holdMean), 0) /
          Math.max(1, holdSlice.length);
        const holdStabilityCents = Number(Math.sqrt(holdVar).toFixed(1));
        const avgCentsOffset = Math.round(holdMean);

        const lockScore = lockTimeMs <= 110 ? 100 : clamp(100 - (lockTimeMs - 110) * 0.25, 30, 100);
        const overScore =
          overshootCents <= 15 ? 100 : clamp(100 - (overshootCents - 15) * 1.4, 25, 100);
        const holdScore =
          holdStabilityCents <= 12
            ? 100
            : clamp(100 - (holdStabilityCents - 12) * 2.2, 25, 100);
        const accScore =
          Math.abs(avgCentsOffset) <= 12
            ? 100
            : clamp(100 - (Math.abs(avgCentsOffset) - 12) * 1.8, 25, 100);

        const score = Math.round(
          0.25 * lockScore + 0.25 * overScore + 0.25 * holdScore + 0.25 * accScore
        );

        instances.push({
          startSec: Number(frames[entryStart].tSec.toFixed(2)),
          endSec: Number(frames[runEnd].tSec.toFixed(2)),
          hole: targetHole,
          holeLabel: m.holeLabel,
          action: targetAction,
          noteName: m.noteName,
          targetMidi,
          lockTimeMs,
          overshootCents,
          holdStabilityCents,
          avgCentsOffset,
          score,
          curveCents: downsampleCurve(relCents, 48),
        });
      }
    }

    i = runEnd + 1;
  }

  if (instances.length === 0) {
    return {
      score: 0,
      detectedCount: 0,
      avgLockTimeMs: null,
      avgOvershootCents: null,
      avgHoldStabilityCents: null,
      avgAccuracyCents: null,
      instances: [],
    };
  }

  const n = instances.length;
  return {
    score: Math.round(instances.reduce((s, b) => s + b.score, 0) / n),
    detectedCount: n,
    avgLockTimeMs: Math.round(instances.reduce((s, b) => s + b.lockTimeMs, 0) / n),
    avgOvershootCents: Math.round(instances.reduce((s, b) => s + b.overshootCents, 0) / n),
    avgHoldStabilityCents: Number(
      (instances.reduce((s, b) => s + b.holdStabilityCents, 0) / n).toFixed(1)
    ),
    avgAccuracyCents: Math.round(
      instances.reduce((s, b) => s + Math.abs(b.avgCentsOffset), 0) / n
    ),
    instances,
  };
}

function analyzeArticulation(
  frames: FineFrame[],
  hopSec: number,
  rmsGate: number
): ArticulationMetrics {
  if (frames.length === 0) {
    return {
      score: 0,
      noteCount: 0,
      avgAttackMs: 0,
      crispAttackPct: 0,
      separationPct: 0,
      airLeakPct: 0,
      muddySpots: [],
    };
  }

  // 分割音符起止索引（间隙、音高切换、或同音吐音包络谷值回升）
  interface SegIdx {
    startIdx: number;
    endIdx: number;
    peakRms: number;
    holeLabel: string;
  }
  const segs: SegIdx[] = [];
  let cur: {
    startIdx: number;
    lastIdx: number;
    midi: number;
    peakRms: number;
    dipSeen: boolean;
    minRms: number;
    holeLabel: string;
  } | null = null;

  const commitCur = () => {
    if (!cur) return;
    const dur = frames[cur.lastIdx].tSec - frames[cur.startIdx].tSec;
    if (dur >= 0.07 || cur.lastIdx - cur.startIdx >= 6) {
      segs.push({
        startIdx: cur.startIdx,
        endIdx: cur.lastIdx,
        peakRms: cur.peakRms,
        holeLabel: cur.holeLabel,
      });
    }
    cur = null;
  };

  for (let i = 0; i < frames.length; i++) {
    const fr = frames[i];
    if (fr.midiFloat === null) {
      if (cur) {
        if (fr.tSec - frames[cur.lastIdx].tSec > 0.045) {
          commitCur();
        } else if (fr.rms < 0.5 * cur.peakRms) {
          cur.dipSeen = true;
          cur.minRms = Math.min(cur.minRms, fr.rms);
        }
      }
      continue;
    }

    const rounded = Math.round(fr.midiFloat);
    const holeLabel = fr.match?.holeLabel ?? '?';

    if (!cur) {
      cur = {
        startIdx: i,
        lastIdx: i,
        midi: rounded,
        peakRms: fr.rms,
        dipSeen: false,
        minRms: fr.rms,
        holeLabel,
      };
      continue;
    }

    if (Math.abs(rounded - cur.midi) >= 1) {
      const nextRounded =
        frames[i + 1]?.midiFloat !== null && frames[i + 1]?.midiFloat !== undefined
          ? Math.round(frames[i + 1].midiFloat!)
          : null;
      if (nextRounded === rounded) {
        commitCur();
        cur = {
          startIdx: i,
          lastIdx: i,
          midi: rounded,
          peakRms: fr.rms,
          dipSeen: false,
          minRms: fr.rms,
          holeLabel,
        };
      }
      continue;
    }

    const ageSec = fr.tSec - frames[cur.startIdx].tSec;
    if (ageSec >= 0.08 && cur.dipSeen && fr.rms >= Math.max(rmsGate * 1.4, cur.minRms * 1.75)) {
      commitCur();
      cur = {
        startIdx: i,
        lastIdx: i,
        midi: rounded,
        peakRms: fr.rms,
        dipSeen: false,
        minRms: fr.rms,
        holeLabel,
      };
    } else {
      cur.lastIdx = i;
      if (fr.rms > cur.peakRms) cur.peakRms = fr.rms;
      else if (fr.rms < 0.5 * cur.peakRms) {
        cur.dipSeen = true;
        cur.minRms = Math.min(cur.minRms, fr.rms);
      }
    }
  }
  commitCur();

  if (segs.length === 0) {
    return {
      score: 0,
      noteCount: 0,
      avgAttackMs: 0,
      crispAttackPct: 0,
      separationPct: 0,
      airLeakPct: 0,
      muddySpots: [],
    };
  }

  const hopMs = hopSec * 1000;
  const attacksMs: number[] = [];
  const muddySpots: MuddyArticulationSpot[] = [];

  for (const s of segs) {
    const lookStart = Math.max(0, s.startIdx - 4);
    const lookEnd = Math.min(s.endIdx, s.startIdx + Math.round(0.25 / Math.max(1e-4, hopSec)));
    // 找到起始爬坡局部包络峰值
    let localPeakIdx = s.startIdx;
    let localPeak = frames[s.startIdx].rms;
    for (let k = s.startIdx; k <= lookEnd; k++) {
      if (frames[k].rms >= localPeak) {
        localPeak = frames[k].rms;
        localPeakIdx = k;
      } else if (k > s.startIdx + 3 && frames[k].rms < localPeak * 0.88) {
        break;
      }
    }

    let idx15 = lookStart;
    for (let k = localPeakIdx; k >= lookStart; k--) {
      if (frames[k].rms <= localPeak * 0.2) {
        idx15 = k;
        break;
      }
    }
    let idx85 = localPeakIdx;
    for (let k = idx15; k <= localPeakIdx; k++) {
      if (frames[k].rms >= localPeak * 0.85) {
        idx85 = k;
        break;
      }
    }

    const attackMs = Math.round(Math.max(10, (idx85 - idx15) * hopMs));
    attacksMs.push(attackMs);
    if (attackMs > 75) {
      muddySpots.push({
        startSec: Number(frames[s.startIdx].tSec.toFixed(2)),
        endSec: Number(frames[s.endIdx].tSec.toFixed(2)),
        attackMs,
        holeLabel: s.holeLabel,
      });
    }
  }

  // 计算相邻音符间隙分界清晰度
  const sepScores: number[] = [];
  for (let idx = 0; idx < segs.length - 1; idx++) {
    const a = segs[idx];
    const b = segs[idx + 1];
    const gapSec = frames[b.startIdx].tSec - frames[a.endIdx].tSec;
    if (gapSec > 0.25) continue;
    let trough = Infinity;
    for (let k = Math.max(a.startIdx, a.endIdx - 2); k <= Math.min(b.endIdx, b.startIdx + 2); k++) {
      if (frames[k].rms < trough) trough = frames[k].rms;
    }
    const refPeak = Math.max(1e-5, Math.min(a.peakRms, b.peakRms));
    const sep = clamp(1 - trough / refPeak, 0, 1);
    sepScores.push(sep * 100);
  }

  let activeBreathFrames = 0;
  let leakyFrames = 0;
  for (const fr of frames) {
    if (fr.rms >= rmsGate * 0.8) {
      activeBreathFrames++;
      if (fr.confidence < 0.45) {
        leakyFrames++;
      }
    }
  }

  const avgAttackMs = Math.round(attacksMs.reduce((a, b) => a + b, 0) / attacksMs.length);
  const crispCount = attacksMs.filter((ms) => ms <= 55).length;
  const crispAttackPct = Math.round((crispCount / attacksMs.length) * 100);
  const separationPct =
    sepScores.length > 0
      ? Math.round(sepScores.reduce((a, b) => a + b, 0) / sepScores.length)
      : 82;
  const airLeakPct =
    activeBreathFrames > 0 ? Number(((leakyFrames / activeBreathFrames) * 100).toFixed(1)) : 0;

  const attackScore = avgAttackMs <= 45 ? 100 : clamp(100 - (avgAttackMs - 45) * 0.85, 25, 100);
  const leakScore = clamp(100 - airLeakPct * 2.2, 30, 100);
  const score = Math.round(0.45 * attackScore + 0.35 * separationPct + 0.20 * leakScore);

  return {
    score,
    noteCount: segs.length,
    avgAttackMs,
    crispAttackPct,
    separationPct,
    airLeakPct,
    muddySpots,
  };
}

interface ChromaticNoteSegment {
  startIdx: number;
  endIdx: number;
  startSec: number;
  endSec: number;
  hole: number;
  holeLabel: string;
  action: BreathAction;
  noteName: string;
  targetMidi: number;
  avgAbsCents: number;
  avgSignedCents: number;
  slideGlitchMs: number;
  slideSlipCents: number;
}

function buildChromaticNoteSegments(frames: FineFrame[], hopSec: number): ChromaticNoteSegment[] {
  const segs: ChromaticNoteSegment[] = [];
  let i = 0;
  while (i < frames.length) {
    const m = frames[i].match;
    if (!m) {
      i++;
      continue;
    }
    const anchorMidi = m.targetMidi;
    const anchorHole = m.hole;
    const anchorAction = m.action;
    let endIdx = i;
    let gap = 0;
    for (let j = i + 1; j < frames.length; j++) {
      const jm = frames[j].match;
      if (jm && jm.targetMidi === anchorMidi && jm.hole === anchorHole && jm.action === anchorAction) {
        endIdx = j;
        gap = 0;
      } else if (!jm && gap < 2) {
        gap++;
      } else {
        break;
      }
    }
    if (endIdx - i + 1 >= 3) {
      const durFrames = endIdx - i + 1;
      const entryFrames = Math.min(durFrames, Math.max(2, Math.round(0.06 / Math.max(0.004, hopSec))));
      let absSum = 0;
      let signedSum = 0;
      let cnt = 0;
      let glitchFrames = 0;
      let slipSum = 0;
      let slipCnt = 0;
      for (let k = i; k <= endIdx; k++) {
        const km = frames[k].match;
        if (!km) continue;
        absSum += Math.abs(km.centsOffset);
        signedSum += km.centsOffset;
        cnt++;
        if (k < i + entryFrames) {
          const entryAbs = Math.abs(km.centsOffset);
          slipSum += entryAbs;
          slipCnt++;
          if (entryAbs > 24) glitchFrames++;
        }
      }
      if (cnt > 0) {
        segs.push({
          startIdx: i,
          endIdx,
          startSec: Number(frames[i].tSec.toFixed(2)),
          endSec: Number(frames[endIdx].tSec.toFixed(2)),
          hole: anchorHole,
          holeLabel: m.holeLabel,
          action: anchorAction,
          noteName: m.noteName,
          targetMidi: anchorMidi,
          avgAbsCents: Number((absSum / cnt).toFixed(1)),
          avgSignedCents: Number((signedSum / cnt).toFixed(1)),
          slideGlitchMs: Math.round(glitchFrames * hopSec * 1000),
          slideSlipCents: slipCnt > 0 ? Number((slipSum / slipCnt).toFixed(1)) : 0,
        });
      }
    }
    i = endIdx + 1;
  }
  return segs;
}

function analyzeChromaticMetrics(
  frames: FineFrame[],
  hopSec: number,
  vibratoScore: number,
  highlights: TechniqueSpot[],
  weakHoleMap: Map<string, HoleDiagnosticStat>,
): ChromaticTechniqueMetrics {
  const segs = buildChromaticNoteSegments(frames, hopSec);

  // 1. 推杆干净度：滑音偏移与起音毛刺时长
  const slideSegs = segs.filter(
    (s) => s.action === 'slide_blow' || s.action === 'slide_draw',
  );
  let avgSlideGlitchMs: number | null = null;
  let avgSlideSlipCents: number | null = null;
  let slideCleanlinessScore = 80;
  if (slideSegs.length > 0) {
    avgSlideGlitchMs = Math.round(
      slideSegs.reduce((acc, s) => acc + s.slideGlitchMs, 0) / slideSegs.length,
    );
    avgSlideSlipCents = Number(
      (slideSegs.reduce((acc, s) => acc + s.slideSlipCents, 0) / slideSegs.length).toFixed(1),
    );
    slideCleanlinessScore = Math.round(
      clamp(100 - avgSlideGlitchMs * 0.45 - Math.max(0, avgSlideSlipCents - 8) * 1.1, 30, 99),
    );

    for (const s of slideSegs) {
      if (s.slideSlipCents > 18 || s.slideGlitchMs > 30 || s.avgAbsCents > 16) {
        const key = `${s.holeLabel}_${s.action}`;
        const prev = weakHoleMap.get(key);
        if (!prev || s.avgAbsCents > prev.avgAbsCents) {
          weakHoleMap.set(key, {
            key,
            label: `${s.holeLabel} 孔推杆${s.action === 'slide_draw' ? '吸' : '吹'} (${s.noteName})`,
            frames: Math.max(8, s.endIdx - s.startIdx + 1),
            avgCents: s.avgSignedCents,
            avgAbsCents: s.avgAbsCents,
            inTunePct: clamp(Math.round(100 - s.avgAbsCents * 2.2), 20, 95),
          });
        }
        highlights.push({
          id: `spot-slide-${highlights.length + 1}`,
          category: 'slide',
          severity: s.slideSlipCents > 28 || s.slideGlitchMs > 45 ? 'issue' : 'warn',
          title: `${s.holeLabel} 孔推杆起音滑移 (${s.slideSlipCents}c / ${s.slideGlitchMs}ms)`,
          detail: `建议先按到位再送气，避免半音推键过渡期漏气或音高漂移（${s.noteName}）`,
          startSec: s.startSec,
          endSec: s.endSec,
          holeLabel: s.holeLabel,
        });
      }
    }
  }

  // 2. 3/7 孔及同音 C 重复音换气平顺度
  const breathGapsMs: number[] = [];
  const isBreathChange = (a: BreathAction, b: BreathAction) => {
    const aDraw = a === 'draw' || a === 'slide_draw';
    const bDraw = b === 'draw' || b === 'slide_draw';
    return aDraw !== bDraw;
  };
  for (let idx = 1; idx < segs.length; idx++) {
    const prev = segs[idx - 1];
    const curr = segs[idx];
    const involvesKeyHole =
      [3, 4, 5, 7, 8, 9].includes(prev.hole) ||
      [3, 4, 5, 7, 8, 9].includes(curr.hole) ||
      (prev.targetMidi % 12 === 0 && curr.targetMidi % 12 === 0);
    if (involvesKeyHole && isBreathChange(prev.action, curr.action)) {
      const gapMs = Math.max(0, Math.round((curr.startSec - prev.endSec) * 1000));
      if (gapMs <= 500) breathGapsMs.push(gapMs);
    }
  }
  const avgBreathGapMs =
    breathGapsMs.length > 0
      ? Math.round(breathGapsMs.reduce((a, b) => a + b, 0) / breathGapsMs.length)
      : null;
  const repeatHoleBreathScore =
    avgBreathGapMs !== null
      ? Math.round(clamp(100 - Math.max(0, avgBreathGapMs - 55) * 0.35, 38, 99))
      : 82;

  // 3. 八度大跳准确度
  const octaveErrors: number[] = [];
  for (let idx = 1; idx < segs.length; idx++) {
    const prev = segs[idx - 1];
    const curr = segs[idx];
    if (Math.abs(curr.targetMidi - prev.targetMidi) >= 10) {
      octaveErrors.push(curr.avgAbsCents);
    }
  }
  const avgOctaveErrorCents =
    octaveErrors.length > 0
      ? Number((octaveErrors.reduce((a, b) => a + b, 0) / octaveErrors.length).toFixed(1))
      : null;
  const octaveAccuracyScore =
    avgOctaveErrorCents !== null
      ? Math.round(clamp(100 - Math.max(0, avgOctaveErrorCents - 6) * 2.1, 35, 99))
      : 82;

  return {
    slideCleanlinessScore,
    slideTransitionCount: slideSegs.length,
    avgSlideGlitchMs,
    avgSlideSlipCents,
    repeatHoleBreathScore,
    repeatHoleTransitionCount: breathGapsMs.length,
    avgBreathGapMs,
    octaveAccuracyScore,
    octaveLeapCount: octaveErrors.length,
    avgOctaveErrorCents,
    vibratoScore,
  };
}

/**
 * 基于离线 PCM 录音轨深度分析口琴三大（及半音阶四大）核心技巧：
 * 1) 颤音（速率、幅度与周期规整度）
 * 2) 压音（锁定耗时、过冲幅度与保持稳定度）
 * 3) 吐音与起音清晰度（起音时间、音头分离度与漏气占比）
 */
export function analyzeHarmonicaTechnique(
  samples: Float32Array,
  sampleRate: number,
  options: TechniqueCoachOptions
): TechniqueCoachReport {
  const trackName = options.trackName ?? '未命名录音轨';
  const durationSec = sampleRate > 0 ? Number((samples.length / sampleRate).toFixed(2)) : 0;

  if (!samples || samples.length < 2048 || sampleRate <= 0) {
    return {
      trackName,
      durationSec,
      harmonicaType: options.harmonicaType,
      harmonicaKey: options.harmonicaKey,
      overallScore: 0,
      grade: 'C',
      vibrato: {
        score: 0,
        detectedCount: 0,
        sustainedCount: 0,
        avgRateHz: null,
        avgDepthCents: null,
        regularityPct: 0,
        instances: [],
      },
      bend: {
        score: 0,
        detectedCount: 0,
        avgLockTimeMs: null,
        avgOvershootCents: null,
        avgHoldStabilityCents: null,
        avgAccuracyCents: null,
        instances: [],
      },
      articulation: {
        score: 0,
        noteCount: 0,
        avgAttackMs: 0,
        crispAttackPct: 0,
        separationPct: 0,
        airLeakPct: 0,
        muddySpots: [],
      },
      highlights: [],
      weakHoleStats: [],
      summary: '音轨长度过短或无有效发声，请先录制一段口琴演奏后再分析。',
    };
  }

  const { frames, hopSec, rmsGate } = extractFineFrames(samples, sampleRate, options);
  const vibrato = analyzeVibrato(frames, hopSec);
  const bend = analyzeBends(frames, hopSec);
  const articulation = analyzeArticulation(frames, hopSec, rmsGate);

  const highlights: TechniqueSpot[] = [];
  const weakHoleMap = new Map<string, HoleDiagnosticStat>();
  const isChromatic = options.harmonicaType.startsWith('chromatic');
  const chromatic = isChromatic
    ? analyzeChromaticMetrics(frames, hopSec, vibrato.score, highlights, weakHoleMap)
    : undefined;

  // 压音诊断卡片与薄弱孔归档
  for (const b of bend.instances) {
    if (b.overshootCents > 22 || b.score < 75) {
      highlights.push({
        id: `spot-bend-${highlights.length + 1}`,
        category: 'bend',
        severity: b.score < 62 || b.overshootCents > 35 ? 'issue' : 'warn',
        title: `${b.holeLabel} 孔压音${b.overshootCents > 22 ? `过冲 ${b.overshootCents}c` : `锁定较慢 (${b.lockTimeMs}ms)`}`,
        detail: `目标 ${b.noteName} · 平均偏差 ${b.avgCentsOffset >= 0 ? '+' : ''}${b.avgCentsOffset}c，保持抖动 ±${b.holdStabilityCents}c`,
        startSec: b.startSec,
        endSec: b.endSec,
        holeLabel: b.holeLabel,
      });
    } else if (b.score >= 86) {
      highlights.push({
        id: `spot-bend-good-${highlights.length + 1}`,
        category: 'bend',
        severity: 'good',
        title: `${b.holeLabel} 孔压音落点精准 (${b.score}分)`,
        detail: `${b.lockTimeMs}ms 快速锁准 ${b.noteName}，抖动仅 ±${b.holdStabilityCents}c`,
        startSec: b.startSec,
        endSec: b.endSec,
        holeLabel: b.holeLabel,
      });
    }

    if (b.score < 78 || Math.abs(b.avgCentsOffset) > 15) {
      const key = `${b.holeLabel}_${b.action}`;
      const existing = weakHoleMap.get(key);
      const absC = Math.abs(b.avgCentsOffset);
      if (!existing || b.score < 75) {
        weakHoleMap.set(key, {
          key,
          label: `${b.holeLabel} 孔压音 (${b.noteName})`,
          frames: 10,
          avgCents: b.avgCentsOffset,
          avgAbsCents: absC,
          inTunePct: clamp(Math.round(100 - absC * 2.2), 20, 95),
        });
      }
    }
  }

  // 颤音诊断卡片
  for (const v of vibrato.instances) {
    if (v.rateHz < 4.2 || v.rateHz > 6.8 || v.depthCents < 15 || v.regularityPct < 60) {
      highlights.push({
        id: `spot-vib-${highlights.length + 1}`,
        category: 'vibrato',
        severity: v.score < 65 ? 'issue' : 'warn',
        title: `${v.holeLabel} 孔颤音${v.rateHz < 4.2 ? '速率偏慢' : v.rateHz > 6.8 ? '速率偏急' : '周期不够稳'} (${v.rateHz}Hz)`,
        detail: `幅度 ±${v.depthCents}c · 周期规整度 ${v.regularityPct}%（建议保持 4.5–6.5Hz）`,
        startSec: v.startSec,
        endSec: v.endSec,
        holeLabel: v.holeLabel,
      });
    } else if (v.score >= 84) {
      highlights.push({
        id: `spot-vib-good-${highlights.length + 1}`,
        category: 'vibrato',
        severity: 'good',
        title: `${v.holeLabel} 孔均匀颤音 (${v.rateHz}Hz · ${v.score}分)`,
        detail: `幅度 ±${v.depthCents}c，规整度 ${v.regularityPct}%`,
        startSec: v.startSec,
        endSec: v.endSec,
        holeLabel: v.holeLabel,
      });
    }
  }

  // 吐音起音含糊点
  for (const spot of articulation.muddySpots.slice(0, 3)) {
    highlights.push({
      id: `spot-art-${highlights.length + 1}`,
      category: 'articulation',
      severity: spot.attackMs > 100 ? 'issue' : 'warn',
      title: `${spot.holeLabel} 孔音头起音偏慢 (${spot.attackMs}ms)`,
      detail: '音头气息上升偏缓，建议配合轻吐音“Ta / Tu”让起音更干脆利落',
      startSec: spot.startSec,
      endSec: spot.endSec,
      holeLabel: spot.holeLabel,
    });
  }

  // 问题优先排序，最多保留 6 条可重听片段
  const severityRank: Record<TechniqueSpot['severity'], number> = { issue: 0, warn: 1, good: 2 };
  highlights.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
  const topHighlights = highlights.slice(0, 6);

  // 动态按实际观测到的技巧维度加权汇总分
  let overallScore = 0;
  if (articulation.noteCount > 0) {
    const hasBend = bend.detectedCount > 0;
    const hasVib = vibrato.detectedCount > 0;
    if (chromatic) {
      overallScore = Math.round(
        0.3 * chromatic.slideCleanlinessScore +
          0.25 * chromatic.repeatHoleBreathScore +
          0.25 * chromatic.octaveAccuracyScore +
          0.2 * (hasVib ? vibrato.score : articulation.score),
      );
    } else if (hasBend && hasVib) {
      overallScore = Math.round(0.35 * bend.score + 0.30 * vibrato.score + 0.35 * articulation.score);
    } else if (hasBend) {
      overallScore = Math.round(0.50 * bend.score + 0.50 * articulation.score);
    } else if (hasVib) {
      overallScore = Math.round(0.45 * vibrato.score + 0.55 * articulation.score);
    } else {
      overallScore = articulation.score;
    }
  }

  const grade: TechniqueCoachReport['grade'] =
    overallScore >= 88 ? 'S' : overallScore >= 75 ? 'A' : overallScore >= 60 ? 'B' : 'C';

  const summaryParts: string[] = [`识别 ${articulation.noteCount} 个音符`];
  if (chromatic) {
    summaryParts.push(
      `推杆 ${chromatic.slideCleanlinessScore}分 · 换气 ${chromatic.repeatHoleBreathScore}分 · 八度 ${chromatic.octaveAccuracyScore}分`,
    );
  }
  if (vibrato.detectedCount > 0) {
    summaryParts.push(`颤音 ${vibrato.avgRateHz}Hz / ±${vibrato.avgDepthCents}c`);
  }
  if (bend.detectedCount > 0) {
    summaryParts.push(`压音 ${bend.detectedCount} 处（均值锁定 ${bend.avgLockTimeMs}ms）`);
  }
  summaryParts.push(`平均起音 ${articulation.avgAttackMs}ms`);

  return {
    trackName,
    durationSec,
    harmonicaType: options.harmonicaType,
    harmonicaKey: options.harmonicaKey,
    overallScore,
    grade,
    vibrato,
    bend,
    articulation,
    highlights: topHighlights,
    weakHoleStats: Array.from(weakHoleMap.values()),
    chromatic,
    summary: summaryParts.join(' · '),
  };
}
