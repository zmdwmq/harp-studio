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
} from 'lucide-react';
import type { HarpTrackMeta } from '../audio/AudioEngine';
import type { HoleDiagnosticStat } from '../core/pluginSystem';
import type { TechniqueCoachReport, TechniqueSpot } from '../core/techniqueCoach';
import { computeTechniqueDelta, type TechniqueHistoryEntry } from '../core/techniqueHistory';
import { Button, Card, Modal } from './ui';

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
}

const GRADE_STYLE: Record<TechniqueCoachReport['grade'], string> = {
  S: 'border-amber-400/60 bg-amber-500/20 text-hs-warn-fg',
  A: 'border-emerald-400/60 bg-emerald-500/20 text-hs-good-fg',
  B: 'border-sky-400/60 bg-sky-500/20 text-hs-accent',
  C: 'border-hs-border-strong bg-hs-surface-3 text-hs-sub',
};

const SPOT_BADGE: Record<TechniqueSpot['severity'], string> = {
  good: 'border-emerald-500/40 bg-hs-good-soft text-hs-good-fg',
  warn: 'border-amber-500/40 bg-hs-warn-soft text-hs-warn-fg',
  issue: 'border-rose-500/40 bg-hs-danger-soft text-hs-danger-fg',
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

function formatDeltaBadge(label: string, delta: number | null): React.ReactNode {
  if (delta === null) return null;
  const sign = delta > 0 ? `+${delta}` : `${delta}`;
  const cls =
    delta > 0
      ? 'border-emerald-500/40 bg-hs-good-soft text-hs-good-fg'
      : delta < 0
        ? 'border-rose-500/40 bg-hs-danger-soft text-hs-danger-fg'
        : 'border-hs-border-strong bg-hs-surface-3 text-hs-sub';
  return (
    <span className={`rounded-hs-control border px-2 py-0.5 font-mono text-hs-xs font-semibold ${cls}`}>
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
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      className="max-h-[88vh]"
      icon={
        <span className="flex h-8 w-8 items-center justify-center rounded-hs-card bg-amber-500/20 text-hs-warn-fg ring-1 ring-amber-400/40">
          <Award className="h-4 w-4" />
        </span>
      }
      title="口琴演奏技巧教练 · 颤音 / 压音 / 吐音深度点评"
      subtitle={report.summary}
      headerExtra={
        <div className="flex items-center gap-2">
          {tracks.length > 0 && (
            <select
              value={activeTrackId}
              onChange={(e) => onSelectTrack(e.target.value)}
              className="rounded-hs-control border border-hs-border bg-hs-bg px-2.5 py-1 text-hs-sm text-hs-text outline-none focus:border-sky-400"
            >
              {tracks.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {tr.name} ({tr.durationSec.toFixed(1)}s)
                </option>
              ))}
            </select>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-hs-control border px-2.5 py-1 font-mono text-hs-sm font-bold ${GRADE_STYLE[report.grade]}`}
          >
            {report.grade} 级 · {report.overallScore} 分
          </span>
        </div>
      }
      bodyClassName="space-y-4"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-hs-xs text-hs-muted">
            参考标准：腹式/咽喉颤音理想速率 4.5–6.5 Hz · 起音响应 &le; 55ms · 压音偏差 &le; ±15 cents
          </span>
          <div className="flex items-center gap-2">
            {report.weakHoleStats.length > 0 && onGenerateWeakDrill && (
              <Button
                type="button"
                variant="warning"
                size="md"
                onClick={() => onGenerateWeakDrill(report.weakHoleStats)}
                leftIcon={<Target className="h-3.5 w-3.5" />}
                className="font-semibold text-amber-200"
              >
                生成薄弱孔专项跟吹训练 ({report.weakHoleStats.length} 孔)
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onClose}
            >
              关闭
            </Button>
          </div>
        </div>
      }
    >
      {delta && (
        <Card variant="inset" padding="none" className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-hs-sm font-semibold text-hs-text">
              {delta.sameSong ? '与上次同曲目对比' : '与上次诊断对比'}
            </span>
            <span className="font-mono text-hs-2xs text-hs-muted">
              ({delta.previousEntry.timestamp.slice(0, 10)} · {delta.previousEntry.overallScore}分)
            </span>
            {formatDeltaBadge('综合', delta.overallDelta)}
            {formatDeltaBadge('颤音', delta.vibratoDelta)}
            {formatDeltaBadge('压音', delta.bendDelta)}
            {formatDeltaBadge('吐音', delta.articulationDelta)}
          </div>
          {recentTrend.length > 1 && (
            <div className="flex items-center gap-1 font-mono text-hs-2xs text-hs-muted">
              <span>近期:</span>
              {recentTrend.map((item, idx) => (
                <React.Fragment key={item.id}>
                  {idx > 0 && <span className="text-hs-muted">→</span>}
                  <span
                    className={`rounded px-1.5 py-0.5 ${
                      currentEntry?.id === item.id
                        ? 'bg-sky-500/20 font-bold text-hs-accent'
                        : 'bg-hs-panel text-hs-sub'
                    }`}
                  >
                    {item.grade} {item.overallScore}
                  </span>
                </React.Fragment>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* 雷达图 + 三大核心维度卡 */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
        <Card variant="inset" padding="sm" className="flex flex-col items-center justify-center">
          <TechniqueRadarSvg
            vibratoScore={report.vibrato.score}
            bendScore={report.bend.score}
            articulationScore={report.articulation.score}
            hasBend={hasBend}
          />
        </Card>

        <Card variant="inset" padding="sm" className="p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-hs-sm font-semibold text-hs-accent">
              <Waves className="h-3.5 w-3.5" />
              颤音控制 (Vibrato)
            </span>
            <span className="font-mono text-hs-md font-bold text-hs-text">
              {report.vibrato.score} 分
            </span>
          </div>
          <div className="space-y-1 text-hs-xs text-hs-sub">
            <div className="flex justify-between">
              <span className="text-hs-muted">平均速率（理想 4.5–6.5）</span>
              <span className="font-mono">
                {report.vibrato.avgRateHz !== null ? `${report.vibrato.avgRateHz} Hz` : '未触发'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-hs-muted">音高幅度</span>
              <span className="font-mono">
                {report.vibrato.avgDepthCents !== null ? `±${report.vibrato.avgDepthCents} c` : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-hs-muted">周期规整度</span>
              <span className="font-mono">
                {hasVib ? `${report.vibrato.regularityPct}%` : `长音 ${report.vibrato.sustainedCount} 段`}
              </span>
            </div>
          </div>
        </Card>

        <Card variant="inset" padding="sm" className="p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-hs-sm font-semibold text-hs-warn-fg">
              <TrendingUp className="h-3.5 w-3.5" />
              压音落点 (Bend)
            </span>
            <span className="font-mono text-hs-md font-bold text-hs-text">
              {hasBend ? `${report.bend.score} 分` : '未含压音'}
            </span>
          </div>
          <div className="space-y-1 text-hs-xs text-hs-sub">
            <div className="flex justify-between">
              <span className="text-hs-muted">滑入锁定耗时</span>
              <span className="font-mono">
                {report.bend.avgLockTimeMs !== null ? `${report.bend.avgLockTimeMs} ms` : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-hs-muted">压过头 (过冲)</span>
              <span className="font-mono">
                {report.bend.avgOvershootCents !== null ? `${report.bend.avgOvershootCents} c` : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-hs-muted">保持抖动 / 准度</span>
              <span className="font-mono">
                {report.bend.avgHoldStabilityCents !== null
                  ? `±${report.bend.avgHoldStabilityCents}c / ${report.bend.avgAccuracyCents}c`
                  : '—'}
              </span>
            </div>
          </div>
        </Card>

        <Card variant="inset" padding="sm" className="p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-hs-sm font-semibold text-hs-good-fg">
              <Wind className="h-3.5 w-3.5" />
              吐音清晰度 (Articulation)
            </span>
            <span className="font-mono text-hs-md font-bold text-hs-text">
              {report.articulation.score} 分
            </span>
          </div>
          <div className="space-y-1 text-hs-xs text-hs-sub">
            <div className="flex justify-between">
              <span className="text-hs-muted">平均起音响应</span>
              <span className="font-mono">{report.articulation.avgAttackMs} ms</span>
            </div>
            <div className="flex justify-between">
              <span className="text-hs-muted">音头分离度</span>
              <span className="font-mono">{report.articulation.separationPct}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-hs-muted">漏气杂音率</span>
              <span className="font-mono">{report.articulation.airLeakPct}%</span>
            </div>
          </div>
        </Card>
      </div>

      {/* 半音阶专属四维评分卡（推杆 / 3·7孔换气 / 八度 / 颤音） */}
      {report.chromatic && (
        <div className="space-y-2">
          <div className="text-hs-xs font-semibold text-teal-300">
            半音阶专项评分（推杆干净度 / 3·7孔同音换气 / 八度准度 / 颤音）
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <Card variant="inset" padding="sm" className="p-3 space-y-1">
              <div className="flex items-center justify-between text-hs-xs">
                <span className="font-semibold text-teal-300">⇥ 推杆干净度</span>
                <span className="font-mono font-bold text-hs-text">
                  {report.chromatic.slideCleanlinessScore} 分
                </span>
              </div>
              <div className="text-hs-2xs text-hs-muted">
                推杆音 {report.chromatic.slideTransitionCount} 处 · 滑移{' '}
                {report.chromatic.avgSlideSlipCents !== null
                  ? `${report.chromatic.avgSlideSlipCents}c / ${report.chromatic.avgSlideGlitchMs}ms`
                  : '—'}
              </div>
            </Card>
            <Card variant="inset" padding="sm" className="p-3 space-y-1">
              <div className="flex items-center justify-between text-hs-xs">
                <span className="font-semibold text-hs-accent">3·7 孔换气平顺</span>
                <span className="font-mono font-bold text-hs-text">
                  {report.chromatic.repeatHoleBreathScore} 分
                </span>
              </div>
              <div className="text-hs-2xs text-hs-muted">
                反转 {report.chromatic.repeatHoleTransitionCount} 次 · 换气间隙{' '}
                {report.chromatic.avgBreathGapMs !== null
                  ? `${report.chromatic.avgBreathGapMs} ms`
                  : '—'}
              </div>
            </Card>
            <Card variant="inset" padding="sm" className="p-3 space-y-1">
              <div className="flex items-center justify-between text-hs-xs">
                <span className="font-semibold text-hs-good-fg">八度跨度准度</span>
                <span className="font-mono font-bold text-hs-text">
                  {report.chromatic.octaveAccuracyScore} 分
                </span>
              </div>
              <div className="text-hs-2xs text-hs-muted">
                大跳 {report.chromatic.octaveLeapCount} 次 · 落点偏差{' '}
                {report.chromatic.avgOctaveErrorCents !== null
                  ? `±${report.chromatic.avgOctaveErrorCents}c`
                  : '—'}
              </div>
            </Card>
            <Card variant="inset" padding="sm" className="p-3 space-y-1">
              <div className="flex items-center justify-between text-hs-xs">
                <span className="font-semibold text-hs-warn-fg">半音阶颤音</span>
                <span className="font-mono font-bold text-hs-text">
                  {report.chromatic.vibratoScore} 分
                </span>
              </div>
              <div className="text-hs-2xs text-hs-muted">
                {report.vibrato.avgRateHz !== null
                  ? `${report.vibrato.avgRateHz} Hz · ±${report.vibrato.avgDepthCents}c`
                  : '未检出明显长音颤音'}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* 压音落点曲线 */}
      {hasBend && (
        <Card variant="inset" padding="sm" className="p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-hs-sm font-semibold text-hs-warn-fg">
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
                <Card
                  key={`bend-curve-${idx}`}
                  variant="panel"
                  padding="none"
                  className="p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-hs-xs">
                    <span className="font-mono font-semibold text-hs-text">
                      {b.holeLabel} 孔 ({b.noteName}) · {b.score}分
                    </span>
                    {activeTrackId && (
                      <Button
                        type="button"
                        size="xs"
                        variant="accent-soft"
                        onClick={() =>
                          onPreviewRegion(
                            activeTrackId,
                            Math.max(0, b.startSec - 0.15),
                            b.endSec + 0.15
                          )
                        }
                        leftIcon={<Play className="h-2.5 w-2.5" />}
                        className="px-1.5 py-0.5"
                      >
                        重听
                      </Button>
                    )}
                  </div>
                  <svg width="220" height="64" viewBox="0 0 220 64" className="w-full rounded bg-hs-bg">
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
                  <div className="flex justify-between font-mono text-hs-2xs text-hs-muted">
                    <span>锁定 {b.lockTimeMs}ms</span>
                    <span>过冲 {b.overshootCents}c</span>
                    <span>抖动 ±{b.holdStabilityCents}c</span>
                  </div>
                </Card>
              );
            })}
          </div>
        </Card>
      )}

      {/* 颤音波动曲线 */}
      {hasVib && (
        <Card variant="inset" padding="sm" className="p-3.5 space-y-2.5">
          <span className="inline-flex items-center gap-1.5 text-hs-sm font-semibold text-hs-accent">
            <Waves className="h-3.5 w-3.5" />
            颤音周期波形预览
          </span>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {report.vibrato.instances.slice(0, 6).map((v, idx) => {
              const pts = buildCurvePoints(v.centsCurve, 220, 56, -70, 70);
              return (
                <Card
                  key={`vib-curve-${idx}`}
                  variant="panel"
                  padding="none"
                  className="p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-hs-xs">
                    <span className="font-mono font-semibold text-hs-text">
                      {v.holeLabel} 孔 ({v.noteName}) · {v.rateHz}Hz
                    </span>
                    {activeTrackId && (
                      <Button
                        type="button"
                        size="xs"
                        variant="accent-soft"
                        onClick={() =>
                          onPreviewRegion(
                            activeTrackId,
                            Math.max(0, v.startSec - 0.1),
                            v.endSec + 0.1
                          )
                        }
                        leftIcon={<Play className="h-2.5 w-2.5" />}
                        className="px-1.5 py-0.5"
                      >
                        重听
                      </Button>
                    )}
                  </div>
                  <svg width="220" height="56" viewBox="0 0 220 56" className="w-full rounded bg-hs-bg">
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
                  <div className="flex justify-between font-mono text-hs-2xs text-hs-muted">
                    <span>幅度 ±{v.depthCents}c</span>
                    <span>规整度 {v.regularityPct}%</span>
                    <span>{v.score} 分</span>
                  </div>
                </Card>
              );
            })}
          </div>
        </Card>
      )}

      {/* 问题定位与重听建议列表 */}
      <Card variant="inset" padding="sm" className="p-3.5 space-y-2">
        <div className="flex items-center gap-1.5 text-hs-sm font-semibold text-hs-text">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          片段诊断与练习建议
        </div>
        {report.highlights.length === 0 ? (
          <div className="flex items-center gap-2 rounded-hs-control border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-hs-sm text-hs-good-fg">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>本轨气息稳定、起音干脆且暂无明显技术瑕疵，继续保持！</span>
          </div>
        ) : (
          <div className="space-y-1.5">
            {report.highlights.map((spot) => (
              <div
                key={spot.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-hs-control border border-hs-border bg-hs-panel px-3 py-2"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded border px-1.5 py-0.5 text-hs-2xs font-semibold ${SPOT_BADGE[spot.severity]}`}
                    >
                      {spot.severity === 'good'
                        ? '亮点'
                        : spot.severity === 'warn'
                          ? '可优化'
                          : '待强化'}
                    </span>
                    <span className="text-hs-sm font-semibold text-hs-text">{spot.title}</span>
                    <span className="font-mono text-hs-2xs text-hs-muted">
                      {spot.startSec}s – {spot.endSec}s
                    </span>
                  </div>
                  <p className="text-hs-xs text-hs-muted">{spot.detail}</p>
                </div>
                {activeTrackId && (
                  <Button
                    type="button"
                    variant="accent-soft"
                    size="xs"
                    onClick={() =>
                      onPreviewRegion(
                        activeTrackId,
                        Math.max(0, spot.startSec - 0.15),
                        spot.endSec + 0.15
                      )
                    }
                    leftIcon={<Play className="h-3 w-3" />}
                    className="py-1 text-hs-xs font-semibold"
                  >
                    定位重听
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </Modal>
  );
};
