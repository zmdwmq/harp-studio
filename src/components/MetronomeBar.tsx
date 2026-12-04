import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Link2,
  Play,
  SlidersHorizontal,
  Square,
  Timer,
  Volume2,
} from 'lucide-react';
import {
  BeatAccentLevel,
  MetronomeSound,
  MetronomeSubdivision,
  MetronomeTrainerConfig,
} from '../audio/AudioEngine';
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
  barCount: number;
  isGapMuted: boolean;
  beatPattern: BeatAccentLevel[];
  gapPlayBars: number;
  gapMuteBars: number;
  trainer: MetronomeTrainerConfig;
  countInEnabled: boolean;
  tempoRate: number;
  presets?: PluginMetronomePreset[];
  onApplyPreset?: (preset: PluginMetronomePreset) => void;
  onToggle: () => void;
  onChangeBpm: (bpm: number) => void;
  onChangeBeatsPerBar: (beats: number) => void;
  onChangeSubdivision: (sub: MetronomeSubdivision) => void;
  onChangeSound: (sound: MetronomeSound) => void;
  onChangeVolume: (vol: number) => void;
  onChangeBeatPattern: (pattern: BeatAccentLevel[]) => void;
  onChangeGapConfig: (playBars: number, muteBars: number) => void;
  onChangeTrainer: (trainer: Partial<MetronomeTrainerConfig>) => void;
  onToggleCountIn: () => void;
  onSyncTempoRate: () => void;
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
  currentBeat,
  barCount,
  isGapMuted,
  beatPattern,
  gapPlayBars,
  gapMuteBars,
  trainer,
  countInEnabled,
  tempoRate,
  presets,
  onApplyPreset,
  onToggle,
  onChangeBpm,
  onChangeBeatsPerBar,
  onChangeSubdivision,
  onChangeSound,
  onChangeVolume,
  onChangeBeatPattern,
  onChangeGapConfig,
  onChangeTrainer,
  onToggleCountIn,
  onSyncTempoRate,
}) => {
  const tapTimesRef = React.useRef<number[]>([]);
  const [tapFlash, setTapFlash] = React.useState(false);
  const [showTrainerDrawer, setShowTrainerDrawer] = React.useState(false);
  const [elapsedSec, setElapsedSec] = React.useState(0);
  const [goalMinutes, setGoalMinutes] = React.useState<number>(0);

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
    (gapPlayBars > 0 && gapMuteBars > 0) || trainer.enabled || goalMinutes > 0;

  return (
    <section className="rounded-xl border border-[#283042] bg-[#141821] px-4 py-2.5 shadow-lg space-y-2.5">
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

          {/* 可点击硬件 LED 拍点指示灯 */}
          <div
            className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/[0.05] bg-[#090c12] px-2.5 py-1.5 shadow-inner"
            title="点击每颗指示灯可切换：强拍 → 次强拍 → 普通拍 → 静音拍"
          >
            {Array.from({ length: beatsPerBar }, (_, idx) => {
              const active = enabled && currentBeat === idx;
              const level = beatPattern[idx] ?? (idx === 0 ? 'accent' : 'normal');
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
                  className={`h-3 w-3 rounded-full transition-all duration-75 hover:scale-125 ${ledColor}`}
                />
              );
            })}
          </div>

          {enabled && (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.06] bg-[#0c0e14] px-2 py-0.5 font-mono text-[10px]">
              <span className="text-slate-300">第 {Math.max(1, barCount)} 小节</span>
              <span className="text-slate-500">·</span>
              <span className={goalReached ? 'font-bold text-emerald-400' : 'text-sky-300'}>
                {formatPracticeSec(elapsedSec)}
                {goalReached ? ' ✓达标' : ''}
              </span>
              {isGapMuted && (
                <span className="rounded bg-amber-500/20 px-1.5 py-0 text-[9px] font-bold text-amber-300">
                  静音盲打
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
              className="w-24"
            />
            <button
              onClick={() => onChangeBpm(Math.min(220, bpm + 1))}
              className="h-6 w-6 rounded-md border border-[#283042] bg-[#1b202c] text-xs font-bold text-slate-300 hover:border-sky-400/60 active:scale-95 transition"
            >
              +
            </button>
            <span className="w-16 text-center font-mono text-xs font-bold text-sky-300">
              {bpm} BPM
            </span>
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
                    <option
                      key={preset.id}
                      value={preset.id}
                      className="bg-[#141821] text-slate-100"
                    >
                      {preset.name} ({preset.bpm} BPM)
                    </option>
                  ))}
                </select>
              );
            })()}

          <button
            type="button"
            onClick={() => setShowTrainerDrawer((v) => !v)}
            title="展开静音稳拍、阶梯提速、预备拍与伴奏联动"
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
        </div>
      </div>

      {showTrainerDrawer && (
        <div className="hs-fade-in flex flex-wrap items-center gap-3 rounded-lg border border-[#283042] bg-[#0b0e15]/95 px-3 py-2 text-[11px]">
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

          {/* 静音稳拍训练 Gap Click */}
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

          {/* 阶梯自动提速 Speed Trainer */}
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
            <span className="text-slate-500">小节 +</span>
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

          {/* 录音预备拍联动 */}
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
            录音预备拍 (Count-in)
          </label>

          {/* 伴奏倍速同步 */}
          <button
            type="button"
            onClick={onSyncTempoRate}
            title={`按伴奏当前倍速 (${tempoRate.toFixed(2)}x) 缩放当前节拍器 BPM`}
            className="inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-sky-300 hover:bg-sky-500/20"
          >
            <Link2 className="h-3 w-3" />
            <span>同步伴奏倍速 ({tempoRate.toFixed(2)}x)</span>
          </button>

          {/* 练琴计时目标 */}
          <div className="flex items-center gap-1 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
            <span className="text-slate-400">计时提醒:</span>
            <select
              value={goalMinutes}
              onChange={(e) => setGoalMinutes(Number(e.target.value))}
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
        </div>
      )}
    </section>
  );
};
