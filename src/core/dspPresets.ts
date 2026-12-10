/**
 * 口琴专属 DSP 预设参数模型与自定义模版支持（纯 TypeScript，零平台依赖）
 */

export type BuiltInPresetId = 'dry' | 'bright_folk' | 'warm_chromatic' | 'chicago_blues';
export type DspPresetId = BuiltInPresetId | (string & {});
export type ReverbType =
  | 'plate'
  | 'hall'
  | 'spring'
  | 'warm_studio'
  | 'concert_hall'
  | 'intimate_club'
  | 'vintage_amp_cab'
  | 'custom_ir';

export interface ReverbSpaceOption {
  id: ReverbType;
  label: string;
  shortBadge: string;
  category: 'acoustic' | 'classic';
  description: string;
}

export const REVERB_SPACE_OPTIONS: ReverbSpaceOption[] = [
  {
    id: 'warm_studio',
    label: '木质棚录',
    shortBadge: 'STUDIO',
    category: 'acoustic',
    description: '密集木质早期反射 + 温暖中低频阻尼，适合日常独奏与流行翻奏',
  },
  {
    id: 'concert_hall',
    label: '大音乐厅',
    shortBadge: 'HALL',
    category: 'acoustic',
    description: '宽声场早期反射 + 柔和预包络与空气感长尾，适合半音阶抒情',
  },
  {
    id: 'intimate_club',
    label: '爵士酒馆',
    shortBadge: 'CLUB',
    category: 'acoustic',
    description: '紧凑近场木质共鸣短尾，保留口琴贴脸质感',
  },
  {
    id: 'vintage_amp_cab',
    label: '音箱箱体',
    shortBadge: 'AMP CAB',
    category: 'acoustic',
    description: '电子管吉他音箱纸盆谐振 + 短弹簧余韵，适合芝加哥布鲁斯',
  },
  {
    id: 'custom_ir',
    label: '自定义 IR',
    shortBadge: 'CUSTOM',
    category: 'acoustic',
    description: '使用用户导入的本地 .wav 声学脉冲响应',
  },
  {
    id: 'plate',
    label: '板式 Plate',
    shortBadge: 'PLATE',
    category: 'classic',
    description: '经典致密金属板式混响',
  },
  {
    id: 'hall',
    label: '厅堂 Hall',
    shortBadge: 'HALL',
    category: 'classic',
    description: '经典算法厅堂混响',
  },
  {
    id: 'spring',
    label: '弹簧 Spring',
    shortBadge: 'SPRING',
    category: 'classic',
    description: '经典复古弹簧混响',
  },
];

export interface DspPreset {
  id: DspPresetId;
  name: string;
  subtitle: string;
  isCustom?: boolean;
  highPassHz: number;
  lowPassHz: number;
  eqLowDb: number;
  eqMidFreq: number;
  eqMidDb: number;
  eqHighDb: number;
  compThresholdDb: number;
  compRatio: number;
  overdriveAmount: number; // 0 ~ 1
  reverbWet: number; // 0 ~ 1
  reverbDecaySec: number;
  reverbType?: ReverbType;
  customIrName?: string;
  preDelayMs?: number;
  delayMs: number;
  delayFeedback: number;
}

export const BUILTIN_DSP_PRESETS: Record<BuiltInPresetId, DspPreset> = {
  dry: {
    id: 'dry',
    name: '干声无损',
    subtitle: '仅防喷高通与防爆音保护，适合练琴与后期',
    highPassHz: 60,
    lowPassHz: 18000,
    eqLowDb: 0,
    eqMidFreq: 1000,
    eqMidDb: 0,
    eqHighDb: 0,
    compThresholdDb: -6,
    compRatio: 1.5,
    overdriveAmount: 0,
    reverbWet: 0,
    reverbDecaySec: 0.5,
    delayMs: 0,
    delayFeedback: 0,
  },
  bright_folk: {
    id: 'bright_folk',
    name: '清亮独奏',
    subtitle: '流行/民谣十孔 & 24孔复音专属，通透防刺耳',
    highPassHz: 85,
    lowPassHz: 16000,
    eqLowDb: -2,
    eqMidFreq: 3800,
    eqMidDb: -1.5,
    eqHighDb: 2.2,
    compThresholdDb: -18,
    compRatio: 3.0,
    overdriveAmount: 0,
    reverbWet: 0.18,
    reverbDecaySec: 1.4,
    reverbType: 'warm_studio',
    preDelayMs: 16,
    delayMs: 0,
    delayFeedback: 0,
  },
  warm_chromatic: {
    id: 'warm_chromatic',
    name: '温暖半音阶',
    subtitle: '爵士/抒情半音阶，保留弱奏细节与丝滑质感',
    highPassHz: 75,
    lowPassHz: 11000,
    eqLowDb: 1.5,
    eqMidFreq: 400,
    eqMidDb: 1.5,
    eqHighDb: -2.0,
    compThresholdDb: -20,
    compRatio: 3.5,
    overdriveAmount: 0,
    reverbWet: 0.24,
    reverbDecaySec: 1.8,
    reverbType: 'concert_hall',
    preDelayMs: 24,
    delayMs: 0,
    delayFeedback: 0,
  },
  chicago_blues: {
    id: 'chicago_blues',
    name: '芝加哥布鲁斯',
    subtitle: '子弹头麦 + 电子管音箱过载 + 短延迟空间感',
    highPassHz: 120,
    lowPassHz: 4500,
    eqLowDb: -3,
    eqMidFreq: 950,
    eqMidDb: 5.0,
    eqHighDb: -4.0,
    compThresholdDb: -22,
    compRatio: 4.5,
    overdriveAmount: 0.65,
    reverbWet: 0.14,
    reverbDecaySec: 1.1,
    reverbType: 'vintage_amp_cab',
    preDelayMs: 20,
    delayMs: 95,
    delayFeedback: 0.16,
  },
};

export const BUILTIN_PRESET_LIST: DspPreset[] = Object.values(BUILTIN_DSP_PRESETS);

/** 兼容旧引用 */
export const DSP_PRESETS = BUILTIN_DSP_PRESETS;
