import React from 'react';
import { PracticeReport } from '../../core/tabParser';
import type { PracticePbRecord } from './followAlongStorage';
import { MasteryStarsBadge } from './MasteryStarsBadge';

export interface FollowAlongReviewBarProps {
  isPracticing: boolean;
  loopEnabled: boolean;
  autoRampBpm: boolean;
  livePracticeBpm: number;
  rampStreak: number;
  lastReviewReport: PracticeReport | null;
  currentSongPb?: PracticePbRecord | null;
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
  currentSongPb,
  showReviewOverlay,
  onToggleReviewOverlay,
  onShowReport,
  onClearReview,
}) => {
  const showRamp = isPracticing && loopEnabled && autoRampBpm;
  const showReview = !isPracticing && lastReviewReport !== null;
  if (!showRamp && !showReview) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-hs-control border border-hs-border bg-hs-bg px-3 py-1.5 text-hs-xs">
      {showRamp ? (
        <div className="flex items-center gap-2 text-hs-warn-fg">
          <span className="font-semibold">自动提速中</span>
          <span className="rounded bg-hs-warn-soft px-1.5 py-0.5 font-mono">
            {livePracticeBpm} BPM
          </span>
          <span className="text-hs-sub">
            达标连胜（≥90分）：<strong className="text-hs-good-fg">{rampStreak}/2</strong>
          </span>
        </div>
      ) : lastReviewReport ? (
        <>
          <div className="flex flex-wrap items-center gap-2 text-hs-sub">
            <span className="font-semibold text-hs-accent">上次跟吹复盘</span>
            <span className="rounded bg-hs-accent-soft px-1.5 py-0.5 font-mono text-hs-accent">
              {lastReviewReport.totalScore} 分 ({lastReviewReport.grade})
            </span>
            {currentSongPb && (
              <MasteryStarsBadge
                bestScore={currentSongPb.bestScore}
                playCount={currentSongPb.playCount}
                compact
              />
            )}
            <span className="text-hs-muted">
              命中 {lastReviewReport.hitRatePct}% · 均偏 ±{lastReviewReport.avgAbsCents}¢ · 抢拍/拖拍与音分已叠加在音符下方
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleReviewOverlay}
              className={`rounded border px-2 py-0.5 text-hs-2xs transition ${
                showReviewOverlay
                  ? 'border-sky-500/40 bg-hs-accent-soft text-hs-accent'
                  : 'border-hs-border bg-hs-card text-hs-muted'
              }`}
            >
              {showReviewOverlay ? '隐藏叠加' : '显示叠加'}
            </button>
            <button
              type="button"
              onClick={onShowReport}
              className="rounded border border-hs-border bg-hs-card px-2 py-0.5 text-hs-2xs text-hs-sub hover:border-sky-400 hover:text-hs-accent transition"
            >
              成绩单
            </button>
            <button
              type="button"
              onClick={onClearReview}
              className="rounded border border-hs-border bg-hs-card px-2 py-0.5 text-hs-2xs text-hs-muted hover:border-rose-400 hover:text-hs-danger-fg transition"
            >
              清除
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
};
