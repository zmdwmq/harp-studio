import React from 'react';
import { Cpu, Download, Footprints, Headphones, Keyboard } from 'lucide-react';
import { isTauriRuntime } from '../adapters/platformAdapter';
import type { WasapiStatsSnapshot } from '../adapters/tauriDspBridge';
import type { AppLocale, I18nDict } from '../core/i18n';
import { APP_VERSION } from '../core/version';
import { ScrollingTipsTicker } from './ScrollingTipsTicker';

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
  return (
    <>
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#283042] bg-[#141821] px-5 py-1.5 text-xs text-slate-400 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-center lg:gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 lg:flex-none">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400/80" />
          <span className="truncate">{statusMsg}</span>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-center gap-1.5 lg:justify-self-center">
          {isTauriRuntime() && (
            <button
              type="button"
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
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition ${
                audioBackend === 'wasapi'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-[#283042] bg-[#0c0e14] text-slate-400 hover:border-sky-400 hover:text-slate-200'
              }`}
            >
              <Cpu className="h-3 w-3" />
              {audioBackend === 'wasapi' ? 'WASAPI' : 'WebAudio'}
              {wasapiStats &&
                audioBackend === 'wasapi' &&
                wasapiStats.captureOverruns +
                  wasapiStats.monitorOverruns +
                  wasapiStats.monitorUnderruns >
                  0 && (
                  <span className="ml-0.5 rounded bg-amber-500/25 px-1 text-[9px] font-mono text-amber-300">
                    XRun {wasapiStats.captureOverruns + wasapiStats.monitorOverruns + wasapiStats.monitorUnderruns}
                  </span>
                )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMonitor}
            title={t.monitorTip}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition ${
              monitorEnabled
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                : 'border-[#283042] bg-[#0c0e14] text-slate-400 hover:border-sky-400 hover:text-slate-200'
            }`}
          >
            <Headphones className="h-3 w-3" />
            {monitorEnabled ? '耳返开' : '耳返关'}
          </button>

          <button
            type="button"
            onClick={onOpenPedal}
            title="MIDI / 蓝牙脚踏开关映射"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition ${
              midiDevicesCount > 0
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-[#283042] bg-[#0c0e14] text-slate-400 hover:border-sky-400 hover:text-slate-200'
            }`}
          >
            <Footprints className="h-3 w-3" />
            {midiDevicesCount > 0 ? `脚踏 ${midiDevicesCount}` : '脚踏'}
          </button>

          <button
            type="button"
            onClick={onOpenShortcuts}
            title="键盘快捷键速查 (?)"
            className="inline-flex items-center gap-1 rounded-md border border-[#283042] bg-[#0c0e14] px-2 py-0.5 text-[10px] font-medium text-slate-400 hover:border-sky-400 hover:text-sky-300 transition"
          >
            <Keyboard className="h-3 w-3" />
            <span>?</span>
          </button>

          <span className="px-1 font-mono text-[11px] font-semibold text-slate-400">
            HarpStudio {APP_VERSION}
          </span>
        </div>

        <div className="hidden min-w-0 lg:flex lg:justify-end">
          <ScrollingTipsTicker locale={locale} />
        </div>
      </footer>

      {toastVisible && (
        <div className="hs-fade-in fixed bottom-11 right-5 z-40 flex max-w-sm items-center gap-2.5 rounded-full border border-white/[0.12] bg-[#141821]/95 px-4 py-2 text-xs text-slate-100 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.75)] backdrop-blur-md">
          <span className="h-2 w-2 shrink-0 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
          <span className="truncate">{statusMsg}</span>
        </div>
      )}

      {isDraggingAudio && (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={onDragLeaveAudio}
          onDrop={onDropAudioFile}
          className="hs-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-6 backdrop-blur-md"
        >
          <div className="flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-sky-400 bg-[#141821]/95 px-8 py-12 text-center shadow-[0_0_40px_rgba(56,189,248,0.25)]">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/40">
              <Download className="h-6 w-6 rotate-180" />
            </span>
            <p className="text-base font-bold text-slate-100">松开鼠标以加载伴奏音频</p>
            <p className="text-xs text-slate-400">支持 MP3 / WAV / FLAC / OGG / M4A / AAC</p>
          </div>
        </div>
      )}
    </>
  );
};
