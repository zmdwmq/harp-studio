import React from 'react';
import { Check, Copy, Download, Image as ImageIcon } from 'lucide-react';
import { TRANSLATIONS } from '../core/i18n';
import { loadLocalePreference, THEME_STORAGE_KEY } from '../hooks/useAppPreferences';
import { safeGetItem } from '../core/safeStorage';
import {
  ACHIEVEMENT_CARD_HEIGHT,
  ACHIEVEMENT_CARD_WIDTH,
  type AchievementCardData,
  type ShareCardThemeId,
  canvasToPngBlob,
  downloadCanvasPng,
  drawAchievementCard,
  resolveShareCardTheme,
} from '../core/shareCard';
import { Button, Modal } from './ui';

interface ShareCardModalProps {
  open: boolean;
  data: AchievementCardData;
  onClose: () => void;
}

function detectInitialTheme(): ShareCardThemeId {
  try {
    const stored = safeGetItem(THEME_STORAGE_KEY) ?? 'dark';
    const prefersDark =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    return resolveShareCardTheme(stored, prefersDark);
  } catch {
    return 'dark';
  }
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({ open, data, onClose }) => {
  const t = TRANSLATIONS[loadLocalePreference()].shareCard;
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [themeId, setThemeId] = React.useState<ShareCardThemeId>(() => detectInitialTheme());
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'unsupported'>('idle');

  React.useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawAchievementCard(ctx, data, themeId);
  }, [open, data, themeId]);

  const handleSave = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    await downloadCanvasPng(canvas, `HarpStudio_Achievement_${data.generatedDateLabel}.png`);
  };

  const handleCopy = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await canvasToPngBlob(canvas);
    if (
      !blob ||
      typeof navigator === 'undefined' ||
      !navigator.clipboard ||
      typeof navigator.clipboard.write !== 'function' ||
      typeof ClipboardItem === 'undefined'
    ) {
      setCopyState('unsupported');
      return;
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopyState('copied');
      setTimeout(() => setCopyState('idle'), 2500);
    } catch {
      setCopyState('unsupported');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      icon={<ImageIcon className="h-4 w-4 text-sky-400" />}
      title={t.modalTitle}
      bodyClassName="space-y-3"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-hs-2xs text-hs-muted">{t.localOnlyHint}</span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleCopy}
              leftIcon={copyState === 'copied' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            >
              {copyState === 'copied' ? t.copied : t.copyImage}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={handleSave}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              {t.savePng}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-hs-xs text-hs-muted">{t.themeLabel}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'dark', label: t.themeDark },
              { id: 'light', label: t.themeLight },
              { id: 'warm_paper', label: t.themeWarm },
              { id: 'vintage', label: t.themeVintage },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setThemeId(item.id)}
              className={`rounded-hs-control border px-2.5 py-1 text-hs-xs transition ${
                themeId === item.id
                  ? 'border-sky-400 bg-sky-500/20 font-semibold text-hs-accent'
                  : 'border-hs-border bg-hs-panel text-hs-muted hover:text-hs-text'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {copyState === 'unsupported' && (
        <div className="rounded-hs-control border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-hs-xs text-hs-warn-fg">
          {t.copyUnsupported}
        </div>
      )}

      <div className="flex justify-center rounded-hs-card border border-hs-border bg-hs-bg p-3">
        <canvas
          ref={canvasRef}
          width={ACHIEVEMENT_CARD_WIDTH}
          height={ACHIEVEMENT_CARD_HEIGHT}
          className="max-h-[58vh] w-auto rounded-hs-control shadow-lg"
        />
      </div>
    </Modal>
  );
};
