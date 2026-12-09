import React from 'react';
import { CheckCircle2, GraduationCap } from 'lucide-react';
import {
  CURRICULUM_TIER_LABELS,
  CurriculumDayLesson,
  CurriculumTier,
  GRADED_30_DAY_CURRICULUM,
} from '../../core/gradedCurriculum';

export interface CurriculumDrawerProps {
  completedDays: number[];
  activeDay: number | null;
  onSelectLesson: (lesson: CurriculumDayLesson) => void;
  onToggleCompleteDay: (day: number) => void;
  onClose: () => void;
}

export const CurriculumDrawer: React.FC<CurriculumDrawerProps> = ({
  completedDays,
  activeDay,
  onSelectLesson,
  onToggleCompleteDay,
  onClose,
}) => {
  const [tier, setTier] = React.useState<CurriculumTier>('beginner');
  const lessons = React.useMemo(
    () => GRADED_30_DAY_CURRICULUM.filter((l) => l.tier === tier),
    [tier],
  );
  const completedSet = React.useMemo(() => new Set(completedDays), [completedDays]);

  return (
    <div className="hs-fade-in space-y-2.5 rounded-xl border border-emerald-500/30 bg-[#0c0e14] p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-4 w-4 text-emerald-400" />
          <span className="font-semibold text-emerald-300">30 天分级练琴路径</span>
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
            已完成 {completedDays.length}/30
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['beginner', 'intermediate', 'advanced'] as const).map((tKey) => (
            <button
              key={tKey}
              type="button"
              onClick={() => setTier(tKey)}
              className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                tier === tKey
                  ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border border-transparent bg-[#141821] text-slate-400 hover:text-slate-200'
              }`}
            >
              {CURRICULUM_TIER_LABELS[tKey]}
            </button>
          ))}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#283042] bg-[#141821] px-2 py-1 text-[10px] text-slate-400 hover:text-slate-200"
          >
            收起
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {lessons.map((lesson) => {
          const done = completedSet.has(lesson.day);
          const isActive = activeDay === lesson.day;
          return (
            <div
              key={lesson.day}
              className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition ${
                isActive
                  ? 'border-sky-400/60 bg-sky-500/10'
                  : 'border-[#283042] bg-[#141821] hover:border-emerald-500/40'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectLesson(lesson)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex items-center gap-1.5 font-semibold text-slate-100 truncate">
                  <span className="truncate">{lesson.title}</span>
                  <span className="shrink-0 font-mono text-[10px] text-sky-300">
                    {lesson.bpm} BPM
                  </span>
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400 truncate">{lesson.focus}</div>
              </button>

              <button
                type="button"
                onClick={() => onToggleCompleteDay(lesson.day)}
                title={done ? '取消打卡' : '标记本日已完成'}
                className={`shrink-0 rounded-md p-1 transition ${
                  done
                    ? 'text-emerald-400 hover:text-emerald-300'
                    : 'text-slate-600 hover:text-slate-300'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
