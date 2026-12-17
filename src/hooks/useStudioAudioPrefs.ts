import React from 'react';
import type { AudioEngine } from '../audio/AudioEngine';
import { BUILTIN_DSP_PRESETS, BUILTIN_PRESET_LIST, DspPreset, DspPresetId } from '../core/dspPresets';
import type { LoudnessPresetId } from '../core/loudnessNormalizer';
import type { HarpPocketMode } from '../core/mixPocket';
import { safeGetItem, safeGetJson, safeSetItem, safeSetJson } from '../core/safeStorage';

export const CUSTOM_PRESETS_STORAGE_KEY = 'harpstudio_custom_presets_v1';
const LOUDNESS_PRESET_STORAGE_KEY = 'harpstudio_loudness_preset_v1';
const HARP_POCKET_STORAGE_KEY = 'harpstudio_harp_pocket_v1';

function loadCustomPresets(): DspPreset[] {
  return safeGetJson<DspPreset[]>(CUSTOM_PRESETS_STORAGE_KEY, [], Array.isArray);
}

function loadLoudnessPreset(): LoudnessPresetId {
  const saved = safeGetItem(LOUDNESS_PRESET_STORAGE_KEY);
  if (saved === 'bilibili' || saved === 'douyin' || saved === 'music' || saved === 'original') {
    return saved;
  }
  return 'bilibili';
}

function loadHarpPocketMode(): HarpPocketMode {
  const saved = safeGetItem(HARP_POCKET_STORAGE_KEY);
  if (saved === 'off' || saved === 'gentle' || saved === 'solo') {
    return saved;
  }
  return 'off';
}

export function useStudioAudioPrefs(
  engine: AudioEngine,
  pluginPresets: DspPreset[],
  setStatusMsg: React.Dispatch<React.SetStateAction<string>>,
) {
  const [customPresets, setCustomPresets] = React.useState<DspPreset[]>(() => loadCustomPresets());
  const allPresets = React.useMemo(
    () => [...BUILTIN_PRESET_LIST, ...pluginPresets, ...customPresets],
    [pluginPresets, customPresets],
  );
  const [presetId, setPresetId] = React.useState<DspPresetId>('bright_folk');
  const [editingParams, setEditingParams] = React.useState<DspPreset>(
    () => ({ ...BUILTIN_DSP_PRESETS.bright_folk }),
  );
  const [loudnessPresetId, setLoudnessPresetId] = React.useState<LoudnessPresetId>(
    () => loadLoudnessPreset(),
  );
  const [harpPocketMode, setHarpPocketMode] = React.useState<HarpPocketMode>(
    () => loadHarpPocketMode(),
  );
  const [customIrInfo, setCustomIrInfo] = React.useState<{ name: string; durationSec: number } | null>(
    () => engine.getCustomReverbIrInfo(),
  );

  React.useEffect(() => {
    if (!allPresets.some((p) => p.id === presetId)) {
      const fallback = BUILTIN_DSP_PRESETS.bright_folk;
      setPresetId('bright_folk');
      setEditingParams({ ...fallback });
      engine.setPreset('bright_folk');
      setStatusMsg('当前音色所属插件已停用，已自动切换回清亮民谣预设');
    }
  }, [allPresets, presetId, engine, setStatusMsg]);

  React.useEffect(() => {
    engine.registerCustomPresets([...pluginPresets, ...customPresets]);
    safeSetJson(CUSTOM_PRESETS_STORAGE_KEY, customPresets);
  }, [engine, pluginPresets, customPresets]);

  React.useEffect(() => {
    engine.setExportLoudnessPreset(loudnessPresetId);
    safeSetItem(LOUDNESS_PRESET_STORAGE_KEY, loudnessPresetId);
  }, [engine, loudnessPresetId]);

  React.useEffect(() => {
    engine.setHarpPocketMode(harpPocketMode);
    safeSetItem(HARP_POCKET_STORAGE_KEY, harpPocketMode);
  }, [engine, harpPocketMode]);

  return {
    customPresets,
    setCustomPresets,
    allPresets,
    presetId,
    setPresetId,
    editingParams,
    setEditingParams,
    loudnessPresetId,
    setLoudnessPresetId,
    harpPocketMode,
    setHarpPocketMode,
    customIrInfo,
    setCustomIrInfo,
  };
}
