import React from 'react';
import { Award, RotateCcw, Trophy, X } from 'lucide-react';
import { BreathAction, HarmonicaKey, midiToJianpuParts } from '../../core/harmonicaMap';
import {
  ChromaticPatternId,
  ChromaticScaleNote,
  MarathonKeyResult,
  getChromaticChordForStep,
} from '../../core/chromaticScales';

export interface SlideMistakeItem {
  stepIdx: number;
  noteName: string;
  holeDisplay: string;
  type: 'missing_slide' | 'extra_slide';
  count: number;
}

interface ChromaticNoteStreamProps {
  notes: ChromaticScaleNote[];
  isPracticing: boolean;
  stepIdx: number;
  notationMode: 'movable' | 'fixed' | 'note';
  selectedKeyId: string;
  patternId: ChromaticPatternId;
  activeChordLabel: string;
  noteCardRefs: React.MutableRefObject<Record<number, HTMLButtonElement | null>>;
  fingeringOverrides: Record<number, { hole: number; action: BreathAction }>;
  onSelectFingering: (stepIdx: number, hole: number, action: BreathAction) => void;
  onResetFingerings: () => void;
  slideMistakes: SlideMistakeItem[];
  breathReversalIndices?: number[];
  streamLayout?: 'strip' | 'wrap';
  onPreviewNote: (midi: number) => void;
}

export const ChromaticNoteStream: React.FC<ChromaticNoteStreamProps> = ({
  notes,
  isPracticing,
  stepIdx,
  notationMode,
  selectedKeyId,
  patternId,
  activeChordLabel,
  noteCardRefs,
  fingeringOverrides,
  onSelectFingering,
  onResetFingerings,
  slideMistakes,
  breathReversalIndices = [],
  streamLayout = 'strip',
  onPreviewNote,
}) => {
  const reversalSet = React.useMemo(() => new Set(breathReversalIndices), [breathReversalIndices]);
  const [inspectIdx, setInspectIdx] = React.useState<number | null>(null);
  const inspectedNote =
    inspectIdx !== null && !isPracticing ? notes[inspectIdx] : undefined;
  const hasAnyOverride = Object.keys(fingeringOverrides).length > 0;

  return (
    <div className="space-y-2">
      <div
        className={`flex items-center gap-1.5 rounded-xl border border-[#283042] bg-[#0c0e14] p-3 ${
          streamLayout === 'wrap' ? 'flex-wrap' : 'overflow-x-auto scroll-smooth'
        }`}
      >
        {notes.map((n, idx) => {
          const isActive = isPracticing && idx === stepIdx;
          const isDone = isPracticing && idx < stepIdx;
          const isDraw = n.action === 'draw' || n.action === 'slide_draw';
          const effectiveKey = n.segmentKeyId || selectedKeyId;
          const jianpu =
            notationMode === 'note'
              ? null
              : midiToJianpuParts(
                  n.midi,
                  notationMode === 'fixed' ? 'C' : (effectiveKey as HarmonicaKey),
                  'chromatic12'
                );
          const upperDots =
            jianpu && jianpu.octaveDiff > 0 ? '·'.repeat(Math.min(2, jianpu.octaveDiff)) : '';
          const lowerDots =
            jianpu && jianpu.octaveDiff < 0 ? '·'.repeat(Math.min(2, -jianpu.octaveDiff)) : '';

          const showChordMarker =
            (patternId === 'ii_v_i' || patternId === 'ii_v_i_guide') &&
            (idx === 0 || idx === 4 || idx === 8);
          const chordMarkerLabel = showChordMarker
            ? getChromaticChordForStep(selectedKeyId, patternId, idx).label
            : null;

          const showModulationMarker =
            patternId === 'modulation_sprint' &&
            Boolean(n.segmentKeyId) &&
            (idx === 0 || notes[idx - 1]?.segmentKeyId !== n.segmentKeyId);

          const prevUsesSlide = idx > 0 && notes[idx - 1]?.usesSlide;
          const nextUsesSlide = idx + 1 < notes.length && notes[idx + 1]?.usesSlide;
          const isOverridden = Boolean(fingeringOverrides[idx]);
          const isInspected = !isPracticing && inspectIdx === idx;

          return (
            <React.Fragment key={`${n.index}-${n.midi}`}>
              {chordMarkerLabel && (
                <div
                  className={`flex h-[76px] shrink-0 flex-col items-center justify-center rounded-lg border px-1.5 font-mono text-[10px] font-bold ${
                    activeChordLabel === chordMarkerLabel && isPracticing
                      ? 'border-violet-400/60 bg-violet-500/20 text-violet-200'
                      : 'border-violet-500/25 bg-violet-500/10 text-violet-300/80'
                  }`}
                  title={`和弦切换：${chordMarkerLabel}`}
                >
                  <span>{chordMarkerLabel}</span>
                  <span className="mt-0.5 text-[8px] font-normal text-violet-300/70">
                    {idx === 0 ? 'ii7' : idx === 4 ? 'V7' : 'Imaj7'}
                  </span>
                </div>
              )}
              {showModulationMarker && n.segmentKeyId && (
                <div
                  className="flex h-[76px] shrink-0 flex-col items-center justify-center rounded-lg border border-cyan-500/35 bg-cyan-500/15 px-1.5 font-mono text-[10px] font-bold text-cyan-200"
                  title={`转调至 ${n.segmentKeyId} 调`}
                >
                  <span>{n.segmentKeyId}</span>
                  <span className="mt-0.5 text-[8px] font-normal text-cyan-300/80">转调</span>
                </div>
              )}
              <button
                ref={(el) => {
                  noteCardRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => {
                  onPreviewNote(n.midi);
                  if (!isPracticing && n.enharmonicOptions && n.enharmonicOptions.length > 1) {
                    setInspectIdx((cur) => (cur === idx ? null : idx));
                  } else {
                    setInspectIdx(null);
                  }
                }}
                title={`${n.noteName} · ${n.holeLabel}${isDraw ? 'D' : 'B'}${n.usesSlide ? '（推杆）' : ''}${n.enharmonicAlt ? `（${n.enharmonicAlt}，点击可切换指法）` : ''}（点击试听）`}
                className={`relative flex h-[76px] w-[54px] shrink-0 flex-col items-center justify-between rounded-lg border px-1 py-1.5 active:scale-95 transition ${
                  isActive
                    ? `scale-105 border-teal-400 bg-teal-500/25 text-slate-100 ring-2 ring-teal-400/50 shadow-[0_0_16px_rgba(20,184,166,0.45)] ${
                        n.usesSlide ? 'hs-slide-shimmer' : ''
                      }`
                    : isInspected
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/50'
                      : isDone
                        ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300 opacity-75'
                        : n.usesSlide
                          ? 'border-teal-500/50 bg-teal-500/15 text-teal-300 hover:border-teal-400'
                          : isDraw
                            ? 'border-orange-500/45 bg-orange-500/15 text-orange-300 hover:border-orange-400'
                            : 'border-sky-500/45 bg-sky-500/15 text-sky-300 hover:border-sky-400'
                }`}
              >
                <div className="relative flex h-3.5 w-full items-center justify-center">
                  {streamLayout === 'strip' && n.usesSlide && prevUsesSlide && (
                    <span className="absolute -left-2.5 top-1/2 h-[2px] w-3 -translate-y-1/2 bg-teal-400/80" />
                  )}
                  {n.usesSlide && (
                    <span className="relative z-10 rounded-full bg-teal-500 px-1.5 py-0 text-[8px] font-extrabold leading-tight text-white shadow-sm">
                      Slide
                    </span>
                  )}
                  {streamLayout === 'strip' && n.usesSlide && nextUsesSlide && (
                    <span className="absolute -right-2.5 top-1/2 h-[2px] w-3 -translate-y-1/2 bg-teal-400/80" />
                  )}
                </div>

                {n.enharmonicAlt && !isDone && (
                  <span
                    title={isOverridden ? '已自定义指法' : n.enharmonicAlt}
                    className={`absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full ${
                      isOverridden ? 'bg-sky-400' : 'bg-amber-400/80'
                    }`}
                  />
                )}

                {jianpu ? (
                  <div className="flex flex-col items-center leading-none">
                    <span className="h-1.5 text-[9px] font-black leading-none">{upperDots}</span>
                    <span className="font-mono text-sm font-extrabold leading-tight">{jianpu.label}</span>
                    <span className="h-1.5 text-[9px] font-black leading-none">{lowerDots}</span>
                  </div>
                ) : (
                  <span className="font-mono text-xs font-extrabold">{n.noteName}</span>
                )}

                <span className="font-mono text-[10px] font-bold leading-none">
                  {n.holeLabel}
                  {isDraw ? 'D' : 'B'}
                </span>
                {jianpu && (
                  <span className="font-mono text-[8px] leading-none text-slate-400">{n.noteName}</span>
                )}
                {isDone && <Award className="absolute right-1 top-1 h-2.5 w-2.5 text-emerald-400" />}
                {!isDone && reversalSet.has(idx) && (
                  <span
                    className="absolute bottom-0.5 right-1 text-[8px] font-bold text-amber-400/90"
                    title="连续吹吸反转卡点，可尝试顺滑换气或切换同音异孔"
                  >
                    ⇄
                  </span>
                )}
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* 同音异孔单步指法切换条 */}
      {inspectedNote && inspectedNote.enharmonicOptions && inspectedNote.enharmonicOptions.length > 1 && (
        <div className="hs-fade-in flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-amber-200">
              第 {inspectedNote.index + 1} 音 ({inspectedNote.noteName}) 同音异孔选择：
            </span>
            {inspectedNote.enharmonicOptions.map((opt) => {
              const selected =
                inspectedNote.hole === opt.hole && inspectedNote.action === opt.action;
              return (
                <button
                  key={`${opt.hole}-${opt.action}`}
                  type="button"
                  onClick={() => onSelectFingering(inspectedNote.index, opt.hole, opt.action)}
                  className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                    selected
                      ? 'border-teal-400 bg-teal-500/25 text-teal-200'
                      : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-amber-400/60'
                  }`}
                >
                  {opt.holeLabel}孔{opt.actionLabel}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5">
            {hasAnyOverride && (
              <button
                type="button"
                onClick={onResetFingerings}
                className="inline-flex items-center gap-1 rounded border border-[#283042] bg-[#0c0e14] px-2 py-0.5 text-[10px] text-slate-300 hover:text-amber-300"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                恢复默认指法
              </button>
            )}
            <button
              type="button"
              onClick={() => setInspectIdx(null)}
              className="rounded p-0.5 text-slate-400 hover:text-slate-200"
              title="关闭"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 本次推杆易错音符复盘 */}
      {!isPracticing && slideMistakes.length > 0 && (
        <div className="hs-fade-in flex flex-wrap items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-[11px] text-rose-200">
          <span className="font-semibold">推杆错题复盘：</span>
          {slideMistakes.slice(0, 6).map((m) => (
            <button
              key={`${m.stepIdx}-${m.type}`}
              type="button"
              onClick={() => {
                const target = notes[m.stepIdx];
                if (target) onPreviewNote(target.midi);
              }}
              className="rounded-md border border-rose-400/40 bg-[#0c0e14]/80 px-2 py-0.5 font-mono text-[10px] hover:border-rose-300"
              title="点击试听该音高"
            >
              #{m.stepIdx + 1} {m.noteName}({m.holeDisplay}) ·{' '}
              {m.type === 'missing_slide' ? '漏按推杆' : '未松推杆'} ×{m.count}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const ChromaticMarathonReportCard: React.FC<{
  report: MarathonKeyResult[];
  onClose: () => void;
}> = ({ report, onClose }) => {
  const totalTime = report.reduce((s, r) => s + r.durationSec, 0);
  const avgAcc = Math.round(report.reduce((s, r) => s + r.accuracy, 0) / report.length);
  const avgSlide = Math.round(report.reduce((s, r) => s + r.slideAccuracy, 0) / report.length);

  return (
    <div className="hs-fade-in rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
          <Trophy className="h-4 w-4 text-amber-400" />
          <span>12 调马拉松通关成绩单</span>
          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px]">
            均分 {avgAcc}% · 推杆 {avgSlide}% · 总耗时 {totalTime.toFixed(1)}s
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-slate-200"
          title="收起成绩单"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-12">
        {report.map((r) => (
          <div
            key={r.keyId}
            className={`flex flex-col items-center rounded-lg border px-1.5 py-1.5 font-mono text-[10px] ${
              r.accuracy >= 90
                ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                : r.accuracy >= 75
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                  : 'border-amber-500/45 bg-amber-500/15 text-amber-300'
            }`}
          >
            <span className="font-bold">{r.keyId}</span>
            <span>{r.accuracy}%</span>
            <span className="text-[9px] opacity-80">{r.durationSec.toFixed(0)}s</span>
          </div>
        ))}
      </div>
    </div>
  );
};
