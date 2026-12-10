import { BackingBeatGrid, analyzeBackingBeatGrid } from './beatGridAnalyzer';
import {
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  getHarmonicaLayout,
  hzToMidiFloat,
  mapMidiToHarmonicaTarget,
  midiToHz,
  midiToNoteName,
} from './harmonicaMap';
import { DetectedKeyResult, detectKeyFromChroma } from './keyDetector';
import {
  IntonationSummary,
  QuantizeGrid,
  TranscribedNoteEvent,
  computeIntonationSummary,
  formatBdCode,
  formatJianpuToken,
} from './liveTabTranscriber';
import { estimateBpmFromPcm } from './metronomePresets';
import { detectPitchYin } from './pitchYin';

export interface PitchContourFrame {
  tSec: number;
  freqHz: number | null;
  midiFloat: number | null;
  midiRounded: number | null;
  cents: number;
  confidence: number;
  rms: number;
}

export interface AudioToJianpuOptions {
  harmonicaType: HarmonicaType;
  harmonicaKey: HarmonicaKey;
  diatonicTuning?: DiatonicTuning;
  chromaticTuning?: ChromaticTuning;
  customHolesC?: HarmonicaHole[];
  a4Hz?: number;
  fallbackBpm?: number;
  beatsPerBar?: number;
  beatGrid?: BackingBeatGrid | null;
  quantizeGrid?: QuantizeGrid;
  autoDetectKey?: boolean;
  includeRests?: boolean;
  minNoteSec?: number;
  maxGapSec?: number;
}

export interface AudioToJianpuResult {
  events: TranscribedNoteEvent[];
  rawEvents: TranscribedNoteEvent[];
  notation: string;
  displayNotation: string;
  effectiveKey: HarmonicaKey;
  detectedKey: DetectedKeyResult | null;
  bpm: number;
  firstBeatSec: number;
  beatsPerBar: number;
  usedBeatGrid: boolean;
  summary: IntonationSummary;
  durationSec: number;
}

/**
 * 盒式均值降采样至约 16kHz，降低 YIN 计算开销同时无相位失真。
 */
export function downsampleMonoForPitch(
  samples: Float32Array,
  sampleRate: number,
  targetRate = 16000
): { samples: Float32Array; sampleRate: number } {
  if (!samples.length || sampleRate <= 0) {
    return { samples: new Float32Array(0), sampleRate: targetRate };
  }
  const factor = Math.max(1, Math.round(sampleRate / targetRate));
  if (factor === 1) {
    return { samples, sampleRate };
  }
  const outLen = Math.floor(samples.length / factor);
  const out = new Float32Array(outLen);
  const inv = 1 / factor;
  for (let i = 0; i < outLen; i++) {
    let sum = 0;
    const base = i * factor;
    for (let k = 0; k < factor; k++) {
      sum += samples[base + k];
    }
    out[i] = sum * inv;
  }
  return { samples: out, sampleRate: sampleRate / factor };
}

function medianOfSortedSmall(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return 0.5 * (sorted[mid - 1] + sorted[mid]);
}

/**
 * 提取单声道音频的高精度 YIN 音高轨迹，并执行孤立八度跃变剔除与 5 帧中值平滑。
 */
export function extractPitchContour(
  mono: Float32Array,
  sampleRate: number,
  a4Hz = 440
): PitchContourFrame[] {
  if (!mono.length || sampleRate <= 0) return [];

  const winPow = Math.round(Math.log2(Math.max(512, sampleRate * 0.032)));
  const winSize = Math.min(2048, Math.max(512, 1 << winPow));
  if (mono.length < winSize) return [];

  const hopSize = Math.max(64, Math.round(sampleRate * 0.015));
  const frameCount = Math.floor((mono.length - winSize) / hopSize) + 1;
  if (frameCount <= 0) return [];

  // 先扫描每帧 RMS，构建自适应静音门限
  const frameRms = new Float32Array(frameCount);
  let peakRms = 0;
  for (let f = 0; f < frameCount; f++) {
    const start = f * hopSize;
    let sumSq = 0;
    for (let i = 0; i < winSize; i++) {
      const v = mono[start + i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / winSize);
    frameRms[f] = rms;
    if (rms > peakRms) peakRms = rms;
  }

  const rmsGate = Math.max(0.008, peakRms * 0.06);
  const rawFrames: PitchContourFrame[] = new Array(frameCount);
  const slice = new Float32Array(winSize);

  for (let f = 0; f < frameCount; f++) {
    const start = f * hopSize;
    const tSec = (start + winSize * 0.5) / sampleRate;
    const rms = frameRms[f];

    if (rms < rmsGate) {
      rawFrames[f] = {
        tSec,
        freqHz: null,
        midiFloat: null,
        midiRounded: null,
        cents: 0,
        confidence: 0,
        rms,
      };
      continue;
    }

    slice.set(mono.subarray(start, start + winSize));
    const yin = detectPitchYin(slice, sampleRate, 0.16);
    if (!yin || yin.frequency < 110 || yin.frequency > 3500 || yin.confidence < 0.65) {
      rawFrames[f] = {
        tSec,
        freqHz: null,
        midiFloat: null,
        midiRounded: null,
        cents: 0,
        confidence: yin?.confidence ?? 0,
        rms,
      };
      continue;
    }

    const midiFloat = hzToMidiFloat(yin.frequency, a4Hz);
    const midiRounded = Math.round(midiFloat);
    const cents = Math.round((midiFloat - midiRounded) * 100);
    rawFrames[f] = {
      tSec,
      freqHz: yin.frequency,
      midiFloat,
      midiRounded,
      cents,
      confidence: yin.confidence,
      rms,
    };
  }

  // Pass 1：抑制孤立单帧八度跳变毛刺
  const sanitizedMidi = rawFrames.map((fr) => fr.midiFloat);
  for (let i = 1; i < rawFrames.length - 1; i++) {
    const cur = sanitizedMidi[i];
    const prev = sanitizedMidi[i - 1];
    const next = sanitizedMidi[i + 1];
    if (cur === null || prev === null || next === null) continue;
    if (Math.abs(prev - next) <= 1.0 && Math.abs(cur - prev) >= 11.0) {
      sanitizedMidi[i] = 0.5 * (prev + next);
    }
  }

  // Pass 2：5 帧中值平滑（保留真实颤音中心音高，消除微小半音抖动）
  return rawFrames.map((fr, idx) => {
    if (sanitizedMidi[idx] === null) return fr;
    const winMidis: number[] = [];
    for (let k = Math.max(0, idx - 2); k <= Math.min(rawFrames.length - 1, idx + 2); k++) {
      const m = sanitizedMidi[k];
      if (m !== null) winMidis.push(m);
    }
    const smoothedMidi = winMidis.length >= 3 ? medianOfSortedSmall(winMidis) : sanitizedMidi[idx]!;
    const midiRounded = Math.round(smoothedMidi);
    const cents = Math.round((smoothedMidi - midiRounded) * 100);
    return {
      ...fr,
      freqHz: midiToHz(smoothedMidi, a4Hz),
      midiFloat: smoothedMidi,
      midiRounded,
      cents,
    };
  });
}

interface PendingAudioNote {
  startSec: number;
  lastSec: number;
  midi: number;
  centsSum: number;
  frameCount: number;
  peakRms: number;
  dipSeen: boolean;
  minRmsAfterPeak: number;
}

function getStepBeats(grid: QuantizeGrid): number {
  switch (grid) {
    case '1/4':
      return 1;
    case '1/8':
      return 0.5;
    case '1/16':
      return 0.25;
    case 'triplet':
      return 1 / 3;
    case 'raw':
      return 0.25;
  }
}

/**
 * 将转录音符事件按指定口琴调性重排孔位与简谱级数
 */
export function remapEventsToKey(
  events: TranscribedNoteEvent[],
  harmonicaType: HarmonicaType,
  nextKey: HarmonicaKey,
  diatonicTuning: DiatonicTuning = 'richter',
  chromaticTuning: ChromaticTuning = 'solo',
  customHolesC?: HarmonicaHole[]
): TranscribedNoteEvent[] {
  const layout = getHarmonicaLayout(
    harmonicaType,
    nextKey,
    diatonicTuning,
    chromaticTuning,
    customHolesC
  );
  return events.map((ev) => {
    const mapped = mapMidiToHarmonicaTarget(ev.targetMidi, layout);
    const bdCode = mapped
      ? formatBdCode({
          hole: mapped.hole,
          holeLabel: mapped.holeLabel,
          action: mapped.action,
          noteName: midiToNoteName(ev.targetMidi),
          targetMidi: ev.targetMidi,
          targetHz: midiToHz(ev.targetMidi),
          centsOffset: ev.avgCentsOffset,
        })
      : ev.bdCode;
    return {
      ...ev,
      holeLabel: mapped?.holeLabel ?? ev.holeLabel,
      bdCode,
      jianpuToken: formatJianpuToken(ev.targetMidi, nextKey, harmonicaType),
    };
  });
}

function formatBeatSuffix(token: string, beats: number): string {
  const cleanBeats = Number(beats.toFixed(2));
  if (Math.abs(cleanBeats - 1) <= 0.04) return token;
  return `${token}(${cleanBeats})`;
}

/**
 * 结合节拍网格与首拍偏移进行节奏量化，输出标准简谱（含休止符 0、延音线 - 与小节线 |）。
 */
export function formatQuantizedJianpu(
  events: TranscribedNoteEvent[],
  opts: {
    bpm: number;
    beatsPerBar?: number;
    firstBeatSec?: number;
    quantizeGrid?: QuantizeGrid;
    includeRests?: boolean;
  }
): {
  events: TranscribedNoteEvent[];
  notation: string;
  displayNotation: string;
} {
  if (events.length === 0) {
    return { events: [], notation: '', displayNotation: '' };
  }

  const safeBpm = Math.max(40, Math.min(240, opts.bpm || 100));
  const beatSec = 60 / safeBpm;
  const beatsPerBar = Math.max(2, Math.min(12, Math.round(opts.beatsPerBar ?? 4)));
  const grid = opts.quantizeGrid ?? '1/8';
  const stepBeats = getStepBeats(grid);
  const includeRests = opts.includeRests ?? true;

  // 若传入节拍网格首拍相位，保持小节内节拍对齐但不强加几十小节前奏休止符
  const firstStartSec = events[0].startSec;
  let originSec = firstStartSec;
  if (typeof opts.firstBeatSec === 'number' && Number.isFinite(opts.firstBeatSec)) {
    const rawBeatFromFirst = (firstStartSec - opts.firstBeatSec) / beatSec;
    const anchorBar = Math.floor(rawBeatFromFirst / beatsPerBar);
    originSec = opts.firstBeatSec + anchorBar * beatsPerBar * beatSec;
  }

  const quantizedIntervals: Array<{
    event: TranscribedNoteEvent;
    startBeat: number;
    durBeats: number;
  }> = [];

  let cursorBeat = 0;
  for (const ev of events) {
    const rawStartBeat = Math.max(0, (ev.startSec - originSec) / beatSec);
    const snappedStart = Math.round(rawStartBeat / stepBeats) * stepBeats;
    const qStartBeat = Number(Math.max(cursorBeat, snappedStart).toFixed(3));
    const rawDurBeats = Math.max(stepBeats, ev.durationSec / beatSec);
    const snappedDur = Math.max(stepBeats, Math.round(rawDurBeats / stepBeats) * stepBeats);
    const qDurBeats = Number(Math.min(16, snappedDur).toFixed(3));

    cursorBeat = qStartBeat + qDurBeats;
    const outEvent: TranscribedNoteEvent =
      grid === 'raw'
        ? { ...ev }
        : {
            ...ev,
            startSec: Number((originSec + qStartBeat * beatSec).toFixed(2)),
            durationSec: Number((qDurBeats * beatSec).toFixed(2)),
          };

    quantizedIntervals.push({
      event: outEvent,
      startBeat: qStartBeat,
      durBeats: qDurBeats,
    });
  }

  const canonicalTokens: string[] = [];
  const displayTokens: string[] = [];
  let beatAcc = 0;
  let timelineBeat = 0;

  const pushBarlineIfFull = () => {
    while (beatAcc >= beatsPerBar - 1e-3) {
      canonicalTokens.push('|');
      displayTokens.push('|');
      beatAcc -= beatsPerBar;
      if (beatAcc < 1e-3) beatAcc = 0;
    }
  };

  const emitRest = (gapBeats: number) => {
    let remaining = Math.round(gapBeats / stepBeats) * stepBeats;
    const minRest = Math.max(0.5, stepBeats);
    if (!includeRests || remaining < minRest - 1e-3) return;
    while (remaining >= minRest - 1e-3) {
      const roomInBar = Math.max(stepBeats, beatsPerBar - beatAcc);
      const chunk = Math.min(remaining, roomInBar, 4);
      const cleanChunk = Number(chunk.toFixed(2));
      const restTok = formatBeatSuffix('0', cleanChunk);
      canonicalTokens.push(restTok);
      displayTokens.push(restTok);
      beatAcc += cleanChunk;
      remaining = Number((remaining - cleanChunk).toFixed(3));
      pushBarlineIfFull();
    }
  };

  for (let i = 0; i < quantizedIntervals.length; i++) {
    const item = quantizedIntervals[i];
    const gap = item.startBeat - timelineBeat;
    // 首音前若在首小节第一拍之后有半拍以上留白，或音符之间有明显休止间隙，补入休止符 0
    if ((i === 0 ? gap >= 0.5 : gap >= Math.max(0.5, stepBeats)) && includeRests) {
      emitRest(gap);
    }

    const durClean = Number(item.durBeats.toFixed(2));
    canonicalTokens.push(formatBeatSuffix(item.event.jianpuToken, durClean));

    const roundedInt = Math.round(durClean);
    if (roundedInt >= 2 && roundedInt <= 6 && Math.abs(durClean - roundedInt) < 0.05) {
      displayTokens.push(item.event.jianpuToken);
      for (let d = 1; d < roundedInt; d++) {
        displayTokens.push('-');
      }
    } else {
      displayTokens.push(formatBeatSuffix(item.event.jianpuToken, durClean));
    }

    beatAcc += durClean;
    timelineBeat = item.startBeat + durClean;
    pushBarlineIfFull();
  }

  const trimBar = (arr: string[]) => arr.join(' ').replace(/\s+\|\s*$/, '').trim();
  return {
    events: quantizedIntervals.map((q) => q.event),
    notation: trimBar(canonicalTokens),
    displayNotation: trimBar(displayTokens),
  };
}

/**
 * 离线音频自动转简谱核心管线：
 * 1) 降采样与 YIN 音高轨迹提取 + 5 帧中值平滑
 * 2) 能量回落再起音检测（精准切分同音重复吹奏）+ 短毛刺清理
 * 3) 按时值加权推算调性 + 关联节拍网格量化输出休止符/延音线/小节线
 */
export function transcribeAudioBufferToJianpu(
  samples: Float32Array,
  sampleRate: number,
  options: AudioToJianpuOptions
): AudioToJianpuResult {
  const durationSec = sampleRate > 0 ? samples.length / sampleRate : 0;
  const fallbackBpm = Math.max(40, Math.min(220, options.fallbackBpm ?? 100));
  const beatsPerBar = Math.max(2, Math.min(12, Math.round(options.beatsPerBar ?? 4)));
  const minNoteSec = Math.max(0.04, options.minNoteSec ?? 0.075);
  const maxGapSec = Math.max(0.03, options.maxGapSec ?? 0.06);
  const quantizeGrid = options.quantizeGrid ?? '1/8';
  const includeRests = options.includeRests ?? true;
  const a4Hz = options.a4Hz ?? 440;
  const diatonicTuning = options.diatonicTuning ?? 'richter';
  const chromaticTuning = options.chromaticTuning ?? 'solo';

  const emptyResult = (): AudioToJianpuResult => ({
    events: [],
    rawEvents: [],
    notation: '',
    displayNotation: '',
    effectiveKey: options.harmonicaKey,
    detectedKey: null,
    bpm: options.beatGrid?.bpm ?? fallbackBpm,
    firstBeatSec: options.beatGrid?.firstBeatSec ?? 0,
    beatsPerBar: options.beatGrid?.beatsPerBar ?? beatsPerBar,
    usedBeatGrid: Boolean(options.beatGrid),
    summary: computeIntonationSummary([]),
    durationSec: Number(durationSec.toFixed(2)),
  });

  if (!samples || samples.length < 1024 || sampleRate <= 0) {
    return emptyResult();
  }

  // 解析节拍网格或从独奏音频自动估算 BPM
  let usedBeatGrid = Boolean(options.beatGrid && options.beatGrid.bpm > 0);
  let bpm = options.beatGrid?.bpm ?? 0;
  let firstBeatSec: number | undefined = options.beatGrid?.firstBeatSec;
  let effectiveBeatsPerBar = options.beatGrid?.beatsPerBar ?? beatsPerBar;

  if (!usedBeatGrid) {
    const autoGrid = analyzeBackingBeatGrid(samples, sampleRate, durationSec, beatsPerBar);
    if (autoGrid && autoGrid.confidence >= 0.45) {
      bpm = autoGrid.bpm;
      firstBeatSec = autoGrid.firstBeatSec;
    } else {
      bpm = estimateBpmFromPcm(samples, sampleRate) ?? fallbackBpm;
      firstBeatSec = undefined;
    }
  }

  // 降采样与音高轨迹提取
  const ds = downsampleMonoForPitch(samples, sampleRate, 16000);
  const contour = extractPitchContour(ds.samples, ds.sampleRate, a4Hz);
  if (contour.length === 0) {
    return {
      ...emptyResult(),
      bpm,
      firstBeatSec: firstBeatSec ?? 0,
      beatsPerBar: effectiveBeatsPerBar,
      usedBeatGrid,
    };
  }

  let peakRms = 0;
  for (const fr of contour) {
    if (fr.rms > peakRms) peakRms = fr.rms;
  }
  const rmsGate = Math.max(0.008, peakRms * 0.06);
  const hopSec =
    contour.length >= 2 ? Math.max(0.01, contour[1].tSec - contour[0].tSec) : 0.015;

  // 基于音高变化 + 静音间隙 + 振幅回落再起音进行音符分段
  const rawSegments: Array<{
    startSec: number;
    durationSec: number;
    midi: number;
    avgCents: number;
  }> = [];

  let pending: PendingAudioNote | null = null;

  const commitPending = (endSec: number) => {
    if (!pending) return;
    const segDur = Math.max(0, endSec - pending.startSec);
    if (segDur >= minNoteSec || pending.frameCount >= 4) {
      rawSegments.push({
        startSec: Number(pending.startSec.toFixed(3)),
        durationSec: Number(Math.max(minNoteSec, segDur).toFixed(3)),
        midi: pending.midi,
        avgCents: Math.round(pending.centsSum / Math.max(1, pending.frameCount)),
      });
    }
    pending = null;
  };

  for (let i = 0; i < contour.length; i++) {
    const fr = contour[i];
    if (fr.midiRounded === null) {
      if (pending) {
        if (fr.tSec - pending.lastSec > maxGapSec) {
          commitPending(pending.lastSec + hopSec * 0.5);
        } else if (fr.rms < 0.48 * pending.peakRms) {
          pending.dipSeen = true;
          pending.minRmsAfterPeak = Math.min(pending.minRmsAfterPeak, fr.rms);
        }
      }
      continue;
    }

    if (!pending) {
      pending = {
        startSec: fr.tSec,
        lastSec: fr.tSec,
        midi: fr.midiRounded,
        centsSum: fr.cents,
        frameCount: 1,
        peakRms: fr.rms,
        dipSeen: false,
        minRmsAfterPeak: fr.rms,
      };
      continue;
    }

    if (fr.tSec - pending.lastSec > maxGapSec) {
      commitPending(pending.lastSec + hopSec * 0.5);
      pending = {
        startSec: fr.tSec,
        lastSec: fr.tSec,
        midi: fr.midiRounded,
        centsSum: fr.cents,
        frameCount: 1,
        peakRms: fr.rms,
        dipSeen: false,
        minRmsAfterPeak: fr.rms,
      };
      continue;
    }

    if (fr.midiRounded === pending.midi) {
      // 同音重复吐音起音检测：当前音符已持续 >= 90ms，经历过包络回落后能量重新陡增
      const curAge = fr.tSec - pending.startSec;
      if (
        curAge >= 0.09 &&
        pending.dipSeen &&
        fr.rms >= Math.max(rmsGate * 1.4, pending.minRmsAfterPeak * 1.85)
      ) {
        commitPending(fr.tSec - hopSec * 0.5);
        pending = {
          startSec: fr.tSec,
          lastSec: fr.tSec,
          midi: fr.midiRounded,
          centsSum: fr.cents,
          frameCount: 1,
          peakRms: fr.rms,
          dipSeen: false,
          minRmsAfterPeak: fr.rms,
        };
      } else {
        pending.lastSec = fr.tSec;
        pending.centsSum += fr.cents;
        pending.frameCount += 1;
        if (fr.rms > pending.peakRms) {
          pending.peakRms = fr.rms;
        } else if (fr.rms < 0.48 * pending.peakRms) {
          pending.dipSeen = true;
          pending.minRmsAfterPeak = Math.min(pending.minRmsAfterPeak, fr.rms);
        }
      }
      continue;
    }

    // 音高发生变化：需在后续 1 帧确认稳定，避免 1 帧滑音过渡产生杂音符
    const nextMidi = contour[i + 1]?.midiRounded ?? null;
    if (nextMidi !== fr.midiRounded) {
      // 跳过孤立单帧过渡音
      continue;
    }

    commitPending(fr.tSec);
    pending = {
      startSec: fr.tSec,
      lastSec: fr.tSec,
      midi: fr.midiRounded,
      centsSum: fr.cents,
      frameCount: 1,
      peakRms: fr.rms,
      dipSeen: false,
      minRmsAfterPeak: fr.rms,
    };
  }

  if (pending) {
    commitPending((pending as PendingAudioNote).lastSec + hopSec * 0.5);
  }

  if (rawSegments.length === 0) {
    return {
      ...emptyResult(),
      bpm,
      firstBeatSec: firstBeatSec ?? 0,
      beatsPerBar: effectiveBeatsPerBar,
      usedBeatGrid,
    };
  }

  // 清除夹在相同音高之间的超短杂音段
  const cleanedSegments: typeof rawSegments = [];
  for (let i = 0; i < rawSegments.length; i++) {
    const cur = rawSegments[i];
    const prev = cleanedSegments[cleanedSegments.length - 1];
    const next = rawSegments[i + 1];
    if (prev && next && prev.midi === next.midi && cur.midi !== prev.midi && cur.durationSec < minNoteSec) {
      prev.durationSec = Number(
        Math.max(prev.durationSec, cur.startSec + cur.durationSec - prev.startSec).toFixed(3)
      );
      continue;
    }
    cleanedSegments.push({ ...cur });
  }

  // 时值加权色度统计自动测调
  const chroma = new Array<number>(12).fill(0);
  for (const seg of cleanedSegments) {
    chroma[((seg.midi % 12) + 12) % 12] += seg.durationSec;
  }
  const detectedKey = detectKeyFromChroma(chroma);
  const effectiveKey: HarmonicaKey =
    options.autoDetectKey && detectedKey && detectedKey.confidence >= 0.45
      ? detectedKey.recommendedPos1Key
      : options.harmonicaKey;

  const layout = getHarmonicaLayout(
    options.harmonicaType,
    effectiveKey,
    diatonicTuning,
    chromaticTuning,
    options.customHolesC
  );

  const rawEvents: TranscribedNoteEvent[] = cleanedSegments.map((seg, idx) => {
    const mapped = mapMidiToHarmonicaTarget(seg.midi, layout);
    const bdCode = mapped
      ? formatBdCode({
          hole: mapped.hole,
          holeLabel: mapped.holeLabel,
          action: mapped.action,
          noteName: midiToNoteName(seg.midi),
          targetMidi: seg.midi,
          targetHz: midiToHz(seg.midi, a4Hz),
          centsOffset: seg.avgCents,
        })
      : `${midiToNoteName(seg.midi)}`;
    return {
      id: `ax-${idx + 1}`,
      startSec: Number(seg.startSec.toFixed(2)),
      durationSec: Number(seg.durationSec.toFixed(2)),
      holeLabel: mapped?.holeLabel ?? '?',
      bdCode,
      noteName: midiToNoteName(seg.midi),
      targetMidi: seg.midi,
      avgCentsOffset: seg.avgCents,
      jianpuToken: formatJianpuToken(seg.midi, effectiveKey, options.harmonicaType),
    };
  });

  const quantized = formatQuantizedJianpu(rawEvents, {
    bpm,
    beatsPerBar: effectiveBeatsPerBar,
    firstBeatSec: usedBeatGrid ? firstBeatSec : undefined,
    quantizeGrid,
    includeRests,
  });

  return {
    events: quantized.events,
    rawEvents,
    notation: quantized.notation,
    displayNotation: quantized.displayNotation,
    effectiveKey,
    detectedKey,
    bpm,
    firstBeatSec: firstBeatSec ?? rawEvents[0]?.startSec ?? 0,
    beatsPerBar: effectiveBeatsPerBar,
    usedBeatGrid,
    summary: computeIntonationSummary(quantized.events),
    durationSec: Number(durationSec.toFixed(2)),
  };
}
