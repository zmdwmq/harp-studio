import React from 'react';
import { ChromaticTunerResult } from '../../core/harmonicaMap';
import { I18nDict } from '../../core/i18n';

const A4_PRESETS = [440, 442, 443, 444];

export interface ReedTunerPanelProps {
  t: I18nDict;
  tuner: ChromaticTunerResult | null;
  a4Hz: number;
  onChangeA4Hz: (hz: number) => void;
}

/**
 * 精密簧片调音仪面板（支持 A4 基准切换与 ±3 cents 精度标尺）。
 */
export const ReedTunerPanel: React.FC<ReedTunerPanelProps> = ({
  t,
  tuner,
  a4Hz,
  onChangeA4Hz,
}) => {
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
        <span className="text-[11px] text-slate-500">{t.a4Hint}</span>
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
