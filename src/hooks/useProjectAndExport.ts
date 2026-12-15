import React from 'react';
import { AudioEngine, BackingTrackInfo, HarpTrackMeta } from '../audio/AudioEngine';
import { estimateJamRenderDurationSec, JAM_MAX_RENDER_DURATION_SEC } from '../audio/jamBandEngine';
import { buildJamMixExportTrackName, resolveJamConfigForMixExport } from '../core/jamExportHelper';
import { VideoJianpuSubtitle, VideoThemeColors, startVideoExport } from '../audio/VideoExporter';
import {
  DEFAULT_VIDEO_EXPORT_CONFIG,
  VideoExportConfig,
  getVideoExportFileSuffix,
} from '../core/videoExportPresets';
import { platformAdapter } from '../adapters/platformAdapter';
import {
  ProjectHubConfig,
  SongProjectSummary,
  deleteHubProject,
  getProjectHubConfig,
  listHubProjects,
  loadHubProjectBytes,
  makeSafeProjectId,
  openProjectHubDir,
  pickProjectHubDir,
  saveHubProject,
  setProjectHubDir,
  updateHubProjectMeta,
} from '../adapters/projectHubStorage';
import { DspPreset, DspPresetId } from '../core/dspPresets';
import { HarmonicaKey, HarmonicaType } from '../core/harmonicaMap';
import { AppLocale, I18nDict } from '../core/i18n';
import {
  LoudnessPresetId,
  LoudnessSelfCheckReport,
  evaluateLoudnessReport,
  formatExportLoudnessSummary,
} from '../core/loudnessNormalizer';
import { HarpPocketMode } from '../core/mixPocket';
import { PluginTheme } from '../core/pluginSystem';
import {
  recordDiagnosticEvent,
  recordExportOutcome,
  recordSchemaMigration,
  recordSlowOperation,
} from '../core/diagnostics';
import {
  BackingSectionMarker,
  SerializedJamConfig,
  SongLinkedScore,
  SongMasteryLevel,
  SongProjectMeta,
  base64ToArrayBuffer,
  compressProjectJson,
  decompressProjectBytes,
  migrateProjectData,
} from '../core/projectSerializer';

const JAM_STORAGE_KEY = 'harpstudio_jam_band_v1';

function readStoredJamConfig(): SerializedJamConfig | undefined {
  try {
    const raw = localStorage.getItem(JAM_STORAGE_KEY);
    if (!raw) return undefined;
    const p = JSON.parse(raw) as Partial<SerializedJamConfig>;
    if (!p || !p.styleId || !p.progressionId) return undefined;
    return {
      styleId: p.styleId,
      keyPc: typeof p.keyPc === 'number' ? p.keyPc : 0,
      bpm: typeof p.bpm === 'number' ? p.bpm : 96,
      progressionId: p.progressionId,
      customText: typeof p.customText === 'string' ? p.customText : undefined,
      volumes: {
        drums: p.volumes?.drums ?? 0.85,
        bass: p.volumes?.bass ?? 0.85,
        comp: p.volumes?.comp ?? 0.75,
      },
      master: typeof p.master === 'number' ? p.master : 0.8,
      loops: typeof p.loops === 'number' ? p.loops : 0,
    };
  } catch {
    return undefined;
  }
}

function writeStoredJamConfig(cfg: SerializedJamConfig): void {
  try {
    const raw = localStorage.getItem(JAM_STORAGE_KEY);
    const prev = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    localStorage.setItem(
      JAM_STORAGE_KEY,
      JSON.stringify({
        syncMetroBpm: true,
        muteMetroOnJam: true,
        ...prev,
        ...cfg,
      }),
    );
  } catch {
    // ignore storage errors
  }
}
import { APP_VERSION } from '../core/version';
import { ThemePreference } from '../components/HeaderBar';

export function resolveThemeVideoColors(
  themePref: ThemePreference,
  pluginThemes: PluginTheme[]
): VideoThemeColors | undefined {
  const activePluginTheme = pluginThemes.find((pt) => pt.id === themePref);
  if (activePluginTheme) return activePluginTheme.vars;
  if (themePref === 'vintage') {
    return {
      bg: '#1c1510',
      panel: '#261d16',
      card: '#31251c',
      border: '#4d3b2c',
      text: '#f5ebd6',
      muted: '#b59d82',
      accent: '#f59e0b',
    };
  }
  if (themePref === 'warm_paper') {
    return {
      bg: '#f6f3eb',
      panel: '#ffffff',
      card: '#efebe1',
      border: '#cfc8bb',
      text: '#1e293b',
      muted: '#475569',
      accent: '#0284c7',
    };
  }
  const isLight =
    themePref === 'light' ||
    (themePref === 'system' &&
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (isLight) {
    return {
      bg: '#f1f5f9',
      panel: '#ffffff',
      card: '#e2e8f0',
      border: '#cbd5e1',
      text: '#0f172a',
      muted: '#64748b',
      accent: '#0284c7',
    };
  }
  return undefined;
}

function loadCoverImageElement(dataUrl: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

interface UseProjectAndExportArgs {
  engine: AudioEngine;
  t: I18nDict;
  locale: AppLocale;
  themePref: ThemePreference;
  pluginThemes: PluginTheme[];
  track: BackingTrackInfo | null;
  tracks: HarpTrackMeta[];
  customPresets: DspPreset[];
  setCustomPresets: React.Dispatch<React.SetStateAction<DspPreset[]>>;
  setHarpType: React.Dispatch<React.SetStateAction<HarmonicaType>>;
  setHarpKey: React.Dispatch<React.SetStateAction<HarmonicaKey>>;
  setA4Hz: React.Dispatch<React.SetStateAction<number>>;
  setTrack: React.Dispatch<React.SetStateAction<BackingTrackInfo | null>>;
  setTracks: React.Dispatch<React.SetStateAction<HarpTrackMeta[]>>;
  setBackingVol: React.Dispatch<React.SetStateAction<number>>;
  setTempoRate: React.Dispatch<React.SetStateAction<number>>;
  setPitchSemitones: React.Dispatch<React.SetStateAction<number>>;
  setLoopEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  setLoopA: React.Dispatch<React.SetStateAction<number>>;
  setLoopB: React.Dispatch<React.SetStateAction<number>>;
  setCurrentTimeSec: React.Dispatch<React.SetStateAction<number>>;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  setStatusMsg: React.Dispatch<React.SetStateAction<string>>;
  getVideoJianpuSubtitle?: () => VideoJianpuSubtitle | undefined;
  sectionMarkers?: BackingSectionMarker[];
  setSectionMarkers?: React.Dispatch<React.SetStateAction<BackingSectionMarker[]>>;
  setVocalCutStrength?: React.Dispatch<React.SetStateAction<number>>;
  setHarpPocketMode?: React.Dispatch<React.SetStateAction<HarpPocketMode>>;
  setHqPitchEnabled?: React.Dispatch<React.SetStateAction<boolean>>;
  metroBpm?: number;
  setMetroBpm?: React.Dispatch<React.SetStateAction<number>>;
  activePresetId?: DspPresetId;
  allPresets?: DspPreset[];
  onActivatePreset?: (preset: DspPreset) => void;
  activeScore?: SongLinkedScore | null;
  onRestoreLinkedScore?: (score: SongLinkedScore, restoredType: HarmonicaType) => void;
}

export interface BusyProgressTask {
  kind: 'audio' | 'project' | 'video';
  title: string;
  stage: string;
  progress: number;
  onCancel?: () => void;
}

export function useProjectAndExport(args: UseProjectAndExportArgs) {
  const {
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
    getVideoJianpuSubtitle,
    sectionMarkers,
    setSectionMarkers,
    setVocalCutStrength,
    setHarpPocketMode,
    setHqPitchEnabled,
    metroBpm = 100,
    setMetroBpm,
    activePresetId,
    allPresets = [],
    onActivatePreset,
    activeScore = null,
    onRestoreLinkedScore,
  } = args;

  const [videoExportProgress, setVideoExportProgress] = React.useState<number | null>(null);
  const cancelVideoExportRef = React.useRef<(() => void) | null>(null);
  const [loudnessReport, setLoudnessReport] = React.useState<LoudnessSelfCheckReport | null>(null);
  const [isCheckingLoudness, setIsCheckingLoudness] = React.useState(false);
  const [isExportingJamMix, setIsExportingJamMix] = React.useState(false);
  const [busyProgressTask, setBusyProgressTask] = React.useState<BusyProgressTask | null>(null);
  const [lastExportLoudnessSummary, setLastExportLoudnessSummary] = React.useState<string | null>(null);

  const [hubConfig, setHubConfig] = React.useState<ProjectHubConfig | null>(null);
  const [hubProjects, setHubProjects] = React.useState<SongProjectSummary[]>([]);
  const [hubLoading, setHubLoading] = React.useState(false);
  const [hubBusy, setHubBusy] = React.useState(false);
  const [activeSongId, setActiveSongId] = React.useState<string | null>(null);
  const [activeSongTitle, setActiveSongTitle] = React.useState<string | null>(null);

  const handleCheckMixLoudness = React.useCallback(async () => {
    setIsCheckingLoudness(true);
    setStatusMsg('正在测算当前混音响度与峰值...');
    try {
      const report = await engine.analyzeMixLoudness();
      if (!report) {
        setLoudnessReport(null);
        setStatusMsg(t.status.exportEmpty);
        return;
      }
      setLoudnessReport(report);
      setStatusMsg(
        `响度自检：${report.measuredLufs.toFixed(1)} LUFS · 峰值 ${report.peakDb.toFixed(1)} dB · ${report.hint}`
      );
    } finally {
      setIsCheckingLoudness(false);
    }
  }, [engine, t, setStatusMsg]);

  const syncLoudnessReportPreset = React.useCallback((presetId: LoudnessPresetId) => {
    setLoudnessReport((prev) =>
      prev ? evaluateLoudnessReport(prev.measuredLufs, prev.peakDb, presetId) : null
    );
  }, []);

  const handleExport = React.useCallback(
    async (format: 'wav' | 'mp3' | 'flac') => {
      if (busyProgressTask) return;
      const t0 = performance.now();
      const fmtUpper = format.toUpperCase();
      const title = `正在导出 ${fmtUpper} 音频`;
      setStatusMsg(t.status.exporting);
      setBusyProgressTask({
        kind: 'audio',
        title,
        stage: '正在准备混音工程...',
        progress: 0.05,
      });
      try {
        const onProgress = (progress: number, stage: string) => {
          setBusyProgressTask({ kind: 'audio', title, stage, progress });
        };
        const bytes =
          format === 'mp3'
            ? await engine.exportMixMp3(320, onProgress)
            : format === 'flac'
              ? await engine.exportMixFlac(onProgress)
              : await engine.exportMixWav(onProgress);
        if (!bytes) {
          setStatusMsg(t.status.exportEmpty);
          recordExportOutcome({
            kind: 'audio',
            format,
            status: 'canceled',
            durationMs: performance.now() - t0,
            detail: 'empty-audio-or-unavailable',
          });
          return;
        }
        setBusyProgressTask({
          kind: 'audio',
          title,
          stage: '请选择保存位置并写入磁盘...',
          progress: 0.95,
        });
        const baseName = track ? track.name.replace(/\.[^.]+$/, '') : 'HarpStudio_Mix';
        const result = await platformAdapter.saveAudioFile(
          `${baseName}_HarpStudio.${format}`,
          bytes,
          format
        );
        if (result.saved) {
          const lRes = engine.getLastExportLoudnessResult();
          let summarySuffix = '';
          if (lRes) {
            const summary = formatExportLoudnessSummary(lRes);
            setLastExportLoudnessSummary(summary);
            summarySuffix = ` (${summary})`;
          }
          recordExportOutcome({
            kind: 'audio',
            format,
            status: 'ok',
            durationMs: performance.now() - t0,
            bytes: bytes.byteLength,
          });
          setStatusMsg(
            `${t.status.exportDone}${result.filePath ?? `${baseName}.${format}`}${summarySuffix}`
          );
        } else {
          recordExportOutcome({
            kind: 'audio',
            format,
            status: 'canceled',
            durationMs: performance.now() - t0,
            bytes: bytes.byteLength,
          });
          setStatusMsg(t.status.exportCanceled);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        recordDiagnosticEvent('ERROR', 'export', `${fmtUpper}: ${msg}`);
        recordExportOutcome({
          kind: 'audio',
          format,
          status: 'error',
          durationMs: performance.now() - t0,
          detail: msg,
        });
        setStatusMsg(`导出 ${fmtUpper} 失败：${msg}`);
      } finally {
        setBusyProgressTask(null);
      }
    },
    [busyProgressTask, engine, track, t, setStatusMsg]
  );

  const handleExportWithJam = React.useCallback(
    async (format: 'wav' | 'mp3' | 'flac') => {
      if (isExportingJamMix || busyProgressTask) return;
      const cfg = resolveJamConfigForMixExport(engine.getLastJamConfig(), readStoredJamConfig());
      if (!cfg) {
        setStatusMsg('未检测到即兴伴奏配置，请先在「即兴伴奏」面板配置或启动一次即兴伴奏');
        return;
      }
      const t0 = performance.now();
      const fmtUpper = format.toUpperCase();
      const title = `正在导出 Jam + 录音 (${fmtUpper})`;
      setIsExportingJamMix(true);
      setBusyProgressTask({
        kind: 'audio',
        title,
        stage: '正在离线渲染即兴伴奏底轨...',
        progress: 0.08,
      });
      try {
        const est = estimateJamRenderDurationSec(cfg);
        if (est.truncated) {
          setStatusMsg(
            `即兴伴奏预计 ${Math.round(est.totalSec)} 秒，超过 ${JAM_MAX_RENDER_DURATION_SEC} 秒渲染上限，已自动截取前 ${JAM_MAX_RENDER_DURATION_SEC} 秒进行混缩...`
          );
        } else {
          setStatusMsg('正在离线渲染即兴伴奏并混缩导出...');
        }
        const trackName = buildJamMixExportTrackName(cfg);
        const info = await engine.renderJamToBackingTrack(cfg, trackName);
        if (!info) {
          recordExportOutcome({
            kind: 'jam',
            format,
            status: 'error',
            durationMs: performance.now() - t0,
            detail: 'renderJamToBackingTrack returned null',
          });
          setStatusMsg('即兴伴奏渲染失败：请检查和弦进行或音频环境');
          return;
        }
        setVocalCutStrength?.(0);
        engine.setBackingVocalCut(0);
        setTrack(info);
        setLoopA(0);
        setLoopB(info.durationSec);
        setSectionMarkers?.([]);
        setCurrentTimeSec(0);
        setIsPlaying(false);

        const onProgress = (progress: number, stage: string) => {
          setBusyProgressTask({
            kind: 'audio',
            title,
            stage,
            progress: 0.35 + progress * 0.6,
          });
        };
        const bytes =
          format === 'mp3'
            ? await engine.exportMixMp3(320, onProgress)
            : format === 'flac'
              ? await engine.exportMixFlac(onProgress)
              : await engine.exportMixWav(onProgress);
        if (!bytes) {
          recordExportOutcome({
            kind: 'jam',
            format,
            status: 'canceled',
            durationMs: performance.now() - t0,
            detail: 'empty-audio-or-unavailable',
          });
          setStatusMsg(t.status.exportEmpty);
          return;
        }
        setBusyProgressTask({
          kind: 'audio',
          title,
          stage: '请选择保存位置并写入磁盘...',
          progress: 0.95,
        });
        const baseName = info.name.replace(/\.[^.]+$/, '');
        const result = await platformAdapter.saveAudioFile(
          `${baseName}_HarpStudio.${format}`,
          bytes,
          format
        );
        if (result.saved) {
          const lRes = engine.getLastExportLoudnessResult();
          let summarySuffix = '';
          if (lRes) {
            const summary = formatExportLoudnessSummary(lRes);
            setLastExportLoudnessSummary(summary);
            summarySuffix = ` (${summary})`;
          }
          recordExportOutcome({
            kind: 'jam',
            format,
            status: 'ok',
            durationMs: performance.now() - t0,
            bytes: bytes.byteLength,
          });
          setStatusMsg(
            `${t.status.exportDone}${result.filePath ?? `${baseName}.${format}`}${summarySuffix}`
          );
        } else {
          recordExportOutcome({
            kind: 'jam',
            format,
            status: 'canceled',
            durationMs: performance.now() - t0,
            bytes: bytes.byteLength,
          });
          setStatusMsg(t.status.exportCanceled);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        recordDiagnosticEvent('ERROR', 'exportJam', `${fmtUpper}: ${msg}`);
        recordExportOutcome({
          kind: 'jam',
          format,
          status: 'error',
          durationMs: performance.now() - t0,
          detail: msg,
        });
        setStatusMsg(`即兴伴奏一键混缩失败：${msg}`);
      } finally {
        setBusyProgressTask(null);
        setIsExportingJamMix(false);
      }
    },
    [
      isExportingJamMix,
      busyProgressTask,
      engine,
      t,
      setStatusMsg,
      setVocalCutStrength,
      setTrack,
      setLoopA,
      setLoopB,
      setSectionMarkers,
      setCurrentTimeSec,
      setIsPlaying,
    ]
  );

  const handleExportVideo = React.useCallback(
    async (videoConfig: VideoExportConfig = DEFAULT_VIDEO_EXPORT_CONFIG) => {
      if (videoExportProgress !== null) {
        cancelVideoExportRef.current?.();
        cancelVideoExportRef.current = null;
        setVideoExportProgress(null);
        setBusyProgressTask(null);
        setStatusMsg(t.status.exportCanceled);
        return;
      }
      if (busyProgressTask) return;

      const videoTitle = '正在导出演奏视频';
      setStatusMsg('正在渲染混音与口琴孔位动画视频...');
      setVideoExportProgress(0);
      setBusyProgressTask({
        kind: 'video',
        title: videoTitle,
        stage: '正在渲染混音与口琴音高轨...',
        progress: 0.04,
      });
      try {
        const buffers = await engine.renderMixAndHarpBuffers();
        if (!buffers) {
          setVideoExportProgress(null);
          setStatusMsg(t.status.exportEmpty);
          return;
        }
        const cfg = engine.getHarmonicaConfig();
        const baseName = track
          ? track.name.replace(/\.[^.]+$/, '')
          : tracks[0]?.name || 'HarpStudio_Cover';
        const themeColors = resolveThemeVideoColors(themePref, pluginThemes);
        const labels =
          locale === 'en'
            ? { playingText: '♪ Playing...', holePrefix: 'Hole' }
            : locale === 'ja'
              ? { playingText: '♪ 演奏中...', holePrefix: '穴' }
              : { playingText: '♪ 吹奏中...', holePrefix: '孔' };

        const coverImage =
          videoConfig.backdrop === 'custom_image' && videoConfig.customCoverDataUrl
            ? await loadCoverImageElement(videoConfig.customCoverDataUrl)
            : null;
        const jianpuSubtitle = getVideoJianpuSubtitle?.();
        const exporter = startVideoExport({
          ctx: engine.getAudioContextForExport(),
          mixBuffer: buffers.mixBuffer,
          harpBuffer: buffers.harpBuffer,
          harmonicaType: cfg.harmonicaType,
          harmonicaKey: cfg.harmonicaKey,
          diatonicTuning: cfg.diatonicTuning,
          chromaticTuning: cfg.chromaticTuning,
          customHolesC: cfg.customHolesC,
          a4Hz: cfg.a4Hz,
          title: baseName,
          subtitle: `${cfg.harmonicaKey} · ${t.harpTypes[cfg.harmonicaType]}`,
          versionText: APP_VERSION,
          themeColors,
          labels,
          jianpuSubtitle,
          config: videoConfig,
          coverImage,
          onProgress: (p, elapsed, total) => {
            setVideoExportProgress(p);
            setBusyProgressTask({
              kind: 'video',
              title: videoTitle,
              stage: `正在录制视频帧 (${elapsed.toFixed(1)}s / ${total.toFixed(1)}s)...`,
              progress: 0.08 + p * 0.86,
              onCancel: () => {
                cancelVideoExportRef.current?.();
                cancelVideoExportRef.current = null;
                setVideoExportProgress(null);
                setBusyProgressTask(null);
                setStatusMsg(t.status.exportCanceled);
              },
            });
            setStatusMsg(
              `正在生成视频 ${Math.round(p * 100)}% (${elapsed.toFixed(1)}s / ${total.toFixed(1)}s)...`
            );
          },
        });
        cancelVideoExportRef.current = exporter.cancel;
        setBusyProgressTask({
          kind: 'video',
          title: videoTitle,
          stage: '正在准备视频录制画布...',
          progress: 0.08,
          onCancel: () => {
            cancelVideoExportRef.current?.();
            cancelVideoExportRef.current = null;
            setVideoExportProgress(null);
            setBusyProgressTask(null);
            setStatusMsg(t.status.exportCanceled);
          },
        });
        const exported = await exporter.promise;
        cancelVideoExportRef.current = null;
        setVideoExportProgress(null);

        setBusyProgressTask({
          kind: 'video',
          title: videoTitle,
          stage: '请选择保存位置并写入视频文件...',
          progress: 0.96,
        });
        const videoBytes = new Uint8Array(await exported.blob.arrayBuffer());
        const fileSuffix = getVideoExportFileSuffix(videoConfig);
        const defaultFilename = `${baseName}_HarpStudio${fileSuffix}.${exported.extension}`;
        const saveRes = await platformAdapter.saveAudioFile(
          defaultFilename,
          videoBytes,
          exported.extension
        );
        if (saveRes.saved) {
          const lRes = engine.getLastExportLoudnessResult();
          let summarySuffix = '';
          if (lRes) {
            const summary = formatExportLoudnessSummary(lRes);
            setLastExportLoudnessSummary(summary);
            summarySuffix = ` (${summary})`;
          }
          const fallbackNote = exported.usedFallback
            ? '（当前环境暂不支持原生 MP4，已自动回退 WebM）'
            : '';
          setStatusMsg(
            `${t.status.exportDone}${saveRes.filePath ?? defaultFilename}${fallbackNote}${summarySuffix}`
          );
        } else {
          setStatusMsg(t.status.exportCanceled);
        }
      } catch (err) {
        cancelVideoExportRef.current = null;
        setVideoExportProgress(null);
        const msg = err instanceof Error ? err.message : String(err);
        if (msg === 'EXPORT_CANCELLED') {
          setStatusMsg(t.status.exportCanceled);
        } else {
          setStatusMsg(`视频导出失败: ${msg}`);
        }
      } finally {
        setBusyProgressTask(null);
      }
    },
    [engine, videoExportProgress, busyProgressTask, track, tracks, pluginThemes, themePref, locale, t, setStatusMsg]
  );

  const restoreProjectFromBytes = React.useCallback(
    async (bytes: Uint8Array, sourceLabel: string) => {
      const t0 = performance.now();
      const jsonText = await decompressProjectBytes(bytes);
      const rawParsed = JSON.parse(jsonText) as unknown;
      const { project: parsed, warnings } = migrateProjectData(rawParsed);
      if (warnings.length > 0) {
        recordSchemaMigration('harpproj', warnings);
      }
      if (Array.isArray(parsed.customPresets) && parsed.customPresets.length > 0) {
        const merged = [...customPresets];
        for (const cp of parsed.customPresets) {
          if (!merged.some((m) => m.id === cp.id)) merged.push(cp);
        }
        setCustomPresets(merged);
        engine.registerCustomPresets(merged);
      }
      const restored = await engine.loadProjectData(parsed);
      setHarpType(parsed.harmonicaType);
      setHarpKey(parsed.harmonicaKey);
      setA4Hz(parsed.a4Hz || 440);
      setTrack(restored.backingInfo);
      setTracks(restored.tracks);
      setBackingVol(parsed.backingParams.volume);
      setTempoRate(parsed.backingParams.tempoRate);
      setPitchSemitones(parsed.backingParams.pitchSemitones);
      setLoopEnabled(parsed.backingParams.loopEnabled);
      setLoopA(parsed.backingParams.loopA);
      setLoopB(parsed.backingParams.loopB);
      setVocalCutStrength?.(parsed.backingParams.vocalCutStrength ?? 0);
      setHarpPocketMode?.(parsed.backingParams.harpPocketMode ?? 'off');
      if (typeof parsed.backingParams.hqPitchEnabled === 'boolean') {
        setHqPitchEnabled?.(parsed.backingParams.hqPitchEnabled);
      }
      setSectionMarkers?.(Array.isArray(parsed.sectionMarkers) ? parsed.sectionMarkers : []);
      const restoredBpm =
        parsed.songMeta?.bpm ?? parsed.linkedScore?.bpm ?? restored.backingInfo?.beatGrid?.bpm;
      if (typeof restoredBpm === 'number' && Number.isFinite(restoredBpm)) {
        setMetroBpm?.(Math.min(240, Math.max(40, Math.round(restoredBpm))));
      }
      if (parsed.linkedScore) {
        onRestoreLinkedScore?.(parsed.linkedScore, parsed.harmonicaType);
      }
      if (parsed.jamConfig) {
        writeStoredJamConfig(parsed.jamConfig);
      }
      if (parsed.songMeta) {
        setActiveSongId(parsed.songMeta.id);
        setActiveSongTitle(parsed.songMeta.title);
      } else {
        setActiveSongId(null);
        setActiveSongTitle(null);
      }
      setCurrentTimeSec(0);
      setIsPlaying(false);
      recordSlowOperation('openProject', performance.now() - t0, sourceLabel);
      return { parsed, restored };
    },
    [
      customPresets,
      engine,
      onRestoreLinkedScore,
      setA4Hz,
      setBackingVol,
      setCustomPresets,
      setCurrentTimeSec,
      setHarpKey,
      setHarpPocketMode,
      setHarpType,
      setHqPitchEnabled,
      setIsPlaying,
      setLoopA,
      setLoopB,
      setLoopEnabled,
      setMetroBpm,
      setPitchSemitones,
      setSectionMarkers,
      setTempoRate,
      setTrack,
      setTracks,
      setVocalCutStrength,
    ]
  );

  const handleSaveProject = React.useCallback(async () => {
    if (busyProgressTask) return;
    const t0 = performance.now();
    const title = '正在保存工程文件 (.harpproj)';
    setStatusMsg(t.status.projSaving);
    setBusyProgressTask({
      kind: 'project',
      title,
      stage: '正在准备工程数据...',
      progress: 0.05,
    });
    try {
      const proj = await engine.exportProjectDataAsync(
        customPresets,
        {
          sectionMarkers,
          linkedScore: activeScore ?? undefined,
          jamConfig: readStoredJamConfig(),
        },
        (progress, stage) => {
          setBusyProgressTask({ kind: 'project', title, stage, progress });
        }
      );
      const baseName = track ? track.name.replace(/\.[^.]+$/, '') : 'HarpStudio_Project';
      setBusyProgressTask({
        kind: 'project',
        title,
        stage: '正在压缩工程文件...',
        progress: 0.78,
      });
      await new Promise<void>((r) => setTimeout(r, 0));
      const compressed = await compressProjectJson(JSON.stringify(proj));
      setBusyProgressTask({
        kind: 'project',
        title,
        stage: '请选择保存位置并写入文件...',
        progress: 0.94,
      });
      const result = await platformAdapter.saveProjectFile(`${baseName}.harpproj`, compressed);
      recordSlowOperation('saveProject', performance.now() - t0, `${compressed.byteLength} bytes`);
      setStatusMsg(
        result.saved
          ? `${t.status.projSaved}${result.filePath ?? `${baseName}.harpproj`}`
          : t.status.projSaveCanceled
      );
    } catch (err) {
      setStatusMsg(`保存工程失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusyProgressTask(null);
    }
  }, [busyProgressTask, engine, customPresets, sectionMarkers, activeScore, track, t, setStatusMsg]);

  const handleOpenProject = React.useCallback(async () => {
    const file = await platformAdapter.openProjectFile();
    if (!file) return;
    try {
      const { restored } = await restoreProjectFromBytes(file.data, file.name);
      setStatusMsg(`${t.status.projRestored}${file.name} (${restored.tracks.length} ${t.trackUnit})`);
    } catch (err) {
      setStatusMsg(`${t.status.projOpenError}${String(err)}`);
    }
  }, [restoreProjectFromBytes, t, setStatusMsg]);

  const refreshProjectHub = React.useCallback(async () => {
    setHubLoading(true);
    try {
      const [cfg, items] = await Promise.all([getProjectHubConfig(), listHubProjects()]);
      setHubConfig(cfg);
      setHubProjects(items);
    } catch (err) {
      setStatusMsg(`曲目中心扫描失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setHubLoading(false);
    }
  }, [setStatusMsg]);

  const handlePickHubDir = React.useCallback(async () => {
    const nextCfg = await pickProjectHubDir();
    if (nextCfg) {
      setHubConfig(nextCfg);
      const items = await listHubProjects();
      setHubProjects(items);
      setStatusMsg(`✓ 曲目中心目录已切换至：${nextCfg.rootDir}`);
    }
  }, [setStatusMsg]);

  const handleResetHubDir = React.useCallback(async () => {
    const nextCfg = await setProjectHubDir(null);
    setHubConfig(nextCfg);
    const items = await listHubProjects();
    setHubProjects(items);
    setStatusMsg(
      nextCfg.usingFallback
        ? `已尝试恢复默认文档目录（受限已自动回退）：${nextCfg.rootDir}`
        : `✓ 已恢复默认文档曲目目录：${nextCfg.rootDir}`
    );
  }, [setStatusMsg]);

  const handleOpenHubDir = React.useCallback(async () => {
    try {
      await openProjectHubDir();
    } catch (err) {
      setStatusMsg(`打开目录失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }, [setStatusMsg]);

  const handleSaveToProjectHub = React.useCallback(
    async (opts: {
      id?: string;
      title: string;
      artist: string;
      tags: string[];
      mastery: SongMasteryLevel;
      includeScore: boolean;
    }) => {
      if (hubBusy || busyProgressTask) return;
      setHubBusy(true);
      const t0 = performance.now();
      const hubTitle = '正在保存至曲目中心';
      setBusyProgressTask({
        kind: 'project',
        title: hubTitle,
        stage: '正在准备工程数据...',
        progress: 0.05,
      });
      try {
        const cfg = engine.getHarmonicaConfig();
        const existing = opts.id ? hubProjects.find((p) => p.id === opts.id) : null;
        const songId = existing?.id || makeSafeProjectId(opts.title);
        const cleanTitle = opts.title.trim() || (track ? track.name.replace(/\.[^.]+$/, '') : '未命名曲目');
        const effectiveBpm = Math.round(track?.beatGrid?.bpm ?? metroBpm);
        const now = new Date().toISOString();
        const linkedScore = opts.includeScore && activeScore ? activeScore : undefined;
        const songMeta: SongProjectMeta = {
          id: songId,
          title: cleanTitle,
          artist: opts.artist.trim() || undefined,
          tags: opts.tags,
          bpm: effectiveBpm,
          mastery: opts.mastery,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        };
        const proj = await engine.exportProjectDataAsync(
          customPresets,
          {
            sectionMarkers,
            songMeta,
            linkedScore,
            jamConfig: readStoredJamConfig(),
          },
          (progress, stage) => {
            setBusyProgressTask({ kind: 'project', title: hubTitle, stage, progress });
          }
        );
        setBusyProgressTask({
          kind: 'project',
          title: hubTitle,
          stage: '正在压缩工程数据...',
          progress: 0.78,
        });
        await new Promise<void>((r) => setTimeout(r, 0));
        const compressed = await compressProjectJson(JSON.stringify(proj));
        setBusyProgressTask({
          kind: 'project',
          title: hubTitle,
          stage: '正在写入曲目中心目录...',
          progress: 0.94,
        });
        const summary: SongProjectSummary = {
          id: songId,
          title: cleanTitle,
          artist: opts.artist.trim(),
          harmonicaType: cfg.harmonicaType,
          harmonicaKey: cfg.harmonicaKey,
          bpm: effectiveBpm,
          trackCount: tracks.length,
          hasBacking: Boolean(track),
          hasScore: Boolean(linkedScore),
          tags: opts.tags,
          mastery: opts.mastery,
          fileBytes: compressed.byteLength,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
          discoveredFromDisk: false,
        };
        const saved = await saveHubProject(summary, compressed);
        setActiveSongId(saved.id);
        setActiveSongTitle(saved.title);
        await refreshProjectHub();
        recordSlowOperation('saveHubProject', performance.now() - t0, `${cleanTitle} (${compressed.byteLength}B)`);
        setStatusMsg(`✓ 已保存曲目工作区「${saved.title}」(${(compressed.byteLength / 1024).toFixed(0)} KB)`);
      } catch (err) {
        setStatusMsg(`保存到曲目中心失败：${err instanceof Error ? err.message : String(err)}`);
      } finally {
        setBusyProgressTask(null);
        setHubBusy(false);
      }
    },
    [
      hubBusy,
      busyProgressTask,
      engine,
      hubProjects,
      track,
      metroBpm,
      activeScore,
      customPresets,
      sectionMarkers,
      tracks.length,
      refreshProjectHub,
      setStatusMsg,
    ]
  );

  const handleOpenFromProjectHub = React.useCallback(
    async (id: string) => {
      if (hubBusy) return;
      setHubBusy(true);
      try {
        const bytes = await loadHubProjectBytes(id);
        const { parsed, restored } = await restoreProjectFromBytes(bytes, `hub:${id}`);
        const item = hubProjects.find((p) => p.id === id);
        if (!parsed.songMeta && item) {
          setActiveSongId(item.id);
          setActiveSongTitle(item.title);
        }
        setStatusMsg(
          `✓ 已打开曲目工作区「${parsed.songMeta?.title ?? item?.title ?? id}」(${restored.tracks.length} 轨)`
        );
      } catch (err) {
        setStatusMsg(`打开曲目失败：${err instanceof Error ? err.message : String(err)}`);
      } finally {
        setHubBusy(false);
      }
    },
    [hubBusy, hubProjects, restoreProjectFromBytes, setStatusMsg]
  );

  const handleDeleteFromProjectHub = React.useCallback(
    async (id: string) => {
      if (hubBusy) return;
      setHubBusy(true);
      try {
        await deleteHubProject(id);
        if (activeSongId === id) {
          setActiveSongId(null);
          setActiveSongTitle(null);
        }
        await refreshProjectHub();
        setStatusMsg('已从曲目中心与磁盘删除该工程');
      } catch (err) {
        setStatusMsg(`删除失败：${err instanceof Error ? err.message : String(err)}`);
      } finally {
        setHubBusy(false);
      }
    },
    [hubBusy, activeSongId, refreshProjectHub, setStatusMsg]
  );

  const handleCycleHubMastery = React.useCallback(
    async (id: string, next: SongMasteryLevel) => {
      try {
        const updated = await updateHubProjectMeta(id, { mastery: next });
        if (updated) {
          setHubProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
        }
      } catch (err) {
        setStatusMsg(`更新掌握度失败：${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [setStatusMsg]
  );

  const handleExportHarpPack = React.useCallback(
    async (mode: 'light' | 'full', title: string, artist: string, tags: string[]) => {
      if (hubBusy || busyProgressTask) return;
      setHubBusy(true);
      const packTitle = `正在导出 ${mode === 'full' ? '完整' : '轻量'}分享包 (.harppack)`;
      setBusyProgressTask({
        kind: 'project',
        title: packTitle,
        stage: mode === 'full' ? '正在打包伴奏与参考音频...' : '正在整理曲谱与预设...',
        progress: 0.18,
      });
      try {
        await new Promise<void>((r) => setTimeout(r, 0));
        const cfg = engine.getHarmonicaConfig();
        const presetObj = activePresetId ? allPresets.find((p) => p.id === activePresetId) : undefined;
        const media = mode === 'full' ? engine.exportHarpPackMedia() : { backingTrack: null, referenceTrack: null };
        const cleanTitle = title.trim() || (track ? track.name.replace(/\.[^.]+$/, '') : 'HarpStudio_Share');
        setBusyProgressTask({
          kind: 'project',
          title: packTitle,
          stage: '正在压缩分享包数据...',
          progress: 0.68,
        });
        await new Promise<void>((r) => setTimeout(r, 0));
        const { buildHarpPack, compressHarpPack } = await import('../core/harpPack');
        const pack = buildHarpPack({
          title: cleanTitle,
          artist,
          harmonicaType: cfg.harmonicaType,
          harmonicaKey: cfg.harmonicaKey,
          diatonicTuning: cfg.diatonicTuning,
          chromaticTuning: cfg.chromaticTuning,
          bpm: Math.round(track?.beatGrid?.bpm ?? metroBpm),
          tags,
          sectionMarkers,
          linkedScore: activeScore ?? undefined,
          dspPreset: presetObj,
          backingTrack: media.backingTrack,
          referenceTrack: media.referenceTrack,
        });
        const bytes = await compressHarpPack(pack);
        setBusyProgressTask({
          kind: 'project',
          title: packTitle,
          stage: '请选择保存位置并写入文件...',
          progress: 0.94,
        });
        const fileName = `${cleanTitle.replace(/[\\/:*?"<>|]/g, '_')}.harppack`;
        const saveRes = await platformAdapter.saveHarpPackFile(fileName, bytes);
        setStatusMsg(
          saveRes.saved
            ? `✓ 已导出${mode === 'full' ? '完整' : '轻量'}分享包：${saveRes.filePath ?? fileName}`
            : '已取消导出分享包'
        );
      } catch (err) {
        setStatusMsg(`导出 .harppack 失败：${err instanceof Error ? err.message : String(err)}`);
      } finally {
        setBusyProgressTask(null);
        setHubBusy(false);
      }
    },
    [hubBusy, busyProgressTask, engine, activePresetId, allPresets, track, metroBpm, sectionMarkers, activeScore, setStatusMsg]
  );

  const handleImportHarpPack = React.useCallback(async () => {
    const file = await platformAdapter.openHarpPackFile();
    if (!file) return;
    setHubBusy(true);
    try {
      const { decompressHarpPack } = await import('../core/harpPack');
      const { pack, warnings } = await decompressHarpPack(file.data);
      if (warnings.length > 0) {
        recordSchemaMigration('harppack', warnings);
      }
      setHarpType(pack.harmonicaType);
      setHarpKey(pack.harmonicaKey);
      engine.setHarmonicaConfig(
        pack.harmonicaType,
        pack.harmonicaKey,
        pack.diatonicTuning ?? 'richter',
        pack.chromaticTuning ?? 'solo'
      );
      setMetroBpm?.(pack.bpm);
      setSectionMarkers?.(pack.sectionMarkers ?? []);
      if (pack.dspPreset) {
        const merged = [...customPresets.filter((p) => p.id !== pack.dspPreset!.id), pack.dspPreset];
        setCustomPresets(merged);
        engine.registerCustomPresets(merged);
        onActivatePreset?.(pack.dspPreset);
      }
      if (pack.linkedScore) {
        onRestoreLinkedScore?.(pack.linkedScore, pack.harmonicaType);
      }
      if (pack.backingTrack) {
        const ab = base64ToArrayBuffer(pack.backingTrack.wavBase64);
        const info = await engine.loadBackingTrack(pack.backingTrack.name, ab);
        setTrack(info);
      }
      if (pack.referenceTrack) {
        const ab = base64ToArrayBuffer(pack.referenceTrack.wavBase64);
        await engine.importTrackFromFile(pack.referenceTrack.name, ab);
        setTracks(engine.getTracks());
      }
      setActiveSongTitle(pack.title);
      setStatusMsg(
        `✓ 已导入分享包「${pack.title}」(${pack.harmonicaKey}调 · ${pack.bpm} BPM${pack.linkedScore ? ' · 含简谱' : ''})`
      );
    } catch (err) {
      setStatusMsg(`导入 .harppack 失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setHubBusy(false);
    }
  }, [
    engine,
    customPresets,
    setCustomPresets,
    onActivatePreset,
    onRestoreLinkedScore,
    setHarpType,
    setHarpKey,
    setMetroBpm,
    setSectionMarkers,
    setTrack,
    setTracks,
    setStatusMsg,
  ]);

  return {
    videoExportProgress,
    busyProgressTask,
    cancelVideoExportRef,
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
  };
}
