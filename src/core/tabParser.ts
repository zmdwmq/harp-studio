import {
  PracticeDiagnosticKind,
  PracticeDiagnosticSummary,
  diagnoseLiveFrame,
  summarizePracticeDiagnostics,
} from './practiceDiagnostics';
import {
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  HARMONICA_KEYS,
  MappedHoleTarget,
  PitchMatchResult,
  getHarmonicaLayout,
  jianpuToMidi,
  mapMidiToHarmonicaTarget,
  midiToJianpuParts,
} from './harmonicaMap';

export interface JianpuDisplayParts {
  degree: number; // 1..7
  accidental: '' | '#' | 'b';
  octaveDiff: number; // <0 低音点, 0 中音, >0 高音点
}

export interface TabNoteEvent {
  id: string;
  isRest?: boolean;
  degree: number; // 1..7 (0 表示休止符)
  accidental: '' | '#' | 'b';
  octaveDiff: number; // <0 低音点, 0 中音, >0 高音点
  fixedDo: JianpuDisplayParts; // 1=C 固定调简谱（含曲谱调性与移调）
  targetMidi: number;
  mapped: MappedHoleTarget | null;
  startBeat: number;
  durationBeats: number;
  measureIndex: number;
  lyric?: string;
  chord?: string;
  technique?: 'vibrato' | 'gliss' | 'double';
  secondaryDegree?: number;
  rawToken: string;
}

/**
 * 解析标准简谱文本并自动映射到当前口琴孔位：
 * - 中音：1 2 3 4 5 6 7
 * - 升降号：#1 #4 b3 b7（支持 ♯ / ♭）
 * - 低音点：5, 或 .5（两个低音点：5,, 或 ..5）
 * - 高音点：1' 或 ^1（两个高音点：1'' 或 ^^1）
 * - 拍数括号：1(2)、3(0.5)、4(1.5)（默认 1 拍）
 * - 休止符：0 或 R；小节线：|
 */
export function parseJianpuTab(
  notation: string,
  harmonicaType: HarmonicaType = 'diatonic10',
  harpKey: HarmonicaKey = 'C',
  diatonicTuning: DiatonicTuning = 'richter',
  chromaticTuning: ChromaticTuning = 'solo',
  customHolesC?: HarmonicaHole[],
  transposeSemitones = 0,
  songKey: HarmonicaKey = harpKey
): TabNoteEvent[] {
  const layout = getHarmonicaLayout(
    harmonicaType,
    harpKey,
    diatonicTuning,
    chromaticTuning,
    customHolesC
  );

  const tokens = notation
    .replace(/\|/g, ' | ')
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const notes: TabNoteEvent[] = [];
  let cursorBeat = 0;
  let measureIndex = 0;
  let pendingChord: string | undefined;

  for (let i = 0; i < tokens.length; i++) {
    const raw = tokens[i];
    if (raw === '|') {
      measureIndex++;
      continue;
    }
    if (raw === '-') {
      const prev = notes[notes.length - 1];
      if (prev && !prev.isRest) {
        prev.durationBeats += 1;
        cursorBeat += 1;
      }
      continue;
    }
    const chordMatch = raw.match(/^\[([A-G][#b]?(?:m|maj|min|dim|aug|sus)?[0-9]?)\]$/);
    if (chordMatch) {
      pendingChord = chordMatch[1];
      continue;
    }

    let tokenBody = raw;
    let technique: 'vibrato' | 'gliss' | 'double' | undefined;
    let secondaryDegree: number | undefined;

    if (tokenBody.endsWith('~')) {
      technique = 'vibrato';
      tokenBody = tokenBody.slice(0, -1);
    }
    if (tokenBody.startsWith('/')) {
      technique = 'gliss';
      tokenBody = tokenBody.slice(1);
    } else if (/^[1-7]\/[1-7]/.test(tokenBody)) {
      technique = 'gliss';
      tokenBody = tokenBody.slice(2);
    }
    const dblMatch = tokenBody.match(/^([1-7])\+([1-7])(.*)$/);
    if (dblMatch) {
      technique = 'double';
      secondaryDegree = Number(dblMatch[2]);
      tokenBody = `${dblMatch[1]}${dblMatch[3]}`;
    }

    const m = tokenBody.match(
      /^([.^]*)([#b♯♭]?)([0-7Rr])([,']*)(?:\(([0-9]+(?:\.[0-9]+)?)\))?(?:\[([^\]]+)\])?$/
    );
    if (!m) continue;

    const leadOct = m[1] || '';
    const accRaw = m[2] || '';
    const body = m[3];
    const trailOct = m[4] || '';
    const dur = m[5] ? Math.max(0.25, Math.min(16, Number(m[5]))) : 1;
    const lyric = m[6]?.trim() || undefined;

    if (body === '0' || body.toUpperCase() === 'R') {
      notes.push({
        id: `rest-${i}-${cursorBeat}`,
        isRest: true,
        degree: 0,
        accidental: '',
        octaveDiff: 0,
        fixedDo: { degree: 0, accidental: '', octaveDiff: 0 },
        targetMidi: 0,
        mapped: null,
        startBeat: cursorBeat,
        durationBeats: dur,
        measureIndex,
        rawToken: raw,
      });
      cursorBeat += dur;
      continue;
    }

    const degree = Number(body);
    if (!Number.isInteger(degree) || degree < 1 || degree > 7) continue;

    const accidental: '' | '#' | 'b' =
      accRaw === '#' || accRaw === '♯'
        ? '#'
        : accRaw === 'b' || accRaw === '♭'
          ? 'b'
          : '';
    const accSemi = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;

    let octaveDiff = 0;
    for (const ch of leadOct) {
      if (ch === '.') octaveDiff--;
      if (ch === '^') octaveDiff++;
    }
    for (const ch of trailOct) {
      if (ch === ',') octaveDiff--;
      if (ch === "'") octaveDiff++;
    }

    const targetMidi =
      jianpuToMidi(degree, accSemi, octaveDiff, songKey, harmonicaType) + transposeSemitones;
    const mapped = mapMidiToHarmonicaTarget(targetMidi, layout);
    const fixedParts = midiToJianpuParts(targetMidi, 'C', harmonicaType);
    const fixedAcc: '' | '#' | 'b' = fixedParts.label.startsWith('#')
      ? '#'
      : fixedParts.label.startsWith('b')
        ? 'b'
        : '';
    const fixedDeg = Number(fixedParts.label.replace(/^[#b]/, '')) || 1;

    notes.push({
      id: `j-${i}-${cursorBeat}`,
      degree,
      accidental,
      octaveDiff,
      fixedDo: {
        degree: fixedDeg,
        accidental: fixedAcc,
        octaveDiff: fixedParts.octaveDiff,
      },
      targetMidi,
      mapped,
      startBeat: cursorBeat,
      durationBeats: dur,
      measureIndex,
      lyric,
      chord: pendingChord,
      technique,
      secondaryDegree,
      rawToken: raw,
    });
    pendingChord = undefined;

    cursorBeat += dur;
  }

  return notes;
}

export function getTabTotalBeats(notes: TabNoteEvent[]): number {
  if (notes.length === 0) return 0;
  const last = notes[notes.length - 1];
  return last.startBeat + last.durationBeats;
}

const CHORD_ROOT_SEMITONES: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

/** 将和弦记号（如 C / Am / G7 / Fmaj7）转换为柔和伴奏 MIDI 音符组（C3–B4 音区） */
export function chordNameToMidiNotes(chordName: string): number[] {
  const m = chordName.match(/^([A-G][#b]?)(.*)$/);
  if (!m) return [];
  const rootOffset = CHORD_ROOT_SEMITONES[m[1]];
  if (rootOffset === undefined) return [];
  const rootMidi = 48 + rootOffset; // C3 base
  const suffix = m[2] || '';
  const isMinor = suffix.startsWith('m') && !suffix.startsWith('maj');
  const isDim = suffix.startsWith('dim');
  const third = isMinor || isDim ? 3 : 4;
  const fifth = isDim ? 6 : 7;
  const notes = [rootMidi, rootMidi + third, rootMidi + fifth];
  if (suffix.includes('maj7')) {
    notes.push(rootMidi + 11);
  } else if (suffix.includes('7')) {
    notes.push(rootMidi + 10);
  }
  return notes;
}

/** 自动寻找当前口琴可吹奏缺音最少（且优先原调/整八度/少压音）的最佳移调半音数 */
export function findBestTransposeForTab(
  notation: string,
  harmonicaType: HarmonicaType,
  harpKey: HarmonicaKey,
  diatonicTuning: DiatonicTuning = 'richter',
  chromaticTuning: ChromaticTuning = 'solo',
  customHolesC?: HarmonicaHole[],
  songKey: HarmonicaKey = harpKey
): { semitones: number; missingCount: number } {
  const candidates = [0, 12, -12, 24, -24];
  for (let s = 1; s <= 11; s++) {
    candidates.push(s, -s);
  }
  let bestSemis = 0;
  let bestScore = Number.POSITIVE_INFINITY;
  let bestMissing = 0;

  for (const semi of candidates) {
    const notes = parseJianpuTab(
      notation,
      harmonicaType,
      harpKey,
      diatonicTuning,
      chromaticTuning,
      customHolesC,
      semi,
      songKey
    );
    if (notes.length === 0) return { semitones: 0, missingCount: 0 };
    let missing = 0;
    let bends = 0;
    for (const n of notes) {
      if (n.isRest) continue;
      if (!n.mapped) missing++;
      else if (n.mapped.bendDepth > 0) bends++;
    }
    const penalty = missing * 1000 + bends * 10 + (semi === 0 ? 0 : Math.abs(semi) % 12 === 0 ? 1 : 3);
    if (penalty < bestScore) {
      bestScore = penalty;
      bestSemis = semi;
      bestMissing = missing;
    }
    if (missing === 0 && bends === 0 && semi === 0) break;
  }

  return { semitones: bestSemis, missingCount: bestMissing };
}

export function formatMappedHoleLabel(mapped: MappedHoleTarget | null): string {
  if (!mapped) return '缺音';
  switch (mapped.action) {
    case 'blow':
      return `${mapped.holeLabel}B`;
    case 'draw':
      return `${mapped.holeLabel}D`;
    case 'slide_blow':
      return `${mapped.holeLabel}B · Slide`;
    case 'slide_draw':
      return `${mapped.holeLabel}D · Slide`;
    case 'draw_bend':
      return `${mapped.holeLabel}D${"'".repeat(Math.max(1, mapped.bendDepth))}`;
    case 'blow_bend':
      return `${mapped.holeLabel}B${"'".repeat(Math.max(1, mapped.bendDepth))}`;
    case 'overblow':
      return `${mapped.holeLabel}B⚡`;
    case 'overdraw':
      return `${mapped.holeLabel}D⚡`;
  }
}

/** 从纯文本简谱中识别可选的 1=X 调号与 BPM=N 元信息 */
export function parseJianpuTextMeta(rawText: string): {
  key?: HarmonicaKey;
  bpm?: number;
  notation: string;
} {
  let detectedKey: HarmonicaKey | undefined;
  let detectedBpm: number | undefined;
  const keptLines: string[] = [];

  for (const line of rawText.split(/\r?\n/)) {
    let cleaned = line;
    const keyMatch = cleaned.match(/1\s*=\s*([A-G][#b]?)/i);
    if (keyMatch) {
      const rawKey = keyMatch[1].charAt(0).toUpperCase() + keyMatch[1].slice(1);
      const found = HARMONICA_KEYS.find((k) => k.key.toLowerCase() === rawKey.toLowerCase());
      if (found) detectedKey = found.key;
      cleaned = cleaned.replace(keyMatch[0], ' ');
    }
    const bpmMatch = cleaned.match(/BPM\s*[:=]?\s*(\d{2,3})/i);
    if (bpmMatch) {
      const val = Number(bpmMatch[1]);
      if (val >= 40 && val <= 200) detectedBpm = val;
      cleaned = cleaned.replace(bpmMatch[0], ' ');
    }
    if (cleaned.trim()) keptLines.push(cleaned.trim());
  }

  return {
    key: detectedKey,
    bpm: detectedBpm,
    notation: keptLines.join(' '),
  };
}

export function formatJianpuText(
  note: TabNoteEvent,
  mode: 'fixed' | 'movable' = 'movable'
): string {
  const parts = mode === 'fixed' ? note.fixedDo : note;
  const acc = parts.accidental === 'b' ? '♭' : parts.accidental;
  const oct =
    parts.octaveDiff > 0
      ? "'".repeat(parts.octaveDiff)
      : parts.octaveDiff < 0
        ? ','.repeat(-parts.octaveDiff)
        : '';
  return `${acc}${parts.degree}${oct}`;
}

export interface PracticeNoteDetail {
  noteIndex: number;
  note: TabNoteEvent;
  status: 'perfect' | 'good' | 'miss';
  hitRatio: number;
  avgAbsCents: number;
  avgSignedCents: number;
  /** 首帧命中相对理论拍点的偏移（负值=抢拍，正值=拖拍，null=未命中） */
  timingOffsetBeats: number | null;
}

export interface PracticePitchPoint {
  beat: number;
  targetMidi: number | null;
  actualMidi: number | null;
  isBend: boolean;
}

export interface PracticeReport {
  songTitle: string;
  totalNotes: number;
  perfectCount: number;
  goodCount: number;
  missCount: number;
  hitRatePct: number;
  avgAbsCents: number;
  totalScore: number;
  grade: 'S' | 'A' | 'B' | 'C';
  weakSpots: string[];
  diagnostics?: PracticeDiagnosticSummary[];
  details: PracticeNoteDetail[];
  pitchCurve: PracticePitchPoint[];
}

/** 判断实时识别音高是否命中目标简谱音符（供评分器与卡点等音模式共用） */
export function isPitchMatchForNote(
  note: TabNoteEvent,
  match: PitchMatchResult | null
): boolean {
  if (note.isRest || !match) return false;
  const hitByMidi = match.targetMidi === note.targetMidi;
  const hitByHole =
    note.mapped !== null &&
    match.hole === note.mapped.hole &&
    match.action === note.mapped.action;
  return (hitByMidi || hitByHole) && Math.abs(match.centsOffset) <= 45;
}

export class PracticeScorer {
  private notes: TabNoteEvent[] = [];
  private stats: {
    totalFrames: number;
    hitFrames: number;
    absCentsSum: number;
    signedCentsSum: number;
    firstHitBeat: number | null;
    diagCounts: Partial<Record<PracticeDiagnosticKind, number>>;
  }[] = [];
  private pitchSamples: PracticePitchPoint[] = [];

  reset(notes: TabNoteEvent[]): void {
    this.notes = notes;
    this.pitchSamples = [];
    this.stats = notes.map(() => ({
      totalFrames: 0,
      hitFrames: 0,
      absCentsSum: 0,
      signedCentsSum: 0,
      firstHitBeat: null,
      diagCounts: {},
    }));
  }

  recordFrame(
    currentBeat: number,
    match: PitchMatchResult | null,
    rms?: number,
    confidence?: number
  ): number {
    const activeIdx = this.notes.findIndex(
      (n) => currentBeat >= n.startBeat && currentBeat < n.startBeat + n.durationBeats
    );
    if (activeIdx < 0) return -1;

    const note = this.notes[activeIdx];
    this.pitchSamples.push({
      beat: currentBeat,
      targetMidi: note.isRest ? null : note.targetMidi,
      actualMidi: match ? Number((match.targetMidi + match.centsOffset / 100).toFixed(2)) : null,
      isBend: Boolean(note.mapped && note.mapped.bendDepth > 0),
    });

    // 检测轻微抢拍（在下一音符前 0.35 拍内提前吹出下一音）
    const nextIdx = activeIdx + 1;
    const nextNote = this.notes[nextIdx];
    if (
      nextNote &&
      !nextNote.isRest &&
      this.stats[nextIdx]?.firstHitBeat === null &&
      nextNote.startBeat - currentBeat <= 0.35 &&
      !isPitchMatchForNote(note, match) &&
      isPitchMatchForNote(nextNote, match)
    ) {
      this.stats[nextIdx].firstHitBeat = currentBeat;
    }

    if (note.isRest) return activeIdx;
    const st = this.stats[activeIdx];
    st.totalFrames++;

    if (isPitchMatchForNote(note, match)) {
      st.hitFrames++;
      st.absCentsSum += Math.abs(match!.centsOffset);
      st.signedCentsSum += match!.centsOffset;
      if (st.firstHitBeat === null) {
        st.firstHitBeat = currentBeat;
      }
    } else {
      const diag = diagnoseLiveFrame({ note, match, rms, confidence });
      if (diag) {
        st.diagCounts[diag.kind] = (st.diagCounts[diag.kind] ?? 0) + 1;
      }
    }

    return activeIdx;
  }

  /** 计算指定音符区间的综合得分与命中率（供 A-B 循环渐进加速判断使用） */
  evaluateRange(startIdx: number, endIdx: number): {
    total: number;
    hits: number;
    hitRate: number;
    score: number;
  } {
    const lo = Math.max(0, startIdx);
    const hi = Math.min(this.notes.length - 1, endIdx);
    let total = 0;
    let hits = 0;
    let absCentsSum = 0;
    for (let i = lo; i <= hi; i++) {
      const n = this.notes[i];
      if (!n || n.isRest) continue;
      total++;
      const st = this.stats[i];
      if (!st || st.totalFrames === 0) continue;
      const ratio = st.hitFrames / st.totalFrames;
      if (ratio >= 0.35) {
        hits++;
        absCentsSum += st.hitFrames > 0 ? st.absCentsSum / st.hitFrames : 50;
      }
    }
    if (total === 0) return { total: 0, hits: 0, hitRate: 0, score: 0 };
    const hitRate = hits / total;
    const avgAbsCents = hits > 0 ? absCentsSum / hits : 45;
    const pitchAccuracyRate = hits > 0 ? Math.max(0, 1 - avgAbsCents / 45) : 0;
    const score = Math.round(hitRate * 65 + pitchAccuracyRate * 35);
    return { total, hits, hitRate, score };
  }

  getNoteLiveStatus(noteIndex: number): 'hit' | 'miss' | 'pending' {
    if (this.notes[noteIndex]?.isRest) return 'pending';
    const st = this.stats[noteIndex];
    if (!st || st.totalFrames === 0) return 'pending';
    return st.hitFrames / st.totalFrames >= 0.4 ? 'hit' : 'miss';
  }

  buildReport(songTitle: string, displayMode: 'fixed' | 'movable' = 'movable'): PracticeReport {
    let perfectCount = 0;
    let goodCount = 0;
    let missCount = 0;
    let totalHitAbsCents = 0;
    let totalHitNotes = 0;

    const details: PracticeNoteDetail[] = [];
    this.notes.forEach((note, i) => {
      if (note.isRest) return;
      const st = this.stats[i] ?? {
        totalFrames: 0,
        hitFrames: 0,
        absCentsSum: 0,
        signedCentsSum: 0,
        firstHitBeat: null,
      };
      const hitRatio = st.totalFrames > 0 ? st.hitFrames / st.totalFrames : 0;
      const avgAbsCents = st.hitFrames > 0 ? st.absCentsSum / st.hitFrames : 50;
      const avgSignedCents = st.hitFrames > 0 ? st.signedCentsSum / st.hitFrames : 0;
      const timingOffsetBeats =
        st.firstHitBeat !== null ? Number((st.firstHitBeat - note.startBeat).toFixed(2)) : null;

      let status: 'perfect' | 'good' | 'miss' = 'miss';
      if (hitRatio >= 0.35) {
        totalHitNotes++;
        totalHitAbsCents += avgAbsCents;
        if (avgAbsCents <= 15) {
          status = 'perfect';
          perfectCount++;
        } else {
          status = 'good';
          goodCount++;
        }
      } else {
        missCount++;
      }

      details.push({
        noteIndex: i,
        note,
        status,
        hitRatio,
        avgAbsCents,
        avgSignedCents,
        timingOffsetBeats,
      });
    });

    const totalNotes = details.length;
    const hitRate = totalNotes > 0 ? (perfectCount + goodCount) / totalNotes : 0;
    const avgAbsCents = totalHitNotes > 0 ? Math.round(totalHitAbsCents / totalHitNotes) : 0;
    const pitchAccuracyRate = totalHitNotes > 0 ? Math.max(0, 1 - avgAbsCents / 45) : 0;
    const totalScore =
      totalNotes > 0 ? Math.round(hitRate * 65 + pitchAccuracyRate * 35) : 0;
    const grade: 'S' | 'A' | 'B' | 'C' =
      totalScore >= 90 ? 'S' : totalScore >= 80 ? 'A' : totalScore >= 65 ? 'B' : 'C';

    const weakSpots = details
      .filter((d) => d.status !== 'perfect')
      .sort((a, b) => a.hitRatio - b.hitRatio)
      .slice(0, 3)
      .map((d) => {
        const jLabel = formatJianpuText(d.note, displayMode);
        const hLabel = formatMappedHoleLabel(d.note.mapped);
        if (d.status === 'miss') return `简谱 ${jLabel}（${hLabel}）：未稳定命中`;
        const dir = d.avgSignedCents >= 0 ? '偏高' : '偏低';
        return `简谱 ${jLabel}（${hLabel}）：音准${dir}约 ${Math.round(d.avgAbsCents)}¢`;
      });

    const maxCurvePoints = 180;
    let pitchCurve: PracticePitchPoint[];
    if (this.pitchSamples.length <= maxCurvePoints) {
      pitchCurve = this.pitchSamples;
    } else {
      const step = this.pitchSamples.length / maxCurvePoints;
      pitchCurve = [];
      for (let i = 0; i < maxCurvePoints; i++) {
        pitchCurve.push(this.pitchSamples[Math.floor(i * step)]);
      }
    }

    const diagnostics = summarizePracticeDiagnostics(
      this.notes
        .map((note, i) => ({
          note,
          st: this.stats[i],
        }))
        .filter((x) => !x.note.isRest && x.st)
        .map((x) => ({
          noteLabel: `${formatJianpuText(x.note, displayMode)}(${formatMappedHoleLabel(x.note.mapped)})`,
          counts: x.st.diagCounts,
        }))
    );

    return {
      songTitle,
      totalNotes,
      perfectCount,
      goodCount,
      missCount,
      hitRatePct: Math.round(hitRate * 100),
      avgAbsCents,
      totalScore,
      grade,
      weakSpots,
      diagnostics,
      details,
      pitchCurve,
    };
  }
}

/** 根据起止小节索引（0-based）查找对应的音符索引范围 */
export function getNoteRangeForMeasures(
  notes: TabNoteEvent[],
  startMeasure: number,
  endMeasure: number
): { startIdx: number; endIdx: number } | null {
  if (notes.length === 0) return null;
  const lo = Math.min(startMeasure, endMeasure);
  const hi = Math.max(startMeasure, endMeasure);
  let startIdx = -1;
  let endIdx = -1;
  for (let i = 0; i < notes.length; i++) {
    const m = notes[i].measureIndex;
    if (m >= lo && m <= hi) {
      if (startIdx < 0) startIdx = i;
      endIdx = i;
    }
  }
  return startIdx >= 0 && endIdx >= startIdx ? { startIdx, endIdx } : null;
}

/** 根据当前音符索引计算“当前小节起的连续 4 小节”循环范围 */
export function computeFourBarLoopRange(
  notes: TabNoteEvent[],
  anchorNoteIdx: number
): { startIdx: number; endIdx: number; startMeasure: number; endMeasure: number } | null {
  if (notes.length === 0) return null;
  const clampedIdx = Math.max(0, Math.min(notes.length - 1, anchorNoteIdx));
  const startMeasure = notes[clampedIdx].measureIndex;
  const maxMeasure = notes[notes.length - 1].measureIndex;
  const endMeasure = Math.min(maxMeasure, startMeasure + 3);
  const range = getNoteRangeForMeasures(notes, startMeasure, endMeasure);
  if (!range) return null;
  return { ...range, startMeasure, endMeasure };
}
