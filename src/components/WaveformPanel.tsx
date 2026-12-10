import React from 'react';
import {
  FolderOpen,
  Play,
  Pause,
  Square,
  Repeat,
  Calculator,
  Compass,
  BookmarkPlus,
  X,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Minimize2,
} from 'lucide-react';
import { BackingPitchEngineStatus, BackingTrackInfo } from '../audio/AudioEngine';
import { isTauriRuntime } from '../adapters/platformAdapter';
import { BackingSectionMarker } from '../core/projectSerializer';
import {
  HARMONICA_POSITIONS,
  HarmonicaKey,
  HarmonicaType,
  SONG_KEYS,
  calculateBackingTransposeSemitones,
} from '../core/harmonicaMap';

import { I18nDict } from '../core/i18n';
import { VOCAL_CUT_PRESETS } from '../core/vocalCut';

interface WaveformPanelProps {
  t: I18nDict;
  compact?: boolean;
  elderMode?: boolean;
  harpType: HarmonicaType;
  harpKey: HarmonicaKey;
  track: BackingTrackInfo | null;
  currentTimeSec: number;
  isPlaying: boolean;
  tempoRate: number;
  pitchSemitones: number;
  loopEnabled: boolean;
  loopA: number;
  loopB: number;
  onImportTrack: () => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onSeek: (sec: number) => void;
  onTempoChange: (tempo: number) => void;
  onPitchChange: (semitones: number) => void;
  onSetLoopA: () => void;
  onSetLoopB: () => void;
  onToggleLoop: () => void;
  onSelectHarpKey?: (key: HarmonicaKey) => void;
  onOpenCircleOfFifths?: () => void;
  sectionMarkers?: BackingSectionMarker[];
  onAddSectionMarker?: (marker: BackingSectionMarker) => void;
  onDeleteSectionMarker?: (id: string) => void;
  onApplySectionRange?: (startSec: number, endSec: number, label: string) => void;
  focusStage?: boolean;
  onToggleFocusStage?: () => void;
  isRecording?: boolean;
  liveRecordingPeaks?: number[];
  vocalCutStrength?: number;
  onVocalCutChange?: (strength: number) => void;
  isBackingStereo?: boolean;
  hqPitchEnabled?: boolean;
  onToggleHqPitch?: (enabled: boolean) => void;
  backingEngineStatus?: BackingPitchEngineStatus;
  showBeatGrid?: boolean;
  onToggleBeatGrid?: (v: boolean) => void;
  snapLoopToBeat?: boolean;
  onToggleSnapLoopToBeat?: (v: boolean) => void;
  onAlignMetronomeToGrid?: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export const WaveformPanel: React.FC<WaveformPanelProps> = ({
  t,
  compact = false,
  elderMode = false,
  harpType,
  harpKey,
  track,
  currentTimeSec,
  isPlaying,
  tempoRate,
  pitchSemitones,
  loopEnabled,
  loopA,
  loopB,
  onImportTrack,
  onTogglePlay,
  onStop,
  onSeek,
  onTempoChange,
  onPitchChange,
  onSetLoopA,
  onSetLoopB,
  onToggleLoop,
  onSelectHarpKey,
  onOpenCircleOfFifths,
  sectionMarkers = [],
  onAddSectionMarker,
  onDeleteSectionMarker,
  onApplySectionRange,
  focusStage = false,
  onToggleFocusStage,
  isRecording = false,
  liveRecordingPeaks = [],
  vocalCutStrength = 0,
  onVocalCutChange,
  isBackingStereo = true,
  hqPitchEnabled = true,
  onToggleHqPitch,
  backingEngineStatus = 'idle',
  showBeatGrid = true,
  onToggleBeatGrid,
  snapLoopToBeat = false,
  onToggleSnapLoopToBeat,
  onAlignMetronomeToGrid,
}) => {
  const [songKeyIdx, setSongKeyIdx] = React.useState(0);
  const [harpPosition, setHarpPosition] = React.useState<number>(1);
  const [customMarkerLabel, setCustomMarkerLabel] = React.useState('');
  const [showKeyHelper, setShowKeyHelper] = React.useState(false);
  const [showMixDrawer, setShowMixDrawer] = React.useState(false);

  const createMarker = (label: string) => {
    if (!track || !onAddSectionMarker) return;
    const hasLoop = loopB > loopA + 0.3;
    const startSec = hasLoop ? loopA : currentTimeSec;
    const endSec = hasLoop ? loopB : Math.min(track.durationSec, startSec + 12);
    if (endSec <= startSec + 0.2) return;
    onAddSectionMarker({
      id: `sec-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      label: label.trim() || '段落',
      startSec: Number(startSec.toFixed(2)),
      endSec: Number(endSec.toFixed(2)),
    });
    setCustomMarkerLabel('');
  };

  const applyKeyConversion = (nextSongIdx: number, nextPos: number) => {
    setSongKeyIdx(nextSongIdx);
    setHarpPosition(nextPos);
    const { semitones } = calculateBackingTransposeSemitones(nextSongIdx, harpKey, nextPos);
    onPitchChange(semitones);
  };

  const convPreview = calculateBackingTransposeSemitones(songKeyIdx, harpKey, harpPosition);

  const handleWaveClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!track) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * track.durationSec);
  };

  const progressPct = track && track.durationSec > 0 ? (currentTimeSec / track.durationSec) * 100 : 0;
  const loopAPct = track && track.durationSec > 0 ? (loopA / track.durationSec) * 100 : 0;
  const loopBPct = track && track.durationSec > 0 ? (loopB / track.durationSec) * 100 : 100;

  const waveCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const bgCacheRef = React.useRef<HTMLCanvasElement | null>(null);
  const fgCacheRef = React.useRef<HTMLCanvasElement | null>(null);
  const [canvasSize, setCanvasSize] = React.useState<{ w: number; h: number }>({ w: 0, h: 0 });

  React.useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(200, Math.floor(rect.width));
      const h = Math.max(48, Math.floor(rect.height));
      setCanvasSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    updateSize();
    const obs = new ResizeObserver(updateSize);
    obs.observe(canvas);
    return () => obs.disconnect();
  }, [track, focusStage]);

  // 离屏预渲染静态包络与节拍网格（播放进度帧仅执行 blit，消除长曲目重绘抖动）
  React.useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas || typeof document === 'undefined' || !track || track.peaks.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const w = canvasSize.w > 0 ? canvasSize.w : Math.max(200, Math.floor(rect.width));
    const h = canvasSize.h > 0 ? canvasSize.h : Math.max(48, Math.floor(rect.height));
    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const bgCanvas = bgCacheRef.current ?? document.createElement('canvas');
    const fgCanvas = fgCacheRef.current ?? document.createElement('canvas');
    bgCacheRef.current = bgCanvas;
    fgCacheRef.current = fgCanvas;
    bgCanvas.width = targetW;
    bgCanvas.height = targetH;
    fgCanvas.width = targetW;
    fgCanvas.height = targetH;

    const bgCtx = bgCanvas.getContext('2d');
    const fgCtx = fgCanvas.getContext('2d');
    if (!bgCtx || !fgCtx) return;

    const midY = h / 2;
    const maxAmp = h * 0.42;
    const peaks = track.peaks;
    const stepX = w / Math.max(1, peaks.length - 1);

    const drawWaveformShape = (
      g: CanvasRenderingContext2D,
      fill: string | CanvasGradient,
      stroke: string
    ) => {
      g.beginPath();
      g.moveTo(0, midY);
      for (let i = 0; i < peaks.length; i++) {
        const x = i * stepX;
        const amp = Math.max(2, peaks[i] * maxAmp);
        g.lineTo(x, midY - amp);
      }
      for (let i = peaks.length - 1; i >= 0; i--) {
        const x = i * stepX;
        const amp = Math.max(2, peaks[i] * maxAmp);
        g.lineTo(x, midY + amp);
      }
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = stroke;
      g.lineWidth = 1;
      g.stroke();
    };

    // 1. 静态背景缓存（基准线 + 拍点/小节线 + 未播放包络）
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bgCtx.clearRect(0, 0, w, h);
    bgCtx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    bgCtx.lineWidth = 1;
    bgCtx.beginPath();
    bgCtx.moveTo(0, midY);
    bgCtx.lineTo(w, midY);
    bgCtx.stroke();

    if (showBeatGrid && track.beatGrid && track.durationSec > 0) {
      const beatCount = track.beatGrid.beatTimesSec.length;
      const avgBeatSpacingPx = beatCount > 0 ? w / beatCount : w;
      if (avgBeatSpacingPx >= 3) {
        bgCtx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        bgCtx.lineWidth = 1;
        for (const bt of track.beatGrid.beatTimesSec) {
          const x = (bt / track.durationSec) * w;
          if (x >= 0 && x <= w) {
            bgCtx.beginPath();
            bgCtx.moveTo(x, 0);
            bgCtx.lineTo(x, h);
            bgCtx.stroke();
          }
        }
      }
      bgCtx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
      bgCtx.lineWidth = 1.25;
      for (const barT of track.beatGrid.barTimesSec) {
        const x = (barT / track.durationSec) * w;
        if (x >= 0 && x <= w) {
          bgCtx.beginPath();
          bgCtx.moveTo(x, 0);
          bgCtx.lineTo(x, h);
          bgCtx.stroke();
        }
      }
    }
    drawWaveformShape(bgCtx, 'rgba(100, 116, 139, 0.28)', 'rgba(148, 163, 184, 0.35)');

    // 2. 静态已播放前景缓存
    fgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fgCtx.clearRect(0, 0, w, h);
    const grad = fgCtx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
    grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.42)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0.72)');
    drawWaveformShape(fgCtx, grad, 'rgba(125, 211, 252, 0.9)');
  }, [track, showBeatGrid, canvasSize.w, canvasSize.h]);

  // 播放进度合成：仅执行 2 次离屏画布图像拷贝，零路径重算
  React.useEffect(() => {
    const canvas = waveCanvasRef.current;
    const bgCanvas = bgCacheRef.current;
    const fgCanvas = fgCacheRef.current;
    if (!canvas || !bgCanvas || !fgCanvas || !track || track.peaks.length === 0) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    if (w <= 0 || h <= 0) return;

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.drawImage(bgCanvas, 0, 0, w, h);

    const progW = Math.max(0, Math.min(w, (progressPct / 100) * w));
    if (progW > 0.5) {
      const srcW = Math.min(fgCanvas.width, Math.round(progW * dpr));
      if (srcW > 0) {
        g.drawImage(fgCanvas, 0, 0, srcW, fgCanvas.height, 0, 0, srcW / dpr, h);
      }
    }
  }, [track, progressPct, showBeatGrid, canvasSize.w, canvasSize.h]);

  if (focusStage) {
    return (
      <section className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#283042] bg-[#141821] px-3.5 py-2 shadow-lg">
        <div className="flex min-w-0 items-center gap-2">
          <button
            onClick={onImportTrack}
            title={t.importBacking}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-300 border border-sky-500/30 hover:bg-sky-500/25 transition"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.importBacking}</span>
          </button>
          <span className="truncate text-xs font-medium text-slate-200 max-w-[180px]">
            {track ? track.name : t.noBacking}
          </span>
        </div>

        <div className="flex min-w-[180px] flex-1 items-center gap-2">
          <button
            onClick={onTogglePlay}
            disabled={!track}
            title="播放 / 暂停 (Space)"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:opacity-40 transition"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            onClick={onStop}
            disabled={!track}
            title="停止"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-sky-400 disabled:opacity-40 transition"
          >
            <Square className="h-3 w-3" />
          </button>
          <div
            onClick={handleWaveClick}
            className="relative h-2 flex-1 cursor-pointer overflow-hidden rounded-full bg-slate-800/80"
            title="点击跳转进度"
          >
            <div
              className="h-full rounded-full bg-sky-400 transition-[width] duration-75"
              style={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }}
            />
          </div>
          <span className="shrink-0 font-mono text-[11px] text-slate-400">
            {formatTime(currentTimeSec)} / {track ? formatTime(track.durationSec) : '00:00'}
          </span>
        </div>

        {onToggleFocusStage && (
          <button
            type="button"
            onClick={onToggleFocusStage}
            title="退出专注舞台模式"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/25 transition"
          >
            <Minimize2 className="h-3 w-3" />
            <span>退出专注</span>
          </button>
        )}
      </section>
    );
  }

  return (
    <section className="shrink-0 rounded-xl border border-[#283042] bg-[#141821] p-4 shadow-lg">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onImportTrack}
            className={`inline-flex items-center gap-2 rounded-lg bg-sky-500/15 font-medium text-sky-300 border border-sky-500/30 hover:bg-sky-500/25 transition ${
              elderMode ? 'px-3.5 py-2 text-sm font-semibold' : 'px-3 py-1.5 text-xs'
            }`}
          >
            <FolderOpen className={elderMode ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
            {t.importBacking}
          </button>
          <span className="text-sm font-medium text-slate-200 truncate max-w-[260px]">
            {track ? track.name : t.noBacking}
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs text-slate-300">
          <span>{formatTime(currentTimeSec)}</span>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">{track ? formatTime(track.durationSec) : '00:00'}</span>
        </div>
      </div>

      {/* 伴奏自动测调与口琴调性推荐 */}
      {track?.detectedKey && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-1.5 text-xs">
          <span className="text-emerald-300">
            智能测调：检测到伴奏约为{' '}
            <strong className="text-emerald-200">
              {track.detectedKey.key}
              {track.detectedKey.mode === 'major' ? ' 大调' : ' 小调'}
            </strong>
            <span className="ml-1.5 text-[11px] text-slate-400">
              （推荐 {track.detectedKey.recommendedPos1Key} 调 1把位
              {harpType === 'diatonic10'
                ? ` / ${track.detectedKey.recommendedPos2Key} 调 2把位`
                : ''}
              ）
            </span>
          </span>
          {onSelectHarpKey && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const dk = track.detectedKey!;
                  onSelectHarpKey(dk.recommendedPos1Key);
                  setSongKeyIdx(dk.relativeMajorIndex);
                  setHarpPosition(1);
                  onPitchChange(0);
                }}
                className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25 transition"
              >
                同步 {track.detectedKey.recommendedPos1Key} 调 (1把位)
              </button>
              {harpType === 'diatonic10' && (
                <button
                  type="button"
                  onClick={() => {
                    const dk = track.detectedKey!;
                    onSelectHarpKey(dk.recommendedPos2Key);
                    setSongKeyIdx(dk.relativeMajorIndex);
                    setHarpPosition(2);
                    onPitchChange(0);
                  }}
                  className="rounded border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25 transition"
                >
                  同步 {track.detectedKey.recommendedPos2Key} 调 (2把位)
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 波形显示区 */}
      <div
        onClick={handleWaveClick}
        className="relative mb-3 flex h-20 cursor-pointer items-center gap-[2px] overflow-hidden rounded-lg border border-[#283042] bg-[#0c0e14] px-2"
      >
        {track ? (
          <>
            {/* AB 循环区间高亮 */}
            {loopEnabled && loopB > loopA && (
              <div
                className="pointer-events-none absolute top-0 bottom-0 bg-emerald-500/10 border-x border-emerald-400/50"
                style={{ left: `${loopAPct}%`, width: `${Math.max(0, loopBPct - loopAPct)}%` }}
              />
            )}

            {/* 段落标签区间标识 */}
            {track.durationSec > 0 &&
              sectionMarkers.map((mk) => {
                const leftPct = Math.max(0, Math.min(100, (mk.startSec / track.durationSec) * 100));
                const widthPct = Math.max(
                  1,
                  Math.min(100 - leftPct, ((mk.endSec - mk.startSec) / track.durationSec) * 100)
                );
                return (
                  <div
                    key={mk.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onApplySectionRange?.(mk.startSec, mk.endSec, mk.label);
                    }}
                    title={`点击吸附「${mk.label}」(${formatTime(mk.startSec)}–${formatTime(mk.endSec)})`}
                    className="absolute top-0 z-10 h-4 truncate rounded-b border-x border-b border-amber-400/50 bg-amber-500/20 px-1 text-[9px] font-semibold text-amber-200 hover:bg-amber-500/35"
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  >
                    {mk.label}
                  </div>
                );
              })}

            <canvas ref={waveCanvasRef} className="h-full w-full block" />

            {/* 播放指针 */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_#fff]"
              style={{ left: `${progressPct}%` }}
            />
          </>
        ) : (
          <div className="flex w-full items-center justify-center text-xs text-slate-500">
            {t.noBackingHint}
          </div>
        )}
      </div>

      {isRecording && liveRecordingPeaks.length > 0 && (
        <div className="mb-3 rounded-lg border border-rose-500/35 bg-rose-950/20 px-2.5 py-1.5">
          <div className="mb-1 flex items-center justify-between text-[10px]">
            <span className="font-semibold text-rose-300">实时录音波形 (Live Take)</span>
            <span className="font-mono text-rose-200/80">
              {liveRecordingPeaks[liveRecordingPeaks.length - 1] >= 0.96 ? '接近削波!' : '采集正常'}
            </span>
          </div>
          <div className="flex h-8 items-center gap-[1.5px] overflow-hidden">
            {liveRecordingPeaks.slice(-140).map((pk, idx) => {
              const pct = Math.max(8, Math.min(100, Math.round(pk * 100)));
              const hot = pk >= 0.96;
              return (
                <div
                  key={idx}
                  className={`flex-1 rounded-full ${hot ? 'bg-amber-400' : 'bg-rose-400/85'}`}
                  style={{ height: `${pct}%` }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* 伴奏控制栏：播放 + AB循环 + 混音/段落展开开关 */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-white/[0.05] bg-[#0b0e15]/90 p-1">
            <button
              onClick={onTogglePlay}
              disabled={!track}
              className={`inline-flex items-center gap-1.5 rounded-md font-semibold active:scale-95 disabled:opacity-40 transition ${
                elderMode ? 'px-3.5 py-2 text-sm' : 'px-3 py-1 text-xs'
              } ${
                isPlaying
                  ? 'bg-sky-500 text-slate-950 shadow-[0_0_12px_rgba(56,189,248,0.45)]'
                  : 'bg-[#1b202c] text-slate-100 hover:bg-slate-700'
              }`}
            >
              {isPlaying ? <Pause className={elderMode ? 'h-4 w-4' : 'h-3.5 w-3.5'} /> : <Play className={elderMode ? 'h-4 w-4' : 'h-3.5 w-3.5'} />}
              {isPlaying ? t.pause : t.playBacking}
            </button>
            <button
              onClick={onStop}
              disabled={!track}
              className={`inline-flex items-center gap-1.5 rounded-md bg-[#1b202c] text-slate-300 hover:bg-slate-700 active:scale-95 disabled:opacity-40 transition ${
                elderMode ? 'px-3.5 py-2 text-sm' : 'px-2.5 py-1 text-xs'
              }`}
            >
              <Square className={elderMode ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
              {t.stop}
            </button>
          </div>

          {(!compact || elderMode) && (
            <div className="flex items-center gap-1 rounded-lg border border-white/[0.05] bg-[#0b0e15]/90 p-1">
              <button
                onClick={onSetLoopA}
                disabled={!track}
                className={`rounded-md bg-[#1b202c] text-slate-300 hover:bg-slate-700 active:scale-95 disabled:opacity-40 transition ${
                  elderMode ? 'px-3.5 py-2 text-sm' : 'px-2 py-1 text-xs'
                }`}
              >
                {t.setA} ({formatTime(loopA)})
              </button>
              <button
                onClick={onSetLoopB}
                disabled={!track}
                className={`rounded-md bg-[#1b202c] text-slate-300 hover:bg-slate-700 active:scale-95 disabled:opacity-40 transition ${
                  elderMode ? 'px-3.5 py-2 text-sm' : 'px-2 py-1 text-xs'
                }`}
              >
                {t.setB} ({formatTime(loopB)})
              </button>
              <button
                onClick={onToggleLoop}
                disabled={!track}
                className={`inline-flex items-center gap-1 rounded-md font-semibold active:scale-95 transition disabled:opacity-40 ${
                  elderMode ? 'px-3.5 py-2 text-sm' : 'px-2.5 py-1 text-xs'
                } ${
                  loopEnabled
                    ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/45 shadow-[0_0_10px_rgba(16,185,129,0.28)]'
                    : 'bg-[#1b202c] text-slate-400 hover:text-slate-200'
                }`}
              >
                <Repeat className={elderMode ? 'h-3.5 w-3.5' : 'h-3 w-3'} />
                {t.abLoop}
              </button>
            </div>
          )}
        </div>

        {(!compact || elderMode) && (
          <button
            type="button"
            onClick={() => setShowMixDrawer((v) => !v)}
            title="展开/收起移调、变速、段落标签与调性换算"
            className={`inline-flex items-center gap-1.5 rounded-lg border font-medium transition ${
              elderMode ? 'px-3.5 py-2 text-sm' : 'px-2.5 py-1 text-[11px]'
            } ${
              showMixDrawer
                ? 'border-sky-400/50 bg-sky-500/15 text-sky-300'
                : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-sky-400/50 hover:text-sky-300'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>
              {pitchSemitones === 0 ? '原调' : `${pitchSemitones > 0 ? '+' : ''}${pitchSemitones}半音`}
              {' · '}
              {tempoRate.toFixed(2)}x
              {!elderMode && vocalCutStrength > 0.001 ? ` · 消原唱 ${Math.round(vocalCutStrength * 100)}%` : ''}
              {!elderMode && sectionMarkers.length > 0 ? ` · ${sectionMarkers.length}段落` : ''}
            </span>
            {showMixDrawer ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        )}
      </div>

      {/* 进阶抽屉：移调变速 + 段落标签 + 调性换算 */}
      {(!compact || elderMode) && showMixDrawer && (
        <div className="hs-fade-in mt-3 space-y-2.5 rounded-xl border border-[#283042] bg-[#0c0e14]/90 p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className={`${elderMode ? 'text-sm' : 'text-xs'} text-slate-400`}>{t.pitchShift}</span>
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={1}
                  value={pitchSemitones}
                  onChange={(e) => onPitchChange(Number(e.target.value))}
                  className={elderMode ? 'w-28' : 'w-24'}
                />
                <button
                  type="button"
                  onClick={() => onPitchChange(0)}
                  title="点击复位为 0 半音"
                  className={`w-14 text-left font-mono ${elderMode ? 'text-sm' : 'text-xs'} transition ${
                    pitchSemitones === 0 ? 'text-slate-400' : 'font-bold text-sky-300 hover:text-sky-200'
                  }`}
                >
                  {pitchSemitones > 0 ? `+${pitchSemitones}` : pitchSemitones} {t.semitoneUnit}
                </button>
              </div>

              <div className="h-3.5 w-px bg-white/[0.08]" />

              <div className="flex items-center gap-2">
                <span className={`${elderMode ? 'text-sm' : 'text-xs'} text-slate-400`}>{t.tempoRate}</span>
                <input
                  type="range"
                  min={0.5}
                  max={1.5}
                  step={0.05}
                  value={tempoRate}
                  onChange={(e) => onTempoChange(Number(e.target.value))}
                  className={elderMode ? 'w-28' : 'w-24'}
                />
                <button
                  type="button"
                  onClick={() => onTempoChange(1)}
                  title="点击复位为 1.00x 原速"
                  className={`w-12 text-left font-mono ${elderMode ? 'text-sm' : 'text-xs'} transition ${
                    tempoRate === 1 ? 'text-slate-400' : 'font-bold text-sky-300 hover:text-sky-200'
                  }`}
                >
                  {tempoRate.toFixed(2)}x
                </button>
              </div>
            </div>

            {!elderMode && (
              <button
                type="button"
                onClick={() => setShowKeyHelper((v) => !v)}
                title="展开/收起伴奏调性与口琴把位换算助手"
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] transition ${
                  showKeyHelper
                    ? 'border-sky-400/50 bg-sky-500/20 text-sky-300'
                    : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-slate-200'
                }`}
              >
                <Calculator className="h-3 w-3" />
                <span>调性换算</span>
              </button>
            )}
          </div>

          {!elderMode && track?.beatGrid && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-sky-300">节拍网格 (Beat Grid):</span>
                <span className="font-mono text-slate-300">
                  ~{track.beatGrid.bpm.toFixed(1)} BPM · 首拍 {track.beatGrid.firstBeatSec.toFixed(2)}s
                </span>
                <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[9px] font-mono text-sky-300">
                  置信 {Math.round(track.beatGrid.confidence * 100)}%
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {onToggleBeatGrid && (
                  <button
                    type="button"
                    onClick={() => onToggleBeatGrid(!showBeatGrid)}
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition ${
                      showBeatGrid
                        ? 'border-sky-500/50 bg-sky-500/20 text-sky-300'
                        : 'border-[#283042] bg-[#141821] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    拍点网格
                  </button>
                )}
                {onToggleSnapLoopToBeat && (
                  <button
                    type="button"
                    onClick={() => onToggleSnapLoopToBeat(!snapLoopToBeat)}
                    title="开启后设 A / 设 B 自动吸附至最近伴奏拍点"
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition ${
                      snapLoopToBeat
                        ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                        : 'border-[#283042] bg-[#141821] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    AB 按拍吸附
                  </button>
                )}
                {onAlignMetronomeToGrid && (
                  <button
                    type="button"
                    onClick={onAlignMetronomeToGrid}
                    title="按当前伴奏网格自动同步节拍器 BPM、第 1 拍相位以及动态简谱/半音阶跟吹速度"
                    className="rounded-md border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/25 transition"
                  >
                    对齐节拍器 &amp; 跟吹
                  </button>
                )}
              </div>
            </div>
          )}

          {!elderMode && onToggleHqPitch && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-medium text-slate-300">变调变速引擎:</span>
                <button
                  type="button"
                  onClick={() => onToggleHqPitch(true)}
                  disabled={!isTauriRuntime()}
                  title={
                    isTauriRuntime()
                      ? '拖动时先用实时引擎试听，停手后自动切入 Rust 相干相位声码器高音质版本，导出全程高音质'
                      : '高音质 Phase Vocoder 引擎仅在 Windows 桌面端可用'
                  }
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition disabled:opacity-45 ${
                    hqPitchEnabled && isTauriRuntime()
                      ? 'border-sky-500/50 bg-sky-500/20 text-sky-300'
                      : 'border-[#283042] bg-[#141821] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  高音质引擎 (Phase Vocoder)
                </button>
                <button
                  type="button"
                  onClick={() => onToggleHqPitch(false)}
                  title="始终使用轻量实时 Worklet，便于 A/B 盲听对比"
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition ${
                    !hqPitchEnabled || !isTauriRuntime()
                      ? 'border-amber-500/50 bg-amber-500/20 text-amber-300'
                      : 'border-[#283042] bg-[#141821] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  实时模式 (Worklet)
                </button>
              </div>

              {(Math.abs(pitchSemitones) > 0.01 || Math.abs(tempoRate - 1) > 0.002) && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#141821] px-2.5 py-0.5 text-[10px]">
                  {backingEngineStatus === 'rendering' ? (
                    <>
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
                      <span className="text-amber-300">高音质渲染中…</span>
                    </>
                  ) : backingEngineStatus === 'ready' ? (
                    <>
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      <span className="text-emerald-300">高音质已就绪（播放与导出已启用）</span>
                    </>
                  ) : backingEngineStatus === 'error' ? (
                    <>
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                      <span className="text-rose-300">高音质异常，已回退实时</span>
                    </>
                  ) : (
                    <>
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                      <span className="text-slate-300">实时模式</span>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {!elderMode && onVocalCutChange && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-medium text-slate-300">伴奏消原唱 (Mid-Side):</span>
                {VOCAL_CUT_PRESETS.map((opt) => {
                  const active = Math.abs(vocalCutStrength - opt.strength) < 0.04;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!track || !isBackingStereo}
                      onClick={() => onVocalCutChange(opt.strength)}
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition disabled:opacity-40 ${
                        active
                          ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                          : 'border-[#283042] bg-[#141821] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
                {track && !isBackingStereo && (
                  <span className="text-[10px] text-amber-300">单声道音频不支持中置消原唱</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={!track || !isBackingStereo}
                  value={vocalCutStrength}
                  onChange={(e) => onVocalCutChange(Number(e.target.value))}
                  title="衰减中置人声频段 (180Hz–5.5kHz)，保留低频鼓点贝斯与立体声伴奏（试听与导出同步生效）"
                  className="w-24 disabled:opacity-40"
                />
                <span className="min-w-[34px] text-right font-mono text-[10px] text-slate-300">
                  {Math.round(vocalCutStrength * 100)}%
                </span>
              </div>
            </div>
          )}

          {!elderMode && track && onAddSectionMarker && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  段落标签:
                </span>
                {sectionMarkers.length === 0 ? (
                  <span className="text-slate-500">
                    设 A-B 区间或点右侧标签一键标记，点击可吸附循环
                  </span>
                ) : (
                  sectionMarkers.map((mk) => (
                    <span
                      key={mk.id}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 pl-2 pr-1 py-0.5 text-amber-200"
                    >
                      <button
                        type="button"
                        onClick={() => onApplySectionRange?.(mk.startSec, mk.endSec, mk.label)}
                        className="hover:text-white font-medium"
                        title="点击吸附 A-B 循环并跳转到该段落"
                      >
                        {mk.label} ({formatTime(mk.startSec)}–{formatTime(mk.endSec)})
                      </button>
                      {onDeleteSectionMarker && (
                        <button
                          type="button"
                          onClick={() => onDeleteSectionMarker(mk.id)}
                          className="rounded p-0.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      )}
                    </span>
                  ))
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {['前奏', '主歌', '副歌', '间奏', 'Solo'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => createMarker(preset)}
                    className="rounded border border-[#283042] bg-[#141821] px-1.5 py-0.5 text-[10px] text-slate-300 hover:border-amber-400 hover:text-amber-200 transition"
                  >
                    +{preset}
                  </button>
                ))}
                <input
                  type="text"
                  value={customMarkerLabel}
                  onChange={(e) => setCustomMarkerLabel(e.target.value)}
                  placeholder="自定义..."
                  className="w-16 rounded border border-[#283042] bg-[#141821] px-1.5 py-0.5 text-[10px] text-slate-200 outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => createMarker(customMarkerLabel || '段落')}
                  className="rounded bg-amber-500/20 border border-amber-500/40 px-2 py-0.5 text-[10px] font-semibold text-amber-300 hover:bg-amber-500/30"
                >
                  标记
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 初学者调性换算助手（高级模式按需展开） */}
      {!compact && !elderMode && showKeyHelper && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Calculator className="h-3.5 w-3.5 text-sky-400" />
            <span className="text-slate-400">{t.keyConvTitle}</span>
            <select
              value={songKeyIdx}
              onChange={(e) => applyKeyConversion(Number(e.target.value), harpPosition)}
              className="rounded border border-[#283042] bg-[#141821] px-2 py-0.5 text-xs text-slate-200"
            >
              {SONG_KEYS.map((k) => (
                <option key={k.index} value={k.index}>
                  {k.name}
                </option>
              ))}
            </select>

            {harpType === 'diatonic10' && (
              <select
                value={harpPosition}
                onChange={(e) => applyKeyConversion(songKeyIdx, Number(e.target.value))}
                className="rounded border border-[#283042] bg-[#141821] px-2 py-0.5 text-xs text-slate-200"
              >
                {HARMONICA_POSITIONS.map((p) => (
                  <option key={p.pos} value={p.pos}>
                    {p.label}
                  </option>
                ))}
              </select>
            )}

            <button
              onClick={() => applyKeyConversion(songKeyIdx, harpPosition)}
              className="rounded bg-sky-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300 border border-sky-500/30 hover:bg-sky-500/30 transition"
            >
              {t.matchHarpKey} {harpKey} {t.harpKeySuffix}
            </button>

            {harpType === 'diatonic10' && onOpenCircleOfFifths && (
              <button
                onClick={onOpenCircleOfFifths}
                className="inline-flex items-center gap-1 rounded border border-[#283042] bg-[#141821] px-2 py-0.5 text-[11px] text-slate-300 hover:border-sky-400 hover:text-sky-300 transition"
              >
                <Compass className="h-3 w-3" />
                5th
              </button>
            )}
          </div>

          <span className="font-mono text-[11px] text-slate-400">
            {t.suggestedShift}{' '}
            <strong className="text-emerald-400">
              {convPreview.semitones > 0 ? `+${convPreview.semitones}` : convPreview.semitones} {t.semitoneUnit}
            </strong>
            （{t.targetKeyPrefix} {convPreview.targetKeyName}）
          </span>
        </div>
      )}
    </section>
  );
};
