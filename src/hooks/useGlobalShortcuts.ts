import React from 'react';
import type {
  AudioEngine,
  BeatAccentLevel,
  MetronomeGroovePattern,
  MetronomePolyrhythm,
  MetronomeSound,
  MetronomeSubdivision,
  MetronomeTrainerConfig,
} from '../audio/AudioEngine';

export interface UseGlobalShortcutsOptions {
  engine: AudioEngine;
  hasTrack: boolean;
  showHelp: boolean;
  setShowHelp: React.Dispatch<React.SetStateAction<boolean>>;
  showCircleOfFifths: boolean;
  setShowCircleOfFifths: React.Dispatch<React.SetStateAction<boolean>>;
  showPlugins: boolean;
  setShowPlugins: React.Dispatch<React.SetStateAction<boolean>>;
  showPedal: boolean;
  setShowPedal: React.Dispatch<React.SetStateAction<boolean>>;
  showShortcuts: boolean;
  setShowShortcuts: React.Dispatch<React.SetStateAction<boolean>>;
  showOnboarding: boolean;
  showProjectHub?: boolean;
  onCloseProjectHub?: () => void;
  onToggleProjectHub?: () => void;
  showVideoExportModal?: boolean;
  setShowVideoExportModal?: React.Dispatch<React.SetStateAction<boolean>>;
  showCoach?: boolean;
  onCloseCoach?: () => void;
  showAccuracyDashboard?: boolean;
  setShowAccuracyDashboard?: React.Dispatch<React.SetStateAction<boolean>>;
  onToggleSnapLoopToBeat?: () => void;
  setFocusStage: React.Dispatch<React.SetStateAction<boolean>>;
  setStatusMsg: React.Dispatch<React.SetStateAction<string>>;
  handleUndoTrackEdit: () => void;
  handleRedoTrackEdit: () => void;
  handleToggleRecord: () => void | Promise<void>;
  handleTogglePlay: () => void;
  metronomePluginEnabled: boolean;
  metroEnabled: boolean;
  setMetroEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  metroBpm: number;
  setMetroBpm: React.Dispatch<React.SetStateAction<number>>;
  metroBeats: number;
  metroSubdivision: MetronomeSubdivision;
  metroSound: MetronomeSound;
  metroVol: number;
  setMetroVol: React.Dispatch<React.SetStateAction<number>>;
  preMuteMetroVolRef: React.MutableRefObject<number>;
  metroBeatPattern: BeatAccentLevel[];
  metroGapPlayBars: number;
  metroGapMuteBars: number;
  metroRandomDropRate: number;
  metroSwingRatio: number;
  metroSubVolumeRatio: number;
  metroGroovePattern: MetronomeGroovePattern;
  metroCustomGrooveMask: number[];
  metroPolyrhythm: MetronomePolyrhythm;
  metroTrainer: MetronomeTrainerConfig;
}

/**
 * 绑定桌面端全局键盘快捷键（撤销重做、弹窗 Esc、专注舞台、节拍器与录音/播放控制）。
 */
export function useGlobalShortcuts({
  engine,
  hasTrack,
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
  showProjectHub = false,
  onCloseProjectHub,
  onToggleProjectHub,
  showVideoExportModal = false,
  setShowVideoExportModal,
  showCoach = false,
  onCloseCoach,
  showAccuracyDashboard = false,
  setShowAccuracyDashboard,
  onToggleSnapLoopToBeat,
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
}: UseGlobalShortcutsOptions): void {
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag ?? '') || target.isContentEditable)) {
        return;
      }
      if (e.key === 'Escape') {
        if (showShortcuts) setShowShortcuts(false);
        else if (showHelp) setShowHelp(false);
        else if (showProjectHub) onCloseProjectHub?.();
        else if (showCoach) onCloseCoach?.();
        else if (showVideoExportModal) setShowVideoExportModal?.(false);
        else if (showAccuracyDashboard) setShowAccuracyDashboard?.(false);
        else if (showCircleOfFifths) setShowCircleOfFifths(false);
        else if (showPlugins) setShowPlugins(false);
        else if (showPedal) setShowPedal(false);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const lowerCtrl = e.key.toLowerCase();
        if (lowerCtrl === 'p' && e.shiftKey && onToggleProjectHub) {
          e.preventDefault();
          onToggleProjectHub();
        } else if (lowerCtrl === 'z' && !e.shiftKey) {
          if (engine.canUndo()) {
            e.preventDefault();
            handleUndoTrackEdit();
          }
        } else if (lowerCtrl === 'y' || (lowerCtrl === 'z' && e.shiftKey)) {
          if (engine.canRedo()) {
            e.preventDefault();
            handleRedoTrackEdit();
          }
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
        e.preventDefault();
        setShowShortcuts((v) => !v);
        return;
      }
      const anyModalOpen =
        showHelp ||
        showCircleOfFifths ||
        showPlugins ||
        showPedal ||
        showShortcuts ||
        showOnboarding ||
        showProjectHub ||
        showVideoExportModal ||
        showCoach ||
        showAccuracyDashboard;
      if (anyModalOpen) return;

      const lower = e.key.toLowerCase();
      if (lower === 'f') {
        e.preventDefault();
        setFocusStage((v) => {
          const next = !v;
          setStatusMsg(next ? '已进入专注练琴舞台模式 (按 F 退出)' : '已恢复双栏工作台布局');
          return next;
        });
      } else if (lower === 'g' && hasTrack && onToggleSnapLoopToBeat) {
        e.preventDefault();
        onToggleSnapLoopToBeat();
      } else if (lower === 'm' && e.shiftKey && metronomePluginEnabled) {
        e.preventDefault();
        if (metroVol > 0.01) {
          preMuteMetroVolRef.current = metroVol;
          setMetroVol(0);
          engine.setMetronomeConfig({ volume: 0 });
          setStatusMsg('节拍器已静音（视觉拍点保持运行）');
        } else {
          const restored = preMuteMetroVolRef.current > 0.01 ? preMuteMetroVolRef.current : 0.5;
          setMetroVol(restored);
          engine.setMetronomeConfig({ volume: restored });
          setStatusMsg(`节拍器音量已恢复 (${Math.round(restored * 100)}%)`);
        }
      } else if (lower === 'm' && metronomePluginEnabled) {
        e.preventDefault();
        const next = !metroEnabled;
        setMetroEnabled(next);
        engine.setMetronomeConfig({
          enabled: next,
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
        setStatusMsg(next ? `节拍器已开启 (${metroBpm} BPM)` : '节拍器已关闭');
      } else if ((e.key === '[' || e.key === ']') && metronomePluginEnabled) {
        e.preventDefault();
        const delta = e.key === '[' ? -5 : 5;
        const nextBpm = Math.max(40, Math.min(220, metroBpm + delta));
        setMetroBpm(nextBpm);
        engine.setMetronomeConfig({ bpm: nextBpm });
        setStatusMsg(`节拍器速度：${nextBpm} BPM`);
      } else if (lower === 'r') {
        e.preventDefault();
        void handleToggleRecord();
      } else if (e.code === 'Space' && tag !== 'BUTTON' && hasTrack) {
        e.preventDefault();
        handleTogglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    engine,
    hasTrack,
    handleUndoTrackEdit,
    handleRedoTrackEdit,
    handleToggleRecord,
    handleTogglePlay,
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
    onCloseProjectHub,
    onToggleProjectHub,
    showVideoExportModal,
    setShowVideoExportModal,
    showCoach,
    onCloseCoach,
    showAccuracyDashboard,
    setShowAccuracyDashboard,
    onToggleSnapLoopToBeat,
    setFocusStage,
    setStatusMsg,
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
  ]);
}
