import React from 'react';
import { Pause, Play } from 'lucide-react';
import { PitchMatchResult } from '../../core/harmonicaMap';
import type { I18nDict } from '../../core/i18n';

export type StageWaveMode = 'pitch' | 'scope' | 'envelope';

function getWaveModeMeta(t: I18nDict): Record<
  StageWaveMode,
  { label: string; title: string; hint: string }
> {
  const w = t.stageWave;
  return {
    pitch: {
      label: w.pitchLabel,
      title: w.pitchTitle,
      hint: w.pitchHint,
    },
    scope: {
      label: w.scopeLabel,
      title: w.scopeTitle,
      hint: w.scopeHint,
    },
    envelope: {
      label: w.envelopeLabel,
      title: w.envelopeTitle,
      hint: w.envelopeHint,
    },
  };
}

function drawPitchTrajectoryCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  arr: Array<{ cents: number; key: string } | null>,
  maxPoints: number,
): void {
  ctx.clearRect(0, 0, w, h);

  // 中心 ±10¢ 稳定绿区
  const bandTop = h * 0.4;
  const bandHeight = h * 0.2;
  ctx.fillStyle = 'rgba(52, 211, 153, 0.08)';
  ctx.fillRect(0, bandTop, w, bandHeight);

  // 基准线 0¢
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  // ±25¢ 虚线
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  for (const ratio of [0.25, 0.75]) {
    ctx.beginPath();
    ctx.moveTo(0, h * ratio);
    ctx.lineTo(w, h * ratio);
    ctx.stroke();
  }
  ctx.restore();

  // 左侧音分刻度标尺
  ctx.save();
  ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.font = '9px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('+50¢', 4, 8);
  ctx.fillText('0¢', 4, h / 2 - 6);
  ctx.fillText('-50¢', 4, h - 8);
  ctx.restore();

  // 绘制实时音高轨迹折线（带柔和发光与渐变填充）
  const stepX = w / (maxPoints - 1);
  const offsetStart = maxPoints - arr.length;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 1; i < arr.length; i++) {
    const prev = arr[i - 1];
    const curr = arr[i];
    if (!prev || !curr) continue;
    if (prev.key !== curr.key && Math.abs(prev.cents - curr.cents) > 35) continue;

    const x1 = (offsetStart + i - 1) * stepX;
    const y1 = h / 2 - (prev.cents / 50) * (h * 0.44);
    const x2 = (offsetStart + i) * stepX;
    const y2 = h / 2 - (curr.cents / 50) * (h * 0.44);

    const inTune = Math.abs(curr.cents) <= 10;
    const strokeCol = inTune ? '#34d399' : curr.cents < 0 ? '#38bdf8' : '#fbbf24';

    // 渐变阴影填充至中心基准线
    ctx.fillStyle = inTune
      ? 'rgba(52, 211, 153, 0.14)'
      : curr.cents < 0
        ? 'rgba(56, 189, 248, 0.14)'
        : 'rgba(251, 191, 36, 0.14)';
    ctx.beginPath();
    ctx.moveTo(x1, h / 2);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x2, h / 2);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = strokeCol;
    ctx.shadowColor = strokeCol;
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  // 最新音高发光光点
  const last = arr[arr.length - 1];
  if (last) {
    const lx = (offsetStart + arr.length - 1) * stepX;
    const ly = h / 2 - (last.cents / 50) * (h * 0.44);
    const dotCol = Math.abs(last.cents) <= 10 ? '#34d399' : last.cents < 0 ? '#38bdf8' : '#fbbf24';
    ctx.save();
    ctx.fillStyle = dotCol;
    ctx.shadowColor = dotCol;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(lx, ly, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawEnvelopeCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  arr: Array<{ rms: number; peak: number; pitched: boolean }>,
  maxPoints: number,
): void {
  ctx.clearRect(0, 0, w, h);

  // 中心基准线
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  // ±50% 参考虚线
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  for (const ratio of [0.25, 0.75]) {
    ctx.beginPath();
    ctx.moveTo(0, h * ratio);
    ctx.lineTo(w, h * ratio);
    ctx.stroke();
  }
  ctx.restore();

  const slotW = w / maxPoints;
  const barW = Math.max(2, slotW - 1.5);
  const offsetStart = maxPoints - arr.length;
  const maxHalfH = h * 0.44;

  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    // 感知压缩曲线，让正常口琴吹奏音量占据舒适高度
    const norm = Math.min(1, Math.pow(item.rms * 4.5, 0.72));
    if (norm < 0.025) continue;

    const halfBar = Math.max(1.5, norm * maxHalfH);
    const x = (offsetStart + i) * slotW + (slotW - barW) / 2;
    const y = h / 2 - halfBar;

    const isHot = item.peak >= 0.9;
    const color = isHot
      ? 'rgba(251, 191, 36, 0.9)'
      : item.pitched
        ? 'rgba(52, 211, 153, 0.85)'
        : 'rgba(56, 189, 248, 0.65)';

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, barW, halfBar * 2, 1.5);
    ctx.fill();
  }
}

function drawScopeCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  buf: Float32Array | null,
  micPrompt: string,
): void {
  ctx.clearRect(0, 0, w, h);

  // 中心基准线
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  if (!buf || buf.length === 0) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(micPrompt, w / 2, h / 2 - 12);
    return;
  }

  let sumSq = 0;
  let maxAbs = 0;
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i];
    sumSq += v * v;
    const abs = Math.abs(v);
    if (abs > maxAbs) maxAbs = abs;
  }
  const rms = Math.sqrt(sumSq / buf.length);

  if (rms < 0.0025) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 过零点上升沿触发对齐，减少波形左右抖动
  const windowSamples = Math.min(720, Math.floor(buf.length * 0.6));
  const triggerLimit = buf.length - windowSamples - 1;
  let startIdx = 0;
  for (let i = 1; i < triggerLimit; i++) {
    if (buf[i - 1] < 0 && buf[i] >= 0) {
      startIdx = i;
      break;
    }
  }

  const gain = Math.min(4.8, 0.44 / Math.max(maxAbs, 0.06));
  const stepX = w / (windowSamples - 1);

  // 柔和填充
  ctx.fillStyle = 'rgba(56, 189, 248, 0.13)';
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  for (let i = 0; i < windowSamples; i++) {
    const sample = Math.max(-1, Math.min(1, buf[startIdx + i] * gain));
    const x = i * stepX;
    const y = h / 2 - sample * (h * 0.44);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h / 2);
  ctx.closePath();
  ctx.fill();

  // 发光示波曲线
  ctx.save();
  ctx.strokeStyle = maxAbs >= 0.9 ? '#fbbf24' : '#38bdf8';
  ctx.shadowColor = maxAbs >= 0.9 ? '#fbbf24' : '#38bdf8';
  ctx.shadowBlur = 7;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < windowSamples; i++) {
    const sample = Math.max(-1, Math.min(1, buf[startIdx + i] * gain));
    const x = i * stepX;
    const y = h / 2 - sample * (h * 0.44);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

export interface PitchTrajectoryPanelProps {
  t: I18nDict;
  match: PitchMatchResult | null;
  pitchHz: number | null;
  rms: number;
  peak: number;
  getAnalyser?: () => AnalyserNode | null;
  waveMode: StageWaveMode;
  onChangeWaveMode: (mode: StageWaveMode) => void;
}

/**
 * 孔位舞台底部的三模式实时监测面板（音高轨迹 / 实时声波 / 呼吸力度）。
 */
export const PitchTrajectoryPanel: React.FC<PitchTrajectoryPanelProps> = ({
  t,
  match,
  pitchHz,
  rms,
  peak,
  getAnalyser,
  waveMode,
  onChangeWaveMode,
}) => {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const historyRef = React.useRef<Array<{ cents: number; key: string } | null>>([]);
  const envHistoryRef = React.useRef<Array<{ rms: number; peak: number; pitched: boolean }>>([]);
  const scopeBufRef = React.useRef<Float32Array<ArrayBuffer> | null>(null);
  const [frozen, setFrozen] = React.useState(false);
  const maxPoints = 140;

  // 始终记录音高轨迹历史，切换模式时不断档（定格时暂停更新）
  React.useEffect(() => {
    if (frozen) return;
    const arr = historyRef.current;
    if (match && pitchHz) {
      const clamped = Math.max(-50, Math.min(50, match.centsOffset));
      arr.push({ cents: clamped, key: `${match.hole}-${match.action}` });
    } else {
      arr.push(null);
    }
    if (arr.length > maxPoints) {
      arr.splice(0, arr.length - maxPoints);
    }

    if (waveMode !== 'pitch') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawPitchTrajectoryCanvas(ctx, canvas.width, canvas.height, arr, maxPoints);
  }, [match, pitchHz, waveMode, frozen]);

  // 始终记录呼吸力度包络历史（定格时暂停更新）
  React.useEffect(() => {
    if (frozen) return;
    const arr = envHistoryRef.current;
    arr.push({ rms, peak, pitched: Boolean(match && pitchHz) });
    if (arr.length > maxPoints) {
      arr.splice(0, arr.length - maxPoints);
    }

    if (waveMode !== 'envelope') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawEnvelopeCanvas(ctx, canvas.width, canvas.height, arr, maxPoints);
  }, [rms, peak, match, pitchHz, waveMode, frozen]);

  // 实时声波示波器动画循环（仅在 scope 模式且未定格时运行）
  React.useEffect(() => {
    if (waveMode !== 'scope' || frozen) return;
    let rafId = 0;

    const renderFrame = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const analyser = getAnalyser?.() ?? null;
          if (analyser) {
            if (!scopeBufRef.current || scopeBufRef.current.length !== analyser.fftSize) {
              scopeBufRef.current = new Float32Array(analyser.fftSize);
            }
            analyser.getFloatTimeDomainData(scopeBufRef.current);
            drawScopeCanvas(ctx, canvas.width, canvas.height, scopeBufRef.current, t.stageWave.scopeMicPrompt);
          } else {
            drawScopeCanvas(ctx, canvas.width, canvas.height, null, t.stageWave.scopeMicPrompt);
          }
        }
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [waveMode, getAnalyser, t.stageWave.scopeMicPrompt, frozen]);

  const metaByMode = React.useMemo(() => getWaveModeMeta(t), [t]);
  const meta = metaByMode[waveMode];

  return (
    <div className="rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-2">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-slate-300">{meta.title}</span>
          <span className="font-mono text-[10px] text-slate-500">{meta.hint}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFrozen((v) => !v)}
            title={frozen ? '恢复实时滚动' : '定格当前波形以便查看细节'}
            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-medium transition ${
              frozen
                ? 'border-amber-500/50 bg-amber-500/20 text-hs-warn-fg'
                : 'border-[#283042] bg-[#141821] text-slate-400 hover:text-slate-200'
            }`}
          >
            {frozen ? <Play className="h-2.5 w-2.5" /> : <Pause className="h-2.5 w-2.5" />}
            {frozen ? '继续' : '定格'}
          </button>
          <div className="inline-flex items-center rounded border border-[#283042] bg-[#141821] p-0.5 text-[10px]">
            {(['pitch', 'scope', 'envelope'] as StageWaveMode[]).map((mode) => {
              const active = waveMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeWaveMode(mode)}
                  className={`rounded px-2 py-0.5 font-medium transition ${
                    active
                      ? 'bg-sky-500/20 text-hs-accent shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {metaByMode[mode].label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        width={760}
        height={64}
        className="h-16 w-full rounded bg-[#080a0f]"
      />
    </div>
  );
};
