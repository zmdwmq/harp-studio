import type {
  BeatAccentLevel,
  MetronomeGroovePattern,
  MetronomePolyrhythm,
  MetronomeSound,
  MetronomeSubdivision,
  MetronomeTrainerConfig,
} from '../audio/Metronome';
import { DEFAULT_CUSTOM_GROOVE_MASK, getDefaultBeatPattern } from '../audio/Metronome';
import type { PluginMetronomePreset } from './pluginSystem';

export interface MetronomeSectionItem {
  id: string;
  label: string;
  bars: number;
  bpm: number;
  beatsPerBar?: number;
  muted?: boolean;
}

export const DEFAULT_SECTION_MAP: MetronomeSectionItem[] = [
  { id: 'sec_a', label: 'A段 (主歌)', bars: 4, bpm: 88, beatsPerBar: 4 },
  { id: 'sec_b', label: 'B段 (副歌)', bars: 4, bpm: 98, beatsPerBar: 4 },
];

export interface MetronomeSavedPrefs {
  bpm: number;
  beatsPerBar: number;
  subdivision: MetronomeSubdivision;
  sound: MetronomeSound;
  volume: number;
  pan: number;
  beatPattern: BeatAccentLevel[];
  gapPlayBars: number;
  gapMuteBars: number;
  randomDropRate: number;
  swingRatio: number;
  subVolumeRatio: number;
  trainer: MetronomeTrainerConfig;
  groovePattern: MetronomeGroovePattern;
  customGrooveMask: number[];
  polyrhythm: MetronomePolyrhythm;
  rhythmCoachEnabled: boolean;
  followBackingPlay: boolean;
  abLockEnabled: boolean;
  beat1OffsetMs: number;
  sectionMapEnabled: boolean;
  sectionMap: MetronomeSectionItem[];
  blues12Bar: boolean;
  visualPendulum: boolean;
  goalMinutes: number;
}

export interface CustomMetronomePreset extends PluginMetronomePreset {
  isCustom: true;
  beatPattern?: BeatAccentLevel[];
  swingRatio?: number;
  groovePattern?: MetronomeGroovePattern;
  customGrooveMask?: number[];
}

const PREFS_KEY = 'harpstudio_metro_prefs_v1';
const DAILY_STATS_KEY = 'harpstudio_metro_daily_stats_v1';

export interface TodayMetroStats {
  date: string;
  bars: number;
}

function getTodayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function loadTodayMetroStats(): TodayMetroStats {
  const today = getTodayDateKey();
  try {
    const raw = localStorage.getItem(DAILY_STATS_KEY);
    if (!raw) return { date: today, bars: 0 };
    const parsed = JSON.parse(raw) as Partial<TodayMetroStats>;
    if (parsed.date !== today || typeof parsed.bars !== 'number') {
      return { date: today, bars: 0 };
    }
    return { date: today, bars: Math.max(0, Math.floor(parsed.bars)) };
  } catch {
    return { date: today, bars: 0 };
  }
}

export function incrementTodayMetroBars(): TodayMetroStats {
  const cur = loadTodayMetroStats();
  const next = { date: cur.date, bars: cur.bars + 1 };
  try {
    localStorage.setItem(DAILY_STATS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}
const CUSTOM_PRESETS_KEY = 'harpstudio_metro_custom_presets_v1';

export const DEFAULT_METRONOME_PREFS: MetronomeSavedPrefs = {
  bpm: 90,
  beatsPerBar: 4,
  subdivision: 'quarter',
  sound: 'woodblock',
  volume: 0.5,
  pan: 0,
  beatPattern: getDefaultBeatPattern(4),
  gapPlayBars: 0,
  gapMuteBars: 0,
  randomDropRate: 0,
  swingRatio: 0.667,
  subVolumeRatio: 0.55,
  trainer: {
    enabled: false,
    targetBpm: 140,
    stepBpm: 5,
    everyBars: 4,
    mode: 'up',
  },
  groovePattern: 'none',
  customGrooveMask: [...DEFAULT_CUSTOM_GROOVE_MASK],
  polyrhythm: 'off',
  rhythmCoachEnabled: false,
  followBackingPlay: false,
  abLockEnabled: false,
  beat1OffsetMs: 0,
  sectionMapEnabled: false,
  sectionMap: DEFAULT_SECTION_MAP.map((s) => ({ ...s })),
  blues12Bar: false,
  visualPendulum: false,
  goalMinutes: 0,
};

export function loadMetronomePrefs(): MetronomeSavedPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_METRONOME_PREFS;
    const parsed = JSON.parse(raw) as Partial<MetronomeSavedPrefs>;
    const beatsPerBar =
      typeof parsed.beatsPerBar === 'number' && parsed.beatsPerBar >= 2 && parsed.beatsPerBar <= 12
        ? parsed.beatsPerBar
        : DEFAULT_METRONOME_PREFS.beatsPerBar;
    const beatPattern =
      Array.isArray(parsed.beatPattern) && parsed.beatPattern.length === beatsPerBar
        ? parsed.beatPattern
        : getDefaultBeatPattern(beatsPerBar);
    return {
      ...DEFAULT_METRONOME_PREFS,
      ...parsed,
      beatsPerBar,
      beatPattern,
      bpm:
        typeof parsed.bpm === 'number'
          ? Math.max(40, Math.min(220, Math.round(parsed.bpm)))
          : DEFAULT_METRONOME_PREFS.bpm,
      volume:
        typeof parsed.volume === 'number'
          ? Math.max(0, Math.min(1, parsed.volume))
          : DEFAULT_METRONOME_PREFS.volume,
      pan:
        typeof parsed.pan === 'number'
          ? Math.max(-1, Math.min(1, parsed.pan))
          : 0,
      randomDropRate:
        typeof parsed.randomDropRate === 'number'
          ? Math.max(0, Math.min(0.6, parsed.randomDropRate))
          : 0,
      swingRatio:
        typeof parsed.swingRatio === 'number'
          ? Math.max(0.5, Math.min(0.75, parsed.swingRatio))
          : 0.667,
      subVolumeRatio:
        typeof parsed.subVolumeRatio === 'number'
          ? Math.max(0, Math.min(1, parsed.subVolumeRatio))
          : 0.55,
      customGrooveMask:
        Array.isArray(parsed.customGrooveMask) && parsed.customGrooveMask.length === 16
          ? parsed.customGrooveMask.map((v) => (v === 2 ? 2 : v === 1 ? 1 : 0))
          : [...DEFAULT_CUSTOM_GROOVE_MASK],
      beat1OffsetMs:
        typeof parsed.beat1OffsetMs === 'number'
          ? Math.max(-300, Math.min(300, Math.round(parsed.beat1OffsetMs)))
          : 0,
      sectionMap:
        Array.isArray(parsed.sectionMap) && parsed.sectionMap.length > 0
          ? parsed.sectionMap
          : DEFAULT_SECTION_MAP.map((s) => ({ ...s })),
      trainer: {
        ...DEFAULT_METRONOME_PREFS.trainer,
        ...(parsed.trainer ?? {}),
      },
    };
  } catch {
    return DEFAULT_METRONOME_PREFS;
  }
}

export function saveMetronomePrefs(prefs: MetronomeSavedPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export function loadCustomMetronomePresets(): CustomMetronomePreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomMetronomePreset[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomMetronomePresets(list: CustomMetronomePreset[]): void {
  try {
    localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export const BLUES_12_BAR_CHORDS = [
  'I', 'I', 'I', 'I',
  'IV', 'IV', 'I', 'I',
  'V', 'IV', 'I', 'V',
] as const;

export function getBluesBarChord(barCount: number): { barInCycle: number; chord: string } {
  const idx = Math.max(0, barCount - 1) % 12;
  return {
    barInCycle: idx + 1,
    chord: BLUES_12_BAR_CHORDS[idx],
  };
}

export interface ResolvedSectionState {
  section: MetronomeSectionItem;
  index: number;
  barInSection: number;
  barsRemaining: number;
  nextSection: MetronomeSectionItem;
}

export function resolveSectionAtBar(
  barCount: number,
  sections: MetronomeSectionItem[]
): ResolvedSectionState | null {
  const valid = sections.filter((s) => s.bars > 0);
  if (valid.length === 0) return null;
  const totalBars = valid.reduce((acc, s) => acc + Math.max(1, s.bars), 0);
  const pos = (Math.max(1, barCount) - 1) % totalBars;
  let cursor = 0;
  for (let i = 0; i < valid.length; i++) {
    const s = valid[i];
    const len = Math.max(1, s.bars);
    if (pos < cursor + len) {
      const barInSection = pos - cursor + 1;
      return {
        section: s,
        index: i,
        barInSection,
        barsRemaining: len - barInSection,
        nextSection: valid[(i + 1) % valid.length],
      };
    }
    cursor += len;
  }
  return null;
}

export interface PracticeRoutinePreset {
  id: string;
  name: string;
  description: string;
  bpm: number;
  beatsPerBar: number;
  subdivision: MetronomeSubdivision;
  sound: MetronomeSound;
  gapPlayBars: number;
  gapMuteBars: number;
  randomDropRate: number;
  blues12Bar: boolean;
  goalMinutes: number;
  trainer: MetronomeTrainerConfig;
}

export const PRACTICE_ROUTINES: PracticeRoutinePreset[] = [
  {
    id: 'routine_warmup_ladder',
    name: '热身金字塔 (80→115)',
    description: '每4小节+5 BPM，升至115再降回巩固',
    bpm: 80,
    beatsPerBar: 4,
    subdivision: 'eighth',
    sound: 'woodblock',
    gapPlayBars: 0,
    gapMuteBars: 0,
    randomDropRate: 0,
    blues12Bar: false,
    goalMinutes: 5,
    trainer: { enabled: true, targetBpm: 115, stepBpm: 5, everyBars: 4, mode: 'pyramid' },
  },
  {
    id: 'routine_blues_12bar',
    name: '12小节 Blues 实战',
    description: '4/4 Shuffle + 架子鼓 + I-IV-V 提示',
    bpm: 88,
    beatsPerBar: 4,
    subdivision: 'swing',
    sound: 'drumkit',
    gapPlayBars: 0,
    gapMuteBars: 0,
    randomDropRate: 0,
    blues12Bar: true,
    goalMinutes: 5,
    trainer: { enabled: false, targetBpm: 140, stepBpm: 5, everyBars: 4, mode: 'up' },
  },
  {
    id: 'routine_silent_gap',
    name: '内心稳拍盲打 (3+1)',
    description: '响3小节停1小节 + 15%随机掉拍',
    bpm: 92,
    beatsPerBar: 4,
    subdivision: 'quarter',
    sound: 'shaker',
    gapPlayBars: 3,
    gapMuteBars: 1,
    randomDropRate: 0.15,
    blues12Bar: false,
    goalMinutes: 3,
    trainer: { enabled: false, targetBpm: 140, stepBpm: 5, everyBars: 4, mode: 'up' },
  },
];

/**
 * 计算当前起音时间相对最近节拍点的毫秒偏差（负值=抢拍，正值=拖拍）
 */
export function computeBeatTimingOffsetMs(
  nowMs: number,
  lastBeatMs: number,
  beatIntervalMs: number
): number {
  if (beatIntervalMs <= 0) return 0;
  let diff = (nowMs - lastBeatMs) % beatIntervalMs;
  if (diff < 0) diff += beatIntervalMs;
  if (diff > beatIntervalMs / 2) {
    diff -= beatIntervalMs;
  }
  return Math.round(diff);
}

/**
 * 从单声道 PCM 采样中基于能量包络差分自相关估算 BPM（60–180 BPM）
 */
export function estimateBpmFromPcm(samples: Float32Array, sampleRate: number): number | null {
  if (!samples.length || sampleRate <= 0) return null;
  const maxSamples = Math.min(samples.length, Math.floor(sampleRate * 45));
  const hop = Math.max(1, Math.floor(sampleRate * 0.01)); // 10ms hop (~100Hz envelope)
  const frameCount = Math.floor(maxSamples / hop);
  if (frameCount < 250) return null; // < 2.5s

  const env = new Float32Array(frameCount);
  for (let i = 0; i < frameCount; i++) {
    let sum = 0;
    const start = i * hop;
    const end = Math.min(maxSamples, start + hop);
    for (let j = start; j < end; j++) {
      const s = samples[j];
      sum += s * s;
    }
    env[i] = Math.sqrt(sum / Math.max(1, end - start));
  }

  // 半波整流能量差分（突出起音瞬态）
  const onset = new Float32Array(frameCount);
  let meanOnset = 0;
  for (let i = 1; i < frameCount; i++) {
    const d = env[i] - env[i - 1];
    onset[i] = d > 0 ? d : 0;
    meanOnset += onset[i];
  }
  meanOnset /= frameCount;
  if (meanOnset <= 1e-5) return null;

  const envRate = sampleRate / hop;
  const minLag = Math.max(1, Math.floor((envRate * 60) / 180));
  const maxLag = Math.min(frameCount - 2, Math.ceil((envRate * 60) / 60));

  let bestLag = -1;
  let bestScore = -1;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    const n = frameCount - lag;
    for (let i = 0; i < n; i++) {
      corr += onset[i] * onset[i + lag];
    }
    const norm = corr / n;
    if (norm > bestScore) {
      bestScore = norm;
      bestLag = lag;
    }
  }
  if (bestLag <= 0 || bestScore <= 0) return null;
  let bpm = (envRate * 60) / bestLag;
  while (bpm < 65) bpm *= 2;
  while (bpm > 175) bpm /= 2;
  return Math.max(40, Math.min(220, Math.round(bpm)));
}
