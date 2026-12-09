import React from 'react';
import { PracticeReport } from '../../core/tabParser';

export interface FollowAlongReviewBarProps {
  isPracticing: boolean;
  loopEnabled: boolean;
  autoRampBpm: boolean;
  livePracticeBpm: number;
  rampStreak: number;
  lastReviewReport: PracticeReport | null;
  showReviewOverlay: boolean;
  onToggleReviewOverlay: () => void;
  onShowReport: () => void;
  onClearReview: () => void;
}

export const FollowAlongReviewBar: React.FC<FollowAlongReviewBarProps> = ({
  isPracticing,
  loopEnabled,
  autoRampBpm,
  livePracticeBpm,
  rampStreak,
  lastReviewReport,
  showReviewOverlay,
  onToggleReviewOverlay,
  onShowReport,
  onClearReview,
}) => {
  const showRamp = isPracticing && loopEnabled && autoRampBpm;
  const showReview = !isPracticing && lastReviewReport !== null;
  if (!showRamp && !showReview) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#283042] bg-[#0c0e14]/90 px-3 py-1.5 text-[11px]">
      {showRamp ? (
        <div className="flex items-center gap-2 text-amber-300">
          <span className="font-semibold">自动提速中</span>
          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono">
            {livePracticeBpm} BPM
          </span>
          <span className="text-slate-300">
            达标连胜（≥90分）：<strong className="text-emerald-300">{rampStreak}/2</strong>
          </span>
        </div>
      ) : lastReviewReport ? (
        <>
          <div className="flex flex-wrap items-center gap-2 text-slate-300">
            <span className="font-semibold text-sky-300">上次跟吹复盘</span>
            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-sky-300">
              {lastReviewReport.totalScore} 分 ({lastReviewReport.grade})
            </span>
            <span className="text-slate-400">
              命中 {lastReviewReport.hitRatePct}% · 均偏 ±{lastReviewReport.avgAbsCents}¢ · 抢拍/拖拍与音分已叠加在音符下方
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleReviewOverlay}
              className={`rounded border px-2 py-0.5 text-[10px] transition ${
                showReviewOverlay
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                  : 'border-[#283042] bg-[#141821] text-slate-400'
              }`}
            >
              {showReviewOverlay ? '隐藏叠加' : '显示叠加'}
            </button>
            <button
              type="button"
              onClick={onShowReport}
              className="rounded border border-[#283042] bg-[#141821] px-2 py-0.5 text-[10px] text-slate-300 hover:border-sky-400 hover:text-sky-300 transition"
            >
              成绩单
            </button>
            <button
              type="button"
              onClick={onClearReview}
              className="rounded border border-[#283042] bg-[#141821] px-2 py-0.5 text-[10px] text-slate-400 hover:border-rose-400 hover:text-rose-300 transition"
            >
              清除
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
};
