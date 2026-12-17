import React from 'react';
import { BookOpenCheck, ChevronRight, GraduationCap } from 'lucide-react';
import type { CurriculumDayLesson } from '../../core/gradedCurriculum';
import type { UiExperienceMode } from '../../core/experienceMode';
import { Button } from '../ui';

export interface GuidedCurriculumBannerProps {
  experienceMode?: UiExperienceMode;
  recommendedLesson: CurriculumDayLesson;
  completedCount: number;
  totalCount: number;
  allCompleted: boolean;
  activeDay: number | null;
  onStartLesson: (lesson: CurriculumDayLesson) => void;
  onOpenCurriculum: () => void;
}

export const GuidedCurriculumBanner: React.FC<GuidedCurriculumBannerProps> = ({
  experienceMode = 'studio',
  recommendedLesson,
  completedCount,
  totalCount,
  allCompleted,
  activeDay,
  onStartLesson,
  onOpenCurriculum,
}) => {
  const pct = totalCount > 0 ? Math.min(100, Math.round((completedCount / totalCount) * 100)) : 0;
  const isGuided = experienceMode === 'guided';
  const isPlayingRecommended = activeDay === recommendedLesson.day;

  if (!isGuided) {
    return (
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-hs-control border border-emerald-500/25 bg-emerald-500/5 px-3 py-1.5 text-hs-xs">
        <div className="flex min-w-0 items-center gap-2">
          <GraduationCap className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span className="font-semibold text-hs-good-fg">
            30 天路径 {completedCount}/{totalCount}
          </span>
          <span className="truncate text-hs-sub">
            {allCompleted
              ? '已全部通关 · 可随时复习任意课'
              : `推荐：${recommendedLesson.title}`}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {!isPlayingRecommended && (
            <Button
              type="button"
              size="xs"
              variant="subtle"
              onClick={() => onStartLesson(recommendedLesson)}
              rightIcon={<ChevronRight className="h-3 w-3" />}
            >
              {allCompleted ? '复习 Day 30' : `练 Day ${recommendedLesson.day}`}
            </Button>
          )}
          <Button type="button" size="xs" variant="subtle" onClick={onOpenCurriculum}>
            课表
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-2.5 rounded-hs-card border border-emerald-500/35 bg-gradient-to-r from-emerald-500/12 via-sky-500/5 to-transparent p-3">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-hs-good-soft px-2 py-0.5 text-[11px] font-bold text-hs-good-fg">
              <BookOpenCheck className="h-3 w-3" />
              30 天进阶路线 · {completedCount}/{totalCount} 天
            </span>
            {activeDay !== null && (
              <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-hs-accent">
                正在练习 Day {activeDay}
              </span>
            )}
          </div>
          <div className="text-hs-sm font-bold text-hs-text">
            {allCompleted ? '🎉 恭喜完成全部 30 天课程！' : `今日推荐：${recommendedLesson.title}`}
          </div>
          <p className="text-hs-xs text-hs-muted">
            {recommendedLesson.focus} · 得分 ≥ 75 分自动通关解锁下一课
          </p>
          <div className="h-1.5 w-full max-w-md overflow-hidden rounded-full bg-hs-bg/80">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {!isPlayingRecommended && (
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => onStartLesson(recommendedLesson)}
              rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
            >
              {allCompleted ? '复习最后一课' : '开始今日课程'}
            </Button>
          )}
          <Button type="button" size="sm" variant="subtle" onClick={onOpenCurriculum}>
            查看全部课表
          </Button>
        </div>
      </div>
    </div>
  );
};
