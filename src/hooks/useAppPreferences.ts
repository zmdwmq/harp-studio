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
import { ThemePreference, UiMode } from '../components/HeaderBar';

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
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val) return val;
  } catch {
    // ignore
  }
  return 'system';
}

export function loadLocalePreference(): AppLocale {
  try {
    const val = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (val === 'zh' || val === 'en' || val === 'ja') return val;
  } catch {
    // ignore
  }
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
  uiMode: UiMode;
  setUiMode: React.Dispatch<React.SetStateAction<UiMode>>;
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
} {
  React.useState(() => {
    try {
      migrateLegacyElderPreference(localStorage);
    } catch {
      // ignore
    }
    return true;
  });

  const [uiMode, setUiMode] = React.useState<UiMode>(() => {
    try {
      const saved = localStorage.getItem(UI_MODE_STORAGE_KEY);
      if (saved === 'advanced') return 'advanced';
      return 'simple';
    } catch {
      return 'simple';
    }
  });

  const [themePref, setThemePref] = React.useState<ThemePreference>(() => loadThemePreference());
  const [uiScale, setUiScale] = React.useState<UiScaleTier>(() => loadUiScalePreference());
  const effectiveUiScale = resolveEffectiveUiScale(uiScale);
  const [locale, setLocale] = React.useState<AppLocale>(() => loadLocalePreference());
  const [showOnboarding, setShowOnboarding] = React.useState(() => {
    try {
      return localStorage.getItem(ONBOARDED_STORAGE_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [reducedMotion, setReducedMotion] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem(REDUCED_MOTION_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [focusStage, setFocusStage] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem(FOCUS_STAGE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [rightRailCollapsed, setRightRailCollapsed] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem(RIGHT_RAIL_COLLAPSED_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [splitRatio, setSplitRatio] = React.useState<number>(() => {
    try {
      const raw = Number(localStorage.getItem(SPLIT_RATIO_STORAGE_KEY));
      if (Number.isFinite(raw) && raw >= 0.48 && raw <= 0.78) return raw;
    } catch {
      // ignore
    }
    return 0.62;
  });

  React.useEffect(() => {
    try {
      localStorage.setItem(REDUCED_MOTION_STORAGE_KEY, reducedMotion ? '1' : '0');
    } catch {
      // ignore
    }
    document.documentElement.setAttribute('data-reduced-motion', reducedMotion ? 'true' : 'false');
  }, [reducedMotion]);

  React.useEffect(() => {
    try {
      localStorage.setItem(FOCUS_STAGE_STORAGE_KEY, focusStage ? '1' : '0');
    } catch {
      // ignore
    }
  }, [focusStage]);

  React.useEffect(() => {
    try {
      localStorage.setItem(RIGHT_RAIL_COLLAPSED_STORAGE_KEY, rightRailCollapsed ? '1' : '0');
    } catch {
      // ignore
    }
  }, [rightRailCollapsed]);

  React.useEffect(() => {
    try {
      localStorage.setItem(SPLIT_RATIO_STORAGE_KEY, String(splitRatio));
    } catch {
      // ignore
    }
  }, [splitRatio]);

  React.useEffect(() => {
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // ignore
    }
  }, [locale]);

  React.useEffect(() => {
    try {
      localStorage.setItem(UI_MODE_STORAGE_KEY, uiMode);
    } catch {
      // ignore
    }
    document.documentElement.setAttribute('data-ui', uiMode);
  }, [uiMode]);

  React.useEffect(() => {
    try {
      localStorage.setItem(UI_SCALE_STORAGE_KEY, uiScale);
    } catch {
      // ignore
    }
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
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themePref);
    } catch {
      // ignore
    }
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
    setUiMode('simple');
    setThemePref('warm_paper');
    setUiScale(COMFORT_PRESET_SCALE);
  }, []);

  return {
    uiMode,
    setUiMode,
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
  };
}
