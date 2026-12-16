import React from 'react';
import { FollowAlongToolbar } from './followAlong/FollowAlongToolbar';
import { FollowAlongReviewBar } from './followAlong/FollowAlongReviewBar';
import { CurriculumDrawer } from './followAlong/CurriculumDrawer';
import { RankExamDrawer } from './followAlong/RankExamDrawer';
import { CHROMATIC_GRADED_SONGS, ChromaticSongEntry } from '../core/chromaticSongLibrary';
import {
  BLUES_CROSS_HARP_SONGS,
  loadCompletedBluesCourseSteps,
  toggleBluesCourseStepCompleted,
} from '../core/bluesCrossHarpCourse';
import { abcToJianpu, musicXmlToJianpu } from '../core/scoreImporter';
import { FREE_FOLLOW_SONG_LIMIT, requestProUpgrade, useLicense } from '../core/license';
import {
  loadCompletedCurriculumDays,
  resolveCurriculumTrack,
  toggleCurriculumDayCompleted,
} from '../core/gradedCurriculum';
import {
  getJamStyle,
  JAM_STYLE_GROUP_LABELS,
  JAM_STYLES,
  JamGmPrograms,
  JamProgressionId,
  JamStyleGroup,
  JamStyleId,
} from '../core/jamStyles';
import type { JamPosition } from '../audio/jamBandEngine';
import {
  BreathAction,
  ChromaticTuning,
  DiatonicTuning,
  HARMONICA_KEYS,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
  getKeyPitchClass,
} from '../core/harmonicaMap';
import { PluginTabSong } from '../core/pluginSystem';
import { recordPracticeSession } from '../core/practiceStats';
import {
  RANK_EXAM_UPDATED_EVENT,
  buildTrackRankSummary,
  getRankDefinitionById,
  loadRankExamRecords,
  recordRankExamSongAttempt,
  resolveRankTrack,
} from '../core/rankExam';
import {
  PracticeNoteDetail,
  PracticeReport,
  PracticeScorer,
  chordNameToMidiNotes,
  computeFourBarLoopRange,
  getNoteRangeForMeasures,
  getTabTotalBeats,
  isPitchMatchForNote,
  parseJianpuTab,
  parseJianpuTextMeta,
} from '../core/tabParser';
import { inferBeatsPerMeasure } from '../core/tabSheetExporter';
import { generateSongAccompaniment, getDiatonicChordChoices } from '../core/songAccompaniment';
import { safeStorageSetItem } from '../core/storageMigration';
import { midiBytesToJianpu } from '../core/midiParser';
import { GuideMelodySynth } from '../audio/guideSynth';
import {
  GUIDE_INSTRUMENT_PRESETS,
  getEffectiveSoundEngineMode,
  getGuideInstrumentProgram,
  getSoundFontLoadState,
  prewarmSoundFont,
  setGuideInstrumentProgram,
  subscribeSoundFontState,
} from '../audio/soundFontService';
import { VideoJianpuSubtitle } from '../audio/VideoExporter';
import { PracticeReportModal } from './PracticeReportModal';
import { FollowAlongCustomEditor } from './FollowAlongCustomEditor';
import {
  PB_STORAGE_KEY,
  PracticePbRecord,
  loadPracticePbMap,
} from './followAlong/followAlongStorage';
import { FollowAlongPracticeSettings } from './followAlong/FollowAlongPracticeSettings';
import { FollowAlongNoteStream } from './followAlong/FollowAlongNoteStream';

const LazyJianpuImageImportModal = React.lazy(() =>
  import('./followAlong/JianpuImageImportModal').then((m) => ({
    default: m.JianpuImageImportModal,
  })),
);

const LazyTabSheetExportModal = React.lazy(() =>
  import('./followAlong/TabSheetExportModal').then((m) => ({
    default: m.TabSheetExportModal,
  })),
);

interface FollowAlongPanelProps {
  tabs: PluginTabSong[];
  harmonicaType: HarmonicaType;
  harpKey: HarmonicaKey;
  onChangeHarpKey?: (k: HarmonicaKey) => void;
  diatonicTuning: DiatonicTuning;
  chromaticTuning: ChromaticTuning;
  customHolesC?: HarmonicaHole[];
  match: PitchMatchResult | null;
  micActive: boolean;
  onEnsureMic: () => Promise<void>;
  onStartCountIn: (bpm: number, onDone: () => void) => () => void;
  onTargetCueChange: (cue: { hole: number; action: BreathAction } | null) => void;
  onStatusMessage: (msg: string) => void;
  hasBackingTrack?: boolean;
  backingTimeSec?: number;
  onStartBacking?: () => void;
  onStopBacking?: () => void;
  onSubtitleStateChange?: (subtitle: VideoJianpuSubtitle | undefined) => void;
  externalTabId?: string | null;
  embedded?: boolean;
  syncedTempo?: { bpm: number; isSwing: boolean; nonce: number } | null;
  onStartJamPractice?: (opts: {
    styleId: JamStyleId;
    keyPc: number;
    bpm: number;
    progressionId: JamProgressionId;
    customText?: string;
    gmOverride?: Partial<JamGmPrograms>;
    volumes?: { drums?: number; bass?: number; comp?: number };
  }) => boolean;
  onUpdateJamPractice?: (opts: {
    styleId?: JamStyleId;
    keyPc?: number;
    bpm?: number;
    progressionId?: JamProgressionId;
    customText?: string;
    gmOverride?: Partial<JamGmPrograms>;
    volumes?: { drums?: number; bass?: number; comp?: number };
  }) => void;
  onStopJamPractice?: () => void;
  onSetJamLoopRange?: (range: { startBar: number; endBar: number } | null) => void;
  onSeekJamBar?: (barIndex: number, stepInBar?: number) => void;
  subscribeJamState?: (cb: (running: boolean) => void) => () => void;
  subscribeJamPosition?: (cb: (pos: JamPosition | null) => void) => () => void;
  getSharedAudioContext?: () => AudioContext | null;
}

export const FollowAlongPanel: React.FC<FollowAlongPanelProps> = ({
  tabs,
  harmonicaType,
  harpKey,
  onChangeHarpKey,
  diatonicTuning,
  chromaticTuning,
  customHolesC,
  match,
  micActive,
  onEnsureMic,
  onStartCountIn,
  onTargetCueChange,
  onStatusMessage,
  hasBackingTrack = false,
  backingTimeSec = 0,
  onStartBacking,
  onStopBacking,
  onSubtitleStateChange,
  externalTabId,
  embedded = false,
  syncedTempo,
  onStartJamPractice,
  onUpdateJamPractice,
  onStopJamPractice,
  onSetJamLoopRange,
  onSeekJamBar,
  subscribeJamState,
  subscribeJamPosition,
  getSharedAudioContext,
}) => {
  const [collapsedState, setCollapsed] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem('harpstudio_follow_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
  const collapsed = embedded ? false : collapsedState;
  const [importedSongs, setImportedSongs] = React.useState<PluginTabSong[]>(() => {
    try {
      const raw = localStorage.getItem('harpstudio_imported_jianpu_v1');
      return raw ? (JSON.parse(raw) as PluginTabSong[]) : [];
    } catch {
      return [];
    }
  });
  const { isPro } = useLicense();
  const allSongs = React.useMemo(
    () => [...tabs, ...importedSongs, ...BLUES_CROSS_HARP_SONGS, ...CHROMATIC_GRADED_SONGS],
    [tabs, importedSongs],
  );
  const freeSongIds = React.useMemo(
    () => new Set(allSongs.slice(0, FREE_FOLLOW_SONG_LIMIT).map((s) => s.id)),
    [allSongs],
  );
  const curriculumTrack = resolveCurriculumTrack(harmonicaType);
  const [selectedTabId, setSelectedTabId] = React.useState<string>(
    () => allSongs[0]?.id ?? 'custom'
  );
  const [customNotation, setCustomNotation] = React.useState<string>(
    '3 3 4 5 | 5 4 3 2 | 1 1 2 3 | 3(1.5) 2(0.5) 2(2)'
  );
  const [customTitle, setCustomTitle] = React.useState<string>('我的自编简谱');
  const [showCustomEditor, setShowCustomEditor] = React.useState(false);
  const [showCurriculum, setShowCurriculum] = React.useState(false);
  const [showRankExam, setShowRankExam] = React.useState(false);
  const [activeRankExam, setActiveRankExam] = React.useState<{ rankId: string; songId: string } | null>(null);
  const [rankExamTick, setRankExamTick] = React.useState(0);
  const rankTrack = resolveRankTrack(harmonicaType);
  const [completedDays, setCompletedDays] = React.useState<number[]>(() =>
    loadCompletedCurriculumDays(curriculumTrack),
  );
  const [completedBluesSteps, setCompletedBluesSteps] = React.useState<number[]>(() =>
    loadCompletedBluesCourseSteps(),
  );
  const [activeCurriculumDay, setActiveCurriculumDay] = React.useState<number | null>(null);
  const [activeJamPreset, setActiveJamPreset] = React.useState<{
    styleId: JamStyleId;
    progressionId: JamProgressionId;
    customText?: string;
  } | null>(null);
  const [jamPracticeRunning, setJamPracticeRunning] = React.useState(false);
  const [jamBarIndex, setJamBarIndex] = React.useState<number | null>(null);
  const jamBarChipRefs = React.useRef<Record<number, HTMLElement | null>>({});

  React.useEffect(() => {
    setCompletedDays(loadCompletedCurriculumDays(curriculumTrack));
  }, [curriculumTrack]);
  const [bpm, setBpm] = React.useState<number>(() => allSongs[0]?.bpm ?? 84);
  React.useEffect(() => {
    if (!syncedTempo) return;
    setBpm(Math.max(40, Math.min(220, syncedTempo.bpm)));
  }, [syncedTempo?.nonce]);
  const [speedRate, setSpeedRate] = React.useState<0.5 | 0.75 | 1 | 1.25>(1);
  const [songKey, setSongKey] = React.useState<HarmonicaKey>(() => allSongs[0]?.key ?? 'C');

  React.useEffect(() => {
    if (!externalTabId) return;
    const found = allSongs.find((s) => s.id === externalTabId);
    if (found) {
      setCollapsed(false);
      setShowCustomEditor(false);
      setSelectedTabId(found.id);
      setBpm(found.bpm ?? 80);
      setSongKey(found.key ?? 'C');
    }
  }, [externalTabId, allSongs]);
  const [notationMode, setNotationMode] = React.useState<'fixed' | 'movable'>('fixed');
  const [transposeSemis, setTransposeSemis] = React.useState<number>(0);
  const [loopRange, setLoopRange] = React.useState<{ startIdx: number; endIdx: number } | null>(null);
  const [loopEnabled, setLoopEnabled] = React.useState(false);
  const [resumeFromNoteIdx, setResumeFromNoteIdx] = React.useState<number | null>(null);
  const [, setSfTick] = React.useState(0);
  React.useEffect(() => {
    prewarmSoundFont();
    return subscribeSoundFontState(() => setSfTick((v) => v + 1));
  }, [isPro]);
  const [guideSynthEnabled, setGuideSynthEnabled] = React.useState(false);
  const [chordAccompEnabled, setChordAccompEnabled] = React.useState(true);
  const [auditionOnClick, setAuditionOnClick] = React.useState(true);
  const [waitForNote, setWaitForNote] = React.useState(false);
  const [autoRampBpm, setAutoRampBpm] = React.useState(false);
  const [syncBacking, setSyncBacking] = React.useState(false);
  const [backingOffsetSec, setBackingOffsetSec] = React.useState<number>(0);
  const [showPracticeSettings, setShowPracticeSettings] = React.useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [layoutView, setLayoutView] = React.useState<'strip' | 'multiline'>('strip');
  const [pedalShortcutsEnabled, setPedalShortcutsEnabled] = React.useState(true);
  const [theaterMode, setTheaterMode] = React.useState(false);
  const [pbMap, setPbMap] = React.useState<Record<string, PracticePbRecord>>(() => loadPracticePbMap());

  React.useEffect(() => {
    const onRankUpdated = () => setRankExamTick((v) => v + 1);
    window.addEventListener(RANK_EXAM_UPDATED_EVENT, onRankUpdated);
    return () => window.removeEventListener(RANK_EXAM_UPDATED_EVENT, onRankUpdated);
  }, []);

  const highestRankTitle = React.useMemo(() => {
    void rankExamTick;
    const summary = buildTrackRankSummary(rankTrack, loadRankExamRecords(), pbMap);
    return summary.highestPassedRank?.titleBadge ?? null;
  }, [rankExamTick, rankTrack, pbMap]);
  const [isNewPb, setIsNewPb] = React.useState(false);
  const [useCountIn, setUseCountIn] = React.useState(true);
  const [isPracticing, setIsPracticing] = React.useState(false);
  const [hasActivatedFollow, setHasActivatedFollow] = React.useState(false);
  const [isCountingIn, setIsCountingIn] = React.useState(false);
  const [currentBeat, setCurrentBeat] = React.useState<number>(0);
  const [activeNoteIdx, setActiveNoteIdx] = React.useState<number>(-1);
  const [report, setReport] = React.useState<PracticeReport | null>(null);
  const [livePracticeBpm, setLivePracticeBpm] = React.useState<number>(84);
  const [rampStreak, setRampStreak] = React.useState<number>(0);
  const [lastReview, setLastReview] = React.useState<{
    report: PracticeReport;
    bpm: number;
    detailsByIdx: Record<number, PracticeNoteDetail>;
  } | null>(null);
  const [showReviewOverlay, setShowReviewOverlay] = React.useState<boolean>(true);
  const [showImageImportModal, setShowImageImportModal] = React.useState<boolean>(false);
  const [showTabSheetExportModal, setShowTabSheetExportModal] = React.useState<boolean>(false);
  const measureAnchorRef = React.useRef<number | null>(null);
  const livePracticeBpmRef = React.useRef<number>(84);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const matchRef = React.useRef<PitchMatchResult | null>(match);
  matchRef.current = match;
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
  const notePillRefs = React.useRef<Record<number, HTMLDivElement | null>>({});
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
    [onTargetCueChange]
  );

  const activeSong = React.useMemo(
    () => allSongs.find((tb) => tb.id === selectedTabId) ?? null,
    [allSongs, selectedTabId]
  );

  const notationText = showCustomEditor || !activeSong ? customNotation : activeSong.notation;
  const songTitle =
    showCustomEditor || !activeSong
      ? activeCurriculumDay !== null
        ? customTitle
        : '自定义简谱'
      : activeSong.title;

  const parsedNotes = React.useMemo(
    () =>
      parseJianpuTab(
        notationText,
        harmonicaType,
        harpKey,
        diatonicTuning,
        chromaticTuning,
        customHolesC,
        transposeSemis,
        songKey
      ),
    [
      notationText,
      harmonicaType,
      harpKey,
      diatonicTuning,
      chromaticTuning,
      customHolesC,
      transposeSemis,
      songKey,
    ]
  );
  const totalBeats = React.useMemo(() => getTabTotalBeats(parsedNotes), [parsedNotes]);

  const [jamStyleOverride, setJamStyleOverride] = React.useState<JamStyleId | 'auto'>('auto');
  const [abCompareStyleB, setAbCompareStyleB] = React.useState<JamStyleId | null>(null);
  const [abActiveSlot, setAbActiveSlot] = React.useState<'A' | 'B'>('A');
  const [barChordOverrides, setBarChordOverrides] = React.useState<Record<number, string>>({});
  const [editingBarIdx, setEditingBarIdx] = React.useState<number | null>(null);
  const [editingBarDraft, setEditingBarDraft] = React.useState<string>('');

  React.useEffect(() => {
    setJamStyleOverride('auto');
    setAbCompareStyleB(null);
    setAbActiveSlot('A');
    setBarChordOverrides({});
    setEditingBarIdx(null);
  }, [activeSong?.id]);

  const songAccompanimentPlan = React.useMemo(
    () =>
      generateSongAccompaniment(parsedNotes, songKey, {
        bpm: Math.max(40, Math.round(bpm * speedRate)),
        harmonicaType,
        songId: activeSong?.id,
        title: songTitle,
        preferredStyleId: activeJamPreset?.styleId ?? activeSong?.jamStyleId,
        styleOverride: jamStyleOverride === 'auto' ? undefined : jamStyleOverride,
        explicitCustomChords: activeJamPreset?.customText ?? activeSong?.jamCustomChords,
        barChordOverrides,
      }),
    [
      activeJamPreset?.customText,
      activeJamPreset?.styleId,
      activeSong?.id,
      activeSong?.jamCustomChords,
      activeSong?.jamStyleId,
      barChordOverrides,
      bpm,
      harmonicaType,
      jamStyleOverride,
      parsedNotes,
      songKey,
      songTitle,
      speedRate,
    ],
  );

  React.useEffect(() => {
    if (!subscribeJamState) return;
    return subscribeJamState((running) => {
      setJamPracticeRunning(running);
      if (!running) setJamBarIndex(null);
    });
  }, [subscribeJamState]);

  React.useEffect(() => {
    if (!subscribeJamPosition) return;
    return subscribeJamPosition((pos) => {
      setJamBarIndex(pos ? pos.barIndex : null);
    });
  }, [subscribeJamPosition]);

  React.useEffect(() => {
    if (!jamPracticeRunning || jamBarIndex === null) return;
    const chip = jamBarChipRefs.current[jamBarIndex];
    if (!chip || typeof chip.scrollIntoView !== 'function') return;
    const reduced =
      document.documentElement.dataset.reducedMotion === 'true' ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    chip.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [jamPracticeRunning, jamBarIndex]);

  React.useEffect(() => {
    if (!jamPracticeRunning || !onUpdateJamPractice) return;
    onUpdateJamPractice({
      styleId: songAccompanimentPlan.styleId,
      keyPc: songAccompanimentPlan.keyPc,
      bpm: Math.max(40, Math.min(220, Math.round(bpm * speedRate))),
      progressionId: songAccompanimentPlan.progressionId,
      customText: songAccompanimentPlan.customText,
      gmOverride: songAccompanimentPlan.gmOverride,
      volumes: {
        drums: 0.85,
        bass: 0.85,
        comp: 0.85,
        ...(songAccompanimentPlan.recommendedVolumes ?? {}),
      },
    });
  }, [
    bpm,
    jamPracticeRunning,
    onUpdateJamPractice,
    songAccompanimentPlan,
    speedRate,
  ]);

  React.useEffect(() => {
    if (!onSetJamLoopRange) return;
    if (
      loopRange &&
      loopRange.startIdx >= 0 &&
      loopRange.endIdx >= loopRange.startIdx &&
      parsedNotes[loopRange.startIdx] &&
      parsedNotes[loopRange.endIdx]
    ) {
      const startBar = parsedNotes[loopRange.startIdx].measureIndex || 0;
      const endBar = parsedNotes[loopRange.endIdx].measureIndex || 0;
      onSetJamLoopRange({ startBar, endBar });
    } else {
      onSetJamLoopRange(null);
    }
  }, [loopRange, onSetJamLoopRange, parsedNotes]);

  React.useEffect(() => {
    if (isPracticing || externalTabId) {
      setHasActivatedFollow(true);
    }
  }, [isPracticing, externalTabId]);

  React.useEffect(() => {
    if (!onSubtitleStateChange || !hasActivatedFollow) return;
    if (parsedNotes.length === 0) {
      onSubtitleStateChange(undefined);
    } else {
      onSubtitleStateChange({
        songTitle,
        bpm: Math.max(30, Math.round(bpm * speedRate)),
        songKey,
        notes: parsedNotes,
        displayMode: notationMode,
        offsetSec: backingOffsetSec,
      });
    }
  }, [
    hasActivatedFollow,
    onSubtitleStateChange,
    songTitle,
    bpm,
    speedRate,
    songKey,
    parsedNotes,
    notationMode,
    backingOffsetSec,
  ]);

  React.useEffect(() => {
    setLoopRange(null);
    setLoopEnabled(false);
    setResumeFromNoteIdx(null);
    setLastReview(null);
    measureAnchorRef.current = null;
  }, [selectedTabId, notationText]);

  React.useEffect(() => {
    if (activeSong && !showCustomEditor) {
      setBpm(activeSong.bpm);
      setSongKey(activeSong.key ?? 'C');
    }
  }, [activeSong, showCustomEditor]);

  React.useEffect(() => {
    if (isPracticing || isCountingIn) return;
    setResumeFromNoteIdx(null);
    measureAnchorRef.current = null;
    notePillRefs.current[0]?.scrollIntoView?.({
      behavior: 'auto',
      inline: 'start',
      block: 'nearest',
    });
  }, [selectedTabId, showCustomEditor]);

  React.useEffect(() => {
    if (activeNoteIdx >= 0) {
      const reduced =
        (typeof document !== 'undefined' &&
          document.documentElement.dataset.reducedMotion === 'true') ||
        (typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      notePillRefs.current[activeNoteIdx]?.scrollIntoView?.({
        behavior: reduced ? 'auto' : 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [activeNoteIdx]);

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
      const stoppedAtIdx = lastActiveIdxRef.current;
      if (
        stoppedAtIdx > 0 &&
        stoppedAtIdx < parsedNotes.length - 1
      ) {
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
        recordPracticeSession({
          source: 'followAlong',
          seconds: estSeconds,
          accuracyPct: rep.totalScore,
        });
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
            `跟吹完成：${rep.songTitle} 得分 ${rep.totalScore}（${rep.grade} 级）${achievedNewPb ? ' · 新纪录！' : ''}`
          );
        }
      }
    },
    [activeSong, bpm, notationMode, onStatusMessage, onStopBacking, onTargetCueChange, parsedNotes.length, showCustomEditor, songTitle, speedRate, syncBacking]
  );

  const jamRunningRef = React.useRef(jamPracticeRunning);
  jamRunningRef.current = jamPracticeRunning;
  const stopJamPracticeRef = React.useRef(onStopJamPractice);
  stopJamPracticeRef.current = onStopJamPractice;

  React.useEffect(() => {
    return () => {
      cancelCountInRef.current?.();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      guideSynthRef.current?.dispose();
      onTargetCueChange(null);
      if (jamRunningRef.current) {
        stopJamPracticeRef.current?.();
      }
    };
  }, [onTargetCueChange]);

  const startJamForContext = React.useCallback(
    (opts: {
      styleId?: JamStyleId;
      progressionId?: JamProgressionId;
      customText?: string;
      gmOverride?: Partial<JamGmPrograms>;
      volumes?: { drums?: number; bass?: number; comp?: number };
      bpmVal: number;
      keyVal: HarmonicaKey;
    }) => {
      if (!onStartJamPractice) return;
      const isChr = harmonicaType.startsWith('chromatic');
      const styleId: JamStyleId = opts.styleId ?? (isChr ? 'pop_ballad' : 'blues_shuffle');
      const progressionId: JamProgressionId =
        opts.progressionId ?? (isChr ? 'pop_1564' : 'blues12');
      const keyPc = getKeyPitchClass(opts.keyVal);
      const ok = onStartJamPractice({
        styleId,
        keyPc,
        bpm: Math.max(40, Math.min(220, Math.round(opts.bpmVal))),
        progressionId,
        customText: opts.customText,
        gmOverride: opts.gmOverride,
        volumes: opts.volumes,
      });
      if (ok) {
        setJamPracticeRunning(true);
      }
    },
    [harmonicaType, onStartJamPractice],
  );

  const handleToggleJamPractice = React.useCallback(() => {
    if (jamPracticeRunning) {
      onStopJamPractice?.();
      setJamPracticeRunning(false);
      return;
    }
    const effectiveBpm = Math.max(40, Math.min(220, Math.round(bpm * speedRate)));
    startJamForContext({
      styleId: songAccompanimentPlan.styleId,
      progressionId: songAccompanimentPlan.progressionId,
      customText: songAccompanimentPlan.customText,
      gmOverride: songAccompanimentPlan.gmOverride,
      volumes: songAccompanimentPlan.recommendedVolumes,
      bpmVal: effectiveBpm,
      keyVal: songKey,
    });
    const preview = songAccompanimentPlan.barChords.slice(0, 4).join(' | ');
    onStatusMessage(
      `已为《${songTitle}》开启${songAccompanimentPlan.arrangementLabel ?? '专属伴奏'}（${songAccompanimentPlan.totalBars} 小节 · ${songAccompanimentPlan.beatsPerBar}/4 拍 · ${preview}${songAccompanimentPlan.totalBars > 4 ? ' ...' : ''}）`,
    );
  }, [
    bpm,
    jamPracticeRunning,
    onStatusMessage,
    onStopJamPractice,
    songAccompanimentPlan,
    songKey,
    songTitle,
    speedRate,
    startJamForContext,
  ]);

  const handleImportJianpuFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const lowerName = file.name.toLowerCase();
      let importedTitle = file.name.replace(/\.[^.]+$/, '') || '导入简谱';
      let importedBpm = bpm;
      let importedKey: HarmonicaKey = songKey;
      let importedNotation = '';

      if (lowerName.endsWith('.mid') || lowerName.endsWith('.midi')) {
        const buf = await file.arrayBuffer();
        const midRes = midiBytesToJianpu(new Uint8Array(buf), songKey);
        importedTitle = midRes.title || importedTitle;
        importedBpm = midRes.bpm;
        importedKey = midRes.key;
        importedNotation = midRes.notation;
      } else if (lowerName.endsWith('.abc')) {
        const text = await file.text();
        const abcRes = abcToJianpu(text);
        importedTitle = abcRes.title || importedTitle;
        importedBpm = abcRes.bpm;
        importedKey = abcRes.songKey;
        importedNotation = abcRes.notation;
      } else if (lowerName.endsWith('.xml') || lowerName.endsWith('.musicxml')) {
        const text = await file.text();
        const xmlRes = musicXmlToJianpu(text);
        importedTitle = xmlRes.title || importedTitle;
        importedBpm = xmlRes.bpm;
        importedKey = xmlRes.songKey;
        importedNotation = xmlRes.notation;
      } else {
        const text = await file.text();
        importedNotation = text;
        if (lowerName.endsWith('.json')) {
          const obj = JSON.parse(text) as Partial<PluginTabSong>;
          if (!obj.notation || typeof obj.notation !== 'string') {
            throw new Error('JSON 中缺少 notation 简谱字段');
          }
          importedTitle = obj.title || importedTitle;
          importedBpm = typeof obj.bpm === 'number' ? obj.bpm : bpm;
          if (obj.key && HARMONICA_KEYS.some((k) => k.key === obj.key)) {
            importedKey = obj.key;
          }
          importedNotation = obj.notation;
        } else {
          const meta = parseJianpuTextMeta(text);
          if (meta.key) importedKey = meta.key;
          if (meta.bpm) importedBpm = meta.bpm;
          importedNotation = meta.notation;
        }
      }

      const testParsed = parseJianpuTab(
        importedNotation,
        harmonicaType,
        harpKey,
        diatonicTuning,
        chromaticTuning,
        customHolesC,
        0,
        importedKey
      );
      if (testParsed.length === 0) {
        throw new Error('未识别到有效简谱音符（如 1 2 3 4 5）');
      }

      const newSong: PluginTabSong = {
        id: `imported-${Date.now()}`,
        title: `[导入] ${importedTitle}`,
        bpm: importedBpm,
        harmonicaType,
        key: importedKey,
        notation: importedNotation,
      };
      const nextList = [...importedSongs, newSong];
      setImportedSongs(nextList);
      safeStorageSetItem('harpstudio_imported_jianpu_v1', JSON.stringify(nextList));
      setShowCustomEditor(false);
      setSelectedTabId(newSong.id);
      setBpm(importedBpm);
      onStatusMessage(`已导入简谱：${newSong.title}（共 ${testParsed.length} 个音符）`);
    } catch (err) {
      onStatusMessage(`导入简谱失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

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
      lastBeatUiRef.current = -1;
      lastActiveIdxRef.current = -2;

      onStatusMessage(
        `正在跟吹：${songTitle} (${activePracticeBpm} BPM${speedRate !== 1 ? ` · ${speedRate}x` : ''}${waitForNote ? ' · 卡点等音' : ''}${hasValidLoop ? ' · A-B循环' : ''}${autoRampBpm && hasValidLoop ? ' · 自动提速(连2遍≥90分)' : ''}${useBackingClock ? ' · 伴奏同步' : ''})`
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
            cur.mapped ? { hole: cur.mapped.hole, action: cur.mapped.action } : null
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
                  `连续 2 遍 ≥90 分！自动提速 +5 BPM → ${activePracticeBpm} BPM`
                );
              } else {
                setRampStreak(consecutivePass);
                onStatusMessage(
                  `本轮 ${res.score} 分达标 (${consecutivePass}/2)，再稳一遍自动 +5 BPM`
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

        const idx = scorerRef.current.recordFrame(beat, matchRef.current);
        if (idx !== lastActiveIdxRef.current) {
          lastActiveIdxRef.current = idx;
          setActiveNoteIdx(idx);
        }
        const cur = idx >= 0 ? parsedNotes[idx] : null;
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
          cur?.mapped ? { hole: cur.mapped.hole, action: cur.mapped.action } : null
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

  const togglePracticeRef = React.useRef<() => void>(() => {});
  const stopPracticeRef = React.useRef<(buildScore: boolean) => void>(() => {});
  togglePracticeRef.current = () => {
    void handleTogglePractice();
  };
  stopPracticeRef.current = (buildScore: boolean) => {
    stopPractice(buildScore);
  };

  React.useEffect(() => {
    if (!pedalShortcutsEnabled || collapsed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (document.querySelector('.fixed.inset-0.z-50:not([data-follow-theater])')) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        togglePracticeRef.current();
        return;
      }

      if (e.code === 'KeyR' || e.code === 'PageDown') {
        e.preventDefault();
        if (isPracticing || isCountingIn) {
          stopPracticeRef.current(false);
          setTimeout(() => togglePracticeRef.current(), 60);
        } else {
          togglePracticeRef.current();
        }
        return;
      }

      if (e.code === 'PageUp') {
        e.preventDefault();
        if (isPracticing || isCountingIn) {
          stopPracticeRef.current(true);
        } else if (allSongs.length > 1) {
          const pool = isPro ? allSongs : allSongs.slice(0, FREE_FOLLOW_SONG_LIMIT);
          const idx = Math.max(0, pool.findIndex((s) => s.id === selectedTabId));
          const prevIdx = (idx - 1 + pool.length) % pool.length;
          setShowCustomEditor(false);
          setSelectedTabId(pool[prevIdx].id);
        }
        return;
      }

      if ((e.code === 'ArrowRight' || e.code === 'ArrowLeft') && !isPracticing && !isCountingIn) {
        if (allSongs.length > 1) {
          e.preventDefault();
          const pool = isPro ? allSongs : allSongs.slice(0, FREE_FOLLOW_SONG_LIMIT);
          const idx = Math.max(0, pool.findIndex((s) => s.id === selectedTabId));
          const delta = e.code === 'ArrowRight' ? 1 : -1;
          const nextIdx = (idx + delta + pool.length) % pool.length;
          setShowCustomEditor(false);
          setSelectedTabId(pool[nextIdx].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pedalShortcutsEnabled, collapsed, isPracticing, isCountingIn, allSongs, selectedTabId, isPro]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('harpstudio_follow_collapsed_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  React.useEffect(() => {
    if (!theaterMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTheaterMode(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [theaterMode]);

  return (
    <section
      data-follow-theater={theaterMode ? '1' : undefined}
      className={
        theaterMode
          ? 'hs-titlebar-no-drag fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto bg-hs-bg/98 px-6 pb-6 pt-12 backdrop-blur-md'
          : embedded
            ? 'p-2'
            : 'rounded-xl border border-hs-border bg-hs-panel p-4 shadow-lg'
      }
    >
      <FollowAlongToolbar
        embedded={embedded}
        theaterMode={theaterMode}
        collapsed={collapsed}
        showCustomEditor={showCustomEditor}
        selectedTabId={selectedTabId}
        allSongs={allSongs}
        importedSongs={importedSongs}
        pbMap={pbMap}
        isPracticing={isPracticing}
        isCountingIn={isCountingIn}
        harmonicaType={harmonicaType}
        harpKey={harpKey}
        songKey={songKey}
        notationMode={notationMode}
        showPracticeSettings={showPracticeSettings}
        showCurriculum={showCurriculum}
        showRankExam={showRankExam}
        highestRankTitle={highestRankTitle}
        jamPracticeRunning={jamPracticeRunning}
        fileInputRef={fileInputRef}
        onToggleCollapsed={toggleCollapsed}
        onSelectSongOrCustom={(val) => {
          setActiveCurriculumDay(null);
          if (jamPracticeRunning) {
            onStopJamPractice?.();
            setJamPracticeRunning(false);
          }
          if (val === '__custom__') {
            setShowCustomEditor(true);
            setActiveJamPreset(null);
          } else {
            const found = allSongs.find((s) => s.id === val);
            if (!isPro && !freeSongIds.has(val)) {
              requestProUpgrade('follow_full_library', `全量曲库（${found?.title ?? '进阶曲目'}）`);
              return;
            }
            setShowCustomEditor(false);
            setSelectedTabId(val);
            if (found) {
              setBpm(found.bpm ?? 84);
              setSongKey(found.key ?? 'C');
              setActiveJamPreset(
                found.jamStyleId && found.jamProgressionId
                  ? {
                      styleId: found.jamStyleId,
                      progressionId: found.jamProgressionId,
                      customText: found.jamCustomChords,
                    }
                  : null,
              );
            }
          }
        }}
        onDeleteImportedSong={(targetId) => {
          const nextList = importedSongs.filter((s) => s.id !== targetId);
          setImportedSongs(nextList);
          safeStorageSetItem('harpstudio_imported_jianpu_v1', JSON.stringify(nextList));
          setSelectedTabId(tabs[0]?.id ?? nextList[0]?.id ?? '__custom__');
          onStatusMessage('已从曲库删除该自建/导入简谱');
        }}
        onImportJianpuFile={handleImportJianpuFile}
        onChangeHarpKey={onChangeHarpKey}
        onChangeSongKey={setSongKey}
        onChangeNotationMode={setNotationMode}
        onOpenImageImport={() => {
          if (!isPro) {
            requestProUpgrade('custom_score_import', '图片识谱 / 自定义曲谱导入');
            return;
          }
          setShowImageImportModal(true);
        }}
        onOpenTabSheetExport={() => {
          if (!isPro) {
            requestProUpgrade('tab_sheet_export', '口琴孔位谱纸导出与 A4 打印');
            return;
          }
          setShowTabSheetExportModal(true);
        }}
        onToggleCurriculum={() => {
          if (collapsed) setCollapsed(false);
          setShowRankExam(false);
          setShowCurriculum((v) => !v);
        }}
        onToggleRankExam={() => {
          if (!isPro) {
            requestProUpgrade('rank_exam', '分乐器 3 阶段位考核');
            return;
          }
          if (collapsed) setCollapsed(false);
          setShowCurriculum(false);
          setShowRankExam((v) => !v);
        }}
        onToggleJamPractice={
          onStartJamPractice
            ? () => {
                if (!isPro) {
                  requestProUpgrade('jam_band_accompaniment', '课程/曲目实时合成伴奏');
                  return;
                }
                handleToggleJamPractice();
              }
            : undefined
        }
        onTogglePracticeSettings={() => setShowPracticeSettings((v) => !v)}
        onTogglePractice={handleTogglePractice}
        onToggleTheaterMode={() => {
          if (collapsed) setCollapsed(false);
          setTheaterMode((v) => !v);
        }}
      />

      {!collapsed && jamPracticeRunning && (
        <div className="mb-2.5 space-y-1.5">
          <div className="flex items-center gap-2 overflow-x-auto rounded-hs-control border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-hs-xs">
            <span className="shrink-0 font-semibold text-hs-warn">
              {songAccompanimentPlan.arrangementLabel ?? '本曲专属伴奏'}
            </span>
            <select
              aria-label="伴奏风格切换"
              value={jamStyleOverride}
              onChange={(e) => {
                setJamStyleOverride(e.target.value as JamStyleId | 'auto');
                setAbActiveSlot('A');
              }}
              className="shrink-0 rounded border border-hs-border bg-hs-surface-2 px-1.5 py-0.5 text-hs-2xs text-hs-text outline-none focus:border-hs-accent"
            >
              <option value="auto">
                原曲推荐 ({getJamStyle(songAccompanimentPlan.styleId).label})
              </option>
              {(['classic_folk', 'jazz_pop', 'blues'] as JamStyleGroup[]).map((grp) => (
                <optgroup key={grp} label={JAM_STYLE_GROUP_LABELS[grp]}>
                  {JAM_STYLES.filter((s) => s.group === grp).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {(() => {
              const curStyle = getJamStyle(songAccompanimentPlan.styleId);
              const sameMeterStyles = JAM_STYLES.filter(
                (s) => s.beatsPerBar === curStyle.beatsPerBar && s.id !== curStyle.id,
              );
              const defaultStyleB = sameMeterStyles[0]?.id ?? curStyle.id;
              const styleB = abCompareStyleB ?? defaultStyleB;
              return (
                <div className="flex shrink-0 items-center gap-1 rounded border border-hs-border bg-hs-surface-2 px-1.5 py-0.5 text-hs-2xs">
                  <button
                    type="button"
                    title="在同一小节内一键切换 A(推荐) / B(对比) 伴奏风格"
                    onClick={() => {
                      const targetBar = jamBarIndex ?? 0;
                      if (!abCompareStyleB) {
                        setAbCompareStyleB(styleB);
                        setAbActiveSlot('B');
                        setJamStyleOverride(styleB);
                      } else if (abActiveSlot === 'A') {
                        setAbActiveSlot('B');
                        setJamStyleOverride(styleB);
                      } else {
                        setAbActiveSlot('A');
                        setJamStyleOverride('auto');
                      }
                      onSeekJamBar?.(targetBar, 0);
                    }}
                    className={`cursor-pointer rounded px-1.5 py-0.5 font-semibold transition ${
                      abCompareStyleB
                        ? 'bg-hs-accent text-white'
                        : 'text-hs-sub hover:text-hs-text'
                    }`}
                  >
                    {abCompareStyleB ? `A↔B · 当前${abActiveSlot}` : 'A/B对比'}
                  </button>
                  {abCompareStyleB && (
                    <>
                      <select
                        aria-label="对比风格B"
                        value={styleB}
                        onChange={(e) => {
                          const nextB = e.target.value as JamStyleId;
                          setAbCompareStyleB(nextB);
                          if (abActiveSlot === 'B') {
                            setJamStyleOverride(nextB);
                            onSeekJamBar?.(jamBarIndex ?? 0, 0);
                          }
                        }}
                        className="rounded border border-hs-border bg-hs-panel px-1 py-0.5 text-hs-2xs text-hs-text outline-none"
                      >
                        {sameMeterStyles.map((s) => (
                          <option key={s.id} value={s.id}>
                            B: {s.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-label="退出风格对比"
                        onClick={() => {
                          setAbCompareStyleB(null);
                          setAbActiveSlot('A');
                          setJamStyleOverride('auto');
                        }}
                        className="cursor-pointer px-1 text-hs-muted hover:text-hs-text"
                      >
                        ×
                      </button>
                    </>
                  )}
                </div>
              );
            })()}
            <span className="shrink-0 font-mono text-hs-2xs text-hs-muted">
              {songAccompanimentPlan.beatsPerBar}/4 · {Math.max(40, Math.min(220, Math.round(bpm * speedRate)))} BPM · 1={songKey}
            </span>
            <div className="flex items-center gap-1 overflow-x-auto py-0.5">
              {songAccompanimentPlan.barChords.map((chordText, idx) => {
                const isCurrentBar = jamBarIndex === idx;
                const isEditing = editingBarIdx === idx;
                const hasOverride = Boolean(barChordOverrides[idx]);
                return (
                  <button
                    key={`${idx}-${chordText}`}
                    type="button"
                    title="点击微调该小节和弦"
                    ref={(el) => {
                      jamBarChipRefs.current[idx] = el;
                    }}
                    onClick={() => {
                      if (isEditing) {
                        setEditingBarIdx(null);
                      } else {
                        setEditingBarIdx(idx);
                        setEditingBarDraft(chordText);
                      }
                    }}
                    className={`shrink-0 cursor-pointer rounded border px-1.5 py-0.5 font-mono text-hs-2xs transition ${
                      isEditing
                        ? 'border-hs-accent bg-hs-accent-soft font-semibold text-hs-text'
                        : isCurrentBar
                          ? 'border-amber-500 bg-amber-500/25 font-semibold text-hs-text shadow-sm'
                          : hasOverride
                            ? 'border-hs-accent/60 bg-hs-panel text-hs-accent-fg'
                            : 'border-hs-border bg-hs-panel text-hs-sub hover:border-hs-border-strong'
                    }`}
                  >
                    <span className={`mr-1 ${isCurrentBar ? 'text-hs-warn' : 'text-hs-muted'}`}>
                      M{idx + 1}
                    </span>
                    {chordText}
                  </button>
                );
              })}
            </div>
          </div>
          {editingBarIdx !== null && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-hs-control border border-hs-border bg-hs-surface-2 px-2.5 py-1.5 text-hs-xs">
              <span className="font-mono font-semibold text-hs-text">
                M{editingBarIdx + 1} 和弦:
              </span>
              {getDiatonicChordChoices(songAccompanimentPlan.keyPc).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => {
                    setBarChordOverrides((prev) => ({ ...prev, [editingBarIdx]: ch }));
                    setEditingBarDraft(ch);
                  }}
                  className="rounded border border-hs-border bg-hs-panel px-1.5 py-0.5 font-mono text-hs-2xs text-hs-text hover:border-hs-accent hover:bg-hs-accent-soft"
                >
                  {ch}
                </button>
              ))}
              <input
                type="text"
                value={editingBarDraft}
                onChange={(e) => setEditingBarDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && editingBarDraft.trim()) {
                    setBarChordOverrides((prev) => ({
                      ...prev,
                      [editingBarIdx]: editingBarDraft.trim(),
                    }));
                    setEditingBarIdx(null);
                  }
                }}
                placeholder="如 F G"
                className="w-24 rounded border border-hs-border bg-hs-panel px-1.5 py-0.5 font-mono text-hs-2xs text-hs-text outline-none focus:border-hs-accent"
              />
              <button
                type="button"
                onClick={() => {
                  if (editingBarDraft.trim()) {
                    setBarChordOverrides((prev) => ({
                      ...prev,
                      [editingBarIdx]: editingBarDraft.trim(),
                    }));
                  }
                  setEditingBarIdx(null);
                }}
                className="rounded bg-hs-accent px-2 py-0.5 text-hs-2xs font-medium text-white"
              >
                应用
              </button>
              {barChordOverrides[editingBarIdx] && (
                <button
                  type="button"
                  onClick={() => {
                    setBarChordOverrides((prev) => {
                      const next = { ...prev };
                      delete next[editingBarIdx];
                      return next;
                    });
                    setEditingBarIdx(null);
                  }}
                  className="rounded border border-hs-border px-1.5 py-0.5 text-hs-2xs text-hs-muted hover:text-hs-text"
                >
                  还原默认
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingBarIdx(null)}
                className="ml-auto text-hs-2xs text-hs-muted hover:text-hs-text"
              >
                收起
              </button>
            </div>
          )}
        </div>
      )}

      {!collapsed && showRankExam && (
        <RankExamDrawer
          currentTrack={rankTrack}
          allSongs={allSongs}
          pbMap={pbMap}
          activeExam={activeRankExam}
          onStartExamSong={(rankId, songId) => {
            const targetSong = allSongs.find((s) => s.id === songId);
            const rankDef = getRankDefinitionById(rankId);
            if (!targetSong) return;
            setShowCustomEditor(false);
            setSelectedTabId(targetSong.id);
            setBpm(targetSong.bpm ?? 84);
            setSongKey(targetSong.key ?? 'C');
            setActiveRankExam({ rankId, songId });
            setShowRankExam(false);
            onStatusMessage(
              `已进入段位考核「${rankDef?.name ?? rankId}」：请跟吹《${targetSong.title}》（达标 ≥ ${rankDef?.minScore ?? 60}%）`,
            );
          }}
          onClose={() => setShowRankExam(false)}
        />
      )}

      {!collapsed && activeRankExam && !showCustomEditor && (
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-hs-control border border-hs-warn/40 bg-hs-warn-soft px-3 py-1.5 text-hs-xs">
          <div className="flex flex-wrap items-center gap-2 text-hs-text">
            <span className="font-semibold text-hs-warn-fg">
              段位考核中：{getRankDefinitionById(activeRankExam.rankId)?.name ?? activeRankExam.rankId}
            </span>
            <span className="text-hs-muted">·</span>
            <span>《{songTitle}》</span>
            <span className="font-mono text-hs-2xs text-hs-accent tabular-nums">
              达标线 ≥ {getRankDefinitionById(activeRankExam.rankId)?.minScore ?? 60}%
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveRankExam(null)}
            className="rounded-hs-control border border-hs-border bg-hs-panel px-2 py-0.5 text-hs-2xs text-hs-muted hover:text-hs-text transition"
          >
            退出考核
          </button>
        </div>
      )}

      {!collapsed && showCurriculum && (
        <div className="mb-3">
          <CurriculumDrawer
            harmonicaType={harmonicaType}
            completedDays={completedDays}
            completedBluesSteps={completedBluesSteps}
            activeDay={activeCurriculumDay}
            activeSongId={!showCustomEditor ? selectedTabId : null}
            pbMap={pbMap}
            onSelectBluesLesson={(lesson, withJam) => {
              setShowCustomEditor(false);
              setSelectedTabId(lesson.id);
              setActiveCurriculumDay(null);
              setBpm(lesson.bpm);
              setSongKey(lesson.key);
              setShowCurriculum(false);
              setActiveJamPreset({
                styleId: lesson.jamStyleId,
                progressionId: lesson.jamProgressionId,
              });
              if (withJam) {
                const notes = parseJianpuTab(
                  lesson.notation,
                  'diatonic10',
                  harpKey,
                  diatonicTuning,
                  chromaticTuning,
                  customHolesC,
                  transposeSemis,
                  lesson.key,
                );
                const plan = generateSongAccompaniment(notes, lesson.key, {
                  bpm: lesson.bpm,
                  harmonicaType: 'diatonic10',
                  songId: lesson.id,
                  title: lesson.title,
                  preferredStyleId: lesson.jamStyleId,
                });
                startJamForContext({
                  styleId: plan.styleId,
                  progressionId: plan.progressionId,
                  customText: plan.customText,
                  gmOverride: plan.gmOverride,
                  volumes: plan.recommendedVolumes,
                  bpmVal: lesson.bpm,
                  keyVal: lesson.key,
                });
                onStatusMessage(
                  `已加载布鲁斯课程「${lesson.title}」并开启${plan.arrangementLabel ?? '专属伴奏'} (${lesson.bpm} BPM · 1=${lesson.key})`,
                );
              } else {
                onStatusMessage(
                  `已加载布鲁斯课程「${lesson.title}」(${lesson.bpm} BPM · 1=${lesson.key})`,
                );
              }
            }}
            onToggleBluesStep={(step) => {
              const prevDone = loadCompletedBluesCourseSteps().includes(step);
              const updated = toggleBluesCourseStepCompleted(step);
              if (!prevDone && updated.includes(step)) {
                recordPracticeSession({ source: 'curriculum', seconds: 120 });
              }
              setCompletedBluesSteps(updated);
            }}
            onSelectLesson={(lesson, withJam = false) => {
              setActiveCurriculumDay(lesson.day);
              setCustomTitle(lesson.title);
              setCustomNotation(lesson.notation);
              setSongKey(lesson.songKey);
              setBpm(lesson.bpm);
              setShowCustomEditor(false);
              setSelectedTabId('custom');
              setShowCurriculum(false);
              const preset =
                lesson.jamStyleId && lesson.jamProgressionId
                  ? { styleId: lesson.jamStyleId, progressionId: lesson.jamProgressionId }
                  : null;
              setActiveJamPreset(preset);
              if (withJam) {
                const notes = parseJianpuTab(
                  lesson.notation,
                  harmonicaType,
                  harpKey,
                  diatonicTuning,
                  chromaticTuning,
                  customHolesC,
                  transposeSemis,
                  lesson.songKey,
                );
                const plan = generateSongAccompaniment(notes, lesson.songKey, {
                  bpm: lesson.bpm,
                  harmonicaType,
                  title: lesson.title,
                  preferredStyleId: lesson.jamStyleId,
                });
                startJamForContext({
                  styleId: plan.styleId,
                  progressionId: plan.progressionId,
                  customText: plan.customText,
                  gmOverride: plan.gmOverride,
                  volumes: plan.recommendedVolumes,
                  bpmVal: lesson.bpm,
                  keyVal: lesson.songKey,
                });
                onStatusMessage(
                  `已加载课程「${lesson.title}」并开启${plan.arrangementLabel ?? '专属伴奏'} (${lesson.bpm} BPM · ${lesson.focus})`,
                );
              } else {
                onStatusMessage(`已加载课程「${lesson.title}」(${lesson.bpm} BPM · ${lesson.focus})`);
              }
            }}
            onSelectChromaticSong={(song: ChromaticSongEntry, withJam = false) => {
              setActiveCurriculumDay(null);
              setShowCustomEditor(false);
              setSelectedTabId(song.id);
              setSongKey(song.key);
              setBpm(song.bpm);
              setShowCurriculum(false);
              setActiveJamPreset({
                styleId: song.jamStyleId,
                progressionId: song.jamProgressionId,
                customText: song.jamCustomChords,
              });
              if (withJam) {
                const notes = parseJianpuTab(
                  song.notation,
                  'chromatic12',
                  harpKey,
                  diatonicTuning,
                  chromaticTuning,
                  customHolesC,
                  transposeSemis,
                  song.key,
                );
                const plan = generateSongAccompaniment(notes, song.key, {
                  bpm: song.bpm,
                  harmonicaType: 'chromatic12',
                  songId: song.id,
                  title: song.title,
                  preferredStyleId: song.jamStyleId,
                  explicitCustomChords: song.jamCustomChords,
                });
                startJamForContext({
                  styleId: plan.styleId,
                  progressionId: plan.progressionId,
                  customText: plan.customText,
                  gmOverride: plan.gmOverride,
                  volumes: plan.recommendedVolumes,
                  bpmVal: song.bpm,
                  keyVal: song.key,
                });
                onStatusMessage(
                  `已加载曲目「${song.title}」并开启${plan.arrangementLabel ?? '专属伴奏'} (${song.bpm} BPM · 1=${song.key})`,
                );
              } else {
                onStatusMessage(`已加载半音阶曲目「${song.title}」(${song.bpm} BPM · 1=${song.key})`);
              }
            }}
            onToggleCompleteDay={(day, track) => {
              const prevDone = loadCompletedCurriculumDays(track).includes(day);
              const updated = toggleCurriculumDayCompleted(day, track);
              if (!prevDone && updated.includes(day)) {
                recordPracticeSession({ source: 'curriculum', seconds: 120 });
              }
              if (track === curriculumTrack) {
                setCompletedDays(updated);
              } else {
                setCompletedDays((prev) => [...prev]);
              }
            }}
            onClose={() => setShowCurriculum(false)}
          />
        </div>
      )}

      {!collapsed && showPracticeSettings && (
        <FollowAlongPracticeSettings
          isPracticing={isPracticing}
          isCountingIn={isCountingIn}
          onTriggerImport={() => {
            if (!isPro) {
              requestProUpgrade('custom_score_import', '自定义曲谱导入（MusicXML / ABC / MIDI）');
              return;
            }
            fileInputRef.current?.click();
          }}
          onOpenImageImport={() => {
            if (!isPro) {
              requestProUpgrade('custom_score_import', '图片识谱 / 自定义曲谱导入');
              return;
            }
            setShowImageImportModal(true);
          }}
          showCustomEditor={showCustomEditor}
          onToggleCustomEditor={() => setShowCustomEditor((v) => !v)}
          parsedNotes={parsedNotes}
          songTitle={songTitle}
          bpm={bpm}
          onChangeBpm={setBpm}
          harmonicaType={harmonicaType}
          harpKey={harpKey}
          diatonicTuning={diatonicTuning}
          chromaticTuning={chromaticTuning}
          customHolesC={customHolesC}
          songKey={songKey}
          notationText={notationText}
          transposeSemis={transposeSemis}
          onChangeTransposeSemis={setTransposeSemis}
          speedRate={speedRate}
          onChangeSpeedRate={setSpeedRate}
          layoutView={layoutView}
          onToggleLayoutView={() => setLayoutView((v) => (v === 'strip' ? 'multiline' : 'strip'))}
          loopRange={loopRange}
          loopEnabled={loopEnabled}
          onToggleOrClearLoop={() => {
            if (loopEnabled) {
              setLoopEnabled(false);
              setLoopRange(null);
              measureAnchorRef.current = null;
            } else {
              setLoopEnabled(true);
            }
          }}
          onSelectMeasureRange={(startM, endM) => {
            const range = getNoteRangeForMeasures(parsedNotes, startM, endM);
            if (range) {
              setLoopRange(range);
              setLoopEnabled(true);
              onStatusMessage(`已框选小节循环：M${startM + 1} ~ M${endM + 1}`);
            }
          }}
          waitForNote={waitForNote}
          onChangeWaitForNote={(v) => {
            setWaitForNote(v);
            if (v) setSyncBacking(false);
          }}
          autoRampBpm={autoRampBpm}
          onChangeAutoRampBpm={setAutoRampBpm}
          auditionOnClick={auditionOnClick}
          onChangeAuditionOnClick={setAuditionOnClick}
          pedalShortcutsEnabled={pedalShortcutsEnabled}
          onChangePedalShortcutsEnabled={setPedalShortcutsEnabled}
          guideSynthEnabled={guideSynthEnabled}
          onChangeGuideSynthEnabled={(next) => {
            setGuideSynthEnabled(next);
            if (!next) guideSynthRef.current?.stopAll();
          }}
          chordAccompEnabled={chordAccompEnabled}
          onChangeChordAccompEnabled={setChordAccompEnabled}
          hasBackingTrack={hasBackingTrack}
          syncBacking={syncBacking}
          onChangeSyncBacking={setSyncBacking}
          backingOffsetSec={backingOffsetSec}
          onChangeBackingOffsetSec={setBackingOffsetSec}
          backingTimeSec={backingTimeSec}
          useCountIn={useCountIn}
          onChangeUseCountIn={setUseCountIn}
          onStatusMessage={onStatusMessage}
        />
      )}

      {!collapsed && (
        <div className="space-y-2.5">
          {showCustomEditor && (
            <FollowAlongCustomEditor
              customTitle={customTitle}
              customNotation={customNotation}
              canSave={parsedNotes.length > 0}
              onChangeTitle={setCustomTitle}
              onChangeNotation={setCustomNotation}
              onSaveToLibrary={() => {
                const title = customTitle.trim() || '我的自编简谱';
                const newSong: PluginTabSong = {
                  id: `user-${Date.now()}`,
                  title: `[自编] ${title}`,
                  bpm,
                  harmonicaType,
                  key: songKey,
                  notation: customNotation,
                };
                const nextList = [...importedSongs, newSong];
                setImportedSongs(nextList);
                try {
                  localStorage.setItem(
                    'harpstudio_imported_jianpu_v1',
                    JSON.stringify(nextList)
                  );
                } catch {
                  // ignore
                }
                setSelectedTabId(newSong.id);
                setShowCustomEditor(false);
                onStatusMessage(`已保存自编简谱「${title}」(1=${songKey}) 至本地曲库`);
              }}
            />
          )}

          <FollowAlongReviewBar
            isPracticing={isPracticing}
            loopEnabled={loopEnabled}
            autoRampBpm={autoRampBpm}
            livePracticeBpm={livePracticeBpm}
            rampStreak={rampStreak}
            lastReviewReport={lastReview?.report ?? null}
            currentSongPb={
              !showCustomEditor && selectedTabId ? (pbMap[selectedTabId] ?? null) : null
            }
            showReviewOverlay={showReviewOverlay}
            onToggleReviewOverlay={() => setShowReviewOverlay((v) => !v)}
            onShowReport={() => lastReview && setReport(lastReview.report)}
            onClearReview={() => setLastReview(null)}
          />

          {parsedNotes.length > 0 && (() => {
            const totalMeasures = parsedNotes[parsedNotes.length - 1].measureIndex + 1;
            const anchorIdx =
              activeNoteIdx >= 0 ? activeNoteIdx : (resumeFromNoteIdx ?? 0);
            const curMeasureNum = (parsedNotes[anchorIdx]?.measureIndex ?? 0) + 1;
            const resumeMeasureNum =
              resumeFromNoteIdx !== null && parsedNotes[resumeFromNoteIdx]
                ? parsedNotes[resumeFromNoteIdx].measureIndex + 1
                : null;
            const guideProgram = getGuideInstrumentProgram();
            const gsActive = getEffectiveSoundEngineMode() === 'gs';
            const sfLoadState = getSoundFontLoadState();

            return (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hs-border bg-hs-bg/90 px-2.5 py-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-hs-sub">
                    第 {curMeasureNum} / {totalMeasures} 小节
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (loopEnabled && loopRange) {
                        setLoopEnabled(false);
                        setLoopRange(null);
                        onStatusMessage('已取消小节循环');
                        return;
                      }
                      const res = computeFourBarLoopRange(parsedNotes, anchorIdx);
                      if (res) {
                        setLoopRange({ startIdx: res.startIdx, endIdx: res.endIdx });
                        setLoopEnabled(true);
                        onStatusMessage(
                          `已开启 4 小节循环：第 ${res.startMeasure + 1}–${res.endMeasure + 1} 小节`,
                        );
                      }
                    }}
                    className={`rounded-hs-control border px-2 py-0.5 transition duration-hs-fast ${
                      loopEnabled && loopRange
                        ? 'border-hs-accent/50 bg-hs-accent-soft text-hs-accent font-medium'
                        : 'border-hs-border bg-hs-panel text-hs-sub hover:border-hs-accent/50 hover:text-hs-accent'
                    }`}
                    title="从当前小节起循环连续 4 小节"
                  >
                    {loopEnabled && loopRange ? '取消4小节循环' : '循环本4小节'}
                  </button>
                  {!isPracticing && !isCountingIn && resumeMeasureNum !== null && resumeFromNoteIdx !== null && (
                    <button
                      type="button"
                      onClick={() => void handleTogglePractice(resumeFromNoteIdx)}
                      className="rounded-hs-control border border-hs-good/40 bg-hs-good-soft px-2 py-0.5 font-medium text-hs-good-fg hover:bg-hs-good/25 transition duration-hs-fast"
                      title="从当前/上次停下的小节开头继续跟吹"
                    >
                      从第 {resumeMeasureNum} 小节续吹
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {gsActive && sfLoadState === 'loading' && (
                    <span className="rounded bg-hs-accent-soft px-1.5 py-0.5 text-[10px] text-hs-accent">
                      GS 加载中...
                    </span>
                  )}
                  <span className="text-hs-muted">示范音色:</span>
                  <select
                    aria-label="跟吹示范音色"
                    value={guideProgram}
                    onChange={(e) => {
                      if (!isPro) {
                        requestProUpgrade('soundfont_gs', 'GS 真实采样');
                        return;
                      }
                      setGuideInstrumentProgram(Number(e.target.value));
                    }}
                    className="rounded-md border border-hs-border bg-hs-panel px-2 py-0.5 text-[11px] text-hs-text"
                    title={gsActive ? '切换 GS 示范乐器' : 'GS 真实音色（Pro 独享）'}
                  >
                    {GUIDE_INSTRUMENT_PRESETS.map((p) => (
                      <option key={p.program} value={p.program}>
                        {p.labelZh}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })()}

          {/* 滚动动态简谱（主显示简谱 + 下方自动映射口琴孔位 + 小节线 + 实时命中标记 + 可选歌词） */}
          <FollowAlongNoteStream
            parsedNotes={parsedNotes}
            activeNoteIdx={activeNoteIdx}
            isPracticing={isPracticing}
            currentBeat={currentBeat}
            totalBeats={totalBeats}
            layoutView={layoutView}
            theaterMode={theaterMode}
            notationMode={notationMode}
            loopRange={loopRange}
            match={match}
            getNoteLiveStatus={(idx) => scorerRef.current.getNoteLiveStatus(idx)}
            notePillRefs={notePillRefs}
            reviewMap={lastReview?.detailsByIdx ?? null}
            reviewBpm={lastReview?.bpm ?? bpm}
            showReviewOverlay={showReviewOverlay}
            onClickMeasure={(measureIdx) => {
              if (isPracticing || isCountingIn) return;
              const anchor = measureAnchorRef.current;
              if (anchor === null) {
                measureAnchorRef.current = measureIdx;
                const range = getNoteRangeForMeasures(parsedNotes, measureIdx, measureIdx);
                if (range) {
                  setLoopRange(range);
                  setLoopEnabled(true);
                  setResumeFromNoteIdx(range.startIdx);
                  onStatusMessage(`已选中第 ${measureIdx + 1} 小节循环并设为续吹起点（再点另一小节可扩展区间）`);
                }
              } else {
                const s = Math.min(anchor, measureIdx);
                const e = Math.max(anchor, measureIdx);
                measureAnchorRef.current = null;
                const range = getNoteRangeForMeasures(parsedNotes, s, e);
                if (range) {
                  setLoopRange(range);
                  setLoopEnabled(true);
                  onStatusMessage(`已框选小节循环：M${s + 1} ~ M${e + 1}`);
                }
              }
            }}
            onClickNote={(note, idx) => {
              if (isPracticing || isCountingIn) return;
              if (auditionOnClick && !note.isRest && note.targetMidi > 0) {
                guideSynthRef.current?.playNote(note.targetMidi, 0.35);
              }
              setLoopRange((prev) => {
                if (!prev || prev.startIdx !== prev.endIdx) {
                  setLoopEnabled(false);
                  return { startIdx: idx, endIdx: idx };
                }
                const startIdx = Math.min(prev.startIdx, idx);
                const endIdx = Math.max(prev.startIdx, idx);
                setLoopEnabled(true);
                return { startIdx, endIdx };
              });
            }}
          />
        </div>
      )}

      {report && (
        <PracticeReportModal
          report={report}
          isNewPb={isNewPb}
          pb={pbMap[showCustomEditor || !activeSong ? 'custom' : activeSong.id]}
          onClose={() => setReport(null)}
        />
      )}

      {showImageImportModal && (
        <React.Suspense fallback={null}>
          <LazyJianpuImageImportModal
            defaultSongKey={songKey}
            onImportNotation={(notation, lineCount, importedKey, options) => {
            const songTitle = options?.title?.trim() || '图片识别简谱';
            const nextBpm = options?.bpm ?? bpm;
            setCustomTitle(songTitle);
            setCustomNotation(notation);
            setSongKey(importedKey);
            if (options?.bpm) {
              setBpm(options.bpm);
            }
            if (options?.autoStart) {
              const newSong: PluginTabSong = {
                id: `ocr_${Date.now()}`,
                title: songTitle,
                bpm: nextBpm,
                harmonicaType,
                key: importedKey,
                notation,
                author: '图片识谱',
              };
              const nextImported = [newSong, ...importedSongs.filter((s) => s.title !== songTitle)].slice(0, 20);
              setImportedSongs(nextImported);
              safeStorageSetItem('harpstudio_imported_jianpu_v1', JSON.stringify(nextImported));
              setShowCustomEditor(false);
              setSelectedTabId(newSong.id);
              if (collapsed) setCollapsed(false);
            } else {
              setShowCustomEditor(true);
              setSelectedTabId('custom');
            }
            // 若当前口琴音域下（如 12 孔 C 调半音阶吹 1=Bb 低音区）存在超音域音符，自动尝试八度平移（±12）以保证全部可吹
            const countPlayable = (semi: number) =>
              parseJianpuTab(
                notation,
                harmonicaType,
                harpKey,
                diatonicTuning,
                chromaticTuning,
                customHolesC,
                semi,
                importedKey
              ).filter((n) => !n.isRest && n.mapped !== null).length;
            const basePlayable = countPlayable(0);
            const upOctPlayable = countPlayable(12);
            const downOctPlayable = countPlayable(-12);
            const bestOct =
              upOctPlayable > basePlayable && upOctPlayable >= downOctPlayable
                ? 12
                : downOctPlayable > basePlayable
                  ? -12
                  : 0;
            setTransposeSemis(bestOct);
            // 半音阶默认更常看固定调 1=C，其余默认首调原谱
            const nextMode = harmonicaType.startsWith('chromatic') ? 'fixed' : 'movable';
            setNotationMode(nextMode);
            onStatusMessage(
              `✓ 已导入「${songTitle}」${lineCount || 1} 行简谱（原谱 1=${importedKey} · ${
                nextMode === 'fixed' ? '固定调 1=C 显示' : '首调原谱显示'
              }${bestOct !== 0 ? ` · 已自动${bestOct > 0 ? '升' : '降'}八度适配音域` : ''}）`
            );
            if (options?.autoStart && !isPracticing && !isCountingIn) {
              window.setTimeout(() => {
                handleTogglePractice();
              }, 80);
            }
          }}
          onClose={() => setShowImageImportModal(false)}
        />
        </React.Suspense>
      )}

      {showTabSheetExportModal && (
        <React.Suspense fallback={null}>
          <LazyTabSheetExportModal
            open={showTabSheetExportModal}
            notes={parsedNotes}
            title={songTitle}
            bpm={bpm}
            beatsPerMeasure={inferBeatsPerMeasure(parsedNotes)}
            harmonicaType={harmonicaType}
            harpKey={harpKey}
            songKey={songKey}
            notationMode={notationMode}
            onClose={() => setShowTabSheetExportModal(false)}
            onStatusMessage={onStatusMessage}
          />
        </React.Suspense>
      )}
    </section>
  );
};
