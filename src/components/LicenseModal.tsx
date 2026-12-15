import React from 'react';
import { Check, Copy, Crown, FileUp, KeyRound, ShieldCheck, Trash2, X } from 'lucide-react';
import { I18nDict } from '../core/i18n';
import {
  activateProLicense,
  deactivateProLicenseLocal,
  useLicense,
} from '../core/license';
import { Button, Card, Modal } from './ui';

export interface LicenseModalProps {
  t: I18nDict;
  lockedFeatureLabel?: string | null;
  onStatusMessage: (msg: string) => void;
  onClose: () => void;
}

export const LicenseModal: React.FC<LicenseModalProps> = ({
  t,
  lockedFeatureLabel,
  onStatusMessage,
  onClose,
}) => {
  const lt = t.license;
  const { isPro, requestCode, note, issuedAt, error: statusError, isPreviewMode } = useLicense();

  const [tokenInput, setTokenInput] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleCopyReq = async () => {
    try {
      await navigator.clipboard.writeText(requestCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const runActivate = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setBusy(true);
    setLocalError(null);
    try {
      await activateProLicense(trimmed);
      setTokenInput('');
      onStatusMessage(lt.activatedOk);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setTokenInput(text.trim());
      await runActivate(text);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDeactivate = async () => {
    setBusy(true);
    setLocalError(null);
    try {
      await deactivateProLicenseLocal();
      onStatusMessage(lt.deactivatedOk);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const compareRows = [
    { feature: lt.rowStage, free: lt.rowStageFree, pro: lt.rowStagePro },
    { feature: lt.rowFollow, free: lt.rowFollowFree, pro: lt.rowFollowPro },
    { feature: lt.rowChromatic, free: lt.rowChromaticFree, pro: lt.rowChromaticPro },
    { feature: lt.rowJam, free: lt.rowJamFree, pro: lt.rowJamPro },
    { feature: lt.rowExport, free: lt.rowExportFree, pro: lt.rowExportPro },
  ];

  const displayError = localError || statusError;

  return (
    <Modal open={true} onClose={onClose} size="lg">
      <div className="flex items-start justify-between gap-3 border-b border-hs-border px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-hs-card border ${
              isPro
                ? 'border-amber-400/40 bg-amber-500/15 text-amber-300'
                : 'border-sky-400/35 bg-sky-500/15 text-sky-300'
            }`}
          >
            <Crown className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 id="license-modal-title" className="text-hs-base font-semibold text-hs-text">
              {lt.modalTitle}
            </h2>
            <p className="text-hs-xs text-hs-muted">{lt.modalSubtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-hs-control p-1.5 text-hs-muted hover:bg-hs-hover hover:text-hs-text transition duration-hs-fast"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="max-h-[75vh] overflow-y-auto px-5 py-4 space-y-4">
        {lockedFeatureLabel && !isPro && (
          <div className="rounded-hs-control border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-hs-xs text-amber-200">
            {lt.lockedReasonPrefix}
            <span className="font-semibold">{lockedFeatureLabel}</span>
          </div>
        )}

        <Card variant="inset" padding="md" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className={`h-4 w-4 ${isPro ? 'text-emerald-400' : 'text-hs-muted'}`}
              />
              <span className="text-hs-sm font-semibold text-hs-text">
                {isPro ? lt.statusPro : lt.statusFree}
              </span>
            </div>
            {isPro && (
              <Button
                type="button"
                size="xs"
                variant="subtle"
                onClick={() => void handleDeactivate()}
                disabled={busy}
                leftIcon={<Trash2 className="h-3 w-3" />}
              >
                {lt.deactivateBtn}
              </Button>
            )}
          </div>

          {isPro && (note || issuedAt) && (
            <div className="flex flex-wrap gap-3 text-hs-xs text-hs-muted">
              {note && (
                <span>
                  {lt.noteLabel}: <strong className="text-hs-text">{note}</strong>
                </span>
              )}
              {issuedAt && (
                <span className="font-mono">
                  {new Date(issuedAt * 1000).toLocaleDateString()}
                </span>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-hs-xs text-hs-muted">{lt.requestCodeLabel}</div>
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded-hs-control border border-hs-border bg-hs-bg px-3 py-1.5 font-mono text-hs-sm font-semibold tracking-wider text-sky-300 select-all">
                {requestCode}
              </code>
              <Button
                type="button"
                size="sm"
                variant="accent-soft"
                onClick={() => void handleCopyReq()}
                leftIcon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              >
                {copied ? lt.copied : lt.copyRequestCode}
              </Button>
            </div>
          </div>

          {isPreviewMode && (
            <p className="text-hs-xs text-amber-300/90">{lt.previewHint}</p>
          )}
        </Card>

        {!isPro && (
          <Card variant="inset" padding="md" className="space-y-2.5">
            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-hs-xs font-medium text-hs-sub">
                <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                {lt.tokenLabel}
              </span>
              <textarea
                rows={2}
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder={lt.tokenPlaceholder}
                className="w-full rounded-hs-control border border-hs-border bg-hs-bg px-3 py-2 font-mono text-hs-xs text-hs-text placeholder:text-hs-muted focus:border-sky-400 focus:outline-none"
              />
            </label>

            {displayError && (
              <div className="rounded-hs-control border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-hs-xs text-rose-300">
                {displayError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={busy || !tokenInput.trim() || isPreviewMode}
                onClick={() => void runActivate(tokenInput)}
                leftIcon={<Crown className="h-3.5 w-3.5" />}
              >
                {busy ? lt.activating : lt.activateBtn}
              </Button>
              <Button
                type="button"
                variant="subtle"
                size="sm"
                disabled={busy || isPreviewMode}
                onClick={() => fileInputRef.current?.click()}
                leftIcon={<FileUp className="h-3.5 w-3.5" />}
              >
                {lt.importFileBtn}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".hslic,.txt,.json"
                className="hidden"
                onChange={(e) => void handleFileChange(e)}
              />
            </div>
          </Card>
        )}

        <div className="space-y-2">
          <div className="text-hs-xs font-semibold uppercase tracking-wider text-hs-muted">
            {lt.compareTitle}
          </div>
          <div className="overflow-hidden rounded-hs-card border border-hs-border">
            <table className="w-full text-left text-hs-xs">
              <thead className="bg-hs-bg/80 text-hs-muted">
                <tr>
                  <th className="px-3 py-2 font-semibold">{lt.colFeature}</th>
                  <th className="px-3 py-2 font-semibold">{lt.colFree}</th>
                  <th className="px-3 py-2 font-semibold text-amber-300">{lt.colPro}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hs-border">
                {compareRows.map((row) => (
                  <tr key={row.feature} className="bg-hs-panel/40">
                    <td className="px-3 py-2 font-medium text-hs-text">{row.feature}</td>
                    <td className="px-3 py-2 text-hs-muted">{row.free}</td>
                    <td className="px-3 py-2 text-emerald-300">{row.pro}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Modal>
  );
};
