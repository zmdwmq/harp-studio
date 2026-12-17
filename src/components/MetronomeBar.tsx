import React from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Minimize2,
  Maximize2,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  BeatAccentLevel,
  MetronomeGroovePattern,
  MetronomePolyrhythm,
  MetronomeSound,
  MetronomeSubdivision,
  MetronomeTrainerConfig,
} from '../audio/AudioEngine';
import { GROOVE_MASKS } from '../audio/Metronome';
import { I18nDict } from '../core/i18n';
import { MetronomeProDrawer } from './metronome/MetronomeProDrawer';
import {
  CustomMetronomePreset,
  MetronomeSectionItem,
  PracticeRoutinePreset,
  getBluesBarChord,
  resolveSectionAtBar,
} from '../core/metronomePresets';
import { PluginMetronomePreset } from '../core/pluginSystem';

interface MetronomeBarProps {
  t: I18nDict;
  enabled: boolean;
  bpm: number;
  beatsPerBar: number;
  subdivision: MetronomeSubdivision;
  sound: MetronomeSound;
  volume: number;
  pan: number;
  todayBars: number;
  currentBeat: number;
  subStep?: number;
  subStepsPerBeat?: number;
  barCount: number;
  isGapMuted: boolean;
  isRandomMuted?: boolean;
  beatPattern: BeatAccentLevel[];
  gapPlayBars: number;
  gapMuteBars: number;
  randomDropRate: number;
  swingRatio: number;
  subVolumeRatio: number;
  trainer: MetronomeTrainerConfig;
  groovePattern: MetronomeGroovePattern;
  customGrooveMask: number[];
  polyrhythm: MetronomePolyrhythm;
  rhythmCoachEnabled: boolean;
  rhythmCoachStats: {
    lastOffsetMs: number | null;
    hitCount: number;
    onTimeCount: number;
    sumOffsetMs: number;
    recentOffsets: number[];
  };
  followBackingPlay: boolean;
  abLockEnabled: boolean;
  beat1OffsetMs: number;
  sectionMapEnabled: boolean;
  sectionMap: MetronomeSectionItem[];
  hasBackingTrack: boolean;
  focusStage?: boolean;
  simplified?: boolean;
  micActive?: boolean;
  blues12Bar: boolean;
  visualPendulum: boolean;
  goalMinutes: number;
  countInEnabled: boolean;
  tempoRate: number;
  presets?: Array<PluginMetronomePreset | CustomMetronomePreset>;
  onApplyPreset?: (preset: PluginMetronomePreset | CustomMetronomePreset) => void;
  onApplyRoutine?: (routine: PracticeRoutinePreset) => void;
  onSaveCustomPreset?: (name: string) => void;
  onDeleteCustomPreset?: (id: string) => void;
  onToggle: () => void;
  onResyncBeatOne: () => void;
  onNudgeMs: (deltaMs: number) => void;
  onDetectBackingBpm: () => void;
  onPlayGoalChime: () => void;
  onBroadcastTempoSync: () => void;
  onChangeBpm: (bpm: number) => void;
  onChangeBeatsPerBar: (beats: number) => void;
  onChangeSubdivision: (sub: MetronomeSubdivision) => void;
  onChangeSound: (sound: MetronomeSound) => void;
  onChangeVolume: (vol: number) => void;
  onChangePan: (pan: number) => void;
  onResetPrefs: () => void;
  onChangeBeatPattern: (pattern: BeatAccentLevel[]) => void;
  onChangeGapConfig: (playBars: number, muteBars: number) => void;
  onChangeRandomDropRate: (rate: number) => void;
  onChangeSwingRatio: (ratio: number) => void;
  onChangeSubVolumeRatio: (ratio: number) => void;
  onChangeTrainer: (trainer: Partial<MetronomeTrainerConfig>) => void;
  onChangeGroovePattern: (groove: MetronomeGroovePattern) => void;
  onChangeCustomGrooveMask: (mask: number[]) => void;
  onChangePolyrhythm: (poly: MetronomePolyrhythm) => void;
  onToggleRhythmCoach: () => void;
  onToggleFollowBackingPlay: () => void;
  onToggleAbLock: () => void;
  onChangeBeat1OffsetMs: (ms: number) => void;
  onToggleSectionMap: () => void;
  onChangeSectionMap: (sections: MetronomeSectionItem[]) => void;
  onToggleBlues12Bar: () => void;
  onToggleVisualPendulum: () => void;
  onChangeGoalMinutes: (minutes: number) => void;
  onToggleCountIn: () => void;
  onSyncTempoRate: () => void;
}

const TIME_SIGNATURES = [
  { beats: 4, label: '4/4' },
  { beats: 3, label: '3/4' },
  { beats: 2, label: '2/4' },
  { beats: 6, label: '6/8' },
  { beats: 9, label: '9/8' },
  { beats: 12, label: '12/8 (Blues)' },
  { beats: 5, label: '5/4' },
  { beats: 7, label: '7/8' },
];

const ACCENT_CYCLE: BeatAccentLevel[] = ['accent', 'secondary', 'normal', 'mute'];
const ACCENT_LABELS: Record<BeatAccentLevel, string> = {
  accent: '强拍',
  secondary: '次强拍',
  normal: '普通拍',
  mute: '静音拍',
};

function formatPracticeSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const MetronomeBar: React.FC<MetronomeBarProps> = ({
  t,
  enabled,
  bpm,
  beatsPerBar,
  subdivision,
  sound,
  volume,
  pan,
  todayBars,
  currentBeat,
  subStep = 0,
  subStepsPerBeat = 1,
  barCount,
  isGapMuted,
  isRandomMuted = false,
  beatPattern,
  gapPlayBars,
  gapMuteBars,
  randomDropRate,
  swingRatio,
  subVolumeRatio,
  trainer,
  groovePattern,
  customGrooveMask,
  polyrhythm,
  rhythmCoachEnabled,
  rhythmCoachStats,
  followBackingPlay,
  abLockEnabled,
  beat1OffsetMs,
  sectionMapEnabled,
  sectionMap,
  hasBackingTrack,
  focusStage = false,
  simplified = false,
  blues12Bar,
  visualPendulum,
  goalMinutes,
  countInEnabled,
  tempoRate,
  presets,
  onApplyPreset,
  onApplyRoutine,
  onSaveCustomPreset,
  onDeleteCustomPreset,
  onToggle,
  onResyncBeatOne,
  onNudgeMs,
  onDetectBackingBpm,
  onPlayGoalChime,
  onBroadcastTempoSync,
  onChangeBpm,
  onChangeBeatsPerBar,
  onChangeSubdivision,
  onChangeSound,
  onChangeVolume,
  onChangePan,
  onResetPrefs,
  onChangeBeatPattern,
  onChangeGapConfig,
  onChangeRandomDropRate,
  onChangeSwingRatio,
  onChangeSubVolumeRatio,
  onChangeTrainer,
  onChangeGroovePattern,
  onChangeCustomGrooveMask,
  onChangePolyrhythm,
  onToggleRhythmCoach,
  onToggleFollowBackingPlay,
  onToggleAbLock,
  onChangeBeat1OffsetMs,
  onToggleSectionMap,
  onChangeSectionMap,
  onToggleBlues12Bar,
  onToggleVisualPendulum,
  onChangeGoalMinutes,
  onToggleCountIn,
  onSyncTempoRate,
}) => {
  const tapTimesRef = React.useRef<number[]>([]);
  const [tapFlash, setTapFlash] = React.useState(false);
  const [showTrainerDrawer, setShowTrainerDrawer] = React.useState(false);
  const [elapsedSec, setElapsedSec] = React.useState(0);
  const [editingBpm, setEditingBpm] = React.useState(false);
  const [bpmDraft, setBpmDraft] = React.useState(String(bpm));
  const [manualCompact, setManualCompact] = React.useState<boolean | null>(null);
  const [summaryDismissed, setSummaryDismissed] = React.useState(false);
  const goalChimedRef = React.useRef(false);
  const sessionStartBpmRef = React.useRef(bpm);
  const sessionPeakBpmRef = React.useRef(bpm);

  const isCompact = manualCompact !== null ? manualCompact : focusStage;

  React.useEffect(() => {
    if (!editingBpm) setBpmDraft(String(bpm));
  }, [bpm, editingBpm]);

  React.useEffect(() => {
    if (enabled) {
      sessionStartBpmRef.current = bpm;
      sessionPeakBpmRef.current = bpm;
      goalChimedRef.current = false;
      setSummaryDismissed(false);
    }
  }, [enabled]);

  React.useEffect(() => {
    if (enabled && bpm > sessionPeakBpmRef.current) {
      sessionPeakBpmRef.current = bpm;
    }
  }, [enabled, bpm]);

  React.useEffect(() => {
    if (!enabled) {
      setElapsedSec(0);
      return;
    }
    const tid = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(tid);
  }, [enabled]);

  const goalReached = goalMinutes > 0 && elapsedSec >= goalMinutes * 60;

  React.useEffect(() => {
    if (enabled && goalReached && !goalChimedRef.current) {
      goalChimedRef.current = true;
      onPlayGoalChime();
    }
  }, [enabled, goalReached, onPlayGoalChime]);

  const handleTapTempo = () => {
    setTapFlash(true);
    window.setTimeout(() => setTapFlash(false), 140);
    const now = performance.now();
    const list = tapTimesRef.current.filter((item) => now - item < 2000);
    list.push(now);
    tapTimesRef.current = list;
    if (list.length >= 2) {
      let sum = 0;
      for (let i = 1; i < list.length; i++) {
        sum += list[i] - list[i - 1];
      }
      const avgMs = sum / (list.length - 1);
      const nextBpm = Math.round(60000 / avgMs);
      onChangeBpm(Math.max(40, Math.min(220, nextBpm)));
    }
  };

  const handleCycleBeatAccent = (idx: number) => {
    const cur = beatPattern[idx] ?? 'normal';
    const nextLevel = ACCENT_CYCLE[(ACCENT_CYCLE.indexOf(cur) + 1) % ACCENT_CYCLE.length];
    const next = [...beatPattern];
    next[idx] = nextLevel;
    onChangeBeatPattern(next);
  };

  const handleSetBackbeat24 = () => {
    if (beatsPerBar !== 4) return;
    onChangeBeatPattern(['normal', 'accent', 'normal', 'accent']);
  };

  const hasAdvancedActive =
    (gapPlayBars > 0 && gapMuteBars > 0) ||
    randomDropRate > 0 ||
    trainer.enabled ||
    groovePattern !== 'none' ||
    polyrhythm !== 'off' ||
    rhythmCoachEnabled ||
    followBackingPlay ||
    abLockEnabled ||
    sectionMapEnabled ||
    blues12Bar ||
    visualPendulum ||
    goalMinutes > 0;

  const isCompound3 = beatsPerBar === 6 || beatsPerBar === 9 || beatsPerBar === 12;
  const bluesInfo = blues12Bar && enabled ? getBluesBarChord(Math.max(1, barCount)) : null;
  const activeSectionInfo =
    sectionMapEnabled && enabled ? resolveSectionAtBar(Math.max(1, barCount), sectionMap) : null;
  const activeGrooveMask =
    groovePattern === 'none'
      ? null
      : groovePattern === 'custom'
        ? customGrooveMask
        : GROOVE_MASKS[groovePattern];
  const currentStep16 = enabled ? (Math.max(0, currentBeat) * 4 + subStep) % 16 : -1;
  const avgOffsetMs =
    rhythmCoachStats.hitCount > 0
      ? Math.round(rhythmCoachStats.sumOffsetMs / rhythmCoachStats.hitCount)
      : null;

  const commitBpmDraft = () => {
    const num = Number(bpmDraft);
    if (Number.isFinite(num) && num >= 20) {
      onChangeBpm(Math.max(40, Math.min(220, Math.round(num))));
    } else {
      setBpmDraft(String(bpm));
    }
    setEditingBpm(false);
  };

  if (isCompact) {
    const sigLabel = TIME_SIGNATURES.find((ts) => ts.beats === beatsPerBar)?.label ?? `${beatsPerBar}/4`;
    return (
      <section className="relative shrink-0 overflow-hidden rounded-xl border border-hs-border bg-hs-panel px-3.5 py-2 shadow-lg">
        {enabled && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-white/[0.04]">
            <div
              className={`h-full transition-all duration-100 ${
                isGapMuted
                  ? 'bg-amber-400/70'
                  : currentBeat === 0
                    ? 'bg-orange-400 shadow-[0_0_8px_#fb923c]'
                    : 'bg-sky-400 shadow-[0_0_8px_#38bdf8]'
              }`}
              style={{
                width: `${Math.min(100, Math.max(0, ((Math.max(0, currentBeat) + 1) / Math.max(1, beatsPerBar)) * 100))}%`,
              }}
            />
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 pr-1">
              <Timer
                className={`h-4 w-4 transition ${
                  enabled ? 'text-emerald-400 animate-pulse' : 'text-sky-400'
                }`}
              />
              <span className="text-xs font-semibold uppercase tracking-wider text-hs-sub">
                {t.metronome}
              </span>
            </div>

            <button
              onClick={onToggle}
              className={`inline-flex items-center gap-1 rounded-hs-control px-2.5 py-1 text-xs font-semibold transition active:scale-95 ${
                enabled
                  ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/45 shadow-[0_0_10px_rgba(16,185,129,0.22)]'
                  : 'bg-hs-surface-3 text-hs-sub border border-hs-border hover:border-sky-400/60'
              }`}
            >
              {enabled ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
              <span>{enabled ? t.stopShort : t.start}</span>
            </button>

            <div
              className="flex items-center gap-1.5 rounded-hs-card border border-hs-border bg-hs-bg px-2 py-1"
              title="点击每颗指示灯可切换强弱拍"
            >
              {Array.from({ length: beatsPerBar }, (_, idx) => {
                const active = enabled && currentBeat === idx && subStep === 0;
                const level = beatPattern[idx] ?? (idx === 0 ? 'accent' : 'normal');
                const groupGap = isCompound3 && idx > 0 && idx % 3 === 0 ? 'ml-1' : '';
                const ledColor =
                  level === 'mute'
                    ? active
                      ? 'scale-110 border border-hs-text bg-transparent'
                      : 'border border-hs-muted bg-transparent'
                    : active
                      ? level === 'accent'
                        ? 'scale-125 bg-orange-400 ring-2 ring-orange-400/40 shadow-[0_0_10px_#fb923c]'
                        : level === 'secondary'
                          ? 'scale-115 bg-amber-300 ring-2 ring-amber-300/35 shadow-[0_0_8px_#fcd34d]'
                          : 'scale-110 bg-sky-400 ring-2 ring-sky-400/35 shadow-[0_0_10px_#38bdf8]'
                      : level === 'accent'
                        ? 'bg-orange-500/55 ring-1 ring-orange-400/40'
                        : level === 'secondary'
                          ? 'bg-amber-400/45'
                          : 'bg-hs-border';
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleCycleBeatAccent(idx)}
                    title={`第 ${idx + 1} 拍：${ACCENT_LABELS[level]}`}
                    className={`h-2.5 w-2.5 rounded-full transition-all duration-75 hover:scale-125 ${groupGap} ${ledColor}`}
                  />
                );
              })}
            </div>

            <div className="flex items-center gap-1 rounded-hs-card border border-hs-border bg-hs-bg px-1.5 py-0.5">
              <button
                type="button"
                onClick={() => onChangeBpm(Math.max(40, bpm - 1))}
                className="h-5 w-5 rounded border border-hs-border bg-hs-surface-3 text-[11px] font-bold text-hs-sub hover:border-sky-400/60"
              >
                -
              </button>
              <span className="px-1 font-mono text-xs font-bold text-hs-accent">{bpm} BPM</span>
              <button
                type="button"
                onClick={() => onChangeBpm(Math.min(220, bpm + 1))}
                className="h-5 w-5 rounded border border-hs-border bg-hs-surface-3 text-[11px] font-bold text-hs-sub hover:border-sky-400/60"
              >
                +
              </button>
              <button
                type="button"
                onClick={handleTapTempo}
                className={`ml-0.5 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                  tapFlash
                    ? 'border-sky-400 bg-sky-500/25 text-hs-accent'
                    : 'border-hs-border bg-hs-surface-3 text-hs-sub hover:border-sky-400 hover:text-hs-accent'
                }`}
              >
                Tap
              </button>
            </div>

            <span className="rounded-md border border-hs-border bg-hs-bg px-2 py-0.5 text-[11px] text-hs-muted">
              {sigLabel} · {t.metroSounds[sound]}
            </span>

            {enabled && (
              <span className="rounded-md border border-white/[0.06] bg-hs-bg px-2 py-0.5 font-mono text-[10px] text-hs-sub">
                第 {Math.max(1, barCount)} 小节 · {formatPracticeSec(elapsedSec)}
              </span>
            )}

            {bluesInfo && (
              <span className="rounded bg-violet-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-violet-300">
                Blues {bluesInfo.barInCycle}/12 ({bluesInfo.chord})
              </span>
            )}
            {rhythmCoachEnabled && enabled && rhythmCoachStats.lastOffsetMs !== null && (
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                  Math.abs(rhythmCoachStats.lastOffsetMs) <= 25
                    ? 'bg-hs-good-soft text-hs-good-fg'
                    : 'bg-hs-warn-soft text-hs-warn-fg'
                }`}
              >
                {rhythmCoachStats.lastOffsetMs > 0
                  ? `+${rhythmCoachStats.lastOffsetMs}ms`
                  : `${rhythmCoachStats.lastOffsetMs}ms`}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {visualPendulum && (
              <div className="relative h-2 w-24 overflow-hidden rounded-full bg-hs-surface-1 border border-hs-border">
                <div
                  className="absolute top-0 bottom-0 w-4 -translate-x-1/2 rounded-full bg-sky-400 transition-all"
                  style={{
                    left: !enabled ? '50%' : currentBeat % 2 === 0 ? '15%' : '85%',
                    transitionDuration: `${Math.max(80, Math.round((60 / Math.max(40, bpm)) * 850))}ms`,
                  }}
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setManualCompact(false)}
              title="展开完整节拍器面板"
              className="inline-flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-surface-1 px-2 py-1 text-[11px] font-medium text-hs-sub hover:border-hs-accent/60 hover:text-hs-accent transition duration-hs-fast"
            >
              <Maximize2 className="h-3 w-3" />
              <span>展开</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="relative shrink-0 overflow-hidden rounded-hs-card border border-hs-border bg-hs-panel px-4 py-2.5 shadow-hs-panel space-y-2.5">
      {enabled && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-white/[0.04]">
          <div
            className={`h-full transition-all duration-100 ${
              isGapMuted
                ? 'bg-amber-400/70'
                : currentBeat === 0
                  ? 'bg-orange-400 shadow-[0_0_8px_#fb923c]'
                  : 'bg-sky-400 shadow-[0_0_8px_#38bdf8]'
            }`}
            style={{
              width: `${Math.min(100, Math.max(0, ((Math.max(0, currentBeat) + 1) / Math.max(1, beatsPerBar)) * 100))}%`,
            }}
          />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <Timer
              className={`h-4 w-4 transition ${
                enabled ? 'text-emerald-400 animate-pulse' : 'text-sky-400'
              }`}
            />
            <span className="text-xs font-semibold uppercase tracking-wider text-hs-muted">
              {t.metronome}
            </span>
          </div>

          <button
            onClick={onToggle}
            className={`inline-flex items-center gap-1.5 rounded-hs-control px-3 py-1 text-xs font-semibold transition active:scale-95 ${
              enabled
                ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/45 shadow-[0_0_12px_rgba(16,185,129,0.22)]'
                : 'bg-hs-surface-3 text-hs-sub border border-hs-border hover:border-sky-400/60'
            }`}
          >
            {enabled ? (
              <Square className="h-3 w-3 fill-current" />
            ) : (
              <Play className="h-3 w-3 fill-current" />
            )}
            {enabled ? t.stopShort : t.start}
          </button>

          {/* 可点击硬件 LED 拍点指示灯（复合拍按 3 拍分组） */}
          <div
            className="flex flex-wrap items-center gap-1.5 rounded-hs-card border border-hs-border bg-hs-bg px-2.5 py-1.5"
            title="点击每颗指示灯可切换：强拍 → 次强拍 → 普通拍 → 静音拍"
          >
            {Array.from({ length: beatsPerBar }, (_, idx) => {
              const active = enabled && currentBeat === idx && subStep === 0;
              const level = beatPattern[idx] ?? (idx === 0 ? 'accent' : 'normal');
              const groupGap = isCompound3 && idx > 0 && idx % 3 === 0 ? 'ml-1.5' : '';
              const ledColor =
                level === 'mute'
                  ? active
                    ? 'scale-110 border border-hs-text bg-transparent'
                    : 'border border-hs-muted bg-transparent'
                  : active
                    ? level === 'accent'
                      ? 'scale-125 bg-orange-400 ring-2 ring-orange-400/40 shadow-[0_0_10px_#fb923c]'
                      : level === 'secondary'
                        ? 'scale-115 bg-amber-300 ring-2 ring-amber-300/35 shadow-[0_0_8px_#fcd34d]'
                        : 'scale-110 bg-sky-400 ring-2 ring-sky-400/35 shadow-[0_0_10px_#38bdf8]'
                    : level === 'accent'
                      ? 'bg-orange-500/55 ring-1 ring-orange-400/40'
                      : level === 'secondary'
                        ? 'bg-amber-400/45'
                        : 'bg-hs-border';
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleCycleBeatAccent(idx)}
                  title={`第 ${idx + 1} 拍：${ACCENT_LABELS[level]}（点击切换）`}
                  className={`h-3 w-3 rounded-full transition-all duration-75 hover:scale-125 ${groupGap} ${ledColor} ${
                    active ? 'hs-beat-led-pop' : ''
                  }`}
                />
              );
            })}
            {subStepsPerBeat > 1 && (
              <span
                title="细分拍脉冲指示灯"
                className={`ml-1 h-1.5 w-1.5 rounded-full transition-all duration-75 ${
                  enabled && subStep > 0
                    ? 'scale-125 bg-cyan-300 shadow-[0_0_6px_#67e8f9]'
                    : 'bg-hs-border'
                }`}
              />
            )}
          </div>

          {enabled && (
            <button
              type="button"
              onClick={onResyncBeatOne}
              title="立刻将当前拍点归零对齐第 1 拍 (Re-sync Beat 1)"
              className="inline-flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-card px-1.5 py-1 text-hs-2xs font-medium text-hs-sub hover:border-hs-accent/60 hover:text-hs-accent active:scale-95 transition duration-hs-fast"
            >
              <RotateCcw className="h-3 w-3" />
              <span>对齐1拍</span>
            </button>
          )}

          {enabled && (
            <div className="inline-flex items-center gap-1.5 rounded-hs-control border border-hs-border bg-hs-surface-1 px-2 py-0.5 font-mono text-[10px] tabular-nums">
              <span className="text-hs-sub">第 {Math.max(1, barCount)} 小节</span>
              {bluesInfo && (
                <>
                  <span className="text-slate-500">·</span>
                  <span
                    className="rounded bg-violet-500/20 px-1.5 py-0 font-bold text-violet-300"
                    title="12 小节布鲁斯进行"
                  >
                    Blues {bluesInfo.barInCycle}/12 ({bluesInfo.chord})
                  </span>
                </>
              )}
              {activeSectionInfo && (
                <>
                  <span className="text-slate-500">·</span>
                  <span
                    className={`rounded px-1.5 py-0 font-bold ${
                      activeSectionInfo.barsRemaining === 0
                        ? 'bg-hs-warn-soft text-hs-warn-fg animate-pulse'
                        : 'bg-hs-accent-soft text-hs-accent'
                    }`}
                    title={`下一段：${activeSectionInfo.nextSection.label} (${activeSectionInfo.nextSection.bpm} BPM)`}
                  >
                    {activeSectionInfo.section.label} {activeSectionInfo.barInSection}/
                    {activeSectionInfo.section.bars}
                    {activeSectionInfo.barsRemaining === 0
                      ? ` → ${activeSectionInfo.nextSection.bpm}`
                      : ''}
                  </span>
                </>
              )}
              <span className="text-hs-muted">·</span>
              <span className={goalReached ? 'font-bold text-hs-good-fg' : 'text-hs-accent'}>
                {formatPracticeSec(elapsedSec)}
                {goalReached ? ' ✓达标' : ''}
              </span>
              {(isGapMuted || isRandomMuted) && (
                <span className="rounded bg-hs-warn-soft px-1.5 py-0 text-[9px] font-bold text-hs-warn-fg">
                  {isGapMuted ? '静音盲打' : '随机掉拍'}
                </span>
              )}
            </div>
          )}
        </div>

        {/* BPM + 拍号 + 节奏型 + 音色 + 音量 + 拓展抽屉 */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-hs-control border border-hs-border bg-hs-surface-1 px-2 py-1">
            <button
              onClick={() => onChangeBpm(Math.max(40, bpm - 1))}
              className="h-6 w-6 rounded-md border border-hs-border bg-hs-surface-3 text-xs font-bold text-hs-sub hover:border-sky-400/60 active:scale-95 transition"
            >
              -
            </button>
            <input
              type="range"
              min={40}
              max={220}
              step={1}
              value={bpm}
              onChange={(e) => onChangeBpm(Number(e.target.value))}
              className="w-20 sm:w-24"
            />
            <button
              onClick={() => onChangeBpm(Math.min(220, bpm + 1))}
              className="h-6 w-6 rounded-md border border-hs-border bg-hs-surface-3 text-xs font-bold text-hs-sub hover:border-sky-400/60 active:scale-95 transition"
            >
              +
            </button>
            {editingBpm ? (
              <input
                type="number"
                min={40}
                max={220}
                autoFocus
                value={bpmDraft}
                onChange={(e) => setBpmDraft(e.target.value)}
                onBlur={commitBpmDraft}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitBpmDraft();
                  if (e.key === 'Escape') {
                    setBpmDraft(String(bpm));
                    setEditingBpm(false);
                  }
                }}
                className="w-16 rounded border border-sky-400/60 bg-hs-bg px-1 py-0.5 text-center font-mono text-xs font-bold text-hs-accent outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setBpmDraft(String(bpm));
                  setEditingBpm(true);
                }}
                title="点击直接输入 BPM（或使用 [ / ] 键 ±5）"
                className="w-16 rounded px-1 py-0.5 text-center font-mono text-xs font-bold text-hs-accent hover:bg-sky-500/10 transition"
              >
                {bpm} BPM
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeBpm(Math.max(40, Math.round(bpm / 2)))}
              title="半速 (÷2)"
              className="rounded border border-hs-border bg-hs-surface-3 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-hs-sub hover:border-sky-400/60 hover:text-hs-accent transition"
            >
              ÷2
            </button>
            <button
              type="button"
              onClick={() => onChangeBpm(Math.min(220, Math.round(bpm * 2)))}
              title="倍速 (×2)"
              className="rounded border border-hs-border bg-hs-surface-3 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-hs-sub hover:border-sky-400/60 hover:text-hs-accent transition"
            >
              ×2
            </button>
            <button
              onClick={handleTapTempo}
              title="连续点击几次可测出心仪速度"
              className={`rounded-md border px-2 py-1 text-[11px] font-semibold active:scale-95 transition ${
                tapFlash
                  ? 'border-sky-400 bg-sky-500/25 text-hs-accent shadow-[0_0_10px_rgba(56,189,248,0.45)]'
                  : 'border-hs-border bg-hs-surface-3 text-hs-sub hover:border-sky-400 hover:text-hs-accent'
              }`}
            >
              Tap
            </button>
          </div>

          <select
            value={beatsPerBar}
            onChange={(e) => onChangeBeatsPerBar(Number(e.target.value))}
            title="拍号"
            className="rounded border border-hs-border bg-hs-bg px-2 py-1 text-xs text-hs-text"
          >
            {TIME_SIGNATURES.map((ts) => (
              <option key={ts.beats} value={ts.beats}>
                {ts.label}
              </option>
            ))}
          </select>

          <select
            value={subdivision}
            onChange={(e) => onChangeSubdivision(e.target.value as MetronomeSubdivision)}
            className="rounded border border-hs-border bg-hs-bg px-2 py-1 text-xs text-hs-text"
          >
            {(Object.keys(t.subdivisions) as MetronomeSubdivision[]).map((id) => (
              <option key={id} value={id}>
                {t.subdivisions[id]}
              </option>
            ))}
          </select>

          <select
            value={sound}
            onChange={(e) => onChangeSound(e.target.value as MetronomeSound)}
            className="rounded border border-hs-border bg-hs-bg px-2 py-1 text-xs text-hs-text"
          >
            {(Object.keys(t.metroSounds) as MetronomeSound[]).map((id) => (
              <option key={id} value={id}>
                {t.soundPrefix}
                {t.metroSounds[id]}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <Volume2 className="h-3.5 w-3.5 text-hs-muted" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
              className="w-16"
              title="节拍器音量（不混入导出成品）"
            />
          </div>

          {presets &&
            presets.length > 0 &&
            onApplyPreset &&
            (() => {
              const matchedPresetId =
                presets.find(
                  (p) =>
                    p.bpm === bpm &&
                    p.beatsPerBar === beatsPerBar &&
                    p.subdivision === subdivision &&
                    (!p.sound || p.sound === sound)
                )?.id ?? '';
              return (
                <div className="flex items-center gap-1">
                  <select
                    value={matchedPresetId}
                    onChange={(e) => {
                      const found = presets.find((p) => p.id === e.target.value);
                      if (found) onApplyPreset(found);
                    }}
                    title="节奏型预设（内置 + 个人保存）"
                    className={`rounded-hs-control border px-2 py-1 text-xs transition duration-hs-fast ${
                      matchedPresetId
                        ? 'border-hs-warn/50 bg-hs-warn-soft font-semibold text-hs-warn-fg'
                        : 'border-hs-border bg-hs-surface-1 text-hs-sub'
                    }`}
                  >
                    <option value="" disabled className="bg-hs-panel text-hs-muted">
                      节奏预设 ({presets.length})
                    </option>
                    {presets.map((preset) => (
                      <option
                        key={preset.id}
                        value={preset.id}
                        className="bg-hs-panel text-slate-100"
                      >
                        {'isCustom' in preset && preset.isCustom ? '★ ' : ''}
                        {preset.name} ({preset.bpm} BPM)
                      </option>
                    ))}
                  </select>
                  {matchedPresetId &&
                    onDeleteCustomPreset &&
                    (() => {
                      const cur = presets.find((p) => p.id === matchedPresetId);
                      return cur && 'isCustom' in cur && cur.isCustom ? (
                        <button
                          type="button"
                          onClick={() => onDeleteCustomPreset(cur.id)}
                          title="删除当前个人预设"
                          className="rounded-hs-control border border-hs-danger/40 bg-hs-danger-soft p-1 text-hs-danger-fg hover:bg-hs-danger/20"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      ) : null;
                    })()}
                </div>
              );
            })()}

          {!simplified && (
            <button
              type="button"
              onClick={() => setShowTrainerDrawer((v) => !v)}
              title="展开静音稳拍、阶梯提速、切分律动与节奏教练"
              className={`inline-flex items-center gap-1 rounded-hs-control border px-2.5 py-1 text-[11px] font-medium transition duration-hs-fast ${
                showTrainerDrawer || hasAdvancedActive
                  ? 'border-hs-accent/45 bg-hs-accent-soft text-hs-accent'
                  : 'border-hs-border bg-hs-surface-1 text-hs-sub hover:border-hs-accent/60 hover:text-hs-accent'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>训练拓展</span>
              {showTrainerDrawer ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setManualCompact(true)}
            title="收拢为单行极简节拍胶囊"
            className="rounded-hs-control border border-hs-border bg-hs-surface-1 p-1 text-hs-muted hover:border-hs-accent/60 hover:text-hs-accent transition duration-hs-fast"
          >
            <Minimize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 麦克风起音抢拍/拖拍实时评测条 */}
      {rhythmCoachEnabled && enabled && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-hs-control border border-hs-good/35 bg-hs-surface-1 px-3 py-1.5 text-[11px]">
          <div className="flex items-center gap-2">
            <Activity className="h-3.5 w-3.5 text-hs-good-fg" />
            <span className="font-semibold text-hs-good-fg">节奏教练</span>
            <span className="text-hs-muted">
              {rhythmCoachStats.lastOffsetMs === null
                ? '等待麦克风起音...'
                : Math.abs(rhythmCoachStats.lastOffsetMs) <= 25
                  ? `精准 (${rhythmCoachStats.lastOffsetMs > 0 ? '+' : ''}${rhythmCoachStats.lastOffsetMs}ms)`
                  : rhythmCoachStats.lastOffsetMs < 0
                    ? `偏早抢拍 (${rhythmCoachStats.lastOffsetMs}ms)`
                    : `偏晚拖拍 (+${rhythmCoachStats.lastOffsetMs}ms)`}
            </span>
          </div>
          <div className="relative h-2 w-40 rounded-full bg-hs-panel border border-hs-border">
            <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-emerald-400/60" />
            {rhythmCoachStats.lastOffsetMs !== null && (
              <div
                className={`absolute top-0 bottom-0 w-2 -translate-x-1/2 rounded-full transition-all duration-100 ${
                  Math.abs(rhythmCoachStats.lastOffsetMs) <= 25 ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
                style={{
                  left: `${Math.max(6, Math.min(94, 50 + (rhythmCoachStats.lastOffsetMs / 80) * 44))}%`,
                }}
              />
            )}
          </div>
          <div className="flex items-center gap-3">
            {rhythmCoachStats.recentOffsets.length > 0 && (
              <div
                className="flex items-center gap-0.5 rounded border border-white/[0.05] bg-hs-panel px-1.5 py-0.5"
                title="最近 8 拍偏差柱状图（上偏早 / 下偏晚）"
              >
                {rhythmCoachStats.recentOffsets.map((off, i) => {
                  const pct = Math.min(100, Math.max(15, (Math.abs(off) / 60) * 100));
                  const ok = Math.abs(off) <= 25;
                  return (
                    <div key={i} className="relative flex h-4 w-1.5 items-center justify-center">
                      <div className="absolute inset-x-0 top-1/2 h-[1px] bg-white/15" />
                      <div
                        className={`w-1 rounded-sm ${
                          ok ? 'bg-emerald-400' : off < 0 ? 'bg-sky-400' : 'bg-amber-400'
                        }`}
                        style={{
                          height: `${pct * 0.45}%`,
                          transform: off < 0 ? 'translateY(-50%)' : 'translateY(50%)',
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            )}
            <span className="font-mono text-hs-sub tabular-nums">
              稳拍:{' '}
              <strong className="text-hs-good-fg">
                {rhythmCoachStats.hitCount > 0
                  ? `${Math.round((rhythmCoachStats.onTimeCount / rhythmCoachStats.hitCount) * 100)}%`
                  : '--'}
              </strong>
              {avgOffsetMs !== null && (
                <span className="ml-1.5 text-hs-muted">
                  (均 {avgOffsetMs > 0 ? `+${avgOffsetMs}` : avgOffsetMs}ms)
                </span>
              )}
            </span>
          </div>
        </div>
      )}

      {/* 计时达标练后小结条 */}
      {enabled && goalReached && !summaryDismissed && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] text-emerald-200">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
            <span>
              <strong>训练目标达成！</strong> 累计 {Math.max(1, barCount)} 小节 · 用时{' '}
              {formatPracticeSec(elapsedSec)} · 速度 {sessionStartBpmRef.current}→
              {sessionPeakBpmRef.current} BPM
              {rhythmCoachStats.hitCount > 0
                ? ` · 稳拍率 ${Math.round((rhythmCoachStats.onTimeCount / rhythmCoachStats.hitCount) * 100)}% (均 ${
                    avgOffsetMs !== null && avgOffsetMs > 0 ? `+${avgOffsetMs}` : avgOffsetMs ?? 0
                  }ms)`
                : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSummaryDismissed(true)}
            className="rounded border border-emerald-500/40 px-2 py-0.5 text-[10px] hover:bg-emerald-500/20"
          >
            收起
          </button>
        </div>
      )}

      {visualPendulum && (
        <div
          className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-1.5 transition-all duration-75 ${
            enabled && currentBeat === 0 && subStep === 0 && !isGapMuted && !isRandomMuted
              ? 'border-orange-400/60 bg-orange-500/15'
              : enabled && subStep === 0 && !isGapMuted && !isRandomMuted
                ? 'border-sky-400/40 bg-sky-500/10'
                : 'border-hs-border bg-hs-surface-1'
          }`}
        >
          <span className="text-[10px] font-semibold uppercase tracking-wider text-hs-muted">
            视觉节拍摆
          </span>
          <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-hs-panel border border-hs-border">
            <div
              className={`absolute top-0.5 bottom-0.5 w-8 -translate-x-1/2 rounded-full transition-all ${
                enabled && currentBeat === 0
                  ? 'bg-orange-400 shadow-[0_0_12px_#fb923c]'
                  : 'bg-sky-400 shadow-[0_0_10px_#38bdf8]'
              }`}
              style={{
                left: !enabled
                  ? '50%'
                  : currentBeat % 2 === 0
                    ? '12%'
                    : '88%',
                transitionDuration: `${Math.max(80, Math.round((60 / Math.max(40, bpm)) * 850))}ms`,
              }}
            />
          </div>
          <span className="w-12 text-right font-mono text-xs font-bold text-hs-text">
            {enabled ? `${Math.max(0, currentBeat) + 1}/${beatsPerBar}` : '--'}
          </span>
        </div>
      )}

      {!simplified && showTrainerDrawer && (
        <MetronomeProDrawer
          bpm={bpm}
          beatsPerBar={beatsPerBar}
          subdivision={subdivision}
          pan={pan}
          todayBars={todayBars}
          enabled={enabled}
          gapPlayBars={gapPlayBars}
          gapMuteBars={gapMuteBars}
          randomDropRate={randomDropRate}
          swingRatio={swingRatio}
          subVolumeRatio={subVolumeRatio}
          trainer={trainer}
          groovePattern={groovePattern}
          polyrhythm={polyrhythm}
          activeGrooveMask={activeGrooveMask}
          currentStep16={currentStep16}
          rhythmCoachEnabled={rhythmCoachEnabled}
          followBackingPlay={followBackingPlay}
          abLockEnabled={abLockEnabled}
          beat1OffsetMs={beat1OffsetMs}
          sectionMapEnabled={sectionMapEnabled}
          sectionMap={sectionMap}
          activeSectionIndex={activeSectionInfo?.index}
          hasBackingTrack={hasBackingTrack}
          blues12Bar={blues12Bar}
          visualPendulum={visualPendulum}
          goalMinutes={goalMinutes}
          countInEnabled={countInEnabled}
          tempoRate={tempoRate}
          onSetBackbeat24={handleSetBackbeat24}
          onSaveCustomPreset={onSaveCustomPreset}
          onApplyRoutine={onApplyRoutine}
          onResetPrefs={onResetPrefs}
          onChangeGroovePattern={onChangeGroovePattern}
          onChangeCustomGrooveMask={onChangeCustomGrooveMask}
          onChangePolyrhythm={onChangePolyrhythm}
          onChangeSwingRatio={onChangeSwingRatio}
          onChangeSubVolumeRatio={onChangeSubVolumeRatio}
          onToggleBlues12Bar={onToggleBlues12Bar}
          onChangeGapConfig={onChangeGapConfig}
          onChangeRandomDropRate={onChangeRandomDropRate}
          onChangeTrainer={onChangeTrainer}
          onChangeGoalMinutes={onChangeGoalMinutes}
          onToggleSectionMap={onToggleSectionMap}
          onChangeSectionMap={onChangeSectionMap}
          onToggleRhythmCoach={onToggleRhythmCoach}
          onToggleVisualPendulum={onToggleVisualPendulum}
          onToggleCountIn={onToggleCountIn}
          onDetectBackingBpm={onDetectBackingBpm}
          onToggleFollowBackingPlay={onToggleFollowBackingPlay}
          onToggleAbLock={onToggleAbLock}
          onChangeBeat1OffsetMs={onChangeBeat1OffsetMs}
          onNudgeMs={onNudgeMs}
          onSyncTempoRate={onSyncTempoRate}
          onBroadcastTempoSync={onBroadcastTempoSync}
          onChangePan={onChangePan}
        />
      )}
    </section>
  );
};
