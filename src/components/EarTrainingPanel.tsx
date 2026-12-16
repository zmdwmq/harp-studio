import React from 'react';
import {
  Ear,
  Play,
  Volume2,
  SkipForward,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  CheckCircle2,
} from 'lucide-react';
import {
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
} from '../core/harmonicaMap';
import {
  EarTrainingMode,
  EarTrainingQuestion,
  HoleAccuracyStat,
  buildEarTrainingPool,
  evaluateEarTrainingMatch,
  generateEarTrainingQuestion,
  updateHoleAccuracyStats,
} from '../core/earTraining';
import { GuideMelodySynth } from '../audio/guideSynth';
import { safeStorageSetItem } from '../core/storageMigration';

const EAR_STATS_STORAGE_KEY = 'harpstudio_ear_training_stats_v1';

function loadEarStats(): Record<string, HoleAccuracyStat> {
  try {
    const raw = localStorage.getItem(EAR_STATS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, HoleAccuracyStat>) : {};
  } catch {
    return {};
  }
}

interface EarTrainingPanelProps {
  harmonicaType: HarmonicaType;
  harpKey: HarmonicaKey;
  diatonicTuning: DiatonicTuning;
  chromaticTuning: ChromaticTuning;
  customHolesC?: HarmonicaHole[];
  match: PitchMatchResult | null;
  micActive: boolean;
  onEnsureMic: () => Promise<void>;
  onStatusMessage: (msg: string) => void;
  embedded?: boolean;
  getSharedAudioContext?: () => AudioContext | null;
}

export const EarTrainingPanel: React.FC<EarTrainingPanelProps> = ({
  harmonicaType,
  harpKey,
  diatonicTuning,
  chromaticTuning,
  customHolesC,
  match,
  micActive,
  onEnsureMic,
  onStatusMessage,
  embedded = false,
  getSharedAudioContext,
}) => {
  const [collapsedState, setCollapsed] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem('harpstudio_ear_collapsed_v1') !== '0';
    } catch {
      return true;
    }
  });
  const collapsed = embedded ? false : collapsedState;
  const [mode, setMode] = React.useState<EarTrainingMode>('bend_focus');
  const [showAnswer, setShowAnswer] = React.useState(false);
  const [isTraining, setIsTraining] = React.useState(false);
  const [question, setQuestion] = React.useState<EarTrainingQuestion | null>(null);
  const [stepIdx, setStepIdx] = React.useState(0);
  const [streak, setStreak] = React.useState(0);
  const [feedback, setFeedback] = React.useState<string>('');
  const [weakOnly, setWeakOnly] = React.useState(false);
  const [holdProgressPct, setHoldProgressPct] = React.useState(0);
  const [statsMap, setStatsMap] = React.useState<Record<string, HoleAccuracyStat>>(() =>
    loadEarStats()
  );

  const sharedCtxGetterRef = React.useRef(getSharedAudioContext);
  sharedCtxGetterRef.current = getSharedAudioContext;
  const synthRef = React.useRef<GuideMelodySynth | null>(null);
  if (!synthRef.current) {
    synthRef.current = new GuideMelodySynth(() => sharedCtxGetterRef.current?.() ?? null);
  }
  const holdFramesRef = React.useRef(0);
  const nextTimerRef = React.useRef<number | null>(null);
  const phraseTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
      if (phraseTimerRef.current !== null) window.clearTimeout(phraseTimerRef.current);
      synthRef.current?.dispose();
    };
  }, []);

  const pool = React.useMemo(
    () =>
      buildEarTrainingPool(
        harmonicaType,
        harpKey,
        diatonicTuning,
        chromaticTuning,
        customHolesC,
        mode
      ),
    [harmonicaType, harpKey, diatonicTuning, chromaticTuning, customHolesC, mode]
  );

  const playQuestionAudio = React.useCallback((q: EarTrainingQuestion) => {
    if (phraseTimerRef.current !== null) {
      window.clearTimeout(phraseTimerRef.current);
      phraseTimerRef.current = null;
    }
    const synth = synthRef.current;
    if (!synth || q.targets.length === 0) return;
    synth.playNote(q.targets[0].midi, 0.52);
    if (q.targets.length > 1) {
      phraseTimerRef.current = window.setTimeout(() => {
        phraseTimerRef.current = null;
        synth.playNote(q.targets[1].midi, 0.55);
      }, 560);
    }
  }, []);

  const issueNextQuestion = React.useCallback(
    (nextMode: EarTrainingMode = mode) => {
      if (nextTimerRef.current !== null) {
        window.clearTimeout(nextTimerRef.current);
        nextTimerRef.current = null;
      }
      const nextPool = buildEarTrainingPool(
        harmonicaType,
        harpKey,
        diatonicTuning,
        chromaticTuning,
        customHolesC,
        nextMode
      );
      const q = generateEarTrainingQuestion(nextPool, nextMode, Math.random, statsMap, weakOnly);
      holdFramesRef.current = 0;
      setHoldProgressPct(0);
      setQuestion(q);
      setStepIdx(0);
      setFeedback('');
      playQuestionAudio(q);
    },
    [harmonicaType, harpKey, diatonicTuning, chromaticTuning, customHolesC, mode, playQuestionAudio, statsMap, weakOnly]
  );

  React.useEffect(() => {
    return () => {
      if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
      if (phraseTimerRef.current !== null) window.clearTimeout(phraseTimerRef.current);
    };
  }, []);

  // 实时音高判分
  React.useEffect(() => {
    if (!isTraining || !question || question.targets.length === 0) return;
    const currentTarget = question.targets[stepIdx];
    if (!currentTarget) return;

    const isLadder = question.mode === 'bend_ladder';
    const tolerance = isLadder ? 22 : 40;
    const requiredFrames = isLadder ? 8 : 3;

    const { hit, absCents } = evaluateEarTrainingMatch(currentTarget, match, tolerance);
    if (!hit) {
      holdFramesRef.current = Math.max(0, holdFramesRef.current - 1);
      setHoldProgressPct(Math.round((holdFramesRef.current / requiredFrames) * 100));
      return;
    }

    holdFramesRef.current += 1;
    setHoldProgressPct(Math.min(100, Math.round((holdFramesRef.current / requiredFrames) * 100)));
    if (holdFramesRef.current < requiredFrames) return;
    holdFramesRef.current = 0;
    setHoldProgressPct(0);

    setStatsMap((prev) => {
      const next = updateHoleAccuracyStats(prev, currentTarget, true, absCents);
      safeStorageSetItem(EAR_STATS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });

    if (stepIdx + 1 < question.targets.length) {
      setStepIdx(stepIdx + 1);
      setFeedback(`第 1 音命中 (${absCents}¢)，请继续第 2 音...`);
    } else {
      setStreak((s) => s + 1);
      setFeedback(
        `✓ 命中！${currentTarget.holeLabel}孔${currentTarget.actionLabel} (${currentTarget.noteName}, ±${absCents}¢)`
      );
      nextTimerRef.current = window.setTimeout(() => {
        issueNextQuestion();
      }, 900);
    }
  }, [isTraining, question, stepIdx, match, issueNextQuestion]);

  const handleToggleStart = async () => {
    if (isTraining) {
      if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
      if (phraseTimerRef.current !== null) window.clearTimeout(phraseTimerRef.current);
      setIsTraining(false);
      setFeedback('已暂停闯关训练');
      return;
    }
    if (!micActive) {
      await onEnsureMic();
    }
    setIsTraining(true);
    issueNextQuestion();
    onStatusMessage('已开启听音找孔 & 压音肌肉记忆训练');
  };

  const handleSkipQuestion = () => {
    if (!question || !question.targets[stepIdx]) return;
    const target = question.targets[stepIdx];
    setStreak(0);
    setStatsMap((prev) => {
      const next = updateHoleAccuracyStats(prev, target, false, 50);
      safeStorageSetItem(EAR_STATS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    issueNextQuestion();
  };

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('harpstudio_ear_collapsed_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const statList = React.useMemo(
    () =>
      Object.values(statsMap).sort((a, b) => {
        const rateA = a.attempts > 0 ? a.hits / a.attempts : 0;
        const rateB = b.attempts > 0 ? b.hits / b.attempts : 0;
        return rateA - rateB;
      }),
    [statsMap]
  );

  return (
    <section
      className={
        embedded
          ? 'p-2'
          : 'rounded-xl border border-hs-border bg-hs-panel p-4 shadow-lg'
      }
    >
      <div className={`${collapsed ? '' : 'mb-3 '}flex flex-wrap items-center justify-between gap-2`}>
        <button
          type="button"
          onClick={embedded ? undefined : toggleCollapsed}
          className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-hs-muted transition ${
            embedded ? 'cursor-default' : 'hover:text-hs-accent'
          }`}
        >
          {!embedded && (collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />)}
          <Ear className="h-4 w-4 text-violet-400" />
          <span>{embedded ? '听音找孔 & 压音肌肉记忆训练' : '听音找孔 & 压音肌肉记忆训练（插件）'}</span>
          {streak > 0 && (
            <span className="ml-1 rounded-full border border-emerald-500/40 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-hs-good-fg shadow-[0_0_10px_rgba(16,185,129,0.25)]">
              连胜 {streak}
            </span>
          )}
          {statList.length > 0 && (() => {
            const totalHits = statList.reduce((s, st) => s + st.hits, 0);
            const totalTries = statList.reduce((s, st) => s + st.attempts, 0);
            const pct = totalTries > 0 ? Math.round((totalHits / totalTries) * 100) : 0;
            return (
              <span className="rounded-full border border-violet-500/35 bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-violet-300">
                总命中 {pct}%
              </span>
            );
          })()}
        </button>

        {!collapsed && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={mode}
              onChange={(e) => {
                const nextMode = e.target.value as EarTrainingMode;
                setMode(nextMode);
                if (isTraining) issueNextQuestion(nextMode);
              }}
              className="rounded-hs-control border border-hs-border bg-hs-bg px-2 py-1 text-xs text-hs-text"
            >
              <option value="bend_ladder">压音阶梯靶心 (稳音专训)</option>
              <option value="bend_focus">压音 / 推杆专项 ({pool.length} 音)</option>
              <option value="interval_blues">音程 / 布鲁斯听辨</option>
              <option value="single">基础单音听辨</option>
              <option value="phrase_2">二音短句记忆</option>
            </select>

            <label
              className="inline-flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-bg px-2 py-1 text-[11px] text-hs-sub cursor-pointer"
              title="优先抽取历史命中率 < 80% 或偏差 > 18¢ 的薄弱孔位"
            >
              <input
                type="checkbox"
                checked={weakOnly}
                onChange={(e) => setWeakOnly(e.target.checked)}
                className="rounded"
              />
              只练薄弱孔
            </label>

            <button
              type="button"
              onClick={() => setShowAnswer((v) => !v)}
              className="inline-flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-bg px-2.5 py-1 text-hs-sub hover:border-sky-400 hover:text-hs-accent active:scale-95 transition"
            >
              {showAnswer ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {showAnswer ? '隐藏答案' : '提示孔位'}
            </button>

            <button
              type="button"
              onClick={() => void handleToggleStart()}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1 font-bold active:scale-95 transition ${
                isTraining
                  ? 'bg-rose-500 text-white shadow-[0_4px_14px_-4px_rgba(244,63,94,0.5)] hover:bg-rose-400'
                  : 'bg-violet-500 text-white shadow-[0_4px_14px_-4px_rgba(139,92,246,0.5)] hover:bg-violet-400'
              }`}
            >
              <Play className="h-3.5 w-3.5" />
              {isTraining ? '暂停训练' : '开始闯关'}
            </button>
          </div>
        )}
      </div>

      {!collapsed && (
        <div className="hs-fade-in space-y-3">
          {/* 当前题目卡片 */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-hs-bg p-3.5">
            <div className="space-y-1.5">
              <div className="text-xs text-hs-muted">
                {question
                  ? `当前目标（${question.targets.length === 2 ? `第 ${stepIdx + 1}/2 音` : '单音'}）：听示范音并吹出对应孔位`
                  : '点击「开始闯关」，系统将播目标音并实时判分'}
              </div>
              {question && (
                <div className="flex flex-wrap items-center gap-2">
                  {question.targets.map((tg, idx) => (
                    <span
                      key={idx}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                        idx < stepIdx
                          ? 'border-emerald-500/45 bg-hs-good-soft text-hs-good-fg shadow-[0_0_10px_rgba(16,185,129,0.22)]'
                          : idx === stepIdx
                            ? 'border-violet-400 bg-violet-500/20 text-violet-200 shadow-[0_0_12px_rgba(139,92,246,0.3)]'
                            : 'border-hs-border bg-hs-panel text-hs-muted'
                      }`}
                    >
                      {showAnswer || idx < stepIdx
                        ? `${tg.holeLabel}孔${tg.actionLabel} (${tg.noteName})`
                        : `目标音 #${idx + 1}（盲听中）`}
                    </span>
                  ))}
                </div>
              )}
              {feedback && (
                <div className="inline-flex items-center gap-1 text-xs font-medium text-hs-good-fg">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {feedback}
                </div>
              )}
              {isTraining && question?.mode === 'bend_ladder' && question.targets[stepIdx] && (
                <div className="mt-1.5 w-full max-w-sm space-y-1 rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1.5 text-[11px]">
                  <div className="flex items-center justify-between font-mono text-violet-200">
                    <span>压音靶心 (±22¢ 稳音保持)</span>
                    <span>
                      {match
                        ? `${match.holeLabel}孔 (${match.centsOffset >= 0 ? '+' : ''}${match.centsOffset}¢)`
                        : '等待吹奏...'}
                    </span>
                  </div>
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-hs-panel">
                    <div className="absolute inset-y-0 left-[38%] right-[38%] bg-emerald-500/25" />
                    {match && (
                      <div
                        className={`absolute top-0 h-2 w-2 -translate-x-1/2 rounded-full ${
                          Math.abs(match.centsOffset) <= 22 ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                        style={{
                          left: `${Math.max(4, Math.min(96, 50 + match.centsOffset))}%`,
                        }}
                      />
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-hs-muted">稳音充能</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-hs-panel">
                      <div
                        className="h-full bg-emerald-400 transition-all duration-75"
                        style={{ width: `${holdProgressPct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-hs-good-fg">{holdProgressPct}%</span>
                  </div>
                </div>
              )}
            </div>

            {question && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => playQuestionAudio(question)}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-hs-accent-soft px-3 py-1.5 text-xs font-medium text-hs-accent hover:bg-sky-500/25 active:scale-95 transition"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  重播题目
                </button>
                <button
                  type="button"
                  onClick={handleSkipQuestion}
                  className="inline-flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-panel px-3 py-1.5 text-xs text-hs-sub hover:border-amber-400/50 hover:text-hs-warn active:scale-95 transition"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  跳过
                </button>
              </div>
            )}
          </div>

          {/* 孔位准确率热力图 */}
          {statList.length > 0 && (
            <div className="rounded-xl border border-hs-border bg-hs-bg p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-hs-sub">
                  弱项孔位准确率热力图（按命中率升序）
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setStatsMap({});
                    try {
                      localStorage.removeItem(EAR_STATS_STORAGE_KEY);
                    } catch {
                      // ignore
                    }
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-hs-muted hover:text-rose-400"
                >
                  <RotateCcw className="h-3 w-3" />
                  重置统计
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {statList.map((st) => {
                  const pct = st.attempts > 0 ? Math.round((st.hits / st.attempts) * 100) : 0;
                  const cls =
                    pct >= 85
                      ? 'border-emerald-500/40 bg-hs-good-soft text-hs-good-fg'
                      : pct >= 60
                        ? 'border-amber-500/40 bg-hs-warn-soft text-hs-warn-fg'
                        : 'border-rose-500/40 bg-hs-danger-soft text-hs-danger-fg';
                  return (
                    <div
                      key={st.key}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-mono ${cls}`}
                      title={`尝试 ${st.attempts} 次 · 命中 ${st.hits} 次 · 平均偏差 ±${st.avgAbsCents}¢`}
                    >
                      {st.holeLabel}孔{st.actionLabel} · {pct}% (±{st.avgAbsCents}¢)
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
