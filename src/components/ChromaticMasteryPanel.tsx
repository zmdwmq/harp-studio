import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Ear,
  Grid,
  Layers,
  Play,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trophy,
  Volume2,
} from 'lucide-react';
import {
  BreathAction,
  ChromaticTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
} from '../core/harmonicaMap';
import {
  CHROMATIC_12_KEYS,
  CHROMATIC_ASC_12_KEYS,
  CHROMATIC_PATTERNS,
  CIRCLE_OF_FIFTHS_12_KEYS,
  ChromaticFingeringStrategy,
  ChromaticPatternId,
  ChromaticRangeMode,
  ChromaticRhythmFeel,
  MarathonKeyResult,
  buildChromaticScaleExercise,
  buildCustomLickExercise,
  diagnoseChromaticPitch,
  evaluateRhythmTiming,
  exportExerciseToJianpuText,
  getChromaticChordForStep,
  isMatchForChromaticNote,
  pickChallengeKeys,
  selectStaleKeys,
  selectWeakestKeys,
} from '../core/chromaticScales';
import { PluginTabSong } from '../core/pluginSystem';
import { GuideMelodySynth } from '../audio/guideSynth';
import { ChordDroneSynth } from '../audio/chordDroneSynth';
import {
  ChromaticPracticeTemplate,
  MASTERY_STORAGE_KEY,
  MasteryRecordMap,
  clearMasteryMapStorage,
  loadChromaticTemplates,
  loadMasteryMap,
  saveCustomChromaticTemplates,
} from './chromatic/chromaticMasteryStorage';
import { ChromaticKeyGrid } from './chromatic/ChromaticKeyGrid';
import { ChromaticMasteryMatrix } from './chromatic/ChromaticMasteryMatrix';
import { ChromaticSettingsDrawer } from './chromatic/ChromaticSettingsDrawer';
import { ChromaticLickDrawer } from './chromatic/ChromaticLickDrawer';
import { ChromaticEarTrainer } from './chromatic/ChromaticEarTrainer';
import {
  ChromaticMarathonReportCard,
  ChromaticNoteStream,
  SlideMistakeItem,
} from './chromatic/ChromaticNoteStream';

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
  embedded?: boolean;
  syncedTempo?: { bpm: number; isSwing: boolean; nonce: number } | null;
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
  embedded = false,
  syncedTempo,
}) => {
  const [collapsedState, setCollapsed] = React.useState(false);
  const collapsed = embedded ? false : collapsedState;
  const [showSettings, setShowSettings] = React.useState(false);
  const [showMatrix, setShowMatrix] = React.useState(false);
  const [showLickDrawer, setShowLickDrawer] = React.useState(false);
  const [showEarTrainer, setShowEarTrainer] = React.useState(false);
  const [showChallengeMenu, setShowChallengeMenu] = React.useState(false);
  const [streamLayout, setStreamLayout] = React.useState<'strip' | 'wrap'>('strip');
  const challengeMenuRef = React.useRef<HTMLDivElement | null>(null);
  const [selectedKeyId, setSelectedKeyId] = React.useState<string>('C');
  const [patternId, setPatternId] = React.useState<ChromaticPatternId>('major');
  const [rangeMode, setRangeMode] = React.useState<ChromaticRangeMode>('1oct');
  const [fingeringStrategy, setFingeringStrategy] =
    React.useState<ChromaticFingeringStrategy>('standard');
  const [fingeringOverrides, setFingeringOverrides] = React.useState<
    Record<number, { hole: number; action: BreathAction }>
  >({});
  const [notationMode, setNotationMode] = React.useState<'movable' | 'fixed' | 'note'>('movable');
  const [waitForNote, setWaitForNote] = React.useState(true);
  const [autoRampBpm, setAutoRampBpm] = React.useState(false);
  const [guideAudio, setGuideAudio] = React.useState(true);
  const [backingMode, setBackingMode] = React.useState<'off' | 'drone' | 'jazz'>('off');
  const [bpm, setBpm] = React.useState(76);
  const [rhythmFeel, setRhythmFeel] = React.useState<ChromaticRhythmFeel>('straight');
  React.useEffect(() => {
    if (!syncedTempo) return;
    setBpm(Math.max(40, Math.min(200, syncedTempo.bpm)));
    setRhythmFeel(syncedTempo.isSwing ? 'swing' : 'straight');
  }, [syncedTempo?.nonce]);
  const [metronomeEnabled, setMetronomeEnabled] = React.useState(true);
  const [countInEnabled, setCountInEnabled] = React.useState(true);
  const [countInLeft, setCountInLeft] = React.useState(0);
  const [activeCustomLick, setActiveCustomLick] = React.useState<string | null>(null);
  const [isPracticing, setIsPracticing] = React.useState(false);
  const [stepIdx, setStepIdx] = React.useState(0);
  const [slideDiagnostic, setSlideDiagnostic] = React.useState<'missing_slide' | 'extra_slide' | null>(null);
  const [slideMistakes, setSlideMistakes] = React.useState<SlideMistakeItem[]>([]);
  const [templates, setTemplates] = React.useState<ChromaticPracticeTemplate[]>(() =>
    loadChromaticTemplates()
  );
  const [lastRhythmFeedback, setLastRhythmFeedback] = React.useState<{
    onBeat: boolean;
    label: string;
  } | null>(null);
  const [rhythmSummary, setRhythmSummary] = React.useState<{
    onBeatRate: number;
    avgDelayMs: number;
    totalMeasured: number;
  } | null>(null);
  const [pitchBiasReport, setPitchBiasReport] = React.useState<{
    slideAvgCents: number | null;
    naturalAvgCents: number | null;
  } | null>(null);
  const [challengeQueue, setChallengeQueue] = React.useState<string[]>([]);
  const [challengeIdx, setChallengeIdx] = React.useState(0);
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
  const stepBeatStartMsRef = React.useRef(0);
  const rhythmOffsetsRef = React.useRef<number[]>([]);
  const marathonResultsRef = React.useRef<MarathonKeyResult[]>([]);
  const slideMistakeMapRef = React.useRef<Map<string, SlideMistakeItem>>(new Map());
  const lastMistakeLoggedStepRef = React.useRef<number>(-1);
  const slideCentsSamplesRef = React.useRef<number[]>([]);
  const naturalCentsSamplesRef = React.useRef<number[]>([]);
  const noteCardRefs = React.useRef<Record<number, HTMLButtonElement | null>>({});

  const isChromaticHarp =
    harmonicaType === 'chromatic12' ||
    harmonicaType === 'chromatic14' ||
    harmonicaType === 'chromatic16';

  const exercise = React.useMemo(
    () =>
      activeCustomLick !== null
        ? buildCustomLickExercise({
            rawLick: activeCustomLick,
            keyId: selectedKeyId,
            harmonicaType,
            harpKey,
            chromaticTuning,
            customHolesC,
            fingeringStrategy,
            lowOctave: rangeMode === 'low_oct',
          })
        : buildChromaticScaleExercise({
            keyId: selectedKeyId,
            patternId,
            rangeMode,
            harmonicaType,
            harpKey,
            chromaticTuning,
            customHolesC,
            fingeringStrategy,
            fingeringOverrides,
          }),
    [
      activeCustomLick,
      selectedKeyId,
      patternId,
      rangeMode,
      harmonicaType,
      harpKey,
      chromaticTuning,
      customHolesC,
      fingeringStrategy,
      fingeringOverrides,
    ]
  );

  const completedKeysCount = React.useMemo(() => {
    return CHROMATIC_12_KEYS.filter(
      (k) => (masteryMap[`${k.id}:${patternId}`]?.completions ?? 0) > 0
    ).length;
  }, [masteryMap, patternId]);

  const stopPractice = React.useCallback(() => {
    setIsPracticing(false);
    setCountInLeft(0);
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
      const mistakesList = Array.from(slideMistakeMapRef.current.values());
      const mistakeTotal = mistakesList.reduce((s, m) => s + m.count, 0);
      setSlideMistakes(mistakesList);
      if (activeCustomLick === null) {
        setMasteryMap((prev) => {
          const cur = prev[recordKey];
          const next: MasteryRecordMap = {
            ...prev,
            [recordKey]: {
              bestAccuracy: Math.max(cur?.bestAccuracy ?? 0, acc),
              completions: (cur?.completions ?? 0) + 1,
              bestBpm: !waitForNote ? Math.max(cur?.bestBpm ?? 0, bpm) : cur?.bestBpm,
              lastPracticedAt: Date.now(),
              slideMistakes: (cur?.slideMistakes ?? 0) + mistakeTotal,
            },
          };
          try {
            localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      }
      stopPractice();
      if (!waitForNote && rhythmOffsetsRef.current.length > 0) {
        const arr = rhythmOffsetsRef.current;
        const onBeat = arr.filter((d) => d <= 120).length;
        const avgDelayMs = Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
        setRhythmSummary({
          onBeatRate: Math.round((onBeat / arr.length) * 100),
          avgDelayMs,
          totalMeasured: arr.length,
        });
      }
      const sArr = slideCentsSamplesRef.current;
      const nArr = naturalCentsSamplesRef.current;
      if (sArr.length > 0 || nArr.length > 0) {
        setPitchBiasReport({
          slideAvgCents: sArr.length > 0 ? Math.round(sArr.reduce((a, b) => a + b, 0) / sArr.length) : null,
          naturalAvgCents: nArr.length > 0 ? Math.round(nArr.reduce((a, b) => a + b, 0) / nArr.length) : null,
        });
      }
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

  const handleStartWeakest3 = () => {
    const picked = selectWeakestKeys(masteryMap, patternId, 3);
    marathonResultsRef.current = [];
    setMarathonReport(null);
    setChallengeQueue(picked);
    setChallengeIdx(0);
    setSelectedKeyId(picked[0]);
    setStepIdx(0);
    onStatusMessage(`🎯 已锁定当前最弱 3 调：${picked.join(' → ')}，点击「开始练琴」即可开练`);
  };

  const handleStartStale3 = () => {
    const picked = selectStaleKeys(masteryMap, patternId, 3);
    marathonResultsRef.current = [];
    setMarathonReport(null);
    setChallengeQueue(picked);
    setChallengeIdx(0);
    setSelectedKeyId(picked[0]);
    setStepIdx(0);
    onStatusMessage(`🕒 已锁定最久未复习 3 调：${picked.join(' → ')}，点击「开始练琴」即可复习`);
  };

  const handleStartLickPractice = async (
    rawLick: string,
    roll12: boolean,
    order: 'fifths' | 'chromatic'
  ) => {
    setActiveCustomLick(rawLick);
    setFingeringOverrides({});
    setStepIdx(0);
    if (roll12) {
      const queue = order === 'fifths' ? [...CIRCLE_OF_FIFTHS_12_KEYS] : [...CHROMATIC_ASC_12_KEYS];
      marathonResultsRef.current = [];
      setMarathonReport(null);
      setChallengeQueue(queue);
      setChallengeIdx(0);
      setSelectedKeyId(queue[0]);
    }
    if (!micActive) await onEnsureMic();
    holdFramesRef.current = 0;
    hitStepsRef.current.clear();
    hitCountRef.current = 0;
    slideHitCountRef.current = 0;
    stepIdxRef.current = 0;
    keyStartPerfRef.current = performance.now();
    stepBeatStartMsRef.current = performance.now();
    rhythmOffsetsRef.current = [];
    slideMistakeMapRef.current.clear();
    lastMistakeLoggedStepRef.current = -1;
    slideCentsSamplesRef.current = [];
    naturalCentsSamplesRef.current = [];
    setPitchBiasReport(null);
    setSlideMistakes([]);
    setSlideDiagnostic(null);
    setLastRhythmFeedback(null);
    setRhythmSummary(null);
    setCountInLeft(!waitForNote && countInEnabled ? 4 : 0);
    setIsPracticing(true);
    onStatusMessage(
      roll12
        ? `🔥 已加载自定义乐句并开启 12 调滚练（${order === 'fifths' ? '五度圈' : '半音上行'}）`
        : `🎵 已加载自定义乐句到主舞台（${selectedKeyId} 调）`
    );
  };

  const handleStartMarathon = (order: 'fifths' | 'chromatic_up') => {
    const queue = order === 'fifths' ? [...CIRCLE_OF_FIFTHS_12_KEYS] : [...CHROMATIC_ASC_12_KEYS];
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
    stepBeatStartMsRef.current = performance.now();
    rhythmOffsetsRef.current = [];
    slideMistakeMapRef.current.clear();
    lastMistakeLoggedStepRef.current = -1;
    slideCentsSamplesRef.current = [];
    naturalCentsSamplesRef.current = [];
    setPitchBiasReport(null);
    setSlideMistakes([]);
    setStepIdx(0);
    setSlideDiagnostic(null);
    setLastRhythmFeedback(null);
    setRhythmSummary(null);
    const useCountIn = !waitForNote && countInEnabled;
    setCountInLeft(useCountIn ? 4 : 0);
    setIsPracticing(true);
    const first = exercise.notes[0];
    if (first && first.hole !== null && first.action) {
      onTargetCueChange({ hole: first.hole, action: first.action });
      if (!useCountIn) {
        if (!waitForNote && metronomeEnabled) synthRef.current?.playMetronomeClick(true);
        if (guideAudio) synthRef.current?.playNote(first.midi, 0.38);
      }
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

  // 节拍自动推进模式（非卡点模式，支持 4 拍预备拍、Straight / Swing 律动与节拍器脉冲）
  React.useEffect(() => {
    if (!isPracticing || waitForNote) return;
    const baseBeatMs = Math.max(250, Math.round(60000 / bpm));
    let timerId = 0;
    let cancelled = false;

    const runCountIn = (left: number) => {
      if (cancelled) return;
      if (left <= 0) {
        setCountInLeft(0);
        stepBeatStartMsRef.current = performance.now();
        if (metronomeEnabled) synthRef.current?.playMetronomeClick(true);
        const firstNote = exercise.notes[stepIdxRef.current];
        if (guideAudio && firstNote) {
          synthRef.current?.playNote(firstNote.midi, Math.min(0.45, (baseBeatMs / 1000) * 0.8));
        }
        scheduleNext(stepIdxRef.current);
        return;
      }
      setCountInLeft(left);
      synthRef.current?.playMetronomeClick(left === 4);
      timerId = window.setTimeout(() => runCountIn(left - 1), baseBeatMs);
    };

    const scheduleNext = (curStep: number) => {
      const delayMs =
        rhythmFeel === 'swing'
          ? curStep % 2 === 0
            ? Math.round(baseBeatMs * (4 / 3))
            : Math.max(180, Math.round(baseBeatMs * (2 / 3)))
          : baseBeatMs;
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        const next = stepIdxRef.current + 1;
        if (next >= exercise.notes.length) {
          finishExercise(hitCountRef.current, slideHitCountRef.current);
          return;
        }
        stepIdxRef.current = next;
        stepBeatStartMsRef.current = performance.now();
        setStepIdx(next);
        if (metronomeEnabled) {
          synthRef.current?.playMetronomeClick(next % 4 === 0);
        }
        const nextNote = exercise.notes[next];
        if (guideAudio && nextNote) {
          synthRef.current?.playNote(nextNote.midi, Math.min(0.45, (delayMs / 1000) * 0.8));
        }
        scheduleNext(next);
      }, delayMs);
    };

    if (countInEnabled && countInLeft > 0) {
      runCountIn(4);
    } else {
      scheduleNext(stepIdxRef.current);
    }
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [bpm, countInEnabled, exercise.notes, finishExercise, guideAudio, isPracticing, metronomeEnabled, rhythmFeel, waitForNote]);

  // 实时音高判定（每步最多计入一次命中，避免重复累加超过 100%）
  React.useEffect(() => {
    if (!isPracticing || countInLeft > 0) return;
    const target = exercise.notes[stepIdx];
    if (!target) return;

    const diag = diagnoseChromaticPitch(match, target);
    if (diag === 'missing_slide' || diag === 'extra_slide') {
      setSlideDiagnostic(diag);
      if (lastMistakeLoggedStepRef.current !== stepIdx) {
        lastMistakeLoggedStepRef.current = stepIdx;
        const mKey = `${stepIdx}:${diag}`;
        const prev = slideMistakeMapRef.current.get(mKey);
        const holeDisplay = `${target.holeLabel}${
          target.action === 'draw' || target.action === 'slide_draw' ? 'D' : 'B'
        }`;
        slideMistakeMapRef.current.set(mKey, {
          stepIdx,
          noteName: target.noteName,
          holeDisplay,
          type: diag,
          count: (prev?.count ?? 0) + 1,
        });
      }
    } else if (diag === 'hit') {
      setSlideDiagnostic(null);
    }

    if (diag === 'hit' || isMatchForChromaticNote(match, target)) {
      if (match && Number.isFinite(match.centsOffset)) {
        if (target.usesSlide) {
          slideCentsSamplesRef.current.push(match.centsOffset);
        } else {
          naturalCentsSamplesRef.current.push(match.centsOffset);
        }
      }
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
        if (!waitForNote) {
          const deltaMs = Math.max(0, Math.round(performance.now() - stepBeatStartMsRef.current));
          rhythmOffsetsRef.current.push(deltaMs);
          setLastRhythmFeedback(evaluateRhythmTiming(deltaMs));
        }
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

  const activeChord = React.useMemo(() => {
    const curSegKey = exercise.notes[isPracticing ? stepIdx : 0]?.segmentKeyId;
    return getChromaticChordForStep(selectedKeyId, patternId, isPracticing ? stepIdx : 0, curSegKey);
  }, [exercise.notes, isPracticing, patternId, selectedKeyId, stepIdx]);

  const handleApplyTemplate = (tpl: ChromaticPracticeTemplate) => {
    setSelectedKeyId(tpl.keyId);
    setPatternId(tpl.patternId);
    setRangeMode(tpl.rangeMode);
    setFingeringStrategy(tpl.fingeringStrategy);
    setBpm(tpl.bpm);
    setRhythmFeel(tpl.rhythmFeel);
    setWaitForNote(tpl.waitForNote);
    setFingeringOverrides({});
    setStepIdx(0);
    onStatusMessage(`已加载练习模板：${tpl.name}`);
  };

  const handleSaveTemplate = (name: string) => {
    const newTpl: ChromaticPracticeTemplate = {
      id: `tpl_${Date.now()}`,
      name,
      keyId: selectedKeyId,
      patternId,
      rangeMode,
      fingeringStrategy,
      bpm,
      rhythmFeel,
      waitForNote,
    };
    const next = [...templates, newTpl];
    setTemplates(next);
    saveCustomChromaticTemplates(next);
    onStatusMessage(`已收藏模板：${name}`);
  };

  const handleDeleteTemplate = (id: string) => {
    const next = templates.filter((t) => t.id !== id);
    setTemplates(next);
    saveCustomChromaticTemplates(next);
  };

  React.useEffect(() => {
    if (collapsed || backingMode === 'off') {
      droneSynthRef.current?.stop();
      return;
    }
    if (backingMode === 'drone') {
      droneSynthRef.current?.playChord(activeChord.midis);
    } else {
      droneSynthRef.current?.startJazzBacking(
        activeChord.midis,
        bpm,
        rhythmFeel === 'swing'
      );
    }
  }, [backingMode, collapsed, bpm, rhythmFeel]);

  React.useEffect(() => {
    if (!collapsed && backingMode === 'drone') {
      droneSynthRef.current?.playChord(activeChord.midis);
    } else if (!collapsed && backingMode === 'jazz') {
      droneSynthRef.current?.updateJazzChord(activeChord.midis);
    }
  }, [activeChord.midis, backingMode, collapsed]);

  React.useEffect(() => {
    if (!showChallengeMenu) return;
    const onDocClick = (e: MouseEvent) => {
      if (challengeMenuRef.current && !challengeMenuRef.current.contains(e.target as Node)) {
        setShowChallengeMenu(false);
      }
    };
    window.addEventListener('mousedown', onDocClick);
    return () => window.removeEventListener('mousedown', onDocClick);
  }, [showChallengeMenu]);

  React.useEffect(() => {
    if (collapsed || isPracticing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const curIdx = CHROMATIC_12_KEYS.findIndex((k) => k.id === selectedKeyId);
        if (curIdx < 0) return;
        const nextIdx =
          e.key === 'ArrowRight'
            ? (curIdx + 1) % CHROMATIC_12_KEYS.length
            : (curIdx - 1 + CHROMATIC_12_KEYS.length) % CHROMATIC_12_KEYS.length;
        setSelectedKeyId(CHROMATIC_12_KEYS[nextIdx].id);
        setFingeringOverrides({});
        setStepIdx(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [collapsed, isPracticing, selectedKeyId]);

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
    <section
      className={
        embedded
          ? 'p-2'
          : 'rounded-xl border border-[#283042] bg-[#141821] p-4 shadow-lg'
      }
    >
      {/* 顶部栏 */}
      <div className={`${collapsed ? '' : 'mb-3 '}flex flex-wrap items-center justify-between gap-2`}>
        {embedded ? (
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Layers className="h-4 w-4 text-teal-400" />
            <span>半音阶 12 调音阶与推杆基本功</span>
            <span className="ml-1 rounded-full border border-teal-500/35 bg-teal-500/15 px-2 py-0.5 font-mono text-[10px] text-teal-300">
              已通关 {completedKeysCount}/12 调
            </span>
          </div>
        ) : (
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
        )}

        {!collapsed && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={patternId}
              disabled={isPracticing}
              onChange={(e) => {
                setPatternId(e.target.value as ChromaticPatternId);
                setFingeringOverrides({});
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

            <div ref={challengeMenuRef} className="relative">
              <button
                type="button"
                disabled={isPracticing}
                onClick={() => setShowChallengeMenu((v) => !v)}
                title="智能挑调挑战与 12 调马拉松"
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium active:scale-95 transition disabled:opacity-50 ${
                  challengeQueue.length > 0
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                    : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-amber-400 hover:text-amber-300'
                }`}
              >
                <Trophy className="h-3 w-3" />
                <span>
                  {challengeQueue.length === 12
                    ? `马拉松 ${challengeIdx + 1}/12`
                    : challengeQueue.length === 3
                      ? `挑战 ${challengeIdx + 1}/3`
                      : '智能挑战'}
                </span>
                <ChevronDown className="h-3 w-3" />
              </button>

              {showChallengeMenu && (
                <div className="hs-fade-in absolute right-0 top-full z-30 mt-1.5 w-48 rounded-xl border border-[#283042] bg-[#141821] p-1.5 shadow-2xl space-y-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setShowChallengeMenu(false);
                      handleStartChallenge();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-slate-200 hover:bg-white/[0.06]"
                  >
                    <Shuffle className="h-3 w-3 text-amber-400" />
                    <span>抽考 3 调（随机冷门）</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowChallengeMenu(false);
                      handleStartWeakest3();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-rose-300 hover:bg-white/[0.06]"
                  >
                    <span>🎯 专攻最弱 3 调</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowChallengeMenu(false);
                      handleStartStale3();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-amber-300 hover:bg-white/[0.06]"
                  >
                    <span>🕒 复习生疏 3 调</span>
                  </button>
                  <div className="my-1 border-t border-white/[0.06]" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowChallengeMenu(false);
                      handleStartMarathon('fifths');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-emerald-300 hover:bg-white/[0.06]"
                  >
                    <Trophy className="h-3 w-3" />
                    <span>五度圈 12 调马拉松</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowChallengeMenu(false);
                      handleStartMarathon('chromatic_up');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sky-300 hover:bg-white/[0.06]"
                  >
                    <Trophy className="h-3 w-3" />
                    <span>半音上行 12 调马拉松</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowLickDrawer((v) => !v)}
              title="自定义乐句 12 调移调机"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium active:scale-95 transition ${
                showLickDrawer
                  ? 'border-sky-400/50 bg-sky-500/20 text-sky-300'
                  : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-sky-400/60 hover:text-sky-300'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              <span>乐句移调</span>
            </button>

            <button
              type="button"
              onClick={() => setShowEarTrainer((v) => !v)}
              title="和弦导音盲吹反应训练 (Guide Tones)"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium active:scale-95 transition ${
                showEarTrainer
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                  : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-amber-400/60 hover:text-amber-300'
              }`}
            >
              <Ear className="h-3 w-3" />
              <span>导音盲吹</span>
            </button>

            <button
              type="button"
              onClick={() => setShowMatrix((v) => !v)}
              title="展开 12 调 × 核心音阶热力矩阵与日常练习模板"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium active:scale-95 transition ${
                showMatrix
                  ? 'border-teal-400/50 bg-teal-500/20 text-teal-300'
                  : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-teal-400/60 hover:text-teal-300'
              }`}
            >
              <Grid className="h-3 w-3" />
              <span>矩阵/模板</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              title="展开或收起音域、记谱、指法与训练辅助设置"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium active:scale-95 transition ${
                showSettings
                  ? 'border-sky-400/50 bg-sky-500/20 text-sky-300'
                  : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-sky-400/60 hover:text-sky-300'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>练习设置</span>
            </button>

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
          <ChromaticKeyGrid
            selectedKeyId={selectedKeyId}
            patternId={patternId}
            masteryMap={masteryMap}
            isPracticing={isPracticing}
            onSelectKey={(keyId) => {
              setSelectedKeyId(keyId);
              setFingeringOverrides({});
              setStepIdx(0);
            }}
          />

          {showMatrix && (
            <ChromaticMasteryMatrix
              masteryMap={masteryMap}
              selectedKeyId={selectedKeyId}
              patternId={patternId}
              templates={templates}
              isPracticing={isPracticing}
              onSelectCell={(kId, pId) => {
                setSelectedKeyId(kId);
                setPatternId(pId);
                setFingeringOverrides({});
                setStepIdx(0);
              }}
              onApplyTemplate={handleApplyTemplate}
              onSaveTemplate={handleSaveTemplate}
              onDeleteTemplate={handleDeleteTemplate}
              onClose={() => setShowMatrix(false)}
            />
          )}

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
              <span
                className="text-slate-400"
                title={
                  exercise.breathReversalIndices.length > 0
                    ? `存在 ${exercise.breathReversalIndices.length} 处连续吹吸反转卡点，可尝试开启「顺滑换气」或点击卡片切换同音异孔`
                    : '当前吹吸流向较顺畅'
                }
              >
                吹吸反转{' '}
                <strong
                  className={
                    exercise.breathReversalIndices.length > 0 ? 'text-amber-300' : 'text-slate-200'
                  }
                >
                  {exercise.breathReversals}
                </strong>{' '}
                次
              </span>
              {exercise.breathReversalIndices.length > 0 && fingeringStrategy === 'standard' && !isPracticing && (
                <button
                  type="button"
                  onClick={() => {
                    setFingeringStrategy('smooth_breath');
                    onStatusMessage('已切换为「顺滑换气」指法以减少连续吹吸反转');
                  }}
                  className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300 hover:bg-amber-500/25 transition"
                >
                  一键顺滑指法
                </button>
              )}
              {activeCustomLick !== null && (
                <button
                  type="button"
                  disabled={isPracticing}
                  onClick={() => setActiveCustomLick(null)}
                  className="rounded border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-300 hover:bg-sky-500/25 disabled:opacity-50"
                >
                  乐句练习中 · 点此退回音阶
                </button>
              )}
              {isPracticing && countInLeft > 0 && (
                <span className="animate-pulse rounded-full border border-amber-400/60 bg-amber-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-200">
                  预备拍 {countInLeft}
                </span>
              )}
              {isPracticing && countInLeft === 0 && currentNote && (
                <span className="font-mono text-sky-300">
                  当前第 {stepIdx + 1}/{exercise.totalNotes} 音 ({progressPct}%)
                </span>
              )}
              {(patternId === 'ii_v_i' || patternId === 'ii_v_i_guide') && (
                <span className="rounded-full border border-violet-500/35 bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-violet-300">
                  当前和弦 {activeChord.label}
                </span>
              )}
              {isPracticing && slideDiagnostic && (
                <span className="animate-pulse rounded-full border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                  {slideDiagnostic === 'missing_slide'
                    ? '⚠ 漏按推杆！请按下推键'
                    : '⚠ 推杆未松！请松开推键'}
                </span>
              )}
              {isPracticing && !waitForNote && lastRhythmFeedback && (
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    lastRhythmFeedback.onBeat
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {lastRhythmFeedback.label}
                </span>
              )}
              {!isPracticing && rhythmSummary && (
                <span className="rounded-full border border-sky-500/35 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] text-sky-300">
                  节奏准点率 {rhythmSummary.onBeatRate}% · 均值 +{rhythmSummary.avgDelayMs}ms
                </span>
              )}
              {!isPracticing && pitchBiasReport && pitchBiasReport.slideAvgCents !== null && (
                <span
                  className="rounded-full border border-teal-500/35 bg-teal-500/15 px-2 py-0.5 font-mono text-[10px] text-teal-300"
                  title="对比按推杆与自然孔的音分偏差，可判断按推键时是否漏气偏低"
                >
                  推杆音准均值 {pitchBiasReport.slideAvgCents >= 0 ? '+' : ''}
                  {pitchBiasReport.slideAvgCents}¢
                  {pitchBiasReport.naturalAvgCents !== null
                    ? ` (自然 ${pitchBiasReport.naturalAvgCents >= 0 ? '+' : ''}${pitchBiasReport.naturalAvgCents}¢)`
                    : ''}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStreamLayout((m) => (m === 'strip' ? 'wrap' : 'strip'))}
                title="切换音符卡片流布局：单行滚动 / 多行平铺"
                className="rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5 text-[10px] text-slate-300 hover:border-sky-400/50 hover:text-sky-300 transition"
              >
                {streamLayout === 'wrap' ? '多行平铺' : '单行滚动'}
              </button>

              <button
                type="button"
                onClick={() => setShowSettings((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5 text-[10px] text-slate-300 hover:border-sky-400/50 hover:text-sky-300 transition"
                title="点击展开/收起练习设置"
              >
              <span>
                {rangeMode === 'low_oct'
                  ? '倍低音'
                  : rangeMode === '1oct'
                    ? '1八度'
                    : rangeMode === '2oct'
                      ? '2八度'
                      : '全音域'}
                {' · '}
                {notationMode === 'movable' ? '首调' : notationMode === 'fixed' ? '固定调' : '音名'}
                {' · '}
                {fingeringStrategy === 'standard' ? '标准指法' : '顺滑换气'}
                {' · '}
                {waitForNote ? '卡点等音' : `${bpm} BPM`}
                {backingMode !== 'off'
                  ? ` · ${backingMode === 'jazz' ? 'Jazz' : '底音'}:${activeChord.label}`
                  : ''}
              </span>
              {showSettings ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              </button>
            </div>
          </div>

          {showSettings && (
            <ChromaticSettingsDrawer
              isPracticing={isPracticing}
              rangeMode={rangeMode}
              onChangeRangeMode={(mode) => {
                setRangeMode(mode);
                setStepIdx(0);
              }}
              notationMode={notationMode}
              onChangeNotationMode={setNotationMode}
              fingeringStrategy={fingeringStrategy}
              onChangeFingeringStrategy={setFingeringStrategy}
              waitForNote={waitForNote}
              onChangeWaitForNote={setWaitForNote}
              bpm={bpm}
              onChangeBpm={setBpm}
              rhythmFeel={rhythmFeel}
              onChangeRhythmFeel={setRhythmFeel}
              metronomeEnabled={metronomeEnabled}
              onChangeMetronomeEnabled={setMetronomeEnabled}
              countInEnabled={countInEnabled}
              onChangeCountInEnabled={setCountInEnabled}
              autoRampBpm={autoRampBpm}
              onChangeAutoRampBpm={setAutoRampBpm}
              guideAudio={guideAudio}
              onChangeGuideAudio={setGuideAudio}
              backingMode={backingMode}
              onCycleBackingMode={() =>
                setBackingMode((m) => (m === 'off' ? 'drone' : m === 'drone' ? 'jazz' : 'off'))
              }
              activeChordLabel={activeChord.label}
              canSendToFollowAlong={Boolean(onSendToFollowAlong)}
              onSendToFollow={handleSendToFollow}
              completedKeysCount={completedKeysCount}
              onResetMastery={() => {
                setMasteryMap({});
                clearMasteryMapStorage();
              }}
            />
          )}

          {showLickDrawer && (
            <ChromaticLickDrawer
              selectedKeyId={selectedKeyId}
              onSelectKey={(kId) => {
                setSelectedKeyId(kId);
                setFingeringOverrides({});
                setStepIdx(0);
              }}
              harmonicaType={harmonicaType}
              harpKey={harpKey}
              chromaticTuning={chromaticTuning}
              customHolesC={customHolesC}
              fingeringStrategy={fingeringStrategy}
              lowOctave={rangeMode === 'low_oct'}
              onPreviewNote={(midi) => synthRef.current?.playNote(midi, 0.38)}
              onSendToFollowAlong={onSendToFollowAlong}
              onPracticeLick={(raw, roll12, order) => void handleStartLickPractice(raw, roll12, order)}
            />
          )}

          {showEarTrainer && (
            <ChromaticEarTrainer
              match={match}
              micActive={micActive}
              onEnsureMic={onEnsureMic}
              onPlayChord={(midis) => droneSynthRef.current?.playChord(midis, 0.065)}
              onPreviewNote={(midi) => synthRef.current?.playNote(midi, 0.45)}
              onStopChord={() => droneSynthRef.current?.stop()}
            />
          )}

          {/* 音阶音符流卡片（点击可试听 / 切换同音异孔） */}
          <ChromaticNoteStream
            notes={exercise.notes}
            isPracticing={isPracticing}
            stepIdx={stepIdx}
            notationMode={notationMode}
            selectedKeyId={selectedKeyId}
            patternId={patternId}
            activeChordLabel={activeChord.label}
            noteCardRefs={noteCardRefs}
            fingeringOverrides={fingeringOverrides}
            onSelectFingering={(idx, hole, action) =>
              setFingeringOverrides((prev) => ({ ...prev, [idx]: { hole, action } }))
            }
            onResetFingerings={() => setFingeringOverrides({})}
            slideMistakes={slideMistakes}
            breathReversalIndices={exercise.breathReversalIndices}
            streamLayout={streamLayout}
            onPreviewNote={(midi) => synthRef.current?.playNote(midi, 0.38)}
          />

          {marathonReport && marathonReport.length > 0 && (
            <ChromaticMarathonReportCard
              report={marathonReport}
              onClose={() => setMarathonReport(null)}
            />
          )}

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
