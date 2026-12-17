import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  BreathAction,
  ChromaticTunerResult,
  ChromaticTuning,
  DiatonicTuning,
  HARMONICA_POSITIONS,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
  SONG_KEYS,
  ScaleOverlayMode,
  calculatePositionFromSongKey,
  getHarmonicaLayout,
  getHoleScaleMatches,
  midiToJianpuParts,
  midiToNoteName,
} from '../core/harmonicaMap';

import { I18nDict } from '../core/i18n';
import {
  ImprovOverlayContext,
  ImprovToneTier,
  getHoleImprovGuidance,
} from '../core/improvCoach';
import { chordSymbol } from '../core/jamStyles';
import { DetectedKeyResult, detectKeyFromChroma } from '../core/keyDetector';
import { recordDetectedKeyUsage } from '../core/practiceSummary';
import { PitchTrajectoryPanel, StageWaveMode } from './visualizer/PitchTrajectoryPanel';
import { ReedTunerPanel } from './visualizer/ReedTunerPanel';
import { LiveTechniqueScopePanel } from './visualizer/LiveTechniqueScopePanel';

interface HarmonicaVisualizerProps {
  t: I18nDict;
  type: HarmonicaType;
  harpKey: HarmonicaKey;
  diatonicTuning?: DiatonicTuning;
  chromaticTuning?: ChromaticTuning;
  customHolesC?: HarmonicaHole[];
  mobileView?: boolean;
  targetCue?: { hole: number; action: BreathAction } | null;
  pitchHz: number | null;
  match: PitchMatchResult | null;
  tuner: ChromaticTunerResult | null;
  rms?: number;
  peak?: number;
  getAnalyser?: () => AnalyserNode | null;
  a4Hz: number;
  onChangeA4Hz: (hz: number) => void;
  improvOverlay?: ImprovOverlayContext | null;
}

function improvToneButtonClass(tier: ImprovToneTier, fallbackClass: string): string {
  if (tier === 'chord') {
    return 'rounded bg-emerald-500/25 px-1 py-0.5 font-bold ring-1 ring-emerald-400 text-emerald-200';
  }
  if (tier === 'scale') {
    return 'rounded bg-hs-accent-soft px-1 py-0.5 ring-1 ring-sky-400/50 text-hs-accent';
  }
  if (tier === 'avoid') {
    return `${fallbackClass} opacity-35`;
  }
  return fallbackClass;
}

function normalizeRootCheck(midi: number, rootPc: number | undefined): boolean {
  if (midi < 0 || rootPc === undefined) return false;
  return ((midi % 12) + 12) % 12 === ((rootPc % 12) + 12) % 12;
}

export interface HoleHighlightStyle {
  card: string;
  holeBadge: string;
  tag: string;
  tagClass: string;
}

let auditionAudioCtx: AudioContext | null = null;

function auditionMidiNote(midi: number, a4Hz: number): void {
  if (midi < 0 || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!auditionAudioCtx || auditionAudioCtx.state === 'closed') {
      auditionAudioCtx = new AudioCtx();
    }
    if (auditionAudioCtx.state === 'suspended') {
      void auditionAudioCtx.resume();
    }
    const ctx = auditionAudioCtx;
    const now = ctx.currentTime;
    const freq = a4Hz * Math.pow(2, (midi - 69) / 12);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4800, freq * 4.5), now);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.18, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.38);
    osc2.stop(now + 0.38);
  } catch {
    // ignore audio playback errors in restricted environments
  }
}

const HIGHLIGHT_STYLES: Record<'blow' | 'draw' | 'bend' | 'over' | 'slide', HoleHighlightStyle> = {
  blow: {
    card: 'border-2 border-sky-500 bg-sky-500/25 ring-2 ring-sky-400/50 shadow-[0_0_20px_rgba(14,165,233,0.45)] scale-[1.04] z-10',
    holeBadge: 'bg-sky-500 text-white shadow-md',
    tag: '↑ 吹',
    tagClass: 'bg-sky-500 text-white',
  },
  draw: {
    card: 'border-2 border-orange-500 bg-orange-500/25 ring-2 ring-orange-400/50 shadow-[0_0_20px_rgba(249,115,22,0.45)] scale-[1.04] z-10',
    holeBadge: 'bg-orange-500 text-white shadow-md',
    tag: '↓ 吸',
    tagClass: 'bg-orange-500 text-white',
  },
  bend: {
    card: 'border-2 border-purple-500 bg-purple-500/25 ring-2 ring-purple-400/50 shadow-[0_0_20px_rgba(168,85,247,0.5)] scale-[1.04] z-10',
    holeBadge: 'bg-purple-500 text-white shadow-md',
    tag: '⤵ 压',
    tagClass: 'bg-purple-500 text-white',
  },
  over: {
    card: 'border-2 border-pink-500 bg-pink-500/25 ring-2 ring-pink-400/50 shadow-[0_0_20px_rgba(236,72,153,0.55)] scale-[1.04] z-10',
    holeBadge: 'bg-pink-500 text-white shadow-md',
    tag: '⚡ 超',
    tagClass: 'bg-pink-500 text-white',
  },
  slide: {
    card: 'border-2 border-teal-500 bg-teal-500/25 ring-2 ring-teal-400/50 shadow-[0_0_20px_rgba(20,184,166,0.45)] scale-[1.04] z-10',
    holeBadge: 'bg-teal-500 text-white shadow-md',
    tag: '⇄ 推',
    tagClass: 'bg-teal-500 text-white',
  },
};

/** 根据当前音高匹配结果计算孔位高亮样式（纯函数） */
export function computeHoleHighlightStyle(
  match: PitchMatchResult | null,
  holeNum: number
): HoleHighlightStyle | null {
  if (!match || match.hole !== holeNum) return null;
  if (match.action === 'blow') return HIGHLIGHT_STYLES.blow;
  if (match.action === 'draw') return HIGHLIGHT_STYLES.draw;
  if (match.action === 'draw_bend' || match.action === 'blow_bend') return HIGHLIGHT_STYLES.bend;
  if (match.action === 'overblow' || match.action === 'overdraw') return HIGHLIGHT_STYLES.over;
  return HIGHLIGHT_STYLES.slide;
}

const NoteOrJianpu: React.FC<{
  midi: number;
  mode: 'note' | 'jianpu';
  harpKey: HarmonicaKey;
  type: HarmonicaType;
  octaveShift: number;
}> = ({ midi, mode, harpKey, type, octaveShift }) => {
  const displayMidi = midi + octaveShift;
  if (mode === 'note') {
    return <>{midiToNoteName(displayMidi)}</>;
  }
  const { label, octaveDiff } = midiToJianpuParts(displayMidi, harpKey, type);
  const accidental = label.startsWith('#') ? '#' : label.startsWith('b') ? '♭' : '';
  const digit = accidental ? label.slice(1) : label;
  const absDots = Math.min(2, Math.abs(octaveDiff));

  const renderDots = (count: number) => (
    <span className="flex flex-col items-center justify-center gap-[2px]">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="block h-[3px] w-[3px] rounded-full bg-current" />
      ))}
    </span>
  );

  return (
    <span className="inline-flex items-center font-sans font-bold leading-none">
      {accidental && (
        <span className="mr-[0.5px] text-[0.72em] font-semibold leading-none">
          {accidental}
        </span>
      )}
      <span className="inline-flex flex-col items-center leading-none">
        <span className="flex h-[9px] items-end justify-center pb-[1px]">
          {octaveDiff > 0 ? renderDots(absDots) : null}
        </span>
        <span className="leading-none">{digit}</span>
        <span className="flex h-[9px] items-start justify-center pt-[1px]">
          {octaveDiff < 0 ? renderDots(absDots) : null}
        </span>
      </span>
    </span>
  );
};

export const HarmonicaVisualizer: React.FC<HarmonicaVisualizerProps> = ({
  t,
  type,
  harpKey,
  diatonicTuning = 'richter',
  chromaticTuning = 'solo',
  customHolesC,
  mobileView = false,
  targetCue = null,
  pitchHz,
  match,
  tuner,
  rms = 0,
  peak = 0,
  getAnalyser,
  a4Hz,
  onChangeA4Hz,
  improvOverlay = null,
}) => {
  const [stageMode, setStageMode] = React.useState<'practice' | 'tuner' | 'technique'>('practice');
  const [notationMode, setNotationMode] = React.useState<'note' | 'jianpu'>('jianpu');
  const [pitchDisplay, setPitchDisplay] = React.useState<'standard' | 'harmonica'>('standard');
  const [songKeyIndex, setSongKeyIndex] = React.useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('harpstudio_song_key_v1'));
      return Number.isInteger(saved) && saved >= 0 && saved < 12 ? saved : 7;
    } catch {
      return 7;
    }
  });
  const [scaleMode, setScaleMode] = React.useState<ScaleOverlayMode>(() => {
    try {
      const saved = localStorage.getItem('harpstudio_scale_mode_v1');
      if (saved === 'blues' || saved === 'major_pentatonic' || saved === 'natural_minor') {
        return saved;
      }
      return 'off';
    } catch {
      return 'off';
    }
  });
  const [showPitchCurve, setShowPitchCurve] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem('harpstudio_pitch_curve_v1') !== '0';
    } catch {
      return true;
    }
  });
  const [waveMode, setWaveMode] = React.useState<StageWaveMode>(() => {
    try {
      const saved = localStorage.getItem('harpstudio_stage_wave_mode_v1');
      if (saved === 'pitch' || saved === 'scope' || saved === 'envelope') {
        return saved;
      }
      return 'pitch';
    } catch {
      return 'pitch';
    }
  });

  // 实时演奏调性推断（基于音级直方图衰减累计）
  const chromaHistRef = React.useRef<number[]>(new Array(12).fill(0));
  const chromaHitsRef = React.useRef<number>(0);
  const lastLoggedKeyRef = React.useRef<string>('');
  const [liveDetectedKey, setLiveDetectedKey] = React.useState<DetectedKeyResult | null>(null);

  React.useEffect(() => {
    if (!match || !pitchHz || Math.abs(match.centsOffset) > 38) return;
    const hist = chromaHistRef.current;
    for (let i = 0; i < 12; i++) hist[i] *= 0.985;
    const pc = ((match.targetMidi % 12) + 12) % 12;
    hist[pc] += 1;
    chromaHitsRef.current += 1;
    if (chromaHitsRef.current >= 14 && chromaHitsRef.current % 4 === 0) {
      const res = detectKeyFromChroma(hist);
      if (res && res.confidence >= 0.42) {
        setLiveDetectedKey(res);
        const keySig = `${res.key}-${res.mode}`;
        if (res.confidence >= 0.5 && keySig !== lastLoggedKeyRef.current) {
          lastLoggedKeyRef.current = keySig;
          recordDetectedKeyUsage(res.key, res.mode);
        }
      }
    }
  }, [match, pitchHz]);
  const [collapsed, setCollapsed] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem('harpstudio_stage_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('harpstudio_stage_collapsed_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };
  const octaveShift = pitchDisplay === 'harmonica' ? -12 : 0;
  const holes = React.useMemo(
    () => getHarmonicaLayout(type, harpKey, diatonicTuning, chromaticTuning, customHolesC),
    [type, harpKey, diatonicTuning, chromaticTuning, customHolesC]
  );
  const holeCardRefs = React.useRef<Record<number, HTMLDivElement | null>>({});
  const useHorizontalStrip = mobileView && holes.length > 12;

  React.useEffect(() => {
    if (!useHorizontalStrip || !match?.hole) return;
    const el = holeCardRefs.current[match.hole];
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [useHorizontalStrip, match?.hole]);
  const positionNum = React.useMemo(
    () => calculatePositionFromSongKey(harpKey, songKeyIndex),
    [harpKey, songKeyIndex]
  );
  const positionLabel = React.useMemo(
    () => HARMONICA_POSITIONS.find((p) => p.pos === positionNum)?.label ?? `${positionNum}把位`,
    [positionNum]
  );

  React.useEffect(() => {
    try {
      localStorage.setItem('harpstudio_song_key_v1', String(songKeyIndex));
    } catch {
      // ignore
    }
  }, [songKeyIndex]);

  React.useEffect(() => {
    try {
      localStorage.setItem('harpstudio_scale_mode_v1', scaleMode);
    } catch {
      // ignore
    }
  }, [scaleMode]);

  React.useEffect(() => {
    try {
      localStorage.setItem('harpstudio_pitch_curve_v1', showPitchCurve ? '1' : '0');
    } catch {
      // ignore
    }
  }, [showPitchCurve]);

  React.useEffect(() => {
    try {
      localStorage.setItem('harpstudio_stage_wave_mode_v1', waveMode);
    } catch {
      // ignore
    }
  }, [waveMode]);

  const cents = match ? Math.max(-50, Math.min(50, match.centsOffset)) : 0;
  const inTune = match ? Math.abs(match.centsOffset) <= 10 : false;

  const getHoleHighlightStyle = (holeNum: number) => computeHoleHighlightStyle(match, holeNum);

  return (
    <section className="rounded-xl border border-[#283042] bg-[#141821] p-4 shadow-lg">
      <div className={`${collapsed ? '' : 'mb-3 '}flex flex-col gap-2`}>
        {/* 第一行：标题 + 模式切换 + 图例 + 折叠开关 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={toggleCollapsed}
              className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-400 hover:text-hs-accent transition"
              title={collapsed ? t.expandStage : t.collapseStage}
            >
              {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
              {t.stageTitle}
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <div className="inline-flex rounded-md border border-[#283042] bg-[#0c0e14] p-0.5">
                <button
                  onClick={() => setStageMode('practice')}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                    stageMode === 'practice'
                      ? 'bg-emerald-500/20 text-hs-good-fg'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.practiceMode}
                </button>
                <button
                  onClick={() => setStageMode('tuner')}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                    stageMode === 'tuner'
                      ? 'bg-emerald-500/20 text-hs-good-fg'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.tunerMode}
                </button>
                <button
                  onClick={() => setStageMode('technique')}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                    stageMode === 'technique'
                      ? 'bg-purple-500/25 text-purple-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  压音/颤音仪
                </button>
              </div>

              {stageMode === 'practice' && (
                <>
                  <div className="inline-flex rounded-md border border-[#283042] bg-[#0c0e14] p-0.5">
                    <button
                      onClick={() => setNotationMode('jianpu')}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                        notationMode === 'jianpu'
                          ? 'bg-sky-500/25 text-hs-accent'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.jianpu}
                    </button>
                    <button
                      onClick={() => setNotationMode('note')}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                        notationMode === 'note'
                          ? 'bg-sky-500/25 text-hs-accent'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.noteName}
                    </button>
                  </div>

                  <div className="inline-flex rounded-md border border-[#283042] bg-[#0c0e14] p-0.5">
                    <button
                      onClick={() => setPitchDisplay('standard')}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                        pitchDisplay === 'standard'
                          ? 'bg-indigo-500/25 text-indigo-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.standardPitch}
                    </button>
                    <button
                      onClick={() => setPitchDisplay('harmonica')}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                        pitchDisplay === 'harmonica'
                          ? 'bg-indigo-500/25 text-indigo-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.harmonicaPitch}
                    </button>
                  </div>
                </>
              )}
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <i className="h-2 w-2 rounded-full bg-sky-400" /> {t.blow}
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <i className="h-2 w-2 rounded-full bg-orange-400" /> {t.draw}
              </span>
              {type === 'diatonic10' && (
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <i className="h-2 w-2 rounded-full bg-purple-400" /> {t.bend}
                </span>
              )}
              {(type === 'chromatic12' || type === 'chromatic14' || type === 'chromatic16') && (() => {
                const slideActive =
                  targetCue?.action === 'slide_blow' ||
                  targetCue?.action === 'slide_draw' ||
                  match?.action === 'slide_blow' ||
                  match?.action === 'slide_draw';
                return (
                  <>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <i className="h-2 w-2 rounded-full bg-teal-400" /> {t.slide}
                    </span>
                    <span
                      title="半音阶推杆实时状态提示（仅作指示，不可点击）"
                      className={`inline-flex items-center gap-1 whitespace-nowrap font-medium transition ${
                        slideActive ? 'text-teal-300' : 'text-hs-muted'
                      }`}
                    >
                      <i
                        className={`h-2 w-2 rounded-full transition ${
                          slideActive ? 'bg-teal-400 ring-2 ring-teal-400/35' : 'bg-hs-border'
                        }`}
                      />
                      {slideActive ? '推杆：⇥ 按下' : '推杆：松开'}
                    </span>
                  </>
                );
              })()}
            </div>
          </div>

          {/* 音高与音分指示器（固定不换行，防止推杆字数变化导致跳行） */}
          <div className="flex shrink-0 items-center gap-3 whitespace-nowrap">
            <div className="flex min-w-[230px] items-baseline justify-end gap-2 font-mono">
              <span className="text-base font-bold text-slate-100">
                {match
                  ? `${match.holeLabel}${t.holeUnit} ${t.actions[match.action]}`
                  : t.waitingPlay}
              </span>
              <span className="w-[105px] text-right text-xs text-sky-400">
                {match
                  ? `${midiToNoteName(match.targetMidi + octaveShift)} (${pitchHz?.toFixed(1)}Hz)`
                  : '--'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-500">-50¢</span>
              <div className="relative h-2.5 w-28 overflow-hidden rounded-full border border-[#283042] bg-[#0c0e14]">
                <div className="absolute left-1/2 top-0 h-full w-0.5 -translate-x-1/2 bg-slate-500/60" />
                {match && (
                  <div
                    className={`absolute top-0 h-full w-2.5 -translate-x-1/2 rounded-full transition-all duration-75 ${
                      inTune ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                    style={{ left: `${50 + cents}%` }}
                  />
                )}
              </div>
              <span className="text-[11px] text-slate-500">+50¢</span>
              <span
                className={`w-11 text-right font-mono text-xs font-semibold ${
                  !match ? 'text-slate-500' : inTune ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {match ? `${match.centsOffset >= 0 ? '+' : ''}${match.centsOffset.toFixed(0)}¢` : '--'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {!collapsed && (stageMode === 'tuner' ? (
        <ReedTunerPanel t={t} tuner={tuner} a4Hz={a4Hz} onChangeA4Hz={onChangeA4Hz} />
      ) : stageMode === 'technique' ? (
        <LiveTechniqueScopePanel
          pitchHz={pitchHz}
          match={match}
          holes={holes}
          micActive={Boolean(pitchHz !== null || rms > 0)}
          a4Hz={a4Hz}
        />
      ) : (
        <div className="flex flex-col gap-2.5">
          {/* 把位与音阶高亮工具条 */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-1.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-400">曲目调性</span>
              <select
                value={songKeyIndex}
                onChange={(e) => setSongKeyIndex(Number(e.target.value))}
                className="rounded border border-[#283042] bg-[#181d28] px-2 py-0.5 text-[11px] text-slate-200"
              >
                {SONG_KEYS.map((sk) => (
                  <option key={sk.index} value={sk.index}>
                    {sk.name}
                  </option>
                ))}
              </select>
              <span className="rounded-md border border-amber-500/30 bg-hs-warn-soft px-2 py-0.5 text-[11px] font-semibold text-hs-warn-fg">
                {positionLabel}
              </span>
              {liveDetectedKey && liveDetectedKey.songKeyIndex !== songKeyIndex && (
                <button
                  type="button"
                  onClick={() => setSongKeyIndex(liveDetectedKey.songKeyIndex)}
                  title="根据最近吹奏音符实时推断的调性，点击切换曲目调性"
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-hs-good-soft px-2 py-0.5 text-[11px] font-medium text-hs-good-fg hover:bg-emerald-500/25 transition"
                >
                  <span>
                    猜调: {liveDetectedKey.key} {liveDetectedKey.mode === 'major' ? '大调' : '小调'}
                  </span>
                  <span className="text-[10px] opacity-80">套用</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-400">音阶高亮</span>
              <select
                value={scaleMode}
                onChange={(e) => setScaleMode(e.target.value as ScaleOverlayMode)}
                className="rounded border border-[#283042] bg-[#181d28] px-2 py-0.5 text-[11px] text-slate-200"
              >
                <option value="off">关闭</option>
                <option value="blues">布鲁斯音阶 (Blues)</option>
                <option value="major_pentatonic">大调五声音阶</option>
                <option value="natural_minor">自然小调音阶</option>
              </select>
              <button
                type="button"
                onClick={() => setShowPitchCurve((v) => !v)}
                className={`rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                  showPitchCurve
                    ? 'border-sky-500/40 bg-hs-accent-soft text-hs-accent'
                    : 'border-[#283042] bg-[#181d28] text-slate-400 hover:text-slate-200'
                }`}
              >
                {showPitchCurve ? '隐藏波形图' : '显示波形图'}
              </button>
            </div>
          </div>

          {improvOverlay && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-hs-control border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-hs-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-hs-good-fg">即兴教练指引</span>
                <span className="rounded bg-hs-bg px-1.5 py-0.5 font-mono font-bold text-hs-accent">
                  和弦 {chordSymbol(improvOverlay.chord)}
                </span>
                <span className="text-hs-sub">{improvOverlay.scaleLabel}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-hs-2xs text-hs-muted">
                <span className="inline-flex items-center gap-1 text-hs-good-fg">
                  <i className="h-2 w-2 rounded-full bg-emerald-400" /> 和弦内音
                </span>
                <span className="inline-flex items-center gap-1 text-hs-accent">
                  <i className="h-2 w-2 rounded-full bg-sky-400" /> 音阶音
                </span>
                <span className="inline-flex items-center gap-1 opacity-60">
                  <i className="h-2 w-2 rounded-full bg-slate-500" /> 避免音
                </span>
              </div>
            </div>
          )}

          <div
            className={
              useHorizontalStrip
                ? 'flex gap-2 overflow-x-auto snap-x rounded-lg border border-[#283042] bg-[#0c0e14] p-3'
                : 'grid gap-1.5 rounded-lg border border-[#283042] bg-[#0c0e14] p-3'
            }
            style={
              useHorizontalStrip
                ? undefined
                : { gridTemplateColumns: `repeat(${holes.length}, minmax(0, 1fr))` }
            }
          >
            {holes.map((h) => {
              const highlightStyle = getHoleHighlightStyle(h.hole);
              const isSmall = !useHorizontalStrip && (type === 'tremolo24' || type === 'chromatic16');
              const isChromatic =
                type === 'chromatic12' || type === 'chromatic14' || type === 'chromatic16';
              const activeHole = match?.hole === h.hole;
              const activeAction = activeHole ? match?.action : null;
              const isTargetHole = targetCue?.hole === h.hole;
              const scaleInfo =
                !improvOverlay && scaleMode !== 'off'
                  ? getHoleScaleMatches(h, songKeyIndex, scaleMode)
                  : null;
              const improvInfo = improvOverlay
                ? getHoleImprovGuidance(h, improvOverlay)
                : null;

              const isDrawAction =
                activeAction === 'draw' ||
                activeAction === 'draw_bend' ||
                activeAction === 'slide_draw' ||
                activeAction === 'overdraw';

              return (
                <div
                  key={h.hole}
                  ref={(el) => {
                    holeCardRefs.current[h.hole] = el;
                  }}
                  className={`relative grid grid-rows-[1fr_auto_1fr] items-center justify-items-center gap-1 rounded-md py-2 transition-all duration-100 ${
                    useHorizontalStrip ? 'min-w-[54px] shrink-0 snap-center' : ''
                  } ${
                    activeHole
                      ? `scale-[1.03] ${isDrawAction ? 'hs-hole-active-draw' : 'hs-hole-active-blow'}`
                      : ''
                  } ${
                    highlightStyle
                      ? highlightStyle.card
                      : isTargetHole
                        ? 'border-2 border-dashed border-emerald-400 bg-emerald-500/10'
                        : 'border border-[#242c3d] bg-[#181d28] hover:border-sky-500/35 hover:bg-[#1c2333]'
                  }`}
                >
                  {isTargetHole && !highlightStyle && (
                    <span
                      className={`absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[8px] font-bold leading-none shadow ${
                        targetCue?.action === 'slide_blow' || targetCue?.action === 'slide_draw'
                          ? 'bg-teal-400 text-slate-950'
                          : 'bg-emerald-500 text-slate-950'
                      }`}
                    >
                      {targetCue?.action === 'draw'
                        ? '目标↓吸'
                        : targetCue?.action === 'draw_bend'
                          ? '目标⤵压'
                          : targetCue?.action === 'blow_bend'
                            ? '目标⤴超吹'
                            : targetCue?.action === 'slide_blow'
                              ? '目标⇥推吹'
                              : targetCue?.action === 'slide_draw'
                                ? '目标⇥推吸'
                                : '目标↑吹'}
                    </span>
                  )}
                  {highlightStyle && (
                    <span
                      className={`absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-none shadow ${highlightStyle.tagClass}`}
                    >
                      {highlightStyle.tag}
                    </span>
                  )}
                  {/* 吹气 + 半音阶推杆吹（点击可试听该孔音高） */}
                  <div className="flex flex-col items-center justify-end self-end gap-0.5 leading-none min-h-[24px]">
                    <button
                      type="button"
                      disabled={h.blowMidi < 0}
                      onClick={() => auditionMidiNote(h.blowMidi, a4Hz)}
                      title={h.blowMidi >= 0 ? '点击试听吹气音高' : undefined}
                      className={`inline-flex items-center justify-center gap-0.5 whitespace-nowrap font-mono leading-none transition active:scale-95 ${
                        h.blowMidi >= 0 ? 'cursor-pointer hover:brightness-125' : 'cursor-default'
                      } ${isSmall ? 'text-[11px]' : 'text-[14px]'} ${
                        activeAction === 'blow' || activeAction === 'blow_bend' || activeAction === 'overblow'
                          ? 'rounded bg-sky-500 px-1.5 py-0.5 font-extrabold text-white shadow-sm'
                          : improvInfo
                            ? improvToneButtonClass(improvInfo.blow, 'px-1 py-0.5 text-hs-accent/90')
                            : scaleInfo?.blowInScale
                              ? 'rounded bg-hs-accent-soft px-1 py-0.5 ring-1 ring-sky-400/50 text-hs-accent/90'
                              : 'px-1 py-0.5 text-hs-accent/90'
                      }`}
                    >
                      {(scaleInfo?.blowIsRoot ||
                        (improvInfo &&
                          normalizeRootCheck(h.blowMidi, improvOverlay?.chord.rootPc))) && (
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" title="主音/根音" />
                      )}
                      {h.blowMidi >= 0 ? (
                        <NoteOrJianpu
                          midi={h.blowMidi}
                          mode={notationMode}
                          harpKey={harpKey}
                          type={type}
                          octaveShift={octaveShift}
                        />
                      ) : (
                        '·'
                      )}
                    </button>
                    {isChromatic && h.slideBlowMidi !== undefined && (
                      <button
                        type="button"
                        onClick={() => auditionMidiNote(h.slideBlowMidi!, a4Hz)}
                        title="点击试听推杆吹气音高"
                        className={`inline-flex cursor-pointer items-center justify-center whitespace-nowrap font-mono leading-none transition hover:brightness-125 active:scale-95 ${
                          isSmall ? 'text-[11px]' : 'text-[14px]'
                        } ${
                          activeAction === 'slide_blow'
                            ? 'rounded bg-teal-500/30 px-1 py-0.5 font-bold text-teal-200'
                            : improvInfo?.slideBlow
                              ? improvToneButtonClass(improvInfo.slideBlow, 'px-1 py-0.5 text-teal-400/75')
                              : 'px-1 py-0.5 text-teal-400/75'
                        }`}
                      >
                        <NoteOrJianpu
                          midi={h.slideBlowMidi}
                          mode={notationMode}
                          harpKey={harpKey}
                          type={type}
                          octaveShift={octaveShift}
                        />
                      </button>
                    )}
                  </div>

                  <div className="relative flex items-center justify-center">
                    <span
                      title={h.isBassExtension ? '倍低音区孔位' : undefined}
                      className={`flex items-center justify-center whitespace-nowrap rounded font-mono font-bold leading-none transition-all ${
                        highlightStyle
                          ? highlightStyle.holeBadge
                          : h.isBassExtension
                            ? 'bg-indigo-950/70 text-indigo-300 border border-indigo-500/30'
                            : 'bg-[#0c0e14] text-slate-200'
                      } ${isSmall ? 'h-5 w-6 text-[11px]' : 'h-7 w-8 text-[13px]'}`}
                    >
                      {h.holeLabel}
                    </span>
                    {(scaleInfo?.bendInScale ||
                      improvInfo?.bendTier === 'chord' ||
                      improvInfo?.bendTier === 'scale') && (
                      <span
                        title={
                          improvInfo?.bendTier === 'chord'
                            ? '此孔压音包含和弦内音'
                            : '此孔压音包含音阶音'
                        }
                        className={`absolute -right-2 -bottom-1 rounded px-0.5 text-[8px] font-bold leading-tight text-white ${
                          improvInfo?.bendTier === 'chord' ? 'bg-emerald-500/85' : 'bg-purple-500/80'
                        }`}
                      >
                        压
                      </span>
                    )}
                  </div>

                  {/* 吸气 + 半音阶推杆吸（点击可试听该孔音高） */}
                  <div className="flex flex-col items-center justify-start self-start gap-0.5 leading-none min-h-[24px]">
                    <button
                      type="button"
                      disabled={h.drawMidi < 0}
                      onClick={() => auditionMidiNote(h.drawMidi, a4Hz)}
                      title={h.drawMidi >= 0 ? '点击试听吸气音高' : undefined}
                      className={`inline-flex items-center justify-center gap-0.5 whitespace-nowrap font-mono leading-none transition active:scale-95 ${
                        h.drawMidi >= 0 ? 'cursor-pointer hover:brightness-125' : 'cursor-default'
                      } ${isSmall ? 'text-[11px]' : 'text-[14px]'} ${
                        activeAction === 'draw' || activeAction === 'draw_bend' || activeAction === 'overdraw'
                          ? 'rounded bg-orange-500 px-1.5 py-0.5 font-extrabold text-white shadow-sm'
                          : improvInfo
                            ? improvToneButtonClass(improvInfo.draw, 'px-1 py-0.5 text-orange-300/90')
                            : scaleInfo?.drawInScale
                              ? 'rounded bg-orange-500/15 px-1 py-0.5 ring-1 ring-orange-400/50 text-orange-300/90'
                              : 'px-1 py-0.5 text-orange-300/90'
                      }`}
                    >
                      {(scaleInfo?.drawIsRoot ||
                        (improvInfo &&
                          normalizeRootCheck(h.drawMidi, improvOverlay?.chord.rootPc))) && (
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" title="主音/根音" />
                      )}
                      {h.drawMidi >= 0 ? (
                        <NoteOrJianpu
                          midi={h.drawMidi}
                          mode={notationMode}
                          harpKey={harpKey}
                          type={type}
                          octaveShift={octaveShift}
                        />
                      ) : (
                        '·'
                      )}
                    </button>
                    {isChromatic && h.slideDrawMidi !== undefined && (
                      <button
                        type="button"
                        onClick={() => auditionMidiNote(h.slideDrawMidi!, a4Hz)}
                        title="点击试听推杆吸气音高"
                        className={`inline-flex cursor-pointer items-center justify-center whitespace-nowrap font-mono leading-none transition hover:brightness-125 active:scale-95 ${
                          isSmall ? 'text-[11px]' : 'text-[14px]'
                        } ${
                          activeAction === 'slide_draw'
                            ? 'rounded bg-teal-500/30 px-1 py-0.5 font-bold text-teal-200'
                            : improvInfo?.slideDraw
                              ? improvToneButtonClass(improvInfo.slideDraw, 'px-1 py-0.5 text-teal-400/75')
                              : 'px-1 py-0.5 text-teal-400/75'
                        }`}
                      >
                        <NoteOrJianpu
                          midi={h.slideDrawMidi}
                          mode={notationMode}
                          harpKey={harpKey}
                          type={type}
                          octaveShift={octaveShift}
                        />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {showPitchCurve && (
            <PitchTrajectoryPanel
              t={t}
              match={match}
              pitchHz={pitchHz}
              rms={rms}
              peak={peak}
              getAnalyser={getAnalyser}
              waveMode={waveMode}
              onChangeWaveMode={setWaveMode}
            />
          )}
        </div>
      ))}
    </section>
  );
};
