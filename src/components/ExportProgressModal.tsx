import React from 'react';
import { AudioLines, FolderArchive, Loader2, Video } from 'lucide-react';
import type { BusyProgressTask } from '../hooks/useProjectAndExport';
import type { AppLocale } from '../core/i18n';

interface ExportProgressModalProps {
  task: BusyProgressTask | null;
  locale: AppLocale;
}

const HINT_TEXT: Record<AppLocale, string> = {
  zh: '正在处理音频或工程数据，低配设备可能需要数秒，请勿关闭窗口',
  en: 'Processing audio/project data. This may take a few seconds on lower-spec PCs — please keep the window open.',
  ja: '音声・プロジェクトデータを処理中です。低スペックPCでは数秒かかる場合がありますので、ウィンドウを閉じないでください。',
};

const CANCEL_LABEL: Record<AppLocale, string> = {
  zh: '取消导出',
  en: 'Cancel',
  ja: 'キャンセル',
};

export const ExportProgressModal: React.FC<ExportProgressModalProps> = ({ task, locale }) => {
  if (!task) return null;
  const pct = Math.max(0, Math.min(100, Math.round(task.progress * 100)));
  const Icon = task.kind === 'video' ? Video : task.kind === 'audio' ? AudioLines : FolderArchive;

  return (
    <div
      className="hs-titlebar-no-drag fixed inset-0 z-50 flex items-center justify-center bg-hs-backdrop p-4 backdrop-blur-md animate-hs-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={task.title}
    >
      <div className="hs-modal-in w-full max-w-md rounded-hs-modal border border-hs-border-strong bg-hs-panel p-5 shadow-hs-modal">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-hs-card bg-hs-accent-soft text-sky-400">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-hs-base font-bold text-hs-text">{task.title}</h3>
            <div className="mt-0.5 flex items-center gap-1.5 text-hs-xs text-hs-sub">
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-sky-400" />
              <span className="truncate">{task.stage}</span>
            </div>
          </div>
          <span className="shrink-0 font-mono text-hs-base font-bold tabular-nums text-sky-400">
            {pct}%
          </span>
        </div>

        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full border border-hs-border bg-hs-bg">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-400 transition-[width] duration-150 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-hs-2xs leading-relaxed text-hs-muted">
            {HINT_TEXT[locale]}
          </p>
          {task.onCancel && (
            <button
              type="button"
              onClick={task.onCancel}
              className="shrink-0 rounded-hs-control border border-hs-border bg-hs-surface-1 px-3 py-1 text-hs-xs font-semibold text-hs-text hover:bg-hs-hover transition duration-hs-fast"
            >
              {CANCEL_LABEL[locale]}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
