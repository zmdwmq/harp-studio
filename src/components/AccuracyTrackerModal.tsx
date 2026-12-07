import React from 'react';
import { Activity, RotateCcw, Trash2, X } from 'lucide-react';
import type { AccuracyDailyRecord, HoleDiagnosticStat } from '../core/pluginSystem';

interface AccuracyTrackerModalProps {
  stats: {
    totalFrames: number;
    inTuneFrames: number;
    accuracyPct: number;
  };
  history: AccuracyDailyRecord[];
  holeStats: HoleDiagnosticStat[];
  onResetToday: () => void;
  onClearHistory: () => void;
  onClose: () => void;
}

export const AccuracyTrackerModal: React.FC<AccuracyTrackerModalProps> = ({
  stats,
  history,
  holeStats,
  onResetToday,
  onClearHistory,
  onClose,
}) => {
  const recentHistory = history.slice(-7);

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
          {/* 今日概览 */}
          <div className="grid grid-cols-3 gap-3">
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
              <div className="text-[11px] text-slate-400">累计练琴打卡</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-amber-300">
                {history.length}
                <span className="ml-1 text-xs font-normal text-slate-500">天</span>
              </div>
            </div>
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
              <span className="font-semibold text-slate-200">
                孔位准音偏差 & 调琴诊断（按平均偏差降序）
              </span>
              <span className="text-[10px] text-slate-500">
                长期偏高/偏低可辅助排查气息控制或簧片走音
              </span>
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
