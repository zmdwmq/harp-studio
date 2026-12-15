import React from 'react';
import { CheckCircle2, Download, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import {
  createUserDataBackup,
  HarpUserBackupFile,
  parseAndValidateUserBackup,
  restoreUserDataBackup,
} from '../core/userDataBackup';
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
  const [currentBackup, setCurrentBackup] = React.useState<HarpUserBackupFile | null>(null);
  const [pendingImport, setPendingImport] = React.useState<HarpUserBackupFile | null>(null);
  const [restoreMode, setRestoreMode] = React.useState<'merge' | 'overwrite'>('merge');
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [restoredCount, setRestoredCount] = React.useState<number | null>(null);
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setCurrentBackup(createUserDataBackup());
    setPendingImport(null);
    setErrorMsg(null);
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
    onStatusMessage?.(`已导出个人数据备份（共 ${payload.summary.totalKeys} 项配置与记录）`);
  };

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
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
      setErrorMsg('读取备份文件失败，请确认文件可读且编码为 UTF-8。');
    }
  };

  const handleConfirmRestore = () => {
    if (!pendingImport) return;
    const report = restoreUserDataBackup(pendingImport, restoreMode);
    setRestoredCount(report.restoredKeys);
    setCurrentBackup(createUserDataBackup());
    onStatusMessage?.(
      `已${restoreMode === 'overwrite' ? '覆盖' : '合并'}恢复 ${report.restoredKeys} 项个人数据`,
    );
  };

  const summary = currentBackup?.summary;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="个人练琴与配置全量备份 / 恢复（免费）"
      subtitle="涵盖打卡记录、成就、段位、自定义曲谱、DSP 预设、延迟校准与界面偏好（不影响 Pro 离线授权）"
      size="lg"
    >
      <div className="space-y-4 text-xs">
        <Card variant="inset" padding="sm">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold text-hs-text">本机当前可备份资产</span>
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              纯本地导出，不上传云端
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border border-hs-border bg-hs-surface px-2.5 py-2">
              <div className="text-[11px] text-hs-muted">打卡天数</div>
              <div className="mt-0.5 font-mono text-base font-bold text-hs-text">
                {summary?.practiceDays ?? 0} 天
              </div>
            </div>
            <div className="rounded-lg border border-hs-border bg-hs-surface px-2.5 py-2">
              <div className="text-[11px] text-hs-muted">自定义曲谱</div>
              <div className="mt-0.5 font-mono text-base font-bold text-hs-text">
                {summary?.customSongsCount ?? 0} 首
              </div>
            </div>
            <div className="rounded-lg border border-hs-border bg-hs-surface px-2.5 py-2">
              <div className="text-[11px] text-hs-muted">自定义音色</div>
              <div className="mt-0.5 font-mono text-base font-bold text-hs-text">
                {summary?.customPresetsCount ?? 0} 套
              </div>
            </div>
            <div className="rounded-lg border border-hs-border bg-hs-surface px-2.5 py-2">
              <div className="text-[11px] text-hs-muted">已过段位</div>
              <div className="mt-0.5 font-mono text-base font-bold text-hs-text">
                {summary?.rankExamsPassed ?? 0} 阶
              </div>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button variant="primary" className="justify-center" onClick={handleExport}>
            <Download className="h-4 w-4" />
            <span>导出备份 (.harpbackup.json)</span>
          </Button>
          <Button
            variant="secondary"
            className="justify-center"
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            <span>选择备份文件恢复</span>
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.harpbackup.json,application/json"
            onChange={handleSelectFile}
            className="hidden"
          />
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-300">
            {errorMsg}
          </div>
        )}

        {pendingImport && (
          <Card variant="inset" padding="sm" className="space-y-3 border-sky-500/40">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-sky-300">
                已校验备份：v{pendingImport.appVersion} ·{' '}
                {pendingImport.exportedAt.slice(0, 10)}
              </div>
              <div className="text-[11px] text-hs-muted">
                共 {pendingImport.summary.totalKeys} 项（{pendingImport.summary.practiceDays} 天打卡 ·{' '}
                {pendingImport.summary.customSongsCount} 首自建谱）
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRestoreMode('merge')}
                className={`rounded-lg border px-2.5 py-2 text-left transition ${
                  restoreMode === 'merge'
                    ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                    : 'border-hs-border bg-hs-surface text-hs-muted'
                }`}
              >
                <div className="font-semibold">合并恢复（推荐）</div>
                <div className="text-[11px] opacity-80">仅补全本机缺失项，不覆盖现有记录</div>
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
                <div className="font-semibold">完全覆盖恢复</div>
                <div className="text-[11px] opacity-80">清空当前记录并还原为备份文件状态</div>
              </button>
            </div>

            <div className="flex justify-end">
              <Button variant="primary" size="sm" onClick={handleConfirmRestore}>
                确认执行恢复
              </Button>
            </div>
          </Card>
        )}

        {restoredCount !== null && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-emerald-300">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" />
              成功恢复 {restoredCount} 项数据！刷新页面后全部界面状态立即生效。
            </span>
            <Button
              size="xs"
              variant="secondary"
              onClick={() => window.location.reload()}
              leftIcon={<RefreshCw className="h-3 w-3" />}
            >
              立即刷新
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
};
