import {
  ChromaticFingeringStrategy,
  ChromaticPatternId,
  ChromaticRangeMode,
  ChromaticRhythmFeel,
} from '../../core/chromaticScales';

export const MASTERY_STORAGE_KEY = 'harpstudio_chromatic_mastery_v1';
export const TEMPLATES_STORAGE_KEY = 'harpstudio_chromatic_templates_v1';
export const CUSTOM_LICKS_STORAGE_KEY = 'harpstudio_chromatic_licks_v1';

export interface CustomLickPreset {
  id: string;
  label: string;
  text: string;
}

export interface MasteryRecord {
  bestAccuracy: number;
  completions: number;
  bestBpm?: number;
  lastPracticedAt?: number;
  slideMistakes?: number;
}

export type MasteryRecordMap = Record<string, MasteryRecord>;

export interface ChromaticPracticeTemplate {
  id: string;
  name: string;
  keyId: string;
  patternId: ChromaticPatternId;
  rangeMode: ChromaticRangeMode;
  fingeringStrategy: ChromaticFingeringStrategy;
  bpm: number;
  rhythmFeel: ChromaticRhythmFeel;
  waitForNote: boolean;
  builtin?: boolean;
}

export const DEFAULT_CHROMATIC_TEMPLATES: ChromaticPracticeTemplate[] = [
  {
    id: 'builtin_warmup_c',
    name: '每日热身 · C半音阶',
    keyId: 'C',
    patternId: 'chromatic_run',
    rangeMode: '2oct',
    fingeringStrategy: 'standard',
    bpm: 84,
    rhythmFeel: 'straight',
    waitForNote: false,
    builtin: true,
  },
  {
    id: 'builtin_jazz_251',
    name: '爵士摇摆 · Eb ii-V-I',
    keyId: 'Eb',
    patternId: 'ii_v_i_guide',
    rangeMode: '1oct',
    fingeringStrategy: 'smooth_breath',
    bpm: 88,
    rhythmFeel: 'swing',
    waitForNote: false,
    builtin: true,
  },
  {
    id: 'builtin_pop_g_major',
    name: '流行热身 · G大调两八度',
    keyId: 'G',
    patternId: 'major',
    rangeMode: '2oct',
    fingeringStrategy: 'standard',
    bpm: 88,
    rhythmFeel: 'straight',
    waitForNote: false,
    builtin: true,
  },
  {
    id: 'builtin_pop_f_dorian',
    name: '流行律动 · F Dorian',
    keyId: 'F',
    patternId: 'dorian',
    rangeMode: '1oct',
    fingeringStrategy: 'smooth_breath',
    bpm: 92,
    rhythmFeel: 'swing',
    waitForNote: false,
    builtin: true,
  },
  {
    id: 'builtin_blues_bb',
    name: '布鲁斯风味 · Bb六声音阶',
    keyId: 'Bb',
    patternId: 'blues',
    rangeMode: '2oct',
    fingeringStrategy: 'smooth_breath',
    bpm: 86,
    rhythmFeel: 'swing',
    waitForNote: false,
    builtin: true,
  },
  {
    id: 'builtin_jazz_bebop_c',
    name: '爵士语汇 · C Bebop 属七',
    keyId: 'C',
    patternId: 'bebop_dom',
    rangeMode: '1oct',
    fingeringStrategy: 'smooth_breath',
    bpm: 100,
    rhythmFeel: 'swing',
    waitForNote: false,
    builtin: true,
  },
  {
    id: 'builtin_cls_harmonic_a',
    name: '古典戏剧 · A和声小调',
    keyId: 'A',
    patternId: 'harmonic_minor',
    rangeMode: '2oct',
    fingeringStrategy: 'standard',
    bpm: 78,
    rhythmFeel: 'straight',
    waitForNote: false,
    builtin: true,
  },
  {
    id: 'builtin_cls_thirds_d',
    name: '古典模进 · D调三度模进',
    keyId: 'D',
    patternId: 'thirds_seq',
    rangeMode: '2oct',
    fingeringStrategy: 'standard',
    bpm: 82,
    rhythmFeel: 'straight',
    waitForNote: false,
    builtin: true,
  },
  {
    id: 'builtin_cls_fourths_ab',
    name: '现代和声 · Ab四度跳进',
    keyId: 'Ab',
    patternId: 'fourths_seq',
    rangeMode: '1oct',
    fingeringStrategy: 'smooth_breath',
    bpm: 76,
    rhythmFeel: 'straight',
    waitForNote: false,
    builtin: true,
  },
  {
    id: 'builtin_octaves_e',
    name: '跨八度控唇 · E调八度大跳',
    keyId: 'E',
    patternId: 'octaves_leap',
    rangeMode: '2oct',
    fingeringStrategy: 'standard',
    bpm: 72,
    rhythmFeel: 'straight',
    waitForNote: true,
    builtin: true,
  },
  {
    id: 'builtin_slide_trill_f',
    name: '推杆敏捷 · F调推杆颤音',
    keyId: 'F',
    patternId: 'slide_trill',
    rangeMode: '1oct',
    fingeringStrategy: 'standard',
    bpm: 96,
    rhythmFeel: 'straight',
    waitForNote: false,
    builtin: true,
  },
  {
    id: 'builtin_mod_sprint_c',
    name: '转调耐力 · 连续半音转调',
    keyId: 'C',
    patternId: 'modulation_sprint',
    rangeMode: '1oct',
    fingeringStrategy: 'smooth_breath',
    bpm: 90,
    rhythmFeel: 'straight',
    waitForNote: false,
    builtin: true,
  },
];

export function loadMasteryMap(): MasteryRecordMap {
  try {
    const raw = localStorage.getItem(MASTERY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as MasteryRecordMap) : {};
  } catch {
    return {};
  }
}

export function clearMasteryMapStorage(): void {
  try {
    localStorage.removeItem(MASTERY_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function loadChromaticTemplates(): ChromaticPracticeTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
    if (!raw) return DEFAULT_CHROMATIC_TEMPLATES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_CHROMATIC_TEMPLATES;
    const custom = parsed.filter((item) => item && !item.builtin) as ChromaticPracticeTemplate[];
    return [...DEFAULT_CHROMATIC_TEMPLATES, ...custom];
  } catch {
    return DEFAULT_CHROMATIC_TEMPLATES;
  }
}

export function loadCustomLicks(): CustomLickPreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_LICKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomLickPreset[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomLicks(licks: CustomLickPreset[]): void {
  try {
    localStorage.setItem(CUSTOM_LICKS_STORAGE_KEY, JSON.stringify(licks));
  } catch {
    // ignore
  }
}

export function saveCustomChromaticTemplates(templates: ChromaticPracticeTemplate[]): void {
  try {
    const custom = templates.filter((t) => !t.builtin);
    localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(custom));
  } catch {
    // ignore
  }
}
