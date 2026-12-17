import React from 'react';
import { AppLocale, I18nDict, TRANSLATIONS } from '../core/i18n';
import { PluginTheme } from '../core/pluginSystem';
import {
  COMFORT_PRESET_SCALE,
  loadUiScalePreference,
  resolveEffectiveUiScale,
  UI_SCALE_STORAGE_KEY,
  UiScaleTier,
} from '../core/uiScale';
import {
  UiExperienceMode,
  loadExperienceMode,
  saveExperienceMode,
} from '../core/experienceMode';
import { safeGetItem, safeSetItem } from '../core/safeStorage';
import { ThemePreference } from '../components/HeaderBar';

export { UI_SCALE_STORAGE_KEY };

export const THEME_STORAGE_KEY = 'harpstudio_theme_v1';
export const UI_MODE_STORAGE_KEY = 'harpstudio_ui_mode_v1';
const LOCALE_STORAGE_KEY = 'harpstudio_locale_v1';
const ONBOARDED_STORAGE_KEY = 'harpstudio_onboarded_v1';
const REDUCED_MOTION_STORAGE_KEY = 'harpstudio_reduced_motion_v1';
const FOCUS_STAGE_STORAGE_KEY = 'harpstudio_focus_stage_v1';
const RIGHT_RAIL_COLLAPSED_STORAGE_KEY = 'harpstudio_right_rail_collapsed_v1';
const SPLIT_RATIO_STORAGE_KEY = 'harpstudio_split_ratio_v1';

const THEME_CSS_VARS = [
  '--hs-bg',
  '--hs-panel',
  '--hs-card',
  '--hs-border',
  '--hs-text',
  '--hs-text-sub',
  '--hs-muted',
  '--hs-accent',
];

function loadThemePreference(): ThemePreference {
  const val = safeGetItem(THEME_STORAGE_KEY);
  return val || 'system';
}

export function loadLocalePreference(): AppLocale {
  const val = safeGetItem(LOCALE_STORAGE_KEY);
  if (val === 'zh' || val === 'en' || val === 'ja') return val;
  return 'zh';
}

export function migrateLegacyElderPreference(storage: Pick<Storage, 'getItem' | 'setItem'>): boolean {
  try {
    if (storage.getItem(UI_MODE_STORAGE_KEY) !== 'elder') return false;
    storage.setItem(UI_MODE_STORAGE_KEY, 'simple');
    storage.setItem(THEME_STORAGE_KEY, 'warm_paper');
    const existingScale = storage.getItem(UI_SCALE_STORAGE_KEY);
    if (!existingScale || existingScale === 'standard') {
      storage.setItem(UI_SCALE_STORAGE_KEY, COMFORT_PRESET_SCALE);
    }
    return true;
  } catch {
    return false;
  }
}

export function useAppPreferences(pluginThemes: PluginTheme[]): {
  uiScale: UiScaleTier;
  setUiScale: React.Dispatch<React.SetStateAction<UiScaleTier>>;
  effectiveUiScale: UiScaleTier;
  themePref: ThemePreference;
  setThemePref: React.Dispatch<React.SetStateAction<ThemePreference>>;
  applyComfortPreset: () => void;
  locale: AppLocale;
  setLocale: React.Dispatch<React.SetStateAction<AppLocale>>;
  t: I18nDict;
  showOnboarding: boolean;
  setShowOnboarding: React.Dispatch<React.SetStateAction<boolean>>;
  reducedMotion: boolean;
  setReducedMotion: React.Dispatch<React.SetStateAction<boolean>>;
  focusStage: boolean;
  setFocusStage: React.Dispatch<React.SetStateAction<boolean>>;
  rightRailCollapsed: boolean;
  setRightRailCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  splitRatio: number;
  setSplitRatio: React.Dispatch<React.SetStateAction<number>>;
  experienceMode: UiExperienceMode;
  setExperienceMode: React.Dispatch<React.SetStateAction<UiExperienceMode>>;
} {
  React.useState(() => {
    try {
      migrateLegacyElderPreference(localStorage);
    } catch {
      // ignore
    }
    return true;
  });

  const [themePref, setThemePref] = React.useState<ThemePreference>(() => loadThemePreference());
  const [uiScale, setUiScale] = React.useState<UiScaleTier>(() => loadUiScalePreference());
  const effectiveUiScale = resolveEffectiveUiScale(uiScale);
  const [locale, setLocale] = React.useState<AppLocale>(() => loadLocalePreference());
  const [showOnboarding, setShowOnboarding] = React.useState(
    () => safeGetItem(ONBOARDED_STORAGE_KEY) !== '1',
  );
  const [reducedMotion, setReducedMotion] = React.useState<boolean>(
    () => safeGetItem(REDUCED_MOTION_STORAGE_KEY) === '1',
  );
  const [focusStage, setFocusStage] = React.useState<boolean>(
    () => safeGetItem(FOCUS_STAGE_STORAGE_KEY) === '1',
  );
  const [rightRailCollapsed, setRightRailCollapsed] = React.useState<boolean>(
    () => safeGetItem(RIGHT_RAIL_COLLAPSED_STORAGE_KEY) === '1',
  );
  const [splitRatio, setSplitRatio] = React.useState<number>(() => {
    const raw = Number(safeGetItem(SPLIT_RATIO_STORAGE_KEY));
    if (Number.isFinite(raw) && raw >= 0.48 && raw <= 0.78) return raw;
    return 0.62;
  });
  const [experienceMode, setExperienceMode] = React.useState<UiExperienceMode>(() =>
    loadExperienceMode(),
  );

  React.useEffect(() => {
    saveExperienceMode(experienceMode);
  }, [experienceMode]);

  React.useEffect(() => {
    safeSetItem(REDUCED_MOTION_STORAGE_KEY, reducedMotion ? '1' : '0');
    document.documentElement.setAttribute('data-reduced-motion', reducedMotion ? 'true' : 'false');
  }, [reducedMotion]);

  React.useEffect(() => {
    safeSetItem(FOCUS_STAGE_STORAGE_KEY, focusStage ? '1' : '0');
  }, [focusStage]);

  React.useEffect(() => {
    safeSetItem(RIGHT_RAIL_COLLAPSED_STORAGE_KEY, rightRailCollapsed ? '1' : '0');
  }, [rightRailCollapsed]);

  React.useEffect(() => {
    safeSetItem(SPLIT_RATIO_STORAGE_KEY, String(splitRatio));
  }, [splitRatio]);

  React.useEffect(() => {
    safeSetItem(LOCALE_STORAGE_KEY, locale);
  }, [locale]);

  React.useEffect(() => {
    safeSetItem(UI_SCALE_STORAGE_KEY, uiScale);
    document.documentElement.setAttribute('data-scale', effectiveUiScale);
  }, [uiScale, effectiveUiScale]);

  React.useEffect(() => {
    const isBuiltinTheme =
      themePref === 'system' ||
      themePref === 'dark' ||
      themePref === 'light' ||
      themePref === 'warm_paper' ||
      themePref === 'vintage';
    if (!isBuiltinTheme && !pluginThemes.some((pt) => pt.id === themePref)) {
      setThemePref('system');
    }
  }, [themePref, pluginThemes]);

  React.useEffect(() => {
    safeSetItem(THEME_STORAGE_KEY, themePref);
    const root = document.documentElement;
    const matchedPluginTheme = pluginThemes.find((pt) => pt.id === themePref);
    if (matchedPluginTheme) {
      root.setAttribute('data-theme', 'plugin');
      const v = matchedPluginTheme.vars;
      root.style.setProperty('--hs-bg', v.bg);
      root.style.setProperty('--hs-panel', v.panel);
      root.style.setProperty('--hs-card', v.card);
      root.style.setProperty('--hs-border', v.border);
      root.style.setProperty('--hs-text', v.text);
      root.style.setProperty('--hs-text-sub', v.textSub);
      root.style.setProperty('--hs-muted', v.muted);
      root.style.setProperty('--hs-accent', v.accent);
      return;
    }

    for (const k of THEME_CSS_VARS) root.style.removeProperty(k);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const resolved =
        themePref === 'system'
          ? mq.matches
            ? 'dark'
            : 'light'
          : themePref === 'light' ||
              themePref === 'warm_paper' ||
              themePref === 'vintage' ||
              themePref === 'dark'
            ? themePref
            : 'dark';
      root.setAttribute('data-theme', resolved);
    };
    applyTheme();
    if (themePref === 'system') {
      mq.addEventListener('change', applyTheme);
      return () => mq.removeEventListener('change', applyTheme);
    }
  }, [themePref, pluginThemes]);

  const applyComfortPreset = React.useCallback(() => {
    setThemePref('warm_paper');
    setUiScale(COMFORT_PRESET_SCALE);
  }, []);

  return {
    uiScale,
    setUiScale,
    effectiveUiScale,
    themePref,
    setThemePref,
    applyComfortPreset,
    locale,
    setLocale,
    t: TRANSLATIONS[locale],
    showOnboarding,
    setShowOnboarding,
    reducedMotion,
    setReducedMotion,
    focusStage,
    setFocusStage,
    rightRailCollapsed,
    setRightRailCollapsed,
    splitRatio,
    setSplitRatio,
    experienceMode,
    setExperienceMode,
  };
}
