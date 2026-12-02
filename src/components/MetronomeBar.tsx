import React from 'react';
import { Timer, Volume2, Play, Square } from 'lucide-react';
import { MetronomeSound, MetronomeSubdivision } from '../audio/AudioEngine';
import { I18nDict } from '../core/i18n';
import { PluginMetronomePreset } from '../core/pluginSystem';

interface MetronomeBarProps {
  t: I18nDict;
  enabled: boolean;
  bpm: number;
  beatsPerBar: number;
  subdivision: MetronomeSubdivision;
  sound: MetronomeSound;
  volume: number;
  currentBeat: number;
  presets?: PluginMetronomePreset[];
  onApplyPreset?: (preset: PluginMetronomePreset) => void;
  onToggle: () => void;
  onChangeBpm: (bpm: number) => void;
  onChangeBeatsPerBar: (beats: number) => void;
  onChangeSubdivision: (sub: MetronomeSubdivision) => void;
  onChangeSound: (sound: MetronomeSound) => void;
  onChangeVolume: (vol: number) => void;
}

const TIME_SIGNATURES = [
  { beats: 4, label: '4/4' },
  { beats: 3, label: '3/4' },
  { beats: 2, label: '2/4' },
  { beats: 6, label: '6/8' },
  { beats: 12, label: '12/8 (Blues)' },
  { beats: 5, label: '5/4' },
  { beats: 7, label: '7/8' },
];

export const MetronomeBar: React.FC<MetronomeBarProps> = ({
  t,
  enabled,
  bpm,
  beatsPerBar,
  subdivision,
  sound,
  volume,
  currentBeat,
  presets,
  onApplyPreset,
  onToggle,
  onChangeBpm,
  onChangeBeatsPerBar,
  onChangeSubdivision,
  onChangeSound,
  onChangeVolume,
}) => {
  const tapTimesRef = React.useRef<number[]>([]);
  const [tapFlash, setTapFlash] = React.useState(false);

  const handleTapTempo = () => {
    setTapFlash(true);
    window.setTimeout(() => setTapFlash(false), 140);
    const now = performance.now();
    const list = tapTimesRef.current.filter((t) => now - t < 2000);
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

  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#283042] bg-[#141821] px-4 py-2.5 shadow-lg">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5">
          <Timer className={`h-4 w-4 transition ${enabled ? 'text-emerald-400 animate-pulse' : 'text-sky-400'}`} />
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
          {enabled ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
          {enabled ? t.stopShort : t.start}
        </button>

        {/* 硬件 LED 拍点指示灯 */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/[0.05] bg-[#090c12] px-3 py-1.5 shadow-inner">
          {Array.from({ length: beatsPerBar }, (_, idx) => {
            const active = enabled && currentBeat === idx;
            const isFirst = idx === 0;
            const isSecondary =
              (beatsPerBar === 6 && idx === 3) ||
              (beatsPerBar === 12 && (idx === 3 || idx === 6 || idx === 9));
            return (
              <span
                key={idx}
                className={`h-2.5 w-2.5 rounded-full transition-all duration-75 ${
                  active
                    ? isFirst
                      ? 'scale-125 bg-orange-400 ring-2 ring-orange-400/40 shadow-[0_0_10px_#fb923c]'
                      : isSecondary
                        ? 'scale-110 bg-amber-300 ring-2 ring-amber-300/35 shadow-[0_0_8px_#fcd34d]'
                        : 'scale-110 bg-sky-400 ring-2 ring-sky-400/35 shadow-[0_0_10px_#38bdf8]'
                    : isFirst
                      ? 'bg-slate-600/80 ring-1 ring-white/[0.08]'
                      : 'bg-slate-700/80'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* BPM + 拍号 + 节奏型 + 音色 + 音量 */}
      <div className="flex flex-wrap items-center gap-2.5">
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
            className="w-24"
          />
          <button
            onClick={() => onChangeBpm(Math.min(220, bpm + 1))}
            className="h-6 w-6 rounded-md border border-[#283042] bg-[#1b202c] text-xs font-bold text-slate-300 hover:border-sky-400/60 active:scale-95 transition"
          >
            +
          </button>
          <span className="w-16 text-center font-mono text-xs font-bold text-sky-300">{bpm} BPM</span>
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
              {t.soundPrefix}{t.metroSounds[id]}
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

        {presets && presets.length > 0 && onApplyPreset && (() => {
          const matchedPresetId =
            presets.find(
              (p) =>
                p.bpm === bpm &&
                p.beatsPerBar === beatsPerBar &&
                p.subdivision === subdivision &&
                (!p.sound || p.sound === sound)
            )?.id ?? '';
          return (
            <select
              value={matchedPresetId}
              onChange={(e) => {
                const found = presets.find((p) => p.id === e.target.value);
                if (found) onApplyPreset(found);
              }}
              title="节奏型预设（来自插件）"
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
                <option key={preset.id} value={preset.id} className="bg-[#141821] text-slate-100">
                  {preset.name} ({preset.bpm} BPM)
                </option>
              ))}
            </select>
          );
        })()}
      </div>
    </section>
  );
};
