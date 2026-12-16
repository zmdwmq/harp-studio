import React from 'react';
import { PitchMatchResult } from '../../core/harmonicaMap';
import { PracticeNoteDetail, TabNoteEvent, formatMappedHoleLabel } from '../../core/tabParser';
import { JianpuGlyph } from './JianpuGlyph';

interface FollowAlongNoteStreamProps {
  parsedNotes: TabNoteEvent[];
  activeNoteIdx: number;
  isPracticing: boolean;
  currentBeat: number;
  totalBeats: number;
  layoutView: 'strip' | 'multiline';
  theaterMode: boolean;
  notationMode: 'fixed' | 'movable';
  loopRange: { startIdx: number; endIdx: number } | null;
  match: PitchMatchResult | null;
  getNoteLiveStatus: (idx: number) => 'pending' | 'hit' | 'miss';
  notePillRefs: React.MutableRefObject<Record<number, HTMLDivElement | null>>;
  onClickNote: (note: TabNoteEvent, idx: number) => void;
  onClickMeasure?: (measureIndex: number) => void;
  reviewMap?: Record<number, PracticeNoteDetail> | null;
  reviewBpm?: number;
  showReviewOverlay?: boolean;
}

export const FollowAlongNoteStream: React.FC<FollowAlongNoteStreamProps> = ({
  parsedNotes,
  activeNoteIdx,
  isPracticing,
  currentBeat,
  totalBeats,
  layoutView,
  theaterMode,
  notationMode,
  loopRange,
  match,
  getNoteLiveStatus,
  notePillRefs,
  onClickNote,
  onClickMeasure,
  reviewMap,
  reviewBpm = 80,
  showReviewOverlay = false,
}) => (
  <>
    <div
      className={`flex items-stretch gap-2 scroll-smooth rounded-lg border border-hs-border bg-hs-bg ${
        layoutView === 'multiline' ? 'flex-wrap overflow-y-auto max-h-[360px]' : 'overflow-x-auto'
      } ${theaterMode ? 'p-5 py-8' : 'p-2.5'}`}
    >
      {parsedNotes.length === 0 ? (
        <span className="text-xs text-slate-500">暂无有效音符，请检查简谱语法</span>
      ) : (
        parsedNotes.map((note, idx) => {
          const isActive = idx === activeNoteIdx;
          const isPassed = isPracticing && currentBeat >= note.startBeat + note.durationBeats;
          const liveStatus = isPassed ? getNoteLiveStatus(idx) : 'pending';
          const showMeasureStart =
            idx === 0 || parsedNotes[idx - 1].measureIndex !== note.measureIndex;
          const fillPct = isActive
            ? Math.max(0, Math.min(100, ((currentBeat - note.startBeat) / note.durationBeats) * 100))
            : 0;
          const inLoopRange =
            loopRange !== null && idx >= loopRange.startIdx && idx <= loopRange.endIdx;
          const reviewDetail =
            !isPracticing && showReviewOverlay && reviewMap && !note.isRest
              ? reviewMap[idx] ?? null
              : null;
          const reviewTimingMs =
            reviewDetail && reviewDetail.timingOffsetBeats !== null
              ? Math.round((reviewDetail.timingOffsetBeats * 60000) / Math.max(30, reviewBpm))
              : null;
          const act = note.mapped?.action;
          const isSlide = act === 'slide_blow' || act === 'slide_draw';
          const colorClass = note.isRest
            ? isActive
              ? 'border-dashed border-amber-400 bg-hs-warn-soft text-amber-200 scale-105'
              : 'border-dashed border-hs-border-strong bg-hs-surface-2 text-hs-muted'
            : !note.mapped
              ? isActive
                ? 'bg-rose-500 text-white border-rose-300'
                : 'bg-rose-500/10 text-hs-danger-fg border-rose-500/30'
              : isSlide
                ? isActive
                  ? 'bg-teal-600 text-white border-teal-300 scale-105 shadow-[0_0_12px_rgba(20,184,166,0.5)]'
                  : 'bg-teal-500/15 text-teal-300 border-teal-500/45'
                : act === 'blow' || act === 'blow_bend'
                  ? isActive
                    ? 'bg-sky-600 text-white border-sky-300 scale-105 shadow-[0_0_12px_rgba(56,189,248,0.5)]'
                    : 'bg-hs-accent-soft text-hs-accent border-sky-500/30'
                  : act === 'draw_bend'
                    ? isActive
                      ? 'bg-purple-600 text-white border-purple-300 scale-105 shadow-[0_0_12px_rgba(168,85,247,0.5)]'
                      : 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                    : isActive
                      ? 'bg-orange-600 text-white border-orange-300 scale-105 shadow-[0_0_12px_rgba(249,115,22,0.5)]'
                      : 'bg-orange-500/15 text-orange-300 border-orange-500/30';

          return (
            <React.Fragment key={note.id}>
              {showMeasureStart && (
                <div
                  onClick={() => onClickMeasure?.(note.measureIndex)}
                  title={`点击框选第 ${note.measureIndex + 1} 小节（再点另一小节可扩展循环区间）`}
                  className={`flex shrink-0 flex-col items-center justify-between border-l-2 border-hs-border-strong pl-1.5 pr-0.5 text-[9px] font-mono text-hs-muted ${
                    onClickMeasure && !isPracticing ? 'cursor-pointer hover:text-hs-warn-fg' : ''
                  } ${
                    layoutView === 'multiline' &&
                    idx > 0 &&
                    note.measureIndex % 4 === 0
                      ? 'basis-full h-0 border-l-0 border-t border-hs-border pt-1 mt-1'
                      : ''
                  }`}
                >
                  <span>M{note.measureIndex + 1}</span>
                </div>
              )}
              <div
                ref={(el) => {
                  notePillRefs.current[idx] = el;
                }}
                onClick={() => onClickNote(note, idx)}
                title="点击任意两个音符可框选 A-B 循环练习区间"
                style={{
                  minWidth: `${Math.max(theaterMode ? 68 : 48, Math.round(note.durationBeats * (theaterMode ? 62 : 46)))}px`,
                }}
                className={`relative overflow-hidden flex shrink-0 cursor-pointer flex-col items-center justify-center rounded-lg border ${
                  theaterMode ? 'px-3 py-3' : 'px-2 py-1.5'
                } transition-all ${colorClass} ${isActive ? 'ring-2 ring-white/40' : ''} ${
                  isActive && isSlide ? 'hs-slide-shimmer' : ''
                } ${liveStatus === 'hit' ? 'hs-note-hit-pulse' : ''} ${
                  inLoopRange ? 'ring-2 ring-amber-400/70' : ''
                } ${isPassed ? 'opacity-50' : ''}`}
              >
                {isActive && (
                  <div
                    className="pointer-events-none absolute inset-y-0 left-0 bg-white/25"
                    style={{ width: `${fillPct}%` }}
                  />
                )}
                {isActive && isPracticing && !note.isRest && match && (
                  <span
                    className={`absolute left-1 top-0.5 z-10 rounded px-1 text-[8px] font-bold leading-tight ${
                      Math.abs(match.centsOffset) <= 20 && match.hole === note.mapped?.hole
                        ? 'bg-emerald-400/90 text-slate-950'
                        : match.centsOffset > 0
                          ? 'bg-amber-400/90 text-slate-950'
                          : 'bg-sky-400/90 text-slate-950'
                    }`}
                  >
                    {Math.abs(match.centsOffset) <= 20 && match.hole === note.mapped?.hole
                      ? '✓'
                      : match.centsOffset > 0
                        ? '▲'
                        : '▼'}
                  </span>
                )}
                {liveStatus !== 'pending' && (
                  <span
                    className={`absolute right-1 top-0.5 z-10 text-[9px] font-bold ${
                      liveStatus === 'hit' ? 'text-hs-good-fg' : 'text-rose-400'
                    }`}
                  >
                    {liveStatus === 'hit' ? '✓' : '✗'}
                  </span>
                )}
                <div className={`relative z-10 flex w-full flex-1 flex-col items-center justify-between ${theaterMode ? 'scale-125' : ''}`}>
                  <div className="mb-0.5 flex h-3.5 items-center justify-center">
                    {isSlide && (
                      <span className="rounded-full bg-teal-500 px-1.5 py-0 text-[8px] font-extrabold leading-tight text-white shadow-sm">
                        ⇥ 推杆
                      </span>
                    )}
                  </div>
                  {note.chord && (
                    <span className="mb-0.5 rounded bg-emerald-500/20 px-1 font-mono text-[9px] font-bold text-hs-good-fg">
                      {note.chord}
                    </span>
                  )}
                  <JianpuGlyph note={note} mode={notationMode} />
                  <span className="mt-1 font-mono text-[10px] font-semibold leading-none opacity-85">
                    {note.isRest
                      ? note.durationBeats >= 1
                        ? '换气 V'
                        : '休止'
                      : isSlide && note.mapped
                        ? `${note.mapped.holeLabel}${act === 'slide_blow' ? 'B' : 'D'}`
                        : formatMappedHoleLabel(note.mapped)}
                  </span>
                  {note.technique && (
                    <span className="mt-0.5 rounded bg-purple-500/20 px-1 text-[9px] font-medium text-purple-300">
                      {note.technique === 'vibrato'
                        ? '~ 震音'
                        : note.technique === 'gliss'
                          ? '↗ 滑音'
                          : `+${note.secondaryDegree ?? ''} 双音`}
                    </span>
                  )}
                  {note.lyric && (
                    <span className="mt-0.5 text-[10px] text-hs-sub">{note.lyric}</span>
                  )}
                  {reviewDetail && (
                    <div className="mt-1 flex flex-col items-center gap-0.5 border-t border-white/10 pt-1 font-mono text-[8px] leading-tight">
                      {reviewDetail.status === 'miss' ? (
                        <span className="rounded bg-rose-500/25 px-1 py-0.5 font-bold text-hs-danger-fg">
                          漏吹
                        </span>
                      ) : (
                        <>
                          <span
                            className={`rounded px-1 font-bold ${
                              Math.abs(reviewDetail.avgSignedCents) <= 12
                                ? 'bg-emerald-500/20 text-hs-good-fg'
                                : reviewDetail.avgSignedCents > 0
                                  ? 'bg-amber-500/20 text-hs-warn-fg'
                                  : 'bg-sky-500/20 text-hs-accent'
                            }`}
                          >
                            {Math.abs(reviewDetail.avgSignedCents) <= 12
                              ? '✓ 准音'
                              : `${reviewDetail.avgSignedCents > 0 ? '+' : ''}${Math.round(reviewDetail.avgSignedCents)}¢`}
                          </span>
                          {reviewTimingMs !== null && (
                            <span
                              className={`rounded px-1 ${
                                reviewTimingMs < -45
                                  ? 'bg-amber-500/20 text-amber-200'
                                  : reviewTimingMs > 85
                                    ? 'bg-purple-500/20 text-purple-200'
                                    : 'text-hs-good-fg/80'
                              }`}
                            >
                              {reviewTimingMs < -45
                                ? `早${Math.abs(reviewTimingMs)}ms`
                                : reviewTimingMs > 85
                                  ? `晚${reviewTimingMs}ms`
                                  : '准拍'}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </React.Fragment>
          );
        })
      )}
    </div>

    {theaterMode && (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-hs-border bg-hs-panel px-6 py-4">
        <div>
          <div className="text-xs text-hs-muted">当前目标孔位</div>
          <div className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-hs-accent">
            <span>
              {activeNoteIdx >= 0 && parsedNotes[activeNoteIdx]
                ? formatMappedHoleLabel(parsedNotes[activeNoteIdx].mapped)
                : '准备就绪'}
            </span>
            {activeNoteIdx >= 0 &&
              (parsedNotes[activeNoteIdx]?.mapped?.action === 'slide_blow' ||
                parsedNotes[activeNoteIdx]?.mapped?.action === 'slide_draw') && (
                <span className="rounded-full border border-teal-400/60 bg-teal-500/20 px-2.5 py-0.5 text-xs font-bold text-teal-300">
                  ⇥ 推杆按下
                </span>
              )}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-hs-muted">实时吹奏检测</div>
          <div className="mt-1 font-mono text-xl font-bold text-hs-good-fg">
            {match
              ? `${match.holeLabel}孔 · ${match.noteName} (${match.centsOffset >= 0 ? '+' : ''}${match.centsOffset}¢)`
              : '等待吹奏...'}
          </div>
        </div>
      </div>
    )}

    {totalBeats > 0 && (
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-hs-bg">
        <div
          className="h-full bg-emerald-400 transition-all duration-75"
          style={{
            width: `${Math.min(100, Math.round((currentBeat / totalBeats) * 100))}%`,
          }}
        />
      </div>
    )}
  </>
);
