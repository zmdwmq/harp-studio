import React from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Eye,
  Link2,
  Minimize2,
  Maximize2,
  Play,
  Plus,
  RotateCcw,
  Send,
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
import {
  CustomMetronomePreset,
  MetronomeSectionItem,
  PRACTICE_ROUTINES,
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
  const [drawerTab, setDrawerTab] = React.useState<'groove' | 'trainer' | 'sync'>('groove');
  const [elapsedSec, setElapsedSec] = React.useState(0);
  const [editingBpm, setEditingBpm] = React.useState(false);
  const [bpmDraft, setBpmDraft] = React.useState(String(bpm));
  const [savingPreset, setSavingPreset] = React.useState(false);
  const [presetNameDraft, setPresetNameDraft] = React.useState('');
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
      <section className="relative shrink-0 overflow-hidden rounded-xl border border-[#283042] bg-[#141821] px-3.5 py-2 shadow-lg">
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
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                {t.metronome}
              </span>
            </div>

            <button
              onClick={onToggle}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition active:scale-95 ${
                enabled
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/45 shadow-[0_0_10px_rgba(16,185,129,0.25)]'
                  : 'bg-[#1b202c] text-slate-300 border border-[#283042] hover:border-sky-400/60'
              }`}
            >
              {enabled ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
              <span>{enabled ? t.stopShort : t.start}</span>
            </button>

            <div
              className="flex items-center gap-1.5 rounded-lg border border-white/[0.05] bg-[#090c12] px-2 py-1 shadow-inner"
              title="点击每颗指示灯可切换强弱拍"
            >
              {Array.from({ length: beatsPerBar }, (_, idx) => {
                const active = enabled && currentBeat === idx && subStep === 0;
                const level = beatPattern[idx] ?? (idx === 0 ? 'accent' : 'normal');
                const groupGap = isCompound3 && idx > 0 && idx % 3 === 0 ? 'ml-1' : '';
                const ledColor =
                  level === 'mute'
                    ? active
                      ? 'scale-110 border border-slate-400 bg-transparent'
                      : 'border border-slate-600/80 bg-transparent'
                    : active
                      ? level === 'accent'
                        ? 'scale-125 bg-orange-400 ring-2 ring-orange-400/40 shadow-[0_0_10px_#fb923c]'
                        : level === 'secondary'
                          ? 'scale-115 bg-amber-300 ring-2 ring-amber-300/35 shadow-[0_0_8px_#fcd34d]'
                          : 'scale-110 bg-sky-400 ring-2 ring-sky-400/35 shadow-[0_0_10px_#38bdf8]'
                      : level === 'accent'
                        ? 'bg-orange-500/50 ring-1 ring-orange-400/30'
                        : level === 'secondary'
                          ? 'bg-amber-400/35'
                          : 'bg-slate-700/80';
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

            <div className="flex items-center gap-1 rounded-lg border border-white/[0.05] bg-[#0b0e15] px-1.5 py-0.5">
              <button
                type="button"
                onClick={() => onChangeBpm(Math.max(40, bpm - 1))}
                className="h-5 w-5 rounded border border-[#283042] bg-[#1b202c] text-[11px] font-bold text-slate-300 hover:border-sky-400/60"
              >
                -
              </button>
              <span className="px-1 font-mono text-xs font-bold text-sky-300">{bpm} BPM</span>
              <button
                type="button"
                onClick={() => onChangeBpm(Math.min(220, bpm + 1))}
                className="h-5 w-5 rounded border border-[#283042] bg-[#1b202c] text-[11px] font-bold text-slate-300 hover:border-sky-400/60"
              >
                +
              </button>
              <button
                type="button"
                onClick={handleTapTempo}
                className={`ml-0.5 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                  tapFlash
                    ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                    : 'border-[#283042] bg-[#1b202c] text-slate-300 hover:border-sky-400 hover:text-sky-300'
                }`}
              >
                Tap
              </button>
            </div>

            <span className="rounded-md border border-white/[0.06] bg-[#0c0e14] px-2 py-0.5 text-[11px] text-slate-400">
              {sigLabel} · {t.metroSounds[sound]}
            </span>

            {enabled && (
              <span className="rounded-md border border-white/[0.06] bg-[#0c0e14] px-2 py-0.5 font-mono text-[10px] text-slate-300">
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
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-amber-500/20 text-amber-300'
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
              <div className="relative h-2 w-24 overflow-hidden rounded-full bg-[#090c12] border border-white/[0.06]">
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
              className="inline-flex items-center gap-1 rounded-md border border-[#283042] bg-[#0c0e14] px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-sky-400/60 hover:text-sky-300 transition"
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
    <section className="relative shrink-0 overflow-hidden rounded-xl border border-[#283042] bg-[#141821] px-4 py-2.5 shadow-lg space-y-2.5">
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
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t.metronome}
            </span>
          </div>

          <button
            onClick={onToggle}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition active:scale-95 ${
              enabled
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/45 shadow-[0_0_12px_rgba(16,185,129,0.28)]'
                : 'bg-[#1b202c] text-slate-300 border border-[#283042] hover:border-sky-400/60'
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
            className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/[0.05] bg-[#090c12] px-2.5 py-1.5 shadow-inner"
            title="点击每颗指示灯可切换：强拍 → 次强拍 → 普通拍 → 静音拍"
          >
            {Array.from({ length: beatsPerBar }, (_, idx) => {
              const active = enabled && currentBeat === idx && subStep === 0;
              const level = beatPattern[idx] ?? (idx === 0 ? 'accent' : 'normal');
              const groupGap = isCompound3 && idx > 0 && idx % 3 === 0 ? 'ml-1.5' : '';
              const ledColor =
                level === 'mute'
                  ? active
                    ? 'scale-110 border border-slate-400 bg-transparent'
                    : 'border border-slate-600/80 bg-transparent'
                  : active
                    ? level === 'accent'
                      ? 'scale-125 bg-orange-400 ring-2 ring-orange-400/40 shadow-[0_0_10px_#fb923c]'
                      : level === 'secondary'
                        ? 'scale-115 bg-amber-300 ring-2 ring-amber-300/35 shadow-[0_0_8px_#fcd34d]'
                        : 'scale-110 bg-sky-400 ring-2 ring-sky-400/35 shadow-[0_0_10px_#38bdf8]'
                    : level === 'accent'
                      ? 'bg-orange-500/45 ring-1 ring-orange-400/30'
                      : level === 'secondary'
                        ? 'bg-amber-400/35'
                        : 'bg-slate-700/80';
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
                    : 'bg-slate-700/70'
                }`}
              />
            )}
          </div>

          {enabled && (
            <button
              type="button"
              onClick={onResyncBeatOne}
              title="立刻将当前拍点归零对齐第 1 拍 (Re-sync Beat 1)"
              className="inline-flex items-center gap-1 rounded-md border border-[#283042] bg-[#1b202c] px-1.5 py-1 text-[10px] font-medium text-slate-300 hover:border-sky-400/60 hover:text-sky-300 active:scale-95 transition"
            >
              <RotateCcw className="h-3 w-3" />
              <span>对齐1拍</span>
            </button>
          )}

          {enabled && (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.06] bg-[#0c0e14] px-2 py-0.5 font-mono text-[10px]">
              <span className="text-slate-300">第 {Math.max(1, barCount)} 小节</span>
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
                        ? 'bg-amber-500/25 text-amber-300 animate-pulse'
                        : 'bg-teal-500/20 text-teal-300'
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
              <span className="text-slate-500">·</span>
              <span className={goalReached ? 'font-bold text-emerald-400' : 'text-sky-300'}>
                {formatPracticeSec(elapsedSec)}
                {goalReached ? ' ✓达标' : ''}
              </span>
              {(isGapMuted || isRandomMuted) && (
                <span className="rounded bg-amber-500/20 px-1.5 py-0 text-[9px] font-bold text-amber-300">
                  {isGapMuted ? '静音盲打' : '随机掉拍'}
                </span>
              )}
            </div>
          )}
        </div>

        {/* BPM + 拍号 + 节奏型 + 音色 + 音量 + 拓展抽屉 */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-white/[0.05] bg-[#0b0e15]/90 px-2 py-1">
            <button
              onClick={() => onChangeBpm(Math.max(40, bpm - 1))}
              className="h-6 w-6 rounded-md border border-[#283042] bg-[#1b202c] text-xs font-bold text-slate-300 hover:border-sky-400/60 active:scale-95 transition"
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
              className="h-6 w-6 rounded-md border border-[#283042] bg-[#1b202c] text-xs font-bold text-slate-300 hover:border-sky-400/60 active:scale-95 transition"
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
                className="w-16 rounded border border-sky-400/60 bg-[#0c0e14] px-1 py-0.5 text-center font-mono text-xs font-bold text-sky-300 outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setBpmDraft(String(bpm));
                  setEditingBpm(true);
                }}
                title="点击直接输入 BPM（或使用 [ / ] 键 ±5）"
                className="w-16 rounded px-1 py-0.5 text-center font-mono text-xs font-bold text-sky-300 hover:bg-sky-500/10 transition"
              >
                {bpm} BPM
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeBpm(Math.max(40, Math.round(bpm / 2)))}
              title="半速 (÷2)"
              className="rounded border border-[#283042] bg-[#1b202c] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300 hover:border-sky-400/60 hover:text-sky-300 transition"
            >
              ÷2
            </button>
            <button
              type="button"
              onClick={() => onChangeBpm(Math.min(220, Math.round(bpm * 2)))}
              title="倍速 (×2)"
              className="rounded border border-[#283042] bg-[#1b202c] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300 hover:border-sky-400/60 hover:text-sky-300 transition"
            >
              ×2
            </button>
            <button
              onClick={handleTapTempo}
              title="连续点击几次可测出心仪速度"
              className={`rounded-md border px-2 py-1 text-[11px] font-semibold active:scale-95 transition ${
                tapFlash
                  ? 'border-sky-400 bg-sky-500/25 text-sky-200 shadow-[0_0_10px_rgba(56,189,248,0.45)]'
                  : 'border-[#283042] bg-[#1b202c] text-slate-300 hover:border-sky-400 hover:text-sky-300'
              }`}
            >
              Tap
            </button>
          </div>

          <select
            value={beatsPerBar}
            onChange={(e) => onChangeBeatsPerBar(Number(e.target.value))}
            title="拍号"
            className="rounded border border-[#283042] bg-[#0c0e14] px-2 py-1 text-xs text-slate-200"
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
            className="rounded border border-[#283042] bg-[#0c0e14] px-2 py-1 text-xs text-slate-200"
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
            className="rounded border border-[#283042] bg-[#0c0e14] px-2 py-1 text-xs text-slate-200"
          >
            {(Object.keys(t.metroSounds) as MetronomeSound[]).map((id) => (
              <option key={id} value={id}>
                {t.soundPrefix}
                {t.metroSounds[id]}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <Volume2 className="h-3.5 w-3.5 text-slate-400" />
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
                    className={`rounded border px-2 py-1 text-xs transition ${
                      matchedPresetId
                        ? 'border-amber-500/50 bg-amber-500/10 font-semibold text-amber-300'
                        : 'border-[#283042] bg-[#0c0e14] text-amber-300'
                    }`}
                  >
                    <option value="" disabled className="bg-[#141821] text-slate-400">
                      节奏预设 ({presets.length})
                    </option>
                    {presets.map((preset) => (
                      <option
                        key={preset.id}
                        value={preset.id}
                        className="bg-[#141821] text-slate-100"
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
                          className="rounded border border-rose-500/40 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      ) : null;
                    })()}
                </div>
              );
            })()}

          <button
            type="button"
            onClick={() => setShowTrainerDrawer((v) => !v)}
            title="展开静音稳拍、阶梯提速、切分律动与节奏教练"
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
              showTrainerDrawer || hasAdvancedActive
                ? 'border-teal-400/50 bg-teal-500/15 text-teal-300'
                : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-sky-400/60 hover:text-sky-300'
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

          <button
            type="button"
            onClick={() => setManualCompact(true)}
            title="收拢为单行极简节拍胶囊"
            className="rounded-lg border border-[#283042] bg-[#0c0e14] p-1 text-slate-400 hover:border-sky-400/60 hover:text-sky-300 transition"
          >
            <Minimize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 麦克风起音抢拍/拖拍实时评测条 */}
      {rhythmCoachEnabled && enabled && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/25 bg-[#0b0e15] px-3 py-1.5 text-[11px]">
          <div className="flex items-center gap-2">
            <Activity className="h-3.5 w-3.5 text-emerald-400" />
            <span className="font-semibold text-emerald-300">节奏教练</span>
            <span className="text-slate-400">
              {rhythmCoachStats.lastOffsetMs === null
                ? '等待麦克风起音...'
                : Math.abs(rhythmCoachStats.lastOffsetMs) <= 25
                  ? `精准 (${rhythmCoachStats.lastOffsetMs > 0 ? '+' : ''}${rhythmCoachStats.lastOffsetMs}ms)`
                  : rhythmCoachStats.lastOffsetMs < 0
                    ? `偏早抢拍 (${rhythmCoachStats.lastOffsetMs}ms)`
                    : `偏晚拖拍 (+${rhythmCoachStats.lastOffsetMs}ms)`}
            </span>
          </div>
          <div className="relative h-2 w-40 rounded-full bg-[#141821] border border-white/[0.06]">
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
                className="flex items-center gap-0.5 rounded border border-white/[0.05] bg-[#141821] px-1.5 py-0.5"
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
            <span className="font-mono text-slate-300">
              稳拍:{' '}
              <strong className="text-emerald-300">
                {rhythmCoachStats.hitCount > 0
                  ? `${Math.round((rhythmCoachStats.onTimeCount / rhythmCoachStats.hitCount) * 100)}%`
                  : '--'}
              </strong>
              {avgOffsetMs !== null && (
                <span className="ml-1.5 text-slate-400">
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
                : 'border-[#283042] bg-[#0b0e15]'
          }`}
        >
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            视觉节拍摆
          </span>
          <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-[#141821] border border-white/[0.06]">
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
          <span className="w-12 text-right font-mono text-xs font-bold text-slate-200">
            {enabled ? `${Math.max(0, currentBeat) + 1}/${beatsPerBar}` : '--'}
          </span>
        </div>
      )}

      {showTrainerDrawer && (
        <div className="hs-fade-in space-y-2 rounded-lg border border-[#283042] bg-[#0b0e15]/95 px-3 py-2 text-[11px]">
          {/* 分区导航标签 */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-1.5">
            <div className="flex items-center gap-1.5">
              {(
                [
                  {
                    id: 'groove',
                    label: '律动与音型',
                    active: groovePattern !== 'none' || polyrhythm !== 'off' || blues12Bar,
                  },
                  {
                    id: 'trainer',
                    label: '稳拍与编排',
                    active:
                      (gapPlayBars > 0 && gapMuteBars > 0) ||
                      randomDropRate > 0 ||
                      trainer.enabled ||
                      sectionMapEnabled ||
                      goalMinutes > 0,
                  },
                  {
                    id: 'sync',
                    label: '伴奏与教练',
                    active: rhythmCoachEnabled || followBackingPlay || abLockEnabled || visualPendulum,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDrawerTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                    drawerTab === tab.id
                      ? 'border border-sky-400/50 bg-sky-500/15 text-sky-200'
                      : 'border border-transparent bg-[#141821] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.active && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {todayBars > 0 && (
                <span className="rounded bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-slate-400">
                  今日累计 {todayBars} 小节
                </span>
              )}
              {onSaveCustomPreset &&
              (savingPreset ? (
                <div className="flex items-center gap-1 rounded-md border border-amber-500/40 bg-[#141821] px-2 py-0.5">
                  <input
                    type="text"
                    placeholder="预设名..."
                    value={presetNameDraft}
                    onChange={(e) => setPresetNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && presetNameDraft.trim()) {
                        onSaveCustomPreset(presetNameDraft);
                        setPresetNameDraft('');
                        setSavingPreset(false);
                      }
                      if (e.key === 'Escape') setSavingPreset(false);
                    }}
                    autoFocus
                    className="w-24 bg-transparent text-amber-200 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (presetNameDraft.trim()) {
                        onSaveCustomPreset(presetNameDraft);
                        setPresetNameDraft('');
                      }
                      setSavingPreset(false);
                    }}
                    className="font-semibold text-amber-300 hover:text-amber-200"
                  >
                    保存
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSavingPreset(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-amber-300 hover:bg-amber-500/20"
                >
                  <Plus className="h-3 w-3" />
                  <span>存为个人预设</span>
                </button>
              ))}
              <button
                type="button"
                onClick={onResetPrefs}
                title="恢复节拍器默认设置"
                className="rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5 text-[10px] text-slate-400 hover:border-rose-400/50 hover:text-rose-300"
              >
                重置
              </button>
            </div>
          </div>

          {drawerTab === 'groove' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {beatsPerBar === 4 && (
                  <button
                    type="button"
                    onClick={handleSetBackbeat24}
                    title="把重音放到 2、4 拍，配合架子鼓音色练布鲁斯/爵士反拍律动"
                    className="rounded-md border border-orange-500/40 bg-orange-500/10 px-2 py-0.5 font-medium text-orange-300 hover:bg-orange-500/20"
                  >
                    2/4 反拍重音
                  </button>
                )}

                <div className="flex items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
                  <span className="text-slate-400">切分/步进:</span>
                  <select
                    value={groovePattern}
                    onChange={(e) => onChangeGroovePattern(e.target.value as MetronomeGroovePattern)}
                    className="bg-transparent text-amber-300 outline-none"
                  >
                    <option value="none" className="bg-[#141821]">
                      标准等分
                    </option>
                    <option value="train_beat" className="bg-[#141821]">
                      火车节奏 (Train)
                    </option>
                    <option value="bo_diddley" className="bg-[#141821]">
                      Bo Diddley 切分
                    </option>
                    <option value="clave_3_2" className="bg-[#141821]">
                      3-2 Son Clave
                    </option>
                    <option value="bossa_nova" className="bg-[#141821]">
                      Bossa Nova
                    </option>
                    <option value="custom" className="bg-[#141821]">
                      自定义 16 步
                    </option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
                  <span className="text-slate-400">复合节奏:</span>
                  <select
                    value={polyrhythm}
                    onChange={(e) => onChangePolyrhythm(e.target.value as MetronomePolyrhythm)}
                    className="bg-transparent text-cyan-300 outline-none"
                  >
                    <option value="off" className="bg-[#141821]">
                      关闭
                    </option>
                    <option value="3:2" className="bg-[#141821]">
                      3 对 2
                    </option>
                    <option value="4:3" className="bg-[#141821]">
                      4 对 3
                    </option>
                  </select>
                </div>

                {subdivision === 'swing' && groovePattern === 'none' && (
                  <div className="flex items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
                    <span className="text-slate-400">Swing 摇摆度:</span>
                    <input
                      type="range"
                      min={0.5}
                      max={0.75}
                      step={0.01}
                      value={swingRatio}
                      onChange={(e) => onChangeSwingRatio(Number(e.target.value))}
                      className="w-16"
                    />
                    <span className="w-9 font-mono text-amber-300">{Math.round(swingRatio * 100)}%</span>
                  </div>
                )}

                {subdivision !== 'quarter' && groovePattern === 'none' && (
                  <div className="flex items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
                    <span className="text-slate-400">细分音量:</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={subVolumeRatio}
                      onChange={(e) => onChangeSubVolumeRatio(Number(e.target.value))}
                      className="w-14"
                    />
                    <span className="w-8 font-mono text-cyan-300">{Math.round(subVolumeRatio * 100)}%</span>
                  </div>
                )}

                <label className="inline-flex items-center gap-1 text-violet-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={blues12Bar}
                    onChange={onToggleBlues12Bar}
                    className="rounded"
                  />
                  12小节Blues进行
                </label>
              </div>

              {/* 16 步切分步进实时网格（支持点击直接自定义强拍/普通/休止） */}
              {activeGrooveMask && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-white/[0.06] bg-[#141821]/80 px-2.5 py-1.5">
                  <span className="mr-1 text-[10px] font-semibold text-slate-400">
                    16 步格{groovePattern === 'custom' ? ' (点击编辑)' : ' (点击切换自定义)'}:
                  </span>
                  {activeGrooveMask.map((lvl, stepIdx) => {
                    const isPlayingStep = currentStep16 === stepIdx;
                    const groupGap = stepIdx > 0 && stepIdx % 4 === 0 ? 'ml-1.5' : '';
                    return (
                      <button
                        key={stepIdx}
                        type="button"
                        onClick={() => {
                          const nextMask = [...activeGrooveMask];
                          nextMask[stepIdx] = (lvl + 1) % 3;
                          onChangeCustomGrooveMask(nextMask);
                        }}
                        title={`第 ${stepIdx + 1} 步：${lvl === 2 ? '强拍' : lvl === 1 ? '普通' : '休止'}（点击切换）`}
                        className={`h-5 w-4 rounded text-[9px] font-mono font-bold transition ${groupGap} ${
                          isPlayingStep ? 'ring-2 ring-white scale-110 ' : ''
                        }${
                          lvl === 2
                            ? 'bg-orange-500/80 text-white'
                            : lvl === 1
                              ? 'bg-sky-500/60 text-sky-100'
                              : 'border border-[#283042] bg-[#0b0e15] text-slate-600'
                        }`}
                      >
                        {stepIdx % 4 === 0 ? Math.floor(stepIdx / 4) + 1 : '·'}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {drawerTab === 'trainer' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
                  <span className="text-slate-400">静音稳拍:</span>
                  <select
                    value={`${gapPlayBars}:${gapMuteBars}`}
                    onChange={(e) => {
                      const [p, m] = e.target.value.split(':').map(Number);
                      onChangeGapConfig(p || 0, m || 0);
                    }}
                    className="bg-transparent text-amber-300 outline-none"
                  >
                    <option value="0:0" className="bg-[#141821]">
                      关闭
                    </option>
                    <option value="3:1" className="bg-[#141821]">
                      响3停1小节
                    </option>
                    <option value="2:1" className="bg-[#141821]">
                      响2停1小节
                    </option>
                    <option value="2:2" className="bg-[#141821]">
                      响2停2小节
                    </option>
                    <option value="1:1" className="bg-[#141821]">
                      响1停1小节
                    </option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
                  <span className="text-slate-400">随机掉拍:</span>
                  <select
                    value={randomDropRate}
                    onChange={(e) => onChangeRandomDropRate(Number(e.target.value))}
                    className="bg-transparent text-amber-300 outline-none"
                  >
                    <option value={0} className="bg-[#141821]">
                      关闭
                    </option>
                    <option value={0.15} className="bg-[#141821]">
                      轻度 (15%)
                    </option>
                    <option value={0.3} className="bg-[#141821]">
                      中度 (30%)
                    </option>
                    <option value={0.45} className="bg-[#141821]">
                      高阶 (45%)
                    </option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
                  <label className="inline-flex items-center gap-1 text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={trainer.enabled}
                      onChange={(e) => onChangeTrainer({ enabled: e.target.checked })}
                      className="rounded"
                    />
                    阶梯提速
                  </label>
                  <select
                    value={trainer.mode ?? 'up'}
                    onChange={(e) => onChangeTrainer({ mode: e.target.value as 'up' | 'pyramid' })}
                    className="bg-transparent text-amber-300 outline-none"
                  >
                    <option value="up" className="bg-[#141821]">
                      单向升
                    </option>
                    <option value="pyramid" className="bg-[#141821]">
                      金字塔往返
                    </option>
                  </select>
                  <span className="text-slate-500">每</span>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={trainer.everyBars}
                    onChange={(e) =>
                      onChangeTrainer({ everyBars: Math.max(1, Math.min(16, Number(e.target.value) || 4)) })
                    }
                    className="w-8 bg-transparent text-center font-mono text-sky-300 outline-none"
                  />
                  <span className="text-slate-500">小节 ±</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={trainer.stepBpm}
                    onChange={(e) =>
                      onChangeTrainer({ stepBpm: Math.max(1, Math.min(20, Number(e.target.value) || 5)) })
                    }
                    className="w-8 bg-transparent text-center font-mono text-sky-300 outline-none"
                  />
                  <span className="text-slate-500">至</span>
                  <input
                    type="number"
                    min={40}
                    max={220}
                    value={trainer.targetBpm}
                    onChange={(e) =>
                      onChangeTrainer({
                        targetBpm: Math.max(40, Math.min(220, Number(e.target.value) || 140)),
                      })
                    }
                    className="w-10 bg-transparent text-center font-mono text-emerald-300 outline-none"
                  />
                  <span className="text-slate-500">BPM</span>
                </div>

                {onApplyRoutine && (
                  <div className="flex items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
                    <span className="text-slate-400">训练编排:</span>
                    <select
                      value=""
                      onChange={(e) => {
                        const found = PRACTICE_ROUTINES.find((r) => r.id === e.target.value);
                        if (found) onApplyRoutine(found);
                      }}
                      className="bg-transparent text-emerald-300 outline-none"
                    >
                      <option value="" disabled className="bg-[#141821]">
                        一键套用...
                      </option>
                      {PRACTICE_ROUTINES.map((r) => (
                        <option key={r.id} value={r.id} className="bg-[#141821]">
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center gap-1 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
                  <span className="text-slate-400">计时提醒:</span>
                  <select
                    value={goalMinutes}
                    onChange={(e) => onChangeGoalMinutes(Number(e.target.value))}
                    className="bg-transparent text-emerald-300 outline-none"
                  >
                    <option value={0} className="bg-[#141821]">
                      不限
                    </option>
                    <option value={3} className="bg-[#141821]">
                      3 分钟
                    </option>
                    <option value={5} className="bg-[#141821]">
                      5 分钟
                    </option>
                    <option value={10} className="bg-[#141821]">
                      10 分钟
                    </option>
                  </select>
                </div>

                <label className="inline-flex items-center gap-1 text-teal-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sectionMapEnabled}
                    onChange={onToggleSectionMap}
                    className="rounded"
                  />
                  <span>多段曲式速度表</span>
                </label>
              </div>

              {/* 多段曲式小节编排表 */}
              {sectionMapEnabled && (
                <div className="flex flex-wrap items-center gap-2 rounded-md border border-teal-500/25 bg-[#141821]/80 px-2.5 py-1.5">
                  {sectionMap.map((sec, idx) => (
                    <div
                      key={sec.id}
                      className={`flex items-center gap-1 rounded border px-1.5 py-0.5 ${
                        activeSectionInfo?.index === idx
                          ? 'border-teal-400/60 bg-teal-500/15'
                          : 'border-[#283042] bg-[#0b0e15]'
                      }`}
                    >
                      <input
                        type="text"
                        value={sec.label}
                        onChange={(e) => {
                          const next = [...sectionMap];
                          next[idx] = { ...sec, label: e.target.value };
                          onChangeSectionMap(next);
                        }}
                        className="w-16 bg-transparent text-slate-200 outline-none"
                      />
                      <input
                        type="number"
                        min={1}
                        max={32}
                        value={sec.bars}
                        onChange={(e) => {
                          const next = [...sectionMap];
                          next[idx] = { ...sec, bars: Math.max(1, Math.min(32, Number(e.target.value) || 4)) };
                          onChangeSectionMap(next);
                        }}
                        className="w-8 bg-transparent text-center font-mono text-amber-300 outline-none"
                      />
                      <span className="text-slate-500">小节 @</span>
                      <input
                        type="number"
                        min={40}
                        max={220}
                        value={sec.bpm}
                        onChange={(e) => {
                          const next = [...sectionMap];
                          next[idx] = { ...sec, bpm: Math.max(40, Math.min(220, Number(e.target.value) || 90)) };
                          onChangeSectionMap(next);
                        }}
                        className="w-10 bg-transparent text-center font-mono text-sky-300 outline-none"
                      />
                      <span className="text-slate-500">BPM</span>
                      <select
                        value={sec.beatsPerBar ?? 4}
                        onChange={(e) => {
                          const next = [...sectionMap];
                          next[idx] = { ...sec, beatsPerBar: Number(e.target.value) };
                          onChangeSectionMap(next);
                        }}
                        className="bg-transparent text-[10px] text-slate-300 outline-none"
                        title="本段拍号"
                      >
                        <option value={4} className="bg-[#141821]">4/4</option>
                        <option value={3} className="bg-[#141821]">3/4</option>
                        <option value={2} className="bg-[#141821]">2/4</option>
                        <option value={6} className="bg-[#141821]">6/8</option>
                        <option value={5} className="bg-[#141821]">5/4</option>
                        <option value={7} className="bg-[#141821]">7/8</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...sectionMap];
                          next[idx] = { ...sec, muted: !sec.muted };
                          onChangeSectionMap(next);
                        }}
                        className={`rounded px-1 text-[10px] ${
                          sec.muted
                            ? 'bg-amber-500/25 text-amber-300'
                            : 'text-slate-500 hover:text-slate-300'
                        }`}
                        title="切换本段是否静音盲打"
                      >
                        {sec.muted ? '静音' : '响'}
                      </button>
                      {sectionMap.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onChangeSectionMap(sectionMap.filter((_, j) => j !== idx))}
                          className="ml-0.5 text-rose-400 hover:text-rose-300"
                          title="删除分段"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                  {sectionMap.length < 4 && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangeSectionMap([
                          ...sectionMap,
                          {
                            id: `sec_${Date.now()}`,
                            label: `段落 ${sectionMap.length + 1}`,
                            bars: 4,
                            bpm,
                            beatsPerBar,
                          },
                        ])
                      }
                      className="rounded border border-teal-500/40 bg-teal-500/10 px-2 py-0.5 text-teal-300 hover:bg-teal-500/20"
                    >
                      + 新增段落
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {drawerTab === 'sync' && (
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-1 text-emerald-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rhythmCoachEnabled}
                  onChange={onToggleRhythmCoach}
                  className="rounded"
                />
                <Activity className="h-3 w-3" />
                <span>抢拍/拖拍教练</span>
              </label>

              <label className="inline-flex items-center gap-1 text-sky-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={visualPendulum}
                  onChange={onToggleVisualPendulum}
                  className="rounded"
                />
                <Eye className="h-3 w-3" />
                <span>视觉摆(防漏音)</span>
              </label>

              <label
                className="inline-flex items-center gap-1 text-slate-300 cursor-pointer"
                title="开启后点击主录音键前先打 1 小节预备拍"
              >
                <input
                  type="checkbox"
                  checked={countInEnabled}
                  onChange={onToggleCountIn}
                  className="rounded"
                />
                <span>录音预备拍</span>
              </label>

              {hasBackingTrack && (
                <>
                  <button
                    type="button"
                    onClick={onDetectBackingBpm}
                    title="分析当前伴奏音频能量峰谷，自动估算原始 BPM"
                    className="inline-flex items-center gap-1 rounded-md border border-violet-500/35 bg-violet-500/10 px-2 py-0.5 text-violet-300 hover:bg-violet-500/20"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>伴奏测速</span>
                  </button>
                  <label className="inline-flex items-center gap-1 text-sky-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={followBackingPlay}
                      onChange={onToggleFollowBackingPlay}
                      className="rounded"
                    />
                    <span>跟随伴奏起停</span>
                  </label>
                  <label
                    className="inline-flex items-center gap-1 text-amber-300 cursor-pointer"
                    title="拖拽伴奏波形或 AB 循环回到 A 点时自动重对齐第 1 拍"
                  >
                    <input
                      type="checkbox"
                      checked={abLockEnabled}
                      onChange={onToggleAbLock}
                      className="rounded"
                    />
                    <span>AB循环锁拍</span>
                  </label>
                  <div className="flex items-center gap-1 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
                    <span className="text-slate-400">首拍偏移:</span>
                    <input
                      type="number"
                      min={-300}
                      max={300}
                      step={5}
                      value={beat1OffsetMs}
                      onChange={(e) =>
                        onChangeBeat1OffsetMs(
                          Math.max(-300, Math.min(300, Number(e.target.value) || 0))
                        )
                      }
                      className="w-12 bg-transparent text-center font-mono text-amber-300 outline-none"
                    />
                    <span className="text-slate-500">ms</span>
                  </div>
                </>
              )}

              {enabled && (
                <div className="flex items-center gap-1 rounded-md border border-[#283042] bg-[#141821] px-1.5 py-0.5">
                  <span className="text-slate-400">推拉微调:</span>
                  <button
                    type="button"
                    onClick={() => onNudgeMs(-10)}
                    className="rounded px-1 text-sky-300 hover:bg-sky-500/20"
                  >
                    -10ms
                  </button>
                  <button
                    type="button"
                    onClick={() => onNudgeMs(10)}
                    className="rounded px-1 text-sky-300 hover:bg-sky-500/20"
                  >
                    +10ms
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onSyncTempoRate}
                title={`按伴奏当前倍速 (${tempoRate.toFixed(2)}x) 缩放当前节拍器 BPM`}
                className="inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-sky-300 hover:bg-sky-500/20"
              >
                <Link2 className="h-3 w-3" />
                <span>同步伴奏倍速 ({tempoRate.toFixed(2)}x)</span>
              </button>

              <button
                type="button"
                onClick={onBroadcastTempoSync}
                title="把当前 BPM 与摇摆度同步下发到半音阶十二调与跟练面板"
                className="inline-flex items-center gap-1 rounded-md border border-teal-500/35 bg-teal-500/10 px-2 py-0.5 text-teal-300 hover:bg-teal-500/20"
              >
                <Send className="h-3 w-3" />
                <span>下发至练琴插件</span>
              </button>

              <div className="flex items-center gap-1 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
                <span className="text-slate-400">声像:</span>
                <select
                  value={pan}
                  onChange={(e) => onChangePan(Number(e.target.value))}
                  className="bg-transparent text-sky-300 outline-none"
                  title="监听声道分离：把节拍器放在左耳或右耳，减少掩蔽口琴音色"
                >
                  <option value={-0.75} className="bg-[#141821]">偏左 (L)</option>
                  <option value={0} className="bg-[#141821]">居中 (C)</option>
                  <option value={0.75} className="bg-[#141821]">偏右 (R)</option>
                </select>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
