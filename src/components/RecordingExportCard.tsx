import React from 'react';
import { Circle, Download, FolderOpen, Library, Play, Save, Square, Video, Volume2 } from 'lucide-react';
import { isTauriRuntime } from '../adapters/platformAdapter';
import { BackingTrackInfo, HarpTrackMeta } from '../audio/AudioEngine';
import { I18nDict } from '../core/i18n';
import {
  LOUDNESS_PRESETS,
  LoudnessPresetId,
  LoudnessSelfCheckReport,
  getLoudnessPresetById,
} from '../core/loudnessNormalizer';
import { requestProUpgrade, useLicense } from '../core/license';
import type { UiExperienceMode } from '../core/experienceMode';
import { HARP_POCKET_PRESETS, HarpPocketMode } from '../core/mixPocket';

import { Button, Card, ProBadge } from './ui';

interface RecordingExportCardProps {
  t: I18nDict;
  countInEnabled: boolean;
  onChangeCountInEnabled: (v: boolean) => void;
  recordWithBacking: boolean;
  onChangeRecordWithBacking: (v: boolean) => void;
  latencyCompensationMs: number;
  onChangeLatencyCompensationMs: React.Dispatch<React.SetStateAction<number>>;
  noiseGateEnabled: boolean;
  onChangeNoiseGateEnabled: (v: boolean) => void;
  noiseGateThresholdDb: number;
  onChangeNoiseGateThresholdDb: (v: number) => void;
  loudnessNormalize?: boolean;
  onChangeLoudnessNormalize?: (v: boolean) => void;
  loudnessPresetId?: LoudnessPresetId;
  onChangeLoudnessPreset?: (id: LoudnessPresetId) => void;
  loudnessReport?: LoudnessSelfCheckReport | null;
  isCheckingLoudness?: boolean;
  onCheckMixLoudness?: () => void;
  lastExportLoudnessSummary?: string | null;
  harpPocketMode?: HarpPocketMode;
  onChangeHarpPocketMode?: (mode: HarpPocketMode) => void;
  isSamplingNoise: boolean;
  hasNoiseProfile: boolean;
  onCaptureNoiseProfile: () => void;
  showRecSettings: boolean;
  onToggleRecSettings: () => void;
  isCalibrating: boolean;
  onCalibrateLatency: () => void;
  onOpenLatencyModal?: () => void;
  isRecording: boolean;
  punchInPhase: 'idle' | 'preroll' | 'recording';
  punchTargetTrackId?: string;
  onChangePunchTargetTrackId?: (id: string) => void;
  countInBeat: number | null;
  metroBeats: number;
  tracks: HarpTrackMeta[];
  track: BackingTrackInfo | null;
  onToggleRecord: () => void;
  onPreviewMix: () => void;
  onTogglePunchIn: () => void;
  loopA: number;
  loopB: number;
  exportFormat: 'wav' | 'flac' | 'mp3' | 'video';
  onChangeExportFormat: (fmt: 'wav' | 'flac' | 'mp3' | 'video') => void;
  videoExportProgress: number | null;
  onExportAudio: (fmt: 'wav' | 'flac' | 'mp3') => void;
  onExportWithJam?: (fmt: 'wav' | 'flac' | 'mp3') => void;
  isExportingJamMix?: boolean;
  onExportVideo: () => void;
  videoFormatLabel?: 'MP4' | 'WEBM';
  videoConfigSummary?: string;
  onOpenVideoExportModal?: () => void;
  backingVol: number;
  onChangeBackingVol: (v: number) => void;
  onOpenProject: () => void;
  onSaveProject: () => void;
  onOpenProjectHub?: () => void;
  activeSongTitle?: string | null;
  preRecordEnabled?: boolean;
  onChangePreRecordEnabled?: (v: boolean) => void;
  monitorEnabled?: boolean;
  monitorVolume?: number;
  onChangeMonitorVolume?: (v: number) => void;
  monitorFxMode?: 'dry' | 'warm' | 'hall';
  onChangeMonitorFxMode?: (mode: 'dry' | 'warm' | 'hall') => void;
  measuredLatencyMs?: number | null;
  isGainChecking?: boolean;
  gainCheckHint?: string | null;
  onRunGainCheck?: () => void;
  isLoopTakeRecording?: boolean;
  onToggleLoopTake?: () => void;
  experienceMode?: UiExperienceMode;
}

export const RecordingExportCard: React.FC<RecordingExportCardProps> = ({
  t,
  countInEnabled,
  onChangeCountInEnabled,
  recordWithBacking,
  onChangeRecordWithBacking,
  latencyCompensationMs,
  onChangeLatencyCompensationMs,
  noiseGateEnabled,
  onChangeNoiseGateEnabled,
  noiseGateThresholdDb,
  onChangeNoiseGateThresholdDb,
  loudnessNormalize = true,
  onChangeLoudnessNormalize,
  loudnessPresetId,
  onChangeLoudnessPreset,
  loudnessReport = null,
  isCheckingLoudness = false,
  onCheckMixLoudness,
  lastExportLoudnessSummary = null,
  harpPocketMode = 'off',
  onChangeHarpPocketMode,
  isSamplingNoise,
  hasNoiseProfile,
  onCaptureNoiseProfile,
  showRecSettings,
  onToggleRecSettings,
  isCalibrating,
  onCalibrateLatency,
  onOpenLatencyModal,
  isRecording,
  punchInPhase,
  punchTargetTrackId = 'new',
  onChangePunchTargetTrackId,
  countInBeat,
  metroBeats,
  tracks,
  track,
  onToggleRecord,
  onPreviewMix,
  onTogglePunchIn,
  loopA,
  loopB,
  exportFormat,
  onChangeExportFormat,
  videoExportProgress,
  onExportAudio,
  onExportWithJam,
  isExportingJamMix = false,
  onExportVideo,
  videoFormatLabel = 'MP4',
  videoConfigSummary,
  onOpenVideoExportModal,
  backingVol,
  onChangeBackingVol,
  onOpenProject,
  onSaveProject,
  onOpenProjectHub,
  activeSongTitle = null,
  preRecordEnabled = false,
  onChangePreRecordEnabled,
  monitorEnabled = false,
  monitorVolume = 1.0,
  onChangeMonitorVolume,
  monitorFxMode = 'hall',
  onChangeMonitorFxMode,
  measuredLatencyMs = null,
  isGainChecking = false,
  gainCheckHint = null,
  onRunGainCheck,
  isLoopTakeRecording = false,
  onToggleLoopTake,
  experienceMode = 'studio',
}) => {
  const { isPro } = useLicense();
  const isGuided = experienceMode === 'guided';
  const exportOptions: { id: 'wav' | 'flac' | 'mp3' | 'video'; label: string }[] = [
    { id: 'wav', label: 'WAV' },
    ...(isTauriRuntime() ? [{ id: 'flac' as const, label: 'FLAC' }] : []),
    { id: 'mp3', label: 'MP3' },
    { id: 'video', label: videoFormatLabel },
  ];
  const activeLoudnessPreset = getLoudnessPresetById(
    loudnessPresetId ?? (loudnessNormalize === false ? 'original' : 'bilibili')
  );
  const handleSelectLoudnessPreset = (id: LoudnessPresetId) => {
    if (onChangeLoudnessPreset) {
      onChangeLoudnessPreset(id);
    } else {
      onChangeLoudnessNormalize?.(id !== 'original');
    }
  };
  return (
  <Card variant="panel" padding="md" className="flex flex-col justify-between">
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-hs-sm font-semibold uppercase tracking-wider text-hs-muted">
          {t.recExportTitle}
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5 text-hs-sm text-hs-sub cursor-pointer">
            <input
              type="checkbox"
              checked={countInEnabled}
              onChange={(e) => onChangeCountInEnabled(e.target.checked)}
              className="rounded"
            />
            {t.countInLabel}
          </label>
          <label className="flex items-center gap-1.5 text-hs-sm text-hs-sub cursor-pointer">
            <input
              type="checkbox"
              checked={recordWithBacking}
              onChange={(e) => onChangeRecordWithBacking(e.target.checked)}
              className="rounded"
            />
            {t.syncBackingLabel}
          </label>
        </div>
      </div>

      {!isGuided && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-hs-control bg-white/[0.03] px-3 py-1.5 text-hs-xs">
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-hs-muted">
            <button
              type="button"
              onClick={() => (onOpenLatencyModal ? onOpenLatencyModal() : onCalibrateLatency())}
              title={t.latencyModalTitle}
              className="inline-flex items-center gap-1 rounded-hs-pill border border-hs-border bg-hs-surface-2 px-2 py-0.5 text-hs-xs text-hs-text transition duration-hs-fast hover:border-hs-accent/50 hover:text-hs-accent"
            >
              <span>{t.recStatusCalibratePrefix} {latencyCompensationMs}ms</span>
              {typeof measuredLatencyMs === 'number' && (
                <span className="text-hs-accent">({t.recStatusMeasuredPrefix} {measuredLatencyMs}ms)</span>
              )}
            </button>
            <span>
              · {t.recStatusNoiseGate}{' '}
              {noiseGateEnabled ? `${noiseGateThresholdDb}dB` : t.recStatusOff} ·{' '}
              <span className={activeLoudnessPreset.targetLufs !== null ? 'text-emerald-400' : 'text-hs-muted'}>
                {activeLoudnessPreset.shortLabel}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="xs"
              pill
              variant={hasNoiseProfile ? 'success' : 'accent-soft'}
              onClick={onCaptureNoiseProfile}
              disabled={isSamplingNoise || isRecording || punchInPhase !== 'idle'}
              title="采样 1.2 秒纯环境底噪，用于多轨机架「降噪」按钮的频谱降噪"
            >
              {isSamplingNoise ? t.recCapturingNoiseBtn : hasNoiseProfile ? t.recNoiseCapturedBtn : t.recCaptureNoiseBtn}
            </Button>
            <Button
              type="button"
              size="xs"
              pill
              variant="subtle"
              active={showRecSettings}
              onClick={onToggleRecSettings}
            >
              {showRecSettings ? t.recHideParamsBtn : t.recParamsBtn}
            </Button>
          </div>
        </div>
      )}

      {!isGuided && showRecSettings && (
        <div className="space-y-2">
          <Card variant="inset" padding="none" className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-hs-sm">
            <span className="text-hs-muted">{t.latencyCalibrateLabel}:</span>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-panel px-1.5 py-0.5 font-mono text-hs-xs">
                <button
                  type="button"
                  onClick={() => onChangeLatencyCompensationMs((v) => Math.max(-500, v - 5))}
                  className="rounded px-1 text-hs-muted hover:bg-hs-hover hover:text-hs-accent"
                >
                  -5
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLatencyCompensationMs(0)}
                  title="点击归零"
                  className="min-w-[44px] text-center text-hs-accent"
                >
                  {latencyCompensationMs}ms
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLatencyCompensationMs((v) => Math.min(500, v + 5))}
                  className="rounded px-1 text-hs-muted hover:bg-hs-hover hover:text-hs-accent"
                >
                  +5
                </button>
              </div>
              <Button
                type="button"
                size="xs"
                variant="accent-soft"
                onClick={() => (onOpenLatencyModal ? onOpenLatencyModal() : onCalibrateLatency())}
                disabled={isCalibrating || isRecording || countInBeat !== null}
                className="text-hs-xs"
              >
                {isCalibrating ? t.calibratingBtn : t.latencyWizardBtn}
              </Button>
            </div>
          </Card>

          <Card variant="inset" padding="none" className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-hs-sm">
            <label className="flex items-center gap-1.5 text-hs-sub cursor-pointer">
              <input
                type="checkbox"
                checked={noiseGateEnabled}
                onChange={(e) => onChangeNoiseGateEnabled(e.target.checked)}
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
                onChange={(e) => onChangeNoiseGateThresholdDb(Number(e.target.value))}
                className="w-24 disabled:opacity-40"
              />
              <span className="min-w-[42px] text-right font-mono text-hs-xs text-hs-muted">
                {noiseGateThresholdDb}dB
              </span>
            </div>
          </Card>

          {onChangePreRecordEnabled && (
            <label
              className="flex items-center justify-between rounded-hs-card border border-hs-border bg-hs-bg px-3 py-1.5 text-hs-sm text-hs-sub cursor-pointer"
              title="待机监听时持续保留最近 2 秒干声，按下录音时自动补回开头"
            >
              <span className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={preRecordEnabled}
                  onChange={(e) => onChangePreRecordEnabled(e.target.checked)}
                  className="rounded"
                />
                <span>2 秒预录缓冲 (Pre-record)</span>
              </span>
              <span className="font-mono text-hs-2xs text-sky-400">
                {preRecordEnabled ? 'ON' : 'OFF'}
              </span>
            </label>
          )}

          {onRunGainCheck && (
            <Card variant="inset" padding="none" className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-hs-sm">
              <span className="text-hs-muted">
                {gainCheckHint ? gainCheckHint : '试音定标 (3秒最大音量吹奏)'}
              </span>
              <Button
                type="button"
                size="xs"
                variant="success"
                onClick={onRunGainCheck}
                disabled={isGainChecking || isRecording || punchInPhase !== 'idle'}
                className="text-hs-xs"
              >
                {isGainChecking ? '检测中(3s)...' : '试音定标'}
              </Button>
            </Card>
          )}

          {onChangeMonitorVolume && (
            <Card variant="inset" padding="none" className="space-y-1.5 px-3 py-1.5 text-hs-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-hs-muted">
                  Cue 监听音量 {monitorEnabled ? '' : '(耳返已关)'}
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.05}
                    value={monitorVolume}
                    onChange={(e) => onChangeMonitorVolume(Number(e.target.value))}
                    className="w-24"
                  />
                  <span className="min-w-[38px] text-right font-mono text-hs-xs text-hs-muted">
                    {Math.round(monitorVolume * 100)}%
                  </span>
                </div>
              </div>
              {onChangeMonitorFxMode && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hs-border pt-1.5 text-hs-xs">
                  <div className="flex items-center gap-1">
                    <span className="text-hs-muted">耳返润色:</span>
                    {(
                      [
                        { id: 'dry', label: '纯干声' },
                        { id: 'warm', label: '防喷清晰' },
                        { id: 'hall', label: '短混响' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeMonitorFxMode(opt.id)}
                        className={`rounded-hs-control px-1.5 py-0.5 text-hs-2xs font-medium transition duration-hs-fast ${
                          monitorFxMode === opt.id
                            ? 'bg-sky-500/20 text-hs-accent'
                            : 'text-hs-muted hover:text-hs-text'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      <div className="flex items-center gap-3">
        <button
          onClick={onToggleRecord}
          disabled={punchInPhase !== 'idle'}
          className={`flex-1 inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-hs-card px-4 py-3 text-hs-md font-bold transition duration-hs-fast active:scale-[0.98] disabled:opacity-45 ${
            isRecording
              ? 'bg-gradient-to-r from-rose-600 to-rose-500 text-white animate-pulse'
              : countInBeat !== null
                ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 animate-pulse'
                : 'bg-gradient-to-r from-rose-500 to-pink-500 text-white hover:from-rose-400 hover:to-pink-400 shadow-[0_6px_20px_-4px_rgba(244,63,94,0.45)]'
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

        <Button
          onClick={onPreviewMix}
          variant="secondary"
          disabled={tracks.length === 0 && !track}
          title={tracks.length === 0 && !track ? '请先录音或导入音频后再试听混音' : '试听当前多轨混音效果'}
          leftIcon={<Play className="h-4 w-4 shrink-0" />}
          className="rounded-hs-card px-5 py-3 text-hs-sm font-semibold"
        >
          {t.previewMix}
        </Button>
      </div>

      {!isGuided && (track || tracks.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {tracks.length > 0 && onChangePunchTargetTrackId && (
            <select
              aria-label="局部补录目标音轨"
              value={punchTargetTrackId}
              onChange={(e) => onChangePunchTargetTrackId(e.target.value)}
              disabled={punchInPhase !== 'idle' || isRecording}
              className="rounded-hs-control border border-hs-border bg-hs-panel px-2 py-1 text-hs-xs text-hs-text disabled:opacity-40"
              title="选择将局部补录结果新建为独立音轨，或无缝覆盖到已有音轨"
            >
              <option value="new">补录：新建音轨</option>
              {tracks.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  覆盖：{tr.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={onTogglePunchIn}
            disabled={(isRecording && punchInPhase === 'idle') || isLoopTakeRecording}
            title="先播放 A 点前 2 秒预滚，到达 A 点自动切入录音并在 B 点自动停止"
            className={`flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 rounded-hs-control border px-3 py-1.5 text-hs-sm font-semibold transition duration-hs-fast active:scale-[0.99] disabled:opacity-40 ${
              punchInPhase === 'recording'
                ? 'border-rose-500 bg-rose-500/20 text-rose-200 animate-pulse'
                : punchInPhase === 'preroll'
                  ? 'border-amber-500 bg-amber-500/20 text-amber-200 animate-pulse'
                  : 'border-sky-500/35 bg-sky-500/10 text-hs-accent hover:bg-sky-500/20'
            }`}
          >
            {punchInPhase === 'preroll'
              ? `预滚倒计时 → ${loopA.toFixed(1)}s 自动切入（点击取消）`
              : punchInPhase === 'recording'
                ? `Punch-In 补录中 → ${loopB.toFixed(1)}s 自动停止（点击取消）`
                : `A-B 局部补录 (${loopA.toFixed(1)}s - ${loopB.toFixed(1)}s)`}
          </button>

          {onToggleLoopTake && track && loopB > loopA + 0.5 && (
            <button
              type="button"
              onClick={onToggleLoopTake}
              disabled={(isRecording && !isLoopTakeRecording) || punchInPhase !== 'idle'}
              title="AB 区间循环连续录制多遍，每遍自动保存为独立 Take 轨并静音前轨"
              className={`inline-flex items-center justify-center gap-1.5 rounded-hs-control border px-3 py-1.5 text-hs-sm font-semibold transition duration-hs-fast active:scale-[0.99] disabled:opacity-40 ${
                isLoopTakeRecording
                  ? 'border-rose-500 bg-rose-500/25 text-rose-200 animate-pulse'
                  : 'border-emerald-500/35 bg-emerald-500/10 text-hs-good-fg hover:bg-emerald-500/20'
              }`}
            >
              {isLoopTakeRecording ? '停止循环叠录' : '循环多遍叠录 (Loop Take)'}
            </button>
          )}
        </div>
      )}

      {isRecording && monitorEnabled && (
        <div className="rounded-hs-control border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-hs-xs text-amber-200">
          监听防串音提示：当前已开启软件耳返，请确认佩戴耳机录制，避免扬声器串音或啸叫。
        </div>
      )}

      {!isGuided && (
      <Card variant="inset" padding="none" className="space-y-1.5 p-2 text-hs-xs">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-0.5 text-hs-2xs font-medium text-hs-muted">响度预设:</span>
              {LOUDNESS_PRESETS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={`${opt.label}：${opt.description}`}
                  onClick={() => handleSelectLoudnessPreset(opt.id)}
                  className={`rounded-hs-control px-2 py-0.5 text-hs-2xs font-medium transition duration-hs-fast ${
                    activeLoudnessPreset.id === opt.id
                      ? 'bg-emerald-500/20 text-hs-good-fg border border-emerald-500/40'
                      : 'text-hs-muted border border-transparent hover:text-hs-text'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>
            <Button
              type="button"
              size="xs"
              variant="accent-soft"
              onClick={onCheckMixLoudness}
              disabled={(tracks.length === 0 && !track) || isCheckingLoudness}
              title="测算当前伴奏与多轨混音的积分响度 (LUFS) 与峰值电平"
              className="font-semibold"
            >
              {isCheckingLoudness ? '测算中...' : '响度自检'}
            </Button>
          </div>
          {onChangeHarpPocketMode && (
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-hs-border pt-1.5">
              <div className="flex flex-wrap items-center gap-1">
                <span
                  className="mr-0.5 text-hs-2xs font-medium text-hs-muted"
                  title="口琴演奏时自动对伴奏 1.2kHz–3.8kHz 中频温柔让位（试听混音与导出同步生效）"
                >
                  伴奏让位:
                </span>
                {HARP_POCKET_PRESETS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.description}
                    onClick={() => onChangeHarpPocketMode(opt.id)}
                    className={`rounded-hs-control px-2 py-0.5 text-hs-2xs font-medium transition duration-hs-fast ${
                      harpPocketMode === opt.id
                        ? 'border border-sky-500/45 bg-sky-500/20 text-hs-accent'
                        : 'border border-transparent text-hs-muted hover:text-hs-text'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                ))}
              </div>
              <span className="text-hs-2xs text-hs-muted">
                {harpPocketMode === 'off' ? '原频响混音' : '已启用中频让位'}
              </span>
            </div>
          )}
          {loudnessReport && (
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-hs-border pt-1 text-hs-2xs">
              <span className="font-mono text-hs-sub">
                实测 {loudnessReport.measuredLufs.toFixed(1)} LUFS · 峰值 {loudnessReport.peakDb.toFixed(1)} dB
                {loudnessReport.targetLufs !== null &&
                  ` · 预计 ${loudnessReport.estimatedGainDb >= 0 ? '+' : ''}${loudnessReport.estimatedGainDb.toFixed(1)} dB`}
              </span>
              <span
                className={
                  loudnessReport.status === 'ok'
                    ? 'text-emerald-400'
                    : loudnessReport.status === 'clipping_risk'
                      ? 'text-rose-400'
                      : 'text-hs-warn-fg'
                }
              >
                {loudnessReport.hint}
              </span>
            </div>
          )}
          {lastExportLoudnessSummary && (
            <div className="border-t border-hs-border pt-1 font-mono text-hs-2xs text-hs-good-fg">
              最近导出：{lastExportLoudnessSummary}
            </div>
          )}
        </Card>
      )}

      {exportFormat === 'video' && videoConfigSummary && (
        <Card variant="inset" padding="none" className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-hs-xs">
          <span className="truncate font-mono text-hs-sub">视频模板：{videoConfigSummary}</span>
          {onOpenVideoExportModal && (
            <Button
              type="button"
              size="xs"
              variant="accent-soft"
              onClick={onOpenVideoExportModal}
              disabled={videoExportProgress !== null}
              className="font-semibold"
            >
              预览 / 模板设置
            </Button>
          )}
        </Card>
      )}

      <div className="flex items-center gap-2">
        <div className="flex flex-1 items-center rounded-hs-card border border-hs-border bg-hs-bg p-1 text-hs-xs">
          {exportOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeExportFormat(opt.id)}
              title={opt.id === 'video' ? '成品视频（支持 16:9 舞台与剪映叠加模板）' : undefined}
              className={`flex-1 inline-flex items-center justify-center gap-1 rounded-hs-control py-1.5 font-semibold transition duration-hs-fast ${
                exportFormat === opt.id
                  ? 'bg-sky-500/20 text-hs-accent shadow-sm'
                  : 'text-hs-muted hover:text-hs-text'
              }`}
            >
              <span>{opt.label}</span>
              {(opt.id === 'flac' || opt.id === 'video') && !isPro && <ProBadge />}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (!isPro && (exportFormat === 'flac' || exportFormat === 'video')) {
              requestProUpgrade(
                exportFormat === 'flac' ? 'flac_export' : 'video_export',
                exportFormat === 'flac' ? 'FLAC 无损音频导出' : '练琴视频导出'
              );
              return;
            }
            if (exportFormat === 'video') {
              if (videoExportProgress === null && onOpenVideoExportModal) {
                onOpenVideoExportModal();
              } else {
                onExportVideo();
              }
            } else {
              onExportAudio(exportFormat);
            }
          }}
          disabled={
            (tracks.length === 0 && !track) ||
            (exportFormat !== 'video' && videoExportProgress !== null)
          }
          title={
            tracks.length === 0 && !track
              ? '请先录音或导入音频后再导出'
              : exportFormat === 'video'
                ? '预览并导出 16:9 舞台或剪映绿幕/纯黑叠加视频（导出中点击可取消）'
                : `导出 ${exportFormat.toUpperCase()} 混音成品`
          }
          className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-hs-card px-4 py-2.5 text-hs-sm font-bold active:scale-[0.98] transition duration-hs-fast disabled:opacity-40 disabled:shadow-none ${
            videoExportProgress !== null
              ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 animate-pulse'
              : 'bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 shadow-[0_6px_18px_-4px_rgba(16,185,129,0.45)] hover:from-emerald-400 hover:to-teal-300'
          }`}
        >
          {exportFormat === 'video' ? (
            <Video className="h-4 w-4 shrink-0" />
          ) : (
            <Download className="h-4 w-4 shrink-0" />
          )}
          {videoExportProgress !== null ? `${Math.round(videoExportProgress * 100)}%` : '导出成品'}
        </button>
      </div>

      {onExportWithJam && exportFormat !== 'video' && (
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-hs-2xs text-hs-muted">
            用 Jam 即兴伴奏录了口琴？无需手动渲染底轨：
          </span>
          <Button
            type="button"
            size="xs"
            variant="accent-soft"
            disabled={tracks.length === 0 || isExportingJamMix || videoExportProgress !== null}
            onClick={() => onExportWithJam(exportFormat)}
            title="离线渲染当前即兴伴奏（上限 300 秒）并与录音轨一键混缩导出"
            className="shrink-0 font-semibold"
          >
            {isExportingJamMix ? '正在渲染并混缩...' : `Jam + 录音一键导出 (${exportFormat.toUpperCase()})`}
          </Button>
        </div>
      )}
    </div>

    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-hs-border pt-3">
      <div className="flex flex-1 min-w-[160px] items-center gap-2">
        <Volume2 className="h-3.5 w-3.5 text-hs-muted" />
        <span className="text-hs-sm text-hs-muted whitespace-nowrap">
          {t.backingVol}
        </span>
        <input
          type="range"
          min={0}
          max={1.2}
          step={0.05}
          value={backingVol}
          onChange={(e) => onChangeBackingVol(Number(e.target.value))}
          className="w-full"
        />
        <span className="w-10 text-right font-mono text-hs-sm text-hs-muted">
          {Math.round(backingVol * 100)}%
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onOpenProjectHub && (
          <Button
            type="button"
            variant="accent-soft"
            size="md"
            onClick={onOpenProjectHub}
            title={activeSongTitle ? `当前曲目工作区：${activeSongTitle}` : '打开曲目与项目中心（按歌曲管理工程与 .harppack）'}
            leftIcon={<Library className="h-3.5 w-3.5" />}
            className="font-semibold"
          >
            <span>{activeSongTitle ? `曲目: ${activeSongTitle.slice(0, 8)}` : '曲目中心'}</span>
          </Button>
        )}
        <Button
          onClick={onOpenProject}
          variant="secondary"
          size="md"
          leftIcon={<FolderOpen className="h-3.5 w-3.5 text-sky-400" />}
        >
          {t.openProject}
        </Button>
        <Button
          onClick={onSaveProject}
          variant="secondary"
          size="md"
          disabled={tracks.length === 0 && !track}
          leftIcon={<Save className="h-3.5 w-3.5 text-emerald-400" />}
        >
          {t.saveProject}
        </Button>
      </div>
    </div>
  </Card>
  );
};
