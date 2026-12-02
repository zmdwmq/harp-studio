import React from 'react';
import { Circle, Square, Play, Download, Volume2, Save, FolderOpen, Video } from 'lucide-react';
import {
  AudioEngine,
  AudioInputDevice,
  AudioOutputDevice,
  BackingTrackInfo,
  HarpTrackMeta,
  MeterAndPitchFrame,
  MetronomeSound,
  MetronomeSubdivision,
} from './audio/AudioEngine';
import type { VideoJianpuSubtitle } from './audio/VideoExporter';
import { BUILTIN_DSP_PRESETS, BUILTIN_PRESET_LIST, DspPreset, DspPresetId } from './core/dspPresets';
import { BreathAction, ChromaticTuning, DiatonicTuning, HarmonicaKey, HarmonicaType } from './core/harmonicaMap';
import { TRANSLATIONS } from './core/i18n';
import { APP_VERSION } from './core/version';
import type { PluginHostContext, PluginMetronomePreset } from './core/pluginSystem';
import type { BackingSectionMarker } from './core/projectSerializer';
import { platformAdapter } from './adapters/platformAdapter';
import { HeaderBar } from './components/HeaderBar';
import { WaveformPanel } from './components/WaveformPanel';
import { HarmonicaVisualizer } from './components/HarmonicaVisualizer';
import { TrackListPanel } from './components/TrackListPanel';
import { PresetPanel } from './components/PresetPanel';
import { MetronomeBar } from './components/MetronomeBar';
import { HelpModal, OnboardingModal, ScrollingTipsTicker } from './components/HelpAndOnboarding';
import { CircleOfFifthsModal } from './components/CircleOfFifthsModal';
import { PluginManagerModal } from './components/PluginManagerModal';
import { PedalConfigModal } from './components/PedalConfigModal';
import { MobileLayout } from './components/MobileLayout';
import { FollowAlongPanel } from './components/FollowAlongPanel';
import { EarTrainingPanel } from './components/EarTrainingPanel';
import { ChromaticMasteryPanel } from './components/ChromaticMasteryPanel';
import type { PluginTabSong } from './core/pluginSystem';
import { usePluginSystem } from './hooks/usePluginSystem';
import { usePedalController } from './hooks/usePedalController';
import { loadLocalePreference, useAppPreferences } from './hooks/useAppPreferences';
import { useProjectAndExport } from './hooks/useProjectAndExport';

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

  const [devices, setDevices] = React.useState<AudioInputDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = React.useState<string>('');
  const [outputDevices, setOutputDevices] = React.useState<AudioOutputDevice[]>([]);
  const [selectedOutputDeviceId, setSelectedOutputDeviceId] = React.useState<string>('');
  const [micActive, setMicActive] = React.useState(false);
  const [monitorEnabled, setMonitorEnabled] = React.useState(false);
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

  const [metroEnabled, setMetroEnabled] = React.useState(false);
  const [metroBpm, setMetroBpm] = React.useState(90);
  const [metroBeats, setMetroBeats] = React.useState(4);
  const [metroSubdivision, setMetroSubdivision] = React.useState<MetronomeSubdivision>('quarter');
  const [metroSound, setMetroSound] = React.useState<MetronomeSound>('woodblock');
  const [metroVol, setMetroVol] = React.useState(0.5);
  const [currentBeat, setCurrentBeat] = React.useState(-1);

  const [statusMsg, setStatusMsg] = React.useState<string>(() => TRANSLATIONS[loadLocalePreference()].statusReady);
  const [toastVisible, setToastVisible] = React.useState(false);
  const toastInitRef = React.useRef(false);
  const [isDraggingAudio, setIsDraggingAudio] = React.useState(false);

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

  const {
    pluginManager,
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
    setLayoutMode,
    useMobileLayout,
    themePref,
    setThemePref,
    locale,
    setLocale,
    t,
    showOnboarding,
    setShowOnboarding,
  } = useAppPreferences(pluginThemes);

  React.useEffect(() => {
    if (!metronomePluginEnabled && metroEnabled) {
      setMetroEnabled(false);
      engine.setMetronomeConfig({ enabled: false });
    }
  }, [metronomePluginEnabled, metroEnabled, engine]);

  const handleApplyMetronomePreset = React.useCallback(
    (preset: PluginMetronomePreset) => {
      setMetroBpm(preset.bpm);
      setMetroBeats(preset.beatsPerBar);
      setMetroSubdivision(preset.subdivision);
      if (preset.sound) {
        setMetroSound(preset.sound);
      }
      engine.setMetronomeConfig({
        bpm: preset.bpm,
        beatsPerBar: preset.beatsPerBar,
        subdivision: preset.subdivision,
        ...(preset.sound ? { sound: preset.sound } : {}),
      });
      setStatusMsg(`已应用节拍预设：${preset.name} (${preset.bpm} BPM)`);
    },
    [engine]
  );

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
  const [recordWithBacking, setRecordWithBacking] = React.useState(true);
  const [countInEnabled, setCountInEnabled] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem('harpstudio_countin_v1') === '1';
    } catch {
      return false;
    }
  });
  const [countInBeat, setCountInBeat] = React.useState<number | null>(null);
  const [punchInPhase, setPunchInPhase] = React.useState<'idle' | 'preroll' | 'recording'>('idle');
  const cancelPunchInRef = React.useRef<(() => void) | null>(null);
  const [isSamplingNoise, setIsSamplingNoise] = React.useState(false);
  const [hasNoiseProfile, setHasNoiseProfile] = React.useState(false);
  const [loudnessNormalize, setLoudnessNormalize] = React.useState(true);
  const [showRecSettings, setShowRecSettings] = React.useState(false);
  const [sectionMarkers, setSectionMarkers] = React.useState<BackingSectionMarker[]>([]);
  const [injectedChromaticTabs, setInjectedChromaticTabs] = React.useState<PluginTabSong[]>([]);
  const [externalFollowTabId, setExternalFollowTabId] = React.useState<string | null>(null);

  const [studioDockTab, setStudioDockTab] = React.useState<'follow' | 'chromatic' | 'ear' | 'tracks' | 'all' | 'none'>(() => {
    try {
      const saved = localStorage.getItem('harpstudio_dock_tab_v1');
      if (saved === 'follow' || saved === 'chromatic' || saved === 'ear' || saved === 'tracks' || saved === 'all' || saved === 'none') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'follow';
  });

  const selectStudioDockTab = (tab: 'follow' | 'chromatic' | 'ear' | 'tracks' | 'all' | 'none') => {
    setStudioDockTab(tab);
    try {
      localStorage.setItem('harpstudio_dock_tab_v1', tab);
    } catch {
      // ignore
    }
  };
  const cancelCountInRef = React.useRef<(() => void) | null>(null);
  const [latencyCompensationMs, setLatencyCompensationMs] = React.useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('harpstudio_latency_ms_v1'));
      return Number.isFinite(saved) ? Math.max(-500, Math.min(500, Math.round(saved))) : 0;
    } catch {
      return 0;
    }
  });
  const [isCalibrating, setIsCalibrating] = React.useState(false);
  const [noiseGateEnabled, setNoiseGateEnabled] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem('harpstudio_noisegate_enabled_v1') === '1';
    } catch {
      return false;
    }
  });
  const [noiseGateThresholdDb, setNoiseGateThresholdDb] = React.useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('harpstudio_noisegate_db_v1'));
      return Number.isFinite(saved) ? Math.max(-60, Math.min(-25, Math.round(saved))) : -45;
    } catch {
      return -45;
    }
  });
  const [tracks, setTracks] = React.useState<HarpTrackMeta[]>([]);
  const [backingVol, setBackingVol] = React.useState(0.75);
  const [followAlongTargetCue, setFollowAlongTargetCue] = React.useState<{
    hole: number;
    action: BreathAction;
  } | null>(null);

  React.useEffect(() => {
    engine.setLatencyCompensationMs(latencyCompensationMs);
    try {
      localStorage.setItem('harpstudio_latency_ms_v1', String(latencyCompensationMs));
    } catch {
      // ignore
    }
  }, [engine, latencyCompensationMs]);

  React.useEffect(() => {
    engine.setNoiseGateConfig(noiseGateEnabled, noiseGateThresholdDb);
    try {
      localStorage.setItem('harpstudio_noisegate_enabled_v1', noiseGateEnabled ? '1' : '0');
      localStorage.setItem('harpstudio_noisegate_db_v1', String(noiseGateThresholdDb));
    } catch {
      // ignore
    }
  }, [engine, noiseGateEnabled, noiseGateThresholdDb]);

  React.useEffect(() => {
    try {
      localStorage.setItem('harpstudio_countin_v1', countInEnabled ? '1' : '0');
    } catch {
      // ignore
    }
  }, [countInEnabled]);

  React.useEffect(() => {
    engine.registerCustomPresets([...pluginPresets, ...customPresets]);
    try {
      localStorage.setItem(CUSTOM_PRESETS_STORAGE_KEY, JSON.stringify(customPresets));
    } catch {
      // ignore
    }
  }, [engine, pluginPresets, customPresets]);

  React.useEffect(() => {
    engine.setOnBeatCallback((beat) => setCurrentBeat(beat));
    engine.setOnPlaybackEndedCallback(() => {
      setIsPlaying(false);
      setCurrentTimeSec(0);
    });
    void engine.listInputDevices().then((list) => {
      setDevices(list);
      if (list.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(list[0].deviceId);
      }
      void engine.listOutputDevices().then((outs) => {
        setOutputDevices(outs);
        if (outs.length > 0 && !selectedOutputDeviceId) {
          setSelectedOutputDeviceId(outs[0].deviceId);
        }
      });
    });
    return () => {
      cancelCountInRef.current?.();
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
        setCurrentTimeSec(engine.getCurrentPlayTimeSec());
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [engine, pluginManager, micActive, isPlaying, isRecording]);

  const handleToggleMic = async () => {
    if (micActive) {
      engine.stopMic();
      setMicActive(false);
      setStatusMsg(t.status.micClosed);
    } else {
      try {
        await engine.startMic(selectedDeviceId || undefined);
        setMicActive(true);
        setStatusMsg(t.status.micConnected);
      } catch (err) {
        setStatusMsg(`${t.status.micError}${String(err)}`);
      }
    }
  };

  const handleSelectDevice = async (nextId: string) => {
    setSelectedDeviceId(nextId);
    if (micActive) {
      try {
        await engine.startMic(nextId || undefined);
        const devName = devices.find((d) => d.deviceId === nextId)?.label ?? t.defaultMic;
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
    } else {
      engine.startPlayback(currentTimeSec, false);
      setIsPlaying(true);
    }
  };

  const handleStopPlay = () => {
    engine.stopPlayback(true);
    setIsPlaying(false);
    setCurrentTimeSec(0);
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

  const handleToggleRecord = async () => {
    if (punchInPhase !== 'idle') {
      setStatusMsg('正在进行 A-B 局部补录，请先完成或取消当前补录');
      return;
    }
    if (countInBeat !== null) {
      cancelCountInRef.current?.();
      cancelCountInRef.current = null;
      setCountInBeat(null);
      setStatusMsg('已取消预备拍');
      return;
    }

    if (!micActive) {
      await handleToggleMic();
    }
    if (isRecording) {
      const created = engine.stopRecording();
      setIsRecording(false);
      setIsPlaying(false);
      setTracks(engine.getTracks());
      if (created) {
        pluginManager.emitRecordingComplete(created.durationSec, created.name);
      }
      setStatusMsg(
        created
          ? `${t.status.recAdded}${created.name} (${created.durationSec.toFixed(1)}s)`
          : t.status.recEmpty
      );
    } else {
      const beginActualRecording = () => {
        engine.startRecording(recordWithBacking);
        setIsRecording(true);
        if (recordWithBacking && (track || tracks.length > 0)) setIsPlaying(true);
        setStatusMsg(tracks.length > 0 ? t.status.recOverdubbing : t.status.recFirst);
      };

      if (countInEnabled) {
        setCountInBeat(1);
        setStatusMsg(`${t.countInBeatPrefix} 1/${metroBeats}...`);
        cancelCountInRef.current = engine.startCountIn(
          {
            bpm: metroBpm,
            beatsPerBar: metroBeats,
            sound: metroSound,
            volume: metroVol,
          },
          (beatIdx, total) => {
            const num = beatIdx + 1;
            setCountInBeat(num);
            setStatusMsg(`${t.countInBeatPrefix} ${num}/${total}...`);
          },
          () => {
            cancelCountInRef.current = null;
            setCountInBeat(null);
            beginActualRecording();
          }
        );
      } else {
        beginActualRecording();
      }
    }
  };

  const handleTogglePunchIn = async () => {
    if (punchInPhase !== 'idle') {
      cancelPunchInRef.current?.();
      cancelPunchInRef.current = null;
      setPunchInPhase('idle');
      setIsRecording(false);
      setIsPlaying(false);
      setStatusMsg('已取消局部补录');
      return;
    }
    if (loopB <= loopA + 0.3) {
      setStatusMsg('请先在波形区设置 A 点与 B 点（B > A + 0.3s），再使用 A-B 局部补录');
      return;
    }
    if (!micActive) {
      await handleToggleMic();
    }
    cancelPunchInRef.current = engine.startPunchInRecording(
      2.0,
      loopA,
      loopB,
      (phase) => {
        if (phase === 'preroll') {
          setPunchInPhase('preroll');
          setIsPlaying(true);
          setIsRecording(false);
          setStatusMsg(`局部补录预滚中（2s 后在 ${loopA.toFixed(1)}s 自动切入录音）...`);
        } else if (phase === 'recording') {
          setPunchInPhase('recording');
          setIsRecording(true);
          setStatusMsg(`局部补录中（${loopA.toFixed(1)}s → ${loopB.toFixed(1)}s）...`);
        } else {
          setPunchInPhase('idle');
          setIsRecording(false);
          setIsPlaying(false);
          cancelPunchInRef.current = null;
        }
      },
      (created) => {
        setTracks(engine.getTracks());
        if (created) {
          setStatusMsg(`已完成局部补录：${created.name}（已对齐至 ${loopA.toFixed(1)}s）`);
        } else {
          setStatusMsg('局部补录未采集到有效音频');
        }
      }
    ).cancel;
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

  const handleCaptureNoiseProfile = async () => {
    if (isSamplingNoise || isRecording || punchInPhase !== 'idle') return;
    if (!micActive) {
      await handleToggleMic();
    }
    setIsSamplingNoise(true);
    setStatusMsg('请保持安静 1.2 秒，正在采样环境底噪频谱...');
    const res = await engine.captureNoiseProfile(1200);
    setIsSamplingNoise(false);
    if (res.ok) {
      setHasNoiseProfile(true);
      setStatusMsg('✓ 环境底噪轮廓采样完成！可在多轨机架对任意音轨点击「降噪」');
    } else {
      setStatusMsg('底噪采样失败，请确认麦克风已正常开启');
    }
  };

  const handleDenoiseTrack = (trackId: string) => {
    const res = engine.denoiseTrack(trackId);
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

  const handleCalibrateLatency = async () => {
    if (isCalibrating || isRecording) return;
    if (!micActive) {
      await handleToggleMic();
    }
    setIsCalibrating(true);
    setStatusMsg('正在发出校准脉冲，请保持环境安静并打开扬声器...');
    try {
      const res = await engine.measureLoopbackLatencyMs();
      if (res.ok && res.latencyMs !== undefined) {
        setLatencyCompensationMs(res.latencyMs);
        setStatusMsg(`校准完成：测得往返延迟 ${res.latencyMs} ms，后续叠录将自动对齐`);
      } else {
        setStatusMsg('未检测到扬声器回环脉冲（若戴耳机请使用下方 -5/+5 手动微调延迟）');
      }
    } finally {
      setIsCalibrating(false);
    }
  };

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
      className="relative flex min-h-screen flex-col bg-[#0c0e14] text-slate-100"
    >
      {useMobileLayout ? (
        <MobileLayout
          t={t}
          locale={locale}
          onChangeLocale={setLocale}
          themePref={themePref}
          pluginThemes={pluginThemes}
          onChangeTheme={setThemePref}
          harpType={harpType}
          harpKey={harpKey}
          diatonicTuning={diatonicTuning}
          chromaticTuning={chromaticTuning}
          pluginTunings={pluginTunings}
          selectedPluginTuningId={selectedPluginTuningId}
          activeCustomHolesC={activePluginTuning?.holesC}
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
          onSelectPluginTuning={setSelectedPluginTuningId}
          devices={devices}
          selectedDeviceId={selectedDeviceId}
          onSelectDevice={handleSelectDevice}
          micActive={micActive}
          onToggleMic={handleToggleMic}
          meter={meter}
          a4Hz={a4Hz}
          onChangeA4Hz={(hz) => {
            setA4Hz(hz);
            engine.setA4Reference(hz);
          }}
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
          onStopPlay={handleStopPlay}
          onSeek={(sec) => {
            setCurrentTimeSec(sec);
            if (isPlaying) engine.startPlayback(sec, false);
          }}
          onTempoChange={(tp) => {
            setTempoRate(tp);
            engine.setTempoAndPitch(tp, pitchSemitones);
          }}
          onPitchChange={(p) => {
            setPitchSemitones(p);
            engine.setTempoAndPitch(tempoRate, p);
          }}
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
          onOpenCircleOfFifths={() => setShowCircleOfFifths(true)}
          metroEnabled={metroEnabled}
          metroBpm={metroBpm}
          metroBeats={metroBeats}
          metroSubdivision={metroSubdivision}
          metroSound={metroSound}
          metroVol={metroVol}
          currentBeat={currentBeat}
          metronomePluginEnabled={metronomePluginEnabled}
          pluginMetronomePresets={pluginMetronomePresets}
          onApplyMetronomePreset={handleApplyMetronomePreset}
          multitrackRackPluginEnabled={multitrackRackPluginEnabled}
          earTrainingPluginEnabled={earTrainingPluginEnabled}
          chromaticMasteryPluginEnabled={chromaticMasteryPluginEnabled}
          onSubtitleStateChange={(sub) => {
            videoJianpuSubtitleRef.current = sub;
          }}
          onSmartMasterTrack={handleSmartMasterTrack}
          onSplitTrackTakes={handleSplitTrackTakes}
          onDenoiseTrack={handleDenoiseTrack}
          onDeclickTrack={handleDeclickTrack}
          onSilenceTrackRegion={handleSilenceTrackRegion}
          onTrimTrackRegion={handleTrimTrackRegion}
          sectionMarkers={sectionMarkers}
          onAddSectionMarker={handleAddSectionMarker}
          onDeleteSectionMarker={handleDeleteSectionMarker}
          onApplySectionRange={handleApplySectionRange}
          onToggleMetro={() => {
            const next = !metroEnabled;
            setMetroEnabled(next);
            engine.setMetronomeConfig({
              enabled: next,
              bpm: metroBpm,
              beatsPerBar: metroBeats,
              subdivision: metroSubdivision,
              sound: metroSound,
              volume: metroVol,
            });
          }}
          onChangeMetroBpm={(b) => {
            setMetroBpm(b);
            engine.setMetronomeConfig({ bpm: b });
          }}
          onChangeMetroBeats={(beats) => {
            setMetroBeats(beats);
            engine.setMetronomeConfig({ beatsPerBar: beats });
          }}
          onChangeMetroSubdivision={(sub) => {
            setMetroSubdivision(sub);
            engine.setMetronomeConfig({ subdivision: sub });
          }}
          onChangeMetroSound={(s) => {
            setMetroSound(s);
            engine.setMetronomeConfig({ sound: s });
          }}
          onChangeMetroVol={(v) => {
            setMetroVol(v);
            engine.setMetronomeConfig({ volume: v });
          }}
          allPresets={allPresets}
          presetId={presetId}
          editingParams={editingParams}
          onSelectPreset={handleSelectPreset}
          onChangeDspParams={handleChangeDspParams}
          onSaveCustomPreset={handleSaveCustomPreset}
          onDeleteCustomPreset={handleDeleteCustomPreset}
          tracks={tracks}
          onImportTrackToRack={handleImportTrackToRack}
          onUpdateTrack={(id, patch) => setTracks(engine.updateTrack(id, patch))}
          onDeleteTrack={(id) => setTracks(engine.deleteTrack(id))}
          isRecording={isRecording}
          countInEnabled={countInEnabled}
          onToggleCountIn={setCountInEnabled}
          countInBeat={countInBeat}
          recordWithBacking={recordWithBacking}
          onToggleRecordWithBacking={setRecordWithBacking}
          latencyCompensationMs={latencyCompensationMs}
          onChangeLatencyMs={setLatencyCompensationMs}
          isCalibrating={isCalibrating}
          onCalibrateLatency={handleCalibrateLatency}
          noiseGateEnabled={noiseGateEnabled}
          onToggleNoiseGate={setNoiseGateEnabled}
          noiseGateThresholdDb={noiseGateThresholdDb}
          onChangeNoiseGateDb={setNoiseGateThresholdDb}
          onToggleRecord={handleToggleRecord}
          onPreviewMix={handlePreviewMix}
          onExportAudio={handleExport}
          onExportVideo={handleExportVideo}
          videoExportProgress={videoExportProgress}
          backingVol={backingVol}
          onChangeBackingVol={(v) => {
            setBackingVol(v);
            engine.setBackingVolume(v);
          }}
          onSaveProject={handleSaveProject}
          onOpenProject={handleOpenProject}
          onOpenPlugins={() => setShowPlugins(true)}
          onOpenPedal={() => setShowPedal(true)}
          midiDeviceCount={midiDevices.length}
          onOpenHelp={() => setShowHelp(true)}
          onSwitchToDesktop={() => setLayoutMode('desktop')}
          pluginTabs={pluginTabs}
          followAlongTargetCue={followAlongTargetCue}
          onFollowAlongTargetCueChange={setFollowAlongTargetCue}
          onStartFollowCountIn={(bpmVal, onDone) =>
            engine.startCountIn(
              { bpm: bpmVal, beatsPerBar: metroBeats, sound: metroSound, volume: metroVol },
              () => {},
              onDone
            )
          }
          onEnsureMic={async () => {
            if (!micActive) await handleToggleMic();
          }}
          onStatusMessage={setStatusMsg}
          statusMsg={statusMsg}
        />
      ) : (
        <>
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
          void engine.setOutputDevice(id).then((ok) => {
            setStatusMsg(ok ? '已切换音频输出设备' : '当前环境不支持切换输出设备，请在系统设置中更改');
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
        }}
        themePref={themePref}
        pluginThemes={pluginThemes}
        onChangeTheme={setThemePref}
        locale={locale}
        onChangeLocale={setLocale}
        onOpenPlugins={() => setShowPlugins(true)}
        onOpenPedal={() => setShowPedal(true)}
        midiDeviceCount={midiDevices.length}
        onSwitchToMobile={() => setLayoutMode('mobile')}
        onOpenHelp={() => setShowHelp(true)}
      />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-3.5 px-5 py-4">
        <WaveformPanel
          t={t}
          compact={uiMode !== 'advanced'}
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
            if (isPlaying) engine.startPlayback(sec, false);
          }}
          onTempoChange={(tp) => {
            setTempoRate(tp);
            engine.setTempoAndPitch(tp, pitchSemitones);
          }}
          onPitchChange={(p) => {
            setPitchSemitones(p);
            engine.setTempoAndPitch(tempoRate, p);
          }}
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
            currentBeat={currentBeat}
            presets={pluginMetronomePresets}
            onApplyPreset={handleApplyMetronomePreset}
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
              });
            }}
            onChangeBpm={(b) => {
              setMetroBpm(b);
              engine.setMetronomeConfig({ bpm: b });
            }}
            onChangeBeatsPerBar={(beats) => {
              setMetroBeats(beats);
              engine.setMetronomeConfig({ beatsPerBar: beats });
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
              setMetroVol(v);
              engine.setMetronomeConfig({ volume: v });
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
          pitchHz={meter.pitchHz}
          match={meter.match}
          tuner={meter.tuner}
          a4Hz={a4Hz}
          onChangeA4Hz={(hz) => {
            setA4Hz(hz);
            engine.setA4Reference(hz);
          }}
        />

        {/* 工作台扩展模块选项卡（一屏专注 / 按需切换） */}
        {(pluginTabs.length > 0 ||
          chromaticMasteryPluginEnabled ||
          (uiMode === 'advanced' && (earTrainingPluginEnabled || multitrackRackPluginEnabled))) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#141821] px-3.5 py-2 shadow-lg">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {pluginTabs.length > 0 && (
                <button
                  type="button"
                  onClick={() => selectStudioDockTab(studioDockTab === 'follow' ? 'none' : 'follow')}
                  className={`rounded-full px-3.5 py-1 font-medium active:scale-95 transition ${
                    studioDockTab === 'follow' || studioDockTab === 'all'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/45 shadow-[0_0_12px_rgba(16,185,129,0.22)]'
                      : 'bg-[#0c0e14] text-slate-400 border border-[#283042] hover:text-slate-200'
                  }`}
                >
                  动态简谱跟吹
                </button>
              )}
              {chromaticMasteryPluginEnabled && (
                <button
                  type="button"
                  onClick={() => selectStudioDockTab(studioDockTab === 'chromatic' ? 'none' : 'chromatic')}
                  className={`rounded-full px-3.5 py-1 font-medium active:scale-95 transition ${
                    studioDockTab === 'chromatic' || studioDockTab === 'all'
                      ? 'bg-teal-500/20 text-teal-300 border border-teal-500/45 shadow-[0_0_12px_rgba(20,184,166,0.22)]'
                      : 'bg-[#0c0e14] text-slate-400 border border-[#283042] hover:text-slate-200'
                  }`}
                >
                  半音阶 12 调
                </button>
              )}
              {uiMode === 'advanced' && earTrainingPluginEnabled && (
                <button
                  type="button"
                  onClick={() => selectStudioDockTab(studioDockTab === 'ear' ? 'none' : 'ear')}
                  className={`rounded-full px-3.5 py-1 font-medium active:scale-95 transition ${
                    studioDockTab === 'ear' || studioDockTab === 'all'
                      ? 'bg-violet-500/20 text-violet-300 border border-violet-500/45 shadow-[0_0_12px_rgba(139,92,246,0.22)]'
                      : 'bg-[#0c0e14] text-slate-400 border border-[#283042] hover:text-slate-200'
                  }`}
                >
                  听音找孔训练
                </button>
              )}
              {uiMode === 'advanced' && multitrackRackPluginEnabled && (
                <button
                  type="button"
                  onClick={() => selectStudioDockTab(studioDockTab === 'tracks' ? 'none' : 'tracks')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 font-medium active:scale-95 transition ${
                    studioDockTab === 'tracks' || studioDockTab === 'all'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/45 shadow-[0_0_12px_rgba(56,189,248,0.22)]'
                      : 'bg-[#0c0e14] text-slate-400 border border-[#283042] hover:text-slate-200'
                  }`}
                >
                  <span>多轨叠录机架</span>
                  {tracks.length > 0 && (
                    <span className="rounded-full bg-sky-500/25 px-1.5 py-0.2 font-mono text-[10px] font-bold">
                      {tracks.length}
                    </span>
                  )}
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => selectStudioDockTab(studioDockTab === 'all' ? 'follow' : 'all')}
                className={`rounded-full px-2.5 py-0.5 border active:scale-95 transition ${
                  studioDockTab === 'all'
                    ? 'border-sky-400/50 bg-sky-500/15 text-sky-300'
                    : 'border-[#283042] bg-[#0c0e14] text-slate-400 hover:text-slate-200'
                }`}
              >
                {studioDockTab === 'all' ? '单栏聚焦' : '全部平铺'}
              </button>
              <button
                type="button"
                onClick={() => selectStudioDockTab('none')}
                className={`rounded-full px-2.5 py-0.5 border active:scale-95 transition ${
                  studioDockTab === 'none'
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                    : 'border-[#283042] bg-[#0c0e14] text-slate-400 hover:text-slate-200'
                }`}
              >
                收起专注一屏
              </button>
            </div>
          </div>
        )}

        {(pluginTabs.length > 0 || injectedChromaticTabs.length > 0) &&
          (studioDockTab === 'follow' || studioDockTab === 'all') && (
          <FollowAlongPanel
            tabs={[...injectedChromaticTabs, ...pluginTabs]}
            externalTabId={externalFollowTabId}
            harmonicaType={harpType}
            harpKey={harpKey}
            onChangeHarpKey={(k) => {
              setHarpKey(k);
              engine.setHarmonicaConfig(
                harpType,
                k,
                diatonicTuning,
                chromaticTuning,
                activePluginTuning?.holesC
              );
            }}
            diatonicTuning={diatonicTuning}
            chromaticTuning={chromaticTuning}
            customHolesC={activePluginTuning?.holesC}
            match={meter.match}
            micActive={micActive}
            onEnsureMic={async () => {
              if (!micActive) await handleToggleMic();
            }}
            onStartCountIn={(bpmVal, onDone) =>
              engine.startCountIn(
                { bpm: bpmVal, beatsPerBar: metroBeats, sound: metroSound, volume: metroVol },
                () => {},
                onDone
              )
            }
            onTargetCueChange={setFollowAlongTargetCue}
            onStatusMessage={setStatusMsg}
            hasBackingTrack={Boolean(track)}
            backingTimeSec={currentTimeSec}
            onStartBacking={() => {
              if (!isPlaying) handleTogglePlay();
            }}
            onStopBacking={() => {
              if (isPlaying) handleStopPlay();
            }}
            onSubtitleStateChange={(sub) => {
              videoJianpuSubtitleRef.current = sub;
            }}
          />
        )}

        {chromaticMasteryPluginEnabled &&
          (studioDockTab === 'chromatic' || studioDockTab === 'all') && (
          <ChromaticMasteryPanel
            harmonicaType={harpType}
            harpKey={harpKey}
            chromaticTuning={chromaticTuning}
            customHolesC={activePluginTuning?.holesC}
            match={meter.match}
            micActive={micActive}
            onEnsureMic={async () => {
              if (!micActive) await handleToggleMic();
            }}
            onSwitchToChromatic={() => {
              setHarpType('chromatic12');
              engine.setHarmonicaConfig('chromatic12', harpKey, diatonicTuning, chromaticTuning, activePluginTuning?.holesC);
              setStatusMsg('已切换为 12孔半音阶口琴');
            }}
            onSendToFollowAlong={(tab) => {
              setInjectedChromaticTabs([tab]);
              setExternalFollowTabId(tab.id);
              selectStudioDockTab('follow');
              setStatusMsg(`已将「${tab.title}」发送至动态简谱跟吹舞台`);
            }}
            onTargetCueChange={setFollowAlongTargetCue}
            onStatusMessage={setStatusMsg}
          />
        )}

        {uiMode === 'advanced' &&
          earTrainingPluginEnabled &&
          (studioDockTab === 'ear' || studioDockTab === 'all') && (
          <EarTrainingPanel
            harmonicaType={harpType}
            harpKey={harpKey}
            diatonicTuning={diatonicTuning}
            chromaticTuning={chromaticTuning}
            customHolesC={activePluginTuning?.holesC}
            match={meter.match}
            micActive={micActive}
            onEnsureMic={async () => {
              if (!micActive) await handleToggleMic();
            }}
            onStatusMessage={setStatusMsg}
          />
        )}

        {uiMode === 'advanced' &&
          multitrackRackPluginEnabled &&
          (studioDockTab === 'tracks' || studioDockTab === 'all') && (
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
          />
        )}

        <section className="grid gap-5 lg:grid-cols-12">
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

          <div className="flex flex-col justify-between rounded-xl border border-[#283042] bg-[#141821] p-4 shadow-lg lg:col-span-5">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {t.recExportTitle}
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={countInEnabled}
                      onChange={(e) => setCountInEnabled(e.target.checked)}
                      className="rounded"
                    />
                    {t.countInLabel}
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={recordWithBacking}
                      onChange={(e) => setRecordWithBacking(e.target.checked)}
                      className="rounded"
                    />
                    {t.syncBackingLabel}
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-1.5 text-[11px]">
                <span className="font-mono text-slate-400">
                  校准 {latencyCompensationMs}ms · 降噪门{' '}
                  {noiseGateEnabled ? `${noiseGateThresholdDb}dB` : '关'} ·{' '}
                  <span className={loudnessNormalize ? 'text-emerald-400' : 'text-slate-500'}>
                    {loudnessNormalize ? '-14 LUFS' : '原响度'}
                  </span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCaptureNoiseProfile()}
                    disabled={isSamplingNoise || isRecording || punchInPhase !== 'idle'}
                    title="采样 1.2 秒纯环境底噪，用于多轨机架「降噪」按钮的频谱降噪"
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-medium transition disabled:opacity-40 ${
                      hasNoiseProfile
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-sky-500/30 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                    }`}
                  >
                    {isSamplingNoise ? '采样中...' : hasNoiseProfile ? '底噪已采样 ✓' : '采样底噪'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRecSettings((v) => !v)}
                    className="rounded-full border border-[#283042] bg-[#141821] px-2 py-0.5 text-[10px] text-slate-300 hover:border-sky-400 hover:text-sky-300"
                  >
                    {showRecSettings ? '收起参数' : '校准/降噪参数'}
                  </button>
                </div>
              </div>

              {showRecSettings && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-1.5 text-xs">
                    <span className="text-slate-400">{t.latencyCalibrateLabel}:</span>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 rounded border border-[#283042] bg-[#141821] px-1.5 py-0.5 font-mono text-[11px]">
                        <button
                          type="button"
                          onClick={() => setLatencyCompensationMs((v) => Math.max(-500, v - 5))}
                          className="rounded px-1 text-slate-400 hover:bg-slate-800 hover:text-sky-300"
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          onClick={() => setLatencyCompensationMs(0)}
                          title="点击归零"
                          className="min-w-[44px] text-center text-sky-300"
                        >
                          {latencyCompensationMs}ms
                        </button>
                        <button
                          type="button"
                          onClick={() => setLatencyCompensationMs((v) => Math.min(500, v + 5))}
                          className="rounded px-1 text-slate-400 hover:bg-slate-800 hover:text-sky-300"
                        >
                          +5
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={handleCalibrateLatency}
                        disabled={isCalibrating || isRecording || countInBeat !== null}
                        className="rounded-md border border-sky-500/30 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 transition"
                      >
                        {isCalibrating ? t.calibratingBtn : t.calibrateBtn}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-1.5 text-xs">
                    <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={noiseGateEnabled}
                        onChange={(e) => setNoiseGateEnabled(e.target.checked)}
                        className="rounded"
                      />
                      <span>前端降噪门</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={-60}
                        max={-25}
                        step={1}
                        value={noiseGateThresholdDb}
                        disabled={!noiseGateEnabled}
                        onChange={(e) => setNoiseGateThresholdDb(Number(e.target.value))}
                        className="w-24 disabled:opacity-40"
                      />
                      <span className="min-w-[42px] text-right font-mono text-[11px] text-slate-400">
                        {noiseGateThresholdDb}dB
                      </span>
                    </div>
                  </div>

                  <label
                    className="flex items-center justify-between rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                    title="导出 WAV / MP3 / 视频前自动标准化至 -14 LUFS（-1dB 防削波），适配 B站/抖音/YouTube 响度"
                  >
                    <span className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={loudnessNormalize}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setLoudnessNormalize(next);
                          engine.setExportLoudnessNormalize(next);
                        }}
                        className="rounded"
                      />
                      <span>导出响度标准化 (-14 LUFS · 防削波)</span>
                    </span>
                    <span className="font-mono text-[10px] text-emerald-400">
                      {loudnessNormalize ? 'ON' : 'OFF'}
                    </span>
                  </label>
                </div>
              )}

              <div className="flex items-center gap-3">
                <button
                  onClick={handleToggleRecord}
                  disabled={punchInPhase !== 'idle'}
                  className={`flex-1 inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-3 text-sm font-bold transition active:scale-[0.98] disabled:opacity-45 ${
                    isRecording
                      ? 'bg-rose-600 text-white animate-pulse'
                      : countInBeat !== null
                        ? 'bg-amber-500 text-slate-950 animate-pulse'
                        : 'bg-rose-500 text-white hover:bg-rose-400 shadow-[0_0_20px_rgba(244,63,94,0.35)]'
                  }`}
                >
                  {isRecording || countInBeat !== null ? (
                    <Square className="h-4 w-4 shrink-0" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 fill-current" />
                  )}
                  {countInBeat !== null
                    ? `${t.countInBeatPrefix} ${countInBeat}/${metroBeats}`
                    : isRecording
                      ? t.stopRec
                      : tracks.length > 0
                        ? `${t.overdubPrefix} ${tracks.length + 1} ${t.overdubSuffix}`
                        : t.startRec}
                </button>

                <button
                  onClick={handlePreviewMix}
                  disabled={tracks.length === 0 && !track}
                  title={tracks.length === 0 && !track ? '请先录音或导入音频后再试听混音' : '试听当前多轨混音效果'}
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#283042] bg-[#1b202c] px-5 py-3 text-xs font-semibold text-slate-100 hover:bg-slate-700 active:scale-[0.98] disabled:opacity-40 transition"
                >
                  <Play className="h-4 w-4 shrink-0" />
                  {t.previewMix}
                </button>
              </div>

              {uiMode === 'advanced' && (track || tracks.length > 0) && (
                <button
                  type="button"
                  onClick={() => void handleTogglePunchIn()}
                  disabled={isRecording && punchInPhase === 'idle'}
                  title="先播放 A 点前 2 秒预滚，到达 A 点自动切入录音并在 B 点自动停止"
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition active:scale-[0.99] disabled:opacity-40 ${
                    punchInPhase === 'recording'
                      ? 'border-rose-500 bg-rose-500/20 text-rose-200 animate-pulse'
                      : punchInPhase === 'preroll'
                        ? 'border-amber-500 bg-amber-500/20 text-amber-200 animate-pulse'
                        : 'border-sky-500/35 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20'
                  }`}
                >
                  {punchInPhase === 'preroll'
                    ? `预滚倒计时 → ${loopA.toFixed(1)}s 自动切入（点击取消）`
                    : punchInPhase === 'recording'
                      ? `Punch-In 补录中 → ${loopB.toFixed(1)}s 自动停止（点击取消）`
                      : `A-B 局部补录 (${loopA.toFixed(1)}s - ${loopB.toFixed(1)}s · 2s 预滚)`}
                </button>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <button
                  onClick={() => handleExport('wav')}
                  disabled={(tracks.length === 0 && !track) || videoExportProgress !== null}
                  title={tracks.length === 0 && !track ? '请先录音或导入音频后再导出' : '导出无损 WAV 混音成品'}
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-500 px-3 py-2.5 text-xs font-bold text-slate-950 shadow-[0_4px_14px_-4px_rgba(16,185,129,0.45)] hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-40 disabled:shadow-none transition"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  WAV
                </button>

                <button
                  onClick={() => handleExport('mp3')}
                  disabled={(tracks.length === 0 && !track) || videoExportProgress !== null}
                  title={tracks.length === 0 && !track ? '请先录音或导入音频后再导出' : '导出 320kbps 高品质 MP3'}
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-sky-500 px-3 py-2.5 text-xs font-bold text-slate-950 shadow-[0_4px_14px_-4px_rgba(56,189,248,0.45)] hover:bg-sky-400 active:scale-[0.98] disabled:opacity-40 disabled:shadow-none transition"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  MP3
                </button>

                <button
                  onClick={handleExportVideo}
                  disabled={tracks.length === 0 && !track}
                  title={
                    tracks.length === 0 && !track
                      ? '请先录音或导入音频后再导出视频'
                      : '一键导出带动态口琴孔位动画的 720p WebM 视频（导出中点击可取消）'
                  }
                  className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-xs font-bold active:scale-[0.98] transition disabled:opacity-40 disabled:shadow-none ${
                    videoExportProgress !== null
                      ? 'bg-amber-500 text-slate-950 animate-pulse'
                      : 'bg-violet-500 text-white shadow-[0_4px_14px_-4px_rgba(139,92,246,0.45)] hover:bg-violet-400'
                  }`}
                >
                  <Video className="h-4 w-4 shrink-0" />
                  {videoExportProgress !== null
                    ? `${Math.round(videoExportProgress * 100)}%`
                    : t.exportVideoBtn}
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#283042] pt-3">
              <div className="flex flex-1 min-w-[160px] items-center gap-2">
                <Volume2 className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-xs text-slate-400 whitespace-nowrap">{t.backingVol}</span>
                <input
                  type="range"
                  min={0}
                  max={1.2}
                  step={0.05}
                  value={backingVol}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setBackingVol(v);
                    engine.setBackingVolume(v);
                  }}
                  className="w-full"
                />
                <span className="w-10 text-right font-mono text-xs text-slate-400">
                  {Math.round(backingVol * 100)}%
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleOpenProject}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#1b202c] px-2.5 py-1.5 text-xs text-slate-200 hover:border-slate-500 transition"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-sky-400" />
                  {t.openProject}
                </button>
                <button
                  onClick={handleSaveProject}
                  disabled={tracks.length === 0 && !track}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#1b202c] px-2.5 py-1.5 text-xs text-slate-200 hover:border-sky-400 disabled:opacity-40 transition"
                >
                  <Save className="h-3.5 w-3.5 text-emerald-400" />
                  {t.saveProject}
                </button>
              </div>
            </div>
          </div>
        </section>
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

      </main>

      <footer className="grid grid-cols-1 items-center gap-2 border-t border-[#283042] bg-[#141821] px-5 py-2 text-xs text-slate-400 md:grid-cols-3">
        <span className="truncate">{statusMsg}</span>
        <span className="text-center font-mono text-[11px] font-semibold text-slate-400">
          HarpStudio {APP_VERSION}
        </span>
        <div className="flex md:justify-end">
          <ScrollingTipsTicker locale={locale} />
        </div>
      </footer>
        </>
      )}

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

      {toastVisible && !useMobileLayout && (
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
