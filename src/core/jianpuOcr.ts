/**
 * 纯本地简谱图片识别引擎（基础版）
 * 流程：灰度化 -> Otsu 自适应二值化 -> 水平投影切分乐谱行 -> 垂直投影切分音符列
 *      -> 单列上/中/下三层解析（高音点 / 主数字与升降号 / 减时线与低音点）-> 小节拍数校验
 */

export interface SimpleImageData {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface JianpuOcrOptions {
  /** 二值化阈值偏移（-60 ~ +60，正值更敏感，适合浅色字迹） */
  thresholdBias?: number;
  /** 每小节期望拍数，用于校验（默认 4，对应 4/4 拍） */
  beatsPerMeasure?: number;
}

export interface RecognizedJianpuLine {
  lineIndex: number;
  top: number;
  bottom: number;
  notation: string;
  isLikelyJianpu: boolean;
  confidence: number;
  noteCount: number;
  barCount: number;
  measureWarnings: string[];
}

export interface JianpuOcrResult {
  lines: RecognizedJianpuLine[];
  notation: string;
  thresholdUsed: number;
  avgConfidence: number;
}

type SymbolLabel = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '#' | 'b';

const TW = 12;
const TH = 16;

interface NormalizedTemplate {
  label: SymbolLabel;
  bitmap: Float32Array;
}

/** 轻量内置标准 12x16 字体模板（供无 DOM 环境或兜底匹配使用） */
const FALLBACK_GLYPH_PATTERNS: Record<SymbolLabel, string[]> = {
  '0': [
    '....####....',
    '..########..',
    '.###....###.',
    '###......###',
    '##........##',
    '##........##',
    '##........##',
    '##........##',
    '##........##',
    '##........##',
    '##........##',
    '##........##',
    '###......###',
    '.###....###.',
    '..########..',
    '....####....',
  ],
  '1': [
    '.....###....',
    '....####....',
    '..######....',
    '.###.###....',
    '.....###....',
    '.....###....',
    '.....###....',
    '.....###....',
    '.....###....',
    '.....###....',
    '.....###....',
    '.....###....',
    '.....###....',
    '.....###....',
    '..########..',
    '..########..',
  ],
  '2': [
    '..#######...',
    '.#########..',
    '###.....###.',
    '##.......##.',
    '.........##.',
    '........###.',
    '.......###..',
    '......###...',
    '.....###....',
    '....###.....',
    '...###......',
    '..###.......',
    '.###........',
    '###.........',
    '###########.',
    '###########.',
  ],
  '3': [
    '..#######...',
    '.#########..',
    '###.....###.',
    '.........##.',
    '.........##.',
    '........###.',
    '....######..',
    '....######..',
    '........###.',
    '.........##.',
    '.........##.',
    '.........##.',
    '###.....###.',
    '.#########..',
    '..#######...',
    '............',
  ],
  '4': [
    '.......###..',
    '......####..',
    '.....#####..',
    '....######..',
    '...###.###..',
    '..###..###..',
    '.###...###..',
    '###....###..',
    '##.....###..',
    '###########.',
    '###########.',
    '.......###..',
    '.......###..',
    '.......###..',
    '.......###..',
    '.......###..',
  ],
  '5': [
    '.##########.',
    '.##########.',
    '.##.........',
    '.##.........',
    '.##.........',
    '.########...',
    '.#########..',
    '........###.',
    '.........##.',
    '.........##.',
    '.........##.',
    '.........##.',
    '##......###.',
    '.#########..',
    '..#######...',
    '............',
  ],
  '6': [
    '....#####...',
    '..########..',
    '.###....##..',
    '###.........',
    '##..........',
    '##..........',
    '##.######...',
    '##########..',
    '###.....###.',
    '##.......##.',
    '##.......##.',
    '##.......##.',
    '###.....###.',
    '.#########..',
    '..#######...',
    '............',
  ],
  '7': [
    '###########.',
    '###########.',
    '........###.',
    '.......###..',
    '.......###..',
    '......###...',
    '......###...',
    '.....###....',
    '.....###....',
    '....###.....',
    '....###.....',
    '...###......',
    '...###......',
    '...###......',
    '...###......',
    '...###......',
  ],
  '#': [
    '...##...##..',
    '...##...##..',
    '...##...##..',
    '.##########.',
    '.##########.',
    '...##...##..',
    '...##...##..',
    '...##...##..',
    '.##########.',
    '.##########.',
    '...##...##..',
    '...##...##..',
    '...##...##..',
    '...##...##..',
    '............',
    '............',
  ],
  'b': [
    '.##.........',
    '.##.........',
    '.##.........',
    '.##.........',
    '.##.........',
    '.##.#####...',
    '.########...',
    '.###....##..',
    '.##......##.',
    '.##......##.',
    '.##......##.',
    '.##......##.',
    '.###....##..',
    '.########...',
    '.##.####....',
    '............',
  ],
};

let cachedTemplates: NormalizedTemplate[] | null = null;

function normalizeFloatBitmap(raw: Float32Array): Float32Array {
  let sum = 0;
  for (let i = 0; i < raw.length; i++) sum += raw[i];
  const mean = sum / raw.length;
  let normSq = 0;
  const out = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    const v = raw[i] - mean;
    out[i] = v;
    normSq += v * v;
  }
  const denom = Math.sqrt(normSq) || 1;
  for (let i = 0; i < out.length; i++) out[i] /= denom;
  return out;
}

function buildTemplates(): NormalizedTemplate[] {
  if (cachedTemplates) return cachedTemplates;
  const list: NormalizedTemplate[] = [];

  for (const label of Object.keys(FALLBACK_GLYPH_PATTERNS) as SymbolLabel[]) {
    const rows = FALLBACK_GLYPH_PATTERNS[label];
    const raw = new Float32Array(TW * TH);
    for (let y = 0; y < TH; y++) {
      const line = rows[y] ?? '';
      for (let x = 0; x < TW; x++) {
        raw[y * TW + x] = line[x] === '#' ? 1 : 0;
      }
    }
    list.push({ label, bitmap: normalizeFloatBitmap(raw) });
  }

  // 在浏览器环境额外渲染常用无衬线/衬线/等宽字体模板，显著提升网页与PDF截图准确率
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 64;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      const fonts = [
        'bold 38px Arial, sans-serif',
        '38px Arial, sans-serif',
        '38px "Microsoft YaHei", sans-serif',
        '38px SimSun, "Times New Roman", serif',
        'bold 38px "Times New Roman", serif',
        '38px "Times New Roman", serif',
      ];
      const labels: SymbolLabel[] = ['0', '1', '2', '3', '4', '5', '6', '7', '#', 'b'];
      for (const font of fonts) {
        for (const label of labels) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = '#000000';
          ctx.font = font;
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'center';
          ctx.fillText(label, 24, 34);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const mask = new Uint8Array(canvas.width * canvas.height);
          let minX = canvas.width;
          let maxX = -1;
          let minY = canvas.height;
          let maxY = -1;
          for (let y = 0; y < canvas.height; y++) {
            for (let x = 0; x < canvas.width; x++) {
              const p = (y * canvas.width + x) * 4;
              const lum = 0.299 * img.data[p] + 0.587 * img.data[p + 1] + 0.114 * img.data[p + 2];
              if (lum < 170) {
                mask[y * canvas.width + x] = 1;
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }
          if (maxX >= minX && maxY >= minY) {
            const sampled = resampleBoxToBitmap(mask, canvas.width, minX, minY, maxX, maxY);
            list.push({ label, bitmap: normalizeFloatBitmap(sampled) });
          }
        }
      }
    }
  }

  cachedTemplates = list;
  return list;
}

function resampleBoxToBitmap(
  mask: Uint8Array,
  imgW: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): Float32Array {
  const bw = Math.max(1, x1 - x0 + 1);
  const bh = Math.max(1, y1 - y0 + 1);
  const out = new Float32Array(TW * TH);
  for (let ty = 0; ty < TH; ty++) {
    const sy0 = y0 + Math.floor((ty * bh) / TH);
    const sy1 = Math.max(sy0, y0 + Math.floor(((ty + 1) * bh) / TH) - 1);
    for (let tx = 0; tx < TW; tx++) {
      const sx0 = x0 + Math.floor((tx * bw) / TW);
      const sx1 = Math.max(sx0, x0 + Math.floor(((tx + 1) * bw) / TW) - 1);
      let hits = 0;
      let count = 0;
      for (let sy = sy0; sy <= sy1; sy++) {
        for (let sx = sx0; sx <= sx1; sx++) {
          hits += mask[sy * imgW + sx];
          count++;
        }
      }
      out[ty * TW + tx] = count > 0 ? hits / count : 0;
    }
  }
  return out;
}

function computeOtsuThreshold(gray: Uint8Array): number {
  const hist = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) {
    hist[gray[i]]++;
  }
  const total = gray.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];

  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let threshold = 140;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const betweenVar = wB * wF * (mB - mF) * (mB - mF);
    if (betweenVar > maxVar) {
      maxVar = betweenVar;
      threshold = t;
    }
  }
  return threshold;
}

/** 统计前景包围盒内的封闭孔洞数（用于辅助区分 0/4/6 与 1/2/3/5/7） */
function countEnclosedHoles(
  mask: Uint8Array,
  imgW: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): number {
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  if (w < 4 || h < 5) return 0;

  // 在周围加一圈 0 边界，从外部泛洪标记所有外部背景
  const pw = w + 2;
  const ph = h + 2;
  const visited = new Uint8Array(pw * ph);
  const queue = new Int32Array(pw * ph);
  let head = 0;
  let tail = 0;

  const isInk = (px: number, py: number) => {
    if (px <= 0 || py <= 0 || px >= pw - 1 || py >= ph - 1) return false;
    return mask[(y0 + py - 1) * imgW + (x0 + px - 1)] === 1;
  };

  visited[0] = 1;
  queue[tail++] = 0;
  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % pw;
    const cy = Math.floor(cur / pw);
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= pw || ny >= ph) continue;
      const idx = ny * pw + nx;
      if (visited[idx] || isInk(nx, ny)) continue;
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  }

  let holes = 0;
  for (let py = 1; py < ph - 1; py++) {
    for (let px = 1; px < pw - 1; px++) {
      const idx = py * pw + px;
      if (visited[idx] || isInk(px, py)) continue;
      // 发现内部封闭空洞，统计面积避免微小噪点
      let area = 0;
      let qh = 0;
      let qt = 0;
      visited[idx] = 1;
      queue[qt++] = idx;
      while (qh < qt) {
        const cur = queue[qh++];
        area++;
        const cx = cur % pw;
        const cy = Math.floor(cur / pw);
        const dirs = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        for (const [dx, dy] of dirs) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= pw || ny >= ph) continue;
          const nIdx = ny * pw + nx;
          if (visited[nIdx] || isInk(nx, ny)) continue;
          visited[nIdx] = 1;
          queue[qt++] = nIdx;
        }
      }
      if (area >= Math.max(2, Math.floor((w * h) * 0.025))) {
        holes++;
      }
    }
  }
  return holes;
}

function tightBounds(
  mask: Uint8Array,
  imgW: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): { x0: number; y0: number; x1: number; y1: number; inkCount: number } | null {
  let minX = x1 + 1;
  let maxX = x0 - 1;
  let minY = y1 + 1;
  let maxY = y0 - 1;
  let inkCount = 0;
  for (let y = y0; y <= y1; y++) {
    const rowOff = y * imgW;
    for (let x = x0; x <= x1; x++) {
      if (mask[rowOff + x]) {
        inkCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (inkCount === 0 || maxX < minX || maxY < minY) return null;
  return { x0: minX, y0: minY, x1: maxX, y1: maxY, inkCount };
}

/** 统计局部矩形区域内独立小圆点连通域个数（用于高音点与低音点识别） */
function countSmallDotComponents(
  mask: Uint8Array,
  imgW: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  maxDotDim: number
): number {
  if (x1 < x0 || y1 < y0) return 0;
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let dots = 0;

  for (let ly = 0; ly < h; ly++) {
    for (let lx = 0; lx < w; lx++) {
      const idx = ly * w + lx;
      if (visited[idx] || !mask[(y0 + ly) * imgW + (x0 + lx)]) continue;
      let qh = 0;
      let qt = 0;
      visited[idx] = 1;
      queue[qt++] = idx;
      let minX = lx;
      let maxX = lx;
      let minY = ly;
      let maxY = ly;
      let area = 0;

      while (qh < qt) {
        const cur = queue[qh++];
        const cx = cur % w;
        const cy = Math.floor(cur / w);
        area++;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = cx + dx;
            const ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const nIdx = ny * w + nx;
            if (visited[nIdx] || !mask[(y0 + ny) * imgW + (x0 + nx)]) continue;
            visited[nIdx] = 1;
            queue[qt++] = nIdx;
          }
        }
      }

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const minArea = Math.max(3, Math.round(maxDotDim * maxDotDim * 0.08));
      if (
        area >= minArea &&
        bw <= maxDotDim &&
        bh <= maxDotDim &&
        Math.max(bw, bh) / Math.max(1, Math.min(bw, bh)) <= 2.2
      ) {
        dots++;
      }
    }
  }
  return Math.min(2, dots);
}

interface HorizontalBand {
  top: number;
  bottom: number;
  height: number;
  maxRowInk: number;
}

function segmentHorizontalRows(mask: Uint8Array, w: number, h: number): HorizontalBand[] {
  const rowCounts = new Uint32Array(h);
  for (let y = 0; y < h; y++) {
    const off = y * w;
    let c = 0;
    for (let x = 0; x < w; x++) c += mask[off + x];
    rowCounts[y] = c;
  }

  // 1. 先切分出所有原始非空水平带（允许 1px 微小间隙）
  const rawBands: HorizontalBand[] = [];
  let inBand = false;
  let startY = 0;
  let maxInk = 0;
  let gap = 0;
  const minRowInk = Math.max(2, Math.floor(w * 0.004));

  for (let y = 0; y < h; y++) {
    if (rowCounts[y] >= minRowInk) {
      if (!inBand) {
        inBand = true;
        startY = y;
        maxInk = rowCounts[y];
      } else if (rowCounts[y] > maxInk) {
        maxInk = rowCounts[y];
      }
      gap = 0;
    } else if (inBand) {
      gap++;
      if (gap > 1) {
        const bottom = y - gap;
        rawBands.push({ top: startY, bottom, height: bottom - startY + 1, maxRowInk: maxInk });
        inBand = false;
        gap = 0;
      }
    }
  }
  if (inBand) {
    const bottom = h - 1 - gap;
    rawBands.push({ top: startY, bottom, height: bottom - startY + 1, maxRowInk: maxInk });
  }
  if (rawBands.length === 0) return [];

  // 2. 区分主文字带与高低音点/减时线卫星带
  const tallHeights = rawBands
    .map((b) => b.height)
    .filter((bh) => bh >= 8)
    .sort((a, b) => a - b);
  const medianMainH =
    tallHeights.length > 0 ? tallHeights[Math.floor(tallHeights.length / 2)] : 18;

  const mainBands = rawBands.filter((b) => b.height >= Math.max(6, Math.round(medianMainH * 0.5)));
  const satellites = rawBands.filter((b) => b.height < Math.max(6, Math.round(medianMainH * 0.5)));

  // 把距离主文字带上下 0.72 * medianMainH 范围内的圆点/减时线合并进对应行
  const merged = mainBands.map((b) => ({ ...b }));
  const maxAttachDist = Math.max(8, Math.round(medianMainH * 0.75));
  for (const sat of satellites) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < merged.length; i++) {
      const m = merged[i];
      const dist =
        sat.bottom < m.top
          ? m.top - sat.bottom
          : sat.top > m.bottom
            ? sat.top - m.bottom
            : 0;
      if (dist <= maxAttachDist && dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      merged[bestIdx].top = Math.min(merged[bestIdx].top, sat.top);
      merged[bestIdx].bottom = Math.max(merged[bestIdx].bottom, sat.bottom);
      merged[bestIdx].height = merged[bestIdx].bottom - merged[bestIdx].top + 1;
    }
  }

  return merged;
}

function findMainDigitVerticalRange(
  mask: Uint8Array,
  w: number,
  top: number,
  bottom: number
): { mainTop: number; mainBottom: number } {
  const rowCounts: number[] = [];
  let maxC = 0;
  let maxIdx = 0;
  for (let y = top; y <= bottom; y++) {
    const off = y * w;
    let c = 0;
    for (let x = 0; x < w; x++) c += mask[off + x];
    rowCounts.push(c);
    if (c > maxC) {
      maxC = c;
      maxIdx = y - top;
    }
  }

  // 从密度峰值所在行向两侧扩展，紧密锁定主数字带，避免被上方连音线/弓法或下方减时线拉宽
  const coreThresh = Math.max(2, Math.floor(maxC * 0.25));
  let bestStart = maxIdx;
  let bestEnd = maxIdx;
  while (bestStart > 0 && rowCounts[bestStart - 1] >= coreThresh) bestStart--;
  while (bestEnd < rowCounts.length - 1 && rowCounts[bestEnd + 1] >= coreThresh) bestEnd++;

  // 若峰值带过窄（例如刚好落在单条减时线上），则回退寻找最厚的连续带
  if (bestEnd - bestStart + 1 < 6) {
    const thresh = Math.max(2, Math.floor(maxC * 0.16));
    let spanBest = -1;
    let curStart = -1;
    let gap = 0;
    for (let i = 0; i < rowCounts.length; i++) {
      if (rowCounts[i] >= thresh) {
        if (curStart < 0) curStart = i;
        gap = 0;
      } else if (curStart >= 0) {
        gap++;
        if (gap > 1) {
          const end = i - gap;
          if (end - curStart + 1 > spanBest) {
            spanBest = end - curStart + 1;
            bestStart = curStart;
            bestEnd = end;
          }
          curStart = -1;
          gap = 0;
        }
      }
    }
    if (curStart >= 0) {
      const end = rowCounts.length - 1 - gap;
      if (end - curStart + 1 > spanBest) {
        bestStart = curStart;
        bestEnd = end;
      }
    }
  }

  return {
    mainTop: top + bestStart,
    mainBottom: top + bestEnd,
  };
}

function classifyMainSymbol(
  mask: Uint8Array,
  imgW: number,
  box: { x0: number; y0: number; x1: number; y1: number; inkCount: number },
  mainHeight: number,
  templates: NormalizedTemplate[]
): { kind: 'bar' | 'dash' | 'dot' | 'symbol' | 'unknown'; label?: SymbolLabel; confidence: number } {
  const bw = box.x1 - box.x0 + 1;
  const bh = box.y1 - box.y0 + 1;
  const aspect = bh / Math.max(1, bw);

  // 1. 小节线 | ：细长竖线，且高度接近主行高
  if (bh >= mainHeight * 0.72 && bw <= Math.max(4, mainHeight * 0.28) && aspect >= 2.8) {
    const fill = box.inkCount / (bw * bh);
    if (fill >= 0.45 && bw <= Math.max(4, mainHeight * 0.24)) {
      return { kind: 'bar', confidence: 0.92 };
    }
  }

  // 2. 延音线 - ：扁平短横线，且位于垂直中部
  if (bh <= Math.max(5, mainHeight * 0.34) && bw >= bh * 1.65 && bw >= mainHeight * 0.35) {
    return { kind: 'dash', confidence: 0.9 };
  }

  // 3. 附点 . ：小方圆点
  if (bw <= Math.max(5, mainHeight * 0.32) && bh <= Math.max(5, mainHeight * 0.32)) {
    return { kind: 'dot', confidence: 0.85 };
  }

  // 4. 数字 0..7 与升降号 #/b 模板匹配 + 拓扑孔洞加权
  const sampled = normalizeFloatBitmap(resampleBoxToBitmap(mask, imgW, box.x0, box.y0, box.x1, box.y1));
  const holes = countEnclosedHoles(mask, imgW, box.x0, box.y0, box.x1, box.y1);

  let bestLabel: SymbolLabel = '1';
  let bestScore = -Infinity;

  for (const tpl of templates) {
    let dot = 0;
    for (let i = 0; i < sampled.length; i++) {
      dot += sampled[i] * tpl.bitmap[i];
    }
    let score = dot;
    // 结构孔洞先验加减分
    if (holes === 1 && (tpl.label === '0' || tpl.label === '6' || tpl.label === '4' || tpl.label === 'b')) {
      score += 0.12;
    } else if (holes === 0 && (tpl.label === '0' || tpl.label === '6')) {
      score -= 0.14;
    }
    // 细窄矩形更倾向于 1
    if (aspect >= 2.1 && tpl.label === '1') {
      score += 0.1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestLabel = tpl.label;
    }
  }

  const conf = Math.max(0, Math.min(1, (bestScore + 0.2) / 1.1));
  // 升降号 #/b 需更高置信度，防止把弓法/噪点误判为升降号
  if ((bestLabel === '#' || bestLabel === 'b') && bestScore < 0.48) {
    return { kind: 'unknown', confidence: conf };
  }
  if (bestScore < 0.26) {
    return { kind: 'unknown', confidence: conf };
  }
  return { kind: 'symbol', label: bestLabel, confidence: conf };
}

function countUnderlinesBelow(
  mask: Uint8Array,
  imgW: number,
  x0: number,
  x1: number,
  scanStartY: number,
  scanEndY: number,
  mainHeight: number
): { underlineCount: number; lastUnderlineY: number } {
  if (scanEndY < scanStartY) return { underlineCount: 0, lastUnderlineY: scanStartY - 1 };
  const bw = Math.max(1, x1 - x0 + 1);
  // 减时线横向贯穿列宽 72% 以上（避免把居中的低音圆点误算作减时线）
  const lineThresh = Math.max(4, Math.ceil(bw * 0.72), Math.round(mainHeight * 0.42));
  let underlineCount = 0;
  let inLine = false;
  let lastUnderlineY = scanStartY - 1;

  for (let y = scanStartY; y <= scanEndY; y++) {
    const off = y * imgW;
    let c = 0;
    for (let x = x0; x <= x1; x++) c += mask[off + x];
    if (c >= lineThresh) {
      if (!inLine) {
        inLine = true;
        underlineCount++;
      }
      lastUnderlineY = y;
    } else {
      inLine = false;
    }
  }
  return { underlineCount: Math.min(2, underlineCount), lastUnderlineY };
}

function validateLineMeasures(tokens: string[], beatsPerMeasure: number): string[] {
  const warnings: string[] = [];
  let measureIdx = 1;
  let curBeats = 0;
  let hasNotesInMeasure = false;

  for (const tok of tokens) {
    if (tok === '|') {
      if (hasNotesInMeasure && Math.abs(curBeats - beatsPerMeasure) > 0.08) {
        warnings.push(`第${measureIdx}小节合计 ${Number(curBeats.toFixed(2))} 拍`);
      }
      measureIdx++;
      curBeats = 0;
      hasNotesInMeasure = false;
      continue;
    }
    const m = tok.match(/\(([0-9]+(?:\.[0-9]+)?)\)$/);
    const dur = m ? Number(m[1]) : 1;
    curBeats += dur;
    hasNotesInMeasure = true;
  }
  if (hasNotesInMeasure && Math.abs(curBeats - beatsPerMeasure) > 0.08) {
    warnings.push(`第${measureIdx}小节合计 ${Number(curBeats.toFixed(2))} 拍`);
  }
  return warnings;
}

/** 识别简谱图片数据并输出 HarpStudio 标准简谱文本 */
export function recognizeJianpuFromImageData(
  image: SimpleImageData,
  options?: JianpuOcrOptions
): JianpuOcrResult {
  const { width: w, height: h, data } = image;
  if (w <= 0 || h <= 0 || data.length < w * h * 4) {
    return { lines: [], notation: '', thresholdUsed: 128, avgConfidence: 0 };
  }

  const gray = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    const a = data[p + 3];
    if (a < 128) {
      gray[i] = 255;
    } else {
      gray[i] = Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
    }
  }

  const otsu = computeOtsuThreshold(gray);
  const threshold = Math.max(25, Math.min(235, otsu + (options?.thresholdBias ?? 0)));
  const thinThreshold = Math.min(240, threshold + 22);
  const mask = new Uint8Array(w * h);
  const thinMask = new Uint8Array(w * h);
  for (let i = 0; i < gray.length; i++) {
    mask[i] = gray[i] < threshold ? 1 : 0;
    thinMask[i] = gray[i] < thinThreshold ? 1 : 0;
  }

  const templates = buildTemplates();
  const rows = segmentHorizontalRows(mask, w, h);
  const beatsPerMeasure = options?.beatsPerMeasure ?? 4;
  const recognizedLines: RecognizedJianpuLine[] = [];

  for (let li = 0; li < rows.length; li++) {
    const row = rows[li];
    const { mainTop, mainBottom } = findMainDigitVerticalRange(mask, w, row.top, row.bottom);
    const mainHeight = Math.max(6, mainBottom - mainTop + 1);

    // 仅对主数字区 [mainTop, mainBottom] 做垂直投影，防止共用的下方减时线把多个音符粘连
    const colCounts = new Uint32Array(w);
    for (let x = 0; x < w; x++) {
      let c = 0;
      for (let y = mainTop; y <= mainBottom; y++) c += mask[y * w + x];
      colCounts[x] = c;
    }

    const colBoxes: { x0: number; x1: number }[] = [];
    let inCol = false;
    let colStart = 0;
    for (let x = 0; x < w; x++) {
      if (colCounts[x] > 0) {
        if (!inCol) {
          inCol = true;
          colStart = x;
        }
      } else if (inCol) {
        colBoxes.push({ x0: colStart, x1: x - 1 });
        inCol = false;
      }
    }
    if (inCol) colBoxes.push({ x0: colStart, x1: w - 1 });

    interface ParsedItem {
      kind: 'note' | 'bar' | 'dash' | 'dot';
      accidental?: '#' | 'b';
      digit?: string;
      octave?: number;
      dur?: number;
      conf: number;
    }

    const items: ParsedItem[] = [];
    let pendingAccidental: '#' | 'b' | undefined;

    for (const col of colBoxes) {
      const tight = tightBounds(mask, w, col.x0, mainTop, col.x1, mainBottom);
      if (!tight || tight.inkCount < 2) continue;

      const cls = classifyMainSymbol(mask, w, tight, mainHeight, templates);
      if (cls.kind === 'bar') {
        pendingAccidental = undefined;
        items.push({ kind: 'bar', conf: cls.confidence });
        continue;
      }
      if (cls.kind === 'dash') {
        pendingAccidental = undefined;
        items.push({ kind: 'dash', conf: cls.confidence });
        continue;
      }
      if (cls.kind === 'dot') {
        items.push({ kind: 'dot', conf: cls.confidence });
        continue;
      }
      if (cls.kind === 'symbol' && cls.label) {
        if (cls.label === '#' || cls.label === 'b') {
          pendingAccidental = cls.label;
          continue;
        }
        const digit = cls.label;
        const maxDotDim = Math.max(4, Math.round(mainHeight * 0.34));
        const highScanTop = Math.max(row.top, mainTop - Math.round(mainHeight * 0.65));
        const highDots = countSmallDotComponents(
          thinMask,
          w,
          tight.x0,
          highScanTop,
          tight.x1,
          mainTop - 1,
          maxDotDim
        );
        const { underlineCount, lastUnderlineY } = countUnderlinesBelow(
          thinMask,
          w,
          Math.max(0, col.x0 - 1),
          Math.min(w - 1, col.x1 + 1),
          mainBottom + 1,
          Math.min(row.bottom, mainBottom + Math.round(mainHeight * 0.45)),
          mainHeight
        );
        const lowDots = countSmallDotComponents(
          thinMask,
          w,
          tight.x0,
          lastUnderlineY + 1,
          tight.x1,
          Math.min(row.bottom, lastUnderlineY + Math.round(mainHeight * 0.55)),
          maxDotDim
        );

        const octave = highDots > 0 ? highDots : -lowDots;
        const dur = underlineCount === 2 ? 0.25 : underlineCount === 1 ? 0.5 : 1;

        items.push({
          kind: 'note',
          accidental: digit === '0' ? undefined : pendingAccidental,
          digit,
          octave,
          dur,
          conf: cls.confidence,
        });
        pendingAccidental = undefined;
      }
    }

    // 合并附点 . 与延音线 - 到前一音符
    const tokens: string[] = [];
    let lastNoteState: { prefix: string; dur: number } | null = null;
    let noteCount = 0;
    let barCount = 0;
    let confSum = 0;
    let confCount = 0;

    const flushLastNote = () => {
      if (!lastNoteState) return;
      const d = Number(lastNoteState.dur.toFixed(2));
      tokens.push(Math.abs(d - 1) <= 0.02 ? lastNoteState.prefix : `${lastNoteState.prefix}(${d})`);
      lastNoteState = null;
    };

    for (const it of items) {
      confSum += it.conf;
      confCount++;
      if (it.kind === 'bar') {
        flushLastNote();
        tokens.push('|');
        barCount++;
      } else if (it.kind === 'dot' && lastNoteState) {
        lastNoteState.dur *= 1.5;
      } else if (it.kind === 'dash' && lastNoteState) {
        lastNoteState.dur += 1;
      } else if (it.kind === 'note' && it.digit) {
        flushLastNote();
        const oct = it.octave ?? 0;
        const octSuffix = oct > 0 ? "'".repeat(oct) : oct < 0 ? ','.repeat(-oct) : '';
        const acc = it.accidental ?? '';
        lastNoteState = {
          prefix: `${acc}${it.digit}${octSuffix}`,
          dur: it.dur ?? 1,
        };
        noteCount++;
      }
    }
    flushLastNote();

    const avgConf = confCount > 0 ? Number((confSum / confCount).toFixed(2)) : 0;
    const notationStr = tokens.join(' ').replace(/(\s*\|\s*){2,}/g, ' | ').trim();
    // 真实简谱旋律行通常包含小节线 |；无小节线的标题/作词/速度文字行默认不勾选
    const isLikelyJianpu =
      (barCount >= 1 && noteCount >= 2 && avgConf >= 0.48) ||
      (noteCount >= 4 && avgConf >= 0.78);
    const measureWarnings = isLikelyJianpu
      ? validateLineMeasures(tokens, beatsPerMeasure)
      : [];

    if (notationStr) {
      recognizedLines.push({
        lineIndex: li,
        top: row.top,
        bottom: row.bottom,
        notation: notationStr,
        isLikelyJianpu,
        confidence: avgConf,
        noteCount,
        barCount,
        measureWarnings,
      });
    }
  }

  const likelyLines = recognizedLines.filter((l) => l.isLikelyJianpu);
  const activeLines = likelyLines.length > 0 ? likelyLines : recognizedLines;
  const fullNotation = activeLines.map((l) => l.notation).join('\n');
  const avgConfidence =
    activeLines.length > 0
      ? Number(
          (activeLines.reduce((s, l) => s + l.confidence, 0) / activeLines.length).toFixed(2)
        )
      : 0;

  return {
    lines: recognizedLines,
    notation: fullNotation,
    thresholdUsed: threshold,
    avgConfidence,
  };
}

/** 从页眉 OCR 文本中提取调号（如 1=bB / 1=G）与拍号（如 4/4 / 3/4 / 6/8） */
export function parseJianpuHeaderMeta(text: string): {
  songKey?: 'C' | 'Db' | 'D' | 'Eb' | 'E' | 'F' | 'F#' | 'G' | 'Ab' | 'A' | 'Bb' | 'B';
  beatsPerMeasure?: number;
} {
  const out: {
    songKey?: 'C' | 'Db' | 'D' | 'Eb' | 'E' | 'F' | 'F#' | 'G' | 'Ab' | 'A' | 'Bb' | 'B';
    beatsPerMeasure?: number;
  } = {};
  if (!text) return out;

  const keyMatch = text.match(/1\s*=\s*([A-G]\s*[b♭#♯]|[b♭#♯]\s*[A-G]|[A-G])/i);
  if (keyMatch) {
    const raw = keyMatch[1].replace(/\s+/g, '').replace('♭', 'b').replace('♯', '#');
    const upper = raw.toUpperCase();
    const keyMap: Record<string, typeof out.songKey> = {
      C: 'C',
      DB: 'Db',
      BD: 'Db',
      'C#': 'Db',
      '#C': 'Db',
      D: 'D',
      EB: 'Eb',
      BE: 'Eb',
      'D#': 'Eb',
      '#D': 'Eb',
      E: 'E',
      F: 'F',
      'F#': 'F#',
      '#F': 'F#',
      GB: 'F#',
      BG: 'F#',
      G: 'G',
      AB: 'Ab',
      BA: 'Ab',
      'G#': 'Ab',
      '#G': 'Ab',
      A: 'A',
      BB: 'Bb',
      'A#': 'Bb',
      '#A': 'Bb',
      B: 'B',
    };
    if (keyMap[upper]) {
      out.songKey = keyMap[upper];
    }
  }

  const meterMatch = text.match(/\b([2346])\s*[/／]\s*([48])\b/);
  if (meterMatch) {
    const num = Number(meterMatch[1]);
    if (num === 2 || num === 3 || num === 4 || num === 6) {
      out.beatsPerMeasure = num;
    }
  }
  return out;
}
