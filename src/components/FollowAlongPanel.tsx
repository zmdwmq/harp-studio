import React from 'react';
import {
  BookOpen,
  Play,
  Square,
  ChevronDown,
  ChevronUp,
  Edit3,
  Download,
  Upload,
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
import { PluginTabSong, serializePluginToJson } from '../core/pluginSystem';
import {
  PracticeReport,
  PracticeScorer,
  TabNoteEvent,
  chordNameToMidiNotes,
  findBestTransposeForTab,
  formatMappedHoleLabel,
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

const PB_STORAGE_KEY = 'harpstudio_practice_pb_v1';

interface PracticePbRecord {
  bestScore: number;
  bestGrade: 'S' | 'A' | 'B' | 'C';
  playCount: number;
  lastScores: number[];
}

function loadPracticePbMap(): Record<string, PracticePbRecord> {
  try {
    const raw = localStorage.getItem(PB_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, PracticePbRecord>) : {};
  } catch {
    return {};
  }
}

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
}

const JianpuGlyph: React.FC<{ note: TabNoteEvent; mode: 'fixed' | 'movable' }> = ({
  note,
  mode,
}) => {
  const parts = mode === 'fixed' ? note.fixedDo : note;
  const acc = parts.accidental === 'b' ? '♭' : parts.accidental;
  const absDots = Math.min(2, Math.abs(parts.octaveDiff));
  const underLines = note.durationBeats <= 0.25 ? 2 : note.durationBeats <= 0.5 ? 1 : 0;
  const isDotted =
    Math.abs(note.durationBeats - 0.75) < 0.01 ||
    Math.abs(note.durationBeats - 1.5) < 0.01 ||
    Math.abs(note.durationBeats - 3) < 0.01;
  const extDashes = note.durationBeats >= 2 ? Math.min(3, Math.floor(note.durationBeats) - 1) : 0;

  const renderDots = (count: number) => (
    <span className="flex flex-col items-center justify-center gap-[1.5px]">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="block h-[2.5px] w-[2.5px] rounded-full bg-current" />
      ))}
    </span>
  );
  return (
    <span className="inline-flex items-center font-sans text-sm font-bold leading-none">
      {acc && <span className="mr-[0.5px] text-[0.72em] font-semibold leading-none">{acc}</span>}
      <span className="inline-flex flex-col items-center leading-none">
        <span className="flex h-[7px] items-end justify-center pb-[1px]">
          {parts.octaveDiff > 0 ? renderDots(absDots) : null}
        </span>
        <span className="leading-none">{parts.degree}</span>
        {underLines > 0 && (
          <span className="mt-[1.5px] flex w-full flex-col gap-[1.5px]">
            <span className="block h-[1px] w-full bg-current" />
            {underLines === 2 && <span className="block h-[1px] w-full bg-current" />}
          </span>
        )}
        <span className="flex h-[7px] items-start justify-center pt-[1px]">
          {parts.octaveDiff < 0 ? renderDots(absDots) : null}
        </span>
      </span>
      {isDotted && <span className="ml-[2px] text-[0.9em] leading-none">·</span>}
      {extDashes > 0 && (
        <span className="ml-1 text-[0.78em] font-medium tracking-tight opacity-80">
          {'-'.repeat(extDashes)}
        </span>
      )}
    </span>
  );
};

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
}) => {
  const [collapsed, setCollapsed] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem('harpstudio_follow_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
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
    [activeSong, notationMode, onStatusMessage, onStopBacking, onTargetCueChange, parsedNotes.length, showCustomEditor, songTitle, syncBacking]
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
      let waitIdx = hasValidLoop && loopRange ? loopRange.startIdx : 0;
      let holdFrames = 0;
      let restStartMs = performance.now();

      onStatusMessage(
        `正在跟吹：${songTitle} (${activePracticeBpm} BPM${speedRate !== 1 ? ` · ${speedRate}x` : ''}${waitForNote ? ' · 卡点等音' : ''}${hasValidLoop ? ' · A-B循环' : ''}${autoRampBpm && hasValidLoop ? ' · 渐进加速' : ''}${useBackingClock ? ' · 伴奏同步' : ''})`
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
        if (hasValidLoop && loopRange && rawBeat >= loopSpan) {
          if (autoRampBpm) {
            let rangeTotal = 0;
            let rangeHits = 0;
            for (let k = loopRange.startIdx; k <= loopRange.endIdx; k++) {
              if (parsedNotes[k] && !parsedNotes[k].isRest) {
                rangeTotal++;
                if (scorerRef.current.getNoteLiveStatus(k) === 'hit') rangeHits++;
              }
            }
            if (rangeTotal > 0 && rangeHits / rangeTotal >= 0.85 && activePracticeBpm < 180) {
              activePracticeBpm = Math.min(180, activePracticeBpm + 5);
              onStatusMessage(`A-B 达标 (${rangeHits}/${rangeTotal})！渐进提速至 ${activePracticeBpm} BPM`);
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
          : 'rounded-xl border border-[#283042] bg-[#141821] p-4 shadow-lg'
      }
    >
      <div className={`${collapsed ? '' : 'mb-3 '}flex flex-wrap items-center justify-between gap-2`}>
        <button
          type="button"
          onClick={toggleCollapsed}
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 hover:text-sky-300 transition"
        >
          {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          <BookOpen className="h-4 w-4 text-emerald-400" />
          <span>动态简谱跟吹 & 孔位映射（插件）</span>
        </button>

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
              固定调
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
              首调
            </button>
          </div>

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
        <div className="hs-fade-in mb-2.5 space-y-2 rounded-xl border border-[#283042] bg-[#0c0e14]/80 px-3 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.05] pb-2">
            <button
              type="button"
              disabled={isPracticing || isCountingIn}
              onClick={() => fileInputRef.current?.click()}
              title="导入本地简谱 (.txt / .json / .mid)"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50 transition"
            >
              <Upload className="h-3 w-3" />
              <span>导入简谱</span>
            </button>

            <button
              type="button"
              disabled={isPracticing || isCountingIn}
              onClick={() => setShowCustomEditor((v) => !v)}
              title="编辑自定义简谱"
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] transition disabled:opacity-50 ${
                showCustomEditor
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                  : 'border-[#283042] bg-[#141821] text-slate-300 hover:text-sky-300'
              }`}
            >
              <Edit3 className="h-3 w-3" />
              <span>编谱</span>
            </button>

            <button
              type="button"
              disabled={parsedNotes.length === 0}
              onClick={() => {
                const json = serializePluginToJson({
                  id: `community.jianpu-${Date.now()}`,
                  name: `${songTitle}（简谱曲谱包）`,
                  version: '1.0.0',
                  author: 'HarpStudio User',
                  description: `导出的动态简谱练习曲：${songTitle}`,
                  tabs: [
                    {
                      id: `tab_${Date.now()}`,
                      title: songTitle,
                      bpm,
                      harmonicaType,
                      key: songKey,
                      notation: notationText,
                    },
                  ],
                });
                const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${songTitle.replace(/[^\w\u4e00-\u9fa5-]+/g, '_')}.harp-plugin.json`;
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 5000);
                onStatusMessage(`已导出简谱插件包：${songTitle}.harp-plugin.json`);
              }}
              title="将当前简谱导出为 .harp-plugin.json 曲谱包分享"
              className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#141821] px-2 py-1 text-[11px] text-slate-300 hover:border-sky-400 hover:text-sky-300 disabled:opacity-40 transition"
            >
              <Download className="h-3 w-3" />
              <span>分享</span>
            </button>

            <div className="flex items-center gap-0.5 rounded-lg border border-[#283042] bg-[#141821] px-1.5 py-0.5 text-[11px]">
              <button
                type="button"
                disabled={isPracticing || isCountingIn}
                onClick={() => setTransposeSemis((s) => Math.max(-24, s - 12))}
                title="整体降八度 (-12 半音)"
                className="rounded px-1 py-0.5 text-slate-400 hover:text-sky-300 disabled:opacity-40"
              >
                -8va
              </button>
              <button
                type="button"
                disabled={isPracticing || isCountingIn}
                onClick={() => setTransposeSemis((s) => Math.max(-24, s - 1))}
                title="降 1 个半音"
                className="rounded px-1 py-0.5 text-slate-400 hover:text-sky-300 disabled:opacity-40"
              >
                -1
              </button>
              <button
                type="button"
                disabled={isPracticing || isCountingIn}
                onClick={() => setTransposeSemis(0)}
                title="恢复原调 (0 半音)"
                className={`rounded px-1.5 py-0.5 font-mono ${
                  transposeSemis === 0 ? 'text-slate-300' : 'font-bold text-amber-300'
                }`}
              >
                {transposeSemis === 0
                  ? '原调'
                  : `${transposeSemis > 0 ? '+' : ''}${transposeSemis}`}
              </button>
              <button
                type="button"
                disabled={isPracticing || isCountingIn}
                onClick={() => setTransposeSemis((s) => Math.min(24, s + 1))}
                title="升 1 个半音"
                className="rounded px-1 py-0.5 text-slate-400 hover:text-sky-300 disabled:opacity-40"
              >
                +1
              </button>
              <button
                type="button"
                disabled={isPracticing || isCountingIn}
                onClick={() => setTransposeSemis((s) => Math.min(24, s + 12))}
                title="整体升八度 (+12 半音)"
                className="rounded px-1 py-0.5 text-slate-400 hover:text-sky-300 disabled:opacity-40"
              >
                +8va
              </button>
              <button
                type="button"
                disabled={isPracticing || isCountingIn || parsedNotes.length === 0}
                onClick={() => {
                  const best = findBestTransposeForTab(
                    notationText,
                    harmonicaType,
                    harpKey,
                    diatonicTuning,
                    chromaticTuning,
                    customHolesC,
                    songKey
                  );
                  setTransposeSemis(best.semitones);
                  onStatusMessage(
                    best.missingCount === 0
                      ? `已自动适配至 ${best.semitones >= 0 ? '+' : ''}${best.semitones} 半音（全曲可吹，无缺音）`
                      : `已适配至 ${best.semitones >= 0 ? '+' : ''}${best.semitones} 半音（仍缺 ${best.missingCount} 音）`
                  );
                }}
                title="自动寻找当前口琴缺音最少的最佳调高/八度"
                className={`ml-0.5 rounded px-1.5 py-0.5 font-medium transition disabled:opacity-40 ${
                  parsedNotes.some((n) => !n.mapped)
                    ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                    : 'text-emerald-300/90 hover:bg-emerald-500/15'
                }`}
              >
                适配
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 rounded border border-[#283042] bg-[#141821] px-2 py-0.5 font-mono">
            <span className="text-slate-400">BPM</span>
            <input
              type="number"
              min={40}
              max={180}
              disabled={isPracticing || isCountingIn}
              value={bpm}
              onChange={(e) => setBpm(Math.max(40, Math.min(180, Number(e.target.value) || 80)))}
              className="w-10 bg-transparent text-center text-sky-300 outline-none"
            />
          </div>

          <select
            disabled={isPracticing || isCountingIn}
            value={speedRate}
            onChange={(e) => setSpeedRate(Number(e.target.value) as 0.5 | 0.75 | 1 | 1.25)}
            title="跟吹倍速（慢速攻克难点）"
            className="rounded border border-[#283042] bg-[#141821] px-2 py-0.5 text-slate-200 disabled:opacity-50"
          >
            <option value={0.5}>0.5x 慢练</option>
            <option value={0.75}>0.75x 慢速</option>
            <option value={1}>1.0x 原速</option>
            <option value={1.25}>1.25x 进阶</option>
          </select>

          <button
            type="button"
            onClick={() => setLayoutView((v) => (v === 'strip' ? 'multiline' : 'strip'))}
            title="切换单行滚动或每4小节多行谱面视图"
            className={`rounded border px-2 py-0.5 font-medium transition ${
              layoutView === 'multiline'
                ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                : 'border-[#283042] bg-[#141821] text-slate-300 hover:border-sky-400'
            }`}
          >
            {layoutView === 'multiline' ? '多行谱面' : '单行滚动'}
          </button>

          {loopRange && (
            <>
              <button
                type="button"
                disabled={isPracticing || isCountingIn}
                onClick={() => {
                  if (loopEnabled) {
                    setLoopEnabled(false);
                    setLoopRange(null);
                  } else {
                    setLoopEnabled(true);
                  }
                }}
                title="切换/清除 A-B 片段循环（点击音符卡片可框选区间）"
                className={`rounded border px-2 py-0.5 font-semibold transition disabled:opacity-50 ${
                  loopEnabled
                    ? 'border-amber-500/50 bg-amber-500/20 text-amber-300'
                    : 'border-[#283042] bg-[#141821] text-slate-300 hover:border-amber-400'
                }`}
              >
                {loopEnabled
                  ? `A-B循环中 (${loopRange.startIdx + 1}-${loopRange.endIdx + 1})`
                  : `开启循环 (${loopRange.startIdx + 1}-${loopRange.endIdx + 1})`}
              </button>
              {loopEnabled && !waitForNote && (
                <label
                  className="flex items-center gap-1 text-amber-300 cursor-pointer"
                  title="A-B 循环每轮命中率 >= 85% 时自动提速 +5 BPM"
                >
                  <input
                    type="checkbox"
                    checked={autoRampBpm}
                    disabled={isPracticing || isCountingIn}
                    onChange={(e) => setAutoRampBpm(e.target.checked)}
                    className="rounded"
                  />
                  渐进加速
                </label>
              )}
            </>
          )}

          <label
            className="flex items-center gap-1 text-slate-300 cursor-pointer"
            title="新手慢练模式：只有吹出当前目标音后才自动跳到下一个音符"
          >
            <input
              type="checkbox"
              checked={waitForNote}
              disabled={isPracticing || isCountingIn}
              onChange={(e) => {
                setWaitForNote(e.target.checked);
                if (e.target.checked) setSyncBacking(false);
              }}
              className="rounded"
            />
            卡点等音
          </label>

          <label className="flex items-center gap-1 text-slate-300 cursor-pointer" title="非练习时点击音符卡片直接试听该音高">
            <input
              type="checkbox"
              checked={auditionOnClick}
              onChange={(e) => setAuditionOnClick(e.target.checked)}
              className="rounded"
            />
            点音试听
          </label>

          <label
            className="flex items-center gap-1 text-slate-300 cursor-pointer"
            title="双手持琴快捷键 & 蓝牙翻页踏板：Space 启停 · R / PageDown 重练 · PageUp / ← / → 切歌"
          >
            <input
              type="checkbox"
              checked={pedalShortcutsEnabled}
              onChange={(e) => setPedalShortcutsEnabled(e.target.checked)}
              className="rounded"
            />
            踏板/快捷键
          </label>

          <label className="flex items-center gap-1 text-slate-300 cursor-pointer" title="开启后按简谱音高合成柔和旋律引导音">
            <input
              type="checkbox"
              checked={guideSynthEnabled}
              onChange={(e) => {
                const next = e.target.checked;
                setGuideSynthEnabled(next);
                if (!next) guideSynthRef.current?.stopAll();
              }}
              className="rounded"
            />
            示范音
          </label>

          {parsedNotes.some((n) => Boolean(n.chord)) && (
            <label className="flex items-center gap-1 text-emerald-300 cursor-pointer" title="自动为简谱中的 [C] / [Am] 和弦记号合成柔和伴奏">
              <input
                type="checkbox"
                checked={chordAccompEnabled}
                onChange={(e) => setChordAccompEnabled(e.target.checked)}
                className="rounded"
              />
              和弦伴奏
            </label>
          )}

          {hasBackingTrack && (
            <div className="flex flex-wrap items-center gap-1.5">
              <label className="flex items-center gap-1 text-slate-300 cursor-pointer" title="与已导入的伴奏音轨同步播放与走谱">
                <input
                  type="checkbox"
                  checked={syncBacking}
                  disabled={isPracticing || isCountingIn}
                  onChange={(e) => setSyncBacking(e.target.checked)}
                  className="rounded"
                />
                伴奏同步
              </label>
              {syncBacking && (
                <div className="flex items-center gap-1 rounded border border-[#283042] bg-[#141821] px-1.5 py-0.5 font-mono text-[10px]">
                  <span className="text-slate-400">前奏</span>
                  <input
                    type="number"
                    step={0.1}
                    min={-10}
                    max={60}
                    disabled={isPracticing || isCountingIn}
                    value={backingOffsetSec}
                    onChange={(e) =>
                      setBackingOffsetSec(
                        Math.max(-10, Math.min(60, Number(e.target.value) || 0))
                      )
                    }
                    title="伴奏前奏偏移秒数（例如伴奏前 3.2 秒是前奏，填入 3.2 即可在第 3.2 秒进入简谱第 1 拍）"
                    className="w-11 bg-transparent text-center text-emerald-300 outline-none"
                  />
                  <span className="text-slate-500">s</span>
                  <button
                    type="button"
                    disabled={isPracticing || isCountingIn}
                    onClick={() => setBackingOffsetSec(Number(backingTimeSec.toFixed(1)))}
                    title="将当前伴奏播放位置设为简谱第 1 拍起点"
                    className="rounded bg-emerald-500/15 px-1 py-0.5 text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
                  >
                    对齐
                  </button>
                </div>
              )}
            </div>
          )}

          <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={useCountIn}
              disabled={isPracticing || isCountingIn}
              onChange={(e) => setUseCountIn(e.target.checked)}
              className="rounded"
            />
            预备拍
          </label>
          </div>
        </div>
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

          {/* 滚动动态简谱（主显示简谱 + 下方自动映射口琴孔位 + 小节线 + 实时命中标记 + 可选歌词） */}
          <div
            className={`flex items-stretch gap-2 rounded-lg border border-[#283042] bg-[#0c0e14] ${
              layoutView === 'multiline' ? 'flex-wrap overflow-y-auto max-h-[360px]' : 'overflow-x-auto'
            } ${theaterMode ? 'p-5 py-8' : 'p-2.5'}`}
          >
            {parsedNotes.length === 0 ? (
              <span className="text-xs text-slate-500">暂无有效音符，请检查简谱语法</span>
            ) : (
              parsedNotes.map((note, idx) => {
                const isActive = idx === activeNoteIdx;
                const isPassed = isPracticing && currentBeat >= note.startBeat + note.durationBeats;
                const liveStatus = isPassed ? scorerRef.current.getNoteLiveStatus(idx) : 'pending';
                const showMeasureStart =
                  idx === 0 || parsedNotes[idx - 1].measureIndex !== note.measureIndex;
                const fillPct = isActive
                  ? Math.max(0, Math.min(100, ((currentBeat - note.startBeat) / note.durationBeats) * 100))
                  : 0;
                const inLoopRange =
                  loopRange !== null && idx >= loopRange.startIdx && idx <= loopRange.endIdx;
                const act = note.mapped?.action;
                const colorClass = note.isRest
                  ? isActive
                    ? 'border-dashed border-amber-400 bg-amber-500/15 text-amber-200 scale-105'
                    : 'border-dashed border-slate-600/70 bg-slate-800/35 text-slate-400'
                  : !note.mapped
                    ? isActive
                      ? 'bg-rose-500 text-white border-rose-300'
                      : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                    : act === 'blow' || act === 'blow_bend' || act === 'slide_blow'
                      ? isActive
                        ? 'bg-sky-600 text-white border-sky-300 scale-105 shadow-[0_0_12px_rgba(56,189,248,0.5)]'
                        : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                      : act === 'draw_bend'
                        ? isActive
                          ? 'bg-purple-600 text-white border-purple-300 scale-105 shadow-[0_0_12px_rgba(168,85,247,0.5)]'
                          : 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                        : isActive
                          ? 'bg-orange-600 text-white border-orange-300 scale-105 shadow-[0_0_12px_rgba(249,115,22,0.5)]'
                          : 'bg-orange-500/15 text-orange-300 border-orange-500/30';

                return (
                  <React.Fragment key={note.id}>
                    {showMeasureStart && (
                      <div
                        className={`flex shrink-0 flex-col items-center justify-between border-l-2 border-slate-700/80 pl-1.5 pr-0.5 text-[9px] font-mono text-slate-500 ${
                          layoutView === 'multiline' &&
                          idx > 0 &&
                          note.measureIndex % 4 === 0
                            ? 'basis-full h-0 border-l-0 border-t border-slate-800/80 pt-1 mt-1'
                            : ''
                        }`}
                      >
                        <span>M{note.measureIndex + 1}</span>
                      </div>
                    )}
                    <div
                      ref={(el) => {
                        notePillRefs.current[idx] = el;
                      }}
                      onClick={() => {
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
                      title="点击任意两个音符可框选 A-B 循环练习区间"
                      style={{
                        minWidth: `${Math.max(theaterMode ? 68 : 48, Math.round(note.durationBeats * (theaterMode ? 62 : 46)))}px`,
                      }}
                      className={`relative overflow-hidden flex shrink-0 cursor-pointer flex-col items-center justify-center rounded-lg border ${
                        theaterMode ? 'px-3 py-3' : 'px-2 py-1.5'
                      } transition-all ${colorClass} ${
                        isActive ? 'ring-2 ring-white/40' : ''
                      } ${
                        inLoopRange ? 'ring-2 ring-amber-400/70' : ''
                      } ${isPassed ? 'opacity-50' : ''}`}
                    >
                      {isActive && (
                        <div
                          className="pointer-events-none absolute inset-y-0 left-0 bg-white/25"
                          style={{ width: `${fillPct}%` }}
                        />
                      )}
                      {isActive && isPracticing && !note.isRest && match && (
                        <span
                          className={`absolute left-1 top-0.5 z-10 rounded px-1 text-[8px] font-bold leading-tight ${
                            Math.abs(match.centsOffset) <= 20 &&
                            match.hole === note.mapped?.hole
                              ? 'bg-emerald-400/90 text-slate-950'
                              : match.centsOffset > 0
                                ? 'bg-amber-400/90 text-slate-950'
                                : 'bg-sky-400/90 text-slate-950'
                          }`}
                        >
                          {Math.abs(match.centsOffset) <= 20 && match.hole === note.mapped?.hole
                            ? '✓'
                            : match.centsOffset > 0
                              ? '▲'
                              : '▼'}
                        </span>
                      )}
                      {liveStatus !== 'pending' && (
                        <span
                          className={`absolute right-1 top-0.5 z-10 text-[9px] font-bold ${
                            liveStatus === 'hit' ? 'text-emerald-300' : 'text-rose-400'
                          }`}
                        >
                          {liveStatus === 'hit' ? '✓' : '✗'}
                        </span>
                      )}
                      <div className={`relative z-10 flex flex-col items-center ${theaterMode ? 'scale-125' : ''}`}>
                        {note.chord && (
                          <span className="mb-0.5 rounded bg-emerald-500/20 px-1 font-mono text-[9px] font-bold text-emerald-300">
                            {note.chord}
                          </span>
                        )}
                        <JianpuGlyph note={note} mode={notationMode} />
                        <span className="mt-1 font-mono text-[10px] font-semibold opacity-85">
                          {note.isRest
                            ? note.durationBeats >= 1
                              ? '换气 V'
                              : '休止'
                            : formatMappedHoleLabel(note.mapped)}
                        </span>
                        {note.technique && (
                          <span className="mt-0.5 rounded bg-purple-500/20 px-1 text-[9px] font-medium text-purple-300">
                            {note.technique === 'vibrato'
                              ? '~ 震音'
                              : note.technique === 'gliss'
                                ? '↗ 滑音'
                                : `+${note.secondaryDegree ?? ''} 双音`}
                          </span>
                        )}
                        {note.lyric && (
                          <span className="mt-0.5 text-[10px] text-slate-300/90">{note.lyric}</span>
                        )}
                      </div>
                    </div>
                  </React.Fragment>
                );
              })
            )}
          </div>

          {theaterMode && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#283042] bg-[#141821] px-6 py-4">
              <div>
                <div className="text-xs text-slate-400">当前目标孔位</div>
                <div className="mt-1 text-2xl font-extrabold text-sky-300">
                  {activeNoteIdx >= 0 && parsedNotes[activeNoteIdx]
                    ? formatMappedHoleLabel(parsedNotes[activeNoteIdx].mapped)
                    : '准备就绪'}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-400">实时吹奏检测</div>
                <div className="mt-1 font-mono text-xl font-bold text-emerald-300">
                  {match
                    ? `${match.holeLabel}孔 · ${match.noteName} (${match.centsOffset >= 0 ? '+' : ''}${match.centsOffset}¢)`
                    : '等待吹奏...'}
                </div>
              </div>
            </div>
          )}

          {totalBeats > 0 && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0c0e14]">
              <div
                className="h-full bg-emerald-400 transition-all duration-75"
                style={{
                  width: `${Math.min(100, Math.round((currentBeat / totalBeats) * 100))}%`,
                }}
              />
            </div>
          )}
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
    </section>
  );
};
