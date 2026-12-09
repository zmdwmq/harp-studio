import React from 'react';
import { Activity, Award, Flame, RotateCcw, Target, Trash2, X } from 'lucide-react';
import type { AccuracyDailyRecord, HoleDiagnosticStat } from '../core/pluginSystem';
import { loadPracticePbMap } from './followAlong/followAlongStorage';
import {
  DAILY_GOAL_PRESETS,
  buildWeeklyPracticeReport,
  loadDailyGoalFrames,
  loadDetectedKeyUsage,
  saveDailyGoalFrames,
} from '../core/practiceSummary';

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
  const recentHistory = history.slice(-7);
  const [dailyGoalFrames, setDailyGoalFrames] = React.useState<number>(() => loadDailyGoalFrames());
  const weeklyReport = React.useMemo(
    () =>
      buildWeeklyPracticeReport({
        history,
        todayFrames: stats.totalFrames,
        dailyGoalFrames,
        pbMap: loadPracticePbMap(),
        todayMetroBars,
        detectedKeys: loadDetectedKeyUsage(),
      }),
    [history, stats.totalFrames, dailyGoalFrames, todayMetroBars],
  );
  const stabilitySummary = React.useMemo(() => {
    if (holeStats.length === 0) return null;
    const meanAbs = Math.round(
      holeStats.reduce((sum, h) => sum + h.avgAbsCents, 0) / holeStats.length,
    );
    const label = meanAbs <= 8 ? '极稳' : meanAbs <= 15 ? '良好' : '需稳音';
    return { meanAbs, label };
  }, [holeStats]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#283042] bg-[#141821] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <Activity className="h-4 w-4 text-emerald-400" />
            <span>练琴准音率仪表盘 & 调琴诊断</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-slate-200 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5 text-xs">
          {/* 今日概览与连续打卡 */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3">
              <div className="text-[11px] text-slate-400">今日准音率 (±10¢)</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-400">
                {stats.accuracyPct}%
              </div>
            </div>
            <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3">
              <div className="text-[11px] text-slate-400">今日有效采样</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-sky-300">
                {stats.totalFrames}
                <span className="ml-1 text-xs font-normal text-slate-500">帧</span>
              </div>
            </div>
            <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3">
              <div className="flex items-center gap-1 text-[11px] text-slate-400">
                <Flame className="h-3.5 w-3.5 text-orange-400" />
                连续打卡
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-orange-300">
                {weeklyReport.streak.currentStreak}
                <span className="ml-1 text-xs font-normal text-slate-500">
                  天 (最长 {weeklyReport.streak.longestStreak})
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3">
              <div className="text-[11px] text-slate-400">累计练琴天数</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-amber-300">
                {history.length}
                <span className="ml-1 text-xs font-normal text-slate-500">天</span>
              </div>
            </div>
          </div>

          {/* 每日练琴目标 */}
          <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                <Target className="h-3.5 w-3.5 text-sky-400" />
                <span>
                  每日练琴目标 ({stats.totalFrames} / {dailyGoalFrames} 帧 ·{' '}
                  <span className={weeklyReport.todayGoalPct >= 100 ? 'text-emerald-400' : 'text-sky-300'}>
                    {weeklyReport.todayGoalPct >= 100 ? '今日已达标 ✓' : `${weeklyReport.todayGoalPct}%`}
                  </span>
                  )
                </span>
              </div>
              <div className="flex items-center gap-1">
                {DAILY_GOAL_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setDailyGoalFrames(preset);
                      saveDailyGoalFrames(preset);
                    }}
                    className={`rounded px-2 py-0.5 font-mono text-[10px] transition ${
                      dailyGoalFrames === preset
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-semibold'
                        : 'bg-[#141821] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {preset}帧
                  </button>
                ))}
              </div>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#141821]">
              <div
                className={`h-full rounded-full transition-all ${
                  weeklyReport.todayGoalPct >= 100 ? 'bg-emerald-400' : 'bg-sky-400'
                }`}
                style={{ width: `${weeklyReport.todayGoalPct}%` }}
              />
            </div>
          </div>

          {/* 每周练习报告汇总 */}
          <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                <Award className="h-3.5 w-3.5 text-amber-400" />
                <span>每周练习报告（近 7 天综合复盘）</span>
              </div>
              <span className="font-mono text-[11px] text-emerald-300">
                周活跃 {weeklyReport.activeDays}/7 天
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-[11px]">
              <div className="rounded-lg bg-[#141821] px-2.5 py-2">
                <div className="text-slate-400">本周准音率</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-emerald-300">
                  {weeklyReport.weeklyAccuracyPct}%
                </div>
              </div>
              <div className="rounded-lg bg-[#141821] px-2.5 py-2">
                <div className="text-slate-400">本周总采样</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-sky-300">
                  {weeklyReport.weeklyFrames} 帧
                </div>
              </div>
              <div className="rounded-lg bg-[#141821] px-2.5 py-2">
                <div className="text-slate-400">跟吹曲库/均分</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-amber-300">
                  {weeklyReport.followAlongSongs} 首 / {weeklyReport.followAlongBestAvg} 分
                </div>
              </div>
              <div className="rounded-lg bg-[#141821] px-2.5 py-2">
                <div className="text-slate-400">今日节拍小节</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-violet-300">
                  {weeklyReport.todayMetroBars} 小节
                </div>
              </div>
            </div>
            {weeklyReport.topDetectedKeys.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                <span className="text-slate-400">近期常吹调性:</span>
                {weeklyReport.topDetectedKeys.map((k) => (
                  <span
                    key={k.label}
                    className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300"
                  >
                    {k.label} ({k.count}次)
                  </span>
                ))}
              </div>
            )}
            {(stabilitySummary || weeklyReport.songTrends.length > 0) && (
              <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-2 text-[11px]">
                {stabilitySummary && (
                  <span className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-sky-300">
                    单音稳定度：{stabilitySummary.label} (均偏 ±{stabilitySummary.meanAbs}¢)
                  </span>
                )}
                {weeklyReport.songTrends.map((s) => (
                  <span
                    key={s.id}
                    className="rounded-md border border-white/[0.06] bg-[#141821] px-2 py-0.5 text-[10px] text-slate-300"
                    title={`练习 ${s.playCount} 遍 · 最高 ${s.bestScore} 分 (${s.bestGrade})`}
                  >
                    <span className="font-mono text-amber-300">{s.bestScore}分({s.bestGrade})</span>
                    {s.deltaScore !== 0 && (
                      <span className={`ml-1 font-mono ${s.deltaScore > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {s.deltaScore > 0 ? `+${s.deltaScore}↑` : `${s.deltaScore}↓`}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 近期趋势 */}
          <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-semibold text-slate-200">近期练琴准音率趋势（最近 7 天）</span>
              <span className="text-[10px] text-slate-500">自动持久化至本地浏览器存储</span>
            </div>
            {recentHistory.length === 0 ? (
              <div className="py-4 text-center text-slate-500">
                暂无历史打卡记录，开启麦克风吹奏即可自动累计统计。
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-2 items-end h-24 pt-2">
                {recentHistory.map((day) => (
                  <div key={day.date} className="flex flex-col items-center gap-1 h-full justify-end">
                    <span className="font-mono text-[10px] text-emerald-300">{day.accuracyPct}%</span>
                    <div className="w-full max-w-[32px] flex-1 flex items-end rounded bg-[#141821] overflow-hidden">
                      <div
                        className={`w-full rounded-t transition-all ${
                          day.accuracyPct >= 80
                            ? 'bg-emerald-500/80'
                            : day.accuracyPct >= 60
                              ? 'bg-amber-500/80'
                              : 'bg-rose-500/80'
                        }`}
                        style={{ height: `${Math.max(8, day.accuracyPct)}%` }}
                      />
                    </div>
                    <span className="font-mono text-[9px] text-slate-500">{day.date.slice(5)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 孔位偏差诊断 */}
          <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-slate-200">
                  孔位准音偏差 & 调琴诊断（按平均偏差降序）
                </span>
                <div className="text-[10px] text-slate-500">
                  长期偏高/偏低可辅助排查气息控制或簧片走音
                </div>
              </div>
              {holeStats.length > 0 && onLaunchWeakHoleDrill && (
                <button
                  type="button"
                  onClick={onLaunchWeakHoleDrill}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 transition"
                >
                  🎯 生成薄弱孔专项跟吹
                </button>
              )}
            </div>

            {holeStats.length === 0 ? (
              <div className="py-4 text-center text-slate-500">
                暂无足够孔位采样数据，吹奏几个音符后即可查看各孔偏差分布。
              </div>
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
                      className="grid grid-cols-[90px_1fr_110px] items-center gap-3 rounded-lg border border-white/[0.04] bg-[#141821] px-2.5 py-1.5"
                    >
                      <span className="font-mono font-semibold text-slate-200 truncate">
                        {h.label}
                      </span>
                      <div className="relative h-2 rounded-full bg-[#0c0e14]">
                        <div className="absolute inset-y-0 left-1/2 w-px bg-slate-600" />
                        <div
                          className={`absolute inset-y-0 rounded-full ${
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
                      <div className="text-right font-mono text-[10px]">
                        <span
                          className={
                            isSharp
                              ? 'text-amber-300'
                              : isFlat
                                ? 'text-sky-300'
                                : 'text-emerald-300'
                          }
                        >
                          {h.avgCents >= 0 ? `+${h.avgCents}` : h.avgCents}¢
                        </span>
                        <span className="ml-1.5 text-slate-500">({h.inTunePct}%)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.06] bg-[#0c0e14]/70 px-5 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResetToday}
              className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#141821] px-2.5 py-1 text-[11px] text-slate-300 hover:border-amber-400 hover:text-amber-300 transition"
            >
              <RotateCcw className="h-3 w-3" />
              重置今日统计
            </button>
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/20 transition"
            >
              <Trash2 className="h-3 w-3" />
              清空历史
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-sky-500 px-3.5 py-1 text-xs font-bold text-slate-950 hover:bg-sky-400 transition"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};
