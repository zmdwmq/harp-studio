import React from 'react';
import { platformAdapter } from '../adapters/platformAdapter';
import type { AudioEngine, BackingTrackInfo, HarpTrackMeta } from '../audio/AudioEngine';
import { BUILTIN_DSP_PRESETS, DspPreset, DspPresetId } from '../core/dspPresets';
import type { ChromaticTuning, DiatonicTuning, HarmonicaHole, HarmonicaKey, HarmonicaType } from '../core/harmonicaMap';
import type { I18nDict } from '../core/i18n';
import type { TechniqueCoachReport } from '../core/techniqueCoach';
import {
  createTechniqueHistoryEntry,
  recordTechniqueHistoryEntry,
  type TechniqueHistoryEntry,
} from '../core/techniqueHistory';
import { recordPracticeSession } from '../core/practiceStats';

interface UseTrackEditingActionsArgs {
  engine: AudioEngine;
  t: I18nDict;
  tracks: HarpTrackMeta[];
  track: BackingTrackInfo | null;
  harpType: HarmonicaType;
  harpKey: HarmonicaKey;
  diatonicTuning: DiatonicTuning;
  chromaticTuning: ChromaticTuning;
  activePluginHolesC?: HarmonicaHole[];
  activeSongRef: React.MutableRefObject<{ id: string | null; title: string | null }>;
  presetId: DspPresetId;
  setPresetId: React.Dispatch<React.SetStateAction<DspPresetId>>;
  editingParams: DspPreset;
  setEditingParams: React.Dispatch<React.SetStateAction<DspPreset>>;
  customPresets: DspPreset[];
  setCustomPresets: React.Dispatch<React.SetStateAction<DspPreset[]>>;
  setCustomIrInfo: React.Dispatch<React.SetStateAction<{ name: string; durationSec: number } | null>>;
  setTracks: React.Dispatch<React.SetStateAction<HarpTrackMeta[]>>;
  setTechniqueHistory: React.Dispatch<React.SetStateAction<TechniqueHistoryEntry[]>>;
  setCoachEntryId: React.Dispatch<React.SetStateAction<string | null>>;
  setCoachTrackId: React.Dispatch<React.SetStateAction<string | null>>;
  setCoachReport: React.Dispatch<React.SetStateAction<TechniqueCoachReport | null>>;
  setStatusMsg: React.Dispatch<React.SetStateAction<string>>;
}

export function useTrackEditingActions({
  engine,
  t,
  tracks,
  track,
  harpType,
  harpKey,
  diatonicTuning,
  chromaticTuning,
  activePluginHolesC,
  activeSongRef,
  presetId,
  setPresetId,
  editingParams,
  setEditingParams,
  customPresets,
  setCustomPresets,
  setCustomIrInfo,
  setTracks,
  setTechniqueHistory,
  setCoachEntryId,
  setCoachTrackId,
  setCoachReport,
  setStatusMsg,
}: UseTrackEditingActionsArgs) {
  const handleSelectPreset = React.useCallback(
    (p: DspPreset) => {
      setPresetId(p.id);
      setEditingParams({ ...p });
      engine.setPreset(p.id);
      setStatusMsg(`${t.status.presetChanged}${p.name}`);
    },
    [engine, setEditingParams, setPresetId, setStatusMsg, t.status.presetChanged]
  );

  const handleChangeDspParams = (next: DspPreset) => {
    setEditingParams(next);
    engine.applyCustomDspParams(next);
  };

  const handleSaveCustomPreset = (name: string) => {
    const newPreset: DspPreset = {
      ...editingParams,
      id: `custom-${Date.now()}`,
      name,
      subtitle: `${editingParams.highPassHz}Hz / Drive ${Math.round(editingParams.overdriveAmount * 100)}% / Rev ${Math.round(editingParams.reverbWet * 100)}%`,
      isCustom: true,
    };
    const nextList = [...customPresets, newPreset];
    setCustomPresets(nextList);
    engine.registerCustomPresets(nextList);
    setPresetId(newPreset.id);
    setEditingParams(newPreset);
    engine.setPreset(newPreset.id);
    setStatusMsg(`${t.status.templateSaved}${name}`);
  };

  const handleDeleteCustomPreset = (id: DspPresetId) => {
    const nextList = customPresets.filter((c) => c.id !== id);
    setCustomPresets(nextList);
    if (presetId === id) {
      handleSelectPreset(BUILTIN_DSP_PRESETS.bright_folk);
    }
    setStatusMsg(t.status.templateDeleted);
  };

  const handleImportCustomIr = async () => {
    const file = await platformAdapter.openAudioFile();
    if (!file) return;
    try {
      const info = await engine.importCustomReverbIr(file.name, file.data);
      setCustomIrInfo(info);
      const nextParams: DspPreset = {
        ...editingParams,
        reverbType: 'custom_ir',
        customIrName: info.name,
        reverbWet: editingParams.reverbWet > 0.02 ? editingParams.reverbWet : 0.22,
      };
      setEditingParams(nextParams);
      engine.applyCustomDspParams(nextParams);
      setStatusMsg(`✓ 已导入自定义卷积 IR「${info.name}」(${info.durationSec.toFixed(2)}s)`);
    } catch (err) {
      setStatusMsg(`导入自定义 IR 失败：${String(err)}`);
    }
  };

  const handleClearCustomIr = () => {
    engine.clearCustomReverbIr();
    setCustomIrInfo(null);
    if (editingParams.reverbType === 'custom_ir') {
      const nextParams: DspPreset = {
        ...editingParams,
        reverbType: 'warm_studio',
        customIrName: undefined,
      };
      setEditingParams(nextParams);
      engine.applyCustomDspParams(nextParams);
    }
    setStatusMsg('已清除自定义卷积 IR，切回木质棚录空间');
  };

  const handleSmartMasterTrack = (trackId: string) => {
    const res = engine.smartMasterTrack(trackId);
    if (!res) return;
    setCustomPresets((prev) => {
      const next = [...prev.filter((p) => p.id !== res.preset.id), res.preset];
      try {
        localStorage.setItem('harpstudio_custom_presets_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setTracks(engine.getTracks());
    setStatusMsg(`✨ 智能母带润色完成：${res.summary}`);
  };

  const handleAnalyzeTrackTechnique = async (trackId: string) => {
    const pcm = engine.getTrackPcm(trackId);
    const meta = tracks.find((tr) => tr.id === trackId);
    if (!pcm || pcm.samples.length === 0) {
      setStatusMsg('当前音轨暂无可分析的音频数据');
      return;
    }
    const { analyzeHarmonicaTechnique } = await import('../core/techniqueCoach');
    const report = analyzeHarmonicaTechnique(pcm.samples, pcm.sampleRate, {
      trackName: meta?.name ?? '录音轨',
      harmonicaType: harpType,
      harmonicaKey: harpKey,
      diatonicTuning,
      chromaticTuning,
      customHolesC: activePluginHolesC,
      a4Hz: engine.getA4Hz(),
    });
    const entry = createTechniqueHistoryEntry(report, {
      songId: activeSongRef.current.id,
      songTitle:
        activeSongRef.current.title ||
        (track ? track.name.replace(/\.[^.]+$/, '') : meta?.name || '单轨练习'),
      trackName: meta?.name ?? '录音轨',
      harmonicaType: harpType,
      harmonicaKey: harpKey,
    });
    setTechniqueHistory((prev) => recordTechniqueHistoryEntry(entry, prev));
    recordPracticeSession({
      source: 'recording',
      seconds: Math.max(30, Math.round(meta?.durationSec ?? track?.durationSec ?? 60)),
      accuracyPct: report.overallScore,
    });
    setCoachEntryId(entry.id);
    setCoachTrackId(trackId);
    setCoachReport(report);
    setStatusMsg(`✓ 技巧诊断完成：${report.grade} 级 (${report.overallScore} 分) · ${report.summary}`);
  };

  const handleSplitTrackTakes = (trackId: string) => {
    const res = engine.splitTrackIntoTakes(trackId);
    if (!res) return;
    if (res.splitCount <= 1) {
      setStatusMsg('未检测到足够长的静音停顿（>=0.65s），暂无需切分 Take');
      return;
    }
    setTracks(res.tracks);
    setStatusMsg(`✂️ 已自动切分为 ${res.splitCount} 个 Take 片段（已默认开启 Take 1 试听对比）`);
  };

  const handleDenoiseTrack = async (trackId: string) => {
    const res = await engine.denoiseTrack(trackId);
    if (!res) return;
    setTracks(res.tracks);
    setStatusMsg(
      res.usedCapturedProfile
        ? '✓ 已使用实测环境底噪轮廓完成采样级频谱降噪'
        : '✓ 已自动提取低能帧轮廓并完成频谱降噪'
    );
  };

  const handleDeclickTrack = (trackId: string) => {
    const res = engine.declickTrack(trackId);
    if (!res) return;
    setTracks(res.tracks);
    setStatusMsg(
      res.clicksRemoved > 0
        ? `⚡ De-Clicker 已消除 ${res.clicksRemoved} 处瞬态咔哒/口水音尖峰`
        : '未检测到明显瞬态咔哒尖峰，干声已保持原样'
    );
  };

  const handleSilenceTrackRegion = (trackId: string, startSec: number, endSec: number) => {
    const next = engine.silenceTrackRegion(trackId, startSec, endSec);
    if (!next) return;
    setTracks(next);
    setStatusMsg(`已将区间 ${startSec.toFixed(2)}s–${endSec.toFixed(2)}s 静音`);
  };

  const handleTrimTrackRegion = (trackId: string, startSec: number, endSec: number) => {
    const next = engine.trimTrackRegion(trackId, startSec, endSec);
    if (!next) return;
    setTracks(next);
    setStatusMsg(`已裁剪保留区间 ${startSec.toFixed(2)}s–${endSec.toFixed(2)}s（时间轴已自动对齐）`);
  };

  const handleDebreathTrack = (trackId: string) => {
    const res = engine.debreathTrack(trackId);
    if (!res) return;
    setTracks(res.tracks);
    setStatusMsg(
      res.breathRegions > 0
        ? `🌬️ 已智能压低 ${res.breathRegions} 处换气呼吸声 (-12dB)`
        : '未检测到明显独立换气声段，干声保持原样'
    );
  };

  const handleDepopTrack = (trackId: string) => {
    const res = engine.depopTrack(trackId);
    if (!res) return;
    setTracks(res.tracks);
    setStatusMsg(
      res.popsSuppressed > 0
        ? `🛡️ 已动态抑制 ${res.popsSuppressed} 处低频气流喷麦冲击`
        : '未检测到明显低频喷麦冲击，干声保持原样'
    );
  };

  const handleCompTracks = (
    selections: { trackId: string; startSec: number; endSec: number }[],
    options?: { muteSourceTrackIds?: string[] }
  ) => {
    const next = engine.compTracks(selections, options);
    if (!next) {
      setStatusMsg('精选拼合失败：请确认至少包含一个有效时间片段');
      return;
    }
    setTracks(next);
    setStatusMsg(`✓ 已将 ${selections.length} 段精选片段交叉淡入淡出拼合为新主轨`);
  };

  const handleUndoTrackEdit = React.useCallback(() => {
    const prev = engine.undoTrackEdit();
    if (!prev) return;
    setTracks(prev);
    setStatusMsg('↩ 已撤销上一步音轨编辑');
  }, [engine, setStatusMsg, setTracks]);

  const handleRedoTrackEdit = React.useCallback(() => {
    const next = engine.redoTrackEdit();
    if (!next) return;
    setTracks(next);
    setStatusMsg('↪ 已重做音轨编辑');
  }, [engine, setStatusMsg, setTracks]);

  return {
    handleSelectPreset,
    handleChangeDspParams,
    handleSaveCustomPreset,
    handleDeleteCustomPreset,
    handleImportCustomIr,
    handleClearCustomIr,
    handleSmartMasterTrack,
    handleAnalyzeTrackTechnique,
    handleSplitTrackTakes,
    handleDenoiseTrack,
    handleDeclickTrack,
    handleSilenceTrackRegion,
    handleTrimTrackRegion,
    handleDebreathTrack,
    handleDepopTrack,
    handleCompTracks,
    handleUndoTrackEdit,
    handleRedoTrackEdit,
  };
}
