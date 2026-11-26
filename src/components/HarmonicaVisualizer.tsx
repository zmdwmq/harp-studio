import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  ChromaticTunerResult,
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
  getHarmonicaLayout,
  midiToJianpuParts,
  midiToNoteName,
} from '../core/harmonicaMap';

import { I18nDict } from '../core/i18n';

interface HarmonicaVisualizerProps {
  t: I18nDict;
  type: HarmonicaType;
  harpKey: HarmonicaKey;
  diatonicTuning?: DiatonicTuning;
  chromaticTuning?: ChromaticTuning;
  pitchHz: number | null;
  match: PitchMatchResult | null;
  tuner: ChromaticTunerResult | null;
  a4Hz: number;
  onChangeA4Hz: (hz: number) => void;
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
    <span className="flex flex-col items-center justify-center gap-[1.5px]">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="block h-[2.5px] w-[2.5px] rounded-full bg-current" />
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
        <span className="flex h-[8px] items-end justify-center pb-[1px]">
          {octaveDiff > 0 ? renderDots(absDots) : null}
        </span>
        <span className="leading-none">{digit}</span>
        <span className="flex h-[8px] items-start justify-center pt-[1px]">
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
  pitchHz,
  match,
  tuner,
  a4Hz,
  onChangeA4Hz,
}) => {
  const [stageMode, setStageMode] = React.useState<'practice' | 'tuner'>('practice');
  const [notationMode, setNotationMode] = React.useState<'note' | 'jianpu'>('jianpu');
  const [pitchDisplay, setPitchDisplay] = React.useState<'standard' | 'harmonica'>('standard');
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
    () => getHarmonicaLayout(type, harpKey, diatonicTuning, chromaticTuning),
    [type, harpKey, diatonicTuning, chromaticTuning]
  );

  const cents = match ? Math.max(-50, Math.min(50, match.centsOffset)) : 0;
  const inTune = match ? Math.abs(match.centsOffset) <= 10 : false;

  const getHoleHighlight = (holeNum: number) => {
    if (!match || match.hole !== holeNum) return '';
    if (match.action === 'blow') return 'border-sky-400 bg-sky-500/25 shadow-[0_0_16px_rgba(56,189,248,0.45)]';
    if (match.action === 'draw') return 'border-orange-400 bg-orange-500/25 shadow-[0_0_16px_rgba(251,146,60,0.45)]';
    if (match.action === 'draw_bend' || match.action === 'blow_bend') {
      return 'border-purple-400 bg-purple-500/30 shadow-[0_0_16px_rgba(192,132,252,0.5)]';
    }
    if (match.action === 'overblow' || match.action === 'overdraw') {
      return 'border-pink-400 bg-pink-500/30 shadow-[0_0_16px_rgba(244,114,182,0.55)]';
    }
    return 'border-teal-400 bg-teal-500/25 shadow-[0_0_16px_rgba(45,212,191,0.45)]';
  };

  return (
    <section className="rounded-xl border border-[#283042] bg-[#141821] p-4 shadow-lg">
      <div className={`${collapsed ? '' : 'mb-3 '}flex flex-col gap-2`}>
        {/* 第一行：标题 + 模式切换 + 图例 + 折叠开关 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={toggleCollapsed}
              className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-400 hover:text-sky-300 transition"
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
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.practiceMode}
                </button>
                <button
                  onClick={() => setStageMode('tuner')}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                    stageMode === 'tuner'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.tunerMode}
                </button>
              </div>

              {stageMode === 'practice' && (
                <>
                  <div className="inline-flex rounded-md border border-[#283042] bg-[#0c0e14] p-0.5">
                    <button
                      onClick={() => setNotationMode('jianpu')}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                        notationMode === 'jianpu'
                          ? 'bg-sky-500/25 text-sky-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.jianpu}
                    </button>
                    <button
                      onClick={() => setNotationMode('note')}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                        notationMode === 'note'
                          ? 'bg-sky-500/25 text-sky-300'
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
              {(type === 'chromatic12' || type === 'chromatic14' || type === 'chromatic16') && (
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <i className="h-2 w-2 rounded-full bg-teal-400" /> {t.slide}
                </span>
              )}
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
              <div className="relative h-2.5 w-28 overflow-hidden rounded-full bg-[#0c0e14] border border-[#283042]">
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
      ) : (
        <div
          className="grid gap-1.5 rounded-lg border border-[#283042] bg-[#0c0e14] p-3"
          style={{ gridTemplateColumns: `repeat(${holes.length}, minmax(0, 1fr))` }}
        >
          {holes.map((h) => {
            const highlight = getHoleHighlight(h.hole);
            const isSmall = type === 'tremolo24' || type === 'chromatic16';
            const isChromatic =
              type === 'chromatic12' || type === 'chromatic14' || type === 'chromatic16';
            const activeHole = match?.hole === h.hole;
            const activeAction = activeHole ? match?.action : null;

            return (
              <div
                key={h.hole}
                className={`grid grid-rows-[1fr_auto_1fr] items-center justify-items-center gap-1 rounded-md border border-[#242c3d] bg-[#181d28] py-2 transition-all duration-75 ${highlight}`}
              >
                {/* 吹气 + 半音阶推杆吹（底部对齐紧贴孔号） */}
                <div className="flex flex-col items-center justify-end self-end gap-0.5 leading-tight min-h-[24px]">
                  <span
                    className={`font-mono ${isSmall ? 'text-[9px]' : 'text-[11px]'} ${
                      activeAction === 'blow' ? 'font-bold text-sky-200' : 'text-sky-300/90'
                    }`}
                  >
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
                  </span>
                  {isChromatic && h.slideBlowMidi !== undefined && (
                    <span
                      className={`font-mono ${isSmall ? 'text-[8px]' : 'text-[10px]'} ${
                        activeAction === 'slide_blow'
                          ? 'rounded bg-teal-500/30 px-1 font-bold text-teal-200'
                          : 'text-teal-400/70'
                      }`}
                    >
                      <NoteOrJianpu
                        midi={h.slideBlowMidi}
                        mode={notationMode}
                        harpKey={harpKey}
                        type={type}
                        octaveShift={octaveShift}
                      />
                    </span>
                  )}
                </div>

                <span
                  title={h.isBassExtension ? '倍低音区孔位' : undefined}
                  className={`flex items-center justify-center rounded font-mono font-bold ${
                    h.isBassExtension
                      ? 'bg-indigo-950/70 text-indigo-300 border border-indigo-500/30'
                      : 'bg-[#0c0e14] text-slate-200'
                  } ${isSmall ? 'h-5 w-6 text-[10px]' : 'h-7 w-7 text-xs'}`}
                >
                  {h.holeLabel}
                </span>

                {/* 吸气 + 半音阶推杆吸（顶部对齐紧贴孔号） */}
                <div className="flex flex-col items-center justify-start self-start gap-0.5 leading-tight min-h-[24px]">
                  <span
                    className={`font-mono ${isSmall ? 'text-[9px]' : 'text-[11px]'} ${
                      activeAction === 'draw' ? 'font-bold text-orange-200' : 'text-orange-300/90'
                    }`}
                  >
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
                  </span>
                  {isChromatic && h.slideDrawMidi !== undefined && (
                    <span
                      className={`font-mono ${isSmall ? 'text-[8px]' : 'text-[10px]'} ${
                        activeAction === 'slide_draw'
                          ? 'rounded bg-teal-500/30 px-1 font-bold text-teal-200'
                          : 'text-teal-400/70'
                      }`}
                    >
                      <NoteOrJianpu
                        midi={h.slideDrawMidi}
                        mode={notationMode}
                        harpKey={harpKey}
                        type={type}
                        octaveShift={octaveShift}
                      />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </section>
  );
};

const A4_PRESETS = [440, 442, 443, 444];

const ReedTunerPanel: React.FC<{
  t: I18nDict;
  tuner: ChromaticTunerResult | null;
  a4Hz: number;
  onChangeA4Hz: (hz: number) => void;
}> = ({ t, tuner, a4Hz, onChangeA4Hz }) => {
  const cents = tuner ? Math.max(-50, Math.min(50, tuner.centsOffset)) : 0;
  const isPerfect = tuner ? Math.abs(tuner.centsOffset) <= 3 : false;
  const isFlat = tuner ? tuner.centsOffset < -3 : false;

  const hintText = !tuner
    ? t.tunerIdle
    : isPerfect
      ? t.tunerPerfect
      : isFlat
        ? t.tunerFlat
        : t.tunerSharp;

  return (
    <div className="rounded-lg border border-[#283042] bg-[#0c0e14] p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">{t.a4Ref}</span>
          {A4_PRESETS.map((hz) => (
            <button
              key={hz}
              onClick={() => onChangeA4Hz(hz)}
              className={`rounded px-2 py-1 font-mono text-xs transition ${
                a4Hz === hz
                  ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 font-bold'
                  : 'bg-[#181d28] text-slate-400 hover:text-slate-200'
              }`}
            >
              {hz} Hz
            </button>
          ))}
        </div>
        <span className="text-[11px] text-slate-500">
          {t.a4Hint}
        </span>
      </div>

      <div className="grid items-center gap-4 md:grid-cols-3">
        {/* 目标音名与频率 */}
        <div className="flex items-baseline gap-3">
          <span className="text-4xl font-black font-mono text-slate-100">
            {tuner ? tuner.noteName : '--'}
          </span>
          <div className="flex flex-col text-xs font-mono">
            <span className="text-slate-400">
              {t.targetFreq}{tuner ? `${tuner.targetHz.toFixed(2)} Hz` : '--'}
            </span>
            <span className="text-sky-400">
              {t.actualFreq}{tuner ? `${tuner.freqHz.toFixed(2)} Hz` : '--'}
            </span>
          </div>
        </div>

        {/* 高精度标尺 */}
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="text-sky-400">{t.flatLabel}</span>
            <span
              className={`text-sm font-bold ${
                !tuner
                  ? 'text-slate-500'
                  : isPerfect
                    ? 'text-emerald-400'
                    : isFlat
                      ? 'text-sky-400'
                      : 'text-orange-400'
              }`}
            >
              {tuner
                ? `${tuner.centsOffset >= 0 ? '+' : ''}${tuner.centsOffset.toFixed(1)} cents`
                : '0.0 cents'}
            </span>
            <span className="text-orange-400">{t.sharpLabel}</span>
          </div>

          <div className="relative h-5 overflow-hidden rounded-full border border-[#283042] bg-[#141821]">
            {/* ±3 cents 完美绿区 */}
            <div className="absolute left-1/2 top-0 h-full w-[6%] -translate-x-1/2 bg-emerald-500/20 border-x border-emerald-500/40" />
            <div className="absolute left-1/2 top-0 h-full w-0.5 -translate-x-1/2 bg-emerald-400" />
            {tuner && (
              <div
                className={`absolute top-0.5 bottom-0.5 w-3 -translate-x-1/2 rounded-full transition-all duration-75 ${
                  isPerfect ? 'bg-emerald-400 shadow-[0_0_12px_#34d399]' : isFlat ? 'bg-sky-400' : 'bg-orange-400'
                }`}
                style={{ left: `${50 + cents}%` }}
              />
            )}
          </div>

          <div
            className={`text-xs ${
              !tuner
                ? 'text-slate-500'
                : isPerfect
                  ? 'text-emerald-300'
                  : isFlat
                    ? 'text-sky-300'
                    : 'text-orange-300'
            }`}
          >
            {hintText}
          </div>
        </div>
      </div>
    </div>
  );
};
