export type UiScaleTier = 'standard' | 'large' | 'xlarge';

export const UI_SCALE_STORAGE_KEY = 'harpstudio_ui_scale_v1';
export const COMFORT_PRESET_SCALE: UiScaleTier = 'large';

export interface UiScaleOption {
  id: UiScaleTier;
  label: string;
  percentLabel: string;
  factor: number;
}

export const UI_SCALE_OPTIONS: UiScaleOption[] = [
  { id: 'standard', label: '标准', percentLabel: '100%', factor: 1 },
  { id: 'large', label: '大字', percentLabel: '112%', factor: 1.12 },
  { id: 'xlarge', label: '超大', percentLabel: '124%', factor: 1.24 },
];

export function loadUiScalePreference(): UiScaleTier {
  try {
    const val = localStorage.getItem(UI_SCALE_STORAGE_KEY);
    if (val === 'standard' || val === 'large' || val === 'xlarge') {
      return val;
    }
  } catch {
    // ignore
  }
  return 'standard';
}

export function resolveEffectiveUiScale(scale: UiScaleTier): UiScaleTier {
  return scale;
}
