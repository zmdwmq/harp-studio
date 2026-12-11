import React from 'react';
import { Flame } from 'lucide-react';
import {
  PRACTICE_STATS_UPDATED_EVENT,
  computeStrictStreak,
  loadDailyMinutesGoal,
  loadPracticeDailyLog,
  type StrictStreakResult,
} from '../../core/practiceStats';

interface PracticeGoalPillProps {
  onClick?: () => void;
}

function readStreakState(): StrictStreakResult {
  const dailyLog = loadPracticeDailyLog();
  const dailyGoalMinutes = loadDailyMinutesGoal();
  return computeStrictStreak({ dailyLog, dailyGoalMinutes });
}

export const PracticeGoalPill: React.FC<PracticeGoalPillProps> = ({ onClick }) => {
  const [streak, setStreak] = React.useState<StrictStreakResult>(() => readStreakState());

  React.useEffect(() => {
    const refresh = () => setStreak(readStreakState());
    window.addEventListener(PRACTICE_STATS_UPDATED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(PRACTICE_STATS_UPDATED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const radius = 7;
  const circumference = 2 * Math.PI * radius;
  const clampedPct = Math.max(0, Math.min(100, streak.todayGoalPct));
  const strokeDashoffset = circumference * (1 - clampedPct / 100);
  const todayMinutes = Math.round(streak.todaySeconds / 60);
  const goalReached = clampedPct >= 100;

  const tooltip = [
    `今日练习：${todayMinutes}/${streak.todayGoalMinutes} 分钟 (${clampedPct}%)`,
    `连续打卡：${streak.currentStreak} 天（最长 ${streak.longestStreak} 天，不可补签）`,
    streak.practicedToday ? '今日已完成打卡' : '今日满 1 分钟即可延续连击',
    '点击查看练习动力仪表盘与音准诊断',
  ].join(' · ');

  return (
    <button
      type="button"
      onClick={onClick}
      title={tooltip}
      aria-label="今日练习目标与连续打卡"
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-hs-pill border px-2.5 py-1 text-hs-xs font-medium transition duration-hs-fast ${
        goalReached
          ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300 hover:border-emerald-400'
          : 'border-hs-border bg-hs-bg text-hs-text hover:border-amber-400/60'
      }`}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 18 18"
        className="-rotate-90 shrink-0"
        aria-hidden="true"
      >
        <circle
          cx="9"
          cy="9"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          className="text-hs-border"
        />
        <circle
          cx="9"
          cy="9"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className={goalReached ? 'text-emerald-400' : 'text-sky-400'}
        />
      </svg>

      <span className="font-mono text-hs-2xs tabular-nums">
        {todayMinutes}/{streak.todayGoalMinutes}m
      </span>

      <span
        className={`inline-flex items-center gap-0.5 font-mono text-hs-2xs tabular-nums ${
          streak.currentStreak > 0
            ? streak.practicedToday
              ? 'text-amber-300'
              : 'text-amber-400/80'
            : 'text-hs-muted'
        }`}
      >
        <Flame className="h-3.5 w-3.5 shrink-0" />
        <span>{streak.currentStreak}</span>
      </span>
    </button>
  );
};
