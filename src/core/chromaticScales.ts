import {
  BreathAction,
  ChromaticTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
  getHarmonicaLayout,
  midiToNoteName,
} from './harmonicaMap';

export type ChromaticPatternId =
  | 'major'
  | 'natural_minor'
  | 'harmonic_minor'
  | 'melodic_minor'
  | 'chromatic_run'
  | 'major_arp'
  | 'minor_arp'
  | 'dom7_arp'
  | 'thirds_seq'
  | 'jazz_1235'
  | 'ii_v_i'
  | 'ii_v_i_guide'
  | 'dorian'
  | 'mixolydian'
  | 'whole_tone'
  | 'diminished'
  | 'fourths_seq'
  | 'sixths_seq'
  | 'octaves_leap'
  | 'slide_trill'
  | 'modulation_sprint'
  | 'blues'
  | 'bebop_dom'
  | 'lydian_dom'
  | 'altered'
  | 'blues_12bar'
  | 'rhythm_bridge';

export type ChromaticRangeMode = 'low_oct' | '1oct' | '2oct' | 'full';
export type ChromaticFingeringStrategy = 'standard' | 'smooth_breath';
export type ChromaticRhythmFeel = 'straight' | 'swing';

export interface ChromaticHoleOption {
  hole: number;
  holeLabel: string;
  action: BreathAction;
  actionLabel: string;
  usesSlide: boolean;
}

export interface ChromaticKeyInfo {
  id: string;
  label: string;
  semitone: number; // 0 = C .. 11 = B
}

export const CHROMATIC_12_KEYS: ChromaticKeyInfo[] = [
  { id: 'C', label: 'C', semitone: 0 },
  { id: 'Db', label: 'Db / C#', semitone: 1 },
  { id: 'D', label: 'D', semitone: 2 },
  { id: 'Eb', label: 'Eb', semitone: 3 },
  { id: 'E', label: 'E', semitone: 4 },
  { id: 'F', label: 'F', semitone: 5 },
  { id: 'F#', label: 'F# / Gb', semitone: 6 },
  { id: 'G', label: 'G', semitone: 7 },
  { id: 'Ab', label: 'Ab', semitone: 8 },
  { id: 'A', label: 'A', semitone: 9 },
  { id: 'Bb', label: 'Bb', semitone: 10 },
  { id: 'B', label: 'B', semitone: 11 },
];

export interface ChromaticPatternMeta {
  id: ChromaticPatternId;
  name: string;
  shortDesc: string;
  ascIntervals: number[];
  descIntervals?: number[];
}

export const CHROMATIC_PATTERNS: ChromaticPatternMeta[] = [
  {
    id: 'major',
    name: '自然大调音阶',
    shortDesc: '1 2 3 4 5 6 7',
    ascIntervals: [0, 2, 4, 5, 7, 9, 11],
  },
  {
    id: 'natural_minor',
    name: '自然小调音阶',
    shortDesc: '1 2 b3 4 5 b6 b7',
    ascIntervals: [0, 2, 3, 5, 7, 8, 10],
  },
  {
    id: 'harmonic_minor',
    name: '和声小调音阶',
    shortDesc: '1 2 b3 4 5 b6 7',
    ascIntervals: [0, 2, 3, 5, 7, 8, 11],
  },
  {
    id: 'melodic_minor',
    name: '旋律小调音阶',
    shortDesc: '上行升6/7 · 下行还原',
    ascIntervals: [0, 2, 3, 5, 7, 9, 11],
    descIntervals: [0, 2, 3, 5, 7, 8, 10],
  },
  {
    id: 'chromatic_run',
    name: '半音阶上下行',
    shortDesc: '12 半音推杆衔接',
    ascIntervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  },
  {
    id: 'major_arp',
    name: '大三和弦琶音',
    shortDesc: '1 3 5 8',
    ascIntervals: [0, 4, 7],
  },
  {
    id: 'minor_arp',
    name: '小三和弦琶音',
    shortDesc: '1 b3 5 8',
    ascIntervals: [0, 3, 7],
  },
  {
    id: 'dom7_arp',
    name: '属七和弦琶音',
    shortDesc: '1 3 5 b7 8',
    ascIntervals: [0, 4, 7, 10],
  },
  {
    id: 'thirds_seq',
    name: '三度音程模进',
    shortDesc: '1-3 2-4 3-5 跨孔协调',
    ascIntervals: [0, 2, 4, 5, 7, 9, 11],
  },
  {
    id: 'jazz_1235',
    name: '爵士 1-2-3-5 动机',
    shortDesc: 'Coltrane 经典四音型',
    ascIntervals: [0, 2, 4, 7],
  },
  {
    id: 'ii_v_i',
    name: '爵士 ii-V-I 串联',
    shortDesc: 'ii7 → V7 → Imaj7 转调必练',
    ascIntervals: [0, 2, 4, 5, 7, 9, 11],
  },
  {
    id: 'ii_v_i_guide',
    name: '爵士 ii-V-I 导音解决',
    shortDesc: '3-7 音半音平滑连接 (ii7→V7→Imaj7)',
    ascIntervals: [0, 2, 4, 5, 7, 9, 11],
  },
  {
    id: 'dorian',
    name: 'Dorian 多利亚调式',
    shortDesc: '1 2 b3 4 5 6 b7 · 小调爵士/放克',
    ascIntervals: [0, 2, 3, 5, 7, 9, 10],
  },
  {
    id: 'mixolydian',
    name: 'Mixolydian 混合利底亚',
    shortDesc: '1 2 3 4 5 6 b7 · 属七/布鲁斯爵士',
    ascIntervals: [0, 2, 4, 5, 7, 9, 10],
  },
  {
    id: 'whole_tone',
    name: '全音阶 (Whole Tone)',
    shortDesc: '1 2 3 #4 #5 b7 · 梦幻/属增和弦',
    ascIntervals: [0, 2, 4, 6, 8, 10],
  },
  {
    id: 'diminished',
    name: '半全减音阶 (Diminished)',
    shortDesc: '8 音对称 · 属七 b9 张力',
    ascIntervals: [0, 1, 3, 4, 6, 7, 9, 10],
  },
  {
    id: 'fourths_seq',
    name: '四度音程模进',
    shortDesc: '1-4 2-5 3-6 跨孔大跳',
    ascIntervals: [0, 2, 4, 5, 7, 9, 11],
  },
  {
    id: 'sixths_seq',
    name: '六度音程模进',
    shortDesc: '1-6 2-7 3-8 宽幅跨孔定位',
    ascIntervals: [0, 2, 4, 5, 7, 9, 11],
  },
  {
    id: 'octaves_leap',
    name: '八度大跳训练',
    shortDesc: '1-1\' 2-2\' 气息与口型定位',
    ascIntervals: [0, 2, 4, 5, 7, 9, 11],
  },
  {
    id: 'slide_trill',
    name: '推杆装饰滑奏',
    shortDesc: 'b3→3 / #4→5 半音推杆回弹',
    ascIntervals: [0, 2, 3, 4, 6, 7, 10, 11],
  },
  {
    id: 'modulation_sprint',
    name: '转调视奏突击',
    shortDesc: '4 调连续切换 · 即时反应',
    ascIntervals: [0, 2, 4, 7],
  },
  {
    id: 'blues',
    name: '布鲁斯音阶 (Blues)',
    shortDesc: '1 b3 4 #4 5 b7 蓝调色彩',
    ascIntervals: [0, 3, 5, 6, 7, 10],
  },
  {
    id: 'bebop_dom',
    name: '比博普属七 (Bebop)',
    shortDesc: '大七经过音 · 强拍落和弦音',
    ascIntervals: [0, 2, 4, 5, 7, 9, 10, 11],
  },
  {
    id: 'lydian_dom',
    name: '利底亚属七 (Lydian b7)',
    shortDesc: '升四降七 · 现代融合爵士色彩',
    ascIntervals: [0, 2, 4, 6, 7, 9, 10],
  },
  {
    id: 'altered',
    name: '变化属七 (Altered)',
    shortDesc: '旋律小调第7调式 · 张力解决',
    ascIntervals: [0, 1, 3, 4, 6, 8, 10],
  },
  {
    id: 'blues_12bar',
    name: '12 小节布鲁斯模进',
    shortDesc: 'I7 → IV7 → V7 和声骨干导音',
    ascIntervals: [0, 4, 7, 10],
  },
  {
    id: 'rhythm_bridge',
    name: 'Rhythm 桥段 (III-VI-II-V)',
    shortDesc: '四度圈属七连续转调解决',
    ascIntervals: [0, 4, 7, 10],
  },
];

export const MATRIX_CORE_PATTERNS: ChromaticPatternId[] = [
  'major',
  'natural_minor',
  'harmonic_minor',
  'chromatic_run',
  'ii_v_i',
  'dom7_arp',
];

export interface ChromaticScaleNote {
  index: number;
  midi: number;
  noteName: string;
  hole: number | null;
  holeLabel: string;
  action: BreathAction | null;
  actionLabel: string;
  usesSlide: boolean;
  direction: 'up' | 'down' | 'peak';
  enharmonicAlt?: string;
  enharmonicOptions?: ChromaticHoleOption[];
  segmentKeyId?: string;
}

export interface ChromaticExerciseResult {
  keyId: string;
  patternId: ChromaticPatternId;
  rangeMode: ChromaticRangeMode;
  notes: ChromaticScaleNote[];
  totalNotes: number;
  slideCount: number;
  slideRatio: number;
  missingCount: number;
  breathReversals: number;
  breathReversalIndices: number[];
}

interface CandidateHole {
  hole: number;
  holeLabel: string;
  action: BreathAction;
  usesSlide: boolean;
}

function formatActionShort(action: BreathAction): string {
  switch (action) {
    case 'blow':
      return '吹';
    case 'draw':
      return '吸';
    case 'slide_blow':
      return '吹+推';
    case 'slide_draw':
      return '吸+推';
    default:
      return action;
  }
}

function collectCandidatesByMidi(holes: HarmonicaHole[]): Map<number, CandidateHole[]> {
  const map = new Map<number, CandidateHole[]>();
  const push = (midi: number | undefined, item: CandidateHole) => {
    if (midi === undefined || midi < 0) return;
    const list = map.get(midi) ?? [];
    list.push(item);
    map.set(midi, list);
  };

  for (const h of holes) {
    push(h.blowMidi, { hole: h.hole, holeLabel: h.holeLabel, action: 'blow', usesSlide: false });
    push(h.drawMidi, { hole: h.hole, holeLabel: h.holeLabel, action: 'draw', usesSlide: false });
    push(h.slideBlowMidi, {
      hole: h.hole,
      holeLabel: h.holeLabel,
      action: 'slide_blow',
      usesSlide: true,
    });
    push(h.slideDrawMidi, {
      hole: h.hole,
      holeLabel: h.holeLabel,
      action: 'slide_draw',
      usesSlide: true,
    });
  }
  return map;
}

function isDrawAction(action: BreathAction): boolean {
  return action === 'draw' || action === 'slide_draw';
}

function pickBestCandidate(
  candidates: CandidateHole[] | undefined,
  prevHole: number | null,
  prevIsDraw: boolean | null,
  strategy: ChromaticFingeringStrategy
): CandidateHole | null {
  if (!candidates || candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];

  let best = candidates[0];
  let bestScore = Infinity;
  for (const c of candidates) {
    const holeDist = prevHole !== null ? Math.abs(c.hole - prevHole) : 0;
    if (strategy === 'smooth_breath') {
      const breathSwitchPenalty =
        prevIsDraw !== null && isDrawAction(c.action) !== prevIsDraw ? 2.2 : 0;
      const slidePenalty = c.usesSlide ? 0.8 : 0;
      const score = holeDist + breathSwitchPenalty + slidePenalty;
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    } else {
      const slidePenalty = c.usesSlide ? 2.5 : 0;
      const score = holeDist + slidePenalty;
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
  }
  return best;
}

/**
 * 为半音阶口琴（12/14/16孔等）生成 12 调音阶/琶音上下行练习序列
 */
export function buildChromaticScaleExercise(params: {
  keyId: string;
  patternId: ChromaticPatternId;
  rangeMode: ChromaticRangeMode;
  harmonicaType: HarmonicaType;
  harpKey: HarmonicaKey;
  chromaticTuning?: ChromaticTuning;
  customHolesC?: HarmonicaHole[];
  fingeringStrategy?: ChromaticFingeringStrategy;
  modulationKeys?: string[];
  fingeringOverrides?: Record<number, { hole: number; action: BreathAction }>;
}): ChromaticExerciseResult {
  const {
    keyId,
    patternId,
    rangeMode,
    harmonicaType,
    harpKey,
    chromaticTuning = 'solo',
    customHolesC,
    fingeringStrategy = 'standard',
    modulationKeys,
    fingeringOverrides,
  } = params;

  const keyInfo = CHROMATIC_12_KEYS.find((k) => k.id === keyId) ?? CHROMATIC_12_KEYS[0];
  const pattern = CHROMATIC_PATTERNS.find((p) => p.id === patternId) ?? CHROMATIC_PATTERNS[0];

  const effectiveType: HarmonicaType =
    harmonicaType === 'chromatic12' ||
    harmonicaType === 'chromatic14' ||
    harmonicaType === 'chromatic16'
      ? harmonicaType
      : 'chromatic12';

  const holes = getHarmonicaLayout(
    effectiveType,
    harpKey,
    'richter',
    chromaticTuning,
    customHolesC
  );
  const midiMap = collectCandidatesByMidi(holes);
  const allMidis = Array.from(midiMap.keys()).sort((a, b) => a - b);
  const minMidi = allMidis[0] ?? 60;
  const maxMidi = allMidis[allMidis.length - 1] ?? 96;

  // 找到落在本琴音域内的起始主音 MIDI
  let startRoot = 60 + keyInfo.semitone; // C4 = 60
  if (rangeMode === 'low_oct') {
    while (startRoot - 12 >= minMidi) startRoot -= 12;
    while (startRoot < minMidi) startRoot += 12;
  } else {
    // 非 low_oct 时，14/16 孔默认仍从 C4 附近中音主音起，避免低音区过低；全音域则覆盖最宽
    if (rangeMode === 'full') {
      while (startRoot - 12 >= minMidi) startRoot -= 12;
    }
    while (startRoot < minMidi) startRoot += 12;
  }

  const maxOctaves =
    rangeMode === 'low_oct' || rangeMode === '1oct'
      ? 1
      : rangeMode === '2oct'
        ? 2
        : Math.max(1, Math.floor((maxMidi - startRoot) / 12));

  const combined: Array<{ midi: number; direction: 'up' | 'down' | 'peak'; segmentKeyId?: string }> = [];

  if (patternId === 'slide_trill') {
    const trillPairs: Array<[number, number]> = [
      [3, 4],
      [6, 7],
      [10, 11],
    ];
    for (let oct = 0; oct < maxOctaves; oct++) {
      const octBase = startRoot + oct * 12;
      if (octBase <= maxMidi) combined.push({ midi: octBase, direction: 'up' });
      for (const [grace, target] of trillPairs) {
        const gMidi = octBase + grace;
        const tMidi = octBase + target;
        if (tMidi <= maxMidi) {
          combined.push({ midi: gMidi, direction: 'up' });
          combined.push({ midi: tMidi, direction: 'up' });
          combined.push({ midi: gMidi, direction: 'up' });
          combined.push({ midi: tMidi, direction: 'up' });
        }
      }
    }
    const peak = startRoot + maxOctaves * 12;
    if (peak <= maxMidi) combined.push({ midi: peak, direction: 'peak' });
    for (let oct = maxOctaves - 1; oct >= 0; oct--) {
      const octBase = startRoot + oct * 12;
      for (const [grace, target] of [...trillPairs].reverse()) {
        const gMidi = octBase + grace;
        const tMidi = octBase + target;
        if (tMidi <= maxMidi) {
          combined.push({ midi: tMidi, direction: 'down' });
          combined.push({ midi: gMidi, direction: 'down' });
        }
      }
      if (octBase >= minMidi) combined.push({ midi: octBase, direction: 'down' });
    }
  } else if (patternId === 'modulation_sprint') {
    const startCircleIdx = Math.max(0, CIRCLE_OF_FIFTHS_12_KEYS.indexOf(keyInfo.id));
    const defaultSegKeys = [0, 3, 6, 9].map(
      (offset) => CIRCLE_OF_FIFTHS_12_KEYS[(startCircleIdx + offset) % 12]
    );
    const segKeys = modulationKeys && modulationKeys.length > 0 ? modulationKeys : defaultSegKeys;
    segKeys.forEach((segKey, segIdx) => {
      const segInfo = CHROMATIC_12_KEYS.find((k) => k.id === segKey) ?? CHROMATIC_12_KEYS[0];
      let segRoot = 60 + segInfo.semitone;
      while (segRoot - 12 >= minMidi) segRoot -= 12;
      while (segRoot < minMidi) segRoot += 12;
      const motif = [0, 2, 4, 7];
      motif.forEach((iv, mIdx) => {
        const m = segRoot + iv;
        if (m <= maxMidi) {
          combined.push({
            midi: m,
            direction: segIdx === segKeys.length - 1 && mIdx === motif.length - 1 ? 'peak' : 'up',
            segmentKeyId: segInfo.id,
          });
        }
      });
    });
  } else if (patternId === 'thirds_seq' || patternId === 'fourths_seq' || patternId === 'sixths_seq') {
    const seqStep = patternId === 'thirds_seq' ? 2 : patternId === 'fourths_seq' ? 3 : 5;
    const scaleNotes: number[] = [];
    for (let oct = 0; oct < maxOctaves; oct++) {
      for (const iv of [0, 2, 4, 5, 7, 9, 11]) {
        const m = startRoot + oct * 12 + iv;
        if (m <= maxMidi) scaleNotes.push(m);
      }
    }
    if (startRoot + maxOctaves * 12 <= maxMidi) {
      scaleNotes.push(startRoot + maxOctaves * 12);
    }
    for (let i = 0; i + seqStep < scaleNotes.length; i++) {
      combined.push({ midi: scaleNotes[i], direction: 'up' });
      combined.push({
        midi: scaleNotes[i + seqStep],
        direction: i + seqStep === scaleNotes.length - 1 ? 'peak' : 'up',
      });
    }
    for (let i = scaleNotes.length - 1; i - seqStep >= 0; i--) {
      combined.push({ midi: scaleNotes[i], direction: 'down' });
      combined.push({ midi: scaleNotes[i - seqStep], direction: 'down' });
    }
  } else if (patternId === 'octaves_leap') {
    const degs = [0, 2, 4, 5, 7, 9, 11, 12];
    for (let i = 0; i < degs.length; i++) {
      const low = startRoot + degs[i];
      const high = low + 12;
      if (high <= maxMidi) {
        combined.push({ midi: low, direction: 'up' });
        combined.push({ midi: high, direction: i === degs.length - 1 ? 'peak' : 'up' });
      }
    }
    for (let i = degs.length - 2; i >= 0; i--) {
      const low = startRoot + degs[i];
      const high = low + 12;
      if (high <= maxMidi) {
        combined.push({ midi: high, direction: 'down' });
        combined.push({ midi: low, direction: 'down' });
      }
    }
  } else if (patternId === 'jazz_1235') {
    for (let oct = 0; oct < maxOctaves; oct++) {
      for (const iv of [0, 2, 4, 7]) {
        const m = startRoot + oct * 12 + iv;
        if (m <= maxMidi) combined.push({ midi: m, direction: 'up' });
      }
    }
    const peak = startRoot + maxOctaves * 12;
    if (peak <= maxMidi) combined.push({ midi: peak, direction: 'peak' });
    for (let oct = maxOctaves - 1; oct >= 0; oct--) {
      for (const iv of [7, 4, 2, 0]) {
        const m = startRoot + oct * 12 + iv;
        if (m <= maxMidi) combined.push({ midi: m, direction: 'down' });
      }
    }
  } else if (patternId === 'blues_12bar') {
    // 12 小节布鲁斯骨干：I7 -> IV7 -> I7 -> V7 -> IV7 -> I7
    const bars: Array<{ degOffset: number; labelKeyOffset: number }> = [
      { degOffset: 0, labelKeyOffset: 0 },
      { degOffset: 5, labelKeyOffset: 5 },
      { degOffset: 0, labelKeyOffset: 0 },
      { degOffset: 7, labelKeyOffset: 7 },
      { degOffset: 5, labelKeyOffset: 5 },
      { degOffset: 0, labelKeyOffset: 0 },
    ];
    bars.forEach((b, bIdx) => {
      const segKeyName = NOTE_NAMES_FLAT[(keyInfo.semitone + b.labelKeyOffset) % 12];
      [0, 4, 7, 10].forEach((iv, iIdx) => {
        const m = startRoot + b.degOffset + iv;
        if (m <= maxMidi) {
          combined.push({
            midi: m,
            direction: bIdx === 3 && iIdx === 3 ? 'peak' : 'up',
            segmentKeyId: segKeyName,
          });
        }
      });
    });
  } else if (patternId === 'rhythm_bridge') {
    // III7 -> VI7 -> II7 -> V7 四度圈连续属七转调（各走 1-3-5-b7）
    const bridgeOffsets = [4, 9, 2, 7];
    bridgeOffsets.forEach((off, bIdx) => {
      const segSemi = (keyInfo.semitone + off) % 12;
      const segKeyName = NOTE_NAMES_FLAT[segSemi];
      let segRoot = 60 + segSemi;
      while (segRoot < minMidi) segRoot += 12;
      [0, 4, 7, 10].forEach((iv, iIdx) => {
        const m = segRoot + iv;
        if (m <= maxMidi) {
          combined.push({
            midi: m,
            direction: bIdx === bridgeOffsets.length - 1 && iIdx === 3 ? 'peak' : 'up',
            segmentKeyId: segKeyName,
          });
        }
      });
    });
  } else if (patternId === 'ii_v_i' || patternId === 'ii_v_i_guide') {
    // ii_v_i: ii7 (2-4-6-1') -> V7 (5-7-2'-4') -> Imaj7 (1-3-5-7-1')
    // ii_v_i_guide: ii7(4-5-6-1') -> V7(7-5-2'-4') -> Imaj7(3'-1'-7-1') 导音半音解决
    const iiV1Offsets =
      patternId === 'ii_v_i_guide'
        ? [5, 7, 9, 12, 11, 7, 14, 17, 16, 12, 11, 12]
        : [2, 5, 9, 12, 7, 11, 14, 17, 0, 4, 7, 11, 12];
    for (const iv of iiV1Offsets) {
      const m = startRoot + iv;
      if (m <= maxMidi) {
        combined.push({ midi: m, direction: iv === 12 ? 'peak' : 'up' });
      }
    }
  } else {
    const ascMidis: number[] = [];
    for (let oct = 0; oct < maxOctaves; oct++) {
      for (const iv of pattern.ascIntervals) {
        const m = startRoot + oct * 12 + iv;
        if (m <= maxMidi) ascMidis.push(m);
      }
    }
    const topRoot = startRoot + maxOctaves * 12;
    if (topRoot <= maxMidi) {
      ascMidis.push(topRoot);
    }

    const descIntervals = pattern.descIntervals ?? pattern.ascIntervals;
    const descMidis: number[] = [];
    if (ascMidis.length > 1) {
      const peakMidi = ascMidis[ascMidis.length - 1];
      const validDescSet = new Set<number>();
      for (let oct = 0; oct <= maxOctaves; oct++) {
        for (const iv of descIntervals) {
          const m = startRoot + oct * 12 + iv;
          if (m >= startRoot && m < peakMidi) {
            validDescSet.add(m);
          }
        }
      }
      const sortedDesc = Array.from(validDescSet).sort((a, b) => b - a);
      descMidis.push(...sortedDesc);
    }

    ascMidis.forEach((m, idx) => {
      combined.push({
        midi: m,
        direction: idx === ascMidis.length - 1 ? 'peak' : 'up',
      });
    });
    descMidis.forEach((m) => {
      combined.push({ midi: m, direction: 'down' });
    });
  }

  let prevHole: number | null = null;
  let prevIsDraw: boolean | null = null;
  let slideCount = 0;
  let missingCount = 0;

  const notes: ChromaticScaleNote[] = combined.map((item, idx) => {
    const candidates = midiMap.get(item.midi);
    const override = fingeringOverrides?.[idx];
    const overriddenCandidate =
      override && candidates
        ? candidates.find((c) => c.hole === override.hole && c.action === override.action)
        : undefined;
    const picked =
      overriddenCandidate ?? pickBestCandidate(candidates, prevHole, prevIsDraw, fingeringStrategy);
    if (picked) {
      prevHole = picked.hole;
      prevIsDraw = isDrawAction(picked.action);
      if (picked.usesSlide) slideCount++;
    } else {
      missingCount++;
    }
    const enharmonicOptions: ChromaticHoleOption[] | undefined =
      candidates && candidates.length > 1
        ? candidates.map((c) => ({
            hole: c.hole,
            holeLabel: c.holeLabel,
            action: c.action,
            actionLabel: formatActionShort(c.action),
            usesSlide: c.usesSlide,
          }))
        : undefined;
    const alt =
      picked && candidates && candidates.length > 1
        ? candidates.find((c) => c.hole !== picked.hole || c.action !== picked.action)
        : undefined;
    return {
      index: idx,
      midi: item.midi,
      noteName: midiToNoteName(item.midi),
      hole: picked?.hole ?? null,
      holeLabel: picked?.holeLabel ?? '?',
      action: picked?.action ?? null,
      actionLabel: picked ? formatActionShort(picked.action) : '缺音',
      usesSlide: picked?.usesSlide ?? false,
      direction: item.direction,
      enharmonicAlt: alt ? `可换 ${alt.holeLabel}孔${formatActionShort(alt.action)}` : undefined,
      enharmonicOptions,
      segmentKeyId: item.segmentKeyId,
    };
  });

  const totalNotes = notes.length;
  const slideRatio = totalNotes > 0 ? Math.round((slideCount / totalNotes) * 100) : 0;
  const { reversals: breathReversals, hotspotIndices: breathReversalIndices } = analyzeBreathFlow(notes);

  return {
    keyId: keyInfo.id,
    patternId: pattern.id,
    rangeMode,
    notes,
    totalNotes,
    slideCount,
    slideRatio,
    missingCount,
    breathReversals,
    breathReversalIndices,
  };
}

/** 统计吹吸换向次数，并标出连续高频反转的卡点索引 */
export function analyzeBreathFlow(notes: ChromaticScaleNote[]): {
  reversals: number;
  hotspotIndices: number[];
} {
  let reversals = 0;
  let streak = 0;
  const hotspotIndices: number[] = [];
  for (let i = 1; i < notes.length; i++) {
    const prev = notes[i - 1]?.action;
    const cur = notes[i]?.action;
    if (!prev || !cur) {
      streak = 0;
      continue;
    }
    if (isDrawAction(prev) !== isDrawAction(cur)) {
      reversals++;
      streak++;
      if (streak >= 3) {
        hotspotIndices.push(i);
      }
    } else {
      streak = 0;
    }
  }
  return { reversals, hotspotIndices };
}

/** 实时音高是否命中当前半音阶目标音（允许 ±35 cents 容差） */
export function isMatchForChromaticNote(
  match: PitchMatchResult | null,
  target: ChromaticScaleNote | undefined
): boolean {
  if (!match || !target) return false;
  if (match.targetMidi === target.midi && Math.abs(match.centsOffset) <= 40) {
    return true;
  }
  return false;
}

export type ChromaticPitchDiagnosis =
  | 'hit'
  | 'missing_slide'
  | 'extra_slide'
  | 'off_pitch'
  | 'none';

/** 诊断当前吹奏音高：区分命中、漏按推杆、未松推杆与其他偏音 */
export function diagnoseChromaticPitch(
  match: PitchMatchResult | null,
  target: ChromaticScaleNote | undefined
): ChromaticPitchDiagnosis {
  if (!match || !target) return 'none';
  if (match.targetMidi === target.midi && Math.abs(match.centsOffset) <= 40) {
    return 'hit';
  }
  if (target.usesSlide && match.targetMidi === target.midi - 1 && Math.abs(match.centsOffset) <= 45) {
    return 'missing_slide';
  }
  if (!target.usesSlide && match.targetMidi === target.midi + 1 && Math.abs(match.centsOffset) <= 45) {
    return 'extra_slide';
  }
  return 'off_pitch';
}

/** 从 12 调中抽取指定数量的挑战调性（优先抽取非 C/G/F 等冷门调） */
export function pickChallengeKeys(
  masteryMap: Record<string, { completions: number }>,
  patternId: ChromaticPatternId,
  count = 3
): string[] {
  const uncompleted = CHROMATIC_12_KEYS.filter(
    (k) => (masteryMap[`${k.id}:${patternId}`]?.completions ?? 0) === 0
  ).map((k) => k.id);
  const pool =
    uncompleted.length >= count
      ? uncompleted
      : CHROMATIC_12_KEYS.filter((k) => k.id !== 'C').map((k) => k.id);
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

/** 选出当前练习型下准确率最低的 N 个最弱调（不足 N 个已练调时由未练调补足） */
export function selectWeakestKeys(
  masteryMap: Record<string, { bestAccuracy: number; completions: number }>,
  patternId: ChromaticPatternId,
  count = 3
): string[] {
  const practiced = CHROMATIC_12_KEYS.filter(
    (k) => (masteryMap[`${k.id}:${patternId}`]?.completions ?? 0) > 0
  ).sort(
    (a, b) =>
      (masteryMap[`${a.id}:${patternId}`]?.bestAccuracy ?? 0) -
      (masteryMap[`${b.id}:${patternId}`]?.bestAccuracy ?? 0)
  );
  const unpracticed = CHROMATIC_12_KEYS.filter(
    (k) => (masteryMap[`${k.id}:${patternId}`]?.completions ?? 0) === 0
  );
  return [...practiced, ...unpracticed].slice(0, count).map((k) => k.id);
}

/** 评估严格节拍模式下音符命中相对拍点的延迟 (ms) */
export function evaluateRhythmTiming(deltaMs: number): {
  onBeat: boolean;
  label: string;
} {
  const safe = Math.max(0, Math.round(deltaMs));
  if (safe <= 120) {
    return { onBeat: true, label: `准时 +${safe}ms` };
  }
  return { onBeat: false, label: `拖拍 +${safe}ms` };
}

/** 将半音阶练习序列导出为 FollowAlongPanel 可识别的简谱文本（按 4 拍一小节分组） */
export function exportExerciseToJianpuText(
  notes: ChromaticScaleNote[],
  keyId: string
): string {
  const offset = CHROMATIC_12_KEYS.find((k) => k.id === keyId)?.semitone ?? 0;
  const DEGREE_TOKENS = ['1', '#1', '2', 'b3', '3', '4', '#4', '5', '#5', '6', 'b7', '7'];
  const tokens = notes.map((n) => {
    const rel = Math.round(n.midi) - offset;
    const diff = rel - 60;
    const oct = Math.floor(diff / 12);
    const deg = ((diff % 12) + 12) % 12;
    const base = DEGREE_TOKENS[deg] ?? '1';
    if (oct === 1) return `${base}'`;
    if (oct >= 2) return `${base}''`;
    if (oct === -1) return `${base},`;
    if (oct <= -2) return `${base},,`;
    return base;
  });

  const bars: string[] = [];
  for (let i = 0; i < tokens.length; i += 4) {
    bars.push(tokens.slice(i, i + 4).join(' '));
  }
  return bars.join(' | ');
}

export const CIRCLE_OF_FIFTHS_12_KEYS: string[] = [
  'C',
  'G',
  'D',
  'A',
  'E',
  'B',
  'F#',
  'Db',
  'Ab',
  'Eb',
  'Bb',
  'F',
];

export const CHROMATIC_ASC_12_KEYS: string[] = CHROMATIC_12_KEYS.map((k) => k.id);

export interface MarathonKeyResult {
  keyId: string;
  accuracy: number;
  slideAccuracy: number;
  durationSec: number;
}

const NOTE_NAMES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

/** 根据当前调性、练习型与音符序号，返回伴奏和弦音 MIDI 列表与和弦名称 */
export function getChromaticChordForStep(
  keyId: string,
  patternId: ChromaticPatternId,
  stepIdx: number,
  segmentKeyId?: string
): { label: string; midis: number[] } {
  const effectiveKey = segmentKeyId || keyId;
  const semi = CHROMATIC_12_KEYS.find((k) => k.id === effectiveKey)?.semitone ?? 0;
  const rootMidi = 48 + semi; // C3 ~ B3 温暖中低音区

  if (patternId === 'modulation_sprint' || patternId === 'rhythm_bridge') {
    const suffix = patternId === 'rhythm_bridge' ? '7' : 'maj7';
    return {
      label: `${effectiveKey}${suffix}`,
      midis:
        patternId === 'rhythm_bridge'
          ? [rootMidi, rootMidi + 4, rootMidi + 7, rootMidi + 10]
          : [rootMidi, rootMidi + 4, rootMidi + 7, rootMidi + 11],
    };
  }

  if (patternId === 'blues_12bar') {
    return {
      label: `${effectiveKey}7`,
      midis: [rootMidi, rootMidi + 4, rootMidi + 7, rootMidi + 10],
    };
  }

  if (patternId === 'ii_v_i' || patternId === 'ii_v_i_guide') {
    if (stepIdx < 4) {
      const iiName = NOTE_NAMES_FLAT[(semi + 2) % 12];
      return {
        label: `${iiName}m7`,
        midis: [rootMidi + 2, rootMidi + 5, rootMidi + 9, rootMidi + 12],
      };
    }
    if (stepIdx < 8) {
      const vName = NOTE_NAMES_FLAT[(semi + 7) % 12];
      return {
        label: `${vName}7`,
        midis: [rootMidi + 7, rootMidi + 11, rootMidi + 14, rootMidi + 17],
      };
    }
    return {
      label: `${keyId}maj7`,
      midis: [rootMidi, rootMidi + 4, rootMidi + 7, rootMidi + 11],
    };
  }

  const isMinor =
    patternId === 'natural_minor' ||
    patternId === 'harmonic_minor' ||
    patternId === 'melodic_minor' ||
    patternId === 'minor_arp' ||
    patternId === 'dorian';

  if (
    patternId === 'dom7_arp' ||
    patternId === 'mixolydian' ||
    patternId === 'bebop_dom' ||
    patternId === 'lydian_dom' ||
    patternId === 'altered' ||
    patternId === 'blues'
  ) {
    return {
      label: `${keyId}7`,
      midis: [rootMidi, rootMidi + 4, rootMidi + 7, rootMidi + 10],
    };
  }
  if (patternId === 'diminished') {
    return {
      label: `${keyId}dim7`,
      midis: [rootMidi, rootMidi + 3, rootMidi + 6, rootMidi + 9],
    };
  }
  if (isMinor) {
    return {
      label: `${keyId}m`,
      midis: [rootMidi, rootMidi + 3, rootMidi + 7],
    };
  }
  return {
    label: `${keyId}maj`,
    midis: [rootMidi, rootMidi + 4, rootMidi + 7],
  };
}

const JIANPU_SEMITONE_MAP: Record<string, number> = {
  '1': 0,
  '#1': 1,
  b2: 1,
  '2': 2,
  '#2': 3,
  b3: 3,
  '3': 4,
  '4': 5,
  '#4': 6,
  b5: 6,
  '5': 7,
  '#5': 8,
  b6: 8,
  '6': 9,
  '#6': 10,
  b7: 10,
  '7': 11,
};

/**
 * 解析简谱数字乐句（如 "1 2 3 5 | b7 6 5 3" 或带高低音点 "'1" / ".5"）为半音偏移数组
 */
export function parseCustomLickOffsets(rawText: string): number[] {
  const tokens = rawText
    .replace(/[|,，;；]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const offsets: number[] = [];
  for (const tok of tokens) {
    let octShift = 0;
    let body = tok.trim();
    while (body.startsWith("'") || body.startsWith('^')) {
      octShift += 12;
      body = body.slice(1);
    }
    while (body.startsWith('.') || body.startsWith('_')) {
      octShift -= 12;
      body = body.slice(1);
    }
    while (body.endsWith("'")) {
      octShift += 12;
      body = body.slice(0, -1);
    }
    const base = JIANPU_SEMITONE_MAP[body];
    if (base !== undefined) {
      offsets.push(base + octShift);
    }
  }
  return offsets;
}

/**
 * 自定义乐句 12 调移调机：将用户输入的乐句自动映射到指定调性的最优半音阶孔位流
 */
export function buildCustomLickExercise(params: {
  rawLick: string;
  keyId: string;
  harmonicaType: HarmonicaType;
  harpKey: HarmonicaKey;
  chromaticTuning?: ChromaticTuning;
  customHolesC?: HarmonicaHole[];
  fingeringStrategy?: ChromaticFingeringStrategy;
  lowOctave?: boolean;
}): ChromaticExerciseResult {
  const {
    rawLick,
    keyId,
    harmonicaType,
    harpKey,
    chromaticTuning = 'solo',
    customHolesC,
    fingeringStrategy = 'standard',
    lowOctave = false,
  } = params;

  const keyInfo = CHROMATIC_12_KEYS.find((k) => k.id === keyId) ?? CHROMATIC_12_KEYS[0];
  const effectiveType: HarmonicaType =
    harmonicaType === 'chromatic12' ||
    harmonicaType === 'chromatic14' ||
    harmonicaType === 'chromatic16'
      ? harmonicaType
      : 'chromatic12';
  const holes = getHarmonicaLayout(
    effectiveType,
    harpKey,
    'richter',
    chromaticTuning,
    customHolesC
  );
  const midiMap = collectCandidatesByMidi(holes);
  const allMidis = Array.from(midiMap.keys()).sort((a, b) => a - b);
  const minMidi = allMidis[0] ?? 60;
  const maxMidi = allMidis[allMidis.length - 1] ?? 96;

  let startRoot = 60 + keyInfo.semitone;
  if (lowOctave) {
    while (startRoot - 12 >= minMidi) startRoot -= 12;
  }
  while (startRoot < minMidi) startRoot += 12;

  const parsed = parseCustomLickOffsets(rawLick);
  const offsets = parsed.length > 0 ? parsed : [0, 2, 4, 7, 9, 7, 4, 0];

  let prevHole: number | null = null;
  let prevIsDraw: boolean | null = null;
  let slideCount = 0;
  let missingCount = 0;

  const notes: ChromaticScaleNote[] = offsets.map((off, idx) => {
    let midi = startRoot + off;
    while (midi > maxMidi) midi -= 12;
    while (midi < minMidi) midi += 12;
    const candidates = midiMap.get(midi);
    const picked = pickBestCandidate(candidates, prevHole, prevIsDraw, fingeringStrategy);
    if (picked) {
      prevHole = picked.hole;
      prevIsDraw = isDrawAction(picked.action);
      if (picked.usesSlide) slideCount++;
    } else {
      missingCount++;
    }
    const enharmonicOptions: ChromaticHoleOption[] | undefined =
      candidates && candidates.length > 1
        ? candidates.map((c) => ({
            hole: c.hole,
            holeLabel: c.holeLabel,
            action: c.action,
            actionLabel: formatActionShort(c.action),
            usesSlide: c.usesSlide,
          }))
        : undefined;
    const alt =
      picked && candidates && candidates.length > 1
        ? candidates.find((c) => c.hole !== picked.hole || c.action !== picked.action)
        : undefined;
    const nextOff = offsets[idx + 1];
    const direction: 'up' | 'down' | 'peak' =
      nextOff === undefined ? 'peak' : nextOff >= off ? 'up' : 'down';
    return {
      index: idx,
      midi,
      noteName: midiToNoteName(midi),
      hole: picked?.hole ?? null,
      holeLabel: picked?.holeLabel ?? '?',
      action: picked?.action ?? null,
      actionLabel: picked ? formatActionShort(picked.action) : '缺音',
      usesSlide: picked?.usesSlide ?? false,
      direction,
      enharmonicAlt: alt ? `可换 ${alt.holeLabel}孔${formatActionShort(alt.action)}` : undefined,
      enharmonicOptions,
    };
  });

  const totalNotes = notes.length;
  const slideRatio = totalNotes > 0 ? Math.round((slideCount / totalNotes) * 100) : 0;
  const { reversals: breathReversals, hotspotIndices: breathReversalIndices } = analyzeBreathFlow(notes);

  return {
    keyId: keyInfo.id,
    patternId: 'major',
    rangeMode: lowOctave ? 'low_oct' : '1oct',
    notes,
    totalNotes,
    slideCount,
    slideRatio,
    missingCount,
    breathReversals,
    breathReversalIndices,
  };
}

export interface GuideTonePrompt {
  keyId: string;
  chordLabel: string;
  quality: 'maj7' | 'm7' | '7';
  targetDegree: '3' | '7';
  targetMidi: number;
  targetNoteName: string;
  chordMidis: number[];
}

/**
 * 生成「听音辨调 / 和弦导音盲吹」随机题目（任意 12 调和弦 + 3音/7音目标）
 */
export function generateGuideTonePrompt(
  preferredKeyId?: string,
  keyPool?: string[]
): GuideTonePrompt {
  const pool =
    keyPool && keyPool.length > 0
      ? CHROMATIC_12_KEYS.filter((k) => keyPool.includes(k.id))
      : CHROMATIC_12_KEYS;
  const keyInfo =
    (preferredKeyId
      ? CHROMATIC_12_KEYS.find((k) => k.id === preferredKeyId)
      : undefined) ??
    pool[Math.floor(Math.random() * pool.length)] ??
    CHROMATIC_12_KEYS[0];
  const qualities: Array<'maj7' | 'm7' | '7'> = ['maj7', 'm7', '7'];
  const quality = qualities[Math.floor(Math.random() * qualities.length)];
  const targetDegree: '3' | '7' = Math.random() < 0.5 ? '3' : '7';

  const rootMidi = 48 + keyInfo.semitone; // 和弦低音区
  const thirdInterval = quality === 'm7' ? 3 : 4;
  const seventhInterval = quality === 'maj7' ? 11 : 10;
  const chordMidis = [
    rootMidi,
    rootMidi + thirdInterval,
    rootMidi + 7,
    rootMidi + seventhInterval,
  ];

  // 目标吹奏音放在中音 C4-B4 附近
  const targetMidi =
    60 +
    ((keyInfo.semitone + (targetDegree === '3' ? thirdInterval : seventhInterval)) % 12);

  return {
    keyId: keyInfo.id,
    chordLabel: `${keyInfo.id}${quality}`,
    quality,
    targetDegree,
    targetMidi,
    targetNoteName: midiToNoteName(targetMidi),
    chordMidis,
  };
}

/**
 * 选出最久未复习的 N 个调性（按 lastPracticedAt 升序；若已练调不足则由未练调补足）
 */
export function selectStaleKeys(
  masteryMap: Record<string, { completions: number; lastPracticedAt?: number }>,
  patternId: ChromaticPatternId,
  count = 3
): string[] {
  const practiced = CHROMATIC_12_KEYS.filter(
    (k) => (masteryMap[`${k.id}:${patternId}`]?.completions ?? 0) > 0
  ).sort(
    (a, b) =>
      (masteryMap[`${a.id}:${patternId}`]?.lastPracticedAt ?? 0) -
      (masteryMap[`${b.id}:${patternId}`]?.lastPracticedAt ?? 0)
  );
  const picked = practiced.slice(0, count).map((k) => k.id);
  if (picked.length < count) {
    for (const k of CHROMATIC_12_KEYS) {
      if (!picked.includes(k.id)) picked.push(k.id);
      if (picked.length >= count) break;
    }
  }
  return picked;
}

/**
 * 生成一组 II-V 连续导音解决题（iim7 的 7 音 -> V7 的 3 音半音解决）
 */
export function generateIiVGuidePair(keyPool?: string[]): [GuideTonePrompt, GuideTonePrompt] {
  const pool =
    keyPool && keyPool.length > 0
      ? CHROMATIC_12_KEYS.filter((k) => keyPool.includes(k.id))
      : CHROMATIC_12_KEYS;
  const targetKey = pool[Math.floor(Math.random() * pool.length)] ?? CHROMATIC_12_KEYS[0];
  const iiSemi = (targetKey.semitone + 2) % 12;
  const vSemi = (targetKey.semitone + 7) % 12;
  const iiKey = CHROMATIC_12_KEYS.find((k) => k.semitone === iiSemi) ?? CHROMATIC_12_KEYS[2];
  const vKey = CHROMATIC_12_KEYS.find((k) => k.semitone === vSemi) ?? CHROMATIC_12_KEYS[7];

  const iiTargetMidi = 60 + ((iiSemi + 10) % 12);
  const vTargetMidi = 60 + ((vSemi + 4) % 12);

  return [
    {
      keyId: iiKey.id,
      chordLabel: `${iiKey.id}m7`,
      quality: 'm7',
      targetDegree: '7',
      targetMidi: iiTargetMidi,
      targetNoteName: midiToNoteName(iiTargetMidi),
      chordMidis: [48 + iiSemi, 48 + iiSemi + 3, 48 + iiSemi + 7, 48 + iiSemi + 10],
    },
    {
      keyId: vKey.id,
      chordLabel: `${vKey.id}7`,
      quality: '7',
      targetDegree: '3',
      targetMidi: vTargetMidi,
      targetNoteName: midiToNoteName(vTargetMidi),
      chordMidis: [48 + vSemi, 48 + vSemi + 4, 48 + vSemi + 7, 48 + vSemi + 10],
    },
  ];
}
