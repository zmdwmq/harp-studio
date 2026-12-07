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
