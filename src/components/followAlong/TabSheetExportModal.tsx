import React from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Download, FileCode2, FileMusic, FileText, Printer } from 'lucide-react';
import { HarmonicaKey, HarmonicaType } from '../../core/harmonicaMap';
import { TRANSLATIONS } from '../../core/i18n';
import { tabNotesToMidiBytes, tabNotesToMusicXml } from '../../core/scoreExporter';
import { TabNoteEvent } from '../../core/tabParser';
import {
  buildPrintableTabSheetHtml,
  formatTabSheetText,
  renderTabSheetPages,
  TabSheetExportOptions,
} from '../../core/tabSheetExporter';
import { loadLocalePreference } from '../../hooks/useAppPreferences';
import { Button, Card, Modal, SegmentedControl, Switch, useToast } from '../ui';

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
  const labels = TRANSLATIONS[loadLocalePreference()].tabSheet;
  const [measuresPerRow, setMeasuresPerRow] = React.useState<2 | 4>(4);
  const [paperTheme, setPaperTheme] = React.useState<'print_light' | 'warm_paper'>('print_light');
  const [showLyrics, setShowLyrics] = React.useState<boolean>(true);
  const [showChords, setShowChords] = React.useState<boolean>(true);
  const [showHoleLegend, setShowHoleLegend] = React.useState<boolean>(true);
  const [previewZoom, setPreviewZoom] = React.useState<'fit' | 'detail'>('fit');
  const [pageIdx, setPageIdx] = React.useState<number>(0);
  const [pages, setPages] = React.useState<HTMLCanvasElement[]>([]);
  const [actionNotice, setActionNotice] = React.useState<string | null>(null);
  const previewCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const { showToast } = useToast();

  const hasLyrics = React.useMemo(
    () => notes.some((n) => Boolean(n.lyric?.trim())),
    [notes],
  );
  const hasChords = React.useMemo(
    () => notes.some((n) => Boolean(n.chord?.trim())),
    [notes],
  );

  const options: TabSheetExportOptions = React.useMemo(
    () => ({
      title: title || 'HarpStudio Tab',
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
    if (!open) {
      setActionNotice(null);
      return;
    }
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

  const notifyAction = (msg: string) => {
    setActionNotice(msg);
    showToast({ message: msg, variant: 'success' });
    onStatusMessage?.(msg);
  };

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
    notifyAction(`${labels.pngDone} (${rendered.length} ${labels.pagesSuffix})`);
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
      notifyAction(labels.printDone);
      return;
    }
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(options.title)}_A4_print.html`;
    a.click();
    URL.revokeObjectURL(url);
    notifyAction(labels.printFallbackDone);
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
    notifyAction(labels.txtDone);
  };

  const handleDownloadMidi = () => {
    const bytes = tabNotesToMidiBytes(notes, {
      title: options.title,
      bpm,
      songKey,
    });
    const blob = new Blob([new Uint8Array(bytes)], { type: 'audio/midi' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(options.title)}.mid`;
    a.click();
    URL.revokeObjectURL(url);
    notifyAction('已导出标准 MIDI (.mid)，可导入 DAW / 编曲软件');
  };

  const handleDownloadMusicXml = () => {
    const xml = tabNotesToMusicXml(notes, {
      title: options.title,
      bpm,
      songKey,
      includeLyrics: hasLyrics && showLyrics,
      includeChords: hasChords && showChords,
      includeHoleLabels: true,
    });
    const blob = new Blob([xml], { type: 'application/vnd.recordare.musicxml+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(options.title)}.musicxml`;
    a.click();
    URL.revokeObjectURL(url);
    notifyAction('已导出 MusicXML (.musicxml)，可用 MuseScore 等打谱软件打开');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={labels.modalTitle}
      subtitle={`${options.title} · ${harpKey} · 1=${songKey} · ${bpm} BPM · ${beatsPerMeasure}/4`}
      size="xl"
    >
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[1fr_296px]">
        <div className="flex flex-col rounded-hs-card border border-hs-border bg-hs-surface-1 p-3.5">
          <div className="mb-2.5 flex w-full items-center justify-between gap-2 text-hs-xs text-hs-muted">
            <span className="font-medium text-hs-sub">
              {labels.previewLabel} · {Math.max(1, pages.length)} {labels.pagesSuffix}
            </span>
            <div className="flex items-center gap-2">
              <SegmentedControl<'fit' | 'detail'>
                size="sm"
                ariaLabel={labels.previewLabel}
                value={previewZoom}
                onChange={setPreviewZoom}
                options={[
                  { value: 'fit', label: labels.previewFit },
                  { value: 'detail', label: labels.previewDetail },
                ]}
              />
              {pages.length > 1 && (
                <div className="inline-flex items-center gap-1.5">
                  <Button
                    size="icon"
                    variant="secondary"
                    disabled={pageIdx <= 0}
                    onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
                    className="h-6 w-6 p-0"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </Button>
                  <span className="min-w-[3rem] text-center font-mono text-hs-xs tabular-nums text-hs-text">
                    {pageIdx + 1} / {pages.length}
                  </span>
                  <Button
                    size="icon"
                    variant="secondary"
                    disabled={pageIdx >= pages.length - 1}
                    onClick={() => setPageIdx((p) => Math.min(pages.length - 1, p + 1))}
                    className="h-6 w-6 p-0"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </div>
          </div>
          <div className="flex max-h-[60vh] w-full items-start justify-center overflow-auto rounded-hs-control border border-hs-border/70 bg-hs-bg/50 p-3">
            <canvas
              ref={previewCanvasRef}
              className={
                previewZoom === 'fit'
                  ? 'mx-auto block max-h-[55vh] w-auto max-w-full rounded-md border border-black/10 bg-white shadow-hs-card'
                  : 'mx-auto block h-auto w-full max-w-[560px] rounded-md border border-black/10 bg-white shadow-hs-card'
              }
            />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <Card variant="inset" padding="sm" className="space-y-3">
              <div>
                <div className="mb-1.5 text-hs-xs font-semibold text-hs-sub">
                  {labels.measuresPerRowLabel}
                </div>
                <SegmentedControl<2 | 4>
                  size="sm"
                  fullWidth
                  ariaLabel={labels.measuresPerRowLabel}
                  value={measuresPerRow}
                  onChange={setMeasuresPerRow}
                  options={[
                    { value: 4, label: labels.fourMeasuresStd },
                    { value: 2, label: labels.twoMeasuresLarge },
                  ]}
                />
              </div>

              <div>
                <div className="mb-1.5 text-hs-xs font-semibold text-hs-sub">
                  {labels.paperThemeLabel}
                </div>
                <SegmentedControl<'print_light' | 'warm_paper'>
                  size="sm"
                  fullWidth
                  ariaLabel={labels.paperThemeLabel}
                  value={paperTheme}
                  onChange={setPaperTheme}
                  options={[
                    { value: 'print_light', label: labels.paperLight },
                    { value: 'warm_paper', label: labels.paperWarm },
                  ]}
                />
              </div>
            </Card>

            <Card variant="inset" padding="sm" className="space-y-2.5">
              <Switch
                size="sm"
                label={labels.showLyrics}
                description={!hasLyrics ? labels.noLyricsHint : undefined}
                disabled={!hasLyrics}
                checked={hasLyrics && showLyrics}
                onChange={setShowLyrics}
              />
              <Switch
                size="sm"
                label={labels.showChords}
                description={!hasChords ? labels.noChordsHint : undefined}
                disabled={!hasChords}
                checked={hasChords && showChords}
                onChange={setShowChords}
              />
              <Switch
                size="sm"
                label={labels.showLegend}
                checked={showHoleLegend}
                onChange={setShowHoleLegend}
              />
            </Card>
          </div>

          <div className="space-y-2 border-t border-hs-border pt-3">
            {actionNotice && (
              <div className="hs-fade-in flex items-start gap-2 rounded-hs-control border border-hs-good/35 bg-hs-good-soft px-3 py-2 text-hs-xs text-hs-good-fg">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{actionNotice}</span>
              </div>
            )}
            <Button
              variant="primary"
              size="lg"
              fullWidth
              disabled={notes.length === 0}
              onClick={handleDownloadPng}
            >
              <Download className="h-4 w-4" />
              <span>{labels.exportPng}</span>
            </Button>
            <Button
              variant="secondary"
              size="md"
              fullWidth
              disabled={notes.length === 0}
              onClick={handlePrintA4}
            >
              <Printer className="h-4 w-4" />
              <span>{labels.printA4}</span>
            </Button>
            <Button
              variant="ghost"
              size="md"
              fullWidth
              disabled={notes.length === 0}
              onClick={handleDownloadTxt}
            >
              <FileText className="h-4 w-4" />
              <span>{labels.exportTxt}</span>
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                disabled={notes.length === 0}
                onClick={handleDownloadMidi}
              >
                <FileMusic className="h-3.5 w-3.5" />
                <span>导出 MIDI</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                disabled={notes.length === 0}
                onClick={handleDownloadMusicXml}
              >
                <FileCode2 className="h-3.5 w-3.5" />
                <span>MusicXML</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
