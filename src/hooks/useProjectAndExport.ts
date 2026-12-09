import React from 'react';
import { AudioEngine, BackingTrackInfo, HarpTrackMeta } from '../audio/AudioEngine';
import { VideoJianpuSubtitle, VideoThemeColors, startVideoExport } from '../audio/VideoExporter';
import {
  DEFAULT_VIDEO_EXPORT_CONFIG,
  VideoExportConfig,
  getVideoExportFileSuffix,
} from '../core/videoExportPresets';
import { platformAdapter } from '../adapters/platformAdapter';
import { DspPreset } from '../core/dspPresets';
import { HarmonicaKey, HarmonicaType } from '../core/harmonicaMap';
import { AppLocale, I18nDict } from '../core/i18n';
import {
  LoudnessPresetId,
  LoudnessSelfCheckReport,
  evaluateLoudnessReport,
  formatExportLoudnessSummary,
} from '../core/loudnessNormalizer';
import { PluginTheme } from '../core/pluginSystem';
import {
  BackingSectionMarker,
  compressProjectJson,
  decompressProjectBytes,
  migrateProjectData,
} from '../core/projectSerializer';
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
  } = args;

  const [videoExportProgress, setVideoExportProgress] = React.useState<number | null>(null);
  const cancelVideoExportRef = React.useRef<(() => void) | null>(null);
  const [loudnessReport, setLoudnessReport] = React.useState<LoudnessSelfCheckReport | null>(null);
  const [isCheckingLoudness, setIsCheckingLoudness] = React.useState(false);
  const [lastExportLoudnessSummary, setLastExportLoudnessSummary] = React.useState<string | null>(null);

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
      setStatusMsg(t.status.exporting);
      const bytes =
        format === 'mp3'
          ? await engine.exportMixMp3(320)
          : format === 'flac'
            ? await engine.exportMixFlac()
            : await engine.exportMixWav();
      if (!bytes) {
        setStatusMsg(t.status.exportEmpty);
        return;
      }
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
        setStatusMsg(
          `${t.status.exportDone}${result.filePath ?? `${baseName}.${format}`}${summarySuffix}`
        );
      } else {
        setStatusMsg(t.status.exportCanceled);
      }
    },
    [engine, track, t, setStatusMsg]
  );

  const handleExportVideo = React.useCallback(
    async (videoConfig: VideoExportConfig = DEFAULT_VIDEO_EXPORT_CONFIG) => {
      if (videoExportProgress !== null) {
        cancelVideoExportRef.current?.();
        cancelVideoExportRef.current = null;
        setVideoExportProgress(null);
        setStatusMsg(t.status.exportCanceled);
        return;
      }

      setStatusMsg('正在渲染混音与口琴孔位动画视频...');
      setVideoExportProgress(0);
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
            setStatusMsg(
              `正在生成视频 ${Math.round(p * 100)}% (${elapsed.toFixed(1)}s / ${total.toFixed(1)}s)...`
            );
          },
        });
        cancelVideoExportRef.current = exporter.cancel;
        const exported = await exporter.promise;
        cancelVideoExportRef.current = null;
        setVideoExportProgress(null);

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
      }
    },
    [engine, videoExportProgress, track, tracks, pluginThemes, themePref, locale, t, setStatusMsg]
  );

  const handleSaveProject = React.useCallback(async () => {
    setStatusMsg(t.status.projSaving);
    const proj = engine.exportProjectData(customPresets);
    if (sectionMarkers && sectionMarkers.length > 0) {
      proj.sectionMarkers = sectionMarkers;
    }
    const baseName = track ? track.name.replace(/\.[^.]+$/, '') : 'HarpStudio_Project';
    const compressed = await compressProjectJson(JSON.stringify(proj));
    const result = await platformAdapter.saveProjectFile(`${baseName}.harpproj`, compressed);
    setStatusMsg(
      result.saved
        ? `${t.status.projSaved}${result.filePath ?? `${baseName}.harpproj`}`
        : t.status.projSaveCanceled
    );
  }, [engine, customPresets, sectionMarkers, track, t, setStatusMsg]);

  const handleOpenProject = React.useCallback(async () => {
    const file = await platformAdapter.openProjectFile();
    if (!file) return;
    try {
      const jsonText = await decompressProjectBytes(file.data);
      const rawParsed = JSON.parse(jsonText) as unknown;
      const { project: parsed } = migrateProjectData(rawParsed);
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
      setSectionMarkers?.(Array.isArray(parsed.sectionMarkers) ? parsed.sectionMarkers : []);
      setCurrentTimeSec(0);
      setIsPlaying(false);
      setStatusMsg(`${t.status.projRestored}${file.name} (${restored.tracks.length} ${t.trackUnit})`);
    } catch (err) {
      setStatusMsg(`${t.status.projOpenError}${String(err)}`);
    }
  }, [
    engine,
    customPresets,
    t,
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
  ]);

  return {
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
  };
}
