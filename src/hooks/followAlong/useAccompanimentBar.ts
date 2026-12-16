import React from 'react';
import type { JamPosition } from '../../audio/jamBandEngine';
import { getKeyPitchClass, type HarmonicaKey, type HarmonicaType } from '../../core/harmonicaMap';
import type { JamGmPrograms, JamProgressionId, JamStyleId } from '../../core/jamStyles';
import type { PluginTabSong } from '../../core/pluginSystem';
import { generateSongAccompaniment } from '../../core/songAccompaniment';
import type { TabNoteEvent } from '../../core/tabParser';

export interface JamPracticeStartOpts {
  styleId: JamStyleId;
  keyPc: number;
  bpm: number;
  progressionId: JamProgressionId;
  customText?: string;
  gmOverride?: Partial<JamGmPrograms>;
  volumes?: { drums?: number; bass?: number; comp?: number };
}

export interface JamPracticeUpdateOpts {
  styleId?: JamStyleId;
  keyPc?: number;
  bpm?: number;
  progressionId?: JamProgressionId;
  customText?: string;
  gmOverride?: Partial<JamGmPrograms>;
  volumes?: { drums?: number; bass?: number; comp?: number };
}

export interface UseAccompanimentBarParams {
  parsedNotes: TabNoteEvent[];
  songKey: HarmonicaKey;
  songTitle: string;
  bpm: number;
  speedRate: number;
  harmonicaType: HarmonicaType;
  activeSong: (PluginTabSong & { jamStyleId?: JamStyleId; jamCustomChords?: string }) | null;
  activeJamPreset: {
    styleId?: JamStyleId;
    customText?: string;
  } | null;
  loopRange: { startIdx: number; endIdx: number } | null;
  onStartJamPractice?: (opts: JamPracticeStartOpts) => boolean;
  onUpdateJamPractice?: (opts: JamPracticeUpdateOpts) => void;
  onStopJamPractice?: () => void;
  onSetJamLoopRange?: (range: { startBar: number; endBar: number } | null) => void;
  subscribeJamState?: (cb: (running: boolean) => void) => () => void;
  subscribeJamPosition?: (cb: (pos: JamPosition | null) => void) => () => void;
  onStatusMessage: (msg: string) => void;
}

export function useAccompanimentBar({
  parsedNotes,
  songKey,
  songTitle,
  bpm,
  speedRate,
  harmonicaType,
  activeSong,
  activeJamPreset,
  loopRange,
  onStartJamPractice,
  onUpdateJamPractice,
  onStopJamPractice,
  onSetJamLoopRange,
  subscribeJamState,
  subscribeJamPosition,
  onStatusMessage,
}: UseAccompanimentBarParams) {
  const [jamPracticeRunning, setJamPracticeRunning] = React.useState(false);
  const [jamBarIndex, setJamBarIndex] = React.useState<number | null>(null);
  const jamBarChipRefs = React.useRef<Record<number, HTMLElement | null>>({});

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

  const jamRunningRef = React.useRef(jamPracticeRunning);
  jamRunningRef.current = jamPracticeRunning;
  const stopJamPracticeRef = React.useRef(onStopJamPractice);
  stopJamPracticeRef.current = onStopJamPractice;

  React.useEffect(() => {
    return () => {
      if (jamRunningRef.current) {
        stopJamPracticeRef.current?.();
      }
    };
  }, []);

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

  return {
    jamPracticeRunning,
    setJamPracticeRunning,
    jamBarIndex,
    jamBarChipRefs,
    jamStyleOverride,
    setJamStyleOverride,
    abCompareStyleB,
    setAbCompareStyleB,
    abActiveSlot,
    setAbActiveSlot,
    barChordOverrides,
    setBarChordOverrides,
    editingBarIdx,
    setEditingBarIdx,
    editingBarDraft,
    setEditingBarDraft,
    songAccompanimentPlan,
    jamRunningRef,
    startJamForContext,
    handleToggleJamPractice,
  };
}
