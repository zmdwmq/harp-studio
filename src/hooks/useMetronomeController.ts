import React from 'react';
import {
  AudioEngine,
  BeatAccentLevel,
  MetronomeGroovePattern,
  MetronomePolyrhythm,
  MetronomeSound,
  MetronomeSubdivision,
  MetronomeTrainerConfig,
  getDefaultBeatPattern,
} from '../audio/AudioEngine';
import {
  CustomMetronomePreset,
  MetronomeSectionItem,
  computeBeatTimingOffsetMs,
  incrementTodayMetroBars,
  loadCustomMetronomePresets,
  loadMetronomePrefs,
  loadTodayMetroStats,
  resolveSectionAtBar,
  saveCustomMetronomePresets,
  saveMetronomePrefs,
} from '../core/metronomePresets';
import type { PluginMetronomePreset } from '../core/pluginSystem';

export interface RhythmCoachStats {
  lastOffsetMs: number | null;
  hitCount: number;
  onTimeCount: number;
  sumOffsetMs: number;
  recentOffsets: number[];
}

export interface UseMetronomeControllerOptions {
  engine: AudioEngine;
  micActive: boolean;
  meterRms: number;
  metronomePluginEnabled: boolean;
  setStatusMsg: React.Dispatch<React.SetStateAction<string>>;
}

/**
 * 集中管理节拍器状态、localStorage 持久化、节奏教练实时偏差统计、多段曲式小节编排及个人预设。
 */
export function useMetronomeController({
  engine,
  micActive,
  meterRms,
  metronomePluginEnabled,
  setStatusMsg,
}: UseMetronomeControllerOptions) {
  const initialMetroPrefs = React.useMemo(() => loadMetronomePrefs(), []);
  const [metroEnabled, setMetroEnabled] = React.useState(false);
  const [metroBpm, setMetroBpm] = React.useState(initialMetroPrefs.bpm);
  const [metroBeats, setMetroBeats] = React.useState(initialMetroPrefs.beatsPerBar);
  const [metroSubdivision, setMetroSubdivision] = React.useState<MetronomeSubdivision>(
    initialMetroPrefs.subdivision
  );
  const [metroSound, setMetroSound] = React.useState<MetronomeSound>(initialMetroPrefs.sound);
  const [metroVol, setMetroVol] = React.useState(initialMetroPrefs.volume);
  const [metroPan, setMetroPan] = React.useState(initialMetroPrefs.pan);
  const [todayMetroBars, setTodayMetroBars] = React.useState<number>(
    () => loadTodayMetroStats().bars
  );
  const lastCountedBarRef = React.useRef<number>(0);
  const preMuteMetroVolRef = React.useRef(initialMetroPrefs.volume > 0 ? initialMetroPrefs.volume : 0.5);
  const [currentBeat, setCurrentBeat] = React.useState(-1);
  const [metroSubStep, setMetroSubStep] = React.useState(0);
  const [metroSubStepsPerBeat, setMetroSubStepsPerBeat] = React.useState(1);
  const [metroBarCount, setMetroBarCount] = React.useState(0);
  const [metroIsGapMuted, setMetroIsGapMuted] = React.useState(false);
  const [metroIsRandomMuted, setMetroIsRandomMuted] = React.useState(false);
  const [metroBeatPattern, setMetroBeatPattern] = React.useState<BeatAccentLevel[]>(
    initialMetroPrefs.beatPattern
  );
  const [metroGapPlayBars, setMetroGapPlayBars] = React.useState(initialMetroPrefs.gapPlayBars);
  const [metroGapMuteBars, setMetroGapMuteBars] = React.useState(initialMetroPrefs.gapMuteBars);
  const [metroRandomDropRate, setMetroRandomDropRate] = React.useState(
    initialMetroPrefs.randomDropRate
  );
  const [metroSwingRatio, setMetroSwingRatio] = React.useState(initialMetroPrefs.swingRatio);
  const [metroSubVolumeRatio, setMetroSubVolumeRatio] = React.useState(
    initialMetroPrefs.subVolumeRatio
  );
  const [metroTrainer, setMetroTrainer] = React.useState<MetronomeTrainerConfig>(
    initialMetroPrefs.trainer
  );
  const [metroBlues12Bar, setMetroBlues12Bar] = React.useState(initialMetroPrefs.blues12Bar);
  const [metroVisualPendulum, setMetroVisualPendulum] = React.useState(
    initialMetroPrefs.visualPendulum
  );
  const [metroGoalMinutes, setMetroGoalMinutes] = React.useState(initialMetroPrefs.goalMinutes);
  const [metroGroovePattern, setMetroGroovePattern] = React.useState<MetronomeGroovePattern>(
    initialMetroPrefs.groovePattern
  );
  const [metroCustomGrooveMask, setMetroCustomGrooveMask] = React.useState<number[]>(
    initialMetroPrefs.customGrooveMask
  );
  const [metroPolyrhythm, setMetroPolyrhythm] = React.useState<MetronomePolyrhythm>(
    initialMetroPrefs.polyrhythm
  );
  const [metroRhythmCoachEnabled, setMetroRhythmCoachEnabled] = React.useState(
    initialMetroPrefs.rhythmCoachEnabled
  );
  const [metroFollowBackingPlay, setMetroFollowBackingPlay] = React.useState(
    initialMetroPrefs.followBackingPlay
  );
  const [metroAbLockEnabled, setMetroAbLockEnabled] = React.useState(
    initialMetroPrefs.abLockEnabled
  );
  const [metroBeat1OffsetMs, setMetroBeat1OffsetMs] = React.useState(
    initialMetroPrefs.beat1OffsetMs
  );
  const [metroSectionMapEnabled, setMetroSectionMapEnabled] = React.useState(
    initialMetroPrefs.sectionMapEnabled
  );
  const [metroSectionMap, setMetroSectionMap] = React.useState<MetronomeSectionItem[]>(
    initialMetroPrefs.sectionMap
  );
  const prevPlayTimeRef = React.useRef<number>(0);
  const lastSectionIdRef = React.useRef<string | null>(null);
  const lastBeatPerfMsRef = React.useRef<number>(0);
  const prevCoachRmsRef = React.useRef<number>(0);
  const lastCoachOnsetMsRef = React.useRef<number>(0);
  const [rhythmCoachStats, setRhythmCoachStats] = React.useState<RhythmCoachStats>({
    lastOffsetMs: null,
    hitCount: 0,
    onTimeCount: 0,
    sumOffsetMs: 0,
    recentOffsets: [],
  });
  const [customMetroPresets, setCustomMetroPresets] = React.useState<CustomMetronomePreset[]>(() =>
    loadCustomMetronomePresets()
  );
  const [syncedTempoBus, setSyncedTempoBus] = React.useState<{
    bpm: number;
    isSwing: boolean;
    nonce: number;
  } | null>(null);

  React.useEffect(() => {
    saveMetronomePrefs({
      bpm: metroBpm,
      beatsPerBar: metroBeats,
      subdivision: metroSubdivision,
      sound: metroSound,
      volume: metroVol,
      pan: metroPan,
      beatPattern: metroBeatPattern,
      gapPlayBars: metroGapPlayBars,
      gapMuteBars: metroGapMuteBars,
      randomDropRate: metroRandomDropRate,
      swingRatio: metroSwingRatio,
      subVolumeRatio: metroSubVolumeRatio,
      trainer: metroTrainer,
      groovePattern: metroGroovePattern,
      customGrooveMask: metroCustomGrooveMask,
      polyrhythm: metroPolyrhythm,
      rhythmCoachEnabled: metroRhythmCoachEnabled,
      followBackingPlay: metroFollowBackingPlay,
      abLockEnabled: metroAbLockEnabled,
      beat1OffsetMs: metroBeat1OffsetMs,
      sectionMapEnabled: metroSectionMapEnabled,
      sectionMap: metroSectionMap,
      blues12Bar: metroBlues12Bar,
      visualPendulum: metroVisualPendulum,
      goalMinutes: metroGoalMinutes,
    });
  }, [
    metroBpm,
    metroBeats,
    metroSubdivision,
    metroSound,
    metroVol,
    metroPan,
    metroBeatPattern,
    metroGapPlayBars,
    metroGapMuteBars,
    metroRandomDropRate,
    metroSwingRatio,
    metroSubVolumeRatio,
    metroTrainer,
    metroGroovePattern,
    metroCustomGrooveMask,
    metroPolyrhythm,
    metroRhythmCoachEnabled,
    metroFollowBackingPlay,
    metroAbLockEnabled,
    metroBeat1OffsetMs,
    metroSectionMapEnabled,
    metroSectionMap,
    metroBlues12Bar,
    metroVisualPendulum,
    metroGoalMinutes,
  ]);

  React.useEffect(() => {
    if (!metroRhythmCoachEnabled || !metroEnabled || !micActive) {
      prevCoachRmsRef.current = meterRms;
      return;
    }
    const prevRms = prevCoachRmsRef.current;
    prevCoachRmsRef.current = meterRms;
    const now = performance.now();
    const isOnset =
      meterRms > 0.025 &&
      meterRms > prevRms * 1.45 &&
      now - lastCoachOnsetMsRef.current > 140 &&
      lastBeatPerfMsRef.current > 0;
    if (isOnset) {
      lastCoachOnsetMsRef.current = now;
      const beatIntervalMs = 60000 / Math.max(40, metroBpm);
      const offsetMs = computeBeatTimingOffsetMs(now, lastBeatPerfMsRef.current, beatIntervalMs);
      setRhythmCoachStats((prev) => ({
        lastOffsetMs: offsetMs,
        hitCount: prev.hitCount + 1,
        onTimeCount: prev.onTimeCount + (Math.abs(offsetMs) <= 25 ? 1 : 0),
        sumOffsetMs: prev.sumOffsetMs + offsetMs,
        recentOffsets: [...prev.recentOffsets.slice(-7), offsetMs],
      }));
    }
  }, [meterRms, metroRhythmCoachEnabled, metroEnabled, micActive, metroBpm]);

  React.useEffect(() => {
    if (!metroEnabled) {
      setRhythmCoachStats({
        lastOffsetMs: null,
        hitCount: 0,
        onTimeCount: 0,
        sumOffsetMs: 0,
        recentOffsets: [],
      });
      lastSectionIdRef.current = null;
      lastCountedBarRef.current = 0;
      engine.setMetronomeConfig({ forceMute: false });
    }
  }, [metroEnabled, engine]);

  React.useEffect(() => {
    if (metroEnabled && metroBarCount > 0 && metroBarCount !== lastCountedBarRef.current) {
      lastCountedBarRef.current = metroBarCount;
      setTodayMetroBars(incrementTodayMetroBars().bars);
    }
  }, [metroEnabled, metroBarCount]);

  // 多段曲式小节编排自动切速与静音
  React.useEffect(() => {
    if (!metroSectionMapEnabled || !metroEnabled || metroBarCount <= 0) {
      engine.setMetronomeConfig({ forceMute: false });
      return;
    }
    const resolved = resolveSectionAtBar(metroBarCount, metroSectionMap);
    if (!resolved) return;
    const key = `${resolved.index}:${resolved.section.id}`;
    if (lastSectionIdRef.current !== key) {
      lastSectionIdRef.current = key;
      const targetBpm = Math.max(40, Math.min(220, resolved.section.bpm));
      if (targetBpm !== metroBpm) {
        setMetroBpm(targetBpm);
        engine.setMetronomeConfig({ bpm: targetBpm });
      }
      if (resolved.section.beatsPerBar && resolved.section.beatsPerBar !== metroBeats) {
        const nextPat = getDefaultBeatPattern(resolved.section.beatsPerBar);
        setMetroBeats(resolved.section.beatsPerBar);
        setMetroBeatPattern(nextPat);
        engine.setMetronomeConfig({
          beatsPerBar: resolved.section.beatsPerBar,
          beatPattern: nextPat,
        });
      }
      engine.setMetronomeConfig({ forceMute: Boolean(resolved.section.muted) });
    }
  }, [metroSectionMapEnabled, metroEnabled, metroBarCount, metroSectionMap, metroBpm, metroBeats, engine]);

  React.useEffect(() => {
    if (!metronomePluginEnabled && metroEnabled) {
      setMetroEnabled(false);
      engine.setMetronomeConfig({ enabled: false });
    }
  }, [metronomePluginEnabled, metroEnabled, engine]);

  const handleApplyMetronomePreset = React.useCallback(
    (preset: PluginMetronomePreset | CustomMetronomePreset) => {
      setMetroBpm(preset.bpm);
      setMetroBeats(preset.beatsPerBar);
      setMetroSubdivision(preset.subdivision);
      if (preset.sound) {
        setMetroSound(preset.sound);
      }
      const customBeatPattern =
        'beatPattern' in preset &&
        Array.isArray(preset.beatPattern) &&
        preset.beatPattern.length === preset.beatsPerBar
          ? preset.beatPattern
          : null;
      const nextPattern = customBeatPattern ?? getDefaultBeatPattern(preset.beatsPerBar);
      setMetroBeatPattern(nextPattern);
      const nextSwing =
        'swingRatio' in preset && typeof preset.swingRatio === 'number'
          ? preset.swingRatio
          : metroSwingRatio;
      if ('swingRatio' in preset && typeof preset.swingRatio === 'number') {
        setMetroSwingRatio(preset.swingRatio);
      }
      const nextGroove =
        'groovePattern' in preset && preset.groovePattern ? preset.groovePattern : 'none';
      const nextCustomMask =
        'customGrooveMask' in preset &&
        Array.isArray(preset.customGrooveMask) &&
        preset.customGrooveMask.length === 16
          ? preset.customGrooveMask
          : metroCustomGrooveMask;
      setMetroGroovePattern(nextGroove);
      setMetroCustomGrooveMask(nextCustomMask);
      engine.setMetronomeConfig({
        bpm: preset.bpm,
        beatsPerBar: preset.beatsPerBar,
        subdivision: preset.subdivision,
        beatPattern: nextPattern,
        swingRatio: nextSwing,
        groovePattern: nextGroove,
        customGrooveMask: nextCustomMask,
        ...(preset.sound ? { sound: preset.sound } : {}),
      });
      setStatusMsg(`已应用节拍预设：${preset.name} (${preset.bpm} BPM)`);
    },
    [engine, metroSwingRatio, metroCustomGrooveMask, setStatusMsg]
  );

  const handleSaveCustomMetronomePreset = React.useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const nextPreset: CustomMetronomePreset = {
        id: `custom_metro_${Date.now()}`,
        name: trimmed,
        bpm: metroBpm,
        beatsPerBar: metroBeats,
        subdivision: metroSubdivision,
        sound: metroSound,
        beatPattern: [...metroBeatPattern],
        swingRatio: metroSwingRatio,
        groovePattern: metroGroovePattern,
        customGrooveMask: [...metroCustomGrooveMask],
        isCustom: true,
      };
      setCustomMetroPresets((prev) => {
        const next = [nextPreset, ...prev];
        saveCustomMetronomePresets(next);
        return next;
      });
      setStatusMsg(`✓ 已保存个人节拍预设「${trimmed}」`);
    },
    [
      metroBpm,
      metroBeats,
      metroSubdivision,
      metroSound,
      metroBeatPattern,
      metroSwingRatio,
      metroGroovePattern,
      metroCustomGrooveMask,
      setStatusMsg,
    ]
  );

  const handleDeleteCustomMetronomePreset = React.useCallback(
    (id: string) => {
      setCustomMetroPresets((prev) => {
        const next = prev.filter((p) => p.id !== id);
        saveCustomMetronomePresets(next);
        return next;
      });
      setStatusMsg('已删除自定义节拍预设');
    },
    [setStatusMsg]
  );

  return {
    metroEnabled,
    setMetroEnabled,
    metroBpm,
    setMetroBpm,
    metroBeats,
    setMetroBeats,
    metroSubdivision,
    setMetroSubdivision,
    metroSound,
    setMetroSound,
    metroVol,
    setMetroVol,
    metroPan,
    setMetroPan,
    todayMetroBars,
    preMuteMetroVolRef,
    currentBeat,
    setCurrentBeat,
    metroSubStep,
    setMetroSubStep,
    metroSubStepsPerBeat,
    setMetroSubStepsPerBeat,
    metroBarCount,
    setMetroBarCount,
    metroIsGapMuted,
    setMetroIsGapMuted,
    metroIsRandomMuted,
    setMetroIsRandomMuted,
    metroBeatPattern,
    setMetroBeatPattern,
    metroGapPlayBars,
    setMetroGapPlayBars,
    metroGapMuteBars,
    setMetroGapMuteBars,
    metroRandomDropRate,
    setMetroRandomDropRate,
    metroSwingRatio,
    setMetroSwingRatio,
    metroSubVolumeRatio,
    setMetroSubVolumeRatio,
    metroTrainer,
    setMetroTrainer,
    metroBlues12Bar,
    setMetroBlues12Bar,
    metroVisualPendulum,
    setMetroVisualPendulum,
    metroGoalMinutes,
    setMetroGoalMinutes,
    metroGroovePattern,
    setMetroGroovePattern,
    metroCustomGrooveMask,
    setMetroCustomGrooveMask,
    metroPolyrhythm,
    setMetroPolyrhythm,
    metroRhythmCoachEnabled,
    setMetroRhythmCoachEnabled,
    metroFollowBackingPlay,
    setMetroFollowBackingPlay,
    metroAbLockEnabled,
    setMetroAbLockEnabled,
    metroBeat1OffsetMs,
    setMetroBeat1OffsetMs,
    metroSectionMapEnabled,
    setMetroSectionMapEnabled,
    metroSectionMap,
    setMetroSectionMap,
    prevPlayTimeRef,
    lastBeatPerfMsRef,
    rhythmCoachStats,
    customMetroPresets,
    syncedTempoBus,
    setSyncedTempoBus,
    handleApplyMetronomePreset,
    handleSaveCustomMetronomePreset,
    handleDeleteCustomMetronomePreset,
  };
}
