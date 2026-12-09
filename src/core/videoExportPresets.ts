export type VideoLayoutMode = 'stage' | 'overlay_green' | 'overlay_black';
export type VideoResolutionId = '720p' | '1080p';
export type VideoContainerPreference = 'auto_mp4' | 'webm';
export type VideoStageBackdrop = 'theme' | 'midnight' | 'amber_stage' | 'rose_studio' | 'custom_image';

export interface VideoExportConfig {
  layoutMode: VideoLayoutMode;
  resolution: VideoResolutionId;
  containerPref: VideoContainerPreference;
  backdrop: VideoStageBackdrop;
  customCoverDataUrl?: string | null;
  creatorSignature: string;
  showJianpuBar: boolean;
  jianpuOffsetSec: number;
}

export const VIDEO_EXPORT_CONFIG_STORAGE_KEY = 'harpstudio_video_export_cfg_v1';

export const DEFAULT_VIDEO_EXPORT_CONFIG: VideoExportConfig = {
  layoutMode: 'stage',
  resolution: '720p',
  containerPref: 'auto_mp4',
  backdrop: 'theme',
  customCoverDataUrl: null,
  creatorSignature: '',
  showJianpuBar: true,
  jianpuOffsetSec: 0,
};

export function resolveVideoDimensions(resolution: VideoResolutionId): {
  width: number;
  height: number;
  videoBitsPerSecond: number;
} {
  if (resolution === '1080p') {
    return { width: 1920, height: 1080, videoBitsPerSecond: 7_000_000 };
  }
  return { width: 1280, height: 720, videoBitsPerSecond: 3_500_000 };
}

export function pickVideoMimeAndExtension(
  pref: VideoContainerPreference,
  isSupported: (mime: string) => boolean
): { mimeType: string; extension: 'mp4' | 'webm'; usedFallback: boolean } {
  if (pref === 'auto_mp4') {
    const mp4Candidates = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=avc1.4D401E,mp4a.40.2',
      'video/mp4',
    ];
    for (const mime of mp4Candidates) {
      if (isSupported(mime)) {
        return { mimeType: mime, extension: 'mp4', usedFallback: false };
      }
    }
  }

  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const mime of webmCandidates) {
    if (isSupported(mime)) {
      return { mimeType: mime, extension: 'webm', usedFallback: pref === 'auto_mp4' };
    }
  }
  return { mimeType: 'video/webm', extension: 'webm', usedFallback: pref === 'auto_mp4' };
}

export function getVideoExportFileSuffix(config: VideoExportConfig): string {
  if (config.layoutMode === 'overlay_green') {
    return `_OverlayGreen_${config.resolution}`;
  }
  if (config.layoutMode === 'overlay_black') {
    return `_OverlayBlack_${config.resolution}`;
  }
  return `_${config.resolution}`;
}

export function formatVideoConfigSummary(config: VideoExportConfig): string {
  const modeText =
    config.layoutMode === 'overlay_green'
      ? '绿幕叠加'
      : config.layoutMode === 'overlay_black'
        ? '纯黑叠加'
        : '16:9 舞台';
  const containerText = config.containerPref === 'auto_mp4' ? 'MP4优先' : 'WebM';
  return `${modeText} · ${config.resolution} · ${containerText}`;
}

export function loadSavedVideoExportConfig(): VideoExportConfig {
  try {
    const raw = localStorage.getItem(VIDEO_EXPORT_CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_VIDEO_EXPORT_CONFIG };
    const parsed = JSON.parse(raw) as Partial<VideoExportConfig>;
    return {
      layoutMode:
        parsed.layoutMode === 'overlay_green' ||
        parsed.layoutMode === 'overlay_black' ||
        parsed.layoutMode === 'stage'
          ? parsed.layoutMode
          : 'stage',
      resolution: parsed.resolution === '1080p' ? '1080p' : '720p',
      containerPref: parsed.containerPref === 'webm' ? 'webm' : 'auto_mp4',
      backdrop:
        parsed.backdrop === 'midnight' ||
        parsed.backdrop === 'amber_stage' ||
        parsed.backdrop === 'rose_studio' ||
        parsed.backdrop === 'custom_image' ||
        parsed.backdrop === 'theme'
          ? parsed.backdrop
          : 'theme',
      customCoverDataUrl: null,
      creatorSignature:
        typeof parsed.creatorSignature === 'string' ? parsed.creatorSignature.slice(0, 40) : '',
      showJianpuBar: typeof parsed.showJianpuBar === 'boolean' ? parsed.showJianpuBar : true,
      jianpuOffsetSec:
        typeof parsed.jianpuOffsetSec === 'number' && Number.isFinite(parsed.jianpuOffsetSec)
          ? Math.max(-5, Math.min(5, parsed.jianpuOffsetSec))
          : 0,
    };
  } catch {
    return { ...DEFAULT_VIDEO_EXPORT_CONFIG };
  }
}

export function saveVideoExportConfig(cfg: VideoExportConfig): void {
  try {
    const toSave: VideoExportConfig = {
      ...cfg,
      // customCoverDataUrl 不落盘 localStorage，避免超配额
      customCoverDataUrl: null,
    };
    localStorage.setItem(VIDEO_EXPORT_CONFIG_STORAGE_KEY, JSON.stringify(toSave));
  } catch {
    // ignore storage errors
  }
}
