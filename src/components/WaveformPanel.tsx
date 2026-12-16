import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  FolderOpen,
  Minimize2,
  Music,
  Pause,
  Play,
  Repeat,
  SlidersHorizontal,
  Square,
} from 'lucide-react';
import { BackingPitchEngineStatus, BackingTrackInfo } from '../audio/AudioEngine';
import { BackingSectionMarker } from '../core/projectSerializer';
import {
  HarmonicaKey,
  HarmonicaType,
  calculateBackingTransposeSemitones,
} from '../core/harmonicaMap';
import { I18nDict } from '../core/i18n';
import { requestProUpgrade, useLicense } from '../core/license';
import { Button, Card } from './ui';
import { WaveformMixDrawer } from './waveform/WaveformMixDrawer';

interface WaveformPanelProps {
  t: I18nDict;
  compact?: boolean;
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

  const { isPro } = useLicense();
  const guardedPitchChange = (nextSemitones: number) => {
    if (!isPro && Math.abs(nextSemitones) > 0.01) {
      requestProUpgrade('backing_ab_loop_pitch_tempo', '伴奏移调与变速不变调');
      return;
    }
    onPitchChange(nextSemitones);
  };
  const guardedTempoChange = (nextTempo: number) => {
    if (!isPro && Math.abs(nextTempo - 1) > 0.002) {
      requestProUpgrade('backing_ab_loop_pitch_tempo', '伴奏移调与变速不变调');
      return;
    }
    onTempoChange(nextTempo);
  };

  const applyKeyConversion = (nextSongIdx: number, nextPos: number) => {
    setSongKeyIdx(nextSongIdx);
    setHarpPosition(nextPos);
    const { semitones } = calculateBackingTransposeSemitones(nextSongIdx, harpKey, nextPos);
    guardedPitchChange(semitones);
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
      <Card
        as="section"
        variant="panel"
        padding="none"
        className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 px-3.5 py-2"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Button
            onClick={onImportTrack}
            variant="accent-soft"
            size="sm"
            title={t.importBacking}
            leftIcon={<FolderOpen className="h-3.5 w-3.5" />}
          >
            <span className="hidden sm:inline">{t.importBacking}</span>
          </Button>
          <span className="truncate text-hs-sm font-medium text-hs-text max-w-[180px]">
            {track ? track.name : t.noBacking}
          </span>
        </div>

        <div className="flex min-w-[180px] flex-1 items-center gap-2">
          <button
            onClick={onTogglePlay}
            disabled={!track}
            title="播放 / 暂停 (Space)"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-hs-control bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:opacity-40 transition duration-hs-fast"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            onClick={onStop}
            disabled={!track}
            title="停止"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-hs-control border border-hs-border bg-hs-bg text-hs-sub hover:border-sky-400 disabled:opacity-40 transition duration-hs-fast"
          >
            <Square className="h-3 w-3" />
          </button>
          <div
            onClick={handleWaveClick}
            className="relative h-2 flex-1 cursor-pointer overflow-hidden rounded-hs-pill bg-hs-surface-1 border border-hs-border"
            title="点击跳转进度"
          >
            <div
              className="h-full rounded-hs-pill bg-sky-400 transition-[width] duration-75"
              style={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }}
            />
          </div>
          <span className="shrink-0 font-mono text-hs-xs text-hs-muted">
            {formatTime(currentTimeSec)} / {track ? formatTime(track.durationSec) : '00:00'}
          </span>
        </div>

        {onToggleFocusStage && (
          <Button
            type="button"
            variant="accent-soft"
            size="sm"
            onClick={onToggleFocusStage}
            title="退出专注舞台模式"
            leftIcon={<Minimize2 className="h-3 w-3" />}
            className="text-hs-xs"
          >
            <span>退出专注</span>
          </Button>
        )}
      </Card>
    );
  }

  return (
    <Card as="section" variant="panel" padding="md" className="shrink-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            onClick={onImportTrack}
            variant="accent-soft"
            size="sm"
            leftIcon={<FolderOpen className="h-3.5 w-3.5" />}
          >
            {t.importBacking}
          </Button>
          <span className="text-hs-md font-medium text-hs-text truncate max-w-[260px]">
            {track ? track.name : t.noBacking}
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-hs-sm text-hs-sub">
          <span>{formatTime(currentTimeSec)}</span>
          <span className="text-hs-muted">/</span>
          <span className="text-hs-muted">{track ? formatTime(track.durationSec) : '00:00'}</span>
        </div>
      </div>

      {/* 伴奏自动测调与口琴调性推荐 */}
      {track?.detectedKey && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-hs-control border border-emerald-500/25 bg-emerald-500/5 px-3 py-1.5 text-hs-sm">
          <span className="text-hs-good-fg">
            智能测调：检测到伴奏约为{' '}
            <strong className="text-emerald-200">
              {track.detectedKey.key}
              {track.detectedKey.mode === 'major' ? ' 大调' : ' 小调'}
            </strong>
            <span className="ml-1.5 text-hs-xs text-hs-muted">
              （推荐 {track.detectedKey.recommendedPos1Key} 调 1把位
              {harpType === 'diatonic10'
                ? ` / ${track.detectedKey.recommendedPos2Key} 调 2把位`
                : ''}
              ）
            </span>
          </span>
          {onSelectHarpKey && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="xs"
                variant="success"
                onClick={() => {
                  const dk = track.detectedKey!;
                  onSelectHarpKey(dk.recommendedPos1Key);
                  setSongKeyIdx(dk.relativeMajorIndex);
                  setHarpPosition(1);
                  onPitchChange(0);
                }}
                className="text-hs-xs"
              >
                同步 {track.detectedKey.recommendedPos1Key} 调 (1把位)
              </Button>
              {harpType === 'diatonic10' && (
                <Button
                  type="button"
                  size="xs"
                  variant="accent-soft"
                  onClick={() => {
                    const dk = track.detectedKey!;
                    onSelectHarpKey(dk.recommendedPos2Key);
                    setSongKeyIdx(dk.relativeMajorIndex);
                    setHarpPosition(2);
                    onPitchChange(0);
                  }}
                  className="text-hs-xs"
                >
                  同步 {track.detectedKey.recommendedPos2Key} 调 (2把位)
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 波形显示区 */}
      <div
        onClick={handleWaveClick}
        className="relative mb-3 flex h-20 cursor-pointer items-center gap-[2px] overflow-hidden rounded-hs-control border border-hs-border bg-hs-bg px-2"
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
                    className="absolute top-0 z-10 h-4 truncate rounded-b border-x border-b border-amber-400/50 bg-amber-500/20 px-1 text-hs-2xs font-semibold text-amber-200 hover:bg-amber-500/35"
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
          <div className="flex w-full items-center justify-center gap-2 text-hs-sm text-hs-muted">
            <Music className="h-4 w-4 shrink-0 opacity-75" />
            <span>{t.noBackingHint}</span>
          </div>
        )}
      </div>

      {isRecording && liveRecordingPeaks.length > 0 && (
        <div className="mb-3 rounded-hs-control border border-rose-500/35 bg-rose-950/20 px-2.5 py-1.5">
          <div className="mb-1 flex items-center justify-between text-hs-2xs">
            <span className="font-semibold text-hs-danger-fg">实时录音波形 (Live Take)</span>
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
          <div className="flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-bg p-1">
            <button
              onClick={onTogglePlay}
              disabled={!track}
              className={`inline-flex items-center gap-1.5 rounded-hs-control px-3 py-1 text-hs-sm font-semibold active:scale-95 disabled:opacity-40 transition duration-hs-fast ${
                isPlaying
                  ? 'bg-sky-500 text-slate-950 shadow-hs-glow'
                  : 'bg-hs-card text-hs-text hover:bg-hs-hover'
              }`}
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isPlaying ? t.pause : t.playBacking}
            </button>
            <button
              onClick={onStop}
              disabled={!track}
              className="inline-flex items-center gap-1.5 rounded-hs-control bg-hs-card px-2.5 py-1 text-hs-sm text-hs-sub hover:bg-hs-hover active:scale-95 disabled:opacity-40 transition duration-hs-fast"
            >
              <Square className="h-3.5 w-3.5" />
              {t.stop}
            </button>
          </div>

          {!compact && (
            <div className="flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-bg p-1">
              <button
                onClick={onSetLoopA}
                disabled={!track}
                className="rounded-hs-control bg-hs-card px-2 py-1 text-hs-sm text-hs-sub hover:bg-hs-hover active:scale-95 disabled:opacity-40 transition duration-hs-fast"
              >
                {t.setA} ({formatTime(loopA)})
              </button>
              <button
                onClick={onSetLoopB}
                disabled={!track}
                className="rounded-hs-control bg-hs-card px-2 py-1 text-hs-sm text-hs-sub hover:bg-hs-hover active:scale-95 disabled:opacity-40 transition duration-hs-fast"
              >
                {t.setB} ({formatTime(loopB)})
              </button>
              <button
                onClick={onToggleLoop}
                disabled={!track}
                className={`inline-flex items-center gap-1 rounded-hs-control px-2.5 py-1 text-hs-sm font-semibold active:scale-95 transition duration-hs-fast disabled:opacity-40 ${
                  loopEnabled
                    ? 'bg-emerald-500/25 text-hs-good-fg border border-emerald-500/45 shadow-[0_0_10px_rgba(16,185,129,0.28)]'
                    : 'bg-hs-card text-hs-muted hover:text-hs-text'
                }`}
              >
                <Repeat className="h-3 w-3" />
                {t.abLoop}
              </button>
            </div>
          )}
        </div>

        {!compact && (
          <Button
            type="button"
            variant="subtle"
            size="sm"
            active={showMixDrawer}
            onClick={() => setShowMixDrawer((v) => !v)}
            title="展开/收起移调、变速、段落标签与调性换算"
            leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
            rightIcon={showMixDrawer ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            className="text-hs-xs"
          >
            <span>
              {pitchSemitones === 0 ? '原调' : `${pitchSemitones > 0 ? '+' : ''}${pitchSemitones}半音`}
              {' · '}
              {tempoRate.toFixed(2)}x
              {vocalCutStrength > 0.001 ? ` · 消原唱 ${Math.round(vocalCutStrength * 100)}%` : ''}
              {sectionMarkers.length > 0 ? ` · ${sectionMarkers.length}段落` : ''}
            </span>
          </Button>
        )}
      </div>

      <WaveformMixDrawer
        t={t}
        compact={compact}
        showMixDrawer={showMixDrawer}
        showKeyHelper={showKeyHelper}
        onToggleKeyHelper={() => setShowKeyHelper((v) => !v)}
        harpType={harpType}
        harpKey={harpKey}
        track={track}
        tempoRate={tempoRate}
        pitchSemitones={pitchSemitones}
        onTempoChange={guardedTempoChange}
        onPitchChange={guardedPitchChange}
        vocalCutStrength={vocalCutStrength}
        onVocalCutChange={onVocalCutChange}
        isBackingStereo={isBackingStereo}
        hqPitchEnabled={hqPitchEnabled}
        onToggleHqPitch={onToggleHqPitch}
        backingEngineStatus={backingEngineStatus}
        showBeatGrid={showBeatGrid}
        onToggleBeatGrid={onToggleBeatGrid}
        snapLoopToBeat={snapLoopToBeat}
        onToggleSnapLoopToBeat={onToggleSnapLoopToBeat}
        onAlignMetronomeToGrid={onAlignMetronomeToGrid}
        sectionMarkers={sectionMarkers}
        onAddSectionMarker={onAddSectionMarker}
        onDeleteSectionMarker={onDeleteSectionMarker}
        onApplySectionRange={onApplySectionRange}
        customMarkerLabel={customMarkerLabel}
        onChangeCustomMarkerLabel={setCustomMarkerLabel}
        onCreateMarker={createMarker}
        songKeyIdx={songKeyIdx}
        harpPosition={harpPosition}
        onApplyKeyConversion={applyKeyConversion}
        convPreview={convPreview}
        onOpenCircleOfFifths={onOpenCircleOfFifths}
        formatTime={formatTime}
      />
    </Card>
  );
};
