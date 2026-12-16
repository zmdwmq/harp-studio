import React from 'react';
import { BookmarkPlus, Calculator, Compass, X } from 'lucide-react';
import { isTauriRuntime } from '../../adapters/platformAdapter';
import type { BackingPitchEngineStatus, BackingTrackInfo } from '../../audio/AudioEngine';
import {
  HARMONICA_POSITIONS,
  HarmonicaKey,
  HarmonicaType,
  SONG_KEYS,
} from '../../core/harmonicaMap';
import type { I18nDict } from '../../core/i18n';
import type { BackingSectionMarker } from '../../core/projectSerializer';
import { VOCAL_CUT_PRESETS } from '../../core/vocalCut';
import { useLicense } from '../../core/license';
import { Button, Card, Pill, ProBadge } from '../ui';

export interface WaveformMixDrawerProps {
  t: I18nDict;
  compact: boolean;
  showMixDrawer: boolean;
  showKeyHelper: boolean;
  onToggleKeyHelper: () => void;
  harpType: HarmonicaType;
  harpKey: HarmonicaKey;
  track: BackingTrackInfo | null;
  tempoRate: number;
  pitchSemitones: number;
  onTempoChange: (tempo: number) => void;
  onPitchChange: (semitones: number) => void;
  vocalCutStrength: number;
  onVocalCutChange?: (strength: number) => void;
  isBackingStereo: boolean;
  hqPitchEnabled: boolean;
  onToggleHqPitch?: (enabled: boolean) => void;
  backingEngineStatus: BackingPitchEngineStatus;
  showBeatGrid: boolean;
  onToggleBeatGrid?: (v: boolean) => void;
  snapLoopToBeat: boolean;
  onToggleSnapLoopToBeat?: (v: boolean) => void;
  onAlignMetronomeToGrid?: () => void;
  sectionMarkers: BackingSectionMarker[];
  onAddSectionMarker?: (marker: BackingSectionMarker) => void;
  onDeleteSectionMarker?: (id: string) => void;
  onApplySectionRange?: (startSec: number, endSec: number, label: string) => void;
  customMarkerLabel: string;
  onChangeCustomMarkerLabel: (label: string) => void;
  onCreateMarker: (label: string) => void;
  songKeyIdx: number;
  harpPosition: number;
  onApplyKeyConversion: (songIdx: number, pos: number) => void;
  convPreview: { semitones: number; targetKeyName: string };
  onOpenCircleOfFifths?: () => void;
  formatTime: (sec: number) => string;
}

export const WaveformMixDrawer: React.FC<WaveformMixDrawerProps> = ({
  t,
  compact,
  showMixDrawer,
  showKeyHelper,
  onToggleKeyHelper,
  harpType,
  harpKey,
  track,
  tempoRate,
  pitchSemitones,
  onTempoChange,
  onPitchChange,
  vocalCutStrength,
  onVocalCutChange,
  isBackingStereo,
  hqPitchEnabled,
  onToggleHqPitch,
  backingEngineStatus,
  showBeatGrid,
  onToggleBeatGrid,
  snapLoopToBeat,
  onToggleSnapLoopToBeat,
  onAlignMetronomeToGrid,
  sectionMarkers,
  onAddSectionMarker,
  onDeleteSectionMarker,
  onApplySectionRange,
  customMarkerLabel,
  onChangeCustomMarkerLabel,
  onCreateMarker,
  songKeyIdx,
  harpPosition,
  onApplyKeyConversion,
  convPreview,
  onOpenCircleOfFifths,
  formatTime,
}) => {
  const { isPro } = useLicense();
  return (
    <>
      {/* 进阶抽屉：移调变速 + 节拍网格 + 高音质引擎 + 消原唱 + 段落标签 */}
      {!compact && showMixDrawer && (
        <Card variant="inset" padding="sm" className="hs-fade-in mt-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-hs-sm text-hs-muted">
                  {t.pitchShift}
                  {!isPro && <ProBadge />}
                </span>
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={1}
                  value={pitchSemitones}
                  onChange={(e) => onPitchChange(Number(e.target.value))}
                  className="w-24"
                />
                <button
                  type="button"
                  onClick={() => onPitchChange(0)}
                  title="点击复位为 0 半音"
                  className={`w-14 text-left font-mono text-hs-sm transition duration-hs-fast ${
                    pitchSemitones === 0 ? 'text-hs-muted' : 'font-bold text-hs-accent hover:text-sky-200'
                  }`}
                >
                  {pitchSemitones > 0 ? `+${pitchSemitones}` : pitchSemitones} {t.semitoneUnit}
                </button>
              </div>

              <div className="h-3.5 w-px bg-hs-border" />

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-hs-sm text-hs-muted">
                  {t.tempoRate}
                  {!isPro && <ProBadge />}
                </span>
                <input
                  type="range"
                  min={0.5}
                  max={1.5}
                  step={0.05}
                  value={tempoRate}
                  onChange={(e) => onTempoChange(Number(e.target.value))}
                  className="w-24"
                />
                <button
                  type="button"
                  onClick={() => onTempoChange(1)}
                  title="点击复位为 1.00x 原速"
                  className={`w-12 text-left font-mono text-hs-sm transition duration-hs-fast ${
                    tempoRate === 1 ? 'text-hs-muted' : 'font-bold text-hs-accent hover:text-sky-200'
                  }`}
                >
                  {tempoRate.toFixed(2)}x
                </button>
              </div>
            </div>

            <Button
              type="button"
              size="xs"
              variant="secondary"
              active={showKeyHelper}
              onClick={onToggleKeyHelper}
              title="展开/收起伴奏调性与口琴把位换算助手"
              leftIcon={<Calculator className="h-3 w-3" />}
              className="text-hs-xs"
            >
              调性换算
            </Button>
          </div>

          {track?.beatGrid && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hs-border pt-2.5 text-hs-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-hs-accent">节拍网格 (Beat Grid):</span>
                <span className="font-mono text-hs-sub">
                  ~{track.beatGrid.bpm.toFixed(1)} BPM · 首拍 {track.beatGrid.firstBeatSec.toFixed(2)}s
                </span>
                <Pill variant="accent" size="2xs" mono>
                  置信 {Math.round(track.beatGrid.confidence * 100)}%
                </Pill>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {onToggleBeatGrid && (
                  <Button
                    type="button"
                    size="xs"
                    variant="secondary"
                    active={showBeatGrid}
                    onClick={() => onToggleBeatGrid(!showBeatGrid)}
                  >
                    拍点网格
                  </Button>
                )}
                {onToggleSnapLoopToBeat && (
                  <Button
                    type="button"
                    size="xs"
                    variant={snapLoopToBeat ? 'success' : 'secondary'}
                    onClick={() => onToggleSnapLoopToBeat(!snapLoopToBeat)}
                    title="开启后设 A / 设 B 自动吸附至最近伴奏拍点"
                  >
                    AB 按拍吸附
                  </Button>
                )}
                {onAlignMetronomeToGrid && (
                  <Button
                    type="button"
                    size="xs"
                    variant="success"
                    onClick={onAlignMetronomeToGrid}
                    title="按当前伴奏网格自动同步节拍器 BPM、第 1 拍相位以及动态简谱/半音阶跟吹速度"
                    className="font-semibold"
                  >
                    对齐节拍器 &amp; 跟吹
                  </Button>
                )}
              </div>
            </div>
          )}

          {onToggleHqPitch && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hs-border pt-2.5 text-hs-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-medium text-hs-sub">变调变速引擎:</span>
                <Button
                  type="button"
                  size="xs"
                  variant="secondary"
                  active={hqPitchEnabled && isTauriRuntime()}
                  onClick={() => onToggleHqPitch(true)}
                  disabled={!isTauriRuntime()}
                  title={
                    isTauriRuntime()
                      ? '拖动时先用实时引擎试听，停手后自动切入 Rust 相干相位声码器高音质版本，导出全程高音质'
                      : '高音质 Phase Vocoder 引擎仅在 Windows 桌面端可用'
                  }
                >
                  高音质引擎 (Phase Vocoder)
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant={!hqPitchEnabled || !isTauriRuntime() ? 'warning' : 'secondary'}
                  onClick={() => onToggleHqPitch(false)}
                  title="始终使用轻量实时 Worklet，便于 A/B 盲听对比"
                >
                  实时模式 (Worklet)
                </Button>
              </div>

              {(Math.abs(pitchSemitones) > 0.01 || Math.abs(tempoRate - 1) > 0.002) && (
                <Pill
                  variant={
                    backingEngineStatus === 'rendering'
                      ? 'warning'
                      : backingEngineStatus === 'ready'
                        ? 'success'
                        : backingEngineStatus === 'error'
                          ? 'danger'
                          : 'neutral'
                  }
                  size="2xs"
                  dot
                >
                  {backingEngineStatus === 'rendering'
                    ? '高音质渲染中…'
                    : backingEngineStatus === 'ready'
                      ? '高音质已就绪（播放与导出已启用）'
                      : backingEngineStatus === 'error'
                        ? '高音质异常，已回退实时'
                        : '实时模式'}
                </Pill>
              )}
            </div>
          )}

          {onVocalCutChange && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hs-border pt-2.5 text-hs-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-medium text-hs-sub">伴奏消原唱 (Mid-Side):</span>
                {VOCAL_CUT_PRESETS.map((opt) => {
                  const active = Math.abs(vocalCutStrength - opt.strength) < 0.04;
                  return (
                    <Button
                      key={opt.id}
                      type="button"
                      size="xs"
                      variant={active ? 'success' : 'secondary'}
                      disabled={!track || !isBackingStereo}
                      onClick={() => onVocalCutChange(opt.strength)}
                    >
                      {opt.label}
                    </Button>
                  );
                })}
                {track && !isBackingStereo && (
                  <span className="text-hs-2xs text-hs-warn-fg">单声道音频不支持中置消原唱</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={!track || !isBackingStereo}
                  value={vocalCutStrength}
                  onChange={(e) => onVocalCutChange(Number(e.target.value))}
                  title="衰减中置人声频段 (180Hz–5.5kHz)，保留低频鼓点贝斯与立体声伴奏（试听与导出同步生效）"
                  className="w-24 disabled:opacity-40"
                />
                <span className="min-w-[34px] text-right font-mono text-hs-2xs text-hs-sub">
                  {Math.round(vocalCutStrength * 100)}%
                </span>
              </div>
            </div>
          )}

          {track && onAddSectionMarker && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hs-border pt-2.5 text-hs-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-hs-warn-fg font-medium">
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  段落标签:
                </span>
                {sectionMarkers.length === 0 ? (
                  <span className="text-hs-muted">
                    设 A-B 区间或点右侧标签一键标记，点击可吸附循环
                  </span>
                ) : (
                  sectionMarkers.map((mk) => (
                    <span
                      key={mk.id}
                      className="inline-flex items-center gap-1 rounded-hs-control border border-amber-500/35 bg-amber-500/10 pl-2 pr-1 py-0.5 text-amber-200"
                    >
                      <button
                        type="button"
                        onClick={() => onApplySectionRange?.(mk.startSec, mk.endSec, mk.label)}
                        className="hover:text-white font-medium"
                        title="点击吸附 A-B 循环并跳转到该段落"
                      >
                        {mk.label} ({formatTime(mk.startSec)}–{formatTime(mk.endSec)})
                      </button>
                      {onDeleteSectionMarker && (
                        <button
                          type="button"
                          onClick={() => onDeleteSectionMarker(mk.id)}
                          className="rounded p-0.5 text-hs-muted hover:bg-rose-500/20 hover:text-hs-danger-fg"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      )}
                    </span>
                  ))
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {['前奏', '主歌', '副歌', '间奏', 'Solo'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onCreateMarker(preset)}
                    className="rounded-hs-control border border-hs-border bg-hs-panel px-1.5 py-0.5 text-hs-2xs text-hs-sub hover:border-amber-400 hover:text-amber-200 transition duration-hs-fast"
                  >
                    +{preset}
                  </button>
                ))}
                <input
                  type="text"
                  value={customMarkerLabel}
                  onChange={(e) => onChangeCustomMarkerLabel(e.target.value)}
                  placeholder="自定义..."
                  className="w-16 rounded-hs-control border border-hs-border bg-hs-panel px-1.5 py-0.5 text-hs-2xs text-hs-text outline-none focus:border-amber-400"
                />
                <Button
                  type="button"
                  size="xs"
                  variant="warning"
                  onClick={() => onCreateMarker(customMarkerLabel || '段落')}
                  className="font-semibold"
                >
                  标记
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* 初学者调性换算助手（高级模式按需展开） */}
      {!compact && showKeyHelper && (
        <Card
          variant="inset"
          padding="none"
          className="mt-3 flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-hs-sm"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Calculator className="h-3.5 w-3.5 text-sky-400" />
            <span className="text-hs-muted">{t.keyConvTitle}</span>
            <select
              value={songKeyIdx}
              onChange={(e) => onApplyKeyConversion(Number(e.target.value), harpPosition)}
              className="rounded-hs-control border border-hs-border bg-hs-panel px-2 py-0.5 text-hs-sm text-hs-text"
            >
              {SONG_KEYS.map((k) => (
                <option key={k.index} value={k.index}>
                  {k.name}
                </option>
              ))}
            </select>

            {harpType === 'diatonic10' && (
              <select
                value={harpPosition}
                onChange={(e) => onApplyKeyConversion(songKeyIdx, Number(e.target.value))}
                className="rounded-hs-control border border-hs-border bg-hs-panel px-2 py-0.5 text-hs-sm text-hs-text"
              >
                {HARMONICA_POSITIONS.map((p) => (
                  <option key={p.pos} value={p.pos}>
                    {p.label}
                  </option>
                ))}
              </select>
            )}

            <Button
              size="xs"
              variant="accent-soft"
              onClick={() => onApplyKeyConversion(songKeyIdx, harpPosition)}
              className="text-hs-xs font-semibold"
            >
              {t.matchHarpKey} {harpKey} {t.harpKeySuffix}
            </Button>

            {harpType === 'diatonic10' && onOpenCircleOfFifths && (
              <Button
                size="xs"
                variant="secondary"
                onClick={onOpenCircleOfFifths}
                leftIcon={<Compass className="h-3 w-3" />}
                className="text-hs-xs"
              >
                5th
              </Button>
            )}
          </div>

          <span className="font-mono text-hs-xs text-hs-muted">
            {t.suggestedShift}{' '}
            <strong className="text-emerald-400">
              {convPreview.semitones > 0 ? `+${convPreview.semitones}` : convPreview.semitones}{' '}
              {t.semitoneUnit}
            </strong>
            （{t.targetKeyPrefix} {convPreview.targetKeyName}）
          </span>
        </Card>
      )}
    </>
  );
};
