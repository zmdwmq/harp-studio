import React from 'react';
import { Award, ChevronRight, Download, Flame, GraduationCap, Sparkles, Target } from 'lucide-react';
import type { CurriculumSessionOutcome } from '../core/curriculumProgress';
import type { CurriculumDayLesson } from '../core/gradedCurriculum';
import type { WeakHoleDrillPlan } from '../core/weakHoleDrill';
import type { PracticeBadgeStatus, StrictStreakResult } from '../core/practiceStats';
import { PracticeReport } from '../core/tabParser';
import { downloadScoreCardPng } from '../core/shareCard';
import { Button, Card, Modal, Pill } from './ui';

export interface PracticePbSummary {
  bestScore: number;
  bestGrade: 'S' | 'A' | 'B' | 'C';
  playCount: number;
  lastScores: number[];
}

interface PracticeReportModalProps {
  report: PracticeReport;
  isNewPb: boolean;
  pb?: PracticePbSummary;
  streak?: StrictStreakResult | null;
  newlyUnlockedBadges?: PracticeBadgeStatus[];
  curriculumOutcome?: CurriculumSessionOutcome | null;
  weakHoleDrillPlan?: WeakHoleDrillPlan | null;
  onStartNextLesson?: (lesson: CurriculumDayLesson) => void;
  onStartWeakHoleDrill?: (plan: WeakHoleDrillPlan) => void;
  onClose: () => void;
}

export const PracticeReportModal: React.FC<PracticeReportModalProps> = ({
  report,
  isNewPb,
  pb,
  streak,
  newlyUnlockedBadges = [],
  curriculumOutcome = null,
  weakHoleDrillPlan = null,
  onStartNextLesson,
  onStartWeakHoleDrill,
  onClose,
}) => {
  const drillPlan = curriculumOutcome?.weakDrillPlan ?? weakHoleDrillPlan;
  return (
    <Modal
      open={true}
      onClose={onClose}
      size="md"
      icon={<Award className="h-5 w-5 text-amber-400" />}
      title="练琴得分报告"
      bodyClassName="space-y-4"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          {drillPlan && onStartWeakHoleDrill && (
            <Button
              type="button"
              variant="subtle"
              size="md"
              onClick={() => onStartWeakHoleDrill(drillPlan)}
              leftIcon={<Target className="h-3.5 w-3.5 text-amber-400" />}
            >
              专项加练薄弱孔位
            </Button>
          )}
          {curriculumOutcome?.passed && curriculumOutcome.nextLesson && onStartNextLesson && (
            <Button
              type="button"
              variant="success"
              size="md"
              onClick={() => onStartNextLesson(curriculumOutcome.nextLesson!)}
              rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
            >
              进入下一课 (Day {curriculumOutcome.nextLesson.day})
            </Button>
          )}
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => downloadScoreCardPng(report)}
            leftIcon={<Download className="h-3.5 w-3.5" />}
          >
            保存打卡图 (.png)
          </Button>
        </div>
      }
    >
      <Card variant="inset" padding="md" className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 text-hs-sm text-hs-muted">
            <span>{report.songTitle}</span>
            {isNewPb && (
              <Pill variant="warning" size="2xs" className="font-bold">
                🎉 新纪录
              </Pill>
            )}
          </div>
          <div className="mt-1 font-mono text-4xl font-black text-hs-text">
            {report.totalScore} <span className="text-hs-md font-normal text-hs-muted">/ 100</span>
          </div>
          <div className="mt-1 text-hs-xs text-hs-muted">
            命中率 {report.hitRatePct}% · 平均偏差 ±{report.avgAbsCents}¢
          </div>
          {pb && (
            <div className="mt-1 text-hs-xs text-hs-good-fg/90">
              历史最佳：{pb.bestScore} ({pb.bestGrade}) · 累计练习 {pb.playCount} 次
              {pb.lastScores.length > 1 && ` · 近${pb.lastScores.length}次: ${pb.lastScores.join(' → ')}`}
            </div>
          )}
        </div>
        <div
          className={`flex h-16 w-16 items-center justify-center rounded-full border-4 font-mono text-3xl font-black ${
            report.grade === 'S'
              ? 'border-amber-400 text-hs-warn-fg bg-hs-warn-soft'
              : report.grade === 'A'
                ? 'border-emerald-400 text-hs-good-fg bg-hs-good-soft'
                : 'border-sky-400 text-hs-accent bg-hs-accent-soft'
          }`}
        >
          {report.grade}
        </div>
      </Card>

      <div className="grid grid-cols-3 gap-2 text-center text-hs-sm">
        <Card variant="inset" padding="none" className="py-2">
          <div className="font-mono text-hs-lg font-bold text-emerald-400">
            {report.perfectCount}
          </div>
          <div className="text-hs-2xs text-hs-muted">完美 (≤15¢)</div>
        </Card>
        <Card variant="inset" padding="none" className="py-2">
          <div className="font-mono text-hs-lg font-bold text-sky-400">{report.goodCount}</div>
          <div className="text-hs-2xs text-hs-muted">良好命中</div>
        </Card>
        <Card variant="inset" padding="none" className="py-2">
          <div className="font-mono text-hs-lg font-bold text-rose-400">{report.missCount}</div>
          <div className="text-hs-2xs text-hs-muted">偏离 / 漏吹</div>
        </Card>
      </div>

      {report.pitchCurve && report.pitchCurve.length > 2 && (() => {
        const curve = report.pitchCurve;
        const midis: number[] = [];
        for (const p of curve) {
          if (p.targetMidi !== null) midis.push(p.targetMidi);
          if (p.actualMidi !== null) midis.push(p.actualMidi);
        }
        if (midis.length === 0) return null;
        const minMidi = Math.floor(Math.min(...midis)) - 1;
        const maxMidi = Math.ceil(Math.max(...midis)) + 1;
        const spanMidi = Math.max(2, maxMidi - minMidi);
        const minBeat = curve[0].beat;
        const maxBeat = Math.max(minBeat + 0.5, curve[curve.length - 1].beat);
        const W = 420;
        const H = 120;
        const padL = 28;
        const padR = 8;
        const padT = 10;
        const padB = 16;
        const plotW = W - padL - padR;
        const plotH = H - padT - padB;
        const xOf = (b: number) => padL + ((b - minBeat) / (maxBeat - minBeat)) * plotW;
        const yOf = (m: number) => padT + (1 - (m - minMidi) / spanMidi) * plotH;

        const targetSegments: string[] = [];
        let curTarget: string[] = [];
        const actualSegments: string[] = [];
        let curActual: string[] = [];

        for (const p of curve) {
          const x = xOf(p.beat).toFixed(1);
          if (p.targetMidi !== null) {
            curTarget.push(`${x},${yOf(p.targetMidi).toFixed(1)}`);
          } else if (curTarget.length > 0) {
            targetSegments.push(curTarget.join(' '));
            curTarget = [];
          }
          if (p.actualMidi !== null) {
            curActual.push(`${x},${yOf(p.actualMidi).toFixed(1)}`);
          } else if (curActual.length > 0) {
            actualSegments.push(curActual.join(' '));
            curActual = [];
          }
        }
        if (curTarget.length > 0) targetSegments.push(curTarget.join(' '));
        if (curActual.length > 0) actualSegments.push(curActual.join(' '));

        const hasBends = curve.some((p) => p.isBend);

        return (
          <Card variant="inset" padding="sm" className="space-y-1.5">
            <div className="flex items-center justify-between text-hs-xs">
              <span className="font-semibold text-hs-accent">
                {hasBends ? '压音 / 音高复盘曲线' : '音高轨迹复盘对比'}
              </span>
              <div className="flex items-center gap-3 text-hs-2xs text-hs-muted">
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-0.5 w-3 border-t border-dashed border-sky-400" />
                  目标音高
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-0.5 w-3 bg-emerald-400" />
                  实吹轨迹
                </span>
              </div>
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-28 overflow-visible">
              <line x1={padL} y1={padT} x2={W - padR} y2={padT} stroke="#1e293b" strokeWidth="1" />
              <line x1={padL} y1={padT + plotH / 2} x2={W - padR} y2={padT + plotH / 2} stroke="#1e293b" strokeWidth="1" strokeDasharray="2 3" />
              <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="#1e293b" strokeWidth="1" />
              <text x={padL - 4} y={padT + 4} textAnchor="end" fontSize="8" fill="#64748b">高</text>
              <text x={padL - 4} y={H - padB} textAnchor="end" fontSize="8" fill="#64748b">低</text>
              {targetSegments.map((pts, i) => (
                <polyline
                  key={`t-${i}`}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                  opacity="0.8"
                  points={pts}
                />
              ))}
              {actualSegments.map((pts, i) => (
                <polyline
                  key={`a-${i}`}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={pts}
                />
              ))}
              <text x={padL} y={H - 3} fontSize="8" fill="#64748b">起点</text>
              <text x={W - padR} y={H - 3} textAnchor="end" fontSize="8" fill="#64748b">终点</text>
            </svg>
          </Card>
        );
      })()}

      {streak && (
        <Card variant="inset" padding="sm" className="space-y-1.5 border-emerald-500/25">
          <div className="flex items-center justify-between text-hs-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-hs-text">
              <Flame className="h-3.5 w-3.5 text-amber-400" />
              {streak.currentStreak > 0
                ? `已连续打卡 ${streak.currentStreak} 天`
                : '今日练琴累计中'}
            </span>
            <span className="font-mono text-hs-2xs text-hs-muted">
              今日 {Math.floor(streak.todaySeconds / 60)}/{streak.todayGoalMinutes} 分钟 · {streak.todayGoalPct}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-hs-bg">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all"
              style={{ width: `${Math.min(100, streak.todayGoalPct)}%` }}
            />
          </div>
        </Card>
      )}

      {newlyUnlockedBadges.length > 0 && (
        <Card variant="inset" padding="sm" className="space-y-1.5 border-amber-400/45 bg-amber-500/10">
          <div className="inline-flex items-center gap-1.5 text-hs-xs font-bold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>解锁新成就徽章！</span>
          </div>
          <div className="space-y-1">
            {newlyUnlockedBadges.map((b) => (
              <div key={b.id} className="text-hs-xs text-hs-text">
                🏅 <span className="font-semibold">{b.title}</span>
                <span className="text-hs-muted"> — {b.description}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {report.diagnostics && report.diagnostics.length > 0 && (
        <Card variant="inset" padding="sm" className="space-y-2 border-amber-500/30 bg-amber-500/5">
          <div className="font-semibold text-hs-warn-fg text-hs-sm">演奏诊断与改进建议</div>
          <div className="space-y-1.5">
            {report.diagnostics.map((d) => (
              <div
                key={d.kind}
                className="rounded-lg border border-hs-border/60 bg-hs-bg/70 px-2.5 py-2 text-hs-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-hs-text">{d.title}</span>
                  {d.exampleNotes.length > 0 && (
                    <span className="font-mono text-[10px] text-hs-muted">
                      常见于: {d.exampleNotes.join(' / ')}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-hs-sub leading-relaxed">{d.tip}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {curriculumOutcome && (
        <Card
          variant="inset"
          padding="sm"
          className={`space-y-1 ${
            curriculumOutcome.passed
              ? 'border-emerald-500/40 bg-emerald-500/10'
              : 'border-amber-500/35 bg-amber-500/10'
          }`}
        >
          <div className="inline-flex items-center gap-1.5 text-hs-xs font-bold text-hs-text">
            <GraduationCap className="h-3.5 w-3.5 text-emerald-400" />
            <span>
              {curriculumOutcome.passed
                ? curriculumOutcome.newlyCompleted
                  ? `🎉 Day ${curriculumOutcome.activeDay} 自动通关！已推进 30 天路线`
                  : `✓ Day ${curriculumOutcome.activeDay} 达标复习（${curriculumOutcome.completedDays.length}/30 天）`
                : `Day ${curriculumOutcome.activeDay} 暂未达标（需 ≥ 75 分自动通关）`}
            </span>
          </div>
          {curriculumOutcome.passed && curriculumOutcome.allCompleted && (
            <div className="text-hs-xs text-hs-good-fg">
              恭喜完成全部 30 天课程挑战！
            </div>
          )}
        </Card>
      )}

      {report.weakSpots.length > 0 && (
        <Card variant="inset" padding="sm" className="text-hs-sm space-y-1">
          <div className="font-semibold text-hs-warn-fg">重点练习建议</div>
          {report.weakSpots.map((w, idx) => (
            <div key={idx} className="text-hs-xs text-hs-sub">
              • {w}
            </div>
          ))}
        </Card>
      )}
    </Modal>
  );
};
