import React from 'react';
import { Star } from 'lucide-react';
import { computeSongMasteryStars, getNextStarRequirement } from '../../core/practiceStats';

interface MasteryStarsBadgeProps {
  bestScore?: number;
  playCount?: number;
  compact?: boolean;
}

export const MasteryStarsBadge: React.FC<MasteryStarsBadgeProps> = ({
  bestScore = 0,
  playCount = 0,
  compact = false,
}) => {
  const stars = computeSongMasteryStars(bestScore, playCount);
  const req = getNextStarRequirement(bestScore, playCount);
  const tooltip =
    playCount > 0
      ? `最佳 ${bestScore}% · 完成 ${playCount} 次 · ${req.hint}`
      : '尚未完成跟吹 · 完成 ≥1 次且得分 ≥60% 获 1★';

  return (
    <span
      title={tooltip}
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-hs-pill border px-1.5 py-0.5 text-hs-2xs ${
        stars === 3
          ? 'border-amber-400/50 bg-hs-warn-soft text-hs-warn-fg'
          : stars > 0
            ? 'border-hs-border bg-hs-card text-hs-warn-fg'
            : 'border-hs-border bg-hs-card text-hs-muted'
      }`}
    >
      {[1, 2, 3].map((idx) => (
        <Star
          key={idx}
          className={`${compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} ${
            idx <= stars ? 'fill-amber-400 text-amber-400' : 'text-hs-muted opacity-40'
          }`}
        />
      ))}
    </span>
  );
};
