import React from 'react';
import { AlertTriangle, Camera, CheckSquare, Cpu, Crop, RotateCcw, Upload, X } from 'lucide-react';
import { ocrHeaderMeta } from '../../adapters/platformAdapter';
import { HARMONICA_KEYS, HarmonicaKey } from '../../core/harmonicaMap';
import { JianpuOcrResult, parseJianpuHeaderMeta, recognizeJianpuFromImageData } from '../../core/jianpuOcr';
import { recognizeJianpuWithYolo } from '../../core/jianpuYolo';

interface JianpuImageImportModalProps {
  defaultSongKey?: HarmonicaKey;
  onImportNotation: (
    notation: string,
    lineCount: number,
    songKey: HarmonicaKey,
    options?: { title?: string; bpm?: number; autoStart?: boolean },
  ) => void;
  onClose: () => void;
}

interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const JianpuImageImportModal: React.FC<JianpuImageImportModalProps> = ({
  defaultSongKey = 'C',
  onImportNotation,
  onClose,
}) => {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const imgRef = React.useRef<HTMLImageElement | null>(null);

  const [imageUrl, setImageUrl] = React.useState<string>('');
  const [engineMode, setEngineMode] = React.useState<'yolo' | 'pixel'>('yolo');
  const [isRecognizing, setIsRecognizing] = React.useState<boolean>(false);
  const [thresholdBias, setThresholdBias] = React.useState<number>(0);
  const [beatsPerMeasure, setBeatsPerMeasure] = React.useState<number>(4);
  const [selectedSongKey, setSelectedSongKey] = React.useState<HarmonicaKey>(defaultSongKey);
  const [cropRect, setCropRect] = React.useState<CropRect | null>(null);
  const [dragStart, setDragStart] = React.useState<{ x: number; y: number } | null>(null);
  const [ocrResult, setOcrResult] = React.useState<JianpuOcrResult | null>(null);
  const [selectedLineIds, setSelectedLineIds] = React.useState<number[]>([]);
  const [editedNotation, setEditedNotation] = React.useState<string>('');
  const [customTitle, setCustomTitle] = React.useState<string>('图片识别简谱');
  const [targetBpm, setTargetBpm] = React.useState<number>(72);
  const [autoHeaderInfo, setAutoHeaderInfo] = React.useState<string>('');
  const [errorMsg, setErrorMsg] = React.useState<string>('');

  const runRecognition = React.useCallback(
    async (bias: number, beats: number, crop: CropRect | null, mode: 'yolo' | 'pixel' = engineMode) => {
      const img = imgRef.current;
      if (!img) return;
      const off = document.createElement('canvas');
      const sx = crop ? Math.max(0, Math.round(crop.x)) : 0;
      const sy = crop ? Math.max(0, Math.round(crop.y)) : 0;
      const sw = crop ? Math.max(10, Math.round(crop.w)) : img.naturalWidth;
      const sh = crop ? Math.max(10, Math.round(crop.h)) : img.naturalHeight;
      const scale = sw > 1600 ? 1600 / sw : sw < 1200 ? Math.min(2.5, 1400 / sw) : 1;
      off.width = Math.max(1, Math.round(sw * scale));
      off.height = Math.max(1, Math.round(sh * scale));
      const ctx = off.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, off.width, off.height);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, off.width, off.height);
      const imageData = ctx.getImageData(0, 0, off.width, off.height);

      setIsRecognizing(true);
      setErrorMsg('');
      let res: JianpuOcrResult;
      try {
        if (mode === 'yolo') {
          const out = await recognizeJianpuWithYolo(imageData, beats);
          res = out.result;
        } else {
          res = recognizeJianpuFromImageData(imageData, {
            thresholdBias: bias,
            beatsPerMeasure: beats,
          });
        }
      } catch (err) {
        if (mode === 'yolo') {
          setErrorMsg(
            `AI 模型推理失败，已自动回退到像素规则引擎 (${err instanceof Error ? err.message : String(err)})`
          );
          res = recognizeJianpuFromImageData(imageData, {
            thresholdBias: bias,
            beatsPerMeasure: beats,
          });
        } else {
          setIsRecognizing(false);
          return;
        }
      }
      setIsRecognizing(false);
      setOcrResult(res);
      const defaultIds = res.lines.filter((l) => l.isLikelyJianpu).map((l) => l.lineIndex);
      const activeIds =
        defaultIds.length > 0 ? defaultIds : res.lines.map((l) => l.lineIndex);
      setSelectedLineIds(activeIds);
      setEditedNotation(
        res.lines
          .filter((l) => activeIds.includes(l.lineIndex))
          .map((l) => l.notation)
          .join('\n')
      );
    },
    [engineMode]
  );

  const drawPreviewCanvas = React.useCallback(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    if (cropRect && cropRect.w > 4 && cropRect.h > 4) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(
        img,
        cropRect.x,
        cropRect.y,
        cropRect.w,
        cropRect.h,
        cropRect.x,
        cropRect.y,
        cropRect.w,
        cropRect.h
      );
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(2, Math.round(canvas.width / 400));
      ctx.strokeRect(cropRect.x, cropRect.y, cropRect.w, cropRect.h);
    }
  }, [cropRect]);

  React.useEffect(() => {
    drawPreviewCanvas();
  }, [drawPreviewCanvas, imageUrl]);

  const loadImageBlob = React.useCallback(
    (file: Blob) => {
      setErrorMsg('');
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = async () => {
        imgRef.current = img;
        setImageUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
        setCropRect(null);
        setAutoHeaderInfo('');

        let nextBeats = beatsPerMeasure;
        // 尝试用系统 OCR 读取图片顶部 28% 页眉的调号 (1=?) 与拍号 (4/4)
        try {
          const hdrCanvas = document.createElement('canvas');
          const hdrH = Math.max(40, Math.round(img.naturalHeight * 0.28));
          const hdrScale = img.naturalWidth < 1000 ? Math.min(2.5, 1100 / img.naturalWidth) : 1;
          hdrCanvas.width = Math.round(img.naturalWidth * hdrScale);
          hdrCanvas.height = Math.round(hdrH * hdrScale);
          const hCtx = hdrCanvas.getContext('2d');
          if (hCtx) {
            hCtx.fillStyle = '#ffffff';
            hCtx.fillRect(0, 0, hdrCanvas.width, hdrCanvas.height);
            hCtx.drawImage(img, 0, 0, img.naturalWidth, hdrH, 0, 0, hdrCanvas.width, hdrCanvas.height);
            const blob = await new Promise<Blob | null>((res) => hdrCanvas.toBlob(res, 'image/png'));
            if (blob) {
              const bytes = new Uint8Array(await blob.arrayBuffer());
              const headerText = await ocrHeaderMeta(bytes);
              if (headerText) {
                const parsed = parseJianpuHeaderMeta(headerText);
                const infoParts: string[] = [];
                if (parsed.songKey) {
                  setSelectedSongKey(parsed.songKey);
                  infoParts.push(`1=${parsed.songKey}`);
                }
                if (parsed.beatsPerMeasure) {
                  nextBeats = parsed.beatsPerMeasure;
                  setBeatsPerMeasure(parsed.beatsPerMeasure);
                  infoParts.push(`${parsed.beatsPerMeasure}/${parsed.beatsPerMeasure === 6 ? 8 : 4}拍`);
                }
                if (infoParts.length > 0) {
                  setAutoHeaderInfo(`页眉识别: ${infoParts.join(' · ')}`);
                }
              }
            }
          }
        } catch {
          // 忽略页眉识别失败，不影响主识别流程
        }

        void runRecognition(thresholdBias, nextBeats, null);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        setErrorMsg('图片加载失败，请确认文件为 PNG/JPG/WEBP 格式');
      };
      img.src = url;
    },
    [beatsPerMeasure, runRecognition, thresholdBias]
  );

  React.useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            loadImageBlob(blob);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadImageBlob]);

  React.useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  const toCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement>): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const toggleLineSelection = (lineIdx: number) => {
    if (!ocrResult) return;
    const next = selectedLineIds.includes(lineIdx)
      ? selectedLineIds.filter((id) => id !== lineIdx)
      : [...selectedLineIds, lineIdx].sort((a, b) => a - b);
    setSelectedLineIds(next);
    setEditedNotation(
      ocrResult.lines
        .filter((l) => next.includes(l.lineIndex))
        .map((l) => l.notation)
        .join('\n')
    );
  };

  const allWarnings = React.useMemo(() => {
    if (!ocrResult) return [];
    return ocrResult.lines
      .filter((l) => selectedLineIds.includes(l.lineIndex))
      .flatMap((l, idx) => l.measureWarnings.map((w) => `第${idx + 1}行 ${w}`));
  }, [ocrResult, selectedLineIds]);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-hs-backdrop p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-hs-border bg-hs-panel shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-hs-border px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-bold text-hs-text">
            <Camera className="h-4 w-4 text-sky-400" />
            <span>本地简谱图片识别（截图 / 电子简谱导入）</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="rounded-hs-control p-1 text-hs-muted hover:bg-hs-surface-hover hover:text-hs-text transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hs-border bg-hs-bg px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/bmp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) loadImageBlob(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1 font-bold text-slate-950 hover:bg-sky-400 transition"
              >
                <Upload className="h-3.5 w-3.5" />
                选择简谱图片
              </button>
              <span className="text-[11px] text-hs-muted">
                支持直接 <kbd className="rounded border border-hs-border bg-hs-surface-3 px-1 text-[10px] text-hs-text">Ctrl+V</kbd> 粘贴截图或拖拽图片到下方区域
              </span>
              {autoHeaderInfo && (
                <span className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                  {autoHeaderInfo}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1 text-[11px] text-hs-sub">
                <Cpu className="h-3 w-3 text-emerald-400" />
                <span>识别引擎</span>
                <select
                  value={engineMode}
                  onChange={(e) => {
                    const m = e.target.value as 'yolo' | 'pixel';
                    setEngineMode(m);
                    if (imgRef.current) void runRecognition(thresholdBias, beatsPerMeasure, cropRect, m);
                  }}
                  className="rounded border border-hs-border bg-hs-panel px-1.5 py-0.5 text-[11px] text-emerald-300"
                >
                  <option value="yolo">AI 符号检测 (YOLO ONNX · 内置)</option>
                  <option value="pixel">轻量像素规则</option>
                </select>
              </label>

              <label className="flex items-center gap-1 text-[11px] text-hs-sub">
                <span>拍号校验</span>
                <select
                  value={beatsPerMeasure}
                  onChange={(e) => {
                    const b = Number(e.target.value);
                    setBeatsPerMeasure(b);
                    if (imgRef.current) runRecognition(thresholdBias, b, cropRect);
                  }}
                  className="rounded border border-hs-border bg-hs-panel px-1.5 py-0.5 text-[11px] text-sky-300"
                >
                  <option value={4}>4/4 (4拍)</option>
                  <option value={3}>3/4 (3拍)</option>
                  <option value={2}>2/4 (2拍)</option>
                  <option value={6}>6/8 (6拍)</option>
                </select>
              </label>

              <label className="flex items-center gap-1 text-[11px] text-hs-sub">
                <span>曲谱调性</span>
                <select
                  value={selectedSongKey}
                  onChange={(e) => setSelectedSongKey(e.target.value as HarmonicaKey)}
                  className="rounded border border-hs-border bg-hs-panel px-1.5 py-0.5 text-[11px] text-amber-300"
                >
                  {HARMONICA_KEYS.map((k) => (
                    <option key={k.key} value={k.key}>
                      1={k.key}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-1.5 text-[11px] text-hs-sub">
                <span>二值化灵敏度</span>
                <input
                  type="range"
                  min={-40}
                  max={40}
                  step={5}
                  value={thresholdBias}
                  onChange={(e) => {
                    const b = Number(e.target.value);
                    setThresholdBias(b);
                    if (imgRef.current) runRecognition(b, beatsPerMeasure, cropRect);
                  }}
                  className="w-20"
                />
                <span className="w-7 font-mono text-[10px] text-hs-muted">{thresholdBias}</span>
              </label>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-rose-200">
              {errorMsg}
            </div>
          )}

          {!imageUrl ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f && f.type.startsWith('image/')) loadImageBlob(f);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="flex h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-hs-border bg-hs-bg/70 text-hs-muted hover:border-sky-500/50 hover:text-hs-text transition"
            >
              <Camera className="h-8 w-8 text-sky-400/80" />
              <div className="font-medium">点击选择简谱图片、拖拽图片到此，或直接 Ctrl+V 粘贴截图</div>
              <div className="text-[11px] text-hs-muted">
                提示：白底黑字的清晰电子版/网页简谱截图识别效果最佳；导入后可拖框裁剪只保留旋律区
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {/* 左侧：图片与拖框裁剪 */}
              <div className="space-y-2 rounded-xl border border-hs-border bg-hs-bg p-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1 font-medium text-hs-sub">
                    <Crop className="h-3.5 w-3.5 text-sky-400" />
                    在图片上拖动鼠标可框选识别区域（避开标题/歌词）
                  </span>
                  {cropRect && (
                    <button
                      type="button"
                      onClick={() => {
                        setCropRect(null);
                        runRecognition(thresholdBias, beatsPerMeasure, null);
                      }}
                      className="inline-flex items-center gap-1 rounded border border-hs-border bg-hs-panel px-2 py-0.5 text-[10px] text-hs-sub hover:text-hs-accent"
                    >
                      <RotateCcw className="h-3 w-3" />
                      重置全图
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-auto rounded-lg border border-hs-border bg-hs-panel p-1">
                  <canvas
                    ref={canvasRef}
                    onMouseDown={(e) => {
                      const pt = toCanvasCoords(e);
                      if (pt) {
                        setDragStart(pt);
                        setCropRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
                      }
                    }}
                    onMouseMove={(e) => {
                      if (!dragStart) return;
                      const pt = toCanvasCoords(e);
                      if (!pt) return;
                      setCropRect({
                        x: Math.min(dragStart.x, pt.x),
                        y: Math.min(dragStart.y, pt.y),
                        w: Math.abs(pt.x - dragStart.x),
                        h: Math.abs(pt.y - dragStart.y),
                      });
                    }}
                    onMouseUp={() => {
                      if (!dragStart) return;
                      setDragStart(null);
                      if (cropRect && cropRect.w > 12 && cropRect.h > 12) {
                        runRecognition(thresholdBias, beatsPerMeasure, cropRect);
                      } else {
                        setCropRect(null);
                      }
                    }}
                    className="max-w-full cursor-crosshair rounded"
                  />
                </div>
              </div>

              {/* 右侧：分行勾选与结果编辑 */}
              <div className="space-y-2 rounded-xl border border-hs-border bg-hs-bg p-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1 font-medium text-hs-text">
                    <CheckSquare className="h-3.5 w-3.5 text-emerald-400" />
                    识别行列表（可取消勾选非旋律行）
                  </span>
                  {ocrResult && (
                    <span className="font-mono text-[10px] text-hs-muted">
                      {isRecognizing
                        ? '正在 AI 识别...'
                        : `置信度 ${Math.round(ocrResult.avgConfidence * 100)}%`}
                    </span>
                  )}
                </div>

                <div className="max-h-32 space-y-1 overflow-y-auto pr-1">
                  {ocrResult && ocrResult.lines.length > 0 ? (
                    ocrResult.lines.map((line) => {
                      const checked = selectedLineIds.includes(line.lineIndex);
                      return (
                        <label
                          key={line.lineIndex}
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2 py-1 text-[11px] ${
                            checked
                              ? 'border-sky-500/40 bg-sky-500/10 text-hs-text'
                              : 'border-hs-border bg-hs-panel text-hs-muted'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleLineSelection(line.lineIndex)}
                              className="rounded"
                            />
                            <span className="font-mono truncate">{line.notation}</span>
                          </div>
                          <span className="shrink-0 font-mono text-[10px] text-hs-muted">
                            {line.noteCount}音
                          </span>
                        </label>
                      );
                    })
                  ) : (
                    <div className="py-4 text-center text-hs-muted">
                      暂未识别到有效简谱行，可尝试拖框裁剪旋律区或调节二值化灵敏度。
                    </div>
                  )}
                </div>

                {allWarnings.length > 0 && (
                  <div className="flex items-start gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[10px] text-amber-200">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <div>
                      拍数校验提示：{allWarnings.slice(0, 3).join('；')}
                      {allWarnings.length > 3 ? ` 等 ${allWarnings.length} 处` : ''}（可在下方微调）
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_110px]">
                  <label className="flex items-center gap-1.5 rounded-hs-control border border-hs-border bg-hs-panel px-2.5 py-1 text-[11px] text-hs-sub">
                    <span className="shrink-0 text-hs-muted">曲名</span>
                    <input
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="图片识别简谱"
                      className="w-full bg-transparent text-hs-text outline-none"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 rounded-hs-control border border-hs-border bg-hs-panel px-2.5 py-1 text-[11px] text-hs-sub">
                    <span className="shrink-0 text-hs-muted">BPM</span>
                    <input
                      type="number"
                      min={40}
                      max={200}
                      value={targetBpm}
                      onChange={(e) => setTargetBpm(Math.max(40, Math.min(200, Number(e.target.value) || 72)))}
                      className="w-full bg-transparent font-mono text-hs-accent outline-none"
                    />
                  </label>
                </div>

                <div>
                  <div className="mb-1 text-[11px] text-hs-muted">
                    简谱结果预览与微调（支持 `1'`, `6,`, `1(0.5)`, `#4`, `|`）：
                  </div>
                  <textarea
                    value={editedNotation}
                    onChange={(e) => setEditedNotation(e.target.value)}
                    rows={4}
                    className="w-full rounded-hs-control border border-hs-border bg-hs-panel p-2 font-mono text-xs text-hs-text focus:border-sky-500 focus:outline-none"
                    placeholder="识别出的简谱将显示在此处..."
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-hs-border bg-hs-bg px-5 py-3">
          <div className="text-[11px] text-slate-500">
            纯本地图像处理，不上传图片到任何服务器
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-hs-control border border-hs-border bg-hs-panel px-3 py-1.5 text-xs text-hs-sub hover:text-hs-text transition"
            >
              取消
            </button>
            <button
              type="button"
              disabled={!editedNotation.trim()}
              onClick={() => {
                onImportNotation(editedNotation.trim(), selectedLineIds.length, selectedSongKey, {
                  title: customTitle.trim() || '图片识别简谱',
                  bpm: targetBpm,
                  autoStart: false,
                });
                onClose();
              }}
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40 transition"
            >
              导入并微调 (1={selectedSongKey})
            </button>
            <button
              type="button"
              disabled={!editedNotation.trim()}
              onClick={() => {
                onImportNotation(editedNotation.trim(), selectedLineIds.length, selectedSongKey, {
                  title: customTitle.trim() || '图片识别简谱',
                  bpm: targetBpm,
                  autoStart: true,
                });
                onClose();
              }}
              className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 transition"
            >
              直接开吹 ⚡
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
