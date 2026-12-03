import React from 'react';
import { FileMusic, Copy, Send, Trash2, Radio, Check } from 'lucide-react';
import { HarmonicaKey, HarmonicaType, PitchMatchResult } from '../core/harmonicaMap';
import {
  LiveTabTranscriberSession,
  TranscribedNoteEvent,
  computeIntonationSummary,
  transcribeEventsToNotation,
} from '../core/liveTabTranscriber';
import { PluginTabSong } from '../core/pluginSystem';

interface LiveTabTranscriberPanelProps {
  visible: boolean;
  harmonicaType: HarmonicaType;
  harmonicaKey: HarmonicaKey;
  bpm: number;
  isRecording: boolean;
  micActive: boolean;
  match: PitchMatchResult | null;
  onEnsureMic: () => Promise<void>;
  onSendToFollowAlong: (tab: PluginTabSong) => void;
  onStatusMessage: (msg: string) => void;
}

export const LiveTabTranscriberPanel: React.FC<LiveTabTranscriberPanelProps> = ({
  visible,
  harmonicaType,
  harmonicaKey,
  bpm,
  isRecording,
  micActive,
  match,
  onEnsureMic,
  onSendToFollowAlong,
  onStatusMessage,
}) => {
  const sessionRef = React.useRef<LiveTabTranscriberSession>(new LiveTabTranscriberSession());
  const startTimeRef = React.useRef<number>(0);
  const wasRecordingRef = React.useRef<boolean>(false);

  const [manualCapture, setManualCapture] = React.useState(false);
  const [events, setEvents] = React.useState<TranscribedNoteEvent[]>([]);
  const [copied, setCopied] = React.useState(false);

  const activeCapture = isRecording || manualCapture;

  // 录音开始时自动重置并启动采集；录音结束时自动定稿
  React.useEffect(() => {
    if (isRecording && !wasRecordingRef.current) {
      sessionRef.current.reset();
      startTimeRef.current = performance.now();
      setManualCapture(false);
      setEvents([]);
    } else if (!isRecording && wasRecordingRef.current) {
      const elapsedSec = (performance.now() - startTimeRef.current) / 1000;
      const finalized = sessionRef.current.finalize(elapsedSec);
      setEvents(finalized);
    }
    wasRecordingRef.current = isRecording;
  }, [isRecording]);

  // 采集实时音高帧
  React.useEffect(() => {
    if (!activeCapture) return;
    const elapsedSec = (performance.now() - startTimeRef.current) / 1000;
    sessionRef.current.pushFrame(match, elapsedSec, harmonicaKey, harmonicaType);
    const liveList = sessionRef.current.getEvents();
    if (liveList.length !== events.length) {
      setEvents(liveList);
    }
  }, [activeCapture, match, harmonicaKey, harmonicaType, events.length]);

  const toggleManualCapture = async () => {
    if (isRecording) return;
    if (!manualCapture) {
      if (!micActive) await onEnsureMic();
      sessionRef.current.reset();
      startTimeRef.current = performance.now();
      setEvents([]);
      setManualCapture(true);
      onStatusMessage('已开启自由吹奏记谱采集，吹奏结束后点击停止即可生成复盘简谱');
    } else {
      const elapsedSec = (performance.now() - startTimeRef.current) / 1000;
      const finalized = sessionRef.current.finalize(elapsedSec);
      setEvents(finalized);
      setManualCapture(false);
      onStatusMessage(`记谱完成：共记录 ${finalized.length} 个有效音符`);
    }
  };

  const notation = React.useMemo(() => transcribeEventsToNotation(events, bpm), [events, bpm]);
  const summary = React.useMemo(() => computeIntonationSummary(events), [events]);

  const handleCopy = async () => {
    if (events.length === 0) return;
    const bdLine = events.map((e) => e.bdCode).join(' ');
    const text = `【HarpStudio 复盘简谱 (${harmonicaKey}调)】\n简谱: ${notation}\n孔位: ${bdLine}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      onStatusMessage('✓ 复盘简谱与孔位已复制到剪贴板');
    } catch {
      onStatusMessage('复制失败，请手动选中文本复制');
    }
  };

  const handleSendToStage = () => {
    if (!notation) return;
    onSendToFollowAlong({
      id: `live-tx-${Date.now()}`,
      title: `复盘简谱 (${harmonicaKey}调 · ${events.length}音)`,
      bpm,
      harmonicaType,
      key: harmonicaKey,
      notation,
      author: '边录边记插件',
    });
  };

  return (
    <section
      className={`${
        visible ? 'block' : 'hidden'
      } rounded-xl border border-[#283042] bg-[#141821] p-4 shadow-lg space-y-3`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileMusic className="h-4 w-4 text-amber-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            边录边记 · 复盘简谱轨
          </span>
          {activeCapture && (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300 animate-pulse">
              <Radio className="h-3 w-3" />
              {isRecording ? '随录音自动采集中' : '自由记谱采集中'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {!isRecording && (
            <button
              type="button"
              onClick={() => void toggleManualCapture()}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                manualCapture
                  ? 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
              }`}
            >
              <Radio className="h-3 w-3" />
              {manualCapture ? '停止记谱' : '自由吹奏记谱'}
            </button>
          )}
          <button
            type="button"
            disabled={events.length === 0}
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#0c0e14] px-2.5 py-1 text-[11px] text-slate-300 hover:border-sky-400 disabled:opacity-40 transition"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            {copied ? '已复制' : '复制简谱'}
          </button>
          <button
            type="button"
            disabled={!notation}
            onClick={handleSendToStage}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40 transition"
          >
            <Send className="h-3 w-3" />
            发到跟吹舞台
          </button>
          <button
            type="button"
            disabled={events.length === 0 || activeCapture}
            onClick={() => {
              sessionRef.current.reset();
              setEvents([]);
            }}
            title="清空当前复盘记录"
            className="rounded-lg border border-[#283042] bg-[#0c0e14] p-1 text-slate-400 hover:text-rose-400 disabled:opacity-35 transition"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {events.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#283042] bg-[#0c0e14] py-4 text-center text-xs text-slate-500">
          点击主面板「开始录音」或右上角「自由吹奏记谱」，吹奏的每个口琴音符都会自动转成简谱与音准复盘。
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-2 text-[11px] sm:grid-cols-4">
            <div>
              <span className="text-slate-500">捕获音符</span>
              <div className="font-mono font-bold text-slate-200">{summary.totalNotes} 音</div>
            </div>
            <div>
              <span className="text-slate-500">音准命中 (±15c)</span>
              <div className="font-mono font-bold text-emerald-400">
                {summary.totalNotes > 0
                  ? `${Math.round((summary.inTuneCount / summary.totalNotes) * 100)}%`
                  : '0%'}
              </div>
            </div>
            <div>
              <span className="text-slate-500">偏高 / 偏低</span>
              <div className="font-mono font-semibold text-amber-300">
                +{summary.sharpCount} / -{summary.flatCount}
              </div>
            </div>
            <div>
              <span className="text-slate-500">平均音分偏差</span>
              <div className="font-mono font-bold text-sky-300">±{summary.avgAbsCents} cents</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto rounded-lg border border-[#283042] bg-[#0c0e14] p-2.5">
            {events.map((ev) => {
              const absCents = Math.abs(ev.avgCentsOffset);
              const badgeCls =
                absCents <= 15
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : absCents <= 30
                    ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                    : 'border-rose-500/35 bg-rose-500/10 text-rose-300';
              return (
                <div
                  key={ev.id}
                  title={`${ev.startSec}s · 时长 ${ev.durationSec}s · ${ev.noteName} (${ev.avgCentsOffset >= 0 ? '+' : ''}${ev.avgCentsOffset} cents)`}
                  className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-mono ${badgeCls}`}
                >
                  <span className="font-bold">{ev.jianpuToken}</span>
                  <span className="text-[10px] opacity-80">{ev.bdCode}</span>
                  <span className="text-[9px] opacity-70">
                    {ev.avgCentsOffset >= 0 ? `+${ev.avgCentsOffset}` : ev.avgCentsOffset}c
                  </span>
                </div>
              );
            })}
          </div>

          {notation && (
            <div className="rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-2 font-mono text-xs text-slate-300 break-words">
              <span className="mr-2 text-[10px] uppercase text-slate-500">简谱:</span>
              {notation}
            </div>
          )}
        </>
      )}
    </section>
  );
};
