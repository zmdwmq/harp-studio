import React from 'react';
import { Film, ImagePlus, Sparkles, Video, X } from 'lucide-react';
import { VideoJianpuSubtitle, VideoThemeColors, renderVideoPreviewToCanvas } from '../audio/VideoExporter';
import {
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
} from '../core/harmonicaMap';
import {
  VideoContainerPreference,
  VideoExportConfig,
  VideoLayoutMode,
  VideoResolutionId,
  VideoStageBackdrop,
} from '../core/videoExportPresets';

export interface VideoExportModalProps {
  open: boolean;
  onClose: () => void;
  config: VideoExportConfig;
  onChangeConfig: React.Dispatch<React.SetStateAction<VideoExportConfig>>;
  onStartExport: () => void;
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
  isExporting?: boolean;
}

export const VideoExportModal: React.FC<VideoExportModalProps> = ({
  open,
  onClose,
  config,
  onChangeConfig,
  onStartExport,
  harmonicaType,
  harmonicaKey,
  diatonicTuning,
  chromaticTuning,
  customHolesC,
  title,
  subtitle,
  versionText,
  themeColors,
  labels,
  jianpuSubtitle,
  isExporting = false,
}) => {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [loadedCoverImg, setLoadedCoverImg] = React.useState<HTMLImageElement | null>(null);

  React.useEffect(() => {
    if (!config.customCoverDataUrl) {
      setLoadedCoverImg(null);
      return;
    }
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (alive) setLoadedCoverImg(img);
    };
    img.onerror = () => {
      if (alive) setLoadedCoverImg(null);
    };
    img.src = config.customCoverDataUrl;
    return () => {
      alive = false;
    };
  }, [config.customCoverDataUrl]);

  React.useEffect(() => {
    if (!open || !canvasRef.current) return;
    renderVideoPreviewToCanvas(canvasRef.current, {
      harmonicaType,
      harmonicaKey,
      diatonicTuning,
      chromaticTuning,
      customHolesC,
      title,
      subtitle,
      versionText,
      themeColors,
      labels,
      jianpuSubtitle,
      config,
      coverImage: loadedCoverImg,
    });
  }, [
    open,
    harmonicaType,
    harmonicaKey,
    diatonicTuning,
    chromaticTuning,
    customHolesC,
    title,
    subtitle,
    versionText,
    themeColors,
    labels,
    jianpuSubtitle,
    config,
    loadedCoverImg,
  ]);

  if (!open) return null;

  const handleUploadCover = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        onChangeConfig((prev) => ({
          ...prev,
          backdrop: 'custom_image',
          customCoverDataUrl: dataUrl,
        }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const layoutOptions: { id: VideoLayoutMode; label: string; desc: string }[] = [
    { id: 'stage', label: '16:9 完整舞台', desc: '标题 + 频谱 + 口琴孔位 + 简谱，适合 B站/教学' },
    { id: 'overlay_green', label: '剪映绿幕叠加', desc: '绿幕底 + 底部孔位/简谱条，剪映「色度抠图」叠在实拍视频上' },
    { id: 'overlay_black', label: '剪映纯黑叠加', desc: '纯黑底 + 底部孔位/简谱条，剪映「混合模式→滤色」直接叠加' },
  ];

  const backdropOptions: { id: VideoStageBackdrop; label: string }[] = [
    { id: 'theme', label: '跟随主题' },
    { id: 'midnight', label: '深夜蓝金' },
    { id: 'amber_stage', label: '暖光舞台' },
    { id: 'rose_studio', label: '霓虹棚拍' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#283042] bg-[#141821] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#283042] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-bold text-slate-100">成品视频模板与实时预览</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-2.5">
            <canvas
              ref={canvasRef}
              width={640}
              height={360}
              className="aspect-video w-full rounded-lg border border-[#283042]"
            />
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
              <span>静态帧实时预览（实际导出将同步音画、实时音高孔位与卡拉OK简谱进度）</span>
              <span className="font-mono text-sky-300">
                {config.resolution === '1080p' ? '1920×1080' : '1280×720'}
              </span>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-[#283042] bg-[#0c0e14] p-3">
            <div className="text-xs font-semibold text-slate-300">画面模式</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {layoutOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeConfig((prev) => ({ ...prev, layoutMode: opt.id }))}
                  className={`rounded-lg border p-2.5 text-left transition ${
                    config.layoutMode === opt.id
                      ? 'border-sky-500/60 bg-sky-500/15 text-sky-200'
                      : 'border-[#283042] bg-[#141821] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="mt-0.5 text-[10px] leading-relaxed text-slate-400">{opt.desc}</div>
                </button>
              ))}
            </div>
            {(config.layoutMode === 'overlay_green' || config.layoutMode === 'overlay_black') && (
              <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-300">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {config.layoutMode === 'overlay_green'
                    ? '剪映/PR 技巧：将导出的视频放到画中画轨，使用「抠像 → 色度抠图」吸取绿色背景即可叠在真人竖屏/横屏实拍上。'
                    : '剪映/PR 技巧：将导出的视频放到画中画轨，设置「混合模式 → 滤色」即可消除纯黑底，把孔位与简谱叠在实拍画面下方。'}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-[#283042] bg-[#0c0e14] p-3">
              <div className="text-xs font-semibold text-slate-300">清晰度与格式</div>
              <div className="flex gap-1.5">
                {(
                  [
                    { id: '720p', label: '720p (更快)' },
                    { id: '1080p', label: '1080p (高清)' },
                  ] as { id: VideoResolutionId; label: string }[]
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onChangeConfig((prev) => ({ ...prev, resolution: r.id }))}
                    className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                      config.resolution === r.id
                        ? 'border-sky-500/50 bg-sky-500/20 text-sky-300'
                        : 'border-[#283042] bg-[#141821] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5">
                {(
                  [
                    { id: 'auto_mp4', label: '优先 MP4 (手机/剪映兼容)' },
                    { id: 'webm', label: 'WebM (VP9/VP8)' },
                  ] as { id: VideoContainerPreference; label: string }[]
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onChangeConfig((prev) => ({ ...prev, containerPref: c.id }))}
                    className={`flex-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                      config.containerPref === c.id
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                        : 'border-[#283042] bg-[#141821] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-[#283042] bg-[#0c0e14] p-3">
              <div className="text-xs font-semibold text-slate-300">署名与简谱字幕</div>
              <input
                type="text"
                maxLength={40}
                value={config.creatorSignature}
                onChange={(e) =>
                  onChangeConfig((prev) => ({ ...prev, creatorSignature: e.target.value }))
                }
                placeholder="创作者署名（例如：@张三吹口琴，留空使用默认）"
                className="w-full rounded-lg border border-[#283042] bg-[#141821] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                <label className="flex cursor-pointer items-center gap-1.5 text-slate-300">
                  <input
                    type="checkbox"
                    checked={config.showJianpuBar}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({ ...prev, showJianpuBar: e.target.checked }))
                    }
                    className="rounded"
                  />
                  <span>显示动态简谱字幕条</span>
                </label>
                {jianpuSubtitle && (
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <span>偏移(s):</span>
                    <input
                      type="number"
                      min={-5}
                      max={5}
                      step={0.1}
                      value={config.jianpuOffsetSec}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          jianpuOffsetSec: Number.isFinite(Number(e.target.value))
                            ? Math.max(-5, Math.min(5, Number(e.target.value)))
                            : 0,
                        }))
                      }
                      className="w-16 rounded border border-[#283042] bg-[#141821] px-1.5 py-0.5 font-mono text-xs text-slate-100"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {config.layoutMode === 'stage' && (
            <div className="space-y-2 rounded-xl border border-[#283042] bg-[#0c0e14] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">舞台背景主题</span>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadCover}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/25 transition"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    上传封面图
                  </button>
                  {config.customCoverDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          backdrop: 'theme',
                          customCoverDataUrl: null,
                        }))
                      }
                      className="rounded-lg border border-[#283042] bg-[#141821] px-2 py-1 text-[11px] text-slate-400 hover:text-slate-200"
                    >
                      清除封面
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {backdropOptions.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onChangeConfig((prev) => ({ ...prev, backdrop: b.id }))}
                    className={`rounded-lg border px-3 py-1 text-xs font-medium transition ${
                      config.backdrop === b.id
                        ? 'border-sky-500/50 bg-sky-500/20 text-sky-300'
                        : 'border-[#283042] bg-[#141821] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
                {config.customCoverDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig((prev) => ({ ...prev, backdrop: 'custom_image' }))
                    }
                    className={`rounded-lg border px-3 py-1 text-xs font-medium transition ${
                      config.backdrop === 'custom_image'
                        ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                        : 'border-[#283042] bg-[#141821] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    自定义图片
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#283042] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#283042] bg-[#1b202c] px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition"
          >
            取消
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={onStartExport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-5 py-2 text-xs font-bold text-slate-950 shadow-lg hover:from-emerald-400 hover:to-teal-300 disabled:opacity-40 transition"
          >
            <Video className="h-4 w-4" />
            开始渲染导出
          </button>
        </div>
      </div>
    </div>
  );
};
