import {
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
  getHarmonicaLayout,
  matchFrequencyToHarmonica,
  midiToNoteName,
} from '../core/harmonicaMap';
import { detectPitchYin } from '../core/pitchYin';
import { TabNoteEvent, formatJianpuText } from '../core/tabParser';
import {
  DEFAULT_VIDEO_EXPORT_CONFIG,
  VideoExportConfig,
  pickVideoMimeAndExtension,
  resolveVideoDimensions,
} from '../core/videoExportPresets';

export interface VideoJianpuSubtitle {
  songTitle: string;
  bpm: number;
  songKey: HarmonicaKey;
  notes: TabNoteEvent[];
  displayMode: 'fixed' | 'movable';
  offsetSec?: number;
}

export interface VideoThemeColors {
  bg: string;
  panel: string;
  card: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
}

export interface VideoExportOptions {
  ctx: AudioContext;
  mixBuffer: AudioBuffer;
  harpBuffer: AudioBuffer | null;
  harmonicaType: HarmonicaType;
  harmonicaKey: HarmonicaKey;
  diatonicTuning: DiatonicTuning;
  chromaticTuning: ChromaticTuning;
  customHolesC?: HarmonicaHole[];
  a4Hz: number;
  title: string;
  subtitle: string;
  versionText: string;
  themeColors?: VideoThemeColors;
  labels?: {
    playingText: string;
    holePrefix: string;
  };
  jianpuSubtitle?: VideoJianpuSubtitle;
  config?: VideoExportConfig;
  coverImage?: HTMLImageElement | null;
  onProgress?: (progress: number, elapsedSec: number, totalSec: number) => void;
}

export interface VideoFrameRenderParams {
  holes: HarmonicaHole[];
  match: PitchMatchResult | null;
  barPeaks: number[];
  elapsed: number;
  durationSec: number;
  title: string;
  subtitle: string;
  versionText: string;
  palette: VideoThemeColors;
  playingText: string;
  holePrefix: string;
  jianpuSubtitle?: VideoJianpuSubtitle;
  config: VideoExportConfig;
  coverImage?: HTMLImageElement | null;
}

export interface VideoExportResult {
  blob: Blob;
  extension: 'mp4' | 'webm';
  mimeType: string;
  usedFallback: boolean;
}

const DEFAULT_PALETTE: VideoThemeColors = {
  bg: '#090d16',
  panel: '#111827',
  card: '#0c0e14',
  border: '#334155',
  text: '#f8fafc',
  muted: '#94a3b8',
  accent: '#38bdf8',
};

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function drawRoundedRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + radius, y);
  g.arcTo(x + w, y, x + w, y + h, radius);
  g.arcTo(x + w, y + h, x, y + h, radius);
  g.arcTo(x, y + h, x, y, radius);
  g.arcTo(x, y, x + w, y, radius);
  g.closePath();
}

function drawCoverImage(
  g: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number
): void {
  const iw = img.naturalWidth || img.width || width;
  const ih = img.naturalHeight || img.height || height;
  const scale = Math.max(width / iw, height / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (width - dw) / 2;
  const dy = (height - dh) / 2;
  g.drawImage(img, dx, dy, dw, dh);
}

function drawHarmonicaHolesStrip(
  g: CanvasRenderingContext2D,
  holes: HarmonicaHole[],
  match: PitchMatchResult | null,
  stageX: number,
  stageY: number,
  stageW: number,
  stageH: number,
  cardPaddingY: number,
  solidOverlay: boolean
): void {
  g.fillStyle = solidOverlay ? '#0b0f19' : 'rgba(15, 23, 42, 0.8)';
  drawRoundedRect(g, stageX, stageY, stageW, stageH, 20);
  g.fill();
  g.strokeStyle = solidOverlay ? 'rgba(148, 163, 184, 0.4)' : 'rgba(148, 163, 184, 0.2)';
  g.lineWidth = 1.5;
  g.stroke();

  const holeCount = holes.length;
  const gap = holeCount > 16 ? 6 : 10;
  const cardW = (stageW - 48 - gap * (holeCount - 1)) / holeCount;
  const cardH = stageH - cardPaddingY * 2;
  const startX = stageX + 24;
  const cardY = stageY + cardPaddingY;

  for (let i = 0; i < holeCount; i++) {
    const h = holes[i];
    const cx = startX + i * (cardW + gap);
    const isActive = match?.hole === h.hole;
    const isDraw =
      isActive &&
      (match?.action === 'draw' ||
        match?.action === 'draw_bend' ||
        match?.action === 'slide_draw' ||
        match?.action === 'overdraw');

    g.fillStyle = isActive
      ? isDraw
        ? 'rgba(245, 158, 11, 0.25)'
        : 'rgba(56, 189, 248, 0.25)'
      : solidOverlay
        ? '#121826'
        : 'rgba(12, 14, 20, 0.85)';
    drawRoundedRect(g, cx, cardY, cardW, cardH, 10);
    g.fill();
    g.strokeStyle = isActive
      ? isDraw
        ? '#f59e0b'
        : '#38bdf8'
      : 'rgba(51, 65, 85, 0.8)';
    g.lineWidth = isActive ? 2.5 : 1;
    g.stroke();

    // Blow note
    g.fillStyle = isActive && !isDraw ? '#7dd3fc' : '#94a3b8';
    g.font = `bold ${holeCount > 16 ? 12 : 15}px "Segoe UI", sans-serif`;
    g.textAlign = 'center';
    g.fillText(midiToNoteName(h.blowMidi), cx + cardW / 2, cardY + Math.round(cardH * 0.24));

    // Hole box
    const boxY = cardY + Math.round(cardH * 0.38);
    g.fillStyle = isActive ? (isDraw ? '#f59e0b' : '#38bdf8') : '#1e293b';
    drawRoundedRect(g, cx + cardW * 0.2, boxY, cardW * 0.6, 34, 7);
    g.fill();
    g.fillStyle = isActive ? '#090d16' : '#e2e8f0';
    g.font = `bold ${holeCount > 16 ? 13 : 16}px monospace`;
    g.fillText(h.holeLabel, cx + cardW / 2, boxY + 23);

    // Draw note
    g.fillStyle = isActive && isDraw ? '#fcd34d' : '#cbd5e1';
    g.font = `bold ${holeCount > 16 ? 12 : 15}px "Segoe UI", sans-serif`;
    g.fillText(midiToNoteName(h.drawMidi), cx + cardW / 2, cardY + Math.round(cardH * 0.86));
  }
}

function drawJianpuBar(
  g: CanvasRenderingContext2D,
  jianpuSubtitle: VideoJianpuSubtitle,
  elapsed: number,
  extraOffsetSec: number,
  subBoxY: number,
  subBoxH: number,
  width: number,
  palette: VideoThemeColors,
  solidOverlay: boolean
): void {
  const subNotes = jianpuSubtitle.notes;
  if (subNotes.length === 0) return;

  const songSec = Math.max(0, elapsed - (jianpuSubtitle.offsetSec ?? 0) - extraOffsetSec);
  const curBeat = songSec * (jianpuSubtitle.bpm / 60);
  let activeIdx = subNotes.findIndex(
    (n) => curBeat >= n.startBeat && curBeat < n.startBeat + n.durationBeats
  );
  if (activeIdx < 0) {
    const last = subNotes[subNotes.length - 1];
    activeIdx = curBeat >= last.startBeat + last.durationBeats ? subNotes.length - 1 : 0;
  }

  g.fillStyle = solidOverlay ? 'rgba(10, 14, 22, 0.96)' : 'rgba(12, 14, 20, 0.88)';
  drawRoundedRect(g, 64, subBoxY, width - 128, subBoxH, 16);
  g.fill();
  g.strokeStyle = solidOverlay ? 'rgba(56, 189, 248, 0.45)' : 'rgba(56, 189, 248, 0.3)';
  g.lineWidth = 1.2;
  g.stroke();

  g.textAlign = 'left';
  g.fillStyle = palette.muted;
  g.font = '600 12px "Segoe UI", sans-serif';
  g.fillText(
    `${jianpuSubtitle.songTitle} (1=${jianpuSubtitle.songKey})`,
    82,
    subBoxY + 20
  );

  const winSize = 9;
  const half = Math.floor(winSize / 2);
  const startIdx = Math.max(0, Math.min(subNotes.length - winSize, activeIdx - half));
  const visible = subNotes.slice(startIdx, startIdx + winSize);
  const itemW = 108;
  const itemGap = 10;
  const totalRowW = visible.length * itemW + Math.max(0, visible.length - 1) * itemGap;
  const rowStartX = (width - totalRowW) / 2;

  visible.forEach((n, idx) => {
    const absIdx = startIdx + idx;
    const isCur = absIdx === activeIdx;
    const isPast = absIdx < activeIdx;
    const ix = rowStartX + idx * (itemW + itemGap);
    const iy = subBoxY + 26;
    const ih = 46;

    g.fillStyle = isCur ? 'rgba(56, 189, 248, 0.18)' : 'rgba(30, 41, 59, 0.55)';
    drawRoundedRect(g, ix, iy, itemW, ih, 8);
    g.fill();

    if (isCur) {
      const prog = Math.max(
        0,
        Math.min(1, (curBeat - n.startBeat) / Math.max(0.05, n.durationBeats))
      );
      g.fillStyle = 'rgba(56, 189, 248, 0.28)';
      drawRoundedRect(g, ix, iy, Math.max(6, itemW * prog), ih, 8);
      g.fill();
      g.strokeStyle = palette.accent;
      g.lineWidth = 1.8;
      drawRoundedRect(g, ix, iy, itemW, ih, 8);
      g.stroke();
    }

    g.textAlign = 'center';
    const jText = n.isRest ? '0' : formatJianpuText(n, jianpuSubtitle.displayMode);
    g.fillStyle = isCur ? '#ffffff' : isPast ? '#64748b' : '#e2e8f0';
    g.font = 'bold 20px monospace';
    g.fillText(jText, ix + itemW / 2, iy + (n.lyric ? 24 : 30));

    if (n.lyric) {
      g.fillStyle = isCur ? '#fcd34d' : isPast ? '#64748b' : '#94a3b8';
      g.font = '600 12px "Segoe UI", sans-serif';
      g.fillText(n.lyric.slice(0, 6), ix + itemW / 2, iy + 41);
    }
  });
}

function drawStageBackdrop(
  g: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoThemeColors,
  config: VideoExportConfig,
  coverImage?: HTMLImageElement | null
): void {
  if (config.backdrop === 'custom_image' && coverImage && (coverImage.naturalWidth || coverImage.width)) {
    drawCoverImage(g, coverImage, width, height);
    g.fillStyle = 'rgba(7, 10, 18, 0.58)';
    g.fillRect(0, 0, width, height);
    return;
  }

  const stops: [string, string, string] =
    config.backdrop === 'midnight'
      ? ['#060b18', '#101b38', '#060b18']
      : config.backdrop === 'amber_stage'
        ? ['#1a120b', '#2b1d12', '#140d08']
        : config.backdrop === 'rose_studio'
          ? ['#170b18', '#27122a', '#120814']
          : [palette.bg, palette.panel, palette.bg];

  const bg = g.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, stops[0]);
  bg.addColorStop(0.55, stops[1]);
  bg.addColorStop(1, stops[2]);
  g.fillStyle = bg;
  g.fillRect(0, 0, width, height);
}

/**
 * 在逻辑 1280×720 坐标系下绘制单帧视频（支持完整舞台与剪映绿幕/纯黑叠加条）。
 */
export function renderVideoFrame(
  g: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  params: VideoFrameRenderParams
): void {
  const {
    holes,
    match,
    barPeaks,
    elapsed,
    durationSec,
    title,
    subtitle,
    versionText,
    palette,
    playingText,
    holePrefix,
    jianpuSubtitle,
    config,
    coverImage,
  } = params;

  const width = 1280;
  const height = 720;
  const hasJianpu = Boolean(config.showJianpuBar && jianpuSubtitle && jianpuSubtitle.notes.length > 0);
  const sig = config.creatorSignature.trim();

  g.save();
  g.scale(canvasWidth / width, canvasHeight / height);

  if (config.layoutMode === 'overlay_green' || config.layoutMode === 'overlay_black') {
    g.fillStyle = config.layoutMode === 'overlay_green' ? '#00b140' : '#000000';
    g.fillRect(0, 0, width, height);

    if (hasJianpu && jianpuSubtitle) {
      drawJianpuBar(
        g,
        jianpuSubtitle,
        elapsed,
        config.jianpuOffsetSec,
        398,
        84,
        width,
        DEFAULT_PALETTE,
        true
      );
    }

    drawHarmonicaHolesStrip(g, holes, match, 64, 496, width - 128, 158, 16, true);

    // Compact bottom pill readout
    g.fillStyle = '#0b0f19';
    drawRoundedRect(g, 64, 666, width - 128, 34, 17);
    g.fill();
    g.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    g.lineWidth = 1;
    g.stroke();

    g.textAlign = 'left';
    if (match) {
      const centsText = `${match.centsOffset >= 0 ? '+' : ''}${Math.round(match.centsOffset)}¢`;
      g.fillStyle = '#38bdf8';
      g.font = 'bold 17px "Segoe UI", sans-serif';
      g.fillText(`${holePrefix} ${match.holeLabel} · ${match.noteName} (${centsText})`, 84, 689);
    } else {
      g.fillStyle = '#94a3b8';
      g.font = '600 15px "Segoe UI", sans-serif';
      g.fillText(`${title} · ${subtitle}`, 84, 688);
    }

    if (sig) {
      g.textAlign = 'right';
      g.fillStyle = '#cbd5e1';
      g.font = '600 14px "Segoe UI", sans-serif';
      g.fillText(sig, width - 84, 688);
    }

    g.restore();
    return;
  }

  // Full 16:9 stage mode
  drawStageBackdrop(g, width, height, palette, config, coverImage);

  // Studio frame
  g.strokeStyle = palette.border;
  g.lineWidth = 2;
  drawRoundedRect(g, 28, 28, width - 56, height - 56, 24);
  g.stroke();

  // Header Title & Subtitle
  g.fillStyle = palette.text;
  g.font = 'bold 38px "Segoe UI", system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText(title, 64, 94);

  g.fillStyle = palette.accent;
  g.font = '600 20px "Segoe UI", system-ui, sans-serif';
  g.fillText(subtitle, 64, 130);

  // Top-right badge
  const badgeText = sig ? sig.slice(0, 16) : 'HARPSTUDIO';
  const badgeW = Math.max(186, Math.min(290, badgeText.length * 13 + 72));
  g.fillStyle = 'rgba(15, 23, 42, 0.85)';
  drawRoundedRect(g, width - 64 - badgeW, 62, badgeW, 40, 20);
  g.fill();
  g.strokeStyle = 'rgba(244, 63, 94, 0.45)';
  g.stroke();
  g.fillStyle = '#f43f5e';
  g.beginPath();
  g.arc(width - 64 - badgeW + 26, 82, 6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e2e8f0';
  g.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText(badgeText, width - 64 - badgeW + 42, 87);

  // Spectrum Bars (44 bars)
  const barCount = barPeaks.length;
  const barAreaW = width - 160;
  const barStep = barAreaW / Math.max(1, barCount);
  for (let b = 0; b < barCount; b++) {
    const peak = barPeaks[b] ?? 0;
    const barH = Math.max(8, Math.min(110, peak * 185));
    const bx = 80 + b * barStep + 4;
    const by = 225 - barH / 2;
    const barGrad = g.createLinearGradient(bx, by, bx, by + barH);
    barGrad.addColorStop(0, '#38bdf8');
    barGrad.addColorStop(1, '#818cf8');
    g.fillStyle = barGrad;
    drawRoundedRect(g, bx, by, Math.max(6, barStep - 10), barH, 4);
    g.fill();
  }

  // Harmonica Hole Stage
  const stageY = hasJianpu ? 282 : 315;
  const stageH = hasJianpu ? 184 : 210;
  drawHarmonicaHolesStrip(
    g,
    holes,
    match,
    64,
    stageY,
    width - 128,
    stageH,
    hasJianpu ? 24 : 28,
    false
  );

  // Karaoke Jianpu Bar
  if (hasJianpu && jianpuSubtitle) {
    drawJianpuBar(
      g,
      jianpuSubtitle,
      elapsed,
      config.jianpuOffsetSec,
      478,
      82,
      width,
      palette,
      false
    );
  }

  // Active Note Readout & Timecode
  g.textAlign = 'left';
  if (match) {
    const centsText = `${match.centsOffset >= 0 ? '+' : ''}${Math.round(match.centsOffset)}¢`;
    g.fillStyle = palette.accent;
    g.font = 'bold 26px "Segoe UI", sans-serif';
    g.fillText(`${holePrefix} ${match.holeLabel} · ${match.noteName} (${centsText})`, 64, 590);
  } else {
    g.fillStyle = palette.muted;
    g.font = '600 22px "Segoe UI", sans-serif';
    g.fillText(playingText, 64, 590);
  }

  g.textAlign = 'right';
  g.fillStyle = palette.text;
  g.font = 'bold 20px monospace';
  g.fillText(`${formatClock(elapsed)} / ${formatClock(durationSec)}`, width - 64, 590);

  // Progress track
  const barY = 616;
  const barW = width - 128;
  g.fillStyle = palette.card;
  drawRoundedRect(g, 64, barY, barW, 10, 5);
  g.fill();
  g.fillStyle = palette.accent;
  drawRoundedRect(g, 64, barY, Math.max(10, barW * (elapsed / Math.max(0.1, durationSec))), 10, 5);
  g.fill();

  g.textAlign = 'center';
  g.fillStyle = palette.muted;
  g.font = '500 14px "Segoe UI", sans-serif';
  const footerText = sig
    ? `演奏：${sig} · HarpStudio ${versionText}`
    : `HarpStudio ${versionText} · Harmonica Recording Workstation`;
  g.fillText(footerText, width / 2, 662);

  g.restore();
}

/**
 * 为导出设置弹窗渲染一张静态合成预览帧。
 */
export function renderVideoPreviewToCanvas(
  canvas: HTMLCanvasElement,
  params: {
    harmonicaType: HarmonicaType;
    harmonicaKey: HarmonicaKey;
    diatonicTuning: DiatonicTuning;
    chromaticTuning: ChromaticTuning;
    customHolesC?: HarmonicaHole[];
    title: string;
    subtitle: string;
    versionText: string;
    themeColors?: VideoThemeColors;
    labels?: {
      playingText: string;
      holePrefix: string;
    };
    jianpuSubtitle?: VideoJianpuSubtitle;
    config: VideoExportConfig;
    coverImage?: HTMLImageElement | null;
  }
): void {
  const g = canvas.getContext('2d');
  if (!g) return;
  const holes = getHarmonicaLayout(
    params.harmonicaType,
    params.harmonicaKey,
    params.diatonicTuning,
    params.chromaticTuning,
    params.customHolesC
  );
  const sampleHole = holes[Math.min(holes.length - 1, Math.floor(holes.length * 0.4))];
  const sampleMatch: PitchMatchResult | null = sampleHole
    ? {
        hole: sampleHole.hole,
        holeLabel: sampleHole.holeLabel,
        action: 'blow',
        targetMidi: sampleHole.blowMidi,
        targetHz: 523.25,
        noteName: midiToNoteName(sampleHole.blowMidi),
        centsOffset: 2,
      }
    : null;

  const barPeaks = Array.from({ length: 44 }, (_, i) =>
    0.16 + 0.34 * Math.abs(Math.sin(i * 0.35 + 0.8))
  );

  renderVideoFrame(g, canvas.width, canvas.height, {
    holes,
    match: sampleMatch,
    barPeaks,
    elapsed: 18,
    durationSec: 120,
    title: params.title,
    subtitle: params.subtitle,
    versionText: params.versionText,
    palette: params.themeColors ?? DEFAULT_PALETTE,
    playingText: params.labels?.playingText ?? '♪ Playing...',
    holePrefix: params.labels?.holePrefix ?? 'Hole',
    jianpuSubtitle: params.jianpuSubtitle,
    config: params.config,
    coverImage: params.coverImage,
  });
}

/**
 * 将混音音频与实时口琴孔位舞台动画合成为 720p/1080p MP4 或 WebM 视频。
 */
export function startVideoExport(options: VideoExportOptions): {
  promise: Promise<VideoExportResult>;
  cancel: () => void;
} {
  const {
    ctx,
    mixBuffer,
    harpBuffer,
    harmonicaType,
    harmonicaKey,
    diatonicTuning,
    chromaticTuning,
    customHolesC,
    a4Hz,
    title,
    subtitle,
    versionText,
    themeColors,
    labels,
    jianpuSubtitle,
    config = DEFAULT_VIDEO_EXPORT_CONFIG,
    coverImage,
    onProgress,
  } = options;

  const palette: VideoThemeColors = themeColors ?? DEFAULT_PALETTE;
  const playingText = labels?.playingText ?? '♪ Playing...';
  const holePrefix = labels?.holePrefix ?? 'Hole';

  const { width, height, videoBitsPerSecond } = resolveVideoDimensions(config.resolution);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d')!;

  const holes = getHarmonicaLayout(
    harmonicaType,
    harmonicaKey,
    diatonicTuning,
    chromaticTuning,
    customHolesC
  );
  const analysisBuffer = harpBuffer ?? mixBuffer;
  const analysisSamples = analysisBuffer.getChannelData(0);
  const mixSamples = mixBuffer.getChannelData(0);
  const analysisSr = analysisBuffer.sampleRate;
  const mixSr = mixBuffer.sampleRate;
  const durationSec = mixBuffer.duration;

  const { mimeType, extension, usedFallback } = pickVideoMimeAndExtension(
    config.containerPref,
    (m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)
  );
  const canvasStream = canvas.captureStream(30);
  const audioDest = ctx.createMediaStreamDestination();
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ]);

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond,
    audioBitsPerSecond: 192_000,
  });

  const chunks: Blob[] = [];
  let cancelled = false;
  let rafId = 0;
  let smoothedPitch: number | null = null;

  const src = ctx.createBufferSource();
  src.buffer = mixBuffer;
  src.connect(audioDest);

  const cleanup = () => {
    if (rafId) cancelAnimationFrame(rafId);
    try {
      src.stop();
    } catch {
      // ignore
    }
    src.disconnect();
    audioDest.disconnect();
    combinedStream.getTracks().forEach((t) => t.stop());
  };

  let rejectFn: ((err: Error) => void) | null = null;

  const promise = new Promise<VideoExportResult>((resolve, reject) => {
    rejectFn = reject;
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      cleanup();
      if (cancelled) {
        reject(new Error('EXPORT_CANCELLED'));
      } else {
        resolve({
          blob: new Blob(chunks, { type: mimeType }),
          extension,
          mimeType,
          usedFallback,
        });
      }
    };
    recorder.onerror = () => {
      cleanup();
      reject(new Error('MEDIA_RECORDER_ERROR'));
    };

    const startCtxTime = ctx.currentTime + 0.05;
    recorder.start(250);
    src.start(startCtxTime);

    const analysisWin = new Float32Array(2048);
    const barCount = 44;
    const samplesPerBar = 180;
    const barPeaks = new Array<number>(barCount).fill(0);

    const drawFrame = () => {
      if (cancelled) return;
      const elapsed = Math.max(0, Math.min(durationSec, ctx.currentTime - startCtxTime));
      onProgress?.(Math.min(1, elapsed / Math.max(0.1, durationSec)), elapsed, durationSec);

      let match: PitchMatchResult | null = null;
      const aCenter = Math.floor(elapsed * analysisSr);
      if (aCenter + 2048 < analysisSamples.length) {
        let rms = 0;
        for (let i = 0; i < 2048; i++) {
          const v = analysisSamples[aCenter + i];
          analysisWin[i] = v;
          rms += v * v;
        }
        rms = Math.sqrt(rms / 2048);
        if (rms > 0.012) {
          const yin = detectPitchYin(analysisWin, analysisSr);
          if (yin && yin.confidence >= 0.78) {
            smoothedPitch =
              smoothedPitch === null ? yin.frequency : smoothedPitch * 0.4 + yin.frequency * 0.6;
            match = matchFrequencyToHarmonica(
              smoothedPitch,
              harmonicaType,
              harmonicaKey,
              a4Hz,
              diatonicTuning,
              chromaticTuning,
              customHolesC
            );
          } else {
            smoothedPitch = null;
          }
        } else {
          smoothedPitch = null;
        }
      }

      const mixStart = Math.floor(elapsed * mixSr);
      for (let b = 0; b < barCount; b++) {
        let peak = 0;
        const base = mixStart + b * samplesPerBar;
        for (let k = 0; k < samplesPerBar; k++) {
          const idx = base + k;
          if (idx >= 0 && idx < mixSamples.length) {
            const v = Math.abs(mixSamples[idx]);
            if (v > peak) peak = v;
          }
        }
        barPeaks[b] = peak;
      }

      renderVideoFrame(g, width, height, {
        holes,
        match,
        barPeaks,
        elapsed,
        durationSec,
        title,
        subtitle,
        versionText,
        palette,
        playingText,
        holePrefix,
        jianpuSubtitle,
        config,
        coverImage,
      });

      if (elapsed >= durationSec) {
        if (recorder.state !== 'inactive') recorder.stop();
        return;
      }
      rafId = requestAnimationFrame(drawFrame);
    };

    src.onended = () => {
      if (!cancelled && recorder.state !== 'inactive') {
        onProgress?.(1, durationSec, durationSec);
        recorder.stop();
      }
    };

    rafId = requestAnimationFrame(drawFrame);
  });

  return {
    promise,
    cancel: () => {
      cancelled = true;
      if (recorder.state !== 'inactive') {
        recorder.stop();
      } else {
        cleanup();
        rejectFn?.(new Error('EXPORT_CANCELLED'));
      }
    },
  };
}
