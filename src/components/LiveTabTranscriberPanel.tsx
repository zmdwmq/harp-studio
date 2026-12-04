import React from 'react';
import {
  FileMusic,
  Copy,
  Send,
  Trash2,
  Radio,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Video,
  Volume2,
} from 'lucide-react';
import {
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
} from '../core/harmonicaMap';
import {
  LiveTabTranscriberSession,
  TranscribedNoteEvent,
  computeIntonationSummary,
  transcribeEventsToLrc,
  transcribeEventsToNotation,
  transcribeEventsToVideoNotes,
} from '../core/liveTabTranscriber';
import { PluginTabSong } from '../core/pluginSystem';
import type { HarpTrackMeta } from '../audio/AudioEngine';
import type { VideoJianpuSubtitle } from '../audio/VideoExporter';

interface LiveTabTranscriberPanelProps {
  embedded?: boolean;
  visible: boolean;
  harmonicaType: HarmonicaType;
  harmonicaKey: HarmonicaKey;
  diatonicTuning: DiatonicTuning;
  chromaticTuning: ChromaticTuning;
  customHolesC?: HarmonicaHole[];
  bpm: number;
  isRecording: boolean;
  micActive: boolean;
  match: PitchMatchResult | null;
  tracks: HarpTrackMeta[];
  onPreviewTrackRegion: (trackId: string, startSec: number, endSec: number) => void;
  onEnsureMic: () => Promise<void>;
  onSendToFollowAlong: (tab: PluginTabSong) => void;
  onSetVideoSubtitle: (sub: VideoJianpuSubtitle) => void;
  onStatusMessage: (msg: string) => void;
}

export const LiveTabTranscriberPanel: React.FC<LiveTabTranscriberPanelProps> = ({
  embedded = false,
  visible,
  harmonicaType,
  harmonicaKey,
  diatonicTuning,
  chromaticTuning,
  customHolesC,
  bpm,
  isRecording,
  micActive,
  match,
  tracks,
  onPreviewTrackRegion,
  onEnsureMic,
  onSendToFollowAlong,
  onSetVideoSubtitle,
  onStatusMessage,
}) => {
  const sessionRef = React.useRef<LiveTabTranscriberSession>(new LiveTabTranscriberSession());
  const startTimeRef = React.useRef<number>(0);
  const wasRecordingRef = React.useRef<boolean>(false);

  const [collapsedState, setCollapsed] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem('harpstudio_transcriber_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
  const collapsed = embedded ? false : collapsedState;
  const [manualCapture, setManualCapture] = React.useState(false);
  const [events, setEvents] = React.useState<TranscribedNoteEvent[]>([]);
  const [copied, setCopied] = React.useState(false);
  const [videoSubApplied, setVideoSubApplied] = React.useState(false);
  const [auditionTrackId, setAuditionTrackId] = React.useState<string>('');

  const activeCapture = isRecording || manualCapture;

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('harpstudio_transcriber_collapsed_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  // 默认关联最新录制的音轨用于「点音符回听」
  React.useEffect(() => {
    if (tracks.length === 0) {
      setAuditionTrackId('');
    } else if (!tracks.some((t) => t.id === auditionTrackId)) {
      setAuditionTrackId(tracks[tracks.length - 1].id);
    }
  }, [tracks, auditionTrackId]);

  // 录音开始时自动重置并启动采集；录音结束时自动定稿
  React.useEffect(() => {
    if (isRecording && !wasRecordingRef.current) {
      sessionRef.current.reset();
      startTimeRef.current = performance.now();
      setManualCapture(false);
      setVideoSubApplied(false);
      setEvents([]);
    } else if (!isRecording && wasRecordingRef.current) {
      const elapsedSec = (performance.now() - startTimeRef.current) / 1000;
      const finalized = sessionRef.current.finalize(elapsedSec);
      setEvents(finalized);
      if (tracks.length > 0) {
        setAuditionTrackId(tracks[tracks.length - 1].id);
      }
    }
    wasRecordingRef.current = isRecording;
  }, [isRecording, tracks]);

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
      setVideoSubApplied(false);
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

  const handleExportLrc = () => {
    if (events.length === 0) return;
    const lrc = transcribeEventsToLrc(events, harmonicaKey, `复盘简谱 (${harmonicaKey}调)`);
    const blob = new Blob([lrc], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `harpstudio-tab-${harmonicaKey}.lrc`;
    a.click();
    URL.revokeObjectURL(url);
    onStatusMessage(`✓ 已导出 LRC 时间轴简谱 (${events.length} 音)`);
  };

  const handleApplyVideoSubtitle = () => {
    if (events.length === 0) return;
    const notes = transcribeEventsToVideoNotes(
      events,
      harmonicaType,
      harmonicaKey,
      diatonicTuning,
      chromaticTuning,
      bpm,
      customHolesC
    );
    onSetVideoSubtitle({
      songTitle: `即兴复盘 (${harmonicaKey}调)`,
      bpm,
      songKey: harmonicaKey,
      notes,
      displayMode: 'movable',
      offsetSec: 0,
    });
    setVideoSubApplied(true);
    onStatusMessage('✓ 已将复盘简谱设为 720p 视频导出字幕轨，直接点击「视频」即可带谱出片');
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
      } ${
        embedded
          ? 'p-2'
          : 'rounded-xl border border-[#283042] bg-[#141821] p-4 shadow-lg'
      }`}
    >
      <div className={`${collapsed ? '' : 'mb-3 '}flex flex-wrap items-center justify-between gap-2`}>
        <button
          type="button"
          onClick={embedded ? undefined : toggleCollapsed}
          title={embedded ? undefined : collapsed ? '展开复盘简谱轨' : '收起复盘简谱轨'}
          className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300 transition ${
            embedded ? 'cursor-default' : 'hover:text-amber-300'
          }`}
        >
          {!embedded && (collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />)}
          <FileMusic className="h-4 w-4 text-amber-400" />
          <span>边录边记 · 复盘简谱轨</span>
          {events.length > 0 && (
            <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 font-mono text-[10px] text-amber-300">
              {events.length}音
            </span>
          )}
          {activeCapture && (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300 animate-pulse">
              <Radio className="h-3 w-3" />
              {isRecording ? '随录音自动采集中' : '自由记谱采集中'}
            </span>
          )}
        </button>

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
            className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#0c0e14] px-2 py-1 text-[11px] text-slate-300 hover:border-sky-400 disabled:opacity-40 transition"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            {copied ? '已复制' : '复制'}
          </button>
          <button
            type="button"
            disabled={events.length === 0}
            onClick={handleExportLrc}
            title="导出带时间戳的 .lrc 复盘简谱字幕"
            className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#0c0e14] px-2 py-1 text-[11px] text-slate-300 hover:border-sky-400 disabled:opacity-40 transition"
          >
            <Download className="h-3 w-3" />
            .lrc
          </button>
          <button
            type="button"
            disabled={events.length === 0}
            onClick={handleApplyVideoSubtitle}
            title="将此复盘简谱作为 720p 视频导出的动态字幕轨"
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold disabled:opacity-40 transition ${
              videoSubApplied
                ? 'border-violet-400 bg-violet-500/20 text-violet-200'
                : 'border-violet-500/40 bg-violet-500/15 text-violet-300 hover:bg-violet-500/25'
            }`}
          >
            <Video className="h-3 w-3" />
            {videoSubApplied ? '已设为视频字幕 ✓' : '设为视频字幕'}
          </button>
          <button
            type="button"
            disabled={!notation}
            onClick={handleSendToStage}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40 transition"
          >
            <Send className="h-3 w-3" />
            发到跟吹
          </button>
          <button
            type="button"
            disabled={events.length === 0 || activeCapture}
            onClick={() => {
              sessionRef.current.reset();
              setVideoSubApplied(false);
              setEvents([]);
            }}
            title="清空当前复盘记录"
            className="rounded-lg border border-[#283042] bg-[#0c0e14] p-1 text-slate-400 hover:text-rose-400 disabled:opacity-35 transition"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {!collapsed &&
        (events.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#283042] bg-[#0c0e14] py-4 text-center text-xs text-slate-500">
            点击主面板「开始录音」或右上角「自由吹奏记谱」，吹奏的每个口琴音符都会自动转成简谱与音准复盘。
          </div>
        ) : (
          <div className="space-y-3">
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

            {tracks.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Volume2 className="h-3.5 w-3.5 text-sky-400" />
                  点击下方任意音符胶囊，即可回听对应录音片段：
                </span>
                <select
                  value={auditionTrackId}
                  onChange={(e) => setAuditionTrackId(e.target.value)}
                  className="rounded border border-[#283042] bg-[#0c0e14] px-2 py-0.5 text-[11px] text-slate-200"
                >
                  {tracks.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      回听轨: {tr.name} ({tr.durationSec.toFixed(1)}s)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto rounded-lg border border-[#283042] bg-[#0c0e14] p-2.5">
              {events.map((ev) => {
                const absCents = Math.abs(ev.avgCentsOffset);
                const badgeCls =
                  absCents <= 15
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:border-emerald-400'
                    : absCents <= 30
                      ? 'border-amber-500/35 bg-amber-500/10 text-amber-300 hover:border-amber-400'
                      : 'border-rose-500/35 bg-rose-500/10 text-rose-300 hover:border-rose-400';
                const canAudition = Boolean(auditionTrackId);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    disabled={!canAudition}
                    onClick={() => {
                      if (!auditionTrackId) return;
                      const s = Math.max(0, ev.startSec - 0.1);
                      const e = ev.startSec + ev.durationSec + 0.1;
                      onPreviewTrackRegion(auditionTrackId, s, e);
                    }}
                    title={`${ev.startSec}s · 时长 ${ev.durationSec}s · ${ev.noteName} (${ev.avgCentsOffset >= 0 ? '+' : ''}${ev.avgCentsOffset} cents)${canAudition ? ' — 点击回听该音' : ''}`}
                    className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-mono transition ${badgeCls} ${
                      canAudition ? 'cursor-pointer active:scale-95' : 'cursor-default'
                    }`}
                  >
                    <span className="font-bold">{ev.jianpuToken}</span>
                    <span className="text-[10px] opacity-80">{ev.bdCode}</span>
                    <span className="text-[9px] opacity-70">
                      {ev.avgCentsOffset >= 0 ? `+${ev.avgCentsOffset}` : ev.avgCentsOffset}c
                    </span>
                  </button>
                );
              })}
            </div>

            {notation && (
              <div className="rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-2 font-mono text-xs text-slate-300 break-words">
                <span className="mr-2 text-[10px] uppercase text-slate-500">简谱:</span>
                {notation}
              </div>
            )}
          </div>
        ))}
    </section>
  );
};
