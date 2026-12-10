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
import { HARP_POCKET_PRESETS, HarpPocketMode } from '../core/mixPocket';

import { UiMode } from './HeaderBar';

interface RecordingExportCardProps {
  t: I18nDict;
  uiMode: UiMode;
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
  isRecording: boolean;
  punchInPhase: 'idle' | 'preroll' | 'recording';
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
}

export const RecordingExportCard: React.FC<RecordingExportCardProps> = ({
  t,
  uiMode,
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
  isRecording,
  punchInPhase,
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
}) => {
  const isElder = uiMode === 'elder';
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
  const exportOptions: { id: 'wav' | 'flac' | 'mp3' | 'video'; label: string }[] = isElder
    ? [
        { id: 'wav', label: 'WAV' },
        { id: 'mp3', label: 'MP3' },
      ]
    : [
        { id: 'wav', label: 'WAV' },
        ...(isTauriRuntime() ? [{ id: 'flac' as const, label: 'FLAC' }] : []),
        { id: 'mp3', label: 'MP3' },
        { id: 'video', label: videoFormatLabel },
      ];
  return (
  <div className="flex flex-col justify-between rounded-xl border border-[#283042] bg-[#141821] p-4 shadow-lg">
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
              onChange={(e) => onChangeCountInEnabled(e.target.checked)}
              className="rounded"
            />
            {t.countInLabel}
          </label>
          <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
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

      {uiMode === 'advanced' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-1.5 text-[11px]">
          <span className="font-mono text-slate-400">
            校准 {latencyCompensationMs}ms
            {typeof measuredLatencyMs === 'number' && (
              <span className="ml-1 text-sky-300">(实测 {measuredLatencyMs}ms)</span>
            )}{' '}
            · 降噪门{' '}
            {noiseGateEnabled ? `${noiseGateThresholdDb}dB` : '关'} ·{' '}
            <span className={activeLoudnessPreset.targetLufs !== null ? 'text-emerald-400' : 'text-slate-500'}>
              {activeLoudnessPreset.shortLabel}
            </span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onCaptureNoiseProfile}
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
              onClick={onToggleRecSettings}
              className="rounded-full border border-[#283042] bg-[#141821] px-2 py-0.5 text-[10px] text-slate-300 hover:border-sky-400 hover:text-sky-300"
            >
              {showRecSettings ? '收起参数' : '校准/降噪参数'}
            </button>
          </div>
        </div>
      )}

      {showRecSettings && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-1.5 text-xs">
            <span className="text-slate-400">{t.latencyCalibrateLabel}:</span>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 rounded border border-[#283042] bg-[#141821] px-1.5 py-0.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => onChangeLatencyCompensationMs((v) => Math.max(-500, v - 5))}
                  className="rounded px-1 text-slate-400 hover:bg-slate-800 hover:text-sky-300"
                >
                  -5
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLatencyCompensationMs(0)}
                  title="点击归零"
                  className="min-w-[44px] text-center text-sky-300"
                >
                  {latencyCompensationMs}ms
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLatencyCompensationMs((v) => Math.min(500, v + 5))}
                  className="rounded px-1 text-slate-400 hover:bg-slate-800 hover:text-sky-300"
                >
                  +5
                </button>
              </div>
              <button
                type="button"
                onClick={onCalibrateLatency}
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
              <span className="min-w-[42px] text-right font-mono text-[11px] text-slate-400">
                {noiseGateThresholdDb}dB
              </span>
            </div>
          </div>

          {onChangePreRecordEnabled && (
            <label
              className="flex items-center justify-between rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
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
              <span className="font-mono text-[10px] text-sky-400">
                {preRecordEnabled ? 'ON' : 'OFF'}
              </span>
            </label>
          )}

          {onRunGainCheck && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-1.5 text-xs">
              <span className="text-slate-400">
                {gainCheckHint ? gainCheckHint : '试音定标 (3秒最大音量吹奏)'}
              </span>
              <button
                type="button"
                onClick={onRunGainCheck}
                disabled={isGainChecking || isRecording || punchInPhase !== 'idle'}
                className="rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40 transition"
              >
                {isGainChecking ? '检测中(3s)...' : '试音定标'}
              </button>
            </div>
          )}

          {onChangeMonitorVolume && (
            <div className="space-y-1.5 rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-400">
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
                  <span className="min-w-[38px] text-right font-mono text-[11px] text-slate-400">
                    {Math.round(monitorVolume * 100)}%
                  </span>
                </div>
              </div>
              {onChangeMonitorFxMode && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-1.5 text-[11px]">
                  <div className="flex items-center gap-1">
                    <span className="text-slate-500">耳返润色:</span>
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
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition ${
                          monitorFxMode === opt.id
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={onCalibrateLatency}
                    disabled={isCalibrating || isRecording || countInBeat !== null}
                    title="播放探测脉冲并实测硬件+驱动真实往返延迟"
                    className="rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-300 hover:bg-sky-500/20 disabled:opacity-40 transition"
                  >
                    {isCalibrating
                      ? '测延迟中...'
                      : typeof measuredLatencyMs === 'number'
                        ? `实测往返 ${measuredLatencyMs}ms (重测)`
                        : '实测往返延迟'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-3">
        <button
          onClick={onToggleRecord}
          disabled={punchInPhase !== 'idle'}
          className={`flex-1 inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 font-bold transition active:scale-[0.98] disabled:opacity-45 ${
            isElder ? 'py-3.5 text-base' : 'py-3 text-sm'
          } ${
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

        <button
          onClick={onPreviewMix}
          disabled={tracks.length === 0 && !track}
          title={tracks.length === 0 && !track ? '请先录音或导入音频后再试听混音' : '试听当前多轨混音效果'}
          className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#283042] bg-[#1b202c] px-5 font-semibold text-slate-100 hover:bg-slate-700 active:scale-[0.98] disabled:opacity-40 transition ${
            isElder ? 'py-3.5 text-sm' : 'py-3 text-xs'
          }`}
        >
          <Play className="h-4 w-4 shrink-0" />
          {t.previewMix}
        </button>
      </div>

      {uiMode === 'advanced' && (track || tracks.length > 0) && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onTogglePunchIn}
            disabled={(isRecording && punchInPhase === 'idle') || isLoopTakeRecording}
            title="先播放 A 点前 2 秒预滚，到达 A 点自动切入录音并在 B 点自动停止"
            className={`flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition active:scale-[0.99] disabled:opacity-40 ${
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
                : `A-B 局部补录 (${loopA.toFixed(1)}s - ${loopB.toFixed(1)}s)`}
          </button>

          {onToggleLoopTake && track && loopB > loopA + 0.5 && (
            <button
              type="button"
              onClick={onToggleLoopTake}
              disabled={(isRecording && !isLoopTakeRecording) || punchInPhase !== 'idle'}
              title="AB 区间循环连续录制多遍，每遍自动保存为独立 Take 轨并静音前轨"
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition active:scale-[0.99] disabled:opacity-40 ${
                isLoopTakeRecording
                  ? 'border-rose-500 bg-rose-500/25 text-rose-200 animate-pulse'
                  : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
              }`}
            >
              {isLoopTakeRecording ? '停止循环叠录' : '循环多遍叠录 (Loop Take)'}
            </button>
          )}
        </div>
      )}

      {isRecording && monitorEnabled && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-200">
          监听防串音提示：当前已开启软件耳返，请确认佩戴耳机录制，避免扬声器串音或啸叫。
        </div>
      )}

      {!isElder && (
        <div className="space-y-1.5 rounded-xl border border-[#283042] bg-[#0c0e14] p-2 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-0.5 text-[10px] font-medium text-slate-400">响度预设:</span>
              {LOUDNESS_PRESETS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={`${opt.label}：${opt.description}`}
                  onClick={() => handleSelectLoudnessPreset(opt.id)}
                  className={`rounded-lg px-2 py-0.5 text-[10px] font-medium transition ${
                    activeLoudnessPreset.id === opt.id
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'text-slate-400 border border-transparent hover:text-slate-200'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onCheckMixLoudness}
              disabled={(tracks.length === 0 && !track) || isCheckingLoudness}
              title="测算当前伴奏与多轨混音的积分响度 (LUFS) 与峰值电平"
              className="rounded-lg border border-sky-500/35 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 transition"
            >
              {isCheckingLoudness ? '测算中...' : '响度自检'}
            </button>
          </div>
          {onChangeHarpPocketMode && (
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-white/[0.06] pt-1.5">
              <div className="flex flex-wrap items-center gap-1">
                <span
                  className="mr-0.5 text-[10px] font-medium text-slate-400"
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
                    className={`rounded-lg px-2 py-0.5 text-[10px] font-medium transition ${
                      harpPocketMode === opt.id
                        ? 'border border-sky-500/45 bg-sky-500/20 text-sky-300'
                        : 'border border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                ))}
              </div>
              <span className="text-[10px] text-slate-500">
                {harpPocketMode === 'off' ? '原频响混音' : '已启用中频让位'}
              </span>
            </div>
          )}
          {loudnessReport && (
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-white/[0.06] pt-1 text-[10px]">
              <span className="font-mono text-slate-300">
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
                      : 'text-amber-300'
                }
              >
                {loudnessReport.hint}
              </span>
            </div>
          )}
          {lastExportLoudnessSummary && (
            <div className="border-t border-white/[0.06] pt-1 font-mono text-[10px] text-emerald-300">
              最近导出：{lastExportLoudnessSummary}
            </div>
          )}
        </div>
      )}

      {exportFormat === 'video' && !isElder && videoConfigSummary && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-[11px]">
          <span className="truncate font-mono text-slate-300">视频模板：{videoConfigSummary}</span>
          {onOpenVideoExportModal && (
            <button
              type="button"
              onClick={onOpenVideoExportModal}
              disabled={videoExportProgress !== null}
              className="shrink-0 rounded-lg border border-sky-500/35 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 transition"
            >
              预览 / 模板设置
            </button>
          )}
        </div>
      )}

      <div className="flex items-center gap-2">
        <div
          className={`flex flex-1 items-center rounded-xl border border-white/[0.08] bg-[#0c0e14] p-1 ${
            isElder ? 'text-xs' : 'text-[11px]'
          }`}
        >
          {exportOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeExportFormat(opt.id)}
              title={opt.id === 'video' ? '成品视频（支持 16:9 舞台与剪映叠加模板）' : undefined}
              className={`flex-1 rounded-lg font-semibold transition ${
                isElder ? 'py-2' : 'py-1.5'
              } ${
                exportFormat === opt.id
                  ? 'bg-sky-500/20 text-sky-300 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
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
          className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 font-bold active:scale-[0.98] transition disabled:opacity-40 disabled:shadow-none ${
            isElder ? 'py-3 text-sm' : 'py-2.5 text-xs'
          } ${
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
    </div>

    {isElder && lastExportLoudnessSummary && (
      <div className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300">
        ✓ 最近已导出成品 ({lastExportLoudnessSummary})
      </div>
    )}

    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#283042] pt-3">
      <div className="flex flex-1 min-w-[160px] items-center gap-2">
        <Volume2 className="h-3.5 w-3.5 text-slate-400" />
        <span className={`${isElder ? 'text-sm font-medium' : 'text-xs'} text-slate-400 whitespace-nowrap`}>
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
        <span className={`w-10 text-right font-mono ${isElder ? 'text-sm' : 'text-xs'} text-slate-400`}>
          {Math.round(backingVol * 100)}%
        </span>
      </div>

      {isElder ? (
        onOpenProjectHub && (
          <button
            type="button"
            onClick={onOpenProjectHub}
            className="inline-flex items-center gap-2 rounded-xl border border-sky-500/45 bg-sky-500/15 px-4 py-2.5 text-sm font-bold text-sky-200 hover:bg-sky-500/25 transition"
          >
            <Library className="h-4 w-4 shrink-0" />
            <span>
              {activeSongTitle ? `我的曲目库 · ${activeSongTitle.slice(0, 8)}` : '我的曲目库'}
            </span>
          </button>
        )
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {onOpenProjectHub && (
            <button
              type="button"
              onClick={onOpenProjectHub}
              title={activeSongTitle ? `当前曲目工作区：${activeSongTitle}` : '打开曲目与项目中心（按歌曲管理工程与 .harppack）'}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 transition"
            >
              <Library className="h-3.5 w-3.5" />
              <span>{activeSongTitle ? `曲目: ${activeSongTitle.slice(0, 8)}` : '曲目中心'}</span>
            </button>
          )}
          <button
            onClick={onOpenProject}
            className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#1b202c] px-2.5 py-1.5 text-xs text-slate-200 hover:border-slate-500 transition"
          >
            <FolderOpen className="h-3.5 w-3.5 text-sky-400" />
            {t.openProject}
          </button>
          <button
            onClick={onSaveProject}
            disabled={tracks.length === 0 && !track}
            className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#1b202c] px-2.5 py-1.5 text-xs text-slate-200 hover:border-sky-400 disabled:opacity-40 transition"
          >
            <Save className="h-3.5 w-3.5 text-emerald-400" />
            {t.saveProject}
          </button>
        </div>
      )}
    </div>
  </div>
  );
};
