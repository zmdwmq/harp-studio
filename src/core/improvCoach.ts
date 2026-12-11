import { HarmonicaHole, HarmonicaType } from './harmonicaMap';
import { recordPracticeSession } from './practiceStats';
import {
  JamChord,
  JamStyleId,
  chordIntervals,
  chordSymbol,
  normalizePc,
} from './jamStyles';

export type ImprovToneTier = 'chord' | 'scale' | 'avoid';
export type DiatonicPosition = 1 | 2 | 3;
export type ImprovScaleMode = 'auto_jazz' | 'blues' | 'dorian' | 'mixolydian' | 'ionian';

export interface ImprovOverlayContext {
  chord: JamChord;
  songKeyPc: number;
  isChromatic: boolean;
  diatonicPosition: DiatonicPosition;
  scaleMode: ImprovScaleMode;
  scaleLabel: string;
  chordPcs: Set<number>;
  scalePcs: Set<number>;
}

export interface ImprovHoleGuidance {
  blow: ImprovToneTier;
  draw: ImprovToneTier;
  slideBlow?: ImprovToneTier;
  slideDraw?: ImprovToneTier;
  bendTier?: ImprovToneTier;
}

export interface ImprovNoteSample {
  midi: number;
  tier: ImprovToneTier;
  onBeat: boolean;
}

export interface ImprovSessionReport {
  id: string;
  createdAt: number;
  styleId: JamStyleId;
  keyPc: number;
  bpm: number;
  harpType: HarmonicaType;
  totalNotes: number;
  chordToneRate: number;
  scaleToneRate: number;
  rhythmFitRate: number;
  rangeSpanSemitones: number;
  lowPct: number;
  midPct: number;
  highPct: number;
  score: number;
  grade: 'S' | 'A' | 'B' | 'C';
  summary: string;
}

const IMPROV_HISTORY_STORAGE_KEY = 'harpstudio_improv_history_v1';

const TIER_PRIORITY: Record<ImprovToneTier, number> = {
  chord: 3,
  scale: 2,
  avoid: 1,
};

function buildPcSet(rootPc: number, intervals: number[]): Set<number> {
  return new Set(intervals.map((iv) => normalizePc(rootPc + iv)));
}

export function getImprovPitchSets(
  chord: JamChord,
  songKeyPc: number,
  isChromatic: boolean,
  diatonicPosition: DiatonicPosition,
  scaleMode: ImprovScaleMode
): ImprovOverlayContext {
  const chordPcs = buildPcSet(chord.rootPc, chordIntervals(chord.quality));
  let scaleLabel = '';
  let scalePcs: Set<number>;

  if (scaleMode === 'dorian') {
    scaleLabel = `${chordSymbol(chord)} · Dorian`;
    scalePcs = buildPcSet(chord.rootPc, [0, 2, 3, 5, 7, 9, 10]);
  } else if (scaleMode === 'mixolydian') {
    scaleLabel = `${chordSymbol(chord)} · Mixolydian`;
    scalePcs = buildPcSet(chord.rootPc, [0, 2, 4, 5, 7, 9, 10]);
  } else if (scaleMode === 'ionian') {
    scaleLabel = `${chordSymbol(chord)} · Ionian`;
    scalePcs = buildPcSet(chord.rootPc, [0, 2, 4, 5, 7, 9, 11]);
  } else if (!isChromatic && scaleMode === 'blues') {
    if (diatonicPosition === 1) {
      scaleLabel = '一把位大调布鲁斯';
      scalePcs = buildPcSet(songKeyPc, [0, 2, 3, 4, 7, 9]);
    } else if (diatonicPosition === 3) {
      scaleLabel = '三把位小调布鲁斯';
      scalePcs = buildPcSet(songKeyPc, [0, 2, 3, 5, 6, 7, 9, 10]);
    } else {
      scaleLabel = '二把位布鲁斯 (Cross Harp)';
      scalePcs = buildPcSet(songKeyPc, [0, 3, 5, 6, 7, 10]);
    }
  } else if (scaleMode === 'blues') {
    scaleLabel = '布鲁斯六声音阶';
    scalePcs = buildPcSet(songKeyPc, [0, 3, 5, 6, 7, 10]);
  } else {
    // auto_jazz / 默认和弦级数音阶
    if (chord.quality === 'm7' || chord.quality === 'min') {
      scaleLabel = `${chordSymbol(chord)} · Dorian`;
      scalePcs = buildPcSet(chord.rootPc, [0, 2, 3, 5, 7, 9, 10]);
    } else if (chord.quality === '7') {
      scaleLabel = `${chordSymbol(chord)} · Mixolydian`;
      scalePcs = buildPcSet(chord.rootPc, [0, 2, 4, 5, 7, 9, 10]);
    } else if (chord.quality === 'm7b5') {
      scaleLabel = `${chordSymbol(chord)} · Locrian`;
      scalePcs = buildPcSet(chord.rootPc, [0, 1, 3, 5, 6, 8, 10]);
    } else if (chord.quality === 'dim') {
      scaleLabel = `${chordSymbol(chord)} · 减音阶`;
      scalePcs = buildPcSet(chord.rootPc, [0, 2, 3, 5, 6, 8, 9, 11]);
    } else {
      scaleLabel = `${chordSymbol(chord)} · Ionian`;
      scalePcs = buildPcSet(chord.rootPc, [0, 2, 4, 5, 7, 9, 11]);
    }
  }

  return {
    chord,
    songKeyPc: normalizePc(songKeyPc),
    isChromatic,
    diatonicPosition,
    scaleMode,
    scaleLabel,
    chordPcs,
    scalePcs,
  };
}

export function classifyMidiForImprov(midi: number, ctx: ImprovOverlayContext): ImprovToneTier {
  if (!Number.isFinite(midi) || midi < 0) return 'avoid';
  const pc = normalizePc(midi);
  if (ctx.chordPcs.has(pc)) return 'chord';
  if (ctx.scalePcs.has(pc)) return 'scale';
  return 'avoid';
}

export function getHoleImprovGuidance(
  hole: HarmonicaHole,
  ctx: ImprovOverlayContext
): ImprovHoleGuidance {
  const blow = classifyMidiForImprov(hole.blowMidi, ctx);
  const draw = classifyMidiForImprov(hole.drawMidi, ctx);
  const slideBlow =
    hole.slideBlowMidi !== undefined
      ? classifyMidiForImprov(hole.slideBlowMidi, ctx)
      : undefined;
  const slideDraw =
    hole.slideDrawMidi !== undefined
      ? classifyMidiForImprov(hole.slideDrawMidi, ctx)
      : undefined;

  let bendTier: ImprovToneTier | undefined;
  const bendMidis = [...(hole.drawBendMidis ?? []), ...(hole.blowBendMidis ?? [])];
  for (const bm of bendMidis) {
    const t = classifyMidiForImprov(bm, ctx);
    if (!bendTier || TIER_PRIORITY[t] > TIER_PRIORITY[bendTier]) {
      bendTier = t;
    }
  }

  return { blow, draw, slideBlow, slideDraw, bendTier };
}

/** 根据伴奏调性与把位推荐十孔口琴调性（0..11） */
export function recommendHarpKeyForPosition(
  songKeyPc: number,
  position: DiatonicPosition
): number {
  if (position === 1) return normalizePc(songKeyPc);
  if (position === 2) return normalizePc(songKeyPc - 7);
  return normalizePc(songKeyPc - 2);
}

export function scoreImprovSession(
  samples: ImprovNoteSample[],
  meta: {
    styleId: JamStyleId;
    keyPc: number;
    bpm: number;
    harpType: HarmonicaType;
  }
): ImprovSessionReport {
  const totalNotes = samples.length;
  if (totalNotes === 0) {
    return {
      id: `improv_${Date.now()}`,
      createdAt: Date.now(),
      ...meta,
      totalNotes: 0,
      chordToneRate: 0,
      scaleToneRate: 0,
      rhythmFitRate: 0,
      rangeSpanSemitones: 0,
      lowPct: 0,
      midPct: 0,
      highPct: 0,
      score: 0,
      grade: 'C',
      summary: '未采集到有效吹奏音符，建议开启麦克风并随伴奏吹奏后再结算。',
    };
  }

  let chordCount = 0;
  let inScaleCount = 0;
  let onBeatCount = 0;
  let minMidi = Infinity;
  let maxMidi = -Infinity;
  let lowCount = 0;
  let midCount = 0;
  let highCount = 0;

  for (const s of samples) {
    if (s.tier === 'chord') {
      chordCount++;
      inScaleCount++;
    } else if (s.tier === 'scale') {
      inScaleCount++;
    }
    if (s.onBeat) onBeatCount++;
    if (s.midi < minMidi) minMidi = s.midi;
    if (s.midi > maxMidi) maxMidi = s.midi;
    if (s.midi < 60) lowCount++;
    else if (s.midi < 72) midCount++;
    else highCount++;
  }

  const chordToneRate = Math.round((chordCount / totalNotes) * 100);
  const scaleToneRate = Math.round((inScaleCount / totalNotes) * 100);
  const rhythmFitRate = Math.round((onBeatCount / totalNotes) * 100);
  const rangeSpanSemitones = Number.isFinite(minMidi) ? Math.max(0, maxMidi - minMidi) : 0;

  const lowPct = Math.round((lowCount / totalNotes) * 100);
  const midPct = Math.round((midCount / totalNotes) * 100);
  const highPct = Math.max(0, 100 - lowPct - midPct);

  const rangeBonus = Math.min(100, Math.round((rangeSpanSemitones / 14) * 100));
  const rawScore =
    chordToneRate * 0.42 +
    scaleToneRate * 0.28 +
    rhythmFitRate * 0.2 +
    rangeBonus * 0.1;
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));
  const grade: 'S' | 'A' | 'B' | 'C' =
    score >= 88 ? 'S' : score >= 75 ? 'A' : score >= 60 ? 'B' : 'C';

  let summary = '';
  if (grade === 'S') {
    summary = `和弦内音落点扎实（${chordToneRate}%），律动契合，音域张弛有度。`;
  } else if (chordToneRate < 35) {
    summary = '可尝试在和弦切换第 1 拍优先咬住绿色「和弦内音」（如三音或七音）增强交代感。';
  } else if (rhythmFitRate < 55) {
    summary = '音阶选择准确，建议多结合短休止并紧扣鼓组重拍切换乐句。';
  } else if (rangeSpanSemitones < 7) {
    summary = '发挥稳健，下一步可尝试向低音或高音跨八度扩展乐句起伏。';
  } else {
    summary = `即兴连贯度良好（音阶贴合 ${scaleToneRate}%），保持和弦换拍的导音连接会更精彩。`;
  }

  return {
    id: `improv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
    ...meta,
    totalNotes,
    chordToneRate,
    scaleToneRate,
    rhythmFitRate,
    rangeSpanSemitones,
    lowPct,
    midPct,
    highPct,
    score,
    grade,
    summary,
  };
}

export function loadImprovHistory(): ImprovSessionReport[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(IMPROV_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ImprovSessionReport[]) : [];
  } catch {
    return [];
  }
}

export function saveImprovSessionReport(
  report: ImprovSessionReport
): ImprovSessionReport[] {
  const prev = loadImprovHistory();
  const next = [report, ...prev].slice(0, 20);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(IMPROV_HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  if (report.totalNotes > 0) {
    recordPracticeSession({
      source: 'improv',
      seconds: Math.max(30, Math.round(report.totalNotes * 1.5)),
      accuracyPct: report.score,
    });
  }
  return next;
}
