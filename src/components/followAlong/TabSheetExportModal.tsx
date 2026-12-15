import React from 'react';
import { ChevronLeft, ChevronRight, Download, FileText, Printer } from 'lucide-react';
import { HarmonicaKey, HarmonicaType } from '../../core/harmonicaMap';
import { TabNoteEvent } from '../../core/tabParser';
import {
  buildPrintableTabSheetHtml,
  formatTabSheetText,
  renderTabSheetPages,
  TabSheetExportOptions,
} from '../../core/tabSheetExporter';
import { Button, Modal } from '../ui';

export interface TabSheetExportModalProps {
  open: boolean;
  notes: TabNoteEvent[];
  title: string;
  bpm: number;
  beatsPerMeasure: number;
  harmonicaType: HarmonicaType;
  harpKey: HarmonicaKey;
  songKey: HarmonicaKey;
  notationMode: 'fixed' | 'movable';
  onClose: () => void;
  onStatusMessage?: (msg: string) => void;
}

function sanitizeFilename(raw: string): string {
  return (raw || 'harpstudio-tab')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 60);
}

export const TabSheetExportModal: React.FC<TabSheetExportModalProps> = ({
  open,
  notes,
  title,
  bpm,
  beatsPerMeasure,
  harmonicaType,
  harpKey,
  songKey,
  notationMode,
  onClose,
  onStatusMessage,
}) => {
  const [measuresPerRow, setMeasuresPerRow] = React.useState<2 | 4>(4);
  const [paperTheme, setPaperTheme] = React.useState<'print_light' | 'warm_paper'>('print_light');
  const [showLyrics, setShowLyrics] = React.useState<boolean>(true);
  const [showChords, setShowChords] = React.useState<boolean>(true);
  const [showHoleLegend, setShowHoleLegend] = React.useState<boolean>(true);
  const [pageIdx, setPageIdx] = React.useState<number>(0);
  const [pages, setPages] = React.useState<HTMLCanvasElement[]>([]);
  const previewCanvasRef = React.useRef<HTMLCanvasElement | null>(null);

  const options: TabSheetExportOptions = React.useMemo(
    () => ({
      title: title || '未命名曲谱',
      bpm,
      beatsPerMeasure,
      harmonicaType,
      harpKey,
      songKey,
      notationMode,
      measuresPerRow,
      showLyrics,
      showChords,
      showHoleLegend,
      paperTheme,
    }),
    [
      title,
      bpm,
      beatsPerMeasure,
      harmonicaType,
      harpKey,
      songKey,
      notationMode,
      measuresPerRow,
      showLyrics,
      showChords,
      showHoleLegend,
      paperTheme,
    ],
  );

  React.useEffect(() => {
    if (!open) return;
    const rendered = renderTabSheetPages(notes, options);
    setPages(rendered);
    setPageIdx((prev) => Math.min(prev, Math.max(0, rendered.length - 1)));
  }, [open, notes, options]);

  React.useEffect(() => {
    if (!open) return;
    const target = previewCanvasRef.current;
    const source = pages[pageIdx];
    if (!target || !source) return;
    target.width = source.width;
    target.height = source.height;
    const ctx = target.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(source, 0, 0);
    }
  }, [open, pages, pageIdx]);

  const handleDownloadPng = () => {
    const rendered = pages.length > 0 ? pages : renderTabSheetPages(notes, options);
    const base = sanitizeFilename(options.title);
    rendered.forEach((canvas, idx) => {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download =
        rendered.length === 1
          ? `${base}_tab.png`
          : `${base}_tab_p${idx + 1}.png`;
      a.click();
    });
    onStatusMessage?.(`已导出 ${rendered.length} 页高清口琴孔位谱纸 (PNG)`);
  };

  const handlePrintA4 = () => {
    const html = buildPrintableTabSheetHtml(notes, options);
    const popup = window.open('', '_blank', 'width=920,height=1100');
    if (popup) {
      popup.document.open();
      popup.document.write(html);
      popup.document.close();
      popup.focus();
      window.setTimeout(() => {
        popup.print();
      }, 220);
      onStatusMessage?.('已打开 A4 打印预览（可在系统打印中选择“另存为 PDF”）');
      return;
    }
    // Fallback: download standalone printable HTML if popup blocked
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(options.title)}_A4_print.html`;
    a.click();
    URL.revokeObjectURL(url);
    onStatusMessage?.('已导出 A4 可打印谱纸 HTML（用浏览器打开即可打印/存 PDF）');
  };

  const handleDownloadTxt = () => {
    const text = formatTabSheetText(notes, options);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(options.title)}_tab.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onStatusMessage?.('已导出纯文本简谱与孔位对照 (.txt)');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="口琴孔位谱纸导出与 A4 打印 (Pro)"
      subtitle={`${options.title} · ${harpKey} 调口琴 · 1=${songKey} · ${bpm} BPM`}
      size="xl"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_270px]">
        <div className="flex flex-col items-center rounded-xl border border-hs-border bg-hs-elevated/60 p-3">
          <div className="mb-2 flex w-full items-center justify-between text-xs text-hs-muted">
            <span>A4 谱纸实时预览（共 {Math.max(1, pages.length)} 页）</span>
            {pages.length > 1 && (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={pageIdx <= 0}
                  onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
                  className="rounded border border-hs-border bg-hs-surface px-1.5 py-0.5 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="tabular-nums">
                  {pageIdx + 1} / {pages.length}
                </span>
                <button
                  type="button"
                  disabled={pageIdx >= pages.length - 1}
                  onClick={() => setPageIdx((p) => Math.min(pages.length - 1, p + 1))}
                  className="rounded border border-hs-border bg-hs-surface px-1.5 py-0.5 disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
          <div className="max-h-[58vh] w-full overflow-auto rounded-lg border border-hs-border bg-white shadow-inner">
            <canvas ref={previewCanvasRef} className="mx-auto block h-auto w-full max-w-[540px]" />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4">
          <div className="space-y-3 rounded-xl border border-hs-border bg-hs-elevated/40 p-3 text-xs">
            <div>
              <div className="mb-1.5 font-semibold text-hs-text">每行小节数</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setMeasuresPerRow(4)}
                  className={`rounded-lg border px-2 py-1.5 font-medium transition ${
                    measuresPerRow === 4
                      ? 'border-hs-accent bg-hs-accent/15 text-hs-accent'
                      : 'border-hs-border bg-hs-surface text-hs-muted hover:text-hs-text'
                  }`}
                >
                  4 小节 (标准)
                </button>
                <button
                  type="button"
                  onClick={() => setMeasuresPerRow(2)}
                  className={`rounded-lg border px-2 py-1.5 font-medium transition ${
                    measuresPerRow === 2
                      ? 'border-hs-accent bg-hs-accent/15 text-hs-accent'
                      : 'border-hs-border bg-hs-surface text-hs-muted hover:text-hs-text'
                  }`}
                >
                  2 小节 (大字)
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1.5 font-semibold text-hs-text">纸张底色</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setPaperTheme('print_light')}
                  className={`rounded-lg border px-2 py-1.5 font-medium transition ${
                    paperTheme === 'print_light'
                      ? 'border-hs-accent bg-hs-accent/15 text-hs-accent'
                      : 'border-hs-border bg-hs-surface text-hs-muted hover:text-hs-text'
                  }`}
                >
                  白底打印
                </button>
                <button
                  type="button"
                  onClick={() => setPaperTheme('warm_paper')}
                  className={`rounded-lg border px-2 py-1.5 font-medium transition ${
                    paperTheme === 'warm_paper'
                      ? 'border-hs-accent bg-hs-accent/15 text-hs-accent'
                      : 'border-hs-border bg-hs-surface text-hs-muted hover:text-hs-text'
                  }`}
                >
                  护眼米黄
                </button>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="flex cursor-pointer items-center justify-between text-hs-text">
                <span>显示歌词字幕</span>
                <input
                  type="checkbox"
                  checked={showLyrics}
                  onChange={(e) => setShowLyrics(e.target.checked)}
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between text-hs-text">
                <span>显示和弦标记</span>
                <input
                  type="checkbox"
                  checked={showChords}
                  onChange={(e) => setShowChords(e.target.checked)}
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between text-hs-text">
                <span>页脚孔位图例</span>
                <input
                  type="checkbox"
                  checked={showHoleLegend}
                  onChange={(e) => setShowHoleLegend(e.target.checked)}
                />
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <Button
              variant="primary"
              className="w-full justify-center"
              disabled={notes.length === 0}
              onClick={handleDownloadPng}
            >
              <Download className="h-4 w-4" />
              <span>导出高清 PNG 谱图</span>
            </Button>
            <Button
              variant="secondary"
              className="w-full justify-center"
              disabled={notes.length === 0}
              onClick={handlePrintA4}
            >
              <Printer className="h-4 w-4" />
              <span>A4 打印 / 另存为 PDF</span>
            </Button>
            <Button
              variant="ghost"
              className="w-full justify-center border border-hs-border"
              disabled={notes.length === 0}
              onClick={handleDownloadTxt}
            >
              <FileText className="h-4 w-4" />
              <span>导出纯文本孔位谱 (.txt)</span>
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
