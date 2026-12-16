import React from 'react';
import { AlertTriangle, CheckCircle2, Cpu, Download, Footprints, Headphones, Keyboard, XCircle } from 'lucide-react';
import { isTauriRuntime } from '../adapters/platformAdapter';
import type { WasapiStatsSnapshot } from '../adapters/tauriDspBridge';
import type { AppLocale, I18nDict } from '../core/i18n';
import { APP_VERSION } from '../core/version';
import { ScrollingTipsTicker } from './ScrollingTipsTicker';
import { Button } from './ui';

interface AppFooterBarProps {
  t: I18nDict;
  locale: AppLocale;
  statusMsg: string;
  toastVisible: boolean;
  isDraggingAudio: boolean;
  onDragLeaveAudio: () => void;
  onDropAudioFile: (e: React.DragEvent<HTMLDivElement>) => void;
  audioBackend: 'webaudio' | 'wasapi';
  wasapiStats: WasapiStatsSnapshot | null;
  onChangeAudioBackend: (backend: 'webaudio' | 'wasapi') => void;
  monitorEnabled: boolean;
  onToggleMonitor: () => void;
  midiDevicesCount: number;
  onOpenPedal: () => void;
  onOpenShortcuts: () => void;
}

export type ToastTone = 'success' | 'warning' | 'danger' | 'info';

export function classifyToastTone(msg: string): ToastTone {
  if (/失败|错误|无法|异常|超时|未检测到/.test(msg)) return 'danger';
  if (/警告|取消|提示|注意|回退|削波/.test(msg)) return 'warning';
  if (/✓|成功|已保存|已导出|已入库|已同步|已开启|已启用|完成/.test(msg)) return 'success';
  return 'info';
}

const TOAST_TONE_BORDER: Record<ToastTone, string> = {
  success: 'border-emerald-500/40',
  warning: 'border-amber-500/45',
  danger: 'border-rose-500/45',
  info: 'border-hs-border-strong',
};

export const AppFooterBar: React.FC<AppFooterBarProps> = ({
  t,
  locale,
  statusMsg,
  toastVisible,
  isDraggingAudio,
  onDragLeaveAudio,
  onDropAudioFile,
  audioBackend,
  wasapiStats,
  onChangeAudioBackend,
  monitorEnabled,
  onToggleMonitor,
  midiDevicesCount,
  onOpenPedal,
  onOpenShortcuts,
}) => {
  const toastTone = classifyToastTone(statusMsg);

  return (
    <>
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-hs-border bg-hs-panel px-5 py-1.5 text-hs-sm text-hs-muted lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-center lg:gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 lg:flex-none">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400/80" />
          <span className="truncate">{statusMsg}</span>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-center gap-1.5 lg:justify-self-center">
          {isTauriRuntime() && (
            <Button
              type="button"
              size="xs"
              variant={audioBackend === 'wasapi' ? 'success' : 'subtle'}
              onClick={() => onChangeAudioBackend(audioBackend === 'wasapi' ? 'webaudio' : 'wasapi')}
              title={
                wasapiStats && audioBackend === 'wasapi'
                  ? `点击切换音频采集引擎 | 采集 ${wasapiStats.captureSampleRate}Hz · 耳返 ${
                      wasapiStats.monitorSampleRate > 0 ? `${wasapiStats.monitorSampleRate}Hz` : '待机'
                    }${wasapiStats.sampleRateMatched ? ' (同频直通)' : ' (重采样)'} · XRun ${
                      wasapiStats.captureOverruns + wasapiStats.monitorOverruns + wasapiStats.monitorUnderruns
                    }`
                  : '点击切换音频采集引擎'
              }
              leftIcon={<Cpu className="h-3 w-3" />}
            >
              {audioBackend === 'wasapi' ? 'WASAPI' : 'WebAudio'}
              {wasapiStats &&
                audioBackend === 'wasapi' &&
                wasapiStats.captureOverruns +
                  wasapiStats.monitorOverruns +
                  wasapiStats.monitorUnderruns >
                  0 && (
                  <span className="ml-0.5 rounded bg-amber-500/25 px-1 text-hs-2xs font-mono text-hs-warn-fg">
                    XRun {wasapiStats.captureOverruns + wasapiStats.monitorOverruns + wasapiStats.monitorUnderruns}
                  </span>
                )}
            </Button>
          )}

          <Button
            type="button"
            size="xs"
            variant={monitorEnabled ? 'warning' : 'subtle'}
            onClick={onToggleMonitor}
            title={t.monitorTip}
            leftIcon={<Headphones className="h-3 w-3" />}
          >
            {monitorEnabled ? '耳返开' : '耳返关'}
          </Button>

          <Button
            type="button"
            size="xs"
            variant={midiDevicesCount > 0 ? 'success' : 'subtle'}
            onClick={onOpenPedal}
            title="MIDI / 蓝牙脚踏开关映射"
            leftIcon={<Footprints className="h-3 w-3" />}
          >
            {midiDevicesCount > 0 ? `脚踏 ${midiDevicesCount}` : '脚踏'}
          </Button>

          <Button
            type="button"
            size="xs"
            variant="subtle"
            onClick={onOpenShortcuts}
            title="键盘快捷键速查 (?)"
            leftIcon={<Keyboard className="h-3 w-3" />}
          >
            <span>?</span>
          </Button>

          <span className="px-1 font-mono text-hs-xs font-semibold text-hs-muted">
            HarpStudio {APP_VERSION}
          </span>
        </div>

        <div className="hidden min-w-0 lg:flex lg:justify-end">
          <ScrollingTipsTicker locale={locale} />
        </div>
      </footer>

      {toastVisible && (
        <div
          role="status"
          aria-live="polite"
          data-toast-tone={toastTone}
          className={`hs-toast-in fixed bottom-11 right-5 z-40 flex max-w-sm items-center gap-2.5 rounded-hs-pill border bg-hs-panel-glass px-4 py-2 text-hs-sm text-hs-text shadow-hs-modal backdrop-blur-md ${TOAST_TONE_BORDER[toastTone]}`}
        >
          {toastTone === 'success' && (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          )}
          {toastTone === 'warning' && (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          )}
          {toastTone === 'danger' && (
            <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
          )}
          {toastTone === 'info' && (
            <span className="h-2 w-2 shrink-0 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
          )}
          <span className="truncate">{statusMsg}</span>
        </div>
      )}

      {isDraggingAudio && (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={onDragLeaveAudio}
          onDrop={onDropAudioFile}
          className="hs-fade-in fixed inset-0 z-50 flex items-center justify-center bg-hs-backdrop p-6 backdrop-blur-md"
        >
          <div className="flex w-full max-w-md flex-col items-center gap-3 rounded-hs-modal border-2 border-dashed border-sky-400 bg-hs-panel-glass px-8 py-12 text-center shadow-[0_0_40px_rgba(56,189,248,0.25)]">
            <span className="flex h-12 w-12 items-center justify-center rounded-hs-modal bg-sky-500/20 text-hs-accent ring-1 ring-sky-400/40">
              <Download className="h-6 w-6 rotate-180" />
            </span>
            <p className="text-hs-lg font-bold text-hs-text">松开鼠标以加载伴奏音频</p>
            <p className="text-hs-sm text-hs-muted">支持 MP3 / WAV / FLAC / OGG / M4A / AAC</p>
          </div>
        </div>
      )}
    </>
  );
};
