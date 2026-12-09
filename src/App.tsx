import React from 'react';
import {
  Cpu,
  Download,
  Footprints,
  Headphones,
  Keyboard,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';
import {
  AudioEngine,
  AudioInputDevice,
  AudioOutputDevice,
  BackingTrackInfo,
  HarpTrackMeta,
  MeterAndPitchFrame,
  getDefaultBeatPattern,
} from './audio/AudioEngine';
import { InputChannelMode } from './audio/recorderWorklet';
import type { VideoJianpuSubtitle } from './audio/VideoExporter';
import { BUILTIN_DSP_PRESETS, BUILTIN_PRESET_LIST, DspPreset, DspPresetId } from './core/dspPresets';
import { BreathAction, ChromaticTuning, DiatonicTuning, HarmonicaKey, HarmonicaType } from './core/harmonicaMap';
import { TRANSLATIONS } from './core/i18n';
import { APP_VERSION } from './core/version';
import { useRecordingStudio } from './hooks/useRecordingStudio';
import {
  DEFAULT_METRONOME_PREFS,
  PracticeRoutinePreset,
} from './core/metronomePresets';
import type { PluginHostContext } from './core/pluginSystem';
import type { BackingSectionMarker } from './core/projectSerializer';
import { isTauriRuntime, platformAdapter } from './adapters/platformAdapter';
import { HeaderBar } from './components/HeaderBar';
import { WaveformPanel } from './components/WaveformPanel';
import { HarmonicaVisualizer } from './components/HarmonicaVisualizer';
import { TrackListPanel } from './components/TrackListPanel';
import { PresetPanel } from './components/PresetPanel';
import { MetronomeBar } from './components/MetronomeBar';
import { ScrollingTipsTicker } from './components/ScrollingTipsTicker';
import { exportDiagnosticsReport } from './core/diagnostics';
import { buildWeakHoleDrillPlan } from './core/weakHoleDrill';
import { LoudnessPresetId } from './core/loudnessNormalizer';
import { StudioExtensionCard, StudioDockTab } from './components/StudioExtensionCard';

const HelpModal = React.lazy(() =>
  import('./components/HelpAndOnboarding').then((m) => ({ default: m.HelpModal })),
);
const OnboardingModal = React.lazy(() =>
  import('./components/HelpAndOnboarding').then((m) => ({ default: m.OnboardingModal })),
);
const CircleOfFifthsModal = React.lazy(() =>
  import('./components/CircleOfFifthsModal').then((m) => ({ default: m.CircleOfFifthsModal })),
);
const PluginManagerModal = React.lazy(() =>
  import('./components/PluginManagerModal').then((m) => ({ default: m.PluginManagerModal })),
);
const AccuracyTrackerModal = React.lazy(() =>
  import('./components/AccuracyTrackerModal').then((m) => ({ default: m.AccuracyTrackerModal })),
);
const PedalConfigModal = React.lazy(() =>
  import('./components/PedalConfigModal').then((m) => ({ default: m.PedalConfigModal })),
);
const ShortcutsModal = React.lazy(() =>
  import('./components/ShortcutsModal').then((m) => ({ default: m.ShortcutsModal })),
);
const VideoExportModal = React.lazy(() =>
  import('./components/VideoExportModal').then((m) => ({ default: m.VideoExportModal })),
);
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
import { resolveThemeVideoColors, useProjectAndExport } from './hooks/useProjectAndExport';
import { useGlobalShortcuts } from './hooks/useGlobalShortcuts';
import { useMetronomeController } from './hooks/useMetronomeController';

const CUSTOM_PRESETS_STORAGE_KEY = 'harpstudio_custom_presets_v1';
const ONBOARDED_STORAGE_KEY = 'harpstudio_onboarded_v1';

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

function isLikelyBluetoothDevice(label?: string): boolean {
  return /bluetooth|hands-free|hfp|ag audio|airpods|buds|wh-1000|freebuds|蓝牙/i.test(label ?? '');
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

  const [devices, setDevices] = React.useState<AudioInputDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = React.useState<string>('');
  const [outputDevices, setOutputDevices] = React.useState<AudioOutputDevice[]>([]);
  const [selectedOutputDeviceId, setSelectedOutputDeviceId] = React.useState<string>('');
  const [micActive, setMicActive] = React.useState(false);
  const [monitorEnabled, setMonitorEnabled] = React.useState(false);
  const [monitorFxMode, setMonitorFxMode] = React.useState<'dry' | 'warm' | 'hall'>('hall');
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
    pluginActions,
    persistUserPlugins,
    handleInstallPluginScript,
    handleImportJsonPlugin,
    handleExportJsonPlugin,
    handleUninstallPlugin,
  } = usePluginSystem(setStatusMsg);

  const {
    uiMode,
    setUiMode,
    themePref,
    setThemePref,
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
  const [isRecording, setIsRecording] = React.useState(false);
  const [tracks, setTracks] = React.useState<HarpTrackMeta[]>([]);
  const ensureMicRef = React.useRef<() => Promise<void>>(async () => {});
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
  const [audioBackend, setAudioBackend] = React.useState<'webaudio' | 'wasapi'>('webaudio');
  const [inputChannelMode, setInputChannelMode] = React.useState<InputChannelMode>(() => {
    try {
      const saved = localStorage.getItem('harpstudio_input_ch_v1');
      if (saved === 'ch1' || saved === 'ch2' || saved === 'mix') return saved;
    } catch {
      // ignore
    }
    return 'ch1';
  });
  const [wasapiBufferFrames, setWasapiBufferFrames] = React.useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('harpstudio_wasapi_buf_v1'));
      if ([0, 128, 256, 512].includes(saved)) return saved;
    } catch {
      // ignore
    }
    return 0;
  });
  const [exportFormat, setExportFormat] = React.useState<'wav' | 'flac' | 'mp3' | 'video'>('wav');
  const [showVideoExportModal, setShowVideoExportModal] = React.useState(false);
  const [videoExportConfig, setVideoExportConfig] = React.useState<VideoExportConfig>(() =>
    loadSavedVideoExportConfig()
  );
  React.useEffect(() => {
    saveVideoExportConfig(videoExportConfig);
  }, [videoExportConfig]);
  const [showRecSettings, setShowRecSettings] = React.useState(false);
  const [vocalCutStrength, setVocalCutStrength] = React.useState(0);
  const [sectionMarkers, setSectionMarkers] = React.useState<BackingSectionMarker[]>([]);
  const [injectedChromaticTabs, setInjectedChromaticTabs] = React.useState<PluginTabSong[]>([]);
  const [externalFollowTabId, setExternalFollowTabId] = React.useState<string | null>(null);

  const [studioDockTab, setStudioDockTab] = React.useState<StudioDockTab>(() => {
    try {
      const saved = localStorage.getItem('harpstudio_dock_tab_v1');
      if (
        saved === 'follow' ||
        saved === 'chromatic' ||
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

  React.useEffect(() => {
    engine.setInputChannelMode(inputChannelMode);
    try {
      localStorage.setItem('harpstudio_input_ch_v1', inputChannelMode);
    } catch {
      // ignore
    }
  }, [engine, inputChannelMode]);

  React.useEffect(() => {
    engine.registerCustomPresets([...pluginPresets, ...customPresets]);
    try {
      localStorage.setItem(CUSTOM_PRESETS_STORAGE_KEY, JSON.stringify(customPresets));
    } catch {
      // ignore
    }
  }, [engine, pluginPresets, customPresets]);

  const isRecordingRef = React.useRef(false);
  isRecordingRef.current = isRecording;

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
    const refreshDeviceLists = (notifyChange = false) => {
      if (notifyChange && isRecordingRef.current) {
        return;
      }
      void engine.listInputDevices(!notifyChange).then((list) => {
        setDevices(list);
        if (list.length > 0 && (!selectedDeviceId || !list.some((d) => d.deviceId === selectedDeviceId))) {
          setSelectedDeviceId(list[0].deviceId);
        }
        void engine.listOutputDevices().then((outs) => {
          setOutputDevices(outs);
          if (outs.length > 0 && (!selectedOutputDeviceId || !outs.some((d) => d.deviceId === selectedOutputDeviceId))) {
            setSelectedOutputDeviceId(outs[0].deviceId);
          }
          if (notifyChange) {
            setStatusMsg('🔌 检测到音频设备变动，已自动刷新输入/输出列表');
          }
        });
      });
    };
    refreshDeviceLists(false);
    const onDeviceChange = () => refreshDeviceLists(true);
    navigator.mediaDevices?.addEventListener?.('devicechange', onDeviceChange);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', onDeviceChange);
      cancelVideoExportRef.current?.();
      engine.setMetronomeConfig({ enabled: false });
      engine.setOnBeatCallback(null);
      engine.setOnPlaybackEndedCallback(null);
      engine.stopMic();
    };
  }, [engine]);

  React.useEffect(() => {
    let rafId = 0;
    const tick = () => {
      if (micActive) {
        const frame = engine.pollMeterAndPitch();
        setMeter(frame);
        pluginManager.emitPitch(frame.match, frame.pitchHz);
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
        setCurrentTimeSec(nextSec);
        if (isRecording) {
          syncLiveRecordingPeaks();
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [engine, pluginManager, micActive, isPlaying, isRecording, loopEnabled, metroAbLockEnabled, metroEnabled, metroBeat1OffsetMs, syncLiveRecordingPeaks]);

  const handleToggleMic = async () => {
    if (micActive) {
      engine.stopMic();
      setMicActive(false);
      setStatusMsg(t.status.micClosed);
    } else {
      try {
        const inLabel = devices.find((d) => d.deviceId === selectedDeviceId)?.label;
        await engine.startMic(selectedDeviceId || undefined, inLabel);
        setMicActive(true);
        setStatusMsg(t.status.micConnected);
      } catch (err) {
        setStatusMsg(`${t.status.micError}${String(err)}`);
      }
    }
  };
  ensureMicRef.current = async () => {
    if (!micActive) await handleToggleMic();
  };

  const handleSelectDevice = async (nextId: string) => {
    setSelectedDeviceId(nextId);
    if (micActive) {
      try {
        const devName = devices.find((d) => d.deviceId === nextId)?.label ?? t.defaultMic;
        await engine.startMic(nextId || undefined, devName);
        setStatusMsg(`${t.status.micSwitched}${devName}`);
      } catch (err) {
        setStatusMsg(`${t.status.micSwitchError}${String(err)}`);
      }
    }
  };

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

  const handleSelectPreset = (p: DspPreset) => {
    setPresetId(p.id);
    setEditingParams({ ...p });
    engine.setPreset(p.id);
    setStatusMsg(`${t.status.presetChanged}${p.name}`);
  };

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
    selections: { trackId: string; startSec: number; endSec: number }[]
  ) => {
    const next = engine.compTracks(selections);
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
  }, [engine]);

  const handleRedoTrackEdit = React.useCallback(() => {
    const next = engine.redoTrackEdit();
    if (!next) return;
    setTracks(next);
    setStatusMsg('↪ 已重做音轨编辑');
  }, [engine]);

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

  const {
    videoExportProgress,
    cancelVideoExportRef,
    loudnessReport,
    isCheckingLoudness,
    lastExportLoudnessSummary,
    handleCheckMixLoudness,
    syncLoudnessReportPreset,
    handleExport,
    handleExportVideo,
    handleSaveProject,
    handleOpenProject,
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
  });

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
      className="relative flex h-screen flex-col overflow-hidden bg-[#0c0e14] text-slate-100"
    >
      <HeaderBar
        t={t}
        uiMode={uiMode}
        onChangeUiMode={setUiMode}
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
        onSelectOutputDevice={(id) => {
          setSelectedOutputDeviceId(id);
          const outLabel = outputDevices.find((d) => d.deviceId === id)?.label;
          void engine.setOutputDevice(id, outLabel).then(({ ok, wasapiFallback }) => {
            if (wasapiFallback && audioBackend === 'wasapi' && isTauriRuntime()) {
              setStatusMsg('⚠️ 未在 WASAPI 中匹配到所选输出设备，原生耳返已回退到系统默认输出');
            } else if (ok && monitorEnabled && isLikelyBluetoothDevice(outLabel)) {
              setStatusMsg('⚠️ 当前输出为蓝牙设备，耳返可能延迟 120–250ms；建议改用有线耳机');
            } else {
              setStatusMsg(ok ? '已切换音频输出设备' : '当前环境不支持切换输出设备，请在系统设置中更改');
            }
          });
        }}
        onTestAudioOutput={() => {
          void engine.playTestTone().then(() => {
            setStatusMsg('已发送测试提示音（若仍无声请检查系统音量合成器是否静音/锁在 1）');
          });
        }}
        micActive={micActive}
        onToggleMic={handleToggleMic}
        meter={meter}
        monitorEnabled={monitorEnabled}
        onToggleMonitor={() => {
          const next = !monitorEnabled;
          setMonitorEnabled(next);
          engine.setMonitorEnabled(next);
          if (next) {
            const outLabel = outputDevices.find((d) => d.deviceId === selectedOutputDeviceId)?.label;
            const inLabel = devices.find((d) => d.deviceId === selectedDeviceId)?.label;
            if (isLikelyBluetoothDevice(outLabel) || isLikelyBluetoothDevice(inLabel)) {
              setStatusMsg('⚠️ 检测到蓝牙音频设备，无线传输会带来 120–250ms 延迟；建议插有线耳机');
            } else if (audioBackend === 'wasapi' && isTauriRuntime()) {
              setStatusMsg('✓ 已开启 WASAPI 原生低延迟耳返直通');
            }
          }
        }}
        themePref={themePref}
        pluginThemes={pluginThemes}
        onChangeTheme={setThemePref}
        locale={locale}
        onChangeLocale={setLocale}
        onOpenPlugins={() => setShowPlugins(true)}
        onOpenPedal={() => setShowPedal(true)}
        midiDeviceCount={midiDevices.length}
        audioBackend={audioBackend}
        onChangeAudioBackend={(backend) => {
          setAudioBackend(backend);
          engine.setAudioBackend(backend);
          if (micActive) {
            void engine.startMic(selectedDeviceId || undefined);
          }
          setStatusMsg(
            backend === 'wasapi'
              ? '✓ 已切换为原生 WASAPI (cpal) 低延迟采集引擎'
              : '已切换回 WebAudio 实时效果链引擎'
          );
        }}
        inputChannelMode={inputChannelMode}
        onChangeInputChannelMode={setInputChannelMode}
        wasapiBufferFrames={wasapiBufferFrames}
        onChangeWasapiBufferFrames={(frames) => {
          setWasapiBufferFrames(frames);
          try {
            localStorage.setItem('harpstudio_wasapi_buf_v1', String(frames));
          } catch {
            // ignore
          }
          void engine.setWasapiBufferFrames(frames, selectedDeviceId || undefined);
        }}
        onOpenHelp={() => setShowHelp(true)}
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

      <main className="mx-auto min-h-0 w-full max-w-[1920px] flex-1 overflow-y-auto px-4 py-3 xl:overflow-hidden xl:px-5">
        <div
          ref={splitContainerRef}
          style={
            !focusStage && !rightRailCollapsed
              ? ({
                  '--hs-split-left': `${splitRatio}fr`,
                  '--hs-split-right': `${(1 - splitRatio).toFixed(3)}fr`,
                } as React.CSSProperties)
              : undefined
          }
          className={
            focusStage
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
          compact={uiMode !== 'advanced'}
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
          onSetLoopA={() => {
            setLoopA(currentTimeSec);
            engine.setLoop(loopEnabled, currentTimeSec, loopB);
          }}
          onSetLoopB={() => {
            setLoopB(currentTimeSec);
            engine.setLoop(loopEnabled, loopA, currentTimeSec);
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

        {uiMode === 'advanced' && metronomePluginEnabled && (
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
          uiMode={uiMode}
          type={harpType}
          harpKey={harpKey}
          diatonicTuning={diatonicTuning}
          chromaticTuning={chromaticTuning}
          customHolesC={activePluginTuning?.holesC}
          targetCue={followAlongTargetCue}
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

        {/* 工作台扩展模块一体化卡片（仅高级模式显示，保持简洁模式清爽） */}
        <StudioExtensionCard
          uiMode={uiMode}
          studioDockTab={studioDockTab}
          onSelectStudioDockTab={selectStudioDockTab}
          pluginTabs={pluginTabs}
          injectedChromaticTabs={injectedChromaticTabs}
          externalFollowTabId={externalFollowTabId}
          chromaticMasteryPluginEnabled={chromaticMasteryPluginEnabled}
          liveTabTranscriberPluginEnabled={liveTabTranscriberPluginEnabled}
          earTrainingPluginEnabled={earTrainingPluginEnabled}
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
          onStatusMessage={setStatusMsg}
          onSendChromaticToFollow={(tab) => {
            setInjectedChromaticTabs([tab]);
            setExternalFollowTabId(tab.id);
            selectStudioDockTab('follow');
            setStatusMsg(`已将「${tab.title}」发送至动态简谱跟吹舞台`);
          }}
          onSubtitleStateChange={(sub) => {
            videoJianpuSubtitleRef.current = sub;
          }}
          syncedTempo={syncedTempoBus}
        />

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

          {/* 可拖拽分栏手柄与右栏折叠开关（仅桌面端非专注模式显示） */}
          {!focusStage && !rightRailCollapsed && (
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

          {!focusStage && rightRailCollapsed && (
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
          {!focusStage && !rightRailCollapsed && (
          <aside className="flex min-w-0 flex-col gap-3.5 [&>*]:shrink-0 xl:h-full xl:overflow-y-auto xl:pl-1 xl:pr-1">
          <PresetPanel
            t={t}
            compact={uiMode !== 'advanced'}
            presets={allPresets}
            selectedPresetId={presetId}
            editingParams={editingParams}
            onSelectPreset={handleSelectPreset}
            onChangeParams={handleChangeDspParams}
            onSaveCustomPreset={handleSaveCustomPreset}
            onDeleteCustomPreset={handleDeleteCustomPreset}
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
            uiMode={uiMode}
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
            preRecordEnabled={preRecordEnabled}
            onChangePreRecordEnabled={setPreRecordEnabled}
            monitorEnabled={monitorEnabled}
            monitorVolume={monitorVolume}
            onChangeMonitorVolume={(v) => {
              setMonitorVolume(v);
              engine.setMonitorVolume(v);
            }}
            monitorFxMode={monitorFxMode}
            onChangeMonitorFxMode={(mode) => {
              setMonitorFxMode(mode);
              if (mode === 'dry') engine.setMonitorFx(false, 0);
              else if (mode === 'warm') engine.setMonitorFx(true, 0);
              else engine.setMonitorFx(true, 0.14);
            }}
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

      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#283042] bg-[#141821] px-5 py-1.5 text-xs text-slate-400">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400/80" />
          <span className="truncate">{statusMsg}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isTauriRuntime() && (
            <button
              type="button"
              onClick={() => {
                const next = audioBackend === 'wasapi' ? 'webaudio' : 'wasapi';
                setAudioBackend(next);
                engine.setAudioBackend(next);
                if (micActive) void engine.startMic(selectedDeviceId || undefined);
                setStatusMsg(
                  next === 'wasapi'
                    ? '✓ 已切换为原生 WASAPI (cpal) 低延迟采集引擎'
                    : '已切换回 WebAudio 实时效果链引擎'
                );
              }}
              title="点击切换音频采集引擎"
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition ${
                audioBackend === 'wasapi'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-[#283042] bg-[#0c0e14] text-slate-400 hover:border-sky-400 hover:text-slate-200'
              }`}
            >
              <Cpu className="h-3 w-3" />
              {audioBackend === 'wasapi' ? 'WASAPI' : 'WebAudio'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !monitorEnabled;
              setMonitorEnabled(next);
              engine.setMonitorEnabled(next);
            }}
            title={t.monitorTip}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition ${
              monitorEnabled
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                : 'border-[#283042] bg-[#0c0e14] text-slate-400 hover:border-sky-400 hover:text-slate-200'
            }`}
          >
            <Headphones className="h-3 w-3" />
            {monitorEnabled ? '耳返开' : '耳返关'}
          </button>

          <button
            type="button"
            onClick={() => setShowPedal(true)}
            title="MIDI / 蓝牙脚踏开关映射"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition ${
              midiDevices.length > 0
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-[#283042] bg-[#0c0e14] text-slate-400 hover:border-sky-400 hover:text-slate-200'
            }`}
          >
            <Footprints className="h-3 w-3" />
            {midiDevices.length > 0 ? `脚踏 ${midiDevices.length}` : '脚踏'}
          </button>

          <button
            type="button"
            onClick={() => setShowShortcuts(true)}
            title="键盘快捷键速查 (?)"
            className="inline-flex items-center gap-1 rounded-md border border-[#283042] bg-[#0c0e14] px-2 py-0.5 text-[10px] font-medium text-slate-400 hover:border-sky-400 hover:text-sky-300 transition"
          >
            <Keyboard className="h-3 w-3" />
            <span>?</span>
          </button>

          <span className="px-1 font-mono text-[11px] font-semibold text-slate-400">
            HarpStudio {APP_VERSION}
          </span>
        </div>

        <div className="hidden lg:flex lg:justify-end">
          <ScrollingTipsTicker locale={locale} />
        </div>
      </footer>
      <React.Suspense fallback={null}>
        {showOnboarding && (
          <OnboardingModal
            locale={locale}
            onClose={() => {
              setShowOnboarding(false);
              try {
                localStorage.setItem(ONBOARDED_STORAGE_KEY, '1');
              } catch {
                // ignore
              }
            }}
          />
        )}

        {showHelp && (
          <HelpModal
            locale={locale}
            onClose={() => setShowHelp(false)}
            onReplayTour={() => setShowOnboarding(true)}
            onExportDiagnostics={async () => {
              const res = await exportDiagnosticsReport({
                audioBackend: engine.getAudioBackend(),
                measuredRoundTripMs: engine.getMeasuredRoundTripMs(),
                micActive,
                monitorEnabled,
                monitorFxMode,
                harmonicaType: harpType,
                harmonicaKey: harpKey,
                locale,
              });
              if (res.saved) {
                setStatusMsg(
                  locale === 'en'
                    ? `Diagnostics exported: ${res.filePath ?? 'diagnostics.json'}`
                    : locale === 'ja'
                      ? `診断ログを書き出しました: ${res.filePath ?? 'diagnostics.json'}`
                      : `已导出诊断包：${res.filePath ?? 'diagnostics.json'}`,
                );
              }
            }}
          />
        )}

        {showCircleOfFifths && (
          <CircleOfFifthsModal
            locale={locale}
            harpKey={harpKey}
            onClose={() => setShowCircleOfFifths(false)}
          />
        )}

        {showPlugins && (
          <PluginManagerModal
            locale={locale}
            entries={pluginEntries}
            onTogglePlugin={(id, en) => {
              pluginManager.setEnabled(id, en);
              persistUserPlugins();
            }}
            onInstallScript={handleInstallPluginScript}
            onImportJsonPlugin={handleImportJsonPlugin}
            onExportJsonPlugin={handleExportJsonPlugin}
            onUninstallPlugin={handleUninstallPlugin}
            onClose={() => setShowPlugins(false)}
          />
        )}

        {showAccuracyDashboard && accuracyTracker && (
          <AccuracyTrackerModal
            stats={accuracyTracker.getStats()}
            history={accuracyTracker.getHistory()}
            holeStats={accuracyTracker.getAllHoleStats()}
            todayMetroBars={todayMetroBars}
            onResetToday={() => {
              accuracyTracker.reset();
              setAccuracyDashboardTick((t) => t + 1);
              setStatusMsg('[准音统计插件] 已重置今日统计');
            }}
            onClearHistory={() => {
              accuracyTracker.clearHistory();
              setAccuracyDashboardTick((t) => t + 1);
              setStatusMsg('[准音统计插件] 已清空全部历史打卡与孔位诊断记录');
            }}
            onLaunchWeakHoleDrill={() => {
              const plan = buildWeakHoleDrillPlan({
                holeStats: accuracyTracker.getAllHoleStats(),
                harmonicaType: harpType,
                harpKey,
                diatonicTuning,
                chromaticTuning,
                customHolesC: activePluginTuning?.holesC,
              });
              if (!plan) {
                setStatusMsg('[准音统计插件] 暂无足够孔位偏差样本，吹奏几个音符后再试');
                return;
              }
              setInjectedChromaticTabs([
                {
                  id: plan.id,
                  title: plan.title,
                  bpm: plan.bpm,
                  harmonicaType: harpType,
                  key: plan.songKey,
                  notation: plan.notation,
                  author: '准音诊断专项',
                },
              ]);
              setExternalFollowTabId(plan.id);
              if (uiMode === 'simple') {
                setUiMode('advanced');
              }
              selectStudioDockTab('follow');
              setShowAccuracyDashboard(false);
              setStatusMsg(plan.summary);
            }}
            onClose={() => setShowAccuracyDashboard(false)}
          />
        )}

        {showPedal && (
          <PedalConfigModal
            open={showPedal}
            onClose={() => setShowPedal(false)}
            bindings={pedalBindings}
            learningAction={learningPedalAction}
            onStartLearn={setLearningPedalAction}
            onChangeBindings={updatePedalBindings}
            midiSupported={midiSupported}
            midiDevices={midiDevices}
          />
        )}

        {showShortcuts && (
          <ShortcutsModal open={showShortcuts} onClose={() => setShowShortcuts(false)} t={t} uiMode={uiMode} />
        )}

        {showVideoExportModal && (
          <VideoExportModal
            open={showVideoExportModal}
            onClose={() => setShowVideoExportModal(false)}
            config={videoExportConfig}
            onChangeConfig={setVideoExportConfig}
            onStartExport={() => {
              setShowVideoExportModal(false);
              void handleExportVideo(videoExportConfig);
            }}
            harmonicaType={harpType}
            harmonicaKey={harpKey}
            diatonicTuning={diatonicTuning}
            chromaticTuning={chromaticTuning}
            customHolesC={activePluginTuning?.holesC}
            title={
              track ? track.name.replace(/\.[^.]+$/, '') : tracks[0]?.name || 'HarpStudio_Cover'
            }
            subtitle={`${harpKey} · ${t.harpTypes[harpType]}`}
            versionText={APP_VERSION}
            themeColors={resolveThemeVideoColors(themePref, pluginThemes)}
            labels={
              locale === 'en'
                ? { playingText: '♪ Playing...', holePrefix: 'Hole' }
                : locale === 'ja'
                  ? { playingText: '♪ 演奏中...', holePrefix: '穴' }
                  : { playingText: '♪ 吹奏中...', holePrefix: '孔' }
            }
            jianpuSubtitle={videoJianpuSubtitleRef.current}
            isExporting={videoExportProgress !== null}
          />
        )}
      </React.Suspense>

      {toastVisible && (
        <div className="hs-fade-in fixed bottom-11 right-5 z-40 flex max-w-sm items-center gap-2.5 rounded-full border border-white/[0.12] bg-[#141821]/95 px-4 py-2 text-xs text-slate-100 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.75)] backdrop-blur-md">
          <span className="h-2 w-2 shrink-0 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
          <span className="truncate">{statusMsg}</span>
        </div>
      )}

      {isDraggingAudio && (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={() => setIsDraggingAudio(false)}
          onDrop={(e) => void handleDropAudioFile(e)}
          className="hs-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-6 backdrop-blur-md"
        >
          <div className="flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-sky-400 bg-[#141821]/95 px-8 py-12 text-center shadow-[0_0_40px_rgba(56,189,248,0.25)]">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/40">
              <Download className="h-6 w-6 rotate-180" />
            </span>
            <p className="text-base font-bold text-slate-100">松开鼠标以加载伴奏音频</p>
            <p className="text-xs text-slate-400">支持 MP3 / WAV / FLAC / OGG / M4A / AAC</p>
          </div>
        </div>
      )}
    </div>
  );
}
