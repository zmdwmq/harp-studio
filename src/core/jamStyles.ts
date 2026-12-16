/**
 * M13 批 1：即兴伴奏（Jam Band）纯数据层
 * - 风格（鼓型 / 贝斯型 / 和弦伴奏型）、和弦进行、和弦解析与移调
 * - 不依赖 Web Audio，可在 Node / Vitest 中直接单测
 */

export type JamStyleId =
  | 'blues_shuffle'
  | 'slow_blues'
  | 'blues_rock'
  | 'funk'
  | 'jazz_swing'
  | 'pop_ballad'
  | 'pop_waltz';

export type JamStyleGroup = 'blues' | 'jazz_pop';

export type ChordQuality = 'maj' | 'min' | '7' | 'maj7' | 'm7' | 'dim' | 'm7b5';

export interface JamChord {
  rootPc: number;
  quality: ChordQuality;
}

/** 一小节内可包含 1~4 个和弦，平均分配拍数 */
export interface JamBar {
  chords: JamChord[];
}

export type JamProgressionId =
  | 'blues12'
  | 'blues12_quick'
  | 'minor_blues'
  | 'ii_v_i'
  | 'rhythm_turnaround'
  | 'pop_1564'
  | 'canon'
  | 'custom';

/** 贝斯音符：数字=相对根音半音；字符串=按和弦性质解析 */
export type BassTone = number | 'third' | 'fifth' | 'seventh' | 'approach';

export interface BassEvent {
  step: number;
  tone: BassTone;
  durSteps: number;
}

export type CompVoicing = 'full' | 'power' | 'shell';

export interface CompEvent {
  step: number;
  durSteps: number;
  voicing: CompVoicing;
  /** 0~1 相对力度 */
  velocity?: number;
}

export interface JamDrumPattern {
  kick: string;
  snare: string;
  hat: string;
  /** 爵士 Ride，可选 */
  ride?: string;
}

export interface JamStyle {
  id: JamStyleId;
  label: string;
  labelEn: string;
  group: JamStyleGroup;
  description: string;
  defaultBpm: number;
  minBpm: number;
  maxBpm: number;
  beatsPerBar: number;
  /** 每拍步数：2=八分，3=三连音（12/8 感），4=十六分 */
  stepsPerBeat: 2 | 3 | 4;
  /** 仅 stepsPerBeat=2 时生效：前半拍占比（0.5=直拍，0.667=三连 Swing） */
  swingRatio: number;
  defaultProgression: JamProgressionId;
  drums: JamDrumPattern;
  bass: BassEvent[];
  comp: CompEvent[];
  /** 和弦音色：短促钢琴 / 风琴长音 / 电钢 */
  compTone: 'stab' | 'organ' | 'epiano';
}

export const PITCH_CLASS_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const QUALITY_SUFFIX: Record<ChordQuality, string> = {
  maj: '',
  min: 'm',
  '7': '7',
  maj7: 'maj7',
  m7: 'm7',
  dim: 'dim',
  m7b5: 'm7b5',
};

const QUALITY_INTERVALS: Record<ChordQuality, number[]> = {
  maj: [0, 4, 7],
  min: [0, 3, 7],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  dim: [0, 3, 6],
  m7b5: [0, 3, 6, 10],
};

export const normalizePc = (pc: number): number => ((Math.round(pc) % 12) + 12) % 12;

export function chordSymbol(chord: JamChord): string {
  return `${PITCH_CLASS_NAMES[normalizePc(chord.rootPc)]}${QUALITY_SUFFIX[chord.quality]}`;
}

export function chordIntervals(quality: ChordQuality): number[] {
  return QUALITY_INTERVALS[quality];
}

export function chordThird(quality: ChordQuality): number {
  return QUALITY_INTERVALS[quality][1];
}

export function chordFifth(quality: ChordQuality): number {
  return QUALITY_INTERVALS[quality][2];
}

/** 和弦七音；三和弦按布鲁斯/流行习惯回落：大三→b7（属七色彩），小三→b7 */
export function chordSeventh(quality: ChordQuality): number {
  const iv = QUALITY_INTERVALS[quality];
  if (iv.length >= 4) return iv[3];
  if (quality === 'dim') return 9;
  return 10;
}

const NOTE_LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 解析单个和弦符号：C、Cm、C7、Cmaj7、Cm7、Bdim、Bm7b5、F#7、Bb、Ebm7 等 */
export function parseChordSymbol(raw: string): JamChord | null {
  const text = raw.trim().replace(/♯/g, '#').replace(/♭/g, 'b');
  const m = text.match(/^([A-Ga-g])([#b]?)(maj7|M7|m7b5|ø|min7|m7|min|maj|dim|°|m|-7|-|7)?$/);
  if (!m) return null;
  const letter = m[1].toUpperCase();
  let pc = NOTE_LETTER_PC[letter];
  if (m[2] === '#') pc += 1;
  if (m[2] === 'b') pc -= 1;
  const suffix = m[3] ?? '';
  let quality: ChordQuality = 'maj';
  switch (suffix) {
    case '':
    case 'maj':
      quality = 'maj';
      break;
    case 'm':
    case 'min':
    case '-':
      quality = 'min';
      break;
    case '7':
      quality = '7';
      break;
    case 'maj7':
    case 'M7':
      quality = 'maj7';
      break;
    case 'm7':
    case 'min7':
    case '-7':
      quality = 'm7';
      break;
    case 'dim':
    case '°':
      quality = 'dim';
      break;
    case 'm7b5':
    case 'ø':
      quality = 'm7b5';
      break;
    default:
      return null;
  }
  return { rootPc: normalizePc(pc), quality };
}

export interface ChordTextParseResult {
  bars: JamBar[];
  error: string | null;
}

/**
 * 解析自定义和弦文本：小节用 `|` 分隔，小节内空格分隔（最多 4 个和弦）。
 * `%` 或 `-` 表示重复上一小节。例：`C7 | F7 | C7 | % | F7 | F7 | C7 | A7 | Dm7 G7 | C7 G7`
 */
export function parseChordText(text: string): ChordTextParseResult {
  const segments = text
    .split(/[|\n]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (segments.length === 0) return { bars: [], error: '请输入至少一个和弦' };
  if (segments.length > 64) return { bars: [], error: '最多支持 64 小节' };
  const bars: JamBar[] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg === '%' || seg === '-') {
      const prev = bars[bars.length - 1];
      if (!prev) return { bars: [], error: `第 ${i + 1} 小节：重复符号前没有和弦` };
      bars.push({ chords: prev.chords.map((c) => ({ ...c })) });
      continue;
    }
    const tokens = seg.split(/\s+/).filter(Boolean);
    if (tokens.length > 4) return { bars: [], error: `第 ${i + 1} 小节和弦过多（最多 4 个）` };
    const chords: JamChord[] = [];
    for (const tok of tokens) {
      const chord = parseChordSymbol(tok);
      if (!chord) return { bars: [], error: `第 ${i + 1} 小节无法识别和弦「${tok}」` };
      chords.push(chord);
    }
    bars.push({ chords });
  }
  return { bars, error: null };
}

export function barsToChordText(bars: JamBar[]): string {
  return bars.map((b) => b.chords.map(chordSymbol).join(' ')).join(' | ');
}

/** 级数和弦：degree 为相对主音的半音数 */
type DegreeChord = [number, ChordQuality];

const PROGRESSION_DEGREES: Record<Exclude<JamProgressionId, 'custom'>, DegreeChord[][]> = {
  blues12: [
    [[0, '7']], [[0, '7']], [[0, '7']], [[0, '7']],
    [[5, '7']], [[5, '7']], [[0, '7']], [[0, '7']],
    [[7, '7']], [[5, '7']], [[0, '7']], [[7, '7']],
  ],
  blues12_quick: [
    [[0, '7']], [[5, '7']], [[0, '7']], [[0, '7']],
    [[5, '7']], [[5, '7']], [[0, '7']], [[0, '7']],
    [[7, '7']], [[5, '7']], [[0, '7'], [5, '7']], [[0, '7'], [7, '7']],
  ],
  minor_blues: [
    [[0, 'm7']], [[0, 'm7']], [[0, 'm7']], [[0, 'm7']],
    [[5, 'm7']], [[5, 'm7']], [[0, 'm7']], [[0, 'm7']],
    [[8, '7']], [[7, '7']], [[0, 'm7']], [[7, '7']],
  ],
  ii_v_i: [
    [[2, 'm7']], [[7, '7']], [[0, 'maj7']], [[0, 'maj7']],
  ],
  rhythm_turnaround: [
    [[0, 'maj7'], [9, 'm7']], [[2, 'm7'], [7, '7']],
    [[4, 'm7'], [9, '7']], [[2, 'm7'], [7, '7']],
  ],
  pop_1564: [
    [[0, 'maj']], [[7, 'maj']], [[9, 'min']], [[5, 'maj']],
  ],
  canon: [
    [[0, 'maj']], [[7, 'maj']], [[9, 'min']], [[4, 'min']],
    [[5, 'maj']], [[0, 'maj']], [[5, 'maj']], [[7, 'maj']],
  ],
};

export interface JamProgressionOption {
  id: JamProgressionId;
  label: string;
}

export const JAM_PROGRESSIONS: JamProgressionOption[] = [
  { id: 'blues12', label: '12 小节布鲁斯' },
  { id: 'blues12_quick', label: '12 小节布鲁斯（Quick Change）' },
  { id: 'minor_blues', label: '小调布鲁斯' },
  { id: 'ii_v_i', label: '爵士 ii-V-I' },
  { id: 'rhythm_turnaround', label: '爵士 I-vi-ii-V 回转' },
  { id: 'pop_1564', label: '流行 I-V-vi-IV' },
  { id: 'canon', label: '卡农进行' },
  { id: 'custom', label: '自定义和弦…' },
];

export function buildProgression(id: JamProgressionId, keyPc: number, customText = ''): JamBar[] {
  if (id === 'custom') {
    return parseChordText(customText).bars;
  }
  const degrees = PROGRESSION_DEGREES[id];
  return degrees.map((bar) => ({
    chords: bar.map(([deg, quality]) => ({ rootPc: normalizePc(keyPc + deg), quality })),
  }));
}

export function transposeBars(bars: JamBar[], semitones: number): JamBar[] {
  return bars.map((b) => ({
    chords: b.chords.map((c) => ({ ...c, rootPc: normalizePc(c.rootPc + semitones) })),
  }));
}

/** 获取小节内某一步所在的和弦（和弦在小节内平均分配步数） */
export function chordAtStep(bar: JamBar, step: number, stepsPerBar: number): JamChord | null {
  if (bar.chords.length === 0) return null;
  const seg = stepsPerBar / bar.chords.length;
  const idx = Math.min(bar.chords.length - 1, Math.max(0, Math.floor(step / seg)));
  return bar.chords[idx];
}

/** 和弦伴奏音高（中音区 E3~E4 附近收拢，保证小音箱清晰） */
export function chordVoicingMidis(chord: JamChord, voicing: CompVoicing = 'full'): number[] {
  const pc = normalizePc(chord.rootPc);
  // 根音放在 F3(53)~E4(64)
  let root = 48 + pc;
  if (root < 53) root += 12;
  let intervals: number[];
  if (voicing === 'power') intervals = [0, 7, 12];
  else if (voicing === 'shell') intervals = [chordThird(chord.quality), chordSeventh(chord.quality)];
  else intervals = chordIntervals(chord.quality);
  return intervals
    .map((iv) => {
      let m = root + iv;
      if (voicing === 'full' && m > 69) m -= 12;
      return m;
    })
    .sort((a, b) => a - b);
}

/** 贝斯根音放在 E2(40)~D#3(51) */
export function bassRootMidi(rootPc: number): number {
  let m = 36 + normalizePc(rootPc);
  if (m < 40) m += 12;
  return m;
}

export function resolveBassMidi(tone: BassTone, chord: JamChord, nextChord: JamChord | null): number {
  const root = bassRootMidi(chord.rootPc);
  switch (tone) {
    case 'third':
      return root + chordThird(chord.quality);
    case 'fifth':
      return root + chordFifth(chord.quality);
    case 'seventh':
      return root + chordSeventh(chord.quality);
    case 'approach': {
      const target = bassRootMidi((nextChord ?? chord).rootPc);
      // 从下方半音逼近下一个根音；若与当前根音重合则改从上方逼近
      const below = target - 1;
      return below === root ? target + 1 : below;
    }
    default:
      return root + tone;
  }
}

/** 解析 'x..x' 鼓型字符串为触发步集合（x=重音，o=轻音） */
export function parseHitPattern(pattern: string): Array<{ step: number; velocity: number }> {
  const hits: Array<{ step: number; velocity: number }> = [];
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === 'x' || ch === 'X') hits.push({ step: i, velocity: 1 });
    else if (ch === 'o') hits.push({ step: i, velocity: 0.45 });
  }
  return hits;
}

export function stepsPerBarOf(style: JamStyle): number {
  return style.beatsPerBar * style.stepsPerBeat;
}

/** 每步时长（秒），stepsPerBeat=2 时应用 Swing */
export function stepDurationSec(style: JamStyle, bpm: number, stepInBar: number): number {
  const secPerBeat = 60 / Math.max(20, bpm);
  if (style.stepsPerBeat === 2) {
    const ratio = Math.min(0.75, Math.max(0.5, style.swingRatio));
    return stepInBar % 2 === 0 ? secPerBeat * ratio : secPerBeat * (1 - ratio);
  }
  return secPerBeat / style.stepsPerBeat;
}

export const JAM_STYLES: JamStyle[] = [
  {
    id: 'blues_shuffle',
    label: '布鲁斯 Shuffle',
    labelEn: 'Blues Shuffle',
    group: 'blues',
    description: '经典三连音律动 + Boogie 贝斯，十孔口琴二把位首选',
    defaultBpm: 96,
    minBpm: 60,
    maxBpm: 160,
    beatsPerBar: 4,
    stepsPerBeat: 2,
    swingRatio: 0.667,
    defaultProgression: 'blues12',
    drums: { kick: 'x...x...', snare: '..x...x.', hat: 'xoxoxoxo' },
    bass: [
      { step: 0, tone: 0, durSteps: 1 },
      { step: 1, tone: 'third', durSteps: 1 },
      { step: 2, tone: 7, durSteps: 1 },
      { step: 3, tone: 9, durSteps: 1 },
      { step: 4, tone: 10, durSteps: 1 },
      { step: 5, tone: 9, durSteps: 1 },
      { step: 6, tone: 7, durSteps: 1 },
      { step: 7, tone: 'third', durSteps: 1 },
    ],
    comp: [
      { step: 1, durSteps: 1, voicing: 'full', velocity: 0.7 },
      { step: 3, durSteps: 1, voicing: 'full', velocity: 0.9 },
      { step: 5, durSteps: 1, voicing: 'full', velocity: 0.7 },
      { step: 7, durSteps: 1, voicing: 'full', velocity: 0.9 },
    ],
    compTone: 'stab',
  },
  {
    id: 'slow_blues',
    label: '慢布鲁斯 12/8',
    labelEn: 'Slow Blues 12/8',
    group: 'blues',
    description: '12/8 慢板 + 风琴长音，适合练长音、颤音与压音表现',
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 90,
    beatsPerBar: 4,
    stepsPerBeat: 3,
    swingRatio: 0.5,
    defaultProgression: 'blues12',
    drums: { kick: 'x.....x..o..', snare: '...x.....x..', hat: 'xooxooxooxoo' },
    bass: [
      { step: 0, tone: 0, durSteps: 3 },
      { step: 3, tone: 'fifth', durSteps: 3 },
      { step: 6, tone: 'seventh', durSteps: 3 },
      { step: 9, tone: 'fifth', durSteps: 2 },
      { step: 11, tone: 'approach', durSteps: 1 },
    ],
    comp: [{ step: 0, durSteps: 12, voicing: 'full', velocity: 0.8 }],
    compTone: 'organ',
  },
  {
    id: 'blues_rock',
    label: '布鲁斯摇滚',
    labelEn: 'Blues Rock',
    group: 'blues',
    description: '直拍八分驱动 + 强力和弦，练吐音与快速换孔',
    defaultBpm: 120,
    minBpm: 80,
    maxBpm: 180,
    beatsPerBar: 4,
    stepsPerBeat: 2,
    swingRatio: 0.5,
    defaultProgression: 'blues12',
    drums: { kick: 'x..xx...', snare: '..x...x.', hat: 'xxxxxxxx' },
    bass: [
      { step: 0, tone: 0, durSteps: 1 },
      { step: 1, tone: 0, durSteps: 1 },
      { step: 2, tone: 7, durSteps: 1 },
      { step: 3, tone: 7, durSteps: 1 },
      { step: 4, tone: 9, durSteps: 1 },
      { step: 5, tone: 9, durSteps: 1 },
      { step: 6, tone: 7, durSteps: 1 },
      { step: 7, tone: 7, durSteps: 1 },
    ],
    comp: [
      { step: 0, durSteps: 1, voicing: 'power', velocity: 1 },
      { step: 2, durSteps: 1, voicing: 'power', velocity: 0.8 },
      { step: 4, durSteps: 1, voicing: 'power', velocity: 1 },
      { step: 6, durSteps: 1, voicing: 'power', velocity: 0.8 },
    ],
    compTone: 'stab',
  },
  {
    id: 'funk',
    label: '放克 Funk',
    labelEn: 'Funk',
    group: 'blues',
    description: '十六分切分律动，练节奏型与短促吐音',
    defaultBpm: 100,
    minBpm: 70,
    maxBpm: 130,
    beatsPerBar: 4,
    stepsPerBeat: 4,
    swingRatio: 0.5,
    defaultProgression: 'blues12',
    drums: {
      kick: 'x..x..x...x..o..',
      snare: '....x..o....x...',
      hat: 'xoxoxoxoxoxoxoxo',
    },
    bass: [
      { step: 0, tone: 0, durSteps: 2 },
      { step: 3, tone: 0, durSteps: 1 },
      { step: 6, tone: 12, durSteps: 1 },
      { step: 8, tone: 10, durSteps: 2 },
      { step: 10, tone: 7, durSteps: 2 },
      { step: 14, tone: 'approach', durSteps: 2 },
    ],
    comp: [
      { step: 2, durSteps: 1, voicing: 'shell', velocity: 0.8 },
      { step: 7, durSteps: 1, voicing: 'shell', velocity: 0.7 },
      { step: 10, durSteps: 1, voicing: 'shell', velocity: 0.9 },
      { step: 15, durSteps: 1, voicing: 'shell', velocity: 0.6 },
    ],
    compTone: 'epiano',
  },
  {
    id: 'jazz_swing',
    label: '爵士 Swing',
    labelEn: 'Jazz Swing',
    group: 'jazz_pop',
    description: 'Walking Bass + Ride 摇摆 + Charleston 和弦，半音阶 ii-V-I 首选',
    defaultBpm: 120,
    minBpm: 70,
    maxBpm: 220,
    beatsPerBar: 4,
    stepsPerBeat: 2,
    swingRatio: 0.667,
    defaultProgression: 'ii_v_i',
    drums: { kick: 'o...o...', snare: '..o...o.', hat: '..x...x.', ride: 'x.xxx.xx' },
    bass: [
      { step: 0, tone: 0, durSteps: 2 },
      { step: 2, tone: 'third', durSteps: 2 },
      { step: 4, tone: 'fifth', durSteps: 2 },
      { step: 6, tone: 'approach', durSteps: 2 },
    ],
    comp: [
      { step: 0, durSteps: 1, voicing: 'shell', velocity: 0.8 },
      { step: 3, durSteps: 2, voicing: 'shell', velocity: 0.7 },
    ],
    compTone: 'epiano',
  },
  {
    id: 'pop_ballad',
    label: '流行抒情',
    labelEn: 'Pop Ballad',
    group: 'jazz_pop',
    description: '慢速直拍 + 柔和长和弦，适合半音阶/复音抒情曲',
    defaultBpm: 76,
    minBpm: 56,
    maxBpm: 110,
    beatsPerBar: 4,
    stepsPerBeat: 2,
    swingRatio: 0.5,
    defaultProgression: 'pop_1564',
    drums: { kick: 'x....xo.', snare: '..x...x.', hat: 'oooooooo' },
    bass: [
      { step: 0, tone: 0, durSteps: 3 },
      { step: 3, tone: 0, durSteps: 1 },
      { step: 4, tone: 'fifth', durSteps: 2 },
      { step: 6, tone: 0, durSteps: 2 },
    ],
    comp: [
      { step: 0, durSteps: 4, voicing: 'full', velocity: 0.75 },
      { step: 4, durSteps: 4, voicing: 'full', velocity: 0.62 },
    ],
    compTone: 'organ',
  },
  {
    id: 'pop_waltz',
    label: '三拍华尔兹',
    labelEn: 'Pop Waltz (3/4)',
    group: 'jazz_pop',
    description: '3/4 拍轻柔三拍律动（低音-和弦-和弦），适合圆舞曲与三拍民谣',
    defaultBpm: 96,
    minBpm: 60,
    maxBpm: 140,
    beatsPerBar: 3,
    stepsPerBeat: 2,
    swingRatio: 0.5,
    defaultProgression: 'pop_1564',
    drums: { kick: 'x.....', snare: '..o.o.', hat: 'o.o.o.' },
    bass: [
      { step: 0, tone: 0, durSteps: 2 },
      { step: 2, tone: 'fifth', durSteps: 2 },
      { step: 4, tone: 0, durSteps: 2 },
    ],
    comp: [
      { step: 0, durSteps: 2, voicing: 'shell', velocity: 0.62 },
      { step: 2, durSteps: 2, voicing: 'full', velocity: 0.55 },
      { step: 4, durSteps: 2, voicing: 'full', velocity: 0.48 },
    ],
    compTone: 'epiano',
  },
];

export const JAM_STYLE_GROUP_LABELS: Record<JamStyleGroup, string> = {
  blues: '布鲁斯',
  jazz_pop: '爵士 / 流行',
};

export function getJamStyle(id: JamStyleId): JamStyle {
  return JAM_STYLES.find((s) => s.id === id) ?? JAM_STYLES[0];
}

export function isJamStyleId(v: unknown): v is JamStyleId {
  return typeof v === 'string' && JAM_STYLES.some((s) => s.id === v);
}

export function isJamProgressionId(v: unknown): v is JamProgressionId {
  return typeof v === 'string' && JAM_PROGRESSIONS.some((p) => p.id === v);
}

/**
 * 根据口琴琴型与调性推荐伴奏调：
 * - 十孔布鲁斯风格 → 二把位（口琴调 + 纯五度），例：C 调口琴配 G 调布鲁斯
 * - 半音阶 / 爵士流行 → 一把位（同调）
 */
export function recommendJamKeyPc(
  harpKeyPc: number,
  isChromaticHarp: boolean,
  styleGroup: JamStyleGroup
): number {
  if (!isChromaticHarp && styleGroup === 'blues') return normalizePc(harpKeyPc + 7);
  return normalizePc(harpKeyPc);
}
