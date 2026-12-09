import React from 'react';
import {
  BookOpen,
  Play,
  Square,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  BreathAction,
  ChromaticTuning,
  DiatonicTuning,
  HARMONICA_KEYS,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
} from '../core/harmonicaMap';
import { PluginTabSong } from '../core/pluginSystem';
import {
  PracticeNoteDetail,
  PracticeReport,
  PracticeScorer,
  chordNameToMidiNotes,
  getNoteRangeForMeasures,
  getTabTotalBeats,
  isPitchMatchForNote,
  parseJianpuTab,
  parseJianpuTextMeta,
} from '../core/tabParser';
import { midiBytesToJianpu } from '../core/midiParser';
import { GuideMelodySynth } from '../audio/guideSynth';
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
  elderMode?: boolean;
  syncedTempo?: { bpm: number; isSwing: boolean; nonce: number } | null;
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
  elderMode = false,
  syncedTempo,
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
  const allSongs = React.useMemo(() => [...tabs, ...importedSongs], [tabs, importedSongs]);
  const [selectedTabId, setSelectedTabId] = React.useState<string>(
    () => allSongs[0]?.id ?? 'custom'
  );
  const [customNotation, setCustomNotation] = React.useState<string>(
    '3 3 4 5 | 5 4 3 2 | 1 1 2 3 | 3(1.5) 2(0.5) 2(2)'
  );
  const [customTitle, setCustomTitle] = React.useState<string>('我的自编简谱');
  const [showCustomEditor, setShowCustomEditor] = React.useState(false);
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
  const measureAnchorRef = React.useRef<number | null>(null);
  const livePracticeBpmRef = React.useRef<number>(84);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const matchRef = React.useRef<PitchMatchResult | null>(match);
  matchRef.current = match;
  const backingTimeRef = React.useRef<number>(backingTimeSec);
  backingTimeRef.current = backingTimeSec;
  const guideSynthRef = React.useRef<GuideMelodySynth | null>(null);
  if (!guideSynthRef.current) {
    guideSynthRef.current = new GuideMelodySynth();
  }
  const lastGuidedNoteRef = React.useRef<number>(-1);
  const scorerRef = React.useRef(new PracticeScorer());
  const rafRef = React.useRef<number>(0);
  const cancelCountInRef = React.useRef<(() => void) | null>(null);
  const notePillRefs = React.useRef<Record<number, HTMLDivElement | null>>({});

  const activeSong = React.useMemo(
    () => allSongs.find((tb) => tb.id === selectedTabId) ?? null,
    [allSongs, selectedTabId]
  );

  const notationText = showCustomEditor || !activeSong ? customNotation : activeSong.notation;
  const songTitle = showCustomEditor || !activeSong ? '自定义简谱' : activeSong.title;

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
    if (activeNoteIdx >= 0) {
      notePillRefs.current[activeNoteIdx]?.scrollIntoView({
        behavior: 'smooth',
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
      setActiveNoteIdx(-1);
      onTargetCueChange(null);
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
          try {
            localStorage.setItem(PB_STORAGE_KEY, JSON.stringify(nextMap));
          } catch {
            // ignore
          }
          return nextMap;
        });
        setIsNewPb(achievedNewPb);
        onStatusMessage(
          `跟吹完成：${rep.songTitle} 得分 ${rep.totalScore}（${rep.grade} 级）${achievedNewPb ? ' · 新纪录！' : ''}`
        );
      }
    },
    [activeSong, bpm, notationMode, onStatusMessage, onStopBacking, onTargetCueChange, parsedNotes.length, showCustomEditor, songTitle, speedRate, syncBacking]
  );

  React.useEffect(() => {
    return () => {
      cancelCountInRef.current?.();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      guideSynthRef.current?.dispose();
      onTargetCueChange(null);
    };
  }, [onTargetCueChange]);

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
      try {
        localStorage.setItem('harpstudio_imported_jianpu_v1', JSON.stringify(nextList));
      } catch {
        // ignore
      }
      setShowCustomEditor(false);
      setSelectedTabId(newSong.id);
      setBpm(importedBpm);
      onStatusMessage(`已导入简谱：${newSong.title}（共 ${testParsed.length} 个音符）`);
    } catch (err) {
      onStatusMessage(`导入简谱失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleTogglePractice = async () => {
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
    setCurrentBeat(0);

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

    const useBackingClock = syncBacking && hasBackingTrack && !hasValidLoop && !waitForNote;
    const beginLoop = () => {
      setIsCountingIn(false);
      setIsPracticing(true);
      lastGuidedNoteRef.current = -1;
      if (useBackingClock) {
        onStartBacking?.();
      }
      let loopStartPerfMs = performance.now();
      let activePracticeBpm = effectiveBpm;
      let lastLoopPass = 0;
      let consecutivePass = 0;
      livePracticeBpmRef.current = activePracticeBpm;
      setLivePracticeBpm(activePracticeBpm);
      setRampStreak(0);
      let waitIdx = hasValidLoop && loopRange ? loopRange.startIdx : 0;
      let holdFrames = 0;
      let restStartMs = performance.now();

      onStatusMessage(
        `正在跟吹：${songTitle} (${activePracticeBpm} BPM${speedRate !== 1 ? ` · ${speedRate}x` : ''}${waitForNote ? ' · 卡点等音' : ''}${hasValidLoop ? ' · A-B循环' : ''}${autoRampBpm && hasValidLoop ? ' · 自动提速(连2遍≥90分)' : ''}${useBackingClock ? ' · 伴奏同步' : ''})`
      );

      const tick = () => {
        if (waitForNote) {
          const endBound = hasValidLoop && loopRange ? loopRange.endIdx : parsedNotes.length - 1;
          if (waitIdx > endBound) {
            if (hasValidLoop && loopRange) {
              waitIdx = loopRange.startIdx;
              holdFrames = 0;
              restStartMs = performance.now();
            } else {
              stopPractice(true);
              return;
            }
          }
          const cur = parsedNotes[waitIdx];
          if (!cur) {
            stopPractice(true);
            return;
          }
          setCurrentBeat(cur.startBeat);
          setActiveNoteIdx(waitIdx);

          if (cur.isRest) {
            onTargetCueChange(null);
            const restMs = (cur.durationBeats * 60000) / activePracticeBpm;
            if (performance.now() - restStartMs >= restMs) {
              waitIdx++;
              holdFrames = 0;
              restStartMs = performance.now();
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
          onTargetCueChange(
            cur.mapped ? { hole: cur.mapped.hole, action: cur.mapped.action } : null
          );
          scorerRef.current.recordFrame(cur.startBeat, matchRef.current);

          if (isPitchMatchForNote(cur, matchRef.current)) {
            holdFrames++;
          } else {
            holdFrames = Math.max(0, holdFrames - 1);
          }
          if (holdFrames >= 4) {
            waitIdx++;
            holdFrames = 0;
            restStartMs = performance.now();
          }
          rafRef.current = requestAnimationFrame(tick);
          return;
        }

        const elapsedSec = (performance.now() - loopStartPerfMs) / 1000;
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
        }
        const beat = hasValidLoop ? loopStartBeat + (rawBeat % loopSpan) : rawBeat;
        setCurrentBeat(beat);

        const idx = scorerRef.current.recordFrame(beat, matchRef.current);
        setActiveNoteIdx(idx);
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
        onTargetCueChange(
          cur?.mapped ? { hole: cur.mapped.hole, action: cur.mapped.action } : null
        );

        if (!hasValidLoop && beat >= totalBeats) {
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
          const idx = allSongs.findIndex((s) => s.id === selectedTabId);
          const prevIdx = (idx - 1 + allSongs.length) % allSongs.length;
          setShowCustomEditor(false);
          setSelectedTabId(allSongs[prevIdx].id);
        }
        return;
      }

      if ((e.code === 'ArrowRight' || e.code === 'ArrowLeft') && !isPracticing && !isCountingIn) {
        if (allSongs.length > 1) {
          e.preventDefault();
          const idx = allSongs.findIndex((s) => s.id === selectedTabId);
          const delta = e.code === 'ArrowRight' ? 1 : -1;
          const nextIdx = (idx + delta + allSongs.length) % allSongs.length;
          setShowCustomEditor(false);
          setSelectedTabId(allSongs[nextIdx].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pedalShortcutsEnabled, collapsed, isPracticing, isCountingIn, allSongs, selectedTabId]);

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
          ? 'hs-titlebar-no-drag fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto bg-[#0c0e14]/98 px-6 pb-6 pt-12 backdrop-blur-md'
          : embedded
            ? 'p-2'
            : 'rounded-xl border border-[#283042] bg-[#141821] p-4 shadow-lg'
      }
    >
      <div className={`${collapsed ? '' : 'mb-3 '}flex flex-wrap items-center justify-between gap-2`}>
        {embedded && !theaterMode ? (
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <BookOpen className="h-4 w-4 text-emerald-400" />
            <span>动态简谱跟吹 & 孔位映射</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={toggleCollapsed}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 hover:text-sky-300 transition"
          >
            {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            <BookOpen className="h-4 w-4 text-emerald-400" />
            <span>动态简谱跟吹 & 孔位映射（插件）</span>
          </button>
        )}

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={showCustomEditor ? '__custom__' : selectedTabId}
            disabled={isPracticing || isCountingIn}
            onChange={(e) => {
              if (e.target.value === '__custom__') {
                setShowCustomEditor(true);
              } else {
                setShowCustomEditor(false);
                setSelectedTabId(e.target.value);
              }
            }}
            className="rounded-lg border border-[#283042] bg-[#0c0e14] px-2 py-1 text-xs text-slate-200 disabled:opacity-50"
          >
            {allSongs.map((tb) => (
              <option key={tb.id} value={tb.id}>
                {tb.title}
              </option>
            ))}
            <option value="__custom__">自定义简谱...</option>
          </select>

          {!showCustomEditor && importedSongs.some((s) => s.id === selectedTabId) && (
            <button
              type="button"
              disabled={isPracticing || isCountingIn}
              onClick={() => {
                const targetId = selectedTabId;
                const nextList = importedSongs.filter((s) => s.id !== targetId);
                setImportedSongs(nextList);
                try {
                  localStorage.setItem('harpstudio_imported_jianpu_v1', JSON.stringify(nextList));
                } catch {
                  // ignore
                }
                setSelectedTabId(tabs[0]?.id ?? nextList[0]?.id ?? '__custom__');
                onStatusMessage('已从曲库删除该自建/导入简谱');
              }}
              title="删除当前导入/自建的简谱"
              className="rounded-lg border border-[#283042] bg-[#0c0e14] p-1 text-slate-400 hover:border-rose-400 hover:text-rose-400 disabled:opacity-40 transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.json,.harp-tab.json,.mid,.midi,audio/midi,text/plain,application/json"
            onChange={handleImportJianpuFile}
            className="hidden"
          />
          {onChangeHarpKey && (
            <select
              value={harpKey}
              disabled={isPracticing || isCountingIn}
              onChange={(e) => onChangeHarpKey(e.target.value as HarmonicaKey)}
              title="选择当前吹奏的口琴调性"
              className="rounded-lg border border-[#283042] bg-[#0c0e14] px-2 py-1 text-[11px] text-sky-300 disabled:opacity-50"
            >
              {HARMONICA_KEYS.map((k) => (
                <option key={k.key} value={k.key}>
                  {k.key}调口琴
                </option>
              ))}
            </select>
          )}

          <select
            value={songKey}
            disabled={isPracticing || isCountingIn}
            onChange={(e) => setSongKey(e.target.value as HarmonicaKey)}
            title="选择曲谱原调（1=?），系统将据此计算固定调简谱与实际孔位"
            className="rounded-lg border border-[#283042] bg-[#0c0e14] px-2 py-1 text-[11px] text-emerald-300 disabled:opacity-50"
          >
            {HARMONICA_KEYS.map((k) => (
              <option key={k.key} value={k.key}>
                谱 1={k.key}
              </option>
            ))}
          </select>

          <div
            className="inline-flex rounded-md border border-[#283042] bg-[#0c0e14] p-0.5"
            title="切换固定调简谱（1=C，随曲谱调性与移调实时变化）或首调简谱（曲谱原谱）"
          >
            <button
              type="button"
              onClick={() => setNotationMode('fixed')}
              className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                notationMode === 'fixed'
                  ? 'bg-sky-500/25 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              固定调 1=C
            </button>
            <button
              type="button"
              onClick={() => setNotationMode('movable')}
              className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                notationMode === 'movable'
                  ? 'bg-sky-500/25 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              首调原谱
            </button>
          </div>

          <button
            type="button"
            disabled={isPracticing || isCountingIn}
            onClick={() => setShowImageImportModal(true)}
            title="从本地简谱图片或 Ctrl+V 截图识别导入"
            className="inline-flex items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-[11px] text-sky-300 hover:bg-sky-500/20 disabled:opacity-50 transition active:scale-95"
          >
            <span>图片识谱</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPracticeSettings((v) => !v)}
            title="展开/收起跟吹辅助设置（BPM、移调、导入/编谱/分享、卡点等）"
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] transition active:scale-95 ${
              showPracticeSettings
                ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-sky-400'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>设置与曲谱</span>
          </button>

          <button
            type="button"
            onClick={handleTogglePractice}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1 text-xs font-bold transition active:scale-95 ${
              isPracticing || isCountingIn
                ? 'bg-rose-500 text-white shadow-[0_4px_14px_-4px_rgba(244,63,94,0.5)] hover:bg-rose-400'
                : 'bg-emerald-500 text-slate-950 shadow-[0_4px_14px_-4px_rgba(16,185,129,0.5)] hover:bg-emerald-400'
            }`}
          >
            {isPracticing || isCountingIn ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isCountingIn ? '预备拍...' : isPracticing ? '结束打分' : '开始跟吹'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (collapsed) setCollapsed(false);
              setTheaterMode((v) => !v);
            }}
            title={theaterMode ? '退出全屏沉浸模式' : '进入全屏沉浸跟吹模式'}
            className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#0c0e14] px-2 py-1 text-[11px] text-slate-300 hover:border-sky-400 hover:text-sky-300 active:scale-95 transition"
          >
            {theaterMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span>{theaterMode ? '退出沉浸' : '沉浸'}</span>
          </button>
        </div>
      </div>

      {!collapsed && showPracticeSettings && (
        <FollowAlongPracticeSettings
          isPracticing={isPracticing}
          isCountingIn={isCountingIn}
          onTriggerImport={() => fileInputRef.current?.click()}
          onOpenImageImport={() => setShowImageImportModal(true)}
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

          {/* 自动提速实时状态条 / 复盘错音叠加对比条 */}
          {((isPracticing && loopEnabled && autoRampBpm) || (!isPracticing && lastReview)) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#283042] bg-[#0c0e14]/90 px-3 py-1.5 text-[11px]">
              {isPracticing && loopEnabled && autoRampBpm ? (
                <div className="flex items-center gap-2 text-amber-300">
                  <span className="font-semibold">自动提速中</span>
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono">
                    {livePracticeBpm} BPM
                  </span>
                  <span className="text-slate-300">
                    达标连胜（≥90分）：<strong className="text-emerald-300">{rampStreak}/2</strong>
                  </span>
                </div>
              ) : lastReview ? (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-slate-300">
                    <span className="font-semibold text-sky-300">上次跟吹复盘</span>
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-sky-300">
                      {lastReview.report.totalScore} 分 ({lastReview.report.grade})
                    </span>
                    <span className="text-slate-400">
                      命中 {lastReview.report.hitRatePct}% · 均偏 ±{lastReview.report.avgAbsCents}¢ · 抢拍/拖拍与音分已叠加在音符下方
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowReviewOverlay((v) => !v)}
                      className={`rounded border px-2 py-0.5 text-[10px] transition ${
                        showReviewOverlay
                          ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                          : 'border-[#283042] bg-[#141821] text-slate-400'
                      }`}
                    >
                      {showReviewOverlay ? '隐藏叠加' : '显示叠加'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReport(lastReview.report)}
                      className="rounded border border-[#283042] bg-[#141821] px-2 py-0.5 text-[10px] text-slate-300 hover:border-sky-400 hover:text-sky-300 transition"
                    >
                      成绩单
                    </button>
                    <button
                      type="button"
                      onClick={() => setLastReview(null)}
                      className="rounded border border-[#283042] bg-[#141821] px-2 py-0.5 text-[10px] text-slate-400 hover:border-rose-400 hover:text-rose-300 transition"
                    >
                      清除
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          )}

          {/* 滚动动态简谱（主显示简谱 + 下方自动映射口琴孔位 + 小节线 + 实时命中标记 + 可选歌词） */}
          <FollowAlongNoteStream
            parsedNotes={parsedNotes}
            activeNoteIdx={activeNoteIdx}
            isPracticing={isPracticing}
            currentBeat={currentBeat}
            totalBeats={totalBeats}
            layoutView={elderMode ? 'multiline' : layoutView}
            theaterMode={theaterMode || elderMode}
            elderMode={elderMode}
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
                  onStatusMessage(`已选中第 ${measureIdx + 1} 小节循环（再点另一小节可扩展区间）`);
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
            onImportNotation={(notation, lineCount, importedKey) => {
            setCustomTitle('图片识别简谱');
            setCustomNotation(notation);
            setSongKey(importedKey);
            setShowCustomEditor(true);
            setSelectedTabId('custom');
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
              `✓ 已导入 ${lineCount || 1} 行简谱（原谱 1=${importedKey} · ${
                nextMode === 'fixed' ? '固定调 1=C 显示' : '首调原谱显示'
              }${bestOct !== 0 ? ` · 已自动${bestOct > 0 ? '升' : '降'}八度适配音域` : ''}）`
            );
          }}
          onClose={() => setShowImageImportModal(false)}
        />
        </React.Suspense>
      )}
    </section>
  );
};
