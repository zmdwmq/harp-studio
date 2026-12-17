import React from 'react';
import { Activity, Pause, Play, RotateCcw } from 'lucide-react';
import {
  HarmonicaHole,
  PitchMatchResult,
  hzToMidiFloat,
  midiToNoteName,
} from '../../core/harmonicaMap';
import {
  LivePitchSample,
  analyzeLiveBend,
  analyzeLiveVibrato,
} from '../../core/liveTechniqueAnalyzer';

interface LiveTechniqueScopePanelProps {
  pitchHz: number | null;
  match: PitchMatchResult | null;
  holes: HarmonicaHole[];
  micActive: boolean;
  a4Hz?: number;
}

const WINDOW_MS = 3000;

export const LiveTechniqueScopePanel: React.FC<LiveTechniqueScopePanelProps> = ({
  pitchHz,
  match,
  holes,
  micActive,
  a4Hz = 440,
}) => {
  const [frozen, setFrozen] = React.useState(false);
  const [samples, setSamples] = React.useState<LivePitchSample[]>([]);
  const samplesRef = React.useRef<LivePitchSample[]>([]);

  // 采样当前实时音高帧（每帧约 30-60Hz，保留最近 3.2 秒）
  React.useEffect(() => {
    if (frozen || !micActive) return;
    const now = performance.now();
    const midiFloat =
      pitchHz && pitchHz > 40 ? hzToMidiFloat(pitchHz, a4Hz) : null;
    const nextSample: LivePitchSample = {
      timeMs: now,
      freqHz: pitchHz,
      midiFloat,
      hole: match?.hole ?? null,
      holeLabel: match?.holeLabel ?? null,
      action: match?.action ?? null,
      targetMidi: match?.targetMidi ?? null,
      centsOffset: match?.centsOffset ?? null,
    };

    const cutoff = now - (WINDOW_MS + 250);
    const trimmed = samplesRef.current.filter((s) => s.timeMs >= cutoff);
    trimmed.push(nextSample);
    samplesRef.current = trimmed;
    setSamples(trimmed);
  }, [pitchHz, match, micActive, frozen, a4Hz]);

  const handleClear = () => {
    samplesRef.current = [];
    setSamples([]);
  };

  // 查找当前孔位对应的直音基准 MIDI（用于计算准确压音深度）
  const straightMidi = React.useMemo(() => {
    const targetHoleNum =
      match?.hole ??
      [...samples].reverse().find((s) => s.hole !== null)?.hole ??
      null;
    const targetAction =
      match?.action ??
      [...samples].reverse().find((s) => s.action !== null)?.action ??
      null;
    if (targetHoleNum === null || targetAction === null) return null;
    const h = holes.find((item) => item.hole === targetHoleNum);
    if (!h) return null;
    if (targetAction === 'draw' || targetAction === 'draw_bend') return h.drawMidi;
    if (targetAction === 'blow' || targetAction === 'blow_bend') return h.blowMidi;
    if (targetAction === 'slide_draw' && h.slideDrawMidi) return h.slideDrawMidi;
    if (targetAction === 'slide_blow' && h.slideBlowMidi) return h.slideBlowMidi;
    return null;
  }, [holes, match, samples]);

  const bendMetrics = React.useMemo(
    () => analyzeLiveBend(samples, 1500, straightMidi),
    [samples, straightMidi],
  );
  const vibratoMetrics = React.useMemo(
    () => analyzeLiveVibrato(samples, 1800),
    [samples],
  );

  // 计算 3 秒滚动示波器 SVG 折线
  const latestTime = samples.length > 0 ? samples[samples.length - 1].timeMs : 0;
  const startTime = latestTime - WINDOW_MS;
  const refMidi =
    bendMetrics.baseMidi ??
    straightMidi ??
    [...samples].reverse().find((s) => s.targetMidi !== null)?.targetMidi ??
    72;

  const W = 560;
  const H = 136;
  const padL = 42;
  const padR = 12;
  const padT = 14;
  const padB = 18;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  // 纵轴范围：以直音基准为 0，覆盖 +0.5 到 -2.2 半音（或自动包络）
  const minSemi = -2.2;
  const maxSemi = 0.6;
  const yOfSemi = (semi: number) => {
    const clamped = Math.max(minSemi, Math.min(maxSemi, semi));
    return padT + (1 - (clamped - minSemi) / (maxSemi - minSemi)) * plotH;
  };
  const xOfTime = (t: number) =>
    padL + Math.max(0, Math.min(1, (t - startTime) / WINDOW_MS)) * plotW;

  const curveSegments = React.useMemo(() => {
    const segs: { points: string; isBend: boolean }[] = [];
    let curPts: string[] = [];
    let curBend = false;

    for (const s of samples) {
      if (s.midiFloat === null || s.timeMs < startTime) {
        if (curPts.length > 1) segs.push({ points: curPts.join(' '), isBend: curBend });
        curPts = [];
        continue;
      }
      const semi = s.midiFloat - refMidi;
      const isBend = s.action === 'draw_bend' || s.action === 'blow_bend' || semi <= -0.2;
      const pt = `${xOfTime(s.timeMs).toFixed(1)},${yOfSemi(semi).toFixed(1)}`;
      if (curPts.length > 0 && isBend !== curBend) {
        curPts.push(pt);
        segs.push({ points: curPts.join(' '), isBend: curBend });
        curPts = [pt];
        curBend = isBend;
      } else {
        curBend = isBend;
        curPts.push(pt);
      }
    }
    if (curPts.length > 1) segs.push({ points: curPts.join(' '), isBend: curBend });
    return segs;
  }, [samples, refMidi, startTime]);

  const refLines = [
    { semi: 0, label: '直音 0', color: '#38bdf8' },
    { semi: -0.5, label: '-0.5', color: '#a78bfa' },
    { semi: -1.0, label: '-1.0', color: '#c084fc' },
    { semi: -1.5, label: '-1.5', color: '#e879f9' },
  ];

  // 颤音去趋势迷你波形
  const vibratoWavePts = React.useMemo(() => {
    const arr = vibratoMetrics.detrendedCents;
    if (arr.length < 4) return '';
    const vW = 150;
    const vH = 44;
    const maxAbs = Math.max(25, ...arr.map((v) => Math.abs(v)));
    return arr
      .map((v, i) => {
        const x = (i / (arr.length - 1)) * vW;
        const y = vH / 2 - (v / maxAbs) * (vH / 2 - 4);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [vibratoMetrics.detrendedCents]);

  return (
    <div className="space-y-2.5 rounded-xl border border-[#283042] bg-[#0c0e14] p-3 text-xs">
      {/* 顶部控制与实时状态条 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-sky-300">
            <Activity className="h-3.5 w-3.5 text-purple-400" />
            实时压音轨迹 & 颤音仪
          </span>
          {bendMetrics.holeLabel && (
            <span className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] text-sky-300">
              {bendMetrics.holeLabel} 孔 · 基准 {midiToNoteName(refMidi)}
            </span>
          )}
          <span
            className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${
              bendMetrics.active
                ? 'border-purple-500/40 bg-purple-500/15 text-purple-300'
                : 'border-slate-700 bg-slate-800/60 text-slate-300'
            }`}
          >
            {bendMetrics.bendSemitones <= -0.1
              ? `压音 ${bendMetrics.bendSemitones.toFixed(2)} 半音`
              : `${bendMetrics.lockLabel}`}
          </span>
          {bendMetrics.holdStabilityCents !== null && (
            <span className="rounded border border-slate-700 bg-slate-800/60 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
              稳音 ±{bendMetrics.holdStabilityCents}¢
            </span>
          )}
          {bendMetrics.overshootCents >= 15 && (
            <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[11px] text-amber-300">
              过冲 {bendMetrics.overshootCents}¢
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFrozen((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
              frozen
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                : 'border-[#283042] bg-[#181d28] text-slate-300 hover:border-sky-400'
            }`}
            title="定格当前 3 秒曲线以便仔细复盘"
          >
            {frozen ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            {frozen ? '恢复实时' : '定格画面'}
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 rounded-md border border-[#283042] bg-[#181d28] px-2 py-1 text-[11px] text-slate-400 hover:text-slate-200"
          >
            <RotateCcw className="h-3 w-3" />
            清空
          </button>
        </div>
      </div>

      {/* 上半部分：实时压音轨迹 SVG 示波器 */}
      <div className="rounded-lg border border-[#1f2636] bg-[#080a0f] p-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-32 w-full overflow-visible">
          {refLines.map((line) => {
            const y = yOfSemi(line.semi);
            return (
              <g key={line.label}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke={line.color}
                  strokeWidth={line.semi === 0 ? 1.2 : 1}
                  strokeDasharray={line.semi === 0 ? '4 2' : '3 4'}
                  opacity={line.semi === 0 ? 0.55 : 0.35}
                />
                <text
                  x={padL - 5}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill={line.color}
                  opacity="0.85"
                >
                  {line.label}
                </text>
              </g>
            );
          })}

          {curveSegments.map((seg, i) => (
            <polyline
              key={i}
              fill="none"
              stroke={seg.isBend ? '#c084fc' : '#38bdf8'}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={seg.points}
            />
          ))}

          {!micActive && (
            <text
              x={W / 2}
              y={H / 2 + 4}
              textAnchor="middle"
              fontSize="11"
              fill="#64748b"
            >
              请先开启顶部麦克风以查看实时压音与颤音曲线
            </text>
          )}
        </svg>
      </div>

      {/* 下半部分：实时颤音速率 / 深度仪表盘 */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_1fr_165px]">
        <div className="rounded-lg border border-[#1f2636] bg-[#111520] px-3 py-2">
          <div className="text-[10px] text-slate-400">颤音速率 (理想 4.0–7.0 Hz)</div>
          <div className="mt-0.5 font-mono text-lg font-bold text-emerald-400">
            {vibratoMetrics.active && vibratoMetrics.rateHz !== null
              ? `${vibratoMetrics.rateHz.toFixed(1)} Hz`
              : '--'}
          </div>
        </div>
        <div className="rounded-lg border border-[#1f2636] bg-[#111520] px-3 py-2">
          <div className="text-[10px] text-slate-400">颤音深度 (±音分)</div>
          <div className="mt-0.5 font-mono text-lg font-bold text-sky-400">
            {vibratoMetrics.depthCents !== null ? `±${vibratoMetrics.depthCents}¢` : '--'}
          </div>
        </div>
        <div className="rounded-lg border border-[#1f2636] bg-[#111520] px-3 py-2">
          <div className="text-[10px] text-slate-400">周期规律度</div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="font-mono text-lg font-bold text-purple-300">
              {vibratoMetrics.active && vibratoMetrics.regularityPct !== null
                ? `${vibratoMetrics.regularityPct}%`
                : '--'}
            </span>
            <span className="truncate text-[10px] text-slate-400">
              {vibratoMetrics.statusLabel}
            </span>
          </div>
        </div>
        <div className="flex items-center justify-center rounded-lg border border-[#1f2636] bg-[#080a0f] px-2 py-1">
          {vibratoWavePts ? (
            <svg viewBox="0 0 150 44" className="h-11 w-full">
              <line x1="0" y1="22" x2="150" y2="22" stroke="#1e293b" strokeWidth="1" />
              <polyline
                fill="none"
                stroke="#34d399"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={vibratoWavePts}
              />
            </svg>
          ) : (
            <span className="text-[10px] text-slate-500">颤音波形预览</span>
          )}
        </div>
      </div>
    </div>
  );
};
