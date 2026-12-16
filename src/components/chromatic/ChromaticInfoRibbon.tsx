import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { ChromaticFingeringStrategy, ChromaticPatternId, ChromaticRangeMode } from '../../core/chromaticScales';

export interface ChromaticInfoRibbonProps {
  totalNotes: number;
  slideCount: number;
  slideRatio: number;
  breathReversals: number;
  breathReversalCount: number;
  fingeringStrategy: ChromaticFingeringStrategy;
  isPracticing: boolean;
  activeCustomLick: string | null;
  countInLeft: number;
  hasCurrentNote: boolean;
  stepIdx: number;
  progressPct: number;
  patternId: ChromaticPatternId;
  activeChordLabel: string;
  slideDiagnostic: 'missing_slide' | 'extra_slide' | null;
  waitForNote: boolean;
  lastRhythmFeedback: { onBeat: boolean; label: string } | null;
  rhythmSummary: { onBeatRate: number; avgDelayMs: number } | null;
  pitchBiasReport: { slideAvgCents: number | null; naturalAvgCents: number | null } | null;
  streamLayout: 'strip' | 'wrap';
  showSettings: boolean;
  rangeMode: ChromaticRangeMode;
  notationMode: 'movable' | 'fixed' | 'note';
  bpm: number;
  backingMode: 'off' | 'drone' | 'jazz';
  onSmoothBreath: () => void;
  onClearCustomLick: () => void;
  onToggleStreamLayout: () => void;
  onToggleSettings: () => void;
}

export const ChromaticInfoRibbon: React.FC<ChromaticInfoRibbonProps> = ({
  totalNotes,
  slideCount,
  slideRatio,
  breathReversals,
  breathReversalCount,
  fingeringStrategy,
  isPracticing,
  activeCustomLick,
  countInLeft,
  hasCurrentNote,
  stepIdx,
  progressPct,
  patternId,
  activeChordLabel,
  slideDiagnostic,
  waitForNote,
  lastRhythmFeedback,
  rhythmSummary,
  pitchBiasReport,
  streamLayout,
  showSettings,
  rangeMode,
  notationMode,
  bpm,
  backingMode,
  onSmoothBreath,
  onClearCustomLick,
  onToggleStreamLayout,
  onToggleSettings,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-hs-control border border-hs-border bg-hs-bg px-3 py-1.5 text-hs-2xs">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-hs-muted">
          共 <strong className="font-mono text-hs-text">{totalNotes}</strong> 音
        </span>
        <span className="inline-flex items-center gap-1 text-teal-300">
          <span className="h-2 w-2 rounded-full bg-teal-400" />
          推杆音 <strong>{slideCount}</strong> 个 ({slideRatio}%)
        </span>
        <span
          className="text-hs-muted"
          title={
            breathReversalCount > 0
              ? `存在 ${breathReversalCount} 处连续吹吸反转卡点，可尝试开启「顺滑换气」或点击卡片切换同音异孔`
              : '当前吹吸流向较顺畅'
          }
        >
          吹吸反转{' '}
          <strong className={breathReversalCount > 0 ? 'text-hs-warn-fg' : 'text-hs-text'}>
            {breathReversals}
          </strong>{' '}
          次
        </span>
        {breathReversalCount > 0 && fingeringStrategy === 'standard' && !isPracticing && (
          <button
            type="button"
            onClick={onSmoothBreath}
            className="rounded border border-amber-500/40 bg-hs-warn-soft px-1.5 py-0.5 text-[10px] font-medium text-hs-warn-fg hover:bg-amber-500/25 transition"
          >
            一键顺滑指法
          </button>
        )}
        {activeCustomLick !== null && (
          <button
            type="button"
            disabled={isPracticing}
            onClick={onClearCustomLick}
            className="rounded border border-sky-500/40 bg-hs-accent-soft px-2 py-0.5 text-[10px] font-medium text-hs-accent hover:bg-sky-500/25 disabled:opacity-50"
          >
            乐句练习中 · 点此退回音阶
          </button>
        )}
        {isPracticing && countInLeft > 0 && (
          <span className="animate-pulse rounded-full border border-amber-400/60 bg-amber-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-200">
            预备拍 {countInLeft}
          </span>
        )}
        {isPracticing && countInLeft === 0 && hasCurrentNote && (
          <span className="font-mono text-hs-accent">
            当前第 {stepIdx + 1}/{totalNotes} 音 ({progressPct}%)
          </span>
        )}
        {(patternId === 'ii_v_i' || patternId === 'ii_v_i_guide') && (
          <span className="rounded-full border border-violet-500/35 bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-violet-300">
            当前和弦 {activeChordLabel}
          </span>
        )}
        {isPracticing && slideDiagnostic && (
          <span className="animate-pulse rounded-full border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-hs-danger-fg">
            {slideDiagnostic === 'missing_slide' ? '⚠ 漏按推杆！请按下推键' : '⚠ 推杆未松！请松开推键'}
          </span>
        )}
        {isPracticing && !waitForNote && lastRhythmFeedback && (
          <span
            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
              lastRhythmFeedback.onBeat
                ? 'border-emerald-500/40 bg-hs-good-soft text-hs-good-fg'
                : 'border-amber-500/40 bg-hs-warn-soft text-hs-warn-fg'
            }`}
          >
            {lastRhythmFeedback.label}
          </span>
        )}
        {!isPracticing && rhythmSummary && (
          <span className="rounded-full border border-sky-500/35 bg-hs-accent-soft px-2 py-0.5 font-mono text-[10px] text-hs-accent">
            节奏准点率 {rhythmSummary.onBeatRate}% · 均值 +{rhythmSummary.avgDelayMs}ms
          </span>
        )}
        {!isPracticing && pitchBiasReport && pitchBiasReport.slideAvgCents !== null && (
          <span
            className="rounded-full border border-teal-500/35 bg-teal-500/15 px-2 py-0.5 font-mono text-[10px] text-teal-300"
            title="对比按推杆与自然孔的音分偏差，可判断按推键时是否漏气偏低"
          >
            推杆音准均值 {pitchBiasReport.slideAvgCents >= 0 ? '+' : ''}
            {pitchBiasReport.slideAvgCents}¢
            {pitchBiasReport.naturalAvgCents !== null
              ? ` (自然 ${pitchBiasReport.naturalAvgCents >= 0 ? '+' : ''}${pitchBiasReport.naturalAvgCents}¢)`
              : ''}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleStreamLayout}
          title="切换音符卡片流布局：单行滚动 / 多行平铺"
          className="rounded-hs-control border border-hs-border bg-hs-card px-2 py-0.5 text-[10px] text-hs-sub hover:border-sky-400/50 hover:text-hs-accent transition"
        >
          {streamLayout === 'wrap' ? '多行平铺' : '单行滚动'}
        </button>

        <button
          type="button"
          onClick={onToggleSettings}
          className="inline-flex items-center gap-1.5 rounded-hs-control border border-hs-border bg-hs-card px-2 py-0.5 text-[10px] text-hs-sub hover:border-sky-400/50 hover:text-hs-accent transition"
          title="点击展开/收起练习设置"
        >
          <span>
            {rangeMode === 'low_oct'
              ? '倍低音'
              : rangeMode === '1oct'
                ? '1八度'
                : rangeMode === '2oct'
                  ? '2八度'
                  : '全音域'}
            {' · '}
            {notationMode === 'movable' ? '首调' : notationMode === 'fixed' ? '固定调' : '音名'}
            {' · '}
            {fingeringStrategy === 'standard' ? '标准指法' : '顺滑换气'}
            {' · '}
            {waitForNote ? '卡点等音' : `${bpm} BPM`}
            {backingMode !== 'off'
              ? ` · ${backingMode === 'jazz' ? 'Jazz' : '底音'}:${activeChordLabel}`
              : ''}
          </span>
          {showSettings ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      </div>
    </div>
  );
};
