import React from 'react';
import { AudioEngine, getDefaultBeatPattern } from '../audio/AudioEngine';
import type {
  BeatAccentLevel,
  MetronomeGroovePattern,
  MetronomePolyrhythm,
  MetronomeSound,
  MetronomeSubdivision,
  MetronomeTrainerConfig,
} from '../audio/Metronome';
import {
  DEFAULT_METRONOME_PREFS,
  MetronomeSectionItem,
  PracticeRoutinePreset,
} from '../core/metronomePresets';

interface UseMetronomeRoutineActionsArgs {
  engine: AudioEngine;
  setStatusMsg: React.Dispatch<React.SetStateAction<string>>;
  setMetroBpm: React.Dispatch<React.SetStateAction<number>>;
  setMetroBeats: React.Dispatch<React.SetStateAction<number>>;
  setMetroSubdivision: React.Dispatch<React.SetStateAction<MetronomeSubdivision>>;
  setMetroSound: React.Dispatch<React.SetStateAction<MetronomeSound>>;
  setMetroVol: React.Dispatch<React.SetStateAction<number>>;
  setMetroPan: React.Dispatch<React.SetStateAction<number>>;
  setMetroBeatPattern: React.Dispatch<React.SetStateAction<BeatAccentLevel[]>>;
  setMetroGapPlayBars: React.Dispatch<React.SetStateAction<number>>;
  setMetroGapMuteBars: React.Dispatch<React.SetStateAction<number>>;
  setMetroRandomDropRate: React.Dispatch<React.SetStateAction<number>>;
  setMetroSwingRatio: React.Dispatch<React.SetStateAction<number>>;
  setMetroSubVolumeRatio: React.Dispatch<React.SetStateAction<number>>;
  setMetroTrainer: React.Dispatch<React.SetStateAction<MetronomeTrainerConfig>>;
  setMetroGroovePattern: React.Dispatch<React.SetStateAction<MetronomeGroovePattern>>;
  setMetroCustomGrooveMask: React.Dispatch<React.SetStateAction<number[]>>;
  setMetroPolyrhythm: React.Dispatch<React.SetStateAction<MetronomePolyrhythm>>;
  setMetroRhythmCoachEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  setMetroFollowBackingPlay: React.Dispatch<React.SetStateAction<boolean>>;
  setMetroAbLockEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  setMetroBeat1OffsetMs: React.Dispatch<React.SetStateAction<number>>;
  setMetroSectionMapEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  setMetroSectionMap: React.Dispatch<React.SetStateAction<MetronomeSectionItem[]>>;
  setMetroBlues12Bar: React.Dispatch<React.SetStateAction<boolean>>;
  setMetroVisualPendulum: React.Dispatch<React.SetStateAction<boolean>>;
  setMetroGoalMinutes: React.Dispatch<React.SetStateAction<number>>;
}

export function useMetronomeRoutineActions(args: UseMetronomeRoutineActionsArgs) {
  const {
    engine,
    setStatusMsg,
    setMetroBpm,
    setMetroBeats,
    setMetroSubdivision,
    setMetroSound,
    setMetroVol,
    setMetroPan,
    setMetroBeatPattern,
    setMetroGapPlayBars,
    setMetroGapMuteBars,
    setMetroRandomDropRate,
    setMetroSwingRatio,
    setMetroSubVolumeRatio,
    setMetroTrainer,
    setMetroGroovePattern,
    setMetroCustomGrooveMask,
    setMetroPolyrhythm,
    setMetroRhythmCoachEnabled,
    setMetroFollowBackingPlay,
    setMetroAbLockEnabled,
    setMetroBeat1OffsetMs,
    setMetroSectionMapEnabled,
    setMetroSectionMap,
    setMetroBlues12Bar,
    setMetroVisualPendulum,
    setMetroGoalMinutes,
  } = args;

  const handleResetMetronomePrefs = React.useCallback(() => {
    const d = DEFAULT_METRONOME_PREFS;
    setMetroBpm(d.bpm);
    setMetroBeats(d.beatsPerBar);
    setMetroSubdivision(d.subdivision);
    setMetroSound(d.sound);
    setMetroVol(d.volume);
    setMetroPan(d.pan);
    setMetroBeatPattern([...d.beatPattern]);
    setMetroGapPlayBars(d.gapPlayBars);
    setMetroGapMuteBars(d.gapMuteBars);
    setMetroRandomDropRate(d.randomDropRate);
    setMetroSwingRatio(d.swingRatio);
    setMetroSubVolumeRatio(d.subVolumeRatio);
    setMetroTrainer({ ...d.trainer });
    setMetroGroovePattern(d.groovePattern);
    setMetroCustomGrooveMask([...d.customGrooveMask]);
    setMetroPolyrhythm(d.polyrhythm);
    setMetroRhythmCoachEnabled(d.rhythmCoachEnabled);
    setMetroFollowBackingPlay(d.followBackingPlay);
    setMetroAbLockEnabled(d.abLockEnabled);
    setMetroBeat1OffsetMs(d.beat1OffsetMs);
    setMetroSectionMapEnabled(d.sectionMapEnabled);
    setMetroSectionMap(d.sectionMap.map((s) => ({ ...s })));
    setMetroBlues12Bar(d.blues12Bar);
    setMetroVisualPendulum(d.visualPendulum);
    setMetroGoalMinutes(d.goalMinutes);
    engine.setMetronomeConfig({
      bpm: d.bpm,
      beatsPerBar: d.beatsPerBar,
      subdivision: d.subdivision,
      sound: d.sound,
      volume: d.volume,
      pan: d.pan,
      forceMute: false,
      beatPattern: [...d.beatPattern],
      gapPlayBars: d.gapPlayBars,
      gapMuteBars: d.gapMuteBars,
      randomDropRate: d.randomDropRate,
      swingRatio: d.swingRatio,
      subVolumeRatio: d.subVolumeRatio,
      groovePattern: d.groovePattern,
      customGrooveMask: [...d.customGrooveMask],
      polyrhythm: d.polyrhythm,
      trainer: { ...d.trainer },
    });
    setStatusMsg('节拍器已恢复默认设置');
  }, [
    engine,
    setStatusMsg,
    setMetroBpm,
    setMetroBeats,
    setMetroSubdivision,
    setMetroSound,
    setMetroVol,
    setMetroPan,
    setMetroBeatPattern,
    setMetroGapPlayBars,
    setMetroGapMuteBars,
    setMetroRandomDropRate,
    setMetroSwingRatio,
    setMetroSubVolumeRatio,
    setMetroTrainer,
    setMetroGroovePattern,
    setMetroCustomGrooveMask,
    setMetroPolyrhythm,
    setMetroRhythmCoachEnabled,
    setMetroFollowBackingPlay,
    setMetroAbLockEnabled,
    setMetroBeat1OffsetMs,
    setMetroSectionMapEnabled,
    setMetroSectionMap,
    setMetroBlues12Bar,
    setMetroVisualPendulum,
    setMetroGoalMinutes,
  ]);

  const handleApplyPracticeRoutine = React.useCallback(
    (routine: PracticeRoutinePreset) => {
      const nextPattern = getDefaultBeatPattern(routine.beatsPerBar);
      setMetroBpm(routine.bpm);
      setMetroBeats(routine.beatsPerBar);
      setMetroSubdivision(routine.subdivision);
      setMetroSound(routine.sound);
      setMetroBeatPattern(nextPattern);
      setMetroGapPlayBars(routine.gapPlayBars);
      setMetroGapMuteBars(routine.gapMuteBars);
      setMetroRandomDropRate(routine.randomDropRate);
      setMetroBlues12Bar(routine.blues12Bar);
      setMetroGoalMinutes(routine.goalMinutes);
      setMetroTrainer(routine.trainer);
      setMetroGroovePattern('none');
      setMetroPolyrhythm('off');
      engine.setMetronomeConfig({
        bpm: routine.bpm,
        beatsPerBar: routine.beatsPerBar,
        subdivision: routine.subdivision,
        sound: routine.sound,
        beatPattern: nextPattern,
        gapPlayBars: routine.gapPlayBars,
        gapMuteBars: routine.gapMuteBars,
        randomDropRate: routine.randomDropRate,
        groovePattern: 'none',
        polyrhythm: 'off',
        trainer: routine.trainer,
      });
      setStatusMsg(`✓ 已加载训练编排「${routine.name}」`);
    },
    [
      engine,
      setStatusMsg,
      setMetroBpm,
      setMetroBeats,
      setMetroSubdivision,
      setMetroSound,
      setMetroBeatPattern,
      setMetroGapPlayBars,
      setMetroGapMuteBars,
      setMetroRandomDropRate,
      setMetroBlues12Bar,
      setMetroGoalMinutes,
      setMetroTrainer,
      setMetroGroovePattern,
      setMetroPolyrhythm,
    ],
  );

  return { handleResetMetronomePrefs, handleApplyPracticeRoutine };
}
