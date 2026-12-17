import { HarmonicaKey, HarmonicaType, MappedHoleTarget } from './harmonicaMap';
import { TabNoteEvent } from './tabParser';

export interface TabSheetExportOptions {
  title: string;
  subtitle?: string;
  bpm: number;
  beatsPerMeasure: number;
  harmonicaType: HarmonicaType;
  harpKey: HarmonicaKey;
  songKey: HarmonicaKey;
  notationMode: 'fixed' | 'movable';
  measuresPerRow?: 2 | 4;
  showLyrics?: boolean;
  showChords?: boolean;
  showHoleLegend?: boolean;
  paperTheme?: 'print_light' | 'warm_paper';
}

export interface TabSheetMeasure {
  measureIndex: number;
  notes: TabNoteEvent[];
}

export interface FormattedSheetToken {
  jianpu: string;
  octaveDiff: number;
  holeText: string;
  hasSlide: boolean;
  isBend: boolean;
  isBlow: boolean;
  isRest: boolean;
  durationLabel: string;
  underlineCount: 0 | 1 | 2;
  hasDot: boolean;
  dashCount: number;
  lyric?: string;
  chord?: string;
}

const HARMONICA_TYPE_LABEL: Record<HarmonicaType, string> = {
  diatonic10: '10-Hole Diatonic',
  chromatic12: '12-Hole Chromatic',
  chromatic14: '14-Hole Chromatic',
  chromatic16: '16-Hole Chromatic',
  tremolo24: '24-Hole Tremolo',
};

/** Format a MappedHoleTarget into a compact printable tab badge (e.g. `4+`, `4-`, `3-'`, `⇥5+`). */
export function formatHoleNotation(mapped: MappedHoleTarget | null | undefined): {
  text: string;
  hasSlide: boolean;
  isBend: boolean;
  isBlow: boolean;
} {
  if (!mapped) {
    return { text: '--', hasSlide: false, isBend: false, isBlow: true };
  }
  const label = mapped.holeLabel || String(mapped.hole);
  switch (mapped.action) {
    case 'blow':
      return { text: `${label}+`, hasSlide: false, isBend: false, isBlow: true };
    case 'draw':
      return { text: `${label}-`, hasSlide: false, isBend: false, isBlow: false };
    case 'draw_bend': {
      const marks = "'".repeat(Math.max(1, mapped.bendDepth || 1));
      return { text: `${label}-${marks}`, hasSlide: false, isBend: true, isBlow: false };
    }
    case 'blow_bend': {
      const marks = "'".repeat(Math.max(1, mapped.bendDepth || 1));
      return { text: `${label}+${marks}`, hasSlide: false, isBend: true, isBlow: true };
    }
    case 'overblow':
      return { text: `${label}OB`, hasSlide: false, isBend: true, isBlow: true };
    case 'overdraw':
      return { text: `${label}OD`, hasSlide: false, isBend: true, isBlow: false };
    case 'slide_blow':
      return { text: `⇥${label}+`, hasSlide: true, isBend: false, isBlow: true };
    case 'slide_draw':
      return { text: `⇥${label}-`, hasSlide: true, isBend: false, isBlow: false };
    default:
      return { text: label, hasSlide: false, isBend: false, isBlow: true };
  }
}

/** Group parsed tab notes by measureIndex while preserving chronological order. */
export function groupNotesByMeasure(notes: TabNoteEvent[]): TabSheetMeasure[] {
  const map = new Map<number, TabNoteEvent[]>();
  for (const n of notes) {
    const idx = Math.max(0, Math.floor(n.measureIndex || 0));
    const list = map.get(idx);
    if (list) {
      list.push(n);
    } else {
      map.set(idx, [n]);
    }
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([measureIndex, mNotes]) => ({ measureIndex, notes: mNotes }));
}

/** Infer common time-signature numerator (2/3/4/6) by taking the mode of bar beat totals. */
export function inferBeatsPerMeasure(notes: TabNoteEvent[]): number {
  const measures = groupNotesByMeasure(notes);
  if (measures.length === 0) return 4;
  const counts = new Map<number, number>();
  for (const m of measures) {
    const sum = m.notes.reduce((acc, n) => acc + (Number.isFinite(n.durationBeats) ? n.durationBeats : 1), 0);
    const rounded = Math.round(sum);
    if (rounded >= 2 && rounded <= 12) {
      counts.set(rounded, (counts.get(rounded) ?? 0) + 1);
    }
  }
  let bestBeats = 4;
  let bestFreq = 0;
  for (const [beats, freq] of counts.entries()) {
    if (freq > bestFreq) {
      bestFreq = freq;
      bestBeats = beats;
    }
  }
  return bestBeats;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius);
    return;
  }
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function resolveJianpuRhythm(durRaw: number): {
  underlineCount: 0 | 1 | 2;
  hasDot: boolean;
  dashCount: number;
  durationLabel: string;
} {
  const dur = Number.isFinite(durRaw) && durRaw > 0 ? durRaw : 1;
  if (dur <= 0.3) {
    return { underlineCount: 2, hasDot: false, dashCount: 0, durationLabel: '' };
  }
  if (dur <= 0.65) {
    return { underlineCount: 1, hasDot: false, dashCount: 0, durationLabel: '' };
  }
  if (Math.abs(dur - 0.75) < 0.08) {
    return { underlineCount: 1, hasDot: true, dashCount: 0, durationLabel: '·' };
  }
  if (Math.abs(dur - 1.5) < 0.08) {
    return { underlineCount: 0, hasDot: true, dashCount: 0, durationLabel: '·' };
  }
  if (dur >= 1.9) {
    const dashes = Math.min(3, Math.max(1, Math.round(dur) - 1));
    return {
      underlineCount: 0,
      hasDot: false,
      dashCount: dashes,
      durationLabel: ` ${'- '.repeat(dashes).trim()}`,
    };
  }
  return { underlineCount: 0, hasDot: false, dashCount: 0, durationLabel: '' };
}

export function formatTabNoteToken(
  note: TabNoteEvent,
  notationMode: 'fixed' | 'movable',
): FormattedSheetToken {
  const display = notationMode === 'fixed' ? note.fixedDo : note;
  const isRest = Boolean(note.isRest || note.degree === 0);
  const jianpu = isRest ? '0' : `${display.accidental || ''}${display.degree}`;
  const rhythm = resolveJianpuRhythm(note.durationBeats);

  if (isRest) {
    return {
      jianpu: '0',
      octaveDiff: 0,
      holeText: '·',
      hasSlide: false,
      isBend: false,
      isBlow: true,
      isRest: true,
      durationLabel: rhythm.durationLabel,
      underlineCount: rhythm.underlineCount,
      hasDot: rhythm.hasDot,
      dashCount: rhythm.dashCount,
      lyric: note.lyric,
      chord: note.chord,
    };
  }

  const hole = formatHoleNotation(note.mapped);
  return {
    jianpu,
    octaveDiff: display.octaveDiff || 0,
    holeText: hole.text,
    hasSlide: hole.hasSlide,
    isBend: hole.isBend,
    isBlow: hole.isBlow,
    isRest: false,
    durationLabel: rhythm.durationLabel,
    underlineCount: rhythm.underlineCount,
    hasDot: rhythm.hasDot,
    dashCount: rhythm.dashCount,
    lyric: note.lyric,
    chord: note.chord,
  };
}

function decoratePlainJianpu(token: FormattedSheetToken): string {
  if (token.isRest) return `0${token.durationLabel}`;
  const lowDots = token.octaveDiff < 0 ? ','.repeat(Math.min(2, Math.abs(token.octaveDiff))) : '';
  const highDots = token.octaveDiff > 0 ? "'".repeat(Math.min(2, token.octaveDiff)) : '';
  return `${token.jianpu}${lowDots}${highDots}${token.durationLabel}`;
}

/** Generate clean aligned plain-text harmonica tab sheet (.txt). */
export function formatTabSheetText(
  notes: TabNoteEvent[],
  options: TabSheetExportOptions,
): string {
  const measures = groupNotesByMeasure(notes);
  const perRow = options.measuresPerRow ?? 4;
  const lines: string[] = [
    `${options.title}${options.subtitle ? ` — ${options.subtitle}` : ''}`,
    `Harmonica: ${HARMONICA_TYPE_LABEL[options.harmonicaType]} (${options.harpKey}) | Key: 1=${options.songKey} | ${options.bpm} BPM | ${options.beatsPerMeasure}/4 | ${options.notationMode === 'fixed' ? 'Fixed-Do 1=C' : 'Movable-Do'}`,
    '',
  ];

  for (let i = 0; i < measures.length; i += perRow) {
    const row = measures.slice(i, i + perRow);
    const barHeader = row.map((m) => `M${m.measureIndex + 1}`).join('  |  ');
    const jianpuCells: string[] = [];
    const holeCells: string[] = [];
    const chordCells: string[] = [];
    const lyricCells: string[] = [];

    for (const m of row) {
      const tokens = m.notes.map((n) => formatTabNoteToken(n, options.notationMode));
      jianpuCells.push(tokens.map(decoratePlainJianpu).join(' '));
      holeCells.push(tokens.map((tk) => tk.holeText).join(' '));
      if (options.showChords !== false) {
        chordCells.push(tokens.map((tk) => tk.chord || '').filter(Boolean).join(' '));
      }
      if (options.showLyrics !== false) {
        lyricCells.push(tokens.map((tk) => tk.lyric || '').filter(Boolean).join(' '));
      }
    }

    lines.push(`[${barHeader}]`);
    if (options.showChords !== false && chordCells.some((c) => c.length > 0)) {
      lines.push(`Chords : | ${chordCells.join(' | ')} |`);
    }
    lines.push(`Jianpu : | ${jianpuCells.join(' | ')} |`);
    lines.push(`Holes  : | ${holeCells.join(' | ')} |`);
    if (options.showLyrics !== false && lyricCells.some((l) => l.length > 0)) {
      lines.push(`Lyrics : | ${lyricCells.join(' | ')} |`);
    }
    lines.push('');
  }

  if (options.showHoleLegend !== false) {
    lines.push('Legend: + = Blow | - = Draw | \' = Bend | OB/OD = Overblow/Overdraw | ⇥ = Slide In | 0 = Rest');
  }
  return lines.join('\n');
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Build a standalone A4 printable HTML document (supports browser Print / Save as PDF). */
export function buildPrintableTabSheetHtml(
  notes: TabNoteEvent[],
  options: TabSheetExportOptions,
): string {
  const measures = groupNotesByMeasure(notes);
  const perRow = options.measuresPerRow ?? 4;
  const isWarm = options.paperTheme === 'warm_paper';
  const bg = isWarm ? '#fdf8ee' : '#ffffff';
  const cardBg = isWarm ? '#f7efdf' : '#f8fafc';
  const rowsHtml: string[] = [];

  for (let i = 0; i < measures.length; i += perRow) {
    const row = measures.slice(i, i + perRow);
    const cellsHtml = row
      .map((m) => {
        const tokens = m.notes.map((n) => formatTabNoteToken(n, options.notationMode));
        const notesHtml = tokens
          .map((tk) => {
            const highDots = tk.octaveDiff > 0 ? '·'.repeat(Math.min(2, tk.octaveDiff)) : '';
            const lowDots = tk.octaveDiff < 0 ? '·'.repeat(Math.min(2, Math.abs(tokenOctave(tk)))) : '';
            const holeCls = tk.isRest
              ? 'hole rest'
              : tk.hasSlide
                ? 'hole slide'
                : tk.isBend
                  ? 'hole bend'
                  : tk.isBlow
                    ? 'hole blow'
                    : 'hole draw';
            const chordHtml =
              options.showChords !== false && tk.chord
                ? `<div class="chord">${escapeHtml(tk.chord)}</div>`
                : '<div class="chord">&nbsp;</div>';
            const lyricHtml =
              options.showLyrics !== false && tk.lyric
                ? `<div class="lyric">${escapeHtml(tk.lyric)}</div>`
                : '';
            const underCls =
              tk.underlineCount === 2 ? ' under-2' : tk.underlineCount === 1 ? ' under-1' : '';
            const dotText = tk.hasDot ? '·' : '';
            const dashHtml =
              tk.dashCount > 0 ? `<span class="dash">${' -'.repeat(tk.dashCount)}</span>` : '';
            return `<div class="note-col">
              ${chordHtml}
              <div class="dots-top">${highDots || '&nbsp;'}</div>
              <div class="jianpu${underCls}">${escapeHtml(tk.jianpu)}${dotText}${dashHtml}</div>
              <div class="dots-bot">${lowDots || '&nbsp;'}</div>
              <div class="${holeCls}">${escapeHtml(tk.holeText)}</div>
              ${lyricHtml}
            </div>`;
          })
          .join('');
        return `<div class="measure">
          <div class="m-num">M${m.measureIndex + 1}</div>
          <div class="m-notes">${notesHtml}</div>
        </div>`;
      })
      .join('');
    rowsHtml.push(`<div class="row cols-${perRow}">${cellsHtml}</div>`);
  }

  const legendHtml =
    options.showHoleLegend !== false
      ? `<footer class="legend">图例：<code>+</code> 吹音 · <code>-</code> 吸音 · <code>'</code> 压音 · <code>OB/OD</code> 超吹/超吸 · <code>⇥</code> 按下推杆 · <code>0</code> 休止符 · HarpStudio Pro</footer>`
      : '';

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(options.title)} - HarpStudio Tab Sheet</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Microsoft YaHei", "PingFang SC", system-ui, sans-serif; background: ${bg}; color: #0f172a; padding: 18px; }
  .header { border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; }
  .title { font-size: 22px; font-weight: 800; margin: 0; }
  .meta { font-size: 12px; color: #475569; text-align: right; }
  .row { display: grid; gap: 10px; margin-bottom: 12px; break-inside: avoid; }
  .cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .measure { border: 1px solid #cbd5e1; border-radius: 8px; background: ${cardBg}; padding: 8px 10px; }
  .m-num { font-size: 10px; font-weight: 700; color: #64748b; margin-bottom: 4px; }
  .m-notes { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-start; }
  .note-col { display: flex; flex-direction: column; align-items: center; min-width: 24px; }
  .chord { font-size: 10px; font-weight: 700; color: #b45309; line-height: 1.2; }
  .dots-top, .dots-bot { font-size: 12px; font-weight: 900; line-height: 10px; height: 10px; color: #0f172a; }
  .jianpu { font-size: 17px; font-weight: 800; line-height: 1.25; padding-bottom: 1px; }
  .jianpu.under-1 { border-bottom: 1.5px solid #0f172a; }
  .jianpu.under-2 { border-bottom: 3px double #0f172a; }
  .dash { font-weight: 700; color: #475569; margin-left: 2px; }
  .hole { margin-top: 4px; font-size: 11px; font-weight: 700; padding: 1px 5px; border-radius: 4px; border: 1px solid #cbd5e1; }
  .hole.blow { background: #e0f2fe; color: #0369a1; border-color: #7dd3fc; }
  .hole.draw { background: #ffedd5; color: #c2410c; border-color: #fdba74; }
  .hole.bend { background: #f3e8ff; color: #7e22ce; border-color: #d8b4fe; }
  .hole.slide { background: #fef3c7; color: #b45309; border-color: #fcd34d; }
  .hole.rest { background: transparent; color: #94a3b8; border-color: transparent; }
  .lyric { font-size: 11px; color: #334155; margin-top: 3px; }
  .legend { margin-top: 16px; padding-top: 8px; border-top: 1px dashed #cbd5e1; font-size: 11px; color: #475569; text-align: center; }
  @media print { body { padding: 0; background: #ffffff; } }
</style>
</head>
<body>
  <header class="header">
    <div>
      <h1 class="title">${escapeHtml(options.title)}</h1>
      ${options.subtitle ? `<div style="font-size:12px;color:#475569;margin-top:2px;">${escapeHtml(options.subtitle)}</div>` : ''}
    </div>
    <div class="meta">
      <div>${escapeHtml(HARMONICA_TYPE_LABEL[options.harmonicaType])} (${escapeHtml(options.harpKey)}) · 1=${escapeHtml(options.songKey)}</div>
      <div>${options.bpm} BPM · ${options.beatsPerMeasure}/4 · ${options.notationMode === 'fixed' ? '固定调 1=C' : '首调记谱'}</div>
    </div>
  </header>
  <main>${rowsHtml.join('')}</main>
  ${legendHtml}
</body>
</html>`;
}

function tokenOctave(tk: FormattedSheetToken): number {
  return tk.octaveDiff;
}

export interface MeasureNoteSlotLayout {
  cx: number;
  slotW: number;
  pillW: number;
}

export interface MeasureNoteLayout {
  unitW: number;
  isDense: boolean;
  jianpuFontSize: number;
  holeFontSize: number;
  slots: MeasureNoteSlotLayout[];
}

export function computeMeasureNoteLayout(
  tokens: FormattedSheetToken[],
  innerW: number,
  startX = 0,
): MeasureNoteLayout {
  const weights = tokens.map(
    (tk) =>
      1 +
      tk.dashCount * 0.65 +
      (tk.hasDot ? 0.2 : 0) +
      Math.max(0, (tk.holeText.length - 2) * 0.16),
  );
  const totalWeight = Math.max(1, weights.reduce((a, b) => a + b, 0));
  const unitW = Math.min(54, innerW / totalWeight);
  const isDense = tokens.length >= 6 || unitW < 34;
  const jianpuFontSize =
    unitW < 26
      ? Math.max(13, Math.floor(unitW * 0.68))
      : isDense
        ? 19
        : 24;
  const holeFontSize =
    unitW < 26
      ? Math.max(9, Math.floor(unitW * 0.4))
      : isDense
        ? 11
        : 13;

  let cursorX = startX;
  const slots: MeasureNoteSlotLayout[] = tokens.map((tk, tIdx) => {
    const slotW = unitW * weights[tIdx];
    const cx = cursorX + unitW * 0.5;
    cursorX += slotW;
    const maxPillW = Math.max(14, unitW - 3);
    const idealPillW = tk.holeText.length * (holeFontSize * 0.68) + 10;
    const minPillW = Math.min(isDense ? 22 : 30, maxPillW);
    const pillW = Math.min(maxPillW, Math.max(minPillW, idealPillW));
    return { cx, slotW, pillW };
  });

  return { unitW, isDense, jianpuFontSize, holeFontSize, slots };
}

/**
 * Render formatted harmonica tab sheet into one or more A4-proportioned Canvas pages (1240 x 1754 px).
 * Safe to invoke only in browser/DOM contexts where `document.createElement('canvas')` is available.
 */
export function renderTabSheetPages(
  notes: TabNoteEvent[],
  options: TabSheetExportOptions,
): HTMLCanvasElement[] {
  const PAGE_W = 1240;
  const PAGE_H = 1754;
  const MARGIN_X = 64;
  const TOP_Y = 160;
  const BOTTOM_Y = PAGE_H - 96;
  const hasVisibleChords =
    options.showChords !== false && notes.some((n) => Boolean(n.chord?.trim()));
  const hasVisibleLyrics =
    options.showLyrics !== false && notes.some((n) => Boolean(n.lyric?.trim()));
  const ROW_H = hasVisibleLyrics || hasVisibleChords ? 196 : 166;
  const perRow = options.measuresPerRow ?? 4;
  const rowsPerPage = Math.max(1, Math.floor((BOTTOM_Y - TOP_Y) / ROW_H));

  const measures = groupNotesByMeasure(notes);
  const rows: TabSheetMeasure[][] = [];
  for (let i = 0; i < measures.length; i += perRow) {
    rows.push(measures.slice(i, i + perRow));
  }
  if (rows.length === 0) rows.push([]);

  const totalPages = Math.max(1, Math.ceil(rows.length / rowsPerPage));
  const isWarm = options.paperTheme === 'warm_paper';
  const paperBg = isWarm ? '#fdf8ee' : '#ffffff';
  const cardBg = isWarm ? '#f7efdf' : '#f8fafc';
  const pages: HTMLCanvasElement[] = [];

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx += 1) {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = paperBg;
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Header
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(options.title || 'HarpStudio Tab Sheet', MARGIN_X, 74);

    ctx.fillStyle = '#475569';
    ctx.font = '18px "Microsoft YaHei", "PingFang SC", sans-serif';
    const metaLine = `${HARMONICA_TYPE_LABEL[options.harmonicaType]} (${options.harpKey})  ·  1=${options.songKey}  ·  ${options.bpm} BPM  ·  ${options.beatsPerMeasure}/4  ·  ${
      options.notationMode === 'fixed' ? '固定调 1=C' : '首调'
    }`;
    ctx.fillText(metaLine, MARGIN_X, 110);

    ctx.textAlign = 'right';
    ctx.fillText(`第 ${pageIdx + 1} / ${totalPages} 页`, PAGE_W - MARGIN_X, 110);
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, 130);
    ctx.lineTo(PAGE_W - MARGIN_X, 130);
    ctx.stroke();

    const pageRows = rows.slice(pageIdx * rowsPerPage, (pageIdx + 1) * rowsPerPage);
    const gridW = PAGE_W - MARGIN_X * 2;
    const gapX = 16;
    const cellW = (gridW - gapX * (perRow - 1)) / perRow;

    pageRows.forEach((row, rIdx) => {
      const y = TOP_Y + rIdx * ROW_H;
      row.forEach((m, cIdx) => {
        const x = MARGIN_X + cIdx * (cellW + gapX);
        const h = ROW_H - 18;

        ctx.fillStyle = cardBg;
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, x, y, cellW, h, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.fillText(`M${m.measureIndex + 1}`, x + 12, y + 22);

        const tokens = m.notes.map((n) => formatTabNoteToken(n, options.notationMode));
        const layout = computeMeasureNoteLayout(tokens, cellW - 24, x + 12);
        const { unitW, jianpuFontSize, holeFontSize, slots } = layout;

        tokens.forEach((tk, tIdx) => {
          const { cx, pillW } = slots[tIdx];

          if (options.showChords !== false && tk.chord) {
            ctx.fillStyle = '#b45309';
            ctx.font = 'bold 13px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(tk.chord, cx, y + 40);
          }

          if (tk.octaveDiff > 0) {
            ctx.fillStyle = '#0f172a';
            const dotCount = Math.min(2, tk.octaveDiff);
            for (let d = 0; d < dotCount; d += 1) {
              ctx.beginPath();
              ctx.arc(cx, y + 52 - d * 6, 2.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          ctx.fillStyle = tk.isRest ? '#94a3b8' : '#0f172a';
          ctx.font = `bold ${jianpuFontSize}px "Microsoft YaHei", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          const noteLabel = `${tk.jianpu}${tk.hasDot ? '·' : ''}`;
          ctx.fillText(noteLabel, cx, y + 80);

          // Draw extension dashes `-` cleanly in their allocated slot space
          if (tk.dashCount > 0) {
            ctx.fillStyle = '#475569';
            ctx.font = `bold ${jianpuFontSize - 2}px "Microsoft YaHei", system-ui, sans-serif`;
            for (let d = 0; d < tk.dashCount; d += 1) {
              const dashX = cx + unitW * (0.52 + d * 0.58);
              ctx.fillText('–', dashX, y + 79);
            }
          }

          // Draw Jianpu duration underlines (eighth / sixteenth notes)
          if (tk.underlineCount > 0) {
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.8;
            const lineHalfW = Math.min(12, unitW * 0.34);
            for (let u = 0; u < tk.underlineCount; u += 1) {
              const ly = y + 86 + u * 4.5;
              ctx.beginPath();
              ctx.moveTo(cx - lineHalfW, ly);
              ctx.lineTo(cx + lineHalfW, ly);
              ctx.stroke();
            }
          }

          if (tk.octaveDiff < 0) {
            ctx.fillStyle = '#0f172a';
            const dotCount = Math.min(2, Math.abs(tk.octaveDiff));
            const baseDotY = tk.underlineCount > 0 ? y + 96 + tk.underlineCount * 3.5 : y + 95;
            for (let d = 0; d < dotCount; d += 1) {
              ctx.beginPath();
              ctx.arc(cx, baseDotY + d * 5.5, 2.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Hole pill (positioned cleanly below low-octave dots)
          const pillY = y + 112;
          if (!tk.isRest) {
            ctx.fillStyle = tk.hasSlide
              ? '#fef3c7'
              : tk.isBend
                ? '#f3e8ff'
                : tk.isBlow
                  ? '#e0f2fe'
                  : '#ffedd5';
            ctx.strokeStyle = tk.hasSlide
              ? '#fcd34d'
              : tk.isBend
                ? '#d8b4fe'
                : tk.isBlow
                  ? '#7dd3fc'
                  : '#fdba74';
            ctx.lineWidth = 1;
            drawRoundedRect(ctx, cx - pillW / 2, pillY, pillW, 24, 6);
            ctx.fill();
            ctx.stroke();
          }

          ctx.fillStyle = tk.isRest
            ? '#94a3b8'
            : tk.hasSlide
              ? '#b45309'
              : tk.isBend
                ? '#7e22ce'
                : tk.isBlow
                  ? '#0369a1'
                  : '#c2410c';
          ctx.font = `bold ${holeFontSize}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(tk.holeText, cx, pillY + 17);

          if (options.showLyrics !== false && tk.lyric) {
            ctx.fillStyle = '#334155';
            const lyricFontSize = unitW < 28 ? 10 : unitW < 36 ? 11.5 : 13;
            ctx.font = `${lyricFontSize}px "Microsoft YaHei", sans-serif`;
            ctx.fillText(tk.lyric, cx, y + 154);
          }
          ctx.textAlign = 'left';
        });
      });
    });

    if (options.showHoleLegend !== false) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, PAGE_H - 68);
      ctx.lineTo(PAGE_W - MARGIN_X, PAGE_H - 68);
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.font = '15px "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        "图例：+ 吹音  |  - 吸音  |  ' 压音  |  OB/OD 超吹/超吸  |  ⇥ 按下推杆  |  0 休止符  ·  HarpStudio Pro",
        PAGE_W / 2,
        PAGE_H - 36,
      );
      ctx.textAlign = 'left';
    }

    pages.push(canvas);
  }

  return pages;
}
