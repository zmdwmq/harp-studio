import React from 'react';
import {
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';
import {
  AudioEngine,
  BackingPitchEngineStatus,
  BackingTrackInfo,
  HarpTrackMeta,
  MeterAndPitchFrame,
  getDefaultBeatPattern,
} from './audio/AudioEngine';
import type { VideoJianpuSubtitle } from './audio/VideoExporter';
import type { JamConfig } from './audio/jamBandEngine';
import { BUILTIN_DSP_PRESETS, BUILTIN_PRESET_LIST, DspPreset, DspPresetId } from './core/dspPresets';
import { BreathAction, ChromaticTuning, DiatonicTuning, HarmonicaKey, HarmonicaType } from './core/harmonicaMap';
import type { ImprovOverlayContext } from './core/improvCoach';
import { TRANSLATIONS } from './core/i18n';
import { setDiagnosticsContextSnapshot } from './core/diagnostics';
import { onProUpgradeRequested, refreshLicenseStatus } from './core/license';
import { useRecordingStudio } from './hooks/useRecordingStudio';
import { useAudioDevicesAndMonitor } from './hooks/useAudioDevicesAndMonitor';
import {
  DEFAULT_METRONOME_PREFS,
  PracticeRoutinePreset,
} from './core/metronomePresets';
import type { PluginHostContext } from './core/pluginSystem';
import type { BackingSectionMarker } from './core/projectSerializer';
import { platformAdapter } from './adapters/platformAdapter';
import { HeaderBar, type WorkspaceView } from './components/HeaderBar';
import { WaveformPanel } from './components/WaveformPanel';
import { HarmonicaVisualizer } from './components/HarmonicaVisualizer';
import { TrackListPanel } from './components/TrackListPanel';
import { PresetPanel } from './components/PresetPanel';
import { MetronomeBar } from './components/MetronomeBar';
import { AppFooterBar } from './components/AppFooterBar';
import { AppModalsLayer } from './components/AppModalsLayer';
import { LoudnessPresetId } from './core/loudnessNormalizer';
import { HarpPocketMode } from './core/mixPocket';
import { snapTimeToBeatGrid } from './core/beatGridAnalyzer';
import type { TechniqueCoachReport } from './core/techniqueCoach';
import {
  loadTechniqueHistory,
  type TechniqueHistoryEntry,
} from './core/techniqueHistory';
import { StudioExtensionCard, StudioDockTab } from './components/StudioExtensionCard';
import { RecordingExportCard } from './components/RecordingExportCard';
import type { PluginTabSong } from './core/pluginSystem';
import {
  VideoExportConfig,
  formatVideoConfigSummary,
  loadSavedVideoExportConfig,
  saveVideoExportConfig,
} from './core/videoExportPresets';
import { usePluginSystem } from './hooks/usePluginSystem';
import { usePedalController } from './hooks/usePedalController';
import { loadLocalePreference, useAppPreferences } from './hooks/useAppPreferences';
import { useProjectAndExport } from './hooks/useProjectAndExport';
import { useGlobalShortcuts } from './hooks/useGlobalShortcuts';
import { useMetronomeController } from './hooks/useMetronomeController';
import { useTrackEditingActions } from './hooks/useTrackEditingActions';

const CUSTOM_PRESETS_STORAGE_KEY = 'harpstudio_custom_presets_v1';

function loadCustomPresets(): DspPreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const engineRef = React.useRef<AudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new AudioEngine();
  }
  const engine = engineRef.current;

  const [showHelp, setShowHelp] = React.useState(false);
  const [showCircleOfFifths, setShowCircleOfFifths] = React.useState(false);
  const [showPlugins, setShowPlugins] = React.useState(false);
  const [showPedal, setShowPedal] = React.useState(false);
  const [showShortcuts, setShowShortcuts] = React.useState(false);
  const splitContainerRef = React.useRef<HTMLDivElement | null>(null);

  const [harpType, setHarpType] = React.useState<HarmonicaType>('diatonic10');
  const [harpKey, setHarpKey] = React.useState<HarmonicaKey>('C');
  const [diatonicTuning, setDiatonicTuning] = React.useState<DiatonicTuning>('richter');
  const [chromaticTuning, setChromaticTuning] = React.useState<ChromaticTuning>('solo');
  const [a4Hz, setA4Hz] = React.useState(440);

  const [meter, setMeter] = React.useState<MeterAndPitchFrame>({
    rms: 0,
    peak: 0,
    clipping: false,
    pitchHz: null,
    confidence: 0,
    match: null,
    tuner: null,
  });

  const [track, setTrack] = React.useState<BackingTrackInfo | null>(null);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [currentTimeSec, setCurrentTimeSec] = React.useState(0);
  const [tempoRate, setTempoRate] = React.useState(1.0);
  const [pitchSemitones, setPitchSemitones] = React.useState(0);
  const [loopEnabled, setLoopEnabled] = React.useState(false);
  const [loopA, setLoopA] = React.useState(0);
  const [loopB, setLoopB] = React.useState(0);

  const [statusMsg, setStatusMsg] = React.useState<string>(() => TRANSLATIONS[loadLocalePreference()].statusReady);
  const [toastVisible, setToastVisible] = React.useState(false);
  const toastInitRef = React.useRef(false);
  const [isDraggingAudio, setIsDraggingAudio] = React.useState(false);

  const handleResetMetronomePrefs = React.useCallback(() => {
    const d = DEFAULT_METRONOME_PREFS;
    setMetroBpm(d.bpm);
    setMetroBeats(d.beatsPerBar);
    setMetroSubdivision(d.subdivision);
    setMetroSound(d.sound);
    setMetroVol(d.volume);
    setMetroPan(d.pan);
    setMetroBeatPattern([...d.beatPattern]);
    setMetroGapPlayBars(d.gapPlayBars);
    setMetroGapMuteBars(d.gapMuteBars);
    setMetroRandomDropRate(d.randomDropRate);
    setMetroSwingRatio(d.swingRatio);
    setMetroSubVolumeRatio(d.subVolumeRatio);
    setMetroTrainer({ ...d.trainer });
    setMetroGroovePattern(d.groovePattern);
    setMetroCustomGrooveMask([...d.customGrooveMask]);
    setMetroPolyrhythm(d.polyrhythm);
    setMetroRhythmCoachEnabled(d.rhythmCoachEnabled);
    setMetroFollowBackingPlay(d.followBackingPlay);
    setMetroAbLockEnabled(d.abLockEnabled);
    setMetroBeat1OffsetMs(d.beat1OffsetMs);
    setMetroSectionMapEnabled(d.sectionMapEnabled);
    setMetroSectionMap(d.sectionMap.map((s) => ({ ...s })));
    setMetroBlues12Bar(d.blues12Bar);
    setMetroVisualPendulum(d.visualPendulum);
    setMetroGoalMinutes(d.goalMinutes);
    engine.setMetronomeConfig({
      bpm: d.bpm,
      beatsPerBar: d.beatsPerBar,
      subdivision: d.subdivision,
      sound: d.sound,
      volume: d.volume,
      pan: d.pan,
      forceMute: false,
      beatPattern: [...d.beatPattern],
      gapPlayBars: d.gapPlayBars,
      gapMuteBars: d.gapMuteBars,
      randomDropRate: d.randomDropRate,
      swingRatio: d.swingRatio,
      subVolumeRatio: d.subVolumeRatio,
      groovePattern: d.groovePattern,
      customGrooveMask: [...d.customGrooveMask],
      polyrhythm: d.polyrhythm,
      trainer: { ...d.trainer },
    });
    setStatusMsg('节拍器已恢复默认设置');
  }, [engine]);

  const handleApplyPracticeRoutine = React.useCallback(
    (routine: PracticeRoutinePreset) => {
      const nextPattern = getDefaultBeatPattern(routine.beatsPerBar);
      setMetroBpm(routine.bpm);
      setMetroBeats(routine.beatsPerBar);
      setMetroSubdivision(routine.subdivision);
      setMetroSound(routine.sound);
      setMetroBeatPattern(nextPattern);
      setMetroGapPlayBars(routine.gapPlayBars);
      setMetroGapMuteBars(routine.gapMuteBars);
      setMetroRandomDropRate(routine.randomDropRate);
      setMetroBlues12Bar(routine.blues12Bar);
      setMetroGoalMinutes(routine.goalMinutes);
      setMetroTrainer(routine.trainer);
      setMetroGroovePattern('none');
      setMetroPolyrhythm('off');
      engine.setMetronomeConfig({
        bpm: routine.bpm,
        beatsPerBar: routine.beatsPerBar,
        subdivision: routine.subdivision,
        sound: routine.sound,
        beatPattern: nextPattern,
        gapPlayBars: routine.gapPlayBars,
        gapMuteBars: routine.gapMuteBars,
        randomDropRate: routine.randomDropRate,
        groovePattern: 'none',
        polyrhythm: 'off',
        trainer: routine.trainer,
      });
      setStatusMsg(`✓ 已加载训练编排「${routine.name}」`);
    },
    [engine]
  );

  React.useEffect(() => {
    if (!toastInitRef.current) {
      toastInitRef.current = true;
      return;
    }
    if (!statusMsg) return;
    setToastVisible(true);
    const timer = window.setTimeout(() => setToastVisible(false), 2800);
    return () => window.clearTimeout(timer);
  }, [statusMsg]);

  const [, setAccuracyDashboardTick] = React.useState(0);
  const {
    pluginManager,
    accuracyTracker,
    showAccuracyDashboard,
    setShowAccuracyDashboard,
    pluginEntries,
    pluginPresets,
    pluginThemes,
    pluginTunings,
    pluginTabs,
    pluginMetronomePresets,
    metronomePluginEnabled,
    multitrackRackPluginEnabled,
    earTrainingPluginEnabled,
    chromaticMasteryPluginEnabled,
    liveTabTranscriberPluginEnabled,
    jamBandPluginEnabled,
    pluginActions,
    persistUserPlugins,
    handleInstallPluginScript,
    handleImportJsonPlugin,
    handleExportJsonPlugin,
    handleUninstallPlugin,
  } = usePluginSystem(setStatusMsg);

  const {
    uiScale,
    setUiScale,
    themePref,
    setThemePref,
    applyComfortPreset,
    locale,
    setLocale,
    t,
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
  } = useAppPreferences(pluginThemes);

  const cancelVideoExportRef = React.useRef<(() => void) | null>(null);
  const [isRecording, setIsRecording] = React.useState(false);
  const [tracks, setTracks] = React.useState<HarpTrackMeta[]>([]);
  const ensureMicRef = React.useRef<() => Promise<void>>(async () => {});

  const {
    devices,
    selectedDeviceId,
    outputDevices,
    selectedOutputDeviceId,
    micActive,
    monitorEnabled,
    monitorFxMode,
    audioBackend,
    inputChannelMode,
    setInputChannelMode,
    wasapiBufferFrames,
    wasapiStats,
    handleToggleMic,
    handleSelectDevice,
    handleSelectOutputDevice,
    handleTestAudioOutput,
    handleToggleMonitor,
    handleChangeMonitorFxMode,
    handleChangeAudioBackend,
    handleChangeWasapiBufferFrames,
  } = useAudioDevicesAndMonitor({
    engine,
    t,
    isRecording,
    cancelVideoExportRef,
    setStatusMsg,
  });

  React.useEffect(() => {
    ensureMicRef.current = async () => {
      if (!micActive) await handleToggleMic();
    };
  }, [micActive, handleToggleMic]);

  React.useEffect(() => {
    setDiagnosticsContextSnapshot({
      audioBackend,
      bufferFrames: wasapiBufferFrames,
      micActive,
      monitorEnabled,
      monitorFxMode,
    });
  }, [audioBackend, wasapiBufferFrames, micActive, monitorEnabled, monitorFxMode]);

  const {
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
  } = useMetronomeController({
    engine,
    micActive,
    meterRms: meter.rms,
    metronomePluginEnabled,
    setStatusMsg,
  });

  const [customPresets, setCustomPresets] = React.useState<DspPreset[]>(() => loadCustomPresets());
  const [selectedPluginTuningId, setSelectedPluginTuningId] = React.useState<string | null>(null);
  const activePluginTuning = React.useMemo(
    () =>
      selectedPluginTuningId
        ? pluginTunings.find((pt) => pt.id === selectedPluginTuningId && pt.targetType === harpType)
        : undefined,
    [pluginTunings, selectedPluginTuningId, harpType]
  );

  React.useEffect(() => {
    engine.setHarmonicaConfig(
      harpType,
      harpKey,
      diatonicTuning,
      chromaticTuning,
      activePluginTuning?.holesC
    );
  }, [engine, harpType, harpKey, diatonicTuning, chromaticTuning, activePluginTuning]);
  const allPresets = React.useMemo(
    () => [...BUILTIN_PRESET_LIST, ...pluginPresets, ...customPresets],
    [pluginPresets, customPresets]
  );
  const [presetId, setPresetId] = React.useState<DspPresetId>('bright_folk');
  const [editingParams, setEditingParams] = React.useState<DspPreset>(
    () => ({ ...BUILTIN_DSP_PRESETS.bright_folk })
  );

  React.useEffect(() => {
    if (
      selectedPluginTuningId &&
      !pluginTunings.some((pt) => pt.id === selectedPluginTuningId)
    ) {
      setSelectedPluginTuningId(null);
    }
  }, [selectedPluginTuningId, pluginTunings]);

  React.useEffect(() => {
    if (!allPresets.some((p) => p.id === presetId)) {
      const fallback = BUILTIN_DSP_PRESETS.bright_folk;
      setPresetId('bright_folk');
      setEditingParams({ ...fallback });
      engine.setPreset('bright_folk');
      setStatusMsg('当前音色所属插件已停用，已自动切换回清亮民谣预设');
    }
  }, [allPresets, presetId, engine]);
  const [loudnessPresetId, setLoudnessPresetId] = React.useState<LoudnessPresetId>(() => {
    try {
      const saved = localStorage.getItem('harpstudio_loudness_preset_v1');
      if (
        saved === 'bilibili' ||
        saved === 'douyin' ||
        saved === 'music' ||
        saved === 'original'
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'bilibili';
  });
  React.useEffect(() => {
    engine.setExportLoudnessPreset(loudnessPresetId);
    try {
      localStorage.setItem('harpstudio_loudness_preset_v1', loudnessPresetId);
    } catch {
      // ignore
    }
  }, [engine, loudnessPresetId]);
  const [harpPocketMode, setHarpPocketMode] = React.useState<HarpPocketMode>(() => {
    try {
      const saved = localStorage.getItem('harpstudio_harp_pocket_v1');
      if (saved === 'off' || saved === 'gentle' || saved === 'solo') return saved;
    } catch {
      // ignore
    }
    return 'off';
  });
  React.useEffect(() => {
    engine.setHarpPocketMode(harpPocketMode);
    try {
      localStorage.setItem('harpstudio_harp_pocket_v1', harpPocketMode);
    } catch {
      // ignore
    }
  }, [engine, harpPocketMode]);
  const [customIrInfo, setCustomIrInfo] = React.useState<{ name: string; durationSec: number } | null>(
    () => engine.getCustomReverbIrInfo()
  );
  const [exportFormat, setExportFormat] = React.useState<'wav' | 'flac' | 'mp3' | 'video'>('wav');
  const [showVideoExportModal, setShowVideoExportModal] = React.useState(false);
  const [showProjectHub, setShowProjectHub] = React.useState(false);
  const [hubDraftTitle, setHubDraftTitle] = React.useState<string | null>(null);
  const [coachTrackId, setCoachTrackId] = React.useState<string | null>(null);
  const [coachReport, setCoachReport] = React.useState<TechniqueCoachReport | null>(null);
  const [coachEntryId, setCoachEntryId] = React.useState<string | null>(null);
  const [techniqueHistory, setTechniqueHistory] = React.useState<TechniqueHistoryEntry[]>(() =>
    loadTechniqueHistory()
  );
  const [workspaceView, setWorkspaceView] = React.useState<WorkspaceView>(() => {
    try {
      const saved = localStorage.getItem('harpstudio_workspace_view_v1');
      if (saved === 'all' || saved === 'practice' || saved === 'record') return saved;
    } catch {
      // ignore
    }
    return 'all';
  });
  const [videoExportConfig, setVideoExportConfig] = React.useState<VideoExportConfig>(() =>
    loadSavedVideoExportConfig()
  );
  React.useEffect(() => {
    saveVideoExportConfig(videoExportConfig);
  }, [videoExportConfig]);
  const [showRecSettings, setShowRecSettings] = React.useState(false);
  const [vocalCutStrength, setVocalCutStrength] = React.useState(0);
  const [showBeatGrid, setShowBeatGrid] = React.useState(true);
  const [snapLoopToBeat, setSnapLoopToBeat] = React.useState(false);
  const [hqPitchEnabled, setHqPitchEnabled] = React.useState(() => engine.getBackingHqEngineEnabled());
  const [backingEngineStatus, setBackingEngineStatus] = React.useState<BackingPitchEngineStatus>(() =>
    engine.getBackingEngineStatus()
  );
  const [sectionMarkers, setSectionMarkers] = React.useState<BackingSectionMarker[]>([]);
  const [injectedChromaticTabs, setInjectedChromaticTabs] = React.useState<PluginTabSong[]>([]);
  const [externalFollowTabId, setExternalFollowTabId] = React.useState<string | null>(null);

  const [studioDockTab, setStudioDockTab] = React.useState<StudioDockTab>(() => {
    try {
      const saved = localStorage.getItem('harpstudio_dock_tab_v1');
      if (
        saved === 'follow' ||
        saved === 'chromatic' ||
        saved === 'jam' ||
        saved === 'ear' ||
        saved === 'transcriber' ||
        saved === 'tracks' ||
        saved === 'all' ||
        saved === 'none'
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'follow';
  });

  const selectStudioDockTab = (tab: StudioDockTab) => {
    setStudioDockTab(tab);
    try {
      localStorage.setItem('harpstudio_dock_tab_v1', tab);
    } catch {
      // ignore
    }
  };
  const [backingVol, setBackingVol] = React.useState(0.75);
  const [followAlongTargetCue, setFollowAlongTargetCue] = React.useState<{
    hole: number;
    action: BreathAction;
  } | null>(null);
  const [improvOverlay, setImprovOverlay] = React.useState<ImprovOverlayContext | null>(null);

  const {
    recordWithBacking,
    setRecordWithBacking,
    countInEnabled,
    setCountInEnabled,
    countInBeat,
    punchInPhase,
    isSamplingNoise,
    hasNoiseProfile,
    preRecordEnabled,
    setPreRecordEnabled,
    monitorVolume,
    setMonitorVolume,
    isGainChecking,
    gainCheckHint,
    isLoopTakeRecording,
    liveRecordingPeaks,
    syncLiveRecordingPeaks,
    latencyCompensationMs,
    setLatencyCompensationMs,
    isCalibrating,
    noiseGateEnabled,
    setNoiseGateEnabled,
    noiseGateThresholdDb,
    setNoiseGateThresholdDb,
    handleToggleRecord,
    handleTogglePunchIn,
    handleRunGainCheck,
    handleToggleLoopTake,
    handleCaptureNoiseProfile,
    handleCalibrateLatency,
  } = useRecordingStudio({
    engine,
    t,
    micActive,
    onEnsureMicActive: () => ensureMicRef.current(),
    isRecording,
    setIsRecording,
    setIsPlaying,
    track,
    tracks,
    setTracks,
    loopA,
    loopB,
    metroBpm,
    metroBeats,
    metroSound,
    metroVol,
    onRecordingComplete: (dur, name) => pluginManager.emitRecordingComplete(dur, name),
    setStatusMsg,
  });

  const [showLicenseModal, setShowLicenseModal] = React.useState(false);
  const [lockedFeatureLabel, setLockedFeatureLabel] = React.useState<string | null>(null);

  React.useEffect(() => {
    void refreshLicenseStatus();
    return onProUpgradeRequested(({ featureLabel }) => {
      setLockedFeatureLabel(featureLabel ?? null);
      setShowLicenseModal(true);
    });
  }, []);

  React.useEffect(() => {
    engine.registerCustomPresets([...pluginPresets, ...customPresets]);
    try {
      localStorage.setItem(CUSTOM_PRESETS_STORAGE_KEY, JSON.stringify(customPresets));
    } catch {
      // ignore
    }
  }, [engine, pluginPresets, customPresets]);

  React.useEffect(() => {
    engine.setOnBeatCallback((beat, meta) => {
      setCurrentBeat(beat);
      if (meta) {
        if ((meta.subStep ?? 0) === 0 && typeof meta.beatPerfMs === 'number') {
          lastBeatPerfMsRef.current = meta.beatPerfMs;
        }
        if (beat >= 0 && (meta.subStep ?? 0) === 0) {
          pluginManager.emitBeat(beat + 1, meta.barCount + 1, meta.bpm);
        }
        setMetroBarCount(meta.barCount);
        setMetroIsGapMuted(meta.isGapMuted);
        setMetroIsRandomMuted(Boolean(meta.isRandomMuted));
        setMetroSubStep(meta.subStep ?? 0);
        setMetroSubStepsPerBeat(meta.subStepsPerBeat ?? 1);
        setMetroBpm((prev) => (prev !== meta.bpm ? meta.bpm : prev));
        if (meta.trainerReached) {
          setStatusMsg(`✓ 阶梯提速已达目标 ${meta.bpm} BPM！`);
        }
      } else if (beat < 0) {
        setMetroSubStep(0);
        setMetroIsRandomMuted(false);
      }
    });
    engine.setOnPlaybackEndedCallback(() => {
      setIsPlaying(false);
      setCurrentTimeSec(0);
    });
    engine.setOnBackingEngineStatusChange(setBackingEngineStatus);
    return () => {
      engine.setOnBackingEngineStatusChange(null);
    };
  }, [engine, pluginManager]);

  React.useEffect(() => {
    if (!micActive && !isPlaying && !isRecording) return;
    let rafId = 0;
    const UI_INTERVAL_MS = 33; // 固定 ~30Hz 更新频率，消除 144Hz/240Hz 高刷屏下的冗余重渲染风暴
    let lastMeterAt = -UI_INTERVAL_MS;
    let lastPlayUiAt = -UI_INTERVAL_MS;
    let lastRenderedTimeSec = -1;

    const tick = (now: number) => {
      if (micActive && now - lastMeterAt >= UI_INTERVAL_MS) {
        lastMeterAt = now;
        const frame = engine.pollMeterAndPitch();
        pluginManager.emitPitch(frame.match, frame.pitchHz);
        setMeter((prev) => {
          if (
            prev.pitchHz === null &&
            frame.pitchHz === null &&
            Math.abs(prev.rms - frame.rms) < 0.002 &&
            Math.abs(prev.peak - frame.peak) < 0.002 &&
            prev.clipping === frame.clipping
          ) {
            return prev;
          }
          return frame;
        });
      }
      if (isPlaying || isRecording) {
        const nextSec = engine.getCurrentPlayTimeSec();
        if (
          isPlaying &&
          loopEnabled &&
          metroAbLockEnabled &&
          metroEnabled &&
          prevPlayTimeRef.current - nextSec > 0.25
        ) {
          engine.resyncMetronomeBeatOne(metroBeat1OffsetMs);
        }
        prevPlayTimeRef.current = nextSec;
        if (now - lastPlayUiAt >= UI_INTERVAL_MS) {
          lastPlayUiAt = now;
          if (Math.abs(nextSec - lastRenderedTimeSec) >= 0.005) {
            lastRenderedTimeSec = nextSec;
            setCurrentTimeSec(nextSec);
          }
          if (isRecording) {
            syncLiveRecordingPeaks();
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [engine, pluginManager, micActive, isPlaying, isRecording, loopEnabled, metroAbLockEnabled, metroEnabled, metroBeat1OffsetMs, syncLiveRecordingPeaks]);

  React.useEffect(() => {
    if (!isRecording && tracks.length === 0) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isRecording, tracks.length]);

  const handleImportTrack = async () => {
    const file = await platformAdapter.openAudioFile();
    if (!file) return;
    try {
      const info = await engine.loadBackingTrack(file.name, file.data);
      setVocalCutStrength(0);
      engine.setBackingVocalCut(0);
      setTrack(info);
      setLoopA(0);
      setLoopB(info.durationSec);
      setSectionMarkers([]);
      setCurrentTimeSec(0);
      setIsPlaying(false);
      setStatusMsg(`${t.status.backingLoaded}${info.name}`);
    } catch (err) {
      setStatusMsg(`${t.status.backingError}${String(err)}`);
    }
  };

  const handleImportTrackToRack = async () => {
    const file = await platformAdapter.openAudioFile();
    if (!file) return;
    try {
      const added = await engine.importTrackFromFile(file.name, file.data);
      setTracks(engine.getTracks());
      setStatusMsg(`${t.status.trackImported}${added.name} (${added.durationSec.toFixed(1)}s)`);
    } catch (err) {
      setStatusMsg(`${t.status.trackImportError}${String(err)}`);
    }
  };

  const handleTogglePlay = () => {
    if (!track) return;
    if (isPlaying) {
      engine.stopPlayback(false);
      setIsPlaying(false);
      if (metroFollowBackingPlay && metroEnabled) {
        setMetroEnabled(false);
        engine.setMetronomeConfig({ enabled: false });
      }
    } else {
      engine.startPlayback(currentTimeSec, false);
      setIsPlaying(true);
      if (metroFollowBackingPlay && metronomePluginEnabled) {
        setMetroEnabled(true);
        engine.setMetronomeConfig({
          enabled: true,
          bpm: metroBpm,
          beatsPerBar: metroBeats,
          subdivision: metroSubdivision,
          sound: metroSound,
          volume: metroVol,
          beatPattern: metroBeatPattern,
          gapPlayBars: metroGapPlayBars,
          gapMuteBars: metroGapMuteBars,
          randomDropRate: metroRandomDropRate,
          swingRatio: metroSwingRatio,
          subVolumeRatio: metroSubVolumeRatio,
          groovePattern: metroGroovePattern,
          customGrooveMask: metroCustomGrooveMask,
          polyrhythm: metroPolyrhythm,
          trainer: metroTrainer,
        });
      }
    }
  };

  const handleStopPlay = () => {
    engine.stopPlayback(true);
    setIsPlaying(false);
    setCurrentTimeSec(0);
    if (metroFollowBackingPlay && metroEnabled) {
      setMetroEnabled(false);
      engine.setMetronomeConfig({ enabled: false });
    }
  };

  const activeSongRef = React.useRef<{ id: string | null; title: string | null }>({
    id: null,
    title: null,
  });

  const {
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
  } = useTrackEditingActions({
    engine,
    t,
    tracks,
    track,
    harpType,
    harpKey,
    diatonicTuning,
    chromaticTuning,
    activePluginHolesC: activePluginTuning?.holesC,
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
  });

  const handleStartSplitDrag = React.useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault();
      const container = splitContainerRef.current;
      if (!container) return;
      const onMove = (ev: MouseEvent) => {
        const rect = container.getBoundingClientRect();
        if (rect.width <= 0) return;
        const ratio = (ev.clientX - rect.left) / rect.width;
        setSplitRatio(Math.max(0.48, Math.min(0.76, Number(ratio.toFixed(3)))));
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        document.body.style.cursor = '';
      };
      document.body.style.cursor = 'col-resize';
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [setSplitRatio]
  );

  useGlobalShortcuts({
    engine,
    hasTrack: Boolean(track),
    showHelp,
    setShowHelp,
    showCircleOfFifths,
    setShowCircleOfFifths,
    showPlugins,
    setShowPlugins,
    showPedal,
    setShowPedal,
    showShortcuts,
    setShowShortcuts,
    showOnboarding,
    showProjectHub,
    onCloseProjectHub: () => {
      setShowProjectHub(false);
      setHubDraftTitle(null);
    },
    onToggleProjectHub: () => {
      if (showProjectHub) {
        setShowProjectHub(false);
        setHubDraftTitle(null);
      } else {
        setShowProjectHub(true);
        void refreshProjectHub();
      }
    },
    showVideoExportModal,
    setShowVideoExportModal,
    showCoach: Boolean(coachTrackId && coachReport),
    onCloseCoach: () => {
      setCoachTrackId(null);
      setCoachReport(null);
    },
    showAccuracyDashboard,
    setShowAccuracyDashboard,
    onToggleSnapLoopToBeat: () => {
      setSnapLoopToBeat((prev) => {
        const next = !prev;
        setStatusMsg(next ? '✓ 已开启「AB 按拍吸附」' : '已关闭「AB 按拍吸附」');
        return next;
      });
    },
    setFocusStage,
    setStatusMsg,
    handleUndoTrackEdit,
    handleRedoTrackEdit,
    handleToggleRecord,
    handleTogglePlay,
    metronomePluginEnabled,
    metroEnabled,
    setMetroEnabled,
    metroBpm,
    setMetroBpm,
    metroBeats,
    metroSubdivision,
    metroSound,
    metroVol,
    setMetroVol,
    preMuteMetroVolRef,
    metroBeatPattern,
    metroGapPlayBars,
    metroGapMuteBars,
    metroRandomDropRate,
    metroSwingRatio,
    metroSubVolumeRatio,
    metroGroovePattern,
    metroCustomGrooveMask,
    metroPolyrhythm,
    metroTrainer,
  });

  const handlePreviewMix = () => {
    if (tracks.length === 0 && !track) return;
    if (isPlaying) {
      engine.stopPlayback(true);
      setIsPlaying(false);
    } else {
      engine.startPlayback(0, true);
      setIsPlaying(true);
      setStatusMsg(`${t.status.previewing} (${tracks.length} ${t.trackUnit})`);
    }
  };

  const videoJianpuSubtitleRef = React.useRef<VideoJianpuSubtitle | undefined>(undefined);

  const currentLinkedScore = React.useMemo(() => {
    const tab =
      [...injectedChromaticTabs, ...pluginTabs].find((it) => it.id === externalFollowTabId) ??
      injectedChromaticTabs[0];
    if (!tab) return null;
    return {
      title: tab.title,
      bpm: tab.bpm,
      key: tab.key ?? harpKey,
      notation: tab.notation,
      author: tab.author,
    };
  }, [injectedChromaticTabs, pluginTabs, externalFollowTabId, harpKey]);

  const handleRestoreLinkedScore = React.useCallback(
    (
      score: { title: string; bpm: number; key: HarmonicaKey; notation: string; author?: string },
      restoredType: HarmonicaType
    ) => {
      const id = `hub_score_${Date.now()}`;
      setInjectedChromaticTabs([
        {
          id,
          title: score.title,
          bpm: score.bpm,
          harmonicaType: restoredType,
          key: score.key,
          notation: score.notation,
          author: score.author ?? '曲目工作区',
        },
      ]);
      setExternalFollowTabId(id);
      selectStudioDockTab('follow');
    },
    [selectStudioDockTab]
  );

  const handleChangeWorkspaceView = React.useCallback(
    (next: WorkspaceView) => {
      setWorkspaceView(next);
      try {
        localStorage.setItem('harpstudio_workspace_view_v1', next);
      } catch {
        // ignore
      }
      if (next === 'practice') {
        if (studioDockTab === 'none') selectStudioDockTab('follow');
        setStatusMsg('已切换至「练琴模式」：隐藏右栏录制控制台，专注跟吹与练习');
      } else if (next === 'record') {
        setFocusStage(false);
        setRightRailCollapsed(false);
        setStatusMsg('已切换至「录音翻奏模式」：聚焦伴奏、音色预设、多轨叠录与导出');
      } else {
        setStatusMsg('已恢复「全能工作台」视图');
      }
    },
    [setFocusStage, setRightRailCollapsed, setStatusMsg, studioDockTab]
  );

  const {
    videoExportProgress,
    busyProgressTask,
    cancelVideoExportRef: projectCancelVideoExportRef,
    loudnessReport,
    isCheckingLoudness,
    lastExportLoudnessSummary,
    handleCheckMixLoudness,
    syncLoudnessReportPreset,
    handleExport,
    handleExportWithJam,
    isExportingJamMix,
    handleExportVideo,
    handleSaveProject,
    handleOpenProject,
    hubConfig,
    hubProjects,
    hubLoading,
    hubBusy,
    activeSongId,
    activeSongTitle,
    refreshProjectHub,
    handlePickHubDir,
    handleResetHubDir,
    handleOpenHubDir,
    handleSaveToProjectHub,
    handleOpenFromProjectHub,
    handleDeleteFromProjectHub,
    handleCycleHubMastery,
    handleExportHarpPack,
    handleImportHarpPack,
  } = useProjectAndExport({
    engine,
    t,
    locale,
    themePref,
    pluginThemes,
    track,
    tracks,
    customPresets,
    setCustomPresets,
    setHarpType,
    setHarpKey,
    setA4Hz,
    setTrack,
    setTracks,
    setBackingVol,
    setTempoRate,
    setPitchSemitones,
    setLoopEnabled,
    setLoopA,
    setLoopB,
    setCurrentTimeSec,
    setIsPlaying,
    setStatusMsg,
    getVideoJianpuSubtitle: () => videoJianpuSubtitleRef.current,
    sectionMarkers,
    setSectionMarkers,
    setVocalCutStrength,
    setHarpPocketMode,
    setHqPitchEnabled,
    metroBpm,
    setMetroBpm,
    activePresetId: presetId,
    allPresets,
    onActivatePreset: handleSelectPreset,
    activeScore: currentLinkedScore,
    onRestoreLinkedScore: handleRestoreLinkedScore,
  });

  activeSongRef.current = { id: activeSongId, title: activeSongTitle };

  React.useEffect(() => {
    cancelVideoExportRef.current = () => {
      projectCancelVideoExportRef.current?.();
    };
  }, [projectCancelVideoExportRef]);

  const handleAddSectionMarker = (marker: BackingSectionMarker) => {
    setSectionMarkers((prev) => [...prev, marker].sort((a, b) => a.startSec - b.startSec));
    setStatusMsg(`已标记段落「${marker.label}」(${marker.startSec.toFixed(1)}s–${marker.endSec.toFixed(1)}s)`);
  };

  const handleDeleteSectionMarker = (id: string) => {
    setSectionMarkers((prev) => prev.filter((m) => m.id !== id));
  };

  const handleApplySectionRange = (startSec: number, endSec: number, label: string) => {
    setLoopA(startSec);
    setLoopB(endSec);
    setLoopEnabled(true);
    engine.setLoop(true, startSec, endSec);
    setCurrentTimeSec(startSec);
    if (isPlaying) engine.startPlayback(startSec, false);
    setStatusMsg(`已将 A-B 循环吸附到段落「${label}」(${startSec.toFixed(1)}s–${endSec.toFixed(1)}s)`);
  };

  const handleAlignMetronomeToGrid = () => {
    const grid = track?.beatGrid;
    if (!grid) {
      setStatusMsg('当前伴奏未生成节拍网格，请先导入含节奏的伴奏');
      return;
    }
    const safeTempo = Math.max(0.25, tempoRate);
    const adjustedBpm = Math.max(40, Math.min(220, Math.round(grid.bpm * safeTempo)));
    const beat1OffsetMs = Math.round((grid.firstBeatSec / safeTempo) * 1000);
    setMetroBpm(adjustedBpm);
    setMetroBeat1OffsetMs(beat1OffsetMs);
    engine.setMetronomeConfig({ bpm: adjustedBpm });
    engine.resyncMetronomeBeatOne(beat1OffsetMs);
    setSyncedTempoBus((prev) => ({
      bpm: adjustedBpm,
      isSwing: metroSubdivision === 'swing',
      nonce: (prev?.nonce ?? 0) + 1,
    }));
    setStatusMsg(
      `✓ 已按伴奏网格对齐：${adjustedBpm} BPM · 首拍偏移 ${beat1OffsetMs}ms（已同步节拍器与练琴插件）`
    );
  };

  const pluginHostContext: PluginHostContext = {
    getHarpType: () => harpType,
    getHarpKey: () => harpKey,
    setStatusMessage: (msg) => setStatusMsg(msg),
    selectPresetById: (id) => {
      const found = allPresets.find((p) => p.id === id);
      if (found) handleSelectPreset(found);
    },
  };

  const {
    pedalBindings,
    updateBindings: updatePedalBindings,
    learningPedalAction,
    setLearningPedalAction,
    midiSupported,
    midiDevices,
  } = usePedalController((action) => {
    if (action === 'toggleRecord') {
      void handleToggleRecord();
    } else if (action === 'togglePlay') {
      if (track) {
        if (isPlaying) {
          engine.stopPlayback(false);
          setIsPlaying(false);
        } else {
          engine.startPlayback(undefined, true);
          setIsPlaying(true);
        }
      } else if (tracks.length > 0) {
        handlePreviewMix();
      }
    } else if (action === 'toggleLoop') {
      const next = !loopEnabled;
      setLoopEnabled(next);
      engine.setLoop(next, loopA, loopB);
      setStatusMsg(next ? '脚踏已开启 AB 循环' : '脚踏已关闭 AB 循环');
    } else if (action === 'nextPreset') {
      if (allPresets.length > 0) {
        const idx = allPresets.findIndex((p) => p.id === presetId);
        const nextPreset = allPresets[(idx + 1) % allPresets.length];
        handleSelectPreset(nextPreset);
      }
    }
  }, setStatusMsg);

  const handleDropAudioFile = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingAudio(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (!/\.(mp3|wav|flac|ogg|m4a|aac)$/i.test(file.name)) {
      setStatusMsg('请拖入音频文件（mp3 / wav / flac / ogg / m4a / aac）');
      return;
    }
    try {
      const buf = await file.arrayBuffer();
      const info = await engine.loadBackingTrack(file.name, buf);
      setVocalCutStrength(0);
      engine.setBackingVocalCut(0);
      setTrack(info);
      setLoopA(0);
      setLoopB(info.durationSec);
      setSectionMarkers([]);
      setCurrentTimeSec(0);
      setIsPlaying(false);
      setStatusMsg(`${t.status.backingLoaded}${info.name}`);
    } catch (err) {
      setStatusMsg(`${t.status.backingError}${String(err)}`);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          if (!isDraggingAudio) setIsDraggingAudio(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingAudio(false);
      }}
      onDrop={(e) => void handleDropAudioFile(e)}
      className="relative flex h-screen flex-col overflow-hidden bg-hs-bg text-hs-text"
    >
      <HeaderBar
        t={t}
        onOpenLicense={() => {
          setLockedFeatureLabel(null);
          setShowLicenseModal(true);
        }}
        onApplyComfortPreset={() => {
          applyComfortPreset();
          setStatusMsg('✓ 已切换至长辈舒适配置（暖纸护眼 + 大字）');
        }}
        uiScale={uiScale}
        onChangeUiScale={setUiScale}
        workspaceView={workspaceView}
        onChangeWorkspaceView={handleChangeWorkspaceView}
        harpType={harpType}
        harpKey={harpKey}
        diatonicTuning={diatonicTuning}
        chromaticTuning={chromaticTuning}
        onChangeHarpType={(ht) => {
          setHarpType(ht);
          engine.setHarmonicaConfig(ht, harpKey, diatonicTuning, chromaticTuning);
        }}
        onChangeHarpKey={(k) => {
          setHarpKey(k);
          engine.setHarmonicaConfig(harpType, k, diatonicTuning, chromaticTuning);
        }}
        onChangeDiatonicTuning={(tn) => {
          setDiatonicTuning(tn);
          engine.setHarmonicaConfig(harpType, harpKey, tn, chromaticTuning);
        }}
        onChangeChromaticTuning={(ct) => {
          setChromaticTuning(ct);
          engine.setHarmonicaConfig(harpType, harpKey, diatonicTuning, ct);
        }}
        pluginTunings={pluginTunings}
        selectedPluginTuningId={selectedPluginTuningId}
        onSelectPluginTuning={setSelectedPluginTuningId}
        devices={devices}
        selectedDeviceId={selectedDeviceId}
        onSelectDevice={handleSelectDevice}
        outputDevices={outputDevices}
        selectedOutputDeviceId={selectedOutputDeviceId}
        onSelectOutputDevice={handleSelectOutputDevice}
        onTestAudioOutput={handleTestAudioOutput}
        micActive={micActive}
        onToggleMic={handleToggleMic}
        meter={meter}
        monitorEnabled={monitorEnabled}
        onToggleMonitor={handleToggleMonitor}
        themePref={themePref}
        pluginThemes={pluginThemes}
        onChangeTheme={setThemePref}
        locale={locale}
        onChangeLocale={setLocale}
        onOpenPlugins={() => setShowPlugins(true)}
        onOpenPedal={() => setShowPedal(true)}
        midiDeviceCount={midiDevices.length}
        audioBackend={audioBackend}
        onChangeAudioBackend={handleChangeAudioBackend}
        inputChannelMode={inputChannelMode}
        onChangeInputChannelMode={setInputChannelMode}
        wasapiBufferFrames={wasapiBufferFrames}
        onChangeWasapiBufferFrames={handleChangeWasapiBufferFrames}
        onOpenHelp={() => setShowHelp(true)}
        onOpenPracticeStats={() => setShowAccuracyDashboard(true)}
        focusStage={focusStage}
        onToggleFocusStage={() => {
          setFocusStage((v) => {
            const next = !v;
            setStatusMsg(next ? '已进入专注练琴舞台模式 (按 F 退出)' : '已恢复双栏工作台布局');
            return next;
          });
        }}
        reducedMotion={reducedMotion}
        onToggleReducedMotion={() => {
          setReducedMotion((v) => {
            const next = !v;
            setStatusMsg(next ? '已开启减弱动态效果' : '已恢复完整仪表动效');
            return next;
          });
        }}
        onOpenShortcuts={() => setShowShortcuts(true)}
      />

      {(() => {
        const hideRightRail = focusStage || workspaceView === 'practice';
        const hidePracticeExtension = workspaceView === 'record';
        return (
      <main className="mx-auto min-h-0 w-full max-w-[1920px] flex-1 overflow-y-auto px-4 py-3 xl:overflow-hidden xl:px-5">
        <div
          ref={splitContainerRef}
          style={
            !hideRightRail && !rightRailCollapsed
              ? ({
                  '--hs-split-left': `${splitRatio}fr`,
                  '--hs-split-right': `${(1 - splitRatio).toFixed(3)}fr`,
                } as React.CSSProperties)
              : undefined
          }
          className={
            hideRightRail
              ? 'mx-auto flex h-full max-w-[1520px] flex-col'
              : rightRailCollapsed
                ? 'grid grid-cols-1 gap-3 xl:h-full xl:grid-cols-[minmax(0,1fr)_auto] xl:items-stretch'
                : 'grid grid-cols-1 gap-3.5 xl:h-full xl:gap-0 xl:grid-cols-[minmax(0,var(--hs-split-left,0.62fr))_12px_minmax(360px,var(--hs-split-right,0.38fr))] xl:items-stretch'
          }
        >
          {/* 左主舞台：伴奏波形 + 口琴实时孔位/音准 + 节拍器 + 练琴扩展面板 */}
          <div className="flex min-w-0 flex-col gap-3 [&>*]:shrink-0 xl:h-full xl:overflow-y-auto xl:pr-1">
        <WaveformPanel
          t={t}
          compact={false}
          focusStage={focusStage}
          onToggleFocusStage={() => setFocusStage(false)}
          isRecording={isRecording}
          liveRecordingPeaks={liveRecordingPeaks}
          harpType={harpType}
          harpKey={harpKey}
          track={track}
          currentTimeSec={currentTimeSec}
          isPlaying={isPlaying}
          tempoRate={tempoRate}
          pitchSemitones={pitchSemitones}
          loopEnabled={loopEnabled}
          loopA={loopA}
          loopB={loopB}
          onImportTrack={handleImportTrack}
          onTogglePlay={handleTogglePlay}
          onStop={handleStopPlay}
          onSeek={(sec) => {
            setCurrentTimeSec(sec);
            prevPlayTimeRef.current = sec;
            if (isPlaying) {
              engine.startPlayback(sec, false);
              if (metroAbLockEnabled && metroEnabled) {
                engine.resyncMetronomeBeatOne(metroBeat1OffsetMs);
              }
            }
          }}
          onTempoChange={(tp) => {
            setTempoRate(tp);
            engine.setTempoAndPitch(tp, pitchSemitones);
          }}
          onPitchChange={(p) => {
            setPitchSemitones(p);
            engine.setTempoAndPitch(tempoRate, p);
          }}
          vocalCutStrength={vocalCutStrength}
          onVocalCutChange={(v) => {
            setVocalCutStrength(v);
            engine.setBackingVocalCut(v);
          }}
          isBackingStereo={engine.isBackingStereo()}
          hqPitchEnabled={hqPitchEnabled}
          onToggleHqPitch={(enabled) => {
            setHqPitchEnabled(enabled);
            engine.setBackingHqEngineEnabled(enabled);
            setStatusMsg(
              enabled
                ? '✓ 已启用高音质伴奏变调变速引擎（Phase Vocoder）'
                : '已切换为实时伴奏模式（Worklet）'
            );
          }}
          backingEngineStatus={backingEngineStatus}
          showBeatGrid={showBeatGrid}
          onToggleBeatGrid={setShowBeatGrid}
          snapLoopToBeat={snapLoopToBeat}
          onToggleSnapLoopToBeat={setSnapLoopToBeat}
          onAlignMetronomeToGrid={handleAlignMetronomeToGrid}
          onSetLoopA={() => {
            const snapped = snapLoopToBeat
              ? snapTimeToBeatGrid(currentTimeSec, track?.beatGrid)
              : currentTimeSec;
            setLoopA(snapped);
            engine.setLoop(loopEnabled, snapped, loopB);
          }}
          onSetLoopB={() => {
            const snapped = snapLoopToBeat
              ? snapTimeToBeatGrid(currentTimeSec, track?.beatGrid)
              : currentTimeSec;
            setLoopB(snapped);
            engine.setLoop(loopEnabled, loopA, snapped);
          }}
          onToggleLoop={() => {
            const next = !loopEnabled;
            setLoopEnabled(next);
            engine.setLoop(next, loopA, loopB);
          }}
          onSelectHarpKey={(k) => {
            setHarpKey(k);
            engine.setHarmonicaConfig(
              harpType,
              k,
              diatonicTuning,
              chromaticTuning,
              activePluginTuning?.holesC
            );
          }}
          onOpenCircleOfFifths={() => setShowCircleOfFifths(true)}
          sectionMarkers={sectionMarkers}
          onAddSectionMarker={handleAddSectionMarker}
          onDeleteSectionMarker={handleDeleteSectionMarker}
          onApplySectionRange={handleApplySectionRange}
        />

        {metronomePluginEnabled && (
          <MetronomeBar
            t={t}
            enabled={metroEnabled}
            bpm={metroBpm}
            beatsPerBar={metroBeats}
            subdivision={metroSubdivision}
            sound={metroSound}
            volume={metroVol}
            pan={metroPan}
            todayBars={todayMetroBars}
            currentBeat={currentBeat}
            subStep={metroSubStep}
            subStepsPerBeat={metroSubStepsPerBeat}
            barCount={metroBarCount}
            isGapMuted={metroIsGapMuted}
            isRandomMuted={metroIsRandomMuted}
            beatPattern={metroBeatPattern}
            gapPlayBars={metroGapPlayBars}
            gapMuteBars={metroGapMuteBars}
            randomDropRate={metroRandomDropRate}
            swingRatio={metroSwingRatio}
            subVolumeRatio={metroSubVolumeRatio}
            trainer={metroTrainer}
            groovePattern={metroGroovePattern}
            customGrooveMask={metroCustomGrooveMask}
            polyrhythm={metroPolyrhythm}
            rhythmCoachEnabled={metroRhythmCoachEnabled}
            rhythmCoachStats={rhythmCoachStats}
            followBackingPlay={metroFollowBackingPlay}
            abLockEnabled={metroAbLockEnabled}
            beat1OffsetMs={metroBeat1OffsetMs}
            sectionMapEnabled={metroSectionMapEnabled}
            sectionMap={metroSectionMap}
            hasBackingTrack={Boolean(track)}
            focusStage={focusStage}
            micActive={micActive}
            blues12Bar={metroBlues12Bar}
            visualPendulum={metroVisualPendulum}
            goalMinutes={metroGoalMinutes}
            countInEnabled={countInEnabled}
            tempoRate={tempoRate}
            presets={[...customMetroPresets, ...pluginMetronomePresets]}
            onApplyPreset={handleApplyMetronomePreset}
            onApplyRoutine={handleApplyPracticeRoutine}
            onSaveCustomPreset={handleSaveCustomMetronomePreset}
            onDeleteCustomPreset={handleDeleteCustomMetronomePreset}
            onToggle={() => {
              const next = !metroEnabled;
              setMetroEnabled(next);
              engine.setMetronomeConfig({
                enabled: next,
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
                groovePattern: metroGroovePattern,
                customGrooveMask: metroCustomGrooveMask,
                polyrhythm: metroPolyrhythm,
                trainer: metroTrainer,
              });
            }}
            onResyncBeatOne={() => {
              engine.resyncMetronomeBeatOne(metroBeat1OffsetMs);
              setStatusMsg('节拍器已对齐第 1 拍');
            }}
            onNudgeMs={(deltaMs) => {
              engine.nudgeMetronomeMs(deltaMs);
              setStatusMsg(`节拍器已微调 ${deltaMs > 0 ? `+${deltaMs}` : deltaMs}ms`);
            }}
            onDetectBackingBpm={() => {
              const est = engine.estimateBackingBpm();
              if (!est) {
                setStatusMsg('无法从当前伴奏中识别稳定节拍（请尝试 Tap 手动测速）');
                return;
              }
              const adjusted = Math.max(40, Math.min(220, Math.round(est * tempoRate)));
              setMetroBpm(adjusted);
              engine.setMetronomeConfig({ bpm: adjusted });
              setStatusMsg(`✓ 伴奏自动测速：原速 ${est} BPM → 当前 ${adjusted} BPM`);
            }}
            onPlayGoalChime={() => engine.playMetronomeGoalChime()}
            onBroadcastTempoSync={() => {
              setSyncedTempoBus((prev) => ({
                bpm: metroBpm,
                isSwing: metroSubdivision === 'swing',
                nonce: (prev?.nonce ?? 0) + 1,
              }));
              setStatusMsg(`已将 ${metroBpm} BPM${metroSubdivision === 'swing' ? ' (Swing)' : ''} 同步下发至练琴插件`);
            }}
            onChangeBpm={(b) => {
              setMetroBpm(b);
              engine.setMetronomeConfig({ bpm: b });
            }}
            onChangeBeatsPerBar={(beats) => {
              const nextPattern = getDefaultBeatPattern(beats);
              setMetroBeats(beats);
              setMetroBeatPattern(nextPattern);
              engine.setMetronomeConfig({ beatsPerBar: beats, beatPattern: nextPattern });
            }}
            onChangeSubdivision={(sub) => {
              setMetroSubdivision(sub);
              engine.setMetronomeConfig({ subdivision: sub });
            }}
            onChangeSound={(s) => {
              setMetroSound(s);
              engine.setMetronomeConfig({ sound: s });
            }}
            onChangeVolume={(v) => {
              if (v > 0.01) preMuteMetroVolRef.current = v;
              setMetroVol(v);
              engine.setMetronomeConfig({ volume: v });
            }}
            onChangePan={(panVal) => {
              setMetroPan(panVal);
              engine.setMetronomeConfig({ pan: panVal });
            }}
            onResetPrefs={handleResetMetronomePrefs}
            onChangeBeatPattern={(pattern) => {
              setMetroBeatPattern(pattern);
              engine.setMetronomeConfig({ beatPattern: pattern });
            }}
            onChangeGapConfig={(playBars, muteBars) => {
              setMetroGapPlayBars(playBars);
              setMetroGapMuteBars(muteBars);
              engine.setMetronomeConfig({ gapPlayBars: playBars, gapMuteBars: muteBars });
            }}
            onChangeRandomDropRate={(rate) => {
              setMetroRandomDropRate(rate);
              engine.setMetronomeConfig({ randomDropRate: rate });
            }}
            onChangeSwingRatio={(ratio) => {
              setMetroSwingRatio(ratio);
              engine.setMetronomeConfig({ swingRatio: ratio });
            }}
            onChangeSubVolumeRatio={(ratio) => {
              setMetroSubVolumeRatio(ratio);
              engine.setMetronomeConfig({ subVolumeRatio: ratio });
            }}
            onChangeTrainer={(patch) => {
              const next = { ...metroTrainer, ...patch };
              setMetroTrainer(next);
              engine.setMetronomeConfig({ trainer: next });
            }}
            onChangeGroovePattern={(groove) => {
              setMetroGroovePattern(groove);
              engine.setMetronomeConfig({ groovePattern: groove });
            }}
            onChangeCustomGrooveMask={(mask) => {
              setMetroCustomGrooveMask(mask);
              setMetroGroovePattern('custom');
              engine.setMetronomeConfig({ groovePattern: 'custom', customGrooveMask: mask });
            }}
            onChangePolyrhythm={(poly) => {
              setMetroPolyrhythm(poly);
              engine.setMetronomeConfig({ polyrhythm: poly });
            }}
            onToggleRhythmCoach={() => {
              setMetroRhythmCoachEnabled((v) => {
                const next = !v;
                if (next && !micActive) void handleToggleMic();
                return next;
              });
            }}
            onToggleFollowBackingPlay={() => setMetroFollowBackingPlay((v) => !v)}
            onToggleAbLock={() => setMetroAbLockEnabled((v) => !v)}
            onChangeBeat1OffsetMs={(ms) => setMetroBeat1OffsetMs(ms)}
            onToggleSectionMap={() => setMetroSectionMapEnabled((v) => !v)}
            onChangeSectionMap={(sections) => setMetroSectionMap(sections)}
            onToggleBlues12Bar={() => setMetroBlues12Bar((v) => !v)}
            onToggleVisualPendulum={() => setMetroVisualPendulum((v) => !v)}
            onChangeGoalMinutes={setMetroGoalMinutes}
            onToggleCountIn={() => setCountInEnabled((v) => !v)}
            onSyncTempoRate={() => {
              const synced = Math.max(40, Math.min(220, Math.round(metroBpm * tempoRate)));
              setMetroBpm(synced);
              engine.setMetronomeConfig({ bpm: synced });
              setStatusMsg(`已按伴奏倍速 (${tempoRate.toFixed(2)}x) 同步节拍器至 ${synced} BPM`);
            }}
          />
        )}

        <HarmonicaVisualizer
          t={t}
          type={harpType}
          harpKey={harpKey}
          diatonicTuning={diatonicTuning}
          chromaticTuning={chromaticTuning}
          customHolesC={activePluginTuning?.holesC}
          targetCue={followAlongTargetCue}
          improvOverlay={improvOverlay}
          pitchHz={meter.pitchHz}
          match={meter.match}
          tuner={meter.tuner}
          rms={meter.rms}
          peak={meter.peak}
          getAnalyser={() => engine.getAnalyser()}
          a4Hz={a4Hz}
          onChangeA4Hz={(hz) => {
            setA4Hz(hz);
            engine.setA4Reference(hz);
          }}
        />

        {/* 工作台扩展模块一体化卡片（录音聚焦视图隐藏） */}
        {!hidePracticeExtension && (
        <StudioExtensionCard
          studioDockTab={studioDockTab}
          onSelectStudioDockTab={selectStudioDockTab}
          pluginTabs={pluginTabs}
          injectedChromaticTabs={injectedChromaticTabs}
          externalFollowTabId={externalFollowTabId}
          chromaticMasteryPluginEnabled={chromaticMasteryPluginEnabled}
          liveTabTranscriberPluginEnabled={liveTabTranscriberPluginEnabled}
          earTrainingPluginEnabled={earTrainingPluginEnabled}
          jamBandPluginEnabled={jamBandPluginEnabled}
          engine={engine}
          harpType={harpType}
          onChangeHarpType={setHarpType}
          harpKey={harpKey}
          onChangeHarpKey={setHarpKey}
          diatonicTuning={diatonicTuning}
          chromaticTuning={chromaticTuning}
          activePluginHolesC={activePluginTuning?.holesC}
          meter={meter}
          micActive={micActive}
          onToggleMic={handleToggleMic}
          metroBpm={metroBpm}
          onChangeMetroBpm={setMetroBpm}
          metroEnabled={metroEnabled}
          onSetMetroEnabled={setMetroEnabled}
          metroBeats={metroBeats}
          metroSound={metroSound}
          metroVol={metroVol}
          isRecording={isRecording}
          tracks={tracks}
          track={track}
          currentTimeSec={currentTimeSec}
          isPlaying={isPlaying}
          onTogglePlay={handleTogglePlay}
          onStopPlay={handleStopPlay}
          onTargetCueChange={setFollowAlongTargetCue}
          onImprovOverlayChange={setImprovOverlay}
          onRenderJamToBackingTrack={async (cfg: JamConfig) => {
            try {
              const info = await engine.renderJamToBackingTrack(cfg);
              if (!info) {
                setStatusMsg('即兴伴奏渲染失败：请检查和弦进行或浏览器音频环境');
                return;
              }
              setVocalCutStrength(0);
              engine.setBackingVocalCut(0);
              setTrack(info);
              setLoopA(0);
              setLoopB(info.durationSec);
              setSectionMarkers([]);
              setCurrentTimeSec(0);
              setIsPlaying(false);
              setStatusMsg(`✓ 已将即兴伴奏渲染为录音底轨「${info.name}」(${info.durationSec.toFixed(1)}s)`);
            } catch (err) {
              setStatusMsg(`渲染录音底轨失败：${String(err)}`);
            }
          }}
          onStatusMessage={setStatusMsg}
          onSendChromaticToFollow={(tab) => {
            setInjectedChromaticTabs([tab]);
            setExternalFollowTabId(tab.id);
            selectStudioDockTab('follow');
            setStatusMsg(`已将「${tab.title}」发送至动态简谱跟吹舞台`);
          }}
          onSaveScoreToProjectHub={(payload) => {
            const id = `tx_hub_${Date.now()}`;
            setInjectedChromaticTabs([
              {
                id,
                title: payload.title,
                bpm: payload.bpm,
                harmonicaType: payload.harmonicaType,
                key: payload.key,
                notation: payload.notation,
                author: '离线音频转简谱',
              },
            ]);
            setExternalFollowTabId(id);
            if (payload.bpm >= 40 && payload.bpm <= 220) {
              setMetroBpm(Math.round(payload.bpm));
            }
            setHubDraftTitle(payload.title);
            setShowProjectHub(true);
            void refreshProjectHub();
            setStatusMsg(`已关联转谱简谱「${payload.title}」，请在曲目中心确认信息并点击保存`);
          }}
          onSubtitleStateChange={(sub) => {
            videoJianpuSubtitleRef.current = sub;
          }}
          syncedTempo={syncedTempoBus}
        />
        )}

        {/* 插件快捷工具条（当已启用插件提供动作按钮时显示） */}
        {pluginActions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#283042] bg-[#141821] px-4 py-2 text-xs">
            <span className="font-semibold text-slate-400">{t.pluginsBtn}:</span>
            {pluginActions.map(({ pluginId, action }) => (
              <button
                key={`${pluginId}-${action.id}`}
                onClick={() => action.onTrigger(pluginHostContext)}
                className="rounded-lg border border-[#283042] bg-[#1b202c] px-2.5 py-1 text-xs text-sky-300 hover:border-sky-400 transition"
              >
                {action.label}
              </button>
            ))}
          </div>
        )}
          </div>

          {/* 可拖拽分栏手柄与右栏折叠开关（仅桌面端显示） */}
          {!hideRightRail && !rightRailCollapsed && (
            <div
              onMouseDown={handleStartSplitDrag}
              onDoubleClick={() => setSplitRatio(0.62)}
              title="左右拖动调整分栏宽度；双击重置默认比例"
              className="group relative hidden cursor-col-resize items-center justify-center xl:flex"
            >
              <div className="h-16 w-1 rounded-full bg-[#283042] transition group-hover:h-28 group-hover:bg-sky-400/80" />
              <button
                type="button"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => setRightRailCollapsed(true)}
                title="收起右侧控制台"
                className="absolute top-2 flex h-6 w-5 items-center justify-center rounded-md border border-[#283042] bg-[#141821] text-slate-400 opacity-0 shadow transition hover:border-sky-400 hover:text-sky-300 group-hover:opacity-100"
              >
                <PanelRightClose className="h-3 w-3" />
              </button>
            </div>
          )}

          {!hideRightRail && rightRailCollapsed && (
            <div className="hidden xl:flex xl:flex-col xl:items-center xl:pt-1">
              <button
                type="button"
                onClick={() => setRightRailCollapsed(false)}
                title="展开右侧控制台（音色 / 多轨 / 导出）"
                className="flex flex-col items-center gap-1.5 rounded-xl border border-[#283042] bg-[#141821] px-1.5 py-3 text-[11px] text-slate-300 hover:border-sky-400 hover:text-sky-300 transition"
              >
                <PanelRightOpen className="h-4 w-4 text-sky-400" />
                <span className="writing-mode-vertical text-[10px] tracking-wider" style={{ writingMode: 'vertical-rl' }}>
                  控制台
                </span>
              </button>
            </div>
          )}

          {/* 右侧停靠控制台：音色预设 → 多轨叠录机架 → 录音导出 */}
          {!hideRightRail && !rightRailCollapsed && (
          <aside className="flex min-w-0 flex-col gap-3.5 [&>*]:shrink-0 xl:h-full xl:overflow-y-auto xl:pl-1 xl:pr-1">
          <PresetPanel
            t={t}
            compact={false}
            presets={allPresets}
            selectedPresetId={presetId}
            editingParams={editingParams}
            onSelectPreset={handleSelectPreset}
            onChangeParams={handleChangeDspParams}
            onSaveCustomPreset={handleSaveCustomPreset}
            onDeleteCustomPreset={handleDeleteCustomPreset}
            customIrInfo={customIrInfo}
            onImportCustomIr={() => void handleImportCustomIr()}
            onClearCustomIr={handleClearCustomIr}
          />

          {multitrackRackPluginEnabled && (
            <TrackListPanel
              t={t}
              tracks={tracks}
              presets={allPresets}
              onImportTrack={handleImportTrackToRack}
              onUpdateTrack={(id, patch) => setTracks(engine.updateTrack(id, patch))}
              onDeleteTrack={(id) => setTracks(engine.deleteTrack(id))}
              onSmartMasterTrack={handleSmartMasterTrack}
              onAnalyzeTrackTechnique={(id) => void handleAnalyzeTrackTechnique(id)}
              onSplitTrackTakes={handleSplitTrackTakes}
              onDenoiseTrack={handleDenoiseTrack}
              onDeclickTrack={handleDeclickTrack}
              onSilenceTrackRegion={handleSilenceTrackRegion}
              onTrimTrackRegion={handleTrimTrackRegion}
              onPreviewTrackRegion={(id, s, e) => engine.previewTrackRegion(id, s, e)}
              onDebreathTrack={handleDebreathTrack}
              onDepopTrack={handleDepopTrack}
              onCompTracks={handleCompTracks}
              canUndo={engine.canUndo()}
              canRedo={engine.canRedo()}
              onUndo={handleUndoTrackEdit}
              onRedo={handleRedoTrackEdit}
            />
          )}

          <RecordingExportCard
            t={t}
            countInEnabled={countInEnabled}
            onChangeCountInEnabled={setCountInEnabled}
            recordWithBacking={recordWithBacking}
            onChangeRecordWithBacking={setRecordWithBacking}
            latencyCompensationMs={latencyCompensationMs}
            onChangeLatencyCompensationMs={setLatencyCompensationMs}
            noiseGateEnabled={noiseGateEnabled}
            onChangeNoiseGateEnabled={setNoiseGateEnabled}
            noiseGateThresholdDb={noiseGateThresholdDb}
            onChangeNoiseGateThresholdDb={setNoiseGateThresholdDb}
            loudnessPresetId={loudnessPresetId}
            onChangeLoudnessPreset={(next) => {
              setLoudnessPresetId(next);
              engine.setExportLoudnessPreset(next);
              syncLoudnessReportPreset(next);
            }}
            loudnessReport={loudnessReport}
            isCheckingLoudness={isCheckingLoudness}
            onCheckMixLoudness={() => void handleCheckMixLoudness()}
            lastExportLoudnessSummary={lastExportLoudnessSummary}
            harpPocketMode={harpPocketMode}
            onChangeHarpPocketMode={setHarpPocketMode}
            isSamplingNoise={isSamplingNoise}
            hasNoiseProfile={hasNoiseProfile}
            onCaptureNoiseProfile={() => void handleCaptureNoiseProfile()}
            showRecSettings={showRecSettings}
            onToggleRecSettings={() => setShowRecSettings((v) => !v)}
            isCalibrating={isCalibrating}
            onCalibrateLatency={handleCalibrateLatency}
            isRecording={isRecording}
            punchInPhase={punchInPhase}
            countInBeat={countInBeat}
            metroBeats={metroBeats}
            tracks={tracks}
            track={track}
            onToggleRecord={handleToggleRecord}
            onPreviewMix={handlePreviewMix}
            onTogglePunchIn={() => void handleTogglePunchIn()}
            loopA={loopA}
            loopB={loopB}
            exportFormat={exportFormat}
            onChangeExportFormat={setExportFormat}
            videoExportProgress={videoExportProgress}
            onExportAudio={(fmt) => void handleExport(fmt)}
            onExportWithJam={(fmt) => void handleExportWithJam(fmt)}
            isExportingJamMix={isExportingJamMix}
            onExportVideo={() => void handleExportVideo(videoExportConfig)}
            videoFormatLabel={videoExportConfig.containerPref === 'webm' ? 'WEBM' : 'MP4'}
            videoConfigSummary={formatVideoConfigSummary(videoExportConfig)}
            onOpenVideoExportModal={() => setShowVideoExportModal(true)}
            backingVol={backingVol}
            onChangeBackingVol={(v) => {
              setBackingVol(v);
              engine.setBackingVolume(v);
            }}
            onOpenProject={handleOpenProject}
            onSaveProject={handleSaveProject}
            onOpenProjectHub={() => {
              setShowProjectHub(true);
              void refreshProjectHub();
            }}
            activeSongTitle={activeSongTitle}
            preRecordEnabled={preRecordEnabled}
            onChangePreRecordEnabled={setPreRecordEnabled}
            monitorEnabled={monitorEnabled}
            monitorVolume={monitorVolume}
            onChangeMonitorVolume={(v) => {
              setMonitorVolume(v);
              engine.setMonitorVolume(v);
            }}
            monitorFxMode={monitorFxMode}
            onChangeMonitorFxMode={handleChangeMonitorFxMode}
            measuredLatencyMs={engine.getMeasuredRoundTripMs()}
            isGainChecking={isGainChecking}
            gainCheckHint={gainCheckHint}
            onRunGainCheck={() => void handleRunGainCheck()}
            isLoopTakeRecording={isLoopTakeRecording}
            onToggleLoopTake={() => void handleToggleLoopTake()}
          />
          </aside>
          )}
        </div>
      </main>
        );
      })()}

      <AppFooterBar
        t={t}
        locale={locale}
        statusMsg={statusMsg}
        toastVisible={toastVisible}
        isDraggingAudio={isDraggingAudio}
        onDragLeaveAudio={() => setIsDraggingAudio(false)}
        onDropAudioFile={(e) => void handleDropAudioFile(e)}
        audioBackend={audioBackend}
        wasapiStats={wasapiStats}
        onChangeAudioBackend={handleChangeAudioBackend}
        monitorEnabled={monitorEnabled}
        onToggleMonitor={handleToggleMonitor}
        midiDevicesCount={midiDevices.length}
        onOpenPedal={() => setShowPedal(true)}
        onOpenShortcuts={() => setShowShortcuts(true)}
      />

      <AppModalsLayer
        engine={engine}
        locale={locale}
        t={t}
        themePref={themePref}
        pluginThemes={pluginThemes}
        harpType={harpType}
        harpKey={harpKey}
        diatonicTuning={diatonicTuning}
        chromaticTuning={chromaticTuning}
        activePluginTuningHolesC={activePluginTuning?.holesC}
        micActive={micActive}
        monitorEnabled={monitorEnabled}
        monitorFxMode={monitorFxMode}
        showOnboarding={showOnboarding}
        setShowOnboarding={setShowOnboarding}
        showHelp={showHelp}
        setShowHelp={setShowHelp}
        showCircleOfFifths={showCircleOfFifths}
        setShowCircleOfFifths={setShowCircleOfFifths}
        showPlugins={showPlugins}
        setShowPlugins={setShowPlugins}
        pluginEntries={pluginEntries}
        onTogglePlugin={(id, en) => {
          pluginManager.setEnabled(id, en);
          persistUserPlugins();
        }}
        onInstallPluginScript={handleInstallPluginScript}
        onImportJsonPlugin={handleImportJsonPlugin}
        onExportJsonPlugin={handleExportJsonPlugin}
        onUninstallPlugin={handleUninstallPlugin}
        showAccuracyDashboard={showAccuracyDashboard}
        setShowAccuracyDashboard={setShowAccuracyDashboard}
        accuracyTracker={accuracyTracker}
        todayMetroBars={todayMetroBars}
        bumpAccuracyDashboardTick={() => setAccuracyDashboardTick((v) => v + 1)}
        setInjectedChromaticTabs={setInjectedChromaticTabs}
        setExternalFollowTabId={setExternalFollowTabId}
        selectStudioDockTab={selectStudioDockTab}
        showPedal={showPedal}
        setShowPedal={setShowPedal}
        pedalBindings={pedalBindings}
        learningPedalAction={learningPedalAction}
        setLearningPedalAction={setLearningPedalAction}
        updatePedalBindings={updatePedalBindings}
        midiSupported={midiSupported}
        midiDevices={midiDevices}
        showShortcuts={showShortcuts}
        setShowShortcuts={setShowShortcuts}
        showVideoExportModal={showVideoExportModal}
        setShowVideoExportModal={setShowVideoExportModal}
        videoExportConfig={videoExportConfig}
        setVideoExportConfig={setVideoExportConfig}
        handleExportVideo={handleExportVideo}
        track={track}
        tracks={tracks}
        jianpuSubtitle={videoJianpuSubtitleRef.current}
        videoExportProgress={videoExportProgress}
        busyProgressTask={busyProgressTask}
        coachTrackId={coachTrackId}
        coachReport={coachReport}
        techniqueHistory={techniqueHistory}
        coachEntryId={coachEntryId}
        onSelectCoachTrack={(id) => void handleAnalyzeTrackTechnique(id)}
        onCloseCoach={() => {
          setCoachTrackId(null);
          setCoachReport(null);
        }}
        showProjectHub={showProjectHub}
        onCloseProjectHub={() => {
          setShowProjectHub(false);
          setHubDraftTitle(null);
        }}
        hubConfig={hubConfig}
        hubProjects={hubProjects}
        activeSongId={activeSongId}
        hubDraftTitle={hubDraftTitle}
        hubLoading={hubLoading}
        hubBusy={hubBusy}
        hasCurrentScore={Boolean(currentLinkedScore)}
        onRefreshHub={() => void refreshProjectHub()}
        onPickHubDir={() => void handlePickHubDir()}
        onResetHubDir={() => void handleResetHubDir()}
        onOpenHubDir={() => void handleOpenHubDir()}
        onSaveToHub={(opts) => void handleSaveToProjectHub(opts)}
        onOpenFromHub={(id) => void handleOpenFromProjectHub(id)}
        onDeleteFromHub={(id) => void handleDeleteFromProjectHub(id)}
        onCycleHubMastery={(id, next) => void handleCycleHubMastery(id, next)}
        onExportHarpPack={(mode, title, artist, tags) =>
          void handleExportHarpPack(mode, title, artist, tags)
        }
        onImportHarpPack={() => void handleImportHarpPack()}
        showLicenseModal={showLicenseModal}
        lockedFeatureLabel={lockedFeatureLabel}
        onCloseLicenseModal={() => {
          setShowLicenseModal(false);
          setLockedFeatureLabel(null);
        }}
        setStatusMsg={setStatusMsg}
      />
    </div>
  );
}
