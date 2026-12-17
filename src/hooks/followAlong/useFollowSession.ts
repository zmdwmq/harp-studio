import React from 'react';
import { GuideMelodySynth } from '../../audio/guideSynth';
import {
  PB_STORAGE_KEY,
  loadPracticePbMap,
  type PracticePbRecord,
} from '../../components/followAlong/followAlongStorage';
import type { BreathAction, HarmonicaKey, PitchMatchResult } from '../../core/harmonicaMap';
import type { JamGmPrograms, JamProgressionId, JamStyleId } from '../../core/jamStyles';
import type { PluginTabSong } from '../../core/pluginSystem';
import {
  buildPracticeMotivationSnapshot,
  loadDailyMinutesGoal,
  loadPracticeDailyLog,
  recordPracticeSession,
  type PracticeBadgeStatus,
  type StrictStreakResult,
} from '../../core/practiceStats';
import { getRankDefinitionById, recordRankExamSongAttempt } from '../../core/rankExam';
import type { SongAccompanimentPlan } from '../../core/songAccompaniment';
import { safeStorageSetItem } from '../../core/storageMigration';
import {
  diagnoseLiveFrame,
  type LiveDiagnosticResult,
} from '../../core/practiceDiagnostics';
import {
  PracticeScorer,
  chordNameToMidiNotes,
  getNoteRangeForMeasures,
  isPitchMatchForNote,
  type PracticeNoteDetail,
  type PracticeReport,
  type TabNoteEvent,
} from '../../core/tabParser';

export interface UseFollowSessionParams {
  parsedNotes: TabNoteEvent[];
  totalBeats: number;
  songTitle: string;
  songKey: HarmonicaKey;
  notationMode: 'fixed' | 'movable';
  bpm: number;
  speedRate: number;
  activeSong: PluginTabSong | null;
  showCustomEditor: boolean;
  activeRankExam: { rankId: string; songId: string } | null;
  loopRange: { startIdx: number; endIdx: number } | null;
  loopEnabled: boolean;
  guideSynthEnabled: boolean;
  chordAccompEnabled: boolean;
  waitForNote: boolean;
  autoRampBpm: boolean;
  syncBacking: boolean;
  hasBackingTrack: boolean;
  backingTimeSec: number;
  backingOffsetSec: number;
  useCountIn: boolean;
  micActive: boolean;
  completedCurriculumDaysCount?: number;
  onPracticeFinished?: (report: PracticeReport) => void;
  match: PitchMatchResult | null;
  meterRms?: number;
  pitchConfidence?: number;
  onEnsureMic: () => Promise<void>;
  onStartCountIn: (bpm: number, onDone: () => void) => () => void;
  onStartBacking?: () => void;
  onStopBacking?: () => void;
  onTargetCueChange: (cue: { hole: number; action: BreathAction } | null) => void;
  onStatusMessage: (msg: string) => void;
  getSharedAudioContext?: () => AudioContext | null;
  jamRunningRef: React.MutableRefObject<boolean>;
  songAccompanimentPlan: SongAccompanimentPlan;
  startJamForContext: (opts: {
    styleId?: JamStyleId;
    progressionId?: JamProgressionId;
    customText?: string;
    gmOverride?: Partial<JamGmPrograms>;
    volumes?: { drums?: number; bass?: number; comp?: number };
    bpmVal: number;
    keyVal: HarmonicaKey;
  }) => void;
  onSeekJamBar?: (barIndex: number, stepInBar?: number) => void;
}

export function useFollowSession({
  parsedNotes,
  totalBeats,
  songTitle,
  songKey,
  notationMode,
  bpm,
  speedRate,
  activeSong,
  showCustomEditor,
  activeRankExam,
  loopRange,
  loopEnabled,
  guideSynthEnabled,
  chordAccompEnabled,
  waitForNote,
  autoRampBpm,
  syncBacking,
  hasBackingTrack,
  backingTimeSec,
  backingOffsetSec,
  useCountIn,
  micActive,
  completedCurriculumDaysCount = 0,
  onPracticeFinished,
  match,
  meterRms = 0,
  pitchConfidence = 0,
  onEnsureMic,
  onStartCountIn,
  onStartBacking,
  onStopBacking,
  onTargetCueChange,
  onStatusMessage,
  getSharedAudioContext,
  jamRunningRef,
  songAccompanimentPlan,
  startJamForContext,
  onSeekJamBar,
}: UseFollowSessionParams) {
  const [pbMap, setPbMap] = React.useState<Record<string, PracticePbRecord>>(() => loadPracticePbMap());
  const [isNewPb, setIsNewPb] = React.useState(false);
  const [isPracticing, setIsPracticing] = React.useState(false);
  const [isCountingIn, setIsCountingIn] = React.useState(false);
  const [currentBeat, setCurrentBeat] = React.useState<number>(0);
  const [activeNoteIdx, setActiveNoteIdx] = React.useState<number>(-1);
  const [report, setReport] = React.useState<PracticeReport | null>(null);
  const [livePracticeBpm, setLivePracticeBpm] = React.useState<number>(84);
  const [rampStreak, setRampStreak] = React.useState<number>(0);
  const [resumeFromNoteIdx, setResumeFromNoteIdx] = React.useState<number | null>(null);
  const [lastReview, setLastReview] = React.useState<{
    report: PracticeReport;
    bpm: number;
    detailsByIdx: Record<number, PracticeNoteDetail>;
  } | null>(null);
  const [showReviewOverlay, setShowReviewOverlay] = React.useState<boolean>(true);
  const [liveDiagnosticHint, setLiveDiagnosticHint] = React.useState<LiveDiagnosticResult | null>(null);
  const [sessionMotivation, setSessionMotivation] = React.useState<{
    streak: StrictStreakResult;
    newlyUnlockedBadges: PracticeBadgeStatus[];
  } | null>(null);

  const livePracticeBpmRef = React.useRef<number>(84);
  const matchRef = React.useRef<PitchMatchResult | null>(match);
  matchRef.current = match;
  const rmsRef = React.useRef<number>(meterRms);
  rmsRef.current = meterRms;
  const confidenceRef = React.useRef<number>(pitchConfidence);
  confidenceRef.current = pitchConfidence;
  const backingTimeRef = React.useRef<number>(backingTimeSec);
  backingTimeRef.current = backingTimeSec;
  const sharedCtxGetterRef = React.useRef(getSharedAudioContext);
  sharedCtxGetterRef.current = getSharedAudioContext;
  const guideSynthRef = React.useRef<GuideMelodySynth | null>(null);
  if (!guideSynthRef.current) {
    guideSynthRef.current = new GuideMelodySynth(() => sharedCtxGetterRef.current?.() ?? null);
  }
  const lastGuidedNoteRef = React.useRef<number>(-1);
  const scorerRef = React.useRef(new PracticeScorer());
  const rafRef = React.useRef<number>(0);
  const cancelCountInRef = React.useRef<(() => void) | null>(null);
  const lastTargetCueKeyRef = React.useRef<string>('');
  const lastBeatUiRef = React.useRef<number>(-1);
  const lastActiveIdxRef = React.useRef<number>(-2);

  const emitTargetCue = React.useCallback(
    (cue: { hole: number; action: BreathAction } | null) => {
      const key = cue ? `${cue.hole}:${cue.action}` : '';
      if (key === lastTargetCueKeyRef.current) return;
      lastTargetCueKeyRef.current = key;
      onTargetCueChange(cue);
    },
    [onTargetCueChange],
  );

  const stopPractice = React.useCallback(
    (showResult: boolean) => {
      cancelCountInRef.current?.();
      cancelCountInRef.current = null;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      guideSynthRef.current?.stopAll();
      lastGuidedNoteRef.current = -1;
      if (syncBacking) {
        onStopBacking?.();
      }
      setIsCountingIn(false);
      setIsPracticing(false);
      setLiveDiagnosticHint(null);
      const stoppedAtIdx = lastActiveIdxRef.current;
      if (stoppedAtIdx > 0 && stoppedAtIdx < parsedNotes.length - 1) {
        const curMeasure = parsedNotes[stoppedAtIdx]?.measureIndex ?? 0;
        const measureRange = getNoteRangeForMeasures(parsedNotes, curMeasure, curMeasure);
        const resumeIdx = measureRange ? measureRange.startIdx : stoppedAtIdx;
        setResumeFromNoteIdx(resumeIdx > 0 ? resumeIdx : null);
      } else {
        setResumeFromNoteIdx(null);
      }
      lastActiveIdxRef.current = -1;
      lastBeatUiRef.current = -1;
      setActiveNoteIdx(-1);
      emitTargetCue(null);
      if (showResult && parsedNotes.length > 0) {
        const rep = scorerRef.current.buildReport(songTitle, notationMode);
        setReport(rep);
        const detailsByIdx: Record<number, PracticeNoteDetail> = {};
        for (const d of rep.details) {
          detailsByIdx[d.noteIndex] = d;
        }
        setLastReview({
          report: rep,
          bpm: livePracticeBpmRef.current || Math.max(30, Math.round(bpm * speedRate)),
          detailsByIdx,
        });
        setShowReviewOverlay(true);
        const pbKey = showCustomEditor || !activeSong ? 'custom' : activeSong.id;
        let achievedNewPb = false;
        let updatedPbMap = pbMap;
        setPbMap((prev) => {
          const old = prev[pbKey];
          achievedNewPb = !old || rep.totalScore > old.bestScore;
          const nextRec: PracticePbRecord = {
            bestScore: Math.max(old?.bestScore ?? 0, rep.totalScore),
            bestGrade: achievedNewPb ? rep.grade : old.bestGrade,
            playCount: (old?.playCount ?? 0) + 1,
            lastScores: [...(old?.lastScores ?? []), rep.totalScore].slice(-5),
          };
          const nextMap = { ...prev, [pbKey]: nextRec };
          updatedPbMap = nextMap;
          safeStorageSetItem(PB_STORAGE_KEY, JSON.stringify(nextMap));
          return nextMap;
        });
        setIsNewPb(achievedNewPb);
        const estSeconds = Math.max(
          20,
          Math.round((parsedNotes.length / Math.max(30, livePracticeBpmRef.current || bpm)) * 60),
        );
        const dailyGoalMinutes = loadDailyMinutesGoal();
        const beforeSnap = buildPracticeMotivationSnapshot({
          dailyLog: loadPracticeDailyLog(),
          dailyGoalMinutes,
          pbMap,
          completedCurriculumDaysCount,
          improvHistory: [],
          techniqueHistory: [],
        });
        const beforeUnlocked = new Set(
          beforeSnap.badges.filter((b) => b.unlocked).map((b) => b.id),
        );
        recordPracticeSession({
          source: 'followAlong',
          seconds: estSeconds,
          accuracyPct: rep.totalScore,
        });
        const afterSnap = buildPracticeMotivationSnapshot({
          dailyLog: loadPracticeDailyLog(),
          dailyGoalMinutes,
          pbMap: updatedPbMap,
          completedCurriculumDaysCount,
          improvHistory: [],
          techniqueHistory: [],
        });
        setSessionMotivation({
          streak: afterSnap.streak,
          newlyUnlockedBadges: afterSnap.badges.filter(
            (b) => b.unlocked && !beforeUnlocked.has(b.id),
          ),
        });
        onPracticeFinished?.(rep);
        if (activeRankExam && !showCustomEditor && activeSong && activeSong.id === activeRankExam.songId) {
          const rankDef = getRankDefinitionById(activeRankExam.rankId);
          const examRes = recordRankExamSongAttempt({
            rankId: activeRankExam.rankId,
            songId: activeSong.id,
            score: rep.totalScore,
            pbMap: updatedPbMap,
          });
          if (rankDef) {
            if (examRes.justPassed) {
              onStatusMessage(
                `恭喜通过段位考核「${rankDef.name}」，解锁称号【${rankDef.titleBadge}】！（本曲 ${rep.totalScore}%）`,
              );
            } else if (rep.totalScore >= rankDef.minScore) {
              onStatusMessage(
                `段位考核本曲达标：${rep.songTitle} ${rep.totalScore}%（≥ ${rankDef.minScore}%）`,
              );
            } else {
              onStatusMessage(
                `段位考核：${rep.songTitle} 得分 ${rep.totalScore}%（达标线 ${rankDef.minScore}%），可继续挑战`,
              );
            }
          }
        } else {
          onStatusMessage(
            `跟吹完成：${rep.songTitle} 得分 ${rep.totalScore}（${rep.grade} 级）${achievedNewPb ? ' · 新纪录！' : ''}`,
          );
        }
      }
    },
    [
      activeRankExam,
      activeSong,
      bpm,
      emitTargetCue,
      notationMode,
      onStatusMessage,
      onStopBacking,
      parsedNotes,
      pbMap,
      showCustomEditor,
      songTitle,
      speedRate,
      syncBacking,
    ],
  );

  React.useEffect(() => {
    return () => {
      cancelCountInRef.current?.();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      guideSynthRef.current?.dispose();
      onTargetCueChange(null);
    };
  }, [onTargetCueChange]);

  const handleTogglePractice = async (overrideStartIdx?: number | React.MouseEvent) => {
    const startNoteOverride =
      typeof overrideStartIdx === 'number' ? overrideStartIdx : undefined;
    if (isPracticing || isCountingIn) {
      stopPractice(isPracticing);
      return;
    }
    if (parsedNotes.length === 0) {
      onStatusMessage('当前简谱为空，请先输入或导入有效简谱');
      return;
    }
    if (!micActive) {
      await onEnsureMic();
    }
    setReport(null);
    scorerRef.current.reset(parsedNotes);
    const initialBeat =
      typeof startNoteOverride === 'number' && parsedNotes[startNoteOverride]
        ? parsedNotes[startNoteOverride].startBeat
        : 0;
    setCurrentBeat(initialBeat);

    const effectiveBpm = Math.max(30, Math.round(bpm * speedRate));
    const hasValidLoop =
      loopEnabled &&
      loopRange !== null &&
      parsedNotes[loopRange.startIdx] !== undefined &&
      parsedNotes[loopRange.endIdx] !== undefined;
    const loopStartBeat = hasValidLoop ? parsedNotes[loopRange.startIdx].startBeat : 0;
    const loopEndBeat = hasValidLoop
      ? parsedNotes[loopRange.endIdx].startBeat + parsedNotes[loopRange.endIdx].durationBeats
      : totalBeats;
    const loopSpan = Math.max(0.25, loopEndBeat - loopStartBeat);
    const resumeStartBeat = !hasValidLoop ? initialBeat : 0;

    const useBackingClock =
      syncBacking && hasBackingTrack && !hasValidLoop && !waitForNote && resumeStartBeat === 0;
    const beginLoop = () => {
      setIsCountingIn(false);
      setIsPracticing(true);
      lastGuidedNoteRef.current = -1;
      if (useBackingClock) {
        onStartBacking?.();
      } else if (jamRunningRef.current && !waitForNote) {
        if (hasValidLoop && loopRange && parsedNotes[loopRange.startIdx]) {
          const startBar = parsedNotes[loopRange.startIdx].measureIndex || 0;
          onSeekJamBar?.(startBar, 0);
        } else if (resumeStartBeat > 0) {
          const resumeNote = parsedNotes.find((n) => n.startBeat >= resumeStartBeat);
          onSeekJamBar?.(resumeNote?.measureIndex || 0, 0);
        } else {
          startJamForContext({
            styleId: songAccompanimentPlan.styleId,
            progressionId: songAccompanimentPlan.progressionId,
            customText: songAccompanimentPlan.customText,
            gmOverride: songAccompanimentPlan.gmOverride,
            volumes: songAccompanimentPlan.recommendedVolumes,
            bpmVal: effectiveBpm,
            keyVal: songKey,
          });
        }
      }
      let loopStartPerfMs = performance.now();
      let activePracticeBpm = effectiveBpm;
      let lastLoopPass = 0;
      let consecutivePass = 0;
      livePracticeBpmRef.current = activePracticeBpm;
      setLivePracticeBpm(activePracticeBpm);
      setRampStreak(0);
      let waitIdx =
        typeof startNoteOverride === 'number'
          ? startNoteOverride
          : hasValidLoop && loopRange
            ? loopRange.startIdx
            : 0;
      let holdAccumMs = 0;
      let restStartMs = performance.now();
      let lastTickPerfMs = restStartMs;
      let diagCandidateKind: LiveDiagnosticResult['kind'] | null = null;
      let diagCandidateMs = 0;
      let diagShownUntilMs = 0;
      lastBeatUiRef.current = -1;
      lastActiveIdxRef.current = -2;

      onStatusMessage(
        `正在跟吹：${songTitle} (${activePracticeBpm} BPM${speedRate !== 1 ? ` · ${speedRate}x` : ''}${waitForNote ? ' · 卡点等音' : ''}${hasValidLoop ? ' · A-B循环' : ''}${autoRampBpm && hasValidLoop ? ' · 自动提速(连2遍≥90分)' : ''}${useBackingClock ? ' · 伴奏同步' : ''})`,
      );

      const tick = (nowPerfMs: number) => {
        const dtMs = Math.min(50, Math.max(0, nowPerfMs - lastTickPerfMs));
        lastTickPerfMs = nowPerfMs;

        if (waitForNote) {
          const endBound = hasValidLoop && loopRange ? loopRange.endIdx : parsedNotes.length - 1;
          if (waitIdx > endBound) {
            if (hasValidLoop && loopRange) {
              waitIdx = loopRange.startIdx;
              holdAccumMs = 0;
              restStartMs = nowPerfMs;
            } else {
              lastActiveIdxRef.current = -1;
              stopPractice(true);
              return;
            }
          }
          const cur = parsedNotes[waitIdx];
          if (!cur) {
            stopPractice(true);
            return;
          }
          if (Math.abs(cur.startBeat - lastBeatUiRef.current) >= 0.02) {
            lastBeatUiRef.current = cur.startBeat;
            setCurrentBeat(cur.startBeat);
          }
          if (waitIdx !== lastActiveIdxRef.current) {
            lastActiveIdxRef.current = waitIdx;
            setActiveNoteIdx(waitIdx);
          }

          if (cur.isRest) {
            emitTargetCue(null);
            const restMs = (cur.durationBeats * 60000) / activePracticeBpm;
            if (nowPerfMs - restStartMs >= restMs) {
              waitIdx++;
              holdAccumMs = 0;
              restStartMs = nowPerfMs;
            }
            rafRef.current = requestAnimationFrame(tick);
            return;
          }

          if (waitIdx !== lastGuidedNoteRef.current) {
            lastGuidedNoteRef.current = waitIdx;
            const noteDurSec = (cur.durationBeats * 60) / activePracticeBpm;
            if (guideSynthEnabled) {
              guideSynthRef.current?.playNote(cur.targetMidi, noteDurSec * 0.92);
              if (cur.technique === 'double' && cur.secondaryDegree) {
                guideSynthRef.current?.playNote(cur.targetMidi + 4, noteDurSec * 0.92);
              }
            }
            if (chordAccompEnabled && cur.chord) {
              guideSynthRef.current?.playChord(chordNameToMidiNotes(cur.chord), noteDurSec * 1.8);
            }
          }
          emitTargetCue(
            cur.mapped ? { hole: cur.mapped.hole, action: cur.mapped.action } : null,
          );
          scorerRef.current.recordFrame(cur.startBeat, matchRef.current);

          if (isPitchMatchForNote(cur, matchRef.current)) {
            holdAccumMs += dtMs;
          } else {
            holdAccumMs = Math.max(0, holdAccumMs - dtMs * 0.8);
          }
          if (holdAccumMs >= 65) {
            waitIdx++;
            holdAccumMs = 0;
            restStartMs = nowPerfMs;
          }
          rafRef.current = requestAnimationFrame(tick);
          return;
        }

        const elapsedSec = (nowPerfMs - loopStartPerfMs) / 1000;
        const clockSec =
          useBackingClock && backingTimeRef.current > 0
            ? Math.max(0, backingTimeRef.current - backingOffsetSec)
            : elapsedSec;
        const rawBeat = (clockSec * activePracticeBpm) / 60;
        const currentLoopPass = hasValidLoop && loopSpan > 0 ? Math.floor(rawBeat / loopSpan) : 0;
        const wrappedLoop =
          hasValidLoop &&
          loopRange &&
          (useBackingClock ? currentLoopPass > lastLoopPass : rawBeat >= loopSpan);
        if (wrappedLoop && loopRange) {
          lastLoopPass = currentLoopPass;
          if (autoRampBpm) {
            const res = scorerRef.current.evaluateRange(loopRange.startIdx, loopRange.endIdx);
            if (res.total > 0 && res.score >= 90) {
              consecutivePass++;
              if (consecutivePass >= 2 && activePracticeBpm < 220) {
                consecutivePass = 0;
                activePracticeBpm = Math.min(220, activePracticeBpm + 5);
                livePracticeBpmRef.current = activePracticeBpm;
                setLivePracticeBpm(activePracticeBpm);
                setRampStreak(0);
                onStatusMessage(
                  `连续 2 遍 ≥90 分！自动提速 +5 BPM → ${activePracticeBpm} BPM`,
                );
              } else {
                setRampStreak(consecutivePass);
                onStatusMessage(
                  `本轮 ${res.score} 分达标 (${consecutivePass}/2)，再稳一遍自动 +5 BPM`,
                );
              }
            } else {
              consecutivePass = 0;
              setRampStreak(0);
              onStatusMessage(`本轮 ${res.score} 分（需连续 2 遍 ≥90 分提速）`);
            }
          }
          loopStartPerfMs = performance.now();
          lastGuidedNoteRef.current = -1;
          scorerRef.current.reset(parsedNotes);
          if (jamRunningRef.current && !useBackingClock) {
            const loopStartBar = parsedNotes[loopRange.startIdx]?.measureIndex || 0;
            onSeekJamBar?.(loopStartBar, 0);
          }
        }
        const beat = hasValidLoop
          ? loopStartBeat + (rawBeat % loopSpan)
          : resumeStartBeat + rawBeat;
        if (Math.abs(beat - lastBeatUiRef.current) >= 0.02) {
          lastBeatUiRef.current = beat;
          setCurrentBeat(beat);
        }

        const idx = scorerRef.current.recordFrame(
          beat,
          matchRef.current,
          rmsRef.current,
          confidenceRef.current,
        );
        if (idx !== lastActiveIdxRef.current) {
          lastActiveIdxRef.current = idx;
          setActiveNoteIdx(idx);
        }
        const cur = idx >= 0 ? parsedNotes[idx] : null;
        if (cur && !cur.isRest) {
          const diag = diagnoseLiveFrame({
            note: cur,
            match: matchRef.current,
            rms: rmsRef.current,
            confidence: confidenceRef.current,
          });
          if (diag) {
            if (diag.kind === diagCandidateKind) {
              diagCandidateMs += dtMs;
            } else {
              diagCandidateKind = diag.kind;
              diagCandidateMs = dtMs;
            }
            if (diagCandidateMs >= 240 && nowPerfMs >= diagShownUntilMs) {
              diagShownUntilMs = nowPerfMs + 1600;
              setLiveDiagnosticHint(diag);
            }
          } else {
            diagCandidateKind = null;
            diagCandidateMs = 0;
            if (nowPerfMs >= diagShownUntilMs) {
              setLiveDiagnosticHint((prev) => (prev ? null : prev));
            }
          }
        } else if (nowPerfMs >= diagShownUntilMs) {
          setLiveDiagnosticHint((prev) => (prev ? null : prev));
        }
        if (cur && !cur.isRest && idx !== lastGuidedNoteRef.current) {
          lastGuidedNoteRef.current = idx;
          const noteDurSec = (cur.durationBeats * 60) / activePracticeBpm;
          if (guideSynthEnabled) {
            guideSynthRef.current?.playNote(cur.targetMidi, noteDurSec * 0.92);
            if (cur.technique === 'double' && cur.secondaryDegree) {
              guideSynthRef.current?.playNote(cur.targetMidi + 4, noteDurSec * 0.92);
            }
          }
          if (chordAccompEnabled && cur.chord) {
            guideSynthRef.current?.playChord(chordNameToMidiNotes(cur.chord), noteDurSec * 1.8);
          }
        }
        emitTargetCue(
          cur?.mapped ? { hole: cur.mapped.hole, action: cur.mapped.action } : null,
        );

        if (!hasValidLoop && beat >= totalBeats) {
          lastActiveIdxRef.current = -1;
          stopPractice(true);
          return;
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    };

    if (useCountIn) {
      setIsCountingIn(true);
      onStatusMessage('预备拍倒计时中...');
      cancelCountInRef.current = onStartCountIn(effectiveBpm, beginLoop);
    } else {
      beginLoop();
    }
  };

  return {
    pbMap,
    isNewPb,
    isPracticing,
    isCountingIn,
    currentBeat,
    activeNoteIdx,
    report,
    setReport,
    livePracticeBpm,
    rampStreak,
    resumeFromNoteIdx,
    setResumeFromNoteIdx,
    lastReview,
    setLastReview,
    showReviewOverlay,
    setShowReviewOverlay,
    liveDiagnosticHint,
    sessionMotivation,
    guideSynthRef,
    scorerRef,
    stopPractice,
    handleTogglePractice,
  };
}
