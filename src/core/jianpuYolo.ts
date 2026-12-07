import type { JianpuOcrResult, RecognizedJianpuLine, SimpleImageData } from './jianpuOcr';

export const YOLO_JIANPU_CLASSES = [
  '0', '1', '2', '3', '4', '5', '6', '7',
  'bar', 'dash', 'dot', 'underline', 'sharp', 'flat',
] as const;

export type YoloJianpuLabel = (typeof YOLO_JIANPU_CLASSES)[number];

export interface YoloDetection {
  label: YoloJianpuLabel;
  classId: number;
  confidence: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const INPUT_SIZE = 640;
let sessionPromise: Promise<import('onnxruntime-web').InferenceSession> | null = null;

async function getYoloSession(): Promise<import('onnxruntime-web').InferenceSession> {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const ort = await import('onnxruntime-web');
      ort.env.wasm.numThreads = 1;
      const modelUrl = '/models/jianpu-yolo.onnx';
      return ort.InferenceSession.create(modelUrl, {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all',
      });
    })().catch((err) => {
      sessionPromise = null;
      throw err;
    });
  }
  return sessionPromise;
}

function iou(a: YoloDetection, b: YoloDetection): number {
  const ix1 = Math.max(a.x1, b.x1);
  const iy1 = Math.max(a.y1, b.y1);
  const ix2 = Math.min(a.x2, b.x2);
  const iy2 = Math.min(a.y2, b.y2);
  const iw = Math.max(0, ix2 - ix1);
  const ih = Math.max(0, iy2 - iy1);
  const inter = iw * ih;
  if (inter <= 0) return 0;
  const areaA = Math.max(1, (a.x2 - a.x1) * (a.y2 - a.y1));
  const areaB = Math.max(1, (b.x2 - b.x1) * (b.y2 - b.y1));
  return inter / (areaA + areaB - inter);
}

function nmsDetections(dets: YoloDetection[], iouThresh = 0.45): YoloDetection[] {
  const sorted = [...dets].sort((a, b) => b.confidence - a.confidence);
  const kept: YoloDetection[] = [];
  for (const d of sorted) {
    let suppressed = false;
    for (const k of kept) {
      // 同类或同属主符号（数字/小节线/升降号）之间做 IoU 抑制；不让 dot/underline 被数字抑制
      const sameGroup =
        k.label === d.label ||
        (k.classId <= 9 && d.classId <= 9);
      if (sameGroup && iou(k, d) > iouThresh) {
        suppressed = true;
        break;
      }
    }
    if (!suppressed) kept.push(d);
  }
  return kept;
}

function validateLineMeasures(tokens: string[], beatsPerMeasure: number): string[] {
  const warnings: string[] = [];
  let measureIdx = 1;
  let curBeats = 0;
  let hasNotes = false;
  for (const tok of tokens) {
    if (tok === '|') {
      if (hasNotes && Math.abs(curBeats - beatsPerMeasure) > 0.08) {
        const diff = Number((curBeats - beatsPerMeasure).toFixed(2));
        warnings.push(
          `第${measureIdx}小节 ${Number(curBeats.toFixed(2))}/${beatsPerMeasure}拍 (${diff > 0 ? `+${diff}` : diff})`
        );
      }
      measureIdx++;
      curBeats = 0;
      hasNotes = false;
      continue;
    }
    const m = tok.match(/\(([0-9]+(?:\.[0-9]+)?)\)$/);
    curBeats += m ? Number(m[1]) : 1;
    hasNotes = true;
  }
  if (hasNotes && Math.abs(curBeats - beatsPerMeasure) > 0.08) {
    const diff = Number((curBeats - beatsPerMeasure).toFixed(2));
    warnings.push(
      `第${measureIdx}小节 ${Number(curBeats.toFixed(2))}/${beatsPerMeasure}拍 (${diff > 0 ? `+${diff}` : diff})`
    );
  }
  return warnings;
}

/** 像素级减时线复核：用于补救小节末尾或窄音符漏检的减时线 */
function detectPixelUnderlinesBelow(
  image: SimpleImageData,
  det: YoloDetection
): number {
  const { width: w, height: h, data } = image;
  const dh = Math.max(6, det.y2 - det.y1);
  const x0 = Math.max(0, Math.floor(det.x1));
  const x1 = Math.min(w - 1, Math.ceil(det.x2));
  const span = x1 - x0 + 1;
  if (span < 4) return 0;

  const y0 = Math.max(0, Math.floor(det.y2 + 1));
  const y1 = Math.min(h - 1, Math.ceil(det.y2 + dh * 0.52));
  if (y1 < y0) return 0;

  const rowThresh = Math.max(3, Math.ceil(span * 0.62));
  let lines = 0;
  let inLine = false;
  for (let y = y0; y <= y1; y++) {
    let dark = 0;
    const rowOff = y * w;
    for (let x = x0; x <= x1; x++) {
      const p = (rowOff + x) * 4;
      const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
      if (lum < 175) dark++;
    }
    if (dark >= rowThresh) {
      if (!inLine) {
        inLine = true;
        lines++;
      }
    } else {
      inLine = false;
    }
  }
  return Math.min(2, lines);
}

/** 像素级附点复核：当小节少 0.25 或 0.5 拍时，检查数字右侧是否有漏检的小附点 */
function detectPixelAugDotRight(
  image: SimpleImageData,
  det: YoloDetection,
  maxRightX: number
): boolean {
  const { width: w, height: h, data } = image;
  const dw = Math.max(4, det.x2 - det.x1);
  const dh = Math.max(6, det.y2 - det.y1);
  const x0 = Math.max(0, Math.floor(det.x2 + 1));
  const x1 = Math.min(w - 1, Math.floor(Math.min(maxRightX, det.x2 + dw * 0.85)));
  const y0 = Math.max(0, Math.floor(det.y1 + dh * 0.35));
  const y1 = Math.min(h - 1, Math.ceil(det.y2 + dh * 0.2));
  if (x1 - x0 < 2 || y1 - y0 < 2) return false;

  let darkCount = 0;
  for (let y = y0; y <= y1; y++) {
    const off = y * w;
    for (let x = x0; x <= x1; x++) {
      const p = (off + x) * 4;
      const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
      if (lum < 175) darkCount++;
    }
  }
  const area = (x1 - x0 + 1) * (y1 - y0 + 1);
  return darkCount >= 3 && darkCount <= Math.max(12, Math.round(area * 0.45));
}

/** 将 YOLO 检测框按空间几何关系组装为 HarpStudio 简谱文本（纯函数，可单独单测） */
export function assembleDetectionsToJianpu(
  detections: YoloDetection[],
  beatsPerMeasure = 4,
  image?: SimpleImageData
): JianpuOcrResult {
  const primaryDigits = detections.filter((d) => d.classId >= 0 && d.classId <= 7);
  if (primaryDigits.length === 0) {
    return { lines: [], notation: '', thresholdUsed: 0, avgConfidence: 0 };
  }

  const heights = primaryDigits.map((d) => d.y2 - d.y1).sort((a, b) => a - b);
  const medianH = heights[Math.floor(heights.length / 2)] || 20;

  // 1. 按垂直中心将主数字聚类为旋律行
  const sortedByY = [...primaryDigits].sort(
    (a, b) => (a.y1 + a.y2) * 0.5 - (b.y1 + b.y2) * 0.5
  );
  const rowClusters: { cy: number; top: number; bottom: number; digits: YoloDetection[] }[] = [];
  for (const d of sortedByY) {
    const cy = (d.y1 + d.y2) * 0.5;
    const last = rowClusters[rowClusters.length - 1];
    if (last && Math.abs(cy - last.cy) <= medianH * 0.85) {
      last.digits.push(d);
      last.cy = last.digits.reduce((s, x) => s + (x.y1 + x.y2) * 0.5, 0) / last.digits.length;
      last.top = Math.min(last.top, d.y1);
      last.bottom = Math.max(last.bottom, d.y2);
    } else {
      rowClusters.push({ cy, top: d.y1, bottom: d.y2, digits: [d] });
    }
  }

  const bars = detections.filter((d) => d.label === 'bar');
  const dashes = detections.filter((d) => d.label === 'dash');
  const dots = detections.filter((d) => d.label === 'dot');
  const underlines = detections.filter((d) => d.label === 'underline');
  const accidentals = detections.filter((d) => d.label === 'sharp' || d.label === 'flat');

  const lines: RecognizedJianpuLine[] = [];

  rowClusters.forEach((row, lineIdx) => {
    const rowTop = row.top - medianH * 0.9;
    const rowBot = row.bottom + medianH * 1.1;

    // 收集属于本行的元素
    const rowBars = bars.filter((b) => {
      const cy = (b.y1 + b.y2) * 0.5;
      return cy >= rowTop && cy <= rowBot;
    });
    const rowDashes = dashes.filter((d) => {
      const cy = (d.y1 + d.y2) * 0.5;
      return cy >= row.top - medianH * 0.2 && cy <= row.bottom + medianH * 0.2;
    });
    const rowDots = dots.filter((d) => {
      const cy = (d.y1 + d.y2) * 0.5;
      return cy >= rowTop && cy <= rowBot;
    });
    const rowUnderlines = underlines.filter((u) => {
      const cy = (u.y1 + u.y2) * 0.5;
      return cy >= row.bottom - medianH * 0.15 && cy <= rowBot;
    });
    const rowAccs = accidentals.filter((a) => {
      const cy = (a.y1 + a.y2) * 0.5;
      return cy >= row.top - medianH * 0.3 && cy <= row.bottom + medianH * 0.3;
    });

    // 合并按 x 排序的水平事件流：数字、小节线、延音线
    type StreamItem =
      | { kind: 'digit'; det: YoloDetection; cx: number }
      | { kind: 'bar'; det: YoloDetection; cx: number }
      | { kind: 'dash'; det: YoloDetection; cx: number };

    const stream: StreamItem[] = [
      ...row.digits.map((det) => ({ kind: 'digit' as const, det, cx: (det.x1 + det.x2) * 0.5 })),
      ...rowBars.map((det) => ({ kind: 'bar' as const, det, cx: (det.x1 + det.x2) * 0.5 })),
      ...rowDashes.map((det) => ({ kind: 'dash' as const, det, cx: (det.x1 + det.x2) * 0.5 })),
    ].sort((a, b) => a.cx - b.cx);

    interface NoteSlot {
      kind: 'note';
      prefix: string;
      dur: number;
      ulCount: number;
      hasAugDot: boolean;
      maxRight: number;
      det: YoloDetection;
    }
    interface BarSlot {
      kind: 'bar';
    }
    const slots: (NoteSlot | BarSlot)[] = [];
    let lastNote: NoteSlot | null = null;
    let noteCount = 0;
    let barCount = 0;
    let confSum = 0;

    for (let si = 0; si < stream.length; si++) {
      const item = stream[si];
      confSum += item.det.confidence;
      if (item.kind === 'bar') {
        lastNote = null;
        slots.push({ kind: 'bar' });
        barCount++;
        continue;
      }
      if (item.kind === 'dash') {
        if (lastNote) lastNote.dur += 1;
        continue;
      }

      // digit
      const d = item.det;
      const dw = Math.max(4, d.x2 - d.x1);
      const dh = Math.max(6, d.y2 - d.y1);
      const nextItem = stream[si + 1];
      const maxRight = nextItem ? (d.x2 + nextItem.det.x1) * 0.5 : d.x2 + dw * 1.4;

      // 1. 左侧升降号 # / b
      const leftAcc = rowAccs.find(
        (a) => a.x2 <= d.x1 + dw * 0.25 && d.x1 - a.x2 <= dw * 1.2
      );
      const accPrefix =
        d.label !== '0' && leftAcc ? (leftAcc.label === 'sharp' ? '#' : 'b') : '';

      // 2. 统计归属于本数字的减时线（水平重叠 >= 35% 且位于数字下方）
      const matchingUnderlines = rowUnderlines.filter((u) => {
        const overlap = Math.min(u.x2, d.x2 + dw * 0.2) - Math.max(u.x1, d.x1 - dw * 0.2);
        return overlap >= dw * 0.35 && (u.y1 + u.y2) * 0.5 > d.y2 - dh * 0.1;
      });
      // 按垂直位置合并同一层横线（防止同一条线被切成两段重复计数）
      const ulLayers: number[] = [];
      for (const u of [...matchingUnderlines].sort((a, b) => a.y1 - b.y1)) {
        const ucy = (u.y1 + u.y2) * 0.5;
        if (!ulLayers.some((ly) => Math.abs(ucy - ly) <= Math.max(3, dh * 0.14))) {
          ulLayers.push(ucy);
        }
      }
      const ulCount = Math.min(2, ulLayers.length);
      let dur = ulCount === 2 ? 0.25 : ulCount === 1 ? 0.5 : 1;

      // 3. 归属高音点、低音点、附点
      let highDots = 0;
      let lowDots = 0;
      let hasAugDot = false;
      for (const dot of rowDots) {
        const dotCx = (dot.x1 + dot.x2) * 0.5;
        const dotCy = (dot.y1 + dot.y2) * 0.5;
        // 附点：位于数字右侧中部/偏下，且在下一个音符左侧
        if (
          dotCx > d.x2 - dw * 0.1 &&
          dotCx <= maxRight &&
          dotCy >= d.y1 + dh * 0.25 &&
          dotCy <= d.y2 + dh * 0.35
        ) {
          hasAugDot = true;
          continue;
        }
        // 高/低音点：水平在数字附近
        if (dotCx >= d.x1 - dw * 0.45 && dotCx <= d.x2 + dw * 0.45) {
          if (dotCy < d.y1 + dh * 0.1) {
            highDots++;
          } else if (dotCy > d.y2 - dh * 0.05) {
            lowDots++;
          }
        }
      }

      if (hasAugDot) dur *= 1.5;
      const oct = highDots > 0 ? Math.min(2, highDots) : -Math.min(2, lowDots);
      const octSuffix = oct > 0 ? "'".repeat(oct) : oct < 0 ? ','.repeat(-oct) : '';
      const slot: NoteSlot = {
        kind: 'note',
        prefix: `${accPrefix}${d.label}${octSuffix}`,
        dur,
        ulCount,
        hasAugDot,
        maxRight,
        det: d,
      };
      slots.push(slot);
      lastNote = slot;
      noteCount++;
    }

    // 按小节分组：双向像素级复核（超出拍数补减时线，不足拍数复核附点与误判减时线）
    if (image) {
      let barNotes: NoteSlot[] = [];
      const reconcileBar = (notes: NoteSlot[]) => {
        if (notes.length === 0) return;
        let sum = notes.reduce((s, n) => s + n.dur, 0);
        if (sum > beatsPerMeasure + 0.08) {
          for (const n of notes) {
            if (sum <= beatsPerMeasure + 0.08) break;
            if (n.ulCount >= 2 || n.dur > 1.51) continue;
            const pixUl = detectPixelUnderlinesBelow(image, n.det);
            if (pixUl > n.ulCount) {
              const nextDur = (pixUl === 2 ? 0.25 : 0.5) * (n.hasAugDot ? 1.5 : 1);
              if (nextDur < n.dur) {
                sum -= n.dur - nextDur;
                n.dur = nextDur;
                n.ulCount = pixUl;
              }
            }
          }
        } else if (sum < beatsPerMeasure - 0.08) {
          // 1) 优先检查是否有音符右侧存在漏检附点（可补回 +0.5 或 +0.25 拍）
          for (const n of notes) {
            if (sum >= beatsPerMeasure - 0.08) break;
            if (n.hasAugDot || n.dur > 1.01) continue;
            if (detectPixelAugDotRight(image, n.det, n.maxRight)) {
              const nextDur = n.dur * 1.5;
              if (sum + (nextDur - n.dur) <= beatsPerMeasure + 0.08) {
                sum += nextDur - n.dur;
                n.dur = nextDur;
                n.hasAugDot = true;
              }
            }
          }
          // 2) 若仍偏少，检查是否有音符误叠了邻居减时线
          if (sum < beatsPerMeasure - 0.08) {
            for (const n of notes) {
              if (sum >= beatsPerMeasure - 0.08) break;
              if (n.ulCount === 0 || n.dur > 1.01) continue;
              const pixUl = detectPixelUnderlinesBelow(image, n.det);
              if (pixUl < n.ulCount) {
                const nextDur = (pixUl === 1 ? 0.5 : 1) * (n.hasAugDot ? 1.5 : 1);
                if (nextDur > n.dur && sum + (nextDur - n.dur) <= beatsPerMeasure + 0.08) {
                  sum += nextDur - n.dur;
                  n.dur = nextDur;
                  n.ulCount = pixUl;
                }
              }
            }
          }
        }
      };
      for (const s of slots) {
        if (s.kind === 'bar') {
          reconcileBar(barNotes);
          barNotes = [];
        } else {
          barNotes.push(s);
        }
      }
      reconcileBar(barNotes);
    }

    const tokens: string[] = slots.map((s) => {
      if (s.kind === 'bar') return '|';
      const d = Number(s.dur.toFixed(2));
      return Math.abs(d - 1) <= 0.02 ? s.prefix : `${s.prefix}(${d})`;
    });

    const notationStr = tokens.join(' ').replace(/(\s*\|\s*){2,}/g, ' | ').trim();
    const avgConf = stream.length > 0 ? Number((confSum / stream.length).toFixed(2)) : 0;
    const isLikelyJianpu = noteCount >= 2 && (barCount >= 1 || avgConf >= 0.45);
    const measureWarnings = isLikelyJianpu
      ? validateLineMeasures(tokens, beatsPerMeasure)
      : [];

    if (notationStr) {
      lines.push({
        lineIndex: lineIdx,
        top: Math.round(row.top),
        bottom: Math.round(row.bottom),
        notation: notationStr,
        isLikelyJianpu,
        confidence: avgConf,
        noteCount,
        barCount,
        measureWarnings,
      });
    }
  });

  const active = lines.filter((l) => l.isLikelyJianpu);
  const finalLines = active.length > 0 ? active : lines;
  return {
    lines,
    notation: finalLines.map((l) => l.notation).join('\n'),
    thresholdUsed: 0,
    avgConfidence:
      finalLines.length > 0
        ? Number((finalLines.reduce((s, l) => s + l.confidence, 0) / finalLines.length).toFixed(2))
        : 0,
  };
}

/** 使用内置 YOLO11n ONNX 模型识别简谱图片 */
export async function recognizeJianpuWithYolo(
  image: SimpleImageData,
  beatsPerMeasure = 4
): Promise<{ result: JianpuOcrResult; detections: YoloDetection[] }> {
  const ort = await import('onnxruntime-web');
  const session = await getYoloSession();

  const { width: srcW, height: srcH, data } = image;
  const scale = Math.min(INPUT_SIZE / srcW, INPUT_SIZE / srcH);
  const newW = Math.max(1, Math.round(srcW * scale));
  const newH = Math.max(1, Math.round(srcH * scale));
  const padX = Math.floor((INPUT_SIZE - newW) / 2);
  const padY = Math.floor((INPUT_SIZE - newH) / 2);

  // Letterbox resize on offscreen canvas -> NCHW float32 [1, 3, 640, 640]
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = srcW;
  srcCanvas.height = srcH;
  const sCtx = srcCanvas.getContext('2d')!;
  const imgData = new ImageData(new Uint8ClampedArray(data), srcW, srcH);
  sCtx.putImageData(imgData, 0, 0);

  const dstCanvas = document.createElement('canvas');
  dstCanvas.width = INPUT_SIZE;
  dstCanvas.height = INPUT_SIZE;
  const dCtx = dstCanvas.getContext('2d', { willReadFrequently: true })!;
  dCtx.fillStyle = 'rgb(114, 114, 114)';
  dCtx.fillRect(0, 0, INPUT_SIZE, INPUT_SIZE);
  dCtx.drawImage(srcCanvas, 0, 0, srcW, srcH, padX, padY, newW, newH);
  const lb = dCtx.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE).data;

  const planeSize = INPUT_SIZE * INPUT_SIZE;
  const inputTensor = new Float32Array(3 * planeSize);
  for (let i = 0; i < planeSize; i++) {
    const p = i * 4;
    inputTensor[i] = lb[p] / 255.0;
    inputTensor[planeSize + i] = lb[p + 1] / 255.0;
    inputTensor[2 * planeSize + i] = lb[p + 2] / 255.0;
  }

  const inputName = session.inputNames[0] || 'images';
  const feeds: Record<string, import('onnxruntime-web').Tensor> = {
    [inputName]: new ort.Tensor('float32', inputTensor, [1, 3, INPUT_SIZE, INPUT_SIZE]),
  };
  const outputs = await session.run(feeds);
  const outName = session.outputNames[0] || 'output0';
  const outTensor = outputs[outName];
  const outData = outTensor.data as Float32Array;
  const [, numChannels, numAnchors] = outTensor.dims; // [1, 18, 8400]
  const numClasses = numChannels - 4;

  const rawDets: YoloDetection[] = [];
  for (let a = 0; a < numAnchors; a++) {
    let bestCls = -1;
    let bestScore = 0;
    for (let c = 0; c < numClasses; c++) {
      const score = outData[(4 + c) * numAnchors + a];
      if (score > bestScore) {
        bestScore = score;
        bestCls = c;
      }
    }
    if (bestCls < 0) continue;
    const minConf = bestCls === 10 || bestCls === 11 ? 0.24 : 0.34;
    if (bestScore < minConf) continue;

    const cx = outData[0 * numAnchors + a];
    const cy = outData[1 * numAnchors + a];
    const bw = outData[2 * numAnchors + a];
    const bh = outData[3 * numAnchors + a];

    const x1 = (cx - bw * 0.5 - padX) / scale;
    const y1 = (cy - bh * 0.5 - padY) / scale;
    const x2 = (cx + bw * 0.5 - padX) / scale;
    const y2 = (cy + bh * 0.5 - padY) / scale;

    rawDets.push({
      label: YOLO_JIANPU_CLASSES[bestCls],
      classId: bestCls,
      confidence: bestScore,
      x1: Math.max(0, x1),
      y1: Math.max(0, y1),
      x2: Math.min(srcW, x2),
      y2: Math.min(srcH, y2),
    });
  }

  const detections = nmsDetections(rawDets, 0.45);
  const result = assembleDetectionsToJianpu(detections, beatsPerMeasure, image);
  return { result, detections };
}
