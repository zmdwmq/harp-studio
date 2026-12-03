import React from 'react';
import { AudioEngine, BackingTrackInfo, HarpTrackMeta } from '../audio/AudioEngine';
import { VideoJianpuSubtitle, startVideoExport } from '../audio/VideoExporter';
import { platformAdapter } from '../adapters/platformAdapter';
import { DspPreset } from '../core/dspPresets';
import { HarmonicaKey, HarmonicaType } from '../core/harmonicaMap';
import { AppLocale, I18nDict } from '../core/i18n';
import { PluginTheme } from '../core/pluginSystem';
import {
  BackingSectionMarker,
  HarpProjectFile,
  compressProjectJson,
  decompressProjectBytes,
} from '../core/projectSerializer';
import { APP_VERSION } from '../core/version';
import { ThemePreference } from '../components/HeaderBar';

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
      setStatusMsg(
        result.saved
          ? `${t.status.exportDone}${result.filePath ?? `${baseName}.${format}`}`
          : t.status.exportCanceled
      );
    },
    [engine, track, t, setStatusMsg]
  );

  const handleExportVideo = React.useCallback(async () => {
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
      const activePluginTheme = pluginThemes.find((pt) => pt.id === themePref);
      const isLight =
        !activePluginTheme &&
        (themePref === 'light' ||
          (themePref === 'system' &&
            typeof window !== 'undefined' &&
            !window.matchMedia('(prefers-color-scheme: dark)').matches));
      const themeColors = activePluginTheme
        ? activePluginTheme.vars
        : themePref === 'vintage'
          ? {
              bg: '#1c1510',
              panel: '#261d16',
              card: '#31251c',
              border: '#4d3b2c',
              text: '#f5ebd6',
              muted: '#b59d82',
              accent: '#f59e0b',
            }
          : isLight
            ? {
                bg: '#f1f5f9',
                panel: '#ffffff',
                card: '#e2e8f0',
                border: '#cbd5e1',
                text: '#0f172a',
                muted: '#64748b',
                accent: '#0284c7',
              }
            : undefined;
      const labels =
        locale === 'en'
          ? { playingText: '♪ Playing...', holePrefix: 'Hole' }
          : locale === 'ja'
            ? { playingText: '♪ 演奏中...', holePrefix: '穴' }
            : { playingText: '♪ 吹奏中...', holePrefix: '孔' };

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
        onProgress: (p, elapsed, total) => {
          setVideoExportProgress(p);
          setStatusMsg(
            `正在生成视频 ${Math.round(p * 100)}% (${elapsed.toFixed(1)}s / ${total.toFixed(1)}s)...`
          );
        },
      });
      cancelVideoExportRef.current = exporter.cancel;
      const blob = await exporter.promise;
      cancelVideoExportRef.current = null;
      setVideoExportProgress(null);

      const videoBytes = new Uint8Array(await blob.arrayBuffer());
      const saveRes = await platformAdapter.saveAudioFile(
        `${baseName}_HarpStudio.webm`,
        videoBytes,
        'webm'
      );
      setStatusMsg(
        saveRes.saved
          ? `${t.status.exportDone}${saveRes.filePath ?? `${baseName}_HarpStudio.webm`}`
          : t.status.exportCanceled
      );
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
  }, [engine, videoExportProgress, track, tracks, pluginThemes, themePref, locale, t, setStatusMsg]);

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
      const parsed = JSON.parse(jsonText) as HarpProjectFile;
      if (!parsed || parsed.version !== 1) {
        setStatusMsg(t.status.projBadFormat);
        return;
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
    handleExport,
    handleExportVideo,
    handleSaveProject,
    handleOpenProject,
  };
}
