import React from 'react';
import { Activity, Award, CheckCircle2, Database, Flame, Image as ImageIcon, RotateCcw, ShieldCheck, Star, Target, Trash2, Trophy } from 'lucide-react';
import { TRANSLATIONS } from '../core/i18n';
import { loadLocalePreference } from '../hooks/useAppPreferences';
import type { AccuracyDailyRecord, HoleDiagnosticStat } from '../core/pluginSystem';
import { buildAchievementCardData } from '../core/shareCard';
import { APP_VERSION } from '../core/version';
import { loadPracticePbMap } from './followAlong/followAlongStorage';
import {
  DAILY_GOAL_PRESETS,
  buildWeeklyPracticeReport,
  loadDailyGoalFrames,
  loadDetectedKeyUsage,
  saveDailyGoalFrames,
} from '../core/practiceSummary';
import {
  DAILY_MINUTES_GOAL_PRESETS,
  PRACTICE_STATS_UPDATED_EVENT,
  buildPracticeMotivationSnapshot,
  loadDailyMinutesGoal,
  loadPracticeDailyLog,
  saveDailyMinutesGoal,
} from '../core/practiceStats';
import { loadCompletedCurriculumDays } from '../core/gradedCurriculum';
import { loadImprovHistory } from '../core/improvCoach';
import {
  RANK_EXAM_UPDATED_EVENT,
  buildTrackRankSummary,
  loadRankExamRecords,
} from '../core/rankExam';
import { loadTechniqueHistory } from '../core/techniqueHistory';
import {
  buildPracticeInsightReport,
  type InsightTimeframe,
} from '../core/practiceInsights';
import { Button, Card, EmptyState, Modal, Pill } from './ui';

const ShareCardModal = React.lazy(() =>
  import('./ShareCardModal').then((m) => ({ default: m.ShareCardModal })),
);

const LazyUserBackupModal = React.lazy(() =>
  import('./UserBackupModal').then((m) => ({ default: m.UserBackupModal })),
);

interface AccuracyTrackerModalProps {
  stats: {
    totalFrames: number;
    inTuneFrames: number;
    accuracyPct: number;
  };
  history: AccuracyDailyRecord[];
  holeStats: HoleDiagnosticStat[];
  todayMetroBars?: number;
  onResetToday: () => void;
  onClearHistory: () => void;
  onLaunchWeakHoleDrill?: () => void;
  onClose: () => void;
}

export const AccuracyTrackerModal: React.FC<AccuracyTrackerModalProps> = ({
  stats,
  history,
  holeStats,
  todayMetroBars = 0,
  onResetToday,
  onClearHistory,
  onLaunchWeakHoleDrill,
  onClose,
}) => {
  const [dailyGoalFrames, setDailyGoalFrames] = React.useState<number>(() => loadDailyGoalFrames());
  const [dailyGoalMinutes, setDailyGoalMinutes] = React.useState<number>(() => loadDailyMinutesGoal());
  const [insightTimeframe, setInsightTimeframe] = React.useState<InsightTimeframe>('week');
  const [statsTick, setStatsTick] = React.useState(0);
  const [showShareCard, setShowShareCard] = React.useState(false);
  const [showBackupModal, setShowBackupModal] = React.useState(false);
  const localeLabels = TRANSLATIONS[loadLocalePreference()];
  const shareLabels = localeLabels.shareCard;

  React.useEffect(() => {
    const onStatsUpdate = () => setStatsTick((v) => v + 1);
    window.addEventListener(PRACTICE_STATS_UPDATED_EVENT, onStatsUpdate);
    window.addEventListener(RANK_EXAM_UPDATED_EVENT, onStatsUpdate);
    return () => {
      window.removeEventListener(PRACTICE_STATS_UPDATED_EVENT, onStatsUpdate);
      window.removeEventListener(RANK_EXAM_UPDATED_EVENT, onStatsUpdate);
    };
  }, []);

  const pbMap = React.useMemo(() => {
    void statsTick;
    return loadPracticePbMap();
  }, [statsTick]);

  const rankSummaries = React.useMemo(() => {
    void statsTick;
    const records = loadRankExamRecords();
    return {
      diatonic: buildTrackRankSummary('diatonic', records, pbMap),
      chromatic: buildTrackRankSummary('chromatic', records, pbMap),
    };
  }, [statsTick, pbMap]);

  const weeklyReport = React.useMemo(
    () =>
      buildWeeklyPracticeReport({
        history,
        todayFrames: stats.totalFrames,
        dailyGoalFrames,
        pbMap,
        todayMetroBars,
        detectedKeys: loadDetectedKeyUsage(),
      }),
    [history, stats.totalFrames, dailyGoalFrames, pbMap, todayMetroBars],
  );

  const motivation = React.useMemo(() => {
    void statsTick;
    const diatonicDays = loadCompletedCurriculumDays('diatonic').length;
    const chromaticDays = loadCompletedCurriculumDays('chromatic').length;
    return buildPracticeMotivationSnapshot({
      dailyLog: loadPracticeDailyLog(),
      legacyHistory: history,
      dailyGoalMinutes,
      pbMap,
      completedCurriculumDaysCount: diatonicDays + chromaticDays,
      improvHistory: loadImprovHistory(),
      techniqueHistory: loadTechniqueHistory(),
    });
  }, [statsTick, history, dailyGoalMinutes, pbMap]);
  const stabilitySummary = React.useMemo(() => {
    if (holeStats.length === 0) return null;
    const meanAbs = Math.round(
      holeStats.reduce((sum, h) => sum + h.avgAbsCents, 0) / holeStats.length,
    );
    const label = meanAbs <= 8 ? '极稳' : meanAbs <= 15 ? '良好' : '需稳音';
    return { meanAbs, label };
  }, [holeStats]);

  const insightReport = React.useMemo(() => {
    void statsTick;
    return buildPracticeInsightReport({
      timeframe: insightTimeframe,
      practiceLog: loadPracticeDailyLog(),
      accuracyHistory: history,
      techniqueHistory: loadTechniqueHistory(),
      pbRecords: pbMap,
    });
  }, [statsTick, insightTimeframe, history, pbMap]);

  const insightShareSummaryLine = React.useMemo(() => {
    const tfLabel = insightTimeframe === 'week' ? '近7天周报' : '近30天月报';
    const accPart =
      insightReport.avgAccuracyPct !== null ? ` · 均准音 ${insightReport.avgAccuracyPct}%` : '';
    const weakPart =
      insightReport.weakHolesTop.length > 0
        ? ` · 重点巩固 ${insightReport.weakHolesTop
            .slice(0, 2)
            .map((w) => w.hole)
            .join('/')}`
        : '';
    return `${tfLabel}：累计 ${insightReport.totalMinutes} 分钟（活跃 ${insightReport.activeDays} 天）${accPart}${weakPart}`;
  }, [insightTimeframe, insightReport]);

  return (
    <Modal
      open={true}
      onClose={onClose}
      size="lg"
      icon={<Activity className="h-4 w-4 text-emerald-400" />}
      title="练琴准音率仪表盘 & 调琴诊断"
      bodyClassName="space-y-4 text-hs-sm"
      footer={
        <div className="flex w-full items-center justify-between">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="xs"
              variant="secondary"
              onClick={onResetToday}
              leftIcon={<RotateCcw className="h-3 w-3" />}
              className="py-1 text-hs-xs hover:border-amber-400 hover:text-hs-warn-fg"
            >
              重置今日统计
            </Button>
            <Button
              type="button"
              size="xs"
              variant="danger"
              onClick={onClearHistory}
              leftIcon={<Trash2 className="h-3 w-3" />}
              className="py-1 text-hs-xs"
            >
              清空历史
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setShowBackupModal(true)}
              leftIcon={<Database className="h-3.5 w-3.5 text-emerald-400" />}
            >
              {localeLabels.trackerBackupBtn}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setShowShareCard(true)}
              leftIcon={<ImageIcon className="h-3.5 w-3.5 text-sky-400" />}
            >
              {shareLabels.openButton}
            </Button>
            <Button type="button" size="sm" variant="primary" onClick={onClose}>
              关闭
            </Button>
          </div>
        </div>
      }
    >
      {/* 今日概览与连续打卡 */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card variant="inset" padding="sm">
          <div className="text-hs-xs text-hs-muted">今日准音率 (±10¢)</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-400">
            {stats.accuracyPct}%
          </div>
        </Card>
        <Card variant="inset" padding="sm">
          <div className="text-hs-xs text-hs-muted">今日练习 / 采样</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-hs-accent">
            {motivation.todayMinutes}
            <span className="ml-1 text-hs-sm font-normal text-hs-muted">
              分 ({stats.totalFrames}帧)
            </span>
          </div>
        </Card>
        <Card variant="inset" padding="sm">
          <div className="flex items-center gap-1 text-hs-xs text-hs-muted">
            <Flame className="h-3.5 w-3.5 text-orange-400" />
            连续打卡
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-orange-300">
            {motivation.streak.currentStreak}
            <span className="ml-1 text-hs-sm font-normal text-hs-muted">
              天 (最长 {motivation.streak.longestStreak})
            </span>
          </div>
        </Card>
        <Card variant="inset" padding="sm">
          <div className="text-hs-xs text-hs-muted">曲目星级 / 徽章</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-hs-warn-fg">
            {motivation.masterySummary.totalStarsEarned}★
            <span className="ml-1 text-hs-sm font-normal text-hs-muted">
              · {motivation.unlockedBadgeCount}/{motivation.badges.length} 徽章
            </span>
          </div>
        </Card>
      </div>

      {/* 每日练琴目标（分钟目标 + 近7日打卡 + 采样目标） */}
      <Card variant="inset" padding="sm" className="p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-hs-text">
            <Target className="h-3.5 w-3.5 text-sky-400" />
            <span>
              每日练琴目标 ({motivation.todayMinutes} / {dailyGoalMinutes} 分钟 ·{' '}
              <span className={motivation.todayGoalPct >= 100 ? 'text-emerald-400' : 'text-hs-accent'}>
                {motivation.todayGoalPct >= 100 ? '今日已达标 ✓' : `${motivation.todayGoalPct}%`}
              </span>
              )
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {DAILY_MINUTES_GOAL_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  const next = saveDailyMinutesGoal(preset);
                  setDailyGoalMinutes(next);
                }}
                className={`rounded-hs-control px-2 py-0.5 font-mono text-hs-2xs transition duration-hs-fast ${
                  dailyGoalMinutes === preset
                    ? 'bg-sky-500/20 text-hs-accent border border-sky-500/40 font-semibold'
                    : 'bg-hs-panel text-hs-muted hover:text-hs-text'
                }`}
              >
                {preset}分
              </button>
            ))}
          </div>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-hs-pill bg-hs-panel">
          <div
            className={`h-full rounded-hs-pill transition-all ${
              motivation.todayGoalPct >= 100 ? 'bg-emerald-400' : 'bg-sky-400'
            }`}
            style={{ width: `${motivation.todayGoalPct}%` }}
          />
        </div>

        {/* 近7日打卡条 & 严禁补签提示 */}
        <div className="grid grid-cols-7 gap-1.5 pt-1">
          {motivation.recent7Days.map((day) => (
            <div
              key={day.date}
              className={`flex flex-col items-center rounded-hs-control border px-1 py-1.5 text-hs-2xs ${
                day.checkedIn
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-hs-good-fg'
                  : 'border-hs-border bg-hs-panel text-hs-muted'
              }`}
              title={`${day.date}：练习 ${day.minutes} 分钟`}
            >
              <span className="font-mono">{day.date.slice(5)}</span>
              <span className="mt-0.5 font-mono font-bold">
                {day.checkedIn ? `${Math.max(1, day.minutes)}m ✓` : '—'}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hs-border pt-2 text-hs-2xs text-hs-muted">
          <span>
            每日累计满 1 分钟自动打卡（严格日历，不支持补签） · 音准采样目标 {stats.totalFrames}/{dailyGoalFrames} 帧
          </span>
          <div className="flex items-center gap-1">
            {DAILY_GOAL_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setDailyGoalFrames(preset);
                  saveDailyGoalFrames(preset);
                }}
                className={`rounded-hs-control px-1.5 py-0.5 font-mono text-hs-2xs transition duration-hs-fast ${
                  dailyGoalFrames === preset
                    ? 'bg-emerald-500/20 text-hs-good-fg border border-emerald-500/40 font-semibold'
                    : 'bg-hs-panel text-hs-muted hover:text-hs-text'
                }`}
              >
                {preset}帧
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* 成就徽章墙 & 曲目星级 */}
      <Card variant="inset" padding="sm" className="p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-hs-text">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span>成就徽章墙 ({motivation.unlockedBadgeCount}/{motivation.badges.length})</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-hs-2xs">
            <span className="inline-flex items-center gap-1 rounded-hs-pill border border-amber-400/35 bg-amber-500/10 px-2 py-0.5 font-mono text-hs-warn-fg">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              3★ {motivation.masterySummary.star3Count} · 2★ {motivation.masterySummary.star2Count} · 1★{' '}
              {motivation.masterySummary.star1Count}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {motivation.badges.map((badge) => (
            <div
              key={badge.id}
              title={badge.description}
              className={`flex flex-col justify-between rounded-hs-control border p-2 transition ${
                badge.unlocked
                  ? 'border-amber-400/45 bg-amber-500/10 text-hs-text'
                  : 'border-hs-border bg-hs-panel text-hs-muted opacity-80'
              }`}
            >
              <div className="flex items-start justify-between gap-1">
                <span className="font-semibold text-hs-xs leading-tight">{badge.title}</span>
                {badge.unlocked && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
              </div>
              <div className="mt-1 text-hs-2xs text-hs-muted line-clamp-2">{badge.description}</div>
              <div className="mt-1.5">
                <div className="mb-0.5 flex justify-between font-mono text-hs-2xs">
                  <span className={badge.unlocked ? 'text-hs-warn-fg' : 'text-hs-muted'}>
                    {badge.progressText}
                  </span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-hs-pill bg-hs-bg">
                  <div
                    className={`h-full rounded-hs-pill ${badge.unlocked ? 'bg-amber-400' : 'bg-sky-400/70'}`}
                    style={{ width: `${badge.progressPct}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* 段位考核与称号墙 */}
      <Card variant="inset" padding="sm" className="p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-hs-text">
            <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
            <span>分乐器段位与称号</span>
          </div>
          <span className="text-hs-2xs text-hs-muted">
            在「动态简谱跟吹」点击「段位考核」即可挑战
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {[rankSummaries.diatonic, rankSummaries.chromatic].map((summary) => (
            <div
              key={summary.track}
              className="rounded-hs-control border border-hs-border bg-hs-panel p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-hs-xs text-hs-text">
                  {summary.trackLabel}
                </span>
                <span className="font-mono text-hs-2xs text-hs-warn-fg">
                  {summary.highestPassedRank
                    ? `称号：${summary.highestPassedRank.titleBadge}`
                    : `${summary.passedCount}/${summary.totalCount} 阶`}
                </span>
              </div>
              <div className="space-y-1">
                {summary.statuses.map((st) => (
                  <div
                    key={st.definition.id}
                    className="flex items-center justify-between gap-2 rounded bg-hs-bg/70 px-2 py-1 text-hs-2xs"
                  >
                    <span className={st.passed ? 'text-hs-text font-medium' : 'text-hs-muted'}>
                      {st.definition.name}（{st.definition.titleBadge}）
                    </span>
                    <span
                      className={`font-mono ${
                        st.passed ? 'text-emerald-400 font-semibold' : 'text-hs-muted'
                      }`}
                    >
                      {st.passed
                        ? '已通过'
                        : `${st.passedSongsCount}/${st.totalSongsCount} 首 · ≥${st.definition.minScore}%`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* 每周练习报告汇总 */}
      <Card variant="inset" padding="sm" className="p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-semibold text-hs-text">
            <Award className="h-3.5 w-3.5 text-amber-400" />
            <span>每周练习报告（近 7 天综合复盘）</span>
          </div>
          <span className="font-mono text-hs-xs text-hs-good-fg">
            周活跃 {weeklyReport.activeDays}/7 天
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-hs-xs">
          <div className="rounded-hs-control bg-hs-panel px-2.5 py-2">
            <div className="text-hs-muted">本周准音率</div>
            <div className="mt-0.5 font-mono text-hs-md font-bold text-hs-good-fg">
              {weeklyReport.weeklyAccuracyPct}%
            </div>
          </div>
          <div className="rounded-hs-control bg-hs-panel px-2.5 py-2">
            <div className="text-hs-muted">本周总采样</div>
            <div className="mt-0.5 font-mono text-hs-md font-bold text-hs-accent">
              {weeklyReport.weeklyFrames} 帧
            </div>
          </div>
          <div className="rounded-hs-control bg-hs-panel px-2.5 py-2">
            <div className="text-hs-muted">跟吹曲库/均分</div>
            <div className="mt-0.5 font-mono text-hs-md font-bold text-hs-warn-fg">
              {weeklyReport.followAlongSongs} 首 / {weeklyReport.followAlongBestAvg} 分
            </div>
          </div>
          <div className="rounded-hs-control bg-hs-panel px-2.5 py-2">
            <div className="text-hs-muted">今日节拍小节</div>
            <div className="mt-0.5 font-mono text-hs-md font-bold text-violet-300">
              {weeklyReport.todayMetroBars} 小节
            </div>
          </div>
        </div>
        {weeklyReport.topDetectedKeys.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-hs-xs">
            <span className="text-hs-muted">近期常吹调性:</span>
            {weeklyReport.topDetectedKeys.map((k) => (
              <Pill key={k.label} variant="success" size="2xs">
                {k.label} ({k.count}次)
              </Pill>
            ))}
          </div>
        )}
        {(stabilitySummary || weeklyReport.songTrends.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 border-t border-hs-border pt-2 text-hs-xs">
            {stabilitySummary && (
              <span className="rounded-hs-control border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-hs-accent">
                单音稳定度：{stabilitySummary.label} (均偏 ±{stabilitySummary.meanAbs}¢)
              </span>
            )}
            {weeklyReport.songTrends.map((s) => (
              <span
                key={s.id}
                className="rounded-hs-control border border-hs-border bg-hs-panel px-2 py-0.5 text-hs-2xs text-hs-sub"
                title={`练习 ${s.playCount} 遍 · 最高 ${s.bestScore} 分 (${s.bestGrade})`}
              >
                <span className="font-mono text-hs-warn-fg">{s.bestScore}分({s.bestGrade})</span>
                {s.deltaScore !== 0 && (
                  <span className={`ml-1 font-mono ${s.deltaScore > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {s.deltaScore > 0 ? `+${s.deltaScore}↑` : `${s.deltaScore}↓`}
                  </span>
                )}
              </span>
            ))}
          </div>
        )}
      </Card>

      {/* 练习数据洞察（周报 / 月报） */}
      <Card variant="inset" padding="sm" className="p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-semibold text-hs-text">
              练习数据洞察（{insightTimeframe === 'week' ? '最近 7 天周报' : '最近 30 天月报'}）
            </span>
            <div className="text-hs-2xs text-hs-muted">
              {insightReport.startDateKey} ~ {insightReport.endDateKey} · 含断档日与环比对比
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-hs-pill border border-hs-border bg-hs-panel p-0.5 text-hs-2xs">
              <button
                type="button"
                onClick={() => setInsightTimeframe('week')}
                className={`rounded-hs-pill px-2.5 py-0.5 font-medium transition ${
                  insightTimeframe === 'week'
                    ? 'bg-hs-good-soft text-hs-good-fg'
                    : 'text-hs-muted hover:text-hs-text'
                }`}
              >
                周报 (7天)
              </button>
              <button
                type="button"
                onClick={() => setInsightTimeframe('month')}
                className={`rounded-hs-pill px-2.5 py-0.5 font-medium transition ${
                  insightTimeframe === 'month'
                    ? 'bg-hs-good-soft text-hs-good-fg'
                    : 'text-hs-muted hover:text-hs-text'
                }`}
              >
                月报 (30天)
              </button>
            </div>
            <Button
              type="button"
              size="xs"
              variant="subtle"
              leftIcon={<ImageIcon className="h-3 w-3" />}
              onClick={() => setShowShareCard(true)}
            >
              导出洞察卡
            </Button>
          </div>
        </div>

        {/* 周期核心指标 */}
        <div className="grid grid-cols-3 gap-2 text-hs-xs">
          <div className="rounded-hs-control border border-hs-border bg-hs-panel px-2.5 py-2">
            <div className="text-hs-2xs text-hs-muted">周期练习时长</div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="font-mono text-hs-base font-bold text-hs-text">
                {insightReport.totalMinutes} 分钟
              </span>
              {insightReport.minutesDelta !== 0 && (
                <span
                  className={`font-mono text-hs-2xs ${
                    insightReport.minutesDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {insightReport.minutesDelta > 0
                    ? `+${insightReport.minutesDelta}m↑`
                    : `${insightReport.minutesDelta}m↓`}
                </span>
              )}
            </div>
          </div>
          <div className="rounded-hs-control border border-hs-border bg-hs-panel px-2.5 py-2">
            <div className="text-hs-2xs text-hs-muted">活跃天数 / 日均</div>
            <div className="mt-0.5 font-mono text-hs-base font-bold text-hs-text">
              {insightReport.activeDays}/{insightReport.windowDays} 天
              <span className="ml-1.5 text-hs-2xs font-normal text-hs-muted">
                ({insightReport.avgDailyMinutes}m/天)
              </span>
            </div>
          </div>
          <div className="rounded-hs-control border border-hs-border bg-hs-panel px-2.5 py-2">
            <div className="text-hs-2xs text-hs-muted">周期平均音准</div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="font-mono text-hs-base font-bold text-hs-good-fg">
                {insightReport.avgAccuracyPct !== null ? `${insightReport.avgAccuracyPct}%` : '--'}
              </span>
              {insightReport.accuracyDeltaPct !== null && insightReport.accuracyDeltaPct !== 0 && (
                <span
                  className={`font-mono text-hs-2xs ${
                    insightReport.accuracyDeltaPct > 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {insightReport.accuracyDeltaPct > 0
                    ? `+${insightReport.accuracyDeltaPct}%↑`
                    : `${insightReport.accuracyDeltaPct}%↓`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 每日时长与音准柱状条（断档日补 0 占位） */}
        {(() => {
          const maxMin = Math.max(15, ...insightReport.dailySeries.map((d) => d.minutes));
          const isMonth = insightReport.timeframe === 'month';
          return (
            <div
              className={`grid items-end h-24 pt-2 ${
                isMonth ? 'grid-cols-[repeat(30,minmax(0,1fr))] gap-1' : 'grid-cols-7 gap-2'
              }`}
            >
              {insightReport.dailySeries.map((day) => {
                const heightPct = day.minutes > 0 ? Math.max(10, Math.round((day.minutes / maxMin) * 100)) : 4;
                const barTone =
                  day.minutes === 0
                    ? 'bg-hs-border/40'
                    : day.accuracyPct !== null && day.accuracyPct >= 80
                      ? 'bg-emerald-500/80'
                      : day.accuracyPct !== null && day.accuracyPct >= 60
                        ? 'bg-amber-500/80'
                        : 'bg-sky-500/80';
                return (
                  <div
                    key={day.date}
                    title={`${day.date}：${day.minutes} 分钟${
                      day.accuracyPct !== null ? ` · 音准 ${day.accuracyPct}%` : ''
                    }`}
                    className="flex flex-col items-center gap-1 h-full justify-end"
                  >
                    {!isMonth && (
                      <span className="font-mono text-hs-2xs text-hs-muted">
                        {day.minutes > 0 ? `${day.minutes}m` : '0'}
                      </span>
                    )}
                    <div className="w-full max-w-[32px] flex-1 flex items-end rounded-hs-control bg-hs-panel overflow-hidden">
                      <div className={`w-full rounded-t transition-all ${barTone}`} style={{ height: `${heightPct}%` }} />
                    </div>
                    {!isMonth && (
                      <span className="font-mono text-hs-2xs text-hs-muted">{day.date.slice(5)}</span>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* 技巧三维趋势 & 高频薄弱孔位 & 曲目星级 */}
        <div className="grid grid-cols-1 gap-2 border-t border-hs-border pt-2.5 md:grid-cols-2 text-hs-xs">
          <div className="space-y-1.5">
            <div className="font-medium text-hs-text">
              技巧评估趋势（{insightReport.technique.sessionCount} 次分析）
            </div>
            {insightReport.technique.sessionCount === 0 ? (
              <div className="text-hs-2xs text-hs-muted">
                周期内暂无录音技巧评估，录音后可在「技巧教练」生成评分。
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5 text-hs-2xs">
                {[
                  {
                    label: '压音控制',
                    val: insightReport.technique.bendAvg,
                    delta: insightReport.technique.bendDelta,
                  },
                  {
                    label: '颤音稳定',
                    val: insightReport.technique.vibratoAvg,
                    delta: insightReport.technique.vibratoDelta,
                  },
                  {
                    label: '吐音换气',
                    val: insightReport.technique.articulationAvg,
                    delta: insightReport.technique.articulationDelta,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-hs-control border border-hs-border bg-hs-panel px-2 py-1.5"
                  >
                    <div className="text-hs-muted">{item.label}</div>
                    <div className="mt-0.5 font-mono font-semibold text-hs-text">
                      {item.val !== null ? `${item.val}分` : '--'}
                      {item.delta !== null && item.delta !== 0 && (
                        <span
                          className={`ml-1 ${item.delta > 0 ? 'text-emerald-400' : 'text-rose-400'}`}
                        >
                          {item.delta > 0 ? `+${item.delta}` : item.delta}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-medium text-hs-text">高频薄弱孔位 & 曲目掌握</span>
              <span className="font-mono text-hs-2xs text-hs-warn-fg">
                3★:{insightReport.mastery.star3Count} · 2★:{insightReport.mastery.star2Count} · 1★:{insightReport.mastery.star1Count}
              </span>
            </div>
            {insightReport.weakHolesTop.length === 0 ? (
              <div className="text-hs-2xs text-hs-muted">
                周期内暂无高频薄弱孔位告警，继续保持！
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {insightReport.weakHolesTop.map((w) => (
                  <span
                    key={w.hole}
                    className="rounded-hs-pill border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-hs-2xs font-medium text-hs-warn-fg"
                  >
                    {w.hole} ×{w.count}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* 孔位偏差诊断 */}
      <Card variant="inset" padding="sm" className="p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-semibold text-hs-text">
              孔位准音偏差 & 调琴诊断（按平均偏差降序）
            </span>
            <div className="text-hs-2xs text-hs-muted">
              长期偏高/偏低可辅助排查气息控制或簧片走音
            </div>
          </div>
          {holeStats.length > 0 && onLaunchWeakHoleDrill && (
            <Button
              type="button"
              size="xs"
              variant="success"
              onClick={onLaunchWeakHoleDrill}
              className="py-1 text-hs-xs font-semibold"
            >
              🎯 生成薄弱孔专项跟吹
            </Button>
          )}
        </div>

        {holeStats.length === 0 ? (
          <EmptyState compact title="暂无足够孔位采样数据，吹奏几个音符后即可查看各孔偏差分布。" />
        ) : (
          <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {holeStats.map((h) => {
              const clamped = Math.max(-45, Math.min(45, h.avgCents));
              const barPct = Math.round((Math.abs(clamped) / 45) * 50);
              const visualPct = Math.max(3, barPct);
              const isSharp = h.avgCents > 10;
              const isFlat = h.avgCents < -10;
              return (
                <div
                  key={h.key}
                  className="grid grid-cols-[90px_1fr_110px] items-center gap-3 rounded-hs-control border border-hs-border bg-hs-panel px-2.5 py-1.5"
                >
                  <span className="font-mono font-semibold text-hs-text truncate">
                    {h.label}
                  </span>
                  <div className="relative h-2 rounded-hs-pill bg-hs-bg">
                    <div className="absolute inset-y-0 left-1/2 w-px bg-slate-600" />
                    <div
                      className={`absolute inset-y-0 rounded-hs-pill ${
                        isSharp
                          ? 'bg-amber-400'
                          : isFlat
                            ? 'bg-sky-400'
                            : 'bg-emerald-400'
                      }`}
                      style={{
                        left: clamped >= 0 ? '50%' : `${50 - visualPct}%`,
                        width: `${visualPct}%`,
                      }}
                    />
                  </div>
                  <div className="text-right font-mono text-hs-2xs">
                    <span
                      className={
                        isSharp
                          ? 'text-hs-warn-fg'
                          : isFlat
                            ? 'text-hs-accent'
                            : 'text-hs-good-fg'
                      }
                    >
                      {h.avgCents >= 0 ? `+${h.avgCents}` : h.avgCents}¢
                    </span>
                    <span className="ml-1.5 text-hs-muted">({h.inTunePct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {showShareCard && (
        <React.Suspense fallback={null}>
          <ShareCardModal
            open={showShareCard}
            data={buildAchievementCardData({
              snapshot: motivation,
              diatonicRank: rankSummaries.diatonic,
              chromaticRank: rankSummaries.chromatic,
              appVersion: APP_VERSION,
              insightSummaryLine: insightShareSummaryLine,
            })}
            onClose={() => setShowShareCard(false)}
          />
        </React.Suspense>
      )}
      {showBackupModal && (
        <React.Suspense fallback={null}>
          <LazyUserBackupModal open={showBackupModal} onClose={() => setShowBackupModal(false)} />
        </React.Suspense>
      )}
    </Modal>
  );
};
