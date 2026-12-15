import React from 'react';
import { CheckCircle2, Download, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import { TRANSLATIONS } from '../core/i18n';
import {
  createUserDataBackup,
  HarpUserBackupFile,
  parseAndValidateUserBackup,
  restoreUserDataBackup,
} from '../core/userDataBackup';
import { loadLocalePreference } from '../hooks/useAppPreferences';
import { Button, Card, Modal } from './ui';

export interface UserBackupModalProps {
  open: boolean;
  onClose: () => void;
  onStatusMessage?: (msg: string) => void;
}

export const UserBackupModal: React.FC<UserBackupModalProps> = ({
  open,
  onClose,
  onStatusMessage,
}) => {
  const labels = TRANSLATIONS[loadLocalePreference()].userBackup;
  const [currentBackup, setCurrentBackup] = React.useState<HarpUserBackupFile | null>(null);
  const [pendingImport, setPendingImport] = React.useState<HarpUserBackupFile | null>(null);
  const [restoreMode, setRestoreMode] = React.useState<'merge' | 'overwrite'>('merge');
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [exportNotice, setExportNotice] = React.useState<string | null>(null);
  const [restoredCount, setRestoredCount] = React.useState<number | null>(null);
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setCurrentBackup(createUserDataBackup());
    setPendingImport(null);
    setErrorMsg(null);
    setExportNotice(null);
    setRestoredCount(null);
  }, [open]);

  const handleExport = () => {
    const payload = createUserDataBackup();
    const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `HarpStudio_Backup_${dateTag}.harpbackup.json`;
    a.click();
    URL.revokeObjectURL(url);
    const msg = `${labels.exportedDone} (${payload.summary.totalKeys})`;
    setExportNotice(msg);
    onStatusMessage?.(msg);
  };

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setExportNotice(null);
    setRestoredCount(null);
    try {
      const text = await file.text();
      const res = parseAndValidateUserBackup(text);
      if (!res.ok) {
        setPendingImport(null);
        setErrorMsg(res.error);
        return;
      }
      setPendingImport(res.backup);
    } catch {
      setPendingImport(null);
      setErrorMsg(labels.readErr);
    }
  };

  const handleConfirmRestore = () => {
    if (!pendingImport) return;
    const report = restoreUserDataBackup(pendingImport, restoreMode);
    setRestoredCount(report.restoredKeys);
    setCurrentBackup(createUserDataBackup());
    onStatusMessage?.(`${labels.restoredDonePrefix} ${report.restoredKeys} ${labels.restoredDoneSuffix}`);
  };

  const summary = currentBackup?.summary;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={labels.modalTitle}
      subtitle={labels.modalSubtitle}
      size="lg"
    >
      <div className="space-y-4 text-xs">
        <Card variant="inset" padding="sm">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-hs-text">{labels.currentAssets}</span>
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              {labels.localOnly}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border border-hs-border bg-hs-surface px-2.5 py-2">
              <div className="text-[11px] text-hs-muted">{labels.practiceDays}</div>
              <div className="mt-0.5 font-mono text-base font-bold text-hs-text">
                {summary?.practiceDays ?? 0} {labels.daysUnit}
              </div>
            </div>
            <div className="rounded-lg border border-hs-border bg-hs-surface px-2.5 py-2">
              <div className="text-[11px] text-hs-muted">{labels.customSongs}</div>
              <div className="mt-0.5 font-mono text-base font-bold text-hs-text">
                {summary?.customSongsCount ?? 0} {labels.songsUnit}
              </div>
            </div>
            <div className="rounded-lg border border-hs-border bg-hs-surface px-2.5 py-2">
              <div className="text-[11px] text-hs-muted">{labels.customPresets}</div>
              <div className="mt-0.5 font-mono text-base font-bold text-hs-text">
                {summary?.customPresetsCount ?? 0} {labels.presetsUnit}
              </div>
            </div>
            <div className="rounded-lg border border-hs-border bg-hs-surface px-2.5 py-2">
              <div className="text-[11px] text-hs-muted">{labels.rankPassed}</div>
              <div className="mt-0.5 font-mono text-base font-bold text-hs-text">
                {summary?.rankExamsPassed ?? 0} {labels.tiersUnit}
              </div>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button variant="primary" className="justify-center" onClick={handleExport}>
            <Download className="h-4 w-4" />
            <span>{labels.exportBtn}</span>
          </Button>
          <Button
            variant="secondary"
            className="justify-center"
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            <span>{labels.importBtn}</span>
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.harpbackup.json,application/json"
            onChange={handleSelectFile}
            className="hidden"
          />
        </div>

        {exportNotice && (
          <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{exportNotice}</span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-300">
            {errorMsg}
          </div>
        )}

        {pendingImport && (
          <Card variant="inset" padding="sm" className="space-y-3 border-sky-500/40">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-sky-300">
                {labels.verifiedLabel}: v{pendingImport.appVersion} ·{' '}
                {pendingImport.exportedAt.slice(0, 10)}
              </div>
              <div className="text-[11px] text-hs-muted">
                {pendingImport.summary.totalKeys} keys ({pendingImport.summary.practiceDays} {labels.daysUnit} ·{' '}
                {pendingImport.summary.customSongsCount} {labels.songsUnit})
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setRestoreMode('merge')}
                className={`rounded-lg border px-2.5 py-2 text-left transition ${
                  restoreMode === 'merge'
                    ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                    : 'border-hs-border bg-hs-surface text-hs-muted'
                }`}
              >
                <div className="font-semibold">{labels.mergeTitle}</div>
                <div className="text-[11px] opacity-80">{labels.mergeDesc}</div>
              </button>
              <button
                type="button"
                onClick={() => setRestoreMode('overwrite')}
                className={`rounded-lg border px-2.5 py-2 text-left transition ${
                  restoreMode === 'overwrite'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                    : 'border-hs-border bg-hs-surface text-hs-muted'
                }`}
              >
                <div className="font-semibold">{labels.overwriteTitle}</div>
                <div className="text-[11px] opacity-80">{labels.overwriteDesc}</div>
              </button>
            </div>

            <div className="flex justify-end">
              <Button variant="primary" size="sm" onClick={handleConfirmRestore}>
                {labels.confirmRestore}
              </Button>
            </div>
          </Card>
        )}

        {restoredCount !== null && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-emerald-300">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {labels.restoredDonePrefix} {restoredCount} {labels.restoredDoneSuffix}
            </span>
            <Button
              size="xs"
              variant="secondary"
              onClick={() => window.location.reload()}
              leftIcon={<RefreshCw className="h-3 w-3" />}
            >
              {labels.reloadNow}
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
};
