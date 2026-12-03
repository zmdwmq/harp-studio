import React from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  Play,
  RotateCcw,
  Send,
  Shuffle,
  Square,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import {
  BreathAction,
  ChromaticTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
  midiToJianpuParts,
} from '../core/harmonicaMap';
import {
  CHROMATIC_12_KEYS,
  CHROMATIC_ASC_12_KEYS,
  CHROMATIC_PATTERNS,
  CIRCLE_OF_FIFTHS_12_KEYS,
  ChromaticFingeringStrategy,
  ChromaticPatternId,
  ChromaticRangeMode,
  MarathonKeyResult,
  buildChromaticScaleExercise,
  diagnoseChromaticPitch,
  exportExerciseToJianpuText,
  getChromaticChordForStep,
  isMatchForChromaticNote,
  pickChallengeKeys,
} from '../core/chromaticScales';
import { PluginTabSong } from '../core/pluginSystem';
import { GuideMelodySynth } from '../audio/guideSynth';
import { ChordDroneSynth } from '../audio/chordDroneSynth';

const MASTERY_STORAGE_KEY = 'harpstudio_chromatic_mastery_v1';

type MasteryRecordMap = Record<string, { bestAccuracy: number; completions: number }>;

function loadMasteryMap(): MasteryRecordMap {
  try {
    const raw = localStorage.getItem(MASTERY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as MasteryRecordMap) : {};
  } catch {
    return {};
  }
}

interface ChromaticMasteryPanelProps {
  harmonicaType: HarmonicaType;
  harpKey: HarmonicaKey;
  chromaticTuning: ChromaticTuning;
  customHolesC?: HarmonicaHole[];
  match: PitchMatchResult | null;
  micActive: boolean;
  onEnsureMic: () => Promise<void>;
  onSwitchToChromatic?: () => void;
  onSendToFollowAlong?: (tab: PluginTabSong) => void;
  onTargetCueChange: (cue: { hole: number; action: BreathAction } | null) => void;
  onStatusMessage: (msg: string) => void;
}

export const ChromaticMasteryPanel: React.FC<ChromaticMasteryPanelProps> = ({
  harmonicaType,
  harpKey,
  chromaticTuning,
  customHolesC,
  match,
  micActive,
  onEnsureMic,
  onSwitchToChromatic,
  onSendToFollowAlong,
  onTargetCueChange,
  onStatusMessage,
}) => {
  const [collapsed, setCollapsed] = React.useState(false);
  const [selectedKeyId, setSelectedKeyId] = React.useState<string>('C');
  const [patternId, setPatternId] = React.useState<ChromaticPatternId>('major');
  const [rangeMode, setRangeMode] = React.useState<ChromaticRangeMode>('1oct');
  const [fingeringStrategy, setFingeringStrategy] =
    React.useState<ChromaticFingeringStrategy>('standard');
  const [notationMode, setNotationMode] = React.useState<'movable' | 'fixed' | 'note'>('movable');
  const [waitForNote, setWaitForNote] = React.useState(true);
  const [autoRampBpm, setAutoRampBpm] = React.useState(false);
  const [guideAudio, setGuideAudio] = React.useState(true);
  const [chordDroneEnabled, setChordDroneEnabled] = React.useState(false);
  const [bpm, setBpm] = React.useState(76);
  const [isPracticing, setIsPracticing] = React.useState(false);
  const [stepIdx, setStepIdx] = React.useState(0);
  const [slideDiagnostic, setSlideDiagnostic] = React.useState<'missing_slide' | 'extra_slide' | null>(null);
  const [challengeQueue, setChallengeQueue] = React.useState<string[]>([]);
  const [challengeIdx, setChallengeIdx] = React.useState(0);
  const [marathonOrder, setMarathonOrder] = React.useState<'fifths' | 'chromatic_up'>('fifths');
  const [marathonReport, setMarathonReport] = React.useState<MarathonKeyResult[] | null>(null);
  const [masteryMap, setMasteryMap] = React.useState<MasteryRecordMap>(() => loadMasteryMap());

  const synthRef = React.useRef<GuideMelodySynth | null>(null);
  if (!synthRef.current) synthRef.current = new GuideMelodySynth();
  const droneSynthRef = React.useRef<ChordDroneSynth | null>(null);
  if (!droneSynthRef.current) droneSynthRef.current = new ChordDroneSynth();
  const holdFramesRef = React.useRef(0);
  const hitStepsRef = React.useRef<Set<number>>(new Set());
  const hitCountRef = React.useRef(0);
  const slideHitCountRef = React.useRef(0);
  const stepIdxRef = React.useRef(0);
  const keyStartPerfRef = React.useRef(0);
  const marathonResultsRef = React.useRef<MarathonKeyResult[]>([]);
  const noteCardRefs = React.useRef<Record<number, HTMLButtonElement | null>>({});

  const isChromaticHarp =
    harmonicaType === 'chromatic12' ||
    harmonicaType === 'chromatic14' ||
    harmonicaType === 'chromatic16';

  const exercise = React.useMemo(
    () =>
      buildChromaticScaleExercise({
        keyId: selectedKeyId,
        patternId,
        rangeMode,
        harmonicaType,
        harpKey,
        chromaticTuning,
        customHolesC,
        fingeringStrategy,
      }),
    [
      selectedKeyId,
      patternId,
      rangeMode,
      harmonicaType,
      harpKey,
      chromaticTuning,
      customHolesC,
      fingeringStrategy,
    ]
  );

  const completedKeysCount = React.useMemo(() => {
    return CHROMATIC_12_KEYS.filter(
      (k) => (masteryMap[`${k.id}:${patternId}`]?.completions ?? 0) > 0
    ).length;
  }, [masteryMap, patternId]);

  const stopPractice = React.useCallback(() => {
    setIsPracticing(false);
    setSlideDiagnostic(null);
    holdFramesRef.current = 0;
    onTargetCueChange(null);
  }, [onTargetCueChange]);

  const finishExercise = React.useCallback(
    (finalHits: number, finalSlideHits: number) => {
      const total = Math.max(1, exercise.totalNotes);
      const acc = Math.round((finalHits / total) * 100);
      const normalTotal = Math.max(0, exercise.totalNotes - exercise.slideCount);
      const normalHits = Math.max(0, finalHits - finalSlideHits);
      const normalAcc = normalTotal > 0 ? Math.round((normalHits / normalTotal) * 100) : 100;
      const slideAcc =
        exercise.slideCount > 0 ? Math.round((finalSlideHits / exercise.slideCount) * 100) : 100;
      const recordKey = `${selectedKeyId}:${patternId}`;
      setMasteryMap((prev) => {
        const cur = prev[recordKey];
        const next: MasteryRecordMap = {
          ...prev,
          [recordKey]: {
            bestAccuracy: Math.max(cur?.bestAccuracy ?? 0, acc),
            completions: (cur?.completions ?? 0) + 1,
          },
        };
        try {
          localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      stopPractice();
      if (!waitForNote && autoRampBpm) {
        setBpm((prev) => Math.min(160, prev + 5));
      }
      const durationSec =
        keyStartPerfRef.current > 0
          ? Number(((performance.now() - keyStartPerfRef.current) / 1000).toFixed(1))
          : 0;
      if (challengeQueue.length > 0) {
        marathonResultsRef.current = [
          ...marathonResultsRef.current,
          { keyId: selectedKeyId, accuracy: acc, slideAccuracy: slideAcc, durationSec },
        ];
      }
      if (challengeQueue.length > 0 && challengeIdx + 1 < challengeQueue.length) {
        const nextIdx = challengeIdx + 1;
        const nextKey = challengeQueue[nextIdx];
        setChallengeIdx(nextIdx);
        setSelectedKeyId(nextKey);
        setStepIdx(0);
        onStatusMessage(
          `✅ 第 ${challengeIdx + 1}/${challengeQueue.length} 调 (${selectedKeyId}) 通关！下一调：${nextKey} 调`
        );
      } else if (challengeQueue.length > 0 && challengeIdx + 1 === challengeQueue.length) {
        const isMarathon12 = challengeQueue.length === 12;
        if (isMarathon12) {
          setMarathonReport([...marathonResultsRef.current]);
        }
        setChallengeQueue([]);
        setChallengeIdx(0);
        onStatusMessage(
          isMarathon12
            ? `🏆 12 调马拉松全部通关！本调命中 ${acc}%（普通音 ${normalAcc}% · 推杆音 ${slideAcc}%）`
            : `🏆 3 调冷门抽考全部通关！本调总命中 ${acc}%（普通音 ${normalAcc}% · 推杆音 ${slideAcc}%）`
        );
      } else {
        const rampSuffix = !waitForNote && autoRampBpm ? ` · 速度自动升至 ${Math.min(160, bpm + 5)} BPM` : '';
        onStatusMessage(
          exercise.slideCount > 0
            ? `🎉 ${selectedKeyId} 调完成！总命中 ${acc}%（普通音 ${normalAcc}% · 推杆音 ${slideAcc}%）${rampSuffix}`
            : `🎉 ${selectedKeyId} 调完成！总命中 ${acc}%${rampSuffix}`
        );
      }
    },
    [
      autoRampBpm,
      bpm,
      challengeIdx,
      challengeQueue,
      exercise.slideCount,
      exercise.totalNotes,
      onStatusMessage,
      patternId,
      selectedKeyId,
      stopPractice,
      waitForNote,
    ]
  );

  const handleStartChallenge = () => {
    const picked = pickChallengeKeys(masteryMap, patternId, 3);
    marathonResultsRef.current = [];
    setMarathonReport(null);
    setChallengeQueue(picked);
    setChallengeIdx(0);
    setSelectedKeyId(picked[0]);
    setStepIdx(0);
    onStatusMessage(`🎯 已开启 3 调随机抽考：${picked.join(' → ')}`);
  };

  const handleStartMarathon = (order: 'fifths' | 'chromatic_up') => {
    const queue = order === 'fifths' ? [...CIRCLE_OF_FIFTHS_12_KEYS] : [...CHROMATIC_ASC_12_KEYS];
    setMarathonOrder(order);
    marathonResultsRef.current = [];
    setMarathonReport(null);
    setChallengeQueue(queue);
    setChallengeIdx(0);
    setSelectedKeyId(queue[0]);
    setStepIdx(0);
    onStatusMessage(
      order === 'fifths'
        ? '🏆 已开启「五度圈 12 调马拉松」：C → G → D → A → ... → F'
        : '🏆 已开启「半音上行 12 调马拉松」：C → Db → D → ... → B'
    );
  };

  const handleSendToFollow = () => {
    if (!onSendToFollowAlong) return;
    const patName = CHROMATIC_PATTERNS.find((p) => p.id === patternId)?.name ?? patternId;
    const notation = exportExerciseToJianpuText(exercise.notes, selectedKeyId);
    onSendToFollowAlong({
      id: `chromatic_${selectedKeyId}_${patternId}_${Date.now()}`,
      title: `[半音阶] ${selectedKeyId}调 · ${patName}`,
      bpm,
      harmonicaType: harmonicaType === 'chromatic14' || harmonicaType === 'chromatic16' ? harmonicaType : 'chromatic12',
      key: selectedKeyId as HarmonicaKey,
      notation,
    });
  };

  const startPractice = async () => {
    if (isPracticing) {
      stopPractice();
      return;
    }
    if (!micActive) {
      await onEnsureMic();
    }
    holdFramesRef.current = 0;
    hitStepsRef.current.clear();
    hitCountRef.current = 0;
    slideHitCountRef.current = 0;
    stepIdxRef.current = 0;
    keyStartPerfRef.current = performance.now();
    setStepIdx(0);
    setSlideDiagnostic(null);
    setIsPracticing(true);
    const first = exercise.notes[0];
    if (first && first.hole !== null && first.action) {
      onTargetCueChange({ hole: first.hole, action: first.action });
      if (guideAudio) synthRef.current?.playNote(first.midi, 0.38);
    }
    onStatusMessage(`开始半音阶基本功：${selectedKeyId} 调 · ${CHROMATIC_PATTERNS.find((p) => p.id === patternId)?.name ?? ''}`);
  };

  // 同步目标孔位提示 + 自动滚动到当前音符
  React.useEffect(() => {
    stepIdxRef.current = stepIdx;
    if (!isPracticing) return;
    const cur = exercise.notes[stepIdx];
    if (!cur) return;
    if (cur.hole !== null && cur.action) {
      onTargetCueChange({ hole: cur.hole, action: cur.action });
    } else {
      onTargetCueChange(null);
    }
    noteCardRefs.current[stepIdx]?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }, [exercise.notes, isPracticing, onTargetCueChange, stepIdx]);

  // 节拍自动推进模式（非卡点模式，定时器不受命中状态影响）
  React.useEffect(() => {
    if (!isPracticing || waitForNote) return;
    const intervalMs = Math.max(250, Math.round(60000 / bpm));
    const timer = window.setInterval(() => {
      const next = stepIdxRef.current + 1;
      if (next >= exercise.notes.length) {
        finishExercise(hitCountRef.current, slideHitCountRef.current);
        return;
      }
      stepIdxRef.current = next;
      setStepIdx(next);
      const nextNote = exercise.notes[next];
      if (guideAudio && nextNote) {
        synthRef.current?.playNote(nextNote.midi, Math.min(0.45, (intervalMs / 1000) * 0.8));
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [bpm, exercise.notes, finishExercise, guideAudio, isPracticing, waitForNote]);

  // 实时音高判定（每步最多计入一次命中，避免重复累加超过 100%）
  React.useEffect(() => {
    if (!isPracticing) return;
    const target = exercise.notes[stepIdx];
    if (!target) return;

    const diag = diagnoseChromaticPitch(match, target);
    if (diag === 'missing_slide' || diag === 'extra_slide') {
      setSlideDiagnostic(diag);
    } else if (diag === 'hit') {
      setSlideDiagnostic(null);
    }

    if (diag === 'hit' || isMatchForChromaticNote(match, target)) {
      if (hitStepsRef.current.has(stepIdx)) return;
      holdFramesRef.current += 1;
      if (holdFramesRef.current >= 2) {
        holdFramesRef.current = 0;
        hitStepsRef.current.add(stepIdx);
        const nextHits = hitCountRef.current + 1;
        const nextSlideHits = target.usesSlide
          ? slideHitCountRef.current + 1
          : slideHitCountRef.current;
        hitCountRef.current = nextHits;
        slideHitCountRef.current = nextSlideHits;
        if (waitForNote) {
          const next = stepIdx + 1;
          if (next >= exercise.notes.length) {
            finishExercise(nextHits, nextSlideHits);
          } else {
            stepIdxRef.current = next;
            setStepIdx(next);
            const nextNote = exercise.notes[next];
            if (guideAudio && nextNote) {
              synthRef.current?.playNote(nextNote.midi, 0.34);
            }
          }
        }
      }
    } else {
      holdFramesRef.current = 0;
    }
  }, [exercise.notes, finishExercise, guideAudio, isPracticing, match, stepIdx, waitForNote]);

  const activeChord = React.useMemo(
    () => getChromaticChordForStep(selectedKeyId, patternId, isPracticing ? stepIdx : 0),
    [selectedKeyId, patternId, isPracticing, stepIdx]
  );

  React.useEffect(() => {
    if (chordDroneEnabled && !collapsed) {
      droneSynthRef.current?.playChord(activeChord.midis);
    } else {
      droneSynthRef.current?.stop();
    }
  }, [activeChord.midis, chordDroneEnabled, collapsed]);

  React.useEffect(() => {
    return () => {
      onTargetCueChange(null);
      droneSynthRef.current?.stop();
    };
  }, [onTargetCueChange]);

  const currentNote = exercise.notes[stepIdx];
  const progressPct =
    exercise.totalNotes > 0 ? Math.round(((isPracticing ? stepIdx : 0) / exercise.totalNotes) * 100) : 0;

  return (
    <section className="rounded-xl border border-[#283042] bg-[#141821] p-4 shadow-lg">
      {/* 顶部栏 */}
      <div className={`${collapsed ? '' : 'mb-3 '}flex flex-wrap items-center justify-between gap-2`}>
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 hover:text-sky-300 transition"
        >
          {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          <Layers className="h-4 w-4 text-teal-400" />
          <span>半音阶 12 调音阶与推杆基本功（插件）</span>
          <span className="ml-1 rounded-full border border-teal-500/35 bg-teal-500/15 px-2 py-0.5 font-mono text-[10px] text-teal-300">
            已通关 {completedKeysCount}/12 调
          </span>
        </button>

        {!collapsed && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={patternId}
              disabled={isPracticing}
              onChange={(e) => {
                setPatternId(e.target.value as ChromaticPatternId);
                setStepIdx(0);
              }}
              className="rounded-lg border border-[#283042] bg-[#0c0e14] px-2.5 py-1 text-xs text-slate-200 disabled:opacity-50"
            >
              {CHROMATIC_PATTERNS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}（{p.shortDesc}）
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-lg border border-[#283042] bg-[#0c0e14] p-0.5 text-[11px]">
              {(
                [
                  { id: '1oct', label: '1八度' },
                  { id: '2oct', label: '2八度' },
                  { id: 'full', label: '全音域' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  disabled={isPracticing}
                  onClick={() => {
                    setRangeMode(r.id);
                    setStepIdx(0);
                  }}
                  className={`rounded-md px-2 py-0.5 font-medium transition disabled:opacity-50 ${
                    rangeMode === r.id
                      ? 'bg-teal-500/25 text-teal-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            {/* 固定调 / 首调 / 音名 胶囊开关 */}
            <div
              className="inline-flex rounded-full border border-[#283042] bg-[#0c0e14] p-0.5 text-[11px]"
              title="切换首调简谱（1=当前所选调）、固定调简谱（1=C）或音名"
            >
              {(
                [
                  { id: 'movable', label: '首调' },
                  { id: 'fixed', label: '固定调' },
                  { id: 'note', label: '音名' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setNotationMode(m.id)}
                  className={`rounded-full px-2.5 py-0.5 font-medium transition ${
                    notationMode === m.id
                      ? 'bg-sky-500/25 text-sky-300 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={isPracticing}
              onClick={handleStartChallenge}
              title="随机抽取 3 个冷门/未通关调性连续闯关"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium active:scale-95 transition disabled:opacity-50 ${
                challengeQueue.length === 3
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                  : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-amber-400 hover:text-amber-300'
              }`}
            >
              <Shuffle className="h-3 w-3" />
              <span>
                {challengeQueue.length === 3
                  ? `抽考 ${challengeIdx + 1}/3`
                  : '抽考3调'}
              </span>
            </button>

            <button
              type="button"
              disabled={isPracticing}
              onClick={() =>
                handleStartMarathon(
                  challengeQueue.length === 12
                    ? marathonOrder === 'fifths'
                      ? 'chromatic_up'
                      : 'fifths'
                    : 'fifths'
                )
              }
              title="按五度圈（C→G→D…）或半音上行一口气练完 12 调并生成成绩单"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium active:scale-95 transition disabled:opacity-50 ${
                challengeQueue.length === 12
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                  : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-emerald-400 hover:text-emerald-300'
              }`}
            >
              <Trophy className="h-3 w-3" />
              <span>
                {challengeQueue.length === 12
                  ? `马拉松 ${challengeIdx + 1}/12`
                  : '12调马拉松'}
              </span>
            </button>

            {onSendToFollowAlong && (
              <button
                type="button"
                disabled={isPracticing}
                onClick={handleSendToFollow}
                title="将当前半音阶练习发送到「动态简谱跟吹」主舞台（支持 A-B 循环与慢速）"
                className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/25 active:scale-95 transition disabled:opacity-50"
              >
                <Send className="h-3 w-3" />
                <span>去跟吹</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void startPractice()}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1 text-xs font-bold active:scale-95 transition ${
                isPracticing
                  ? 'bg-rose-500 text-white shadow-[0_4px_14px_-4px_rgba(244,63,94,0.5)] hover:bg-rose-400'
                  : 'bg-teal-500 text-slate-950 shadow-[0_4px_14px_-4px_rgba(20,184,166,0.5)] hover:bg-teal-400'
              }`}
            >
              {isPracticing ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPracticing ? '停止练习' : '开始练琴'}</span>
            </button>
          </div>
        )}
      </div>

      {!collapsed && (
        <div className="hs-fade-in space-y-3">
          {!isChromaticHarp && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-300">
              <span>当前选择的是十孔/复音口琴，半音阶练习默认按 12 孔半音阶音位显示。</span>
              {onSwitchToChromatic && (
                <button
                  type="button"
                  onClick={onSwitchToChromatic}
                  className="rounded-md border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold hover:bg-amber-500/30 transition"
                >
                  一键切换为 12孔半音阶
                </button>
              )}
            </div>
          )}

          {/* 12 调打卡矩阵 */}
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-12">
            {CHROMATIC_12_KEYS.map((k) => {
              const selected = selectedKeyId === k.id;
              const rec = masteryMap[`${k.id}:${patternId}`];
              const done = (rec?.completions ?? 0) > 0;
              return (
                <button
                  key={k.id}
                  type="button"
                  disabled={isPracticing}
                  onClick={() => {
                    setSelectedKeyId(k.id);
                    setStepIdx(0);
                  }}
                  className={`relative flex flex-col items-center justify-center rounded-lg border py-1.5 font-mono text-xs active:scale-95 transition disabled:opacity-60 ${
                    selected
                      ? 'border-teal-400 bg-teal-500/20 font-bold text-teal-200 shadow-[0_0_12px_rgba(20,184,166,0.28)]'
                      : done
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:border-emerald-400'
                        : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-sky-400/50'
                  }`}
                >
                  <span>{k.id}</span>
                  {done && (
                    <CheckCircle2 className="mt-0.5 h-3 w-3 text-emerald-400" />
                  )}
                </button>
              );
            })}
          </div>

          {/* 练习参数与推杆密度信息条 */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.05] bg-[#0b0e15]/90 px-3 py-1.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-slate-400">
                共 <strong className="font-mono text-slate-200">{exercise.totalNotes}</strong> 音
              </span>
              <span className="inline-flex items-center gap-1 text-teal-300">
                <span className="h-2 w-2 rounded-full bg-teal-400" />
                推杆音 <strong>{exercise.slideCount}</strong> 个 ({exercise.slideRatio}%)
              </span>
              {isPracticing && currentNote && (
                <span className="font-mono text-sky-300">
                  当前第 {stepIdx + 1}/{exercise.totalNotes} 音 ({progressPct}%)
                </span>
              )}
              {isPracticing && slideDiagnostic && (
                <span className="animate-pulse rounded-full border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                  {slideDiagnostic === 'missing_slide'
                    ? '⚠ 漏按推杆！请按下推键'
                    : '⚠ 推杆未松！请松开推键'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={waitForNote}
                  disabled={isPracticing}
                  onChange={(e) => setWaitForNote(e.target.checked)}
                  className="rounded"
                />
                卡点等音（吹准跳下一音）
              </label>

              {!waitForNote && (
                <>
                  <div className="flex items-center gap-1 rounded border border-[#283042] bg-[#141821] px-2 py-0.5 font-mono">
                    <span className="text-slate-400">BPM</span>
                    <input
                      type="number"
                      min={40}
                      max={160}
                      disabled={isPracticing}
                      value={bpm}
                      onChange={(e) => setBpm(Math.max(40, Math.min(160, Number(e.target.value) || 76)))}
                      className="w-10 bg-transparent text-center text-sky-300 outline-none"
                    />
                  </div>
                  <label className="flex items-center gap-1 text-slate-300 cursor-pointer" title="每次通关后自动提速 +5 BPM">
                    <input
                      type="checkbox"
                      checked={autoRampBpm}
                      disabled={isPracticing}
                      onChange={(e) => setAutoRampBpm(e.target.checked)}
                      className="rounded"
                    />
                    渐进加速
                  </label>
                </>
              )}

              <div
                className="inline-flex rounded-full border border-[#283042] bg-[#141821] p-0.5 text-[10px]"
                title="标准指法尽量少按推杆；顺滑换气优先保持同吹/同吸方向减少换气反转"
              >
                {(
                  [
                    { id: 'standard', label: '标准指法' },
                    { id: 'smooth_breath', label: '顺滑换气' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    disabled={isPracticing}
                    onClick={() => setFingeringStrategy(st.id)}
                    className={`rounded-full px-2 py-0.5 font-medium transition disabled:opacity-50 ${
                      fingeringStrategy === st.id
                        ? 'bg-teal-500/25 text-teal-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={guideAudio}
                  onChange={(e) => setGuideAudio(e.target.checked)}
                  className="rounded"
                />
                示范音引导
              </label>

              <button
                type="button"
                onClick={() => setChordDroneEnabled((v) => !v)}
                title="开启柔和和弦持续底音（练 ii-V-I 时随进度实时切换 ii7 → V7 → Imaj7 和弦）"
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold active:scale-95 transition ${
                  chordDroneEnabled
                    ? 'border-violet-400/50 bg-violet-500/20 text-violet-300 shadow-[0_0_10px_rgba(139,92,246,0.25)]'
                    : 'border-[#283042] bg-[#141821] text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>和弦底音: {activeChord.label}</span>
              </button>

              {completedKeysCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMasteryMap({});
                    try {
                      localStorage.removeItem(MASTERY_STORAGE_KEY);
                    } catch {
                      // ignore
                    }
                  }}
                  title="重置 12 调打卡记录"
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-300 transition"
                >
                  <RotateCcw className="h-3 w-3" />
                  重置打卡
                </button>
              )}
            </div>
          </div>

          {/* 音阶音符流卡片（点击可试听） */}
          <div className="flex items-center gap-1.5 overflow-x-auto rounded-xl border border-[#283042] bg-[#0c0e14] p-3">
            {exercise.notes.map((n, idx) => {
              const isActive = isPracticing && idx === stepIdx;
              const isDone = isPracticing && idx < stepIdx;
              const isDraw = n.action === 'draw' || n.action === 'slide_draw';
              const jianpu =
                notationMode === 'note'
                  ? null
                  : midiToJianpuParts(
                      n.midi,
                      notationMode === 'fixed' ? 'C' : (selectedKeyId as HarmonicaKey),
                      'chromatic12'
                    );
              const upperDots = jianpu && jianpu.octaveDiff > 0 ? '·'.repeat(Math.min(2, jianpu.octaveDiff)) : '';
              const lowerDots = jianpu && jianpu.octaveDiff < 0 ? '·'.repeat(Math.min(2, -jianpu.octaveDiff)) : '';

              return (
                <button
                  key={`${n.index}-${n.midi}`}
                  ref={(el) => {
                    noteCardRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => synthRef.current?.playNote(n.midi, 0.38)}
                  title={`${n.noteName} · ${n.holeLabel}${isDraw ? 'D' : 'B'}${n.usesSlide ? '（推杆）' : ''}${n.enharmonicAlt ? `（${n.enharmonicAlt}）` : ''}（点击试听）`}
                  className={`relative flex h-[76px] w-[54px] shrink-0 flex-col items-center justify-between rounded-lg border px-1 py-1.5 active:scale-95 transition ${
                    isActive
                      ? 'scale-105 border-teal-400 bg-teal-500/25 text-slate-100 ring-2 ring-teal-400/50 shadow-[0_0_16px_rgba(20,184,166,0.45)]'
                      : isDone
                        ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300 opacity-75'
                        : n.usesSlide
                          ? 'border-teal-500/50 bg-teal-500/15 text-teal-300 hover:border-teal-400'
                          : isDraw
                            ? 'border-orange-500/45 bg-orange-500/15 text-orange-300 hover:border-orange-400'
                            : 'border-sky-500/45 bg-sky-500/15 text-sky-300 hover:border-sky-400'
                  }`}
                >
                  <div className="flex h-3.5 items-center justify-center">
                    {n.usesSlide && (
                      <span className="rounded-full bg-teal-500 px-1.5 py-0 text-[8px] font-extrabold leading-tight text-white shadow-sm">
                        Slide
                      </span>
                    )}
                  </div>
                  {n.enharmonicAlt && !isDone && (
                    <span
                      title={n.enharmonicAlt}
                      className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-amber-400/80"
                    />
                  )}

                  {jianpu ? (
                    <div className="flex flex-col items-center leading-none">
                      <span className="h-1.5 text-[9px] font-black leading-none">{upperDots}</span>
                      <span className="font-mono text-sm font-extrabold leading-tight">{jianpu.label}</span>
                      <span className="h-1.5 text-[9px] font-black leading-none">{lowerDots}</span>
                    </div>
                  ) : (
                    <span className="font-mono text-xs font-extrabold">{n.noteName}</span>
                  )}

                  <span className="font-mono text-[10px] font-bold leading-none">
                    {n.holeLabel}
                    {isDraw ? 'D' : 'B'}
                  </span>
                  {jianpu && (
                    <span className="font-mono text-[8px] leading-none text-slate-400">{n.noteName}</span>
                  )}
                  {isDone && (
                    <Award className="absolute right-1 top-1 h-2.5 w-2.5 text-emerald-400" />
                  )}
                </button>
              );
            })}
          </div>

          {marathonReport && marathonReport.length > 0 && (() => {
            const totalTime = marathonReport.reduce((s, r) => s + r.durationSec, 0);
            const avgAcc = Math.round(
              marathonReport.reduce((s, r) => s + r.accuracy, 0) / marathonReport.length
            );
            const avgSlide = Math.round(
              marathonReport.reduce((s, r) => s + r.slideAccuracy, 0) / marathonReport.length
            );
            return (
              <div className="hs-fade-in rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                    <Trophy className="h-4 w-4 text-amber-400" />
                    <span>12 调马拉松通关成绩单</span>
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px]">
                      均分 {avgAcc}% · 推杆 {avgSlide}% · 总耗时 {totalTime.toFixed(1)}s
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMarathonReport(null)}
                    className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-slate-200"
                    title="收起成绩单"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-12">
                  {marathonReport.map((r) => (
                    <div
                      key={r.keyId}
                      className={`flex flex-col items-center rounded-lg border px-1.5 py-1.5 font-mono text-[10px] ${
                        r.accuracy >= 90
                          ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                          : r.accuracy >= 75
                            ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                            : 'border-amber-500/45 bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      <span className="font-bold">{r.keyId}</span>
                      <span>{r.accuracy}%</span>
                      <span className="text-[9px] opacity-80">{r.durationSec.toFixed(0)}s</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Volume2 className="h-3.5 w-3.5 text-sky-400" />
              点击任意音符卡片可单独试听音高；带「Slide」徽标的音符需按下半音阶推键
            </span>
            {masteryMap[`${selectedKeyId}:${patternId}`] && (
              <span className="font-mono text-emerald-300">
                本调历史最佳：{masteryMap[`${selectedKeyId}:${patternId}`].bestAccuracy}% · 已练{' '}
                {masteryMap[`${selectedKeyId}:${patternId}`].completions} 次
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
