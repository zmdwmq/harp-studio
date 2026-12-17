import React from 'react';
import type { AudioEngine, BackingTrackInfo, HarpTrackMeta } from '../audio/AudioEngine';
import type { DspPreset } from '../core/dspPresets';
import {
  clearRecoveryDraft,
  loadRecoveryDraftMeta,
  loadRecoveryDraftProject,
  saveRecoveryDraft,
  type RecoveryDraftMeta,
} from '../core/draftRecovery';

interface UseDraftRecoveryArgs {
  engine: AudioEngine;
  tracks: HarpTrackMeta[];
  track: BackingTrackInfo | null;
  isRecording: boolean;
  customPresets: DspPreset[];
  activeSongTitle: string | null;
  onRestoreState: (restored: {
    backingInfo: BackingTrackInfo | null;
    tracks: HarpTrackMeta[];
  }) => void;
  setStatusMsg: React.Dispatch<React.SetStateAction<string>>;
}

export function useDraftRecovery({
  engine,
  tracks,
  track,
  isRecording,
  customPresets,
  activeSongTitle,
  onRestoreState,
  setStatusMsg,
}: UseDraftRecoveryArgs) {
  const [pendingDraft, setPendingDraft] = React.useState<RecoveryDraftMeta | null>(() =>
    loadRecoveryDraftMeta(),
  );
  const [isRestoringDraft, setIsRestoringDraft] = React.useState(false);

  const hasContent = tracks.length > 0 || Boolean(track);

  // 有未保存音轨/伴奏时，防抖 2.5s 自动保存恢复草稿
  React.useEffect(() => {
    if (!hasContent) return;
    const timer = window.setTimeout(() => {
      void engine
        .exportProjectDataAsync(customPresets)
        .then((proj) =>
          saveRecoveryDraft(proj, { title: activeSongTitle ?? track?.name ?? undefined }),
        );
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [hasContent, tracks, track, customPresets, activeSongTitle, engine]);

  // 录音期间周期性刷新草稿快照，防止异常退出丢失已有进度
  React.useEffect(() => {
    if (!isRecording || !hasContent) return;
    const interval = window.setInterval(() => {
      void engine
        .exportProjectDataAsync(customPresets)
        .then((proj) =>
          saveRecoveryDraft(proj, { title: activeSongTitle ?? track?.name ?? undefined }),
        );
    }, 15000);
    return () => window.clearInterval(interval);
  }, [isRecording, hasContent, customPresets, activeSongTitle, track, engine]);

  const handleRestoreDraft = React.useCallback(async () => {
    setIsRestoringDraft(true);
    try {
      const proj = await loadRecoveryDraftProject();
      if (!proj) {
        await clearRecoveryDraft();
        setPendingDraft(null);
        setStatusMsg('恢复草稿已损坏或过期，已自动清理');
        return;
      }
      const restored = await engine.loadProjectData(proj);
      onRestoreState(restored);
      await clearRecoveryDraft();
      setPendingDraft(null);
      setStatusMsg(
        `✓ 已恢复上次未保存的工程草稿（${restored.tracks.length} 条音轨${restored.backingInfo ? ' + 伴奏' : ''}）`,
      );
    } catch (err) {
      setStatusMsg(`恢复草稿失败：${String(err)}`);
    } finally {
      setIsRestoringDraft(false);
    }
  }, [engine, onRestoreState, setStatusMsg]);

  const handleDismissDraft = React.useCallback(() => {
    setPendingDraft(null);
    void clearRecoveryDraft();
  }, []);

  return {
    pendingDraft: hasContent ? null : pendingDraft,
    isRestoringDraft,
    handleRestoreDraft,
    handleDismissDraft,
  };
}
