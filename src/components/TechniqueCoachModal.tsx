import React from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  Play,
  Sparkles,
  Target,
  TrendingUp,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import type { HarpTrackMeta } from '../audio/AudioEngine';
import type { HoleDiagnosticStat } from '../core/pluginSystem';
import type { TechniqueCoachReport, TechniqueSpot } from '../core/techniqueCoach';
import { computeTechniqueDelta, type TechniqueHistoryEntry } from '../core/techniqueHistory';

interface TechniqueCoachModalProps {
  open: boolean;
  onClose: () => void;
  tracks: HarpTrackMeta[];
  selectedTrackId: string | null;
  onSelectTrack: (trackId: string) => void;
  report: TechniqueCoachReport | null;
  onPreviewRegion: (trackId: string, startSec: number, endSec: number) => void;
  onGenerateWeakDrill?: (holeStats: HoleDiagnosticStat[]) => void;
  history?: TechniqueHistoryEntry[];
  currentEntryId?: string | null;
  elderMode?: boolean;
}

const GRADE_STYLE: Record<TechniqueCoachReport['grade'], string> = {
  S: 'border-amber-400/60 bg-amber-500/20 text-amber-300',
  A: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300',
  B: 'border-sky-400/60 bg-sky-500/20 text-sky-300',
  C: 'border-slate-500/60 bg-slate-700/30 text-slate-300',
};

const SPOT_BADGE: Record<TechniqueSpot['severity'], string> = {
  good: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  warn: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  issue: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
};

function buildCurvePoints(values: number[], width: number, height: number, minVal: number, maxVal: number): string {
  if (values.length === 0) return '';
  const span = Math.max(1, maxVal - minVal);
  return values
    .map((v, idx) => {
      const x = values.length === 1 ? width / 2 : (idx / (values.length - 1)) * width;
      const normY = (v - minVal) / span;
      const y = height - Math.max(0, Math.min(1, normY)) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

const TechniqueRadarSvg: React.FC<{
  vibratoScore: number;
  bendScore: number;
  articulationScore: number;
  hasBend: boolean;
}> = ({ vibratoScore, bendScore, articulationScore, hasBend }) => {
  const cx = 92;
  const cy = 96;
  const maxR = 62;
  const angles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
  const scores = [
    vibratoScore / 100,
    (hasBend ? bendScore : articulationScore) / 100,
    articulationScore / 100,
  ];

  const ptAt = (angle: number, ratio: number) => [
    cx + Math.cos(angle) * maxR * ratio,
    cy + Math.sin(angle) * maxR * ratio,
  ];

  const dataPoly = angles
    .map((a, idx) => {
      const [x, y] = ptAt(a, Math.max(0.12, scores[idx]));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width="184" height="176" viewBox="0 0 184 176" className="mx-auto shrink-0">
      {[0.33, 0.66, 1].map((r) => {
        const ring = angles
          .map((a) => {
            const [x, y] = ptAt(a, r);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(' ');
        return (
          <polygon
            key={r}
            points={ring}
            fill="none"
            stroke="rgba(148,163,184,0.22)"
            strokeWidth="1"
          />
        );
      })}
      {angles.map((a, idx) => {
        const [x, y] = ptAt(a, 1);
        return (
          <line
            key={idx}
            x1={cx}
            y1={cy}
            x2={x}
            y2={y}
            stroke="rgba(148,163,184,0.25)"
            strokeWidth="1"
          />
        );
      })}
      <polygon
        points={dataPoly}
        fill="rgba(56,189,248,0.24)"
        stroke="#38bdf8"
        strokeWidth="2"
      />
      {angles.map((a, idx) => {
        const [x, y] = ptAt(a, Math.max(0.12, scores[idx]));
        return <circle key={idx} cx={x} cy={y} r="3.5" fill="#7dd3fc" />;
      })}
      <text x={cx} y="19" textAnchor="middle" fill="#cbd5e1" fontSize="11" fontWeight="600">
        颤音 {vibratoScore}
      </text>
      <text x="150" y="152" textAnchor="middle" fill="#cbd5e1" fontSize="11" fontWeight="600">
        压音 {hasBend ? bendScore : '—'}
      </text>
      <text x="34" y="152" textAnchor="middle" fill="#cbd5e1" fontSize="11" fontWeight="600">
        吐音 {articulationScore}
      </text>
    </svg>
  );
};

function formatDeltaBadge(label: string, delta: number | null, elderMode: boolean): React.ReactNode {
  if (delta === null) return null;
  const sign = delta > 0 ? `+${delta}` : `${delta}`;
  const cls =
    delta > 0
      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
      : delta < 0
        ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
        : 'border-slate-600/50 bg-slate-700/20 text-slate-300';
  return (
    <span
      className={`rounded-md border px-2 py-0.5 font-mono font-semibold ${
        elderMode ? 'text-xs' : 'text-[11px]'
      } ${cls}`}
    >
      {label} {sign}
    </span>
  );
}

export const TechniqueCoachModal: React.FC<TechniqueCoachModalProps> = ({
  open,
  onClose,
  tracks,
  selectedTrackId,
  onSelectTrack,
  report,
  onPreviewRegion,
  onGenerateWeakDrill,
  history = [],
  currentEntryId = null,
  elderMode = false,
}) => {
  if (!open || !report) return null;

  const activeTrackId = selectedTrackId || tracks[0]?.id || '';
  const hasBend = report.bend.detectedCount > 0;
  const hasVib = report.vibrato.detectedCount > 0;
  const currentEntry = currentEntryId
    ? history.find((item) => item.id === currentEntryId) ?? history[0] ?? null
    : history[0] ?? null;
  const delta = currentEntry ? computeTechniqueDelta(history, currentEntry) : null;
  const recentTrend = history.slice(0, 5).reverse();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#283042] bg-[#141821] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶栏 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#283042] bg-[#0c0e14] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40">
              <Award className="h-4 w-4" />
            </span>
            <div>
              <h2 className={`${elderMode ? 'text-base' : 'text-sm'} font-bold text-slate-100`}>
                {elderMode ? '演奏技巧点评' : '口琴演奏技巧教练 · 颤音 / 压音 / 吐音深度点评'}
              </h2>
              <p className={`${elderMode ? 'text-sm' : 'text-[11px]'} text-slate-400`}>{report.summary}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {tracks.length > 0 && (
              <select
                value={activeTrackId}
                onChange={(e) => onSelectTrack(e.target.value)}
                className="rounded-lg border border-[#283042] bg-[#141821] px-2.5 py-1 text-xs text-slate-200 outline-none focus:border-sky-400"
              >
                {tracks.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.name} ({tr.durationSec.toFixed(1)}s)
                  </option>
                ))}
              </select>
            )}
            <span
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-xs font-bold ${GRADE_STYLE[report.grade]}`}
            >
              {report.grade} 级 · {report.overallScore} 分
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/[0.06] hover:text-slate-100 transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 主内容滚动区 */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {delta && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#283042] bg-[#0c0e14] px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`${elderMode ? 'text-sm' : 'text-xs'} font-semibold text-slate-200`}>
                  {delta.sameSong ? '与上次同曲目对比' : '与上次诊断对比'}
                </span>
                <span className="font-mono text-[10px] text-slate-500">
                  ({delta.previousEntry.timestamp.slice(0, 10)} · {delta.previousEntry.overallScore}分)
                </span>
                {formatDeltaBadge('综合', delta.overallDelta, elderMode)}
                {!elderMode && (
                  <>
                    {formatDeltaBadge('颤音', delta.vibratoDelta, elderMode)}
                    {formatDeltaBadge('压音', delta.bendDelta, elderMode)}
                    {formatDeltaBadge('吐音', delta.articulationDelta, elderMode)}
                  </>
                )}
              </div>
              {recentTrend.length > 1 && (
                <div className="flex items-center gap-1 font-mono text-[10px] text-slate-400">
                  <span>近期:</span>
                  {recentTrend.map((item, idx) => (
                    <React.Fragment key={item.id}>
                      {idx > 0 && <span className="text-slate-600">→</span>}
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          currentEntry?.id === item.id
                            ? 'bg-sky-500/20 font-bold text-sky-300'
                            : 'bg-[#141821] text-slate-300'
                        }`}
                      >
                        {item.grade} {item.overallScore}
                      </span>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 雷达图 + 三大核心维度卡 */}
          <div className={`grid grid-cols-1 gap-3 ${elderMode ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
            {!elderMode && (
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#283042] bg-[#0c0e14] p-3">
                <TechniqueRadarSvg
                  vibratoScore={report.vibrato.score}
                  bendScore={report.bend.score}
                  articulationScore={report.articulation.score}
                  hasBend={hasBend}
                />
              </div>
            )}

            <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className={`inline-flex items-center gap-1.5 ${elderMode ? 'text-sm' : 'text-xs'} font-semibold text-sky-300`}>
                  <Waves className="h-3.5 w-3.5" />
                  {elderMode ? '颤音表现' : '颤音控制 (Vibrato)'}
                </span>
                <span className={`font-mono ${elderMode ? 'text-base' : 'text-sm'} font-bold text-slate-100`}>
                  {report.vibrato.score} 分
                </span>
              </div>
              {elderMode ? (
                <p className="text-xs text-slate-300">
                  {hasVib
                    ? `气息波动自然（约 ${report.vibrato.avgRateHz ?? '—'} 次/秒），长音较稳`
                    : `长音 ${report.vibrato.sustainedCount} 段，吹稳长音可慢慢加入颤音`}
                </p>
              ) : (
                <div className="space-y-1 text-[11px] text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-500">平均速率（理想 4.5–6.5）</span>
                    <span className="font-mono">
                      {report.vibrato.avgRateHz !== null ? `${report.vibrato.avgRateHz} Hz` : '未触发'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">音高幅度</span>
                    <span className="font-mono">
                      {report.vibrato.avgDepthCents !== null ? `±${report.vibrato.avgDepthCents} c` : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">周期规整度</span>
                    <span className="font-mono">
                      {hasVib ? `${report.vibrato.regularityPct}%` : `长音 ${report.vibrato.sustainedCount} 段`}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className={`inline-flex items-center gap-1.5 ${elderMode ? 'text-sm' : 'text-xs'} font-semibold text-amber-300`}>
                  <TrendingUp className="h-3.5 w-3.5" />
                  {elderMode ? '压音准度' : '压音落点 (Bend)'}
                </span>
                <span className={`font-mono ${elderMode ? 'text-base' : 'text-sm'} font-bold text-slate-100`}>
                  {hasBend ? `${report.bend.score} 分` : '未含压音'}
                </span>
              </div>
              {elderMode ? (
                <p className="text-xs text-slate-300">
                  {hasBend
                    ? `共检测到 ${report.bend.detectedCount} 处压音，平均偏差约 ${report.bend.avgAccuracyCents ?? 0} 音分`
                    : '本段未包含压音，可放心正常吹奏单音曲目'}
                </p>
              ) : (
                <div className="space-y-1 text-[11px] text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-500">滑入锁定耗时</span>
                    <span className="font-mono">
                      {report.bend.avgLockTimeMs !== null ? `${report.bend.avgLockTimeMs} ms` : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">压过头 (过冲)</span>
                    <span className="font-mono">
                      {report.bend.avgOvershootCents !== null ? `${report.bend.avgOvershootCents} c` : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">保持抖动 / 准度</span>
                    <span className="font-mono">
                      {report.bend.avgHoldStabilityCents !== null
                        ? `±${report.bend.avgHoldStabilityCents}c / ${report.bend.avgAccuracyCents}c`
                        : '—'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className={`inline-flex items-center gap-1.5 ${elderMode ? 'text-sm' : 'text-xs'} font-semibold text-emerald-300`}>
                  <Wind className="h-3.5 w-3.5" />
                  {elderMode ? '吐音与气息' : '吐音清晰度 (Articulation)'}
                </span>
                <span className={`font-mono ${elderMode ? 'text-base' : 'text-sm'} font-bold text-slate-100`}>
                  {report.articulation.score} 分
                </span>
              </div>
              {elderMode ? (
                <p className="text-xs text-slate-300">
                  音头清晰度 {report.articulation.separationPct}%，杂音漏气率 {report.articulation.airLeakPct}%
                </p>
              ) : (
                <div className="space-y-1 text-[11px] text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-500">平均起音响应</span>
                    <span className="font-mono">{report.articulation.avgAttackMs} ms</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">音头分离度</span>
                    <span className="font-mono">{report.articulation.separationPct}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">漏气杂音率</span>
                    <span className="font-mono">{report.articulation.airLeakPct}%</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 压音落点曲线 */}
          {!elderMode && hasBend && (
            <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  <Activity className="h-3.5 w-3.5" />
                  压音滑入与保持轨迹（虚线 = 0c 目标音高 · 绿带 = ±15c 精准区）
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {report.bend.instances.slice(0, 6).map((b, idx) => {
                  const pts = buildCurvePoints(b.curveCents, 220, 64, -75, 135);
                  const yTarget = (1 - (0 - -75) / 210) * 64;
                  const yTop = (1 - (15 - -75) / 210) * 64;
                  const yBot = (1 - (-15 - -75) / 210) * 64;
                  return (
                    <div
                      key={`bend-curve-${idx}`}
                      className="rounded-lg border border-[#283042] bg-[#141821] p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono font-semibold text-slate-200">
                          {b.holeLabel} 孔 ({b.noteName}) · {b.score}分
                        </span>
                        {activeTrackId && (
                          <button
                            type="button"
                            onClick={() =>
                              onPreviewRegion(
                                activeTrackId,
                                Math.max(0, b.startSec - 0.15),
                                b.endSec + 0.15
                              )
                            }
                            className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-300 hover:bg-sky-500/25"
                          >
                            <Play className="h-2.5 w-2.5" />
                            重听
                          </button>
                        )}
                      </div>
                      <svg width="220" height="64" viewBox="0 0 220 64" className="w-full rounded bg-[#0c0e14]">
                        <rect
                          x="0"
                          y={yTop}
                          width="220"
                          height={Math.max(2, yBot - yTop)}
                          fill="rgba(16,185,129,0.16)"
                        />
                        <line
                          x1="0"
                          y1={yTarget}
                          x2="220"
                          y2={yTarget}
                          stroke="rgba(52,211,153,0.65)"
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />
                        <polyline
                          fill="none"
                          stroke="#fbbf24"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={pts}
                        />
                      </svg>
                      <div className="flex justify-between font-mono text-[10px] text-slate-400">
                        <span>锁定 {b.lockTimeMs}ms</span>
                        <span>过冲 {b.overshootCents}c</span>
                        <span>抖动 ±{b.holdStabilityCents}c</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 颤音波动曲线 */}
          {!elderMode && hasVib && (
            <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3.5 space-y-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                <Waves className="h-3.5 w-3.5" />
                颤音周期波形预览
              </span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {report.vibrato.instances.slice(0, 6).map((v, idx) => {
                  const pts = buildCurvePoints(v.centsCurve, 220, 56, -70, 70);
                  return (
                    <div
                      key={`vib-curve-${idx}`}
                      className="rounded-lg border border-[#283042] bg-[#141821] p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono font-semibold text-slate-200">
                          {v.holeLabel} 孔 ({v.noteName}) · {v.rateHz}Hz
                        </span>
                        {activeTrackId && (
                          <button
                            type="button"
                            onClick={() =>
                              onPreviewRegion(
                                activeTrackId,
                                Math.max(0, v.startSec - 0.1),
                                v.endSec + 0.1
                              )
                            }
                            className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-300 hover:bg-sky-500/25"
                          >
                            <Play className="h-2.5 w-2.5" />
                            重听
                          </button>
                        )}
                      </div>
                      <svg width="220" height="56" viewBox="0 0 220 56" className="w-full rounded bg-[#0c0e14]">
                        <line
                          x1="0"
                          y1="28"
                          x2="220"
                          y2="28"
                          stroke="rgba(148,163,184,0.3)"
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />
                        <polyline
                          fill="none"
                          stroke="#38bdf8"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={pts}
                        />
                      </svg>
                      <div className="flex justify-between font-mono text-[10px] text-slate-400">
                        <span>幅度 ±{v.depthCents}c</span>
                        <span>规整度 {v.regularityPct}%</span>
                        <span>{v.score} 分</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 问题定位与重听建议列表 */}
          <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              片段诊断与练习建议
            </div>
            {report.highlights.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>本轨气息稳定、起音干脆且暂无明显技术瑕疵，继续保持！</span>
              </div>
            ) : (
              <div className="space-y-1.5">
                {report.highlights.map((spot) => (
                  <div
                    key={spot.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#283042] bg-[#141821] px-3 py-2"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${SPOT_BADGE[spot.severity]}`}
                        >
                          {spot.severity === 'good'
                            ? '亮点'
                            : spot.severity === 'warn'
                              ? '可优化'
                              : '待强化'}
                        </span>
                        <span className="text-xs font-semibold text-slate-100">{spot.title}</span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {spot.startSec}s – {spot.endSec}s
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">{spot.detail}</p>
                    </div>
                    {activeTrackId && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewRegion(
                            activeTrackId,
                            Math.max(0, spot.startSec - 0.15),
                            spot.endSec + 0.15
                          )
                        }
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 font-semibold text-sky-300 hover:bg-sky-500/25 transition ${
                          elderMode ? 'px-3.5 py-2 text-sm' : 'px-2.5 py-1 text-[11px]'
                        }`}
                      >
                        <Play className={elderMode ? 'h-3.5 w-3.5' : 'h-3 w-3'} />
                        定位重听
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 底栏 */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#283042] bg-[#0c0e14] px-5 py-3">
          <span className="text-[11px] text-slate-400">
            参考标准：腹式/咽喉颤音理想速率 4.5–6.5 Hz · 起音响应 &le; 55ms · 压音偏差 &le; ±15 cents
          </span>
          <div className="flex items-center gap-2">
            {report.weakHoleStats.length > 0 && onGenerateWeakDrill && (
              <button
                type="button"
                onClick={() => onGenerateWeakDrill(report.weakHoleStats)}
                className={`inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 font-semibold text-amber-200 hover:bg-amber-500/30 transition ${
                  elderMode ? 'px-4 py-2.5 text-sm' : 'px-3 py-1.5 text-xs'
                }`}
              >
                <Target className={elderMode ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
                生成薄弱孔专项跟吹训练 ({report.weakHoleStats.length} 孔)
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={`rounded-lg border border-[#283042] bg-[#141821] text-slate-300 hover:text-white transition ${
                elderMode ? 'px-4 py-2.5 text-sm font-semibold' : 'px-3 py-1.5 text-xs'
              }`}
            >
              关闭
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
