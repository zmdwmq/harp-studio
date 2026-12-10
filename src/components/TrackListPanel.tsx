import React from 'react';
import {
  Trash2,
  Volume2,
  VolumeX,
  Layers,
  FolderPlus,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Scissors,
  Wand2,
  Crop,
  Zap,
  SlidersHorizontal,
  Undo2,
  Redo2,
  Play,
  Wind,
  ShieldAlert,
  GitMerge,
  Plus,
  Award,
} from 'lucide-react';
import { HarpTrackMeta } from '../audio/AudioEngine';
import { DspPreset, DspPresetId } from '../core/dspPresets';
import { I18nDict } from '../core/i18n';

interface TrackListPanelProps {
  t: I18nDict;
  tracks: HarpTrackMeta[];
  presets: DspPreset[];
  onImportTrack: () => void;
  onUpdateTrack: (
    id: string,
    patch: Partial<
      Pick<
        HarpTrackMeta,
        'name' | 'presetId' | 'volume' | 'pan' | 'muted' | 'solo' | 'offsetMs' | 'fadeInMs' | 'fadeOutMs'
      >
    >
  ) => void;
  onDeleteTrack: (id: string) => void;
  onSmartMasterTrack?: (id: string) => void;
  onAnalyzeTrackTechnique?: (id: string) => void;
  onSplitTrackTakes?: (id: string) => void;
  onDenoiseTrack?: (id: string) => void;
  onDeclickTrack?: (id: string) => void;
  onSilenceTrackRegion?: (id: string, startSec: number, endSec: number) => void;
  onTrimTrackRegion?: (id: string, startSec: number, endSec: number) => void;
  onPreviewTrackRegion?: (id: string, startSec: number, endSec: number) => void;
  onDebreathTrack?: (id: string) => void;
  onDepopTrack?: (id: string) => void;
  onCompTracks?: (selections: { trackId: string; startSec: number; endSec: number }[]) => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
}

export const TrackListPanel: React.FC<TrackListPanelProps> = ({
  t,
  tracks,
  presets,
  onImportTrack,
  onUpdateTrack,
  onDeleteTrack,
  onSmartMasterTrack,
  onAnalyzeTrackTechnique,
  onSplitTrackTakes,
  onDenoiseTrack,
  onDeclickTrack,
  onSilenceTrackRegion,
  onTrimTrackRegion,
  onPreviewTrackRegion,
  onDebreathTrack,
  onDepopTrack,
  onCompTracks,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
}) => {
  const [collapsed, setCollapsed] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem('harpstudio_tracks_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
  const [editingTrackId, setEditingTrackId] = React.useState<string | null>(null);
  const [selStartSec, setSelStartSec] = React.useState(0);
  const [selEndSec, setSelEndSec] = React.useState(0);
  const dragAnchorSecRef = React.useRef<number | null>(null);
  const [compOpen, setCompOpen] = React.useState(false);
  const [compSegments, setCompSegments] = React.useState<
    { trackId: string; startSec: number; endSec: number }[]
  >([]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('harpstudio_tracks_collapsed_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  return (
    <section className="rounded-xl border border-[#283042] bg-[#141821] p-4 shadow-lg">
      <div className={`${collapsed ? '' : 'mb-3 '}flex flex-wrap items-center justify-between gap-2`}>
        <button
          onClick={toggleCollapsed}
          title={collapsed ? t.expandStage : t.collapseStage}
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 hover:text-sky-300 transition"
        >
          {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          <Layers className="h-4 w-4 text-sky-400" />
          <span>
            {t.tracksTitle} ({tracks.length} {t.trackUnit})
          </span>
        </button>
        <div className="flex flex-wrap items-center gap-1.5">
          {(onUndo || onRedo) && (
            <div className="flex items-center gap-1 mr-1">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                title="撤销上一步音轨编辑 (Ctrl+Z)"
                className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#0c0e14] px-2 py-1 text-[11px] text-slate-300 hover:border-sky-400 hover:text-sky-300 disabled:opacity-35 transition"
              >
                <Undo2 className="h-3 w-3" />
                撤销
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                title="重做音轨编辑 (Ctrl+Y)"
                className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#0c0e14] px-2 py-1 text-[11px] text-slate-300 hover:border-sky-400 hover:text-sky-300 disabled:opacity-35 transition"
              >
                <Redo2 className="h-3 w-3" />
              </button>
            </div>
          )}
          {onCompTracks && tracks.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                setCompOpen((v) => {
                  const next = !v;
                  if (next && compSegments.length === 0 && tracks.length >= 2) {
                    const mid = Number((tracks[0].durationSec / 2).toFixed(2));
                    setCompSegments([
                      { trackId: tracks[0].id, startSec: 0, endSec: mid },
                      { trackId: tracks[1].id, startSec: mid, endSec: Number(tracks[1].durationSec.toFixed(2)) },
                    ]);
                  }
                  return next;
                });
              }}
              title="从多个 Take 音轨中选取最佳片段并交叉淡入淡出拼合为一条主轨"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                compOpen
                  ? 'border-violet-400 bg-violet-500/20 text-violet-200'
                  : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-violet-400 hover:text-violet-300'
              }`}
            >
              <GitMerge className="h-3.5 w-3.5" />
              精选拼合
            </button>
          )}
          <button
            onClick={onImportTrack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-sky-500/25 transition"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            {t.importTrackBtn}
          </button>
        </div>
      </div>

      {!collapsed && compOpen && onCompTracks && tracks.length >= 1 && (
        <div className="mb-3 rounded-lg border border-violet-500/35 bg-[#0c0e14] p-3 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-violet-300">
              多轨精选拼合（Comping · 15ms Crossfade 无缝拼接）
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const base = tracks[0];
                  setCompSegments((prev) => [
                    ...prev,
                    { trackId: base.id, startSec: 0, endSec: Number(base.durationSec.toFixed(2)) },
                  ]);
                }}
                className="inline-flex items-center gap-1 rounded border border-[#283042] bg-[#141821] px-2 py-0.5 text-[11px] text-slate-300 hover:border-sky-400"
              >
                <Plus className="h-3 w-3" />
                加片段
              </button>
              <button
                type="button"
                onClick={() => {
                  onCompTracks(compSegments);
                  setCompOpen(false);
                }}
                className="inline-flex items-center gap-1 rounded bg-violet-500 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-violet-400"
              >
                <GitMerge className="h-3 w-3" />
                合成主轨
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            {compSegments.map((seg, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="w-10 font-mono text-slate-500">#{idx + 1}</span>
                <select
                  value={seg.trackId}
                  onChange={(e) =>
                    setCompSegments((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, trackId: e.target.value } : s))
                    )
                  }
                  className="flex-1 min-w-[120px] rounded border border-[#283042] bg-[#141821] px-2 py-1 text-slate-200"
                >
                  {tracks.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.name} ({tr.durationSec.toFixed(1)}s)
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  value={seg.startSec}
                  onChange={(e) =>
                    setCompSegments((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, startSec: Number(e.target.value) } : s))
                    )
                  }
                  className="w-16 rounded border border-[#283042] bg-[#141821] px-1.5 py-1 font-mono text-slate-200"
                />
                <span className="text-slate-500">–</span>
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  value={seg.endSec}
                  onChange={(e) =>
                    setCompSegments((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, endSec: Number(e.target.value) } : s))
                    )
                  }
                  className="w-16 rounded border border-[#283042] bg-[#141821] px-1.5 py-1 font-mono text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setCompSegments((prev) => prev.filter((_, i) => i !== idx))}
                  className="rounded p-1 text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {!collapsed && (tracks.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#283042] bg-[#0c0e14] py-4 text-center text-xs text-slate-500">
          <span>{t.tracksEmpty}</span>
          <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] text-slate-400">
            <span className="rounded border border-[#283042] bg-[#141821] px-1.5 py-0.5 font-mono">
              Space 播放/暂停
            </span>
            <span className="rounded border border-[#283042] bg-[#141821] px-1.5 py-0.5 font-mono">
              R 开始/停止录音
            </span>
            <span className="rounded border border-[#283042] bg-[#141821] px-1.5 py-0.5 font-mono">
              拖入音频文件加载伴奏
            </span>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {tracks.map((t, trackIndex) => (
            <div
              key={t.id}
              className={`flex flex-col gap-2 rounded-xl border px-3.5 py-2.5 transition-all ${
                t.muted
                  ? 'border-[#222836] bg-[#0f1219]/80 opacity-65'
                  : t.solo
                    ? 'border-emerald-500/45 bg-gradient-to-b from-[#162324]/95 to-[#10181d]/95 ring-1 ring-emerald-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_8px_20px_-10px_rgba(16,185,129,0.28)]'
                    : 'border-white/[0.08] bg-gradient-to-b from-[#1a2132]/95 to-[#121723]/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_8px_20px_-10px_rgba(0,0,0,0.65)] hover:border-sky-500/35'
              }`}
            >
              {/* 通道条主控行：通道标识 + M/S 灯 + 波形轨 + 音色/声像/音量 */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* 通道编号与轨名 */}
                <div className="flex min-w-[148px] items-center gap-2">
                  <span
                    className={`flex h-7 w-6 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-bold ${
                      t.muted
                        ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                        : t.solo
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                    }`}
                  >
                    {String(trackIndex + 1).padStart(2, '0')}
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <input
                      value={t.name}
                      onChange={(e) => onUpdateTrack(t.id, { name: e.target.value })}
                      className="w-28 truncate bg-transparent text-xs font-semibold text-slate-100 outline-none focus:text-sky-300"
                    />
                    <span className="font-mono text-[10px] text-slate-400">
                      {t.durationSec.toFixed(1)}s
                    </span>
                  </div>
                </div>

                {/* 硬件感 M / S 状态按键 */}
                <div className="flex items-center gap-1 rounded-lg border border-white/[0.05] bg-[#0b0e15] p-0.5">
                  <button
                    onClick={() => onUpdateTrack(t.id, { muted: !t.muted })}
                    title="静音 (Mute)"
                    className={`h-6 w-6 rounded-md text-[11px] font-bold transition ${
                      t.muted
                        ? 'bg-amber-500 text-slate-950 shadow-[0_0_10px_rgba(245,158,11,0.55)]'
                        : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
                    }`}
                  >
                    M
                  </button>
                  <button
                    onClick={() => onUpdateTrack(t.id, { solo: !t.solo })}
                    title="独奏 (Solo)"
                    className={`h-6 w-6 rounded-md text-[11px] font-bold transition ${
                      t.solo
                        ? 'bg-emerald-400 text-slate-950 shadow-[0_0_10px_rgba(52,211,153,0.55)]'
                        : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
                    }`}
                  >
                    S
                  </button>
                </div>

                {/* 迷你波形轨道 */}
                <div className="flex h-8 flex-1 min-w-[130px] items-center gap-[1.5px] rounded-lg border border-white/[0.05] bg-[#090c12] px-2 shadow-inner">
                  {t.peaks.map((pk, idx) => (
                    <div
                      key={idx}
                      className={`flex-1 rounded-full ${
                        t.muted
                          ? 'bg-slate-600/60'
                          : t.solo
                            ? 'bg-gradient-to-t from-emerald-500/70 to-teal-300/90'
                            : 'bg-gradient-to-t from-sky-500/75 to-cyan-300/90'
                      }`}
                      style={{ height: `${Math.max(12, pk * 86)}%` }}
                    />
                  ))}
                </div>

                {/* 通道条精简控制组：音色 + 音量 + 精修 + 删除 */}
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.05] bg-[#0b0e15]/90 px-2.5 py-1">
                  <select
                    value={t.presetId}
                    onChange={(e) => onUpdateTrack(t.id, { presetId: e.target.value as DspPresetId })}
                    className="rounded-md border border-[#283042] bg-[#141821] px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-sky-400"
                  >
                    {presets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>

                  <div className="flex w-20 items-center gap-1.5" title={`音量 ${Math.round(t.volume * 100)}%`}>
                    <Volume2 className="h-3.5 w-3.5 shrink-0 text-sky-400/80" />
                    <input
                      type="range"
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={t.volume}
                      onChange={(e) => onUpdateTrack(t.id, { volume: Number(e.target.value) })}
                      className="w-full"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (editingTrackId === t.id) {
                        setEditingTrackId(null);
                      } else {
                        setEditingTrackId(t.id);
                        setSelStartSec(0);
                        setSelEndSec(Number(t.durationSec.toFixed(2)));
                      }
                    }}
                    title="展开声像/偏移/降噪/母带/波形修音抽屉"
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold transition ${
                      editingTrackId === t.id
                        ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                        : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-sky-400/60 hover:text-sky-300'
                    }`}
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    精修
                  </button>

                  {onAnalyzeTrackTechnique && (
                    <button
                      type="button"
                      onClick={() => onAnalyzeTrackTechnique(t.id)}
                      title="分析此轨的颤音速率/幅度、压音落点与吐音起音清晰度"
                      className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/15 px-2 py-1 text-[10px] font-semibold text-amber-300 hover:bg-amber-500/25 transition"
                    >
                      <Award className="h-3 w-3" />
                      技巧点评
                    </button>
                  )}

                  <button
                    onClick={() => onDeleteTrack(t.id)}
                    title="删除此轨"
                    className="rounded-md p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* 可展开的「精修」抽屉（声像/偏移/淡入淡出 + 后期处理 + 波形框选） */}
              {editingTrackId === t.id && (
                <div className="hs-fade-in w-full mt-1 rounded-lg border border-white/[0.08] bg-[#0c0e14] p-2.5 space-y-2">
                  {t.pitchTrack && t.pitchTrack.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 border-b border-white/[0.05] pb-1.5 text-[10px]">
                      <span className="font-semibold text-sky-300">吹奏孔位轨迹:</span>
                      <div className="flex flex-wrap items-center gap-1">
                        {t.pitchTrack
                          .filter((pt, i, arr) => i === 0 || pt.holeLabel !== arr[i - 1].holeLabel)
                          .slice(0, 18)
                          .map((pt, idx) => (
                            <span
                              key={`${pt.tSec}-${idx}`}
                              title={`${pt.tSec}s · ${pt.cents > 0 ? `+${pt.cents}` : pt.cents} cents`}
                              className={`rounded px-1.5 py-0.5 font-mono ${
                                pt.isBend
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-sky-500/15 text-sky-200'
                              }`}
                            >
                              {pt.holeLabel}
                            </span>
                          ))}
                      </div>
                    </div>
                  )}
                  {/* 第一排：声像 Pan + 时间偏移 + 首尾淡入淡出 */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.05] pb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex w-24 items-center gap-1 text-[10px]" title="左右声像 (点击归中)">
                        <button
                          type="button"
                          onClick={() => onUpdateTrack(t.id, { pan: 0 })}
                          className="w-7 text-left font-mono text-slate-400 hover:text-sky-300"
                        >
                          {(t.pan ?? 0) === 0
                            ? 'C'
                            : (t.pan ?? 0) < 0
                              ? `L${Math.round(Math.abs(t.pan ?? 0) * 100)}`
                              : `R${Math.round((t.pan ?? 0) * 100)}`}
                        </button>
                        <input
                          type="range"
                          min={-1}
                          max={1}
                          step={0.05}
                          value={t.pan ?? 0}
                          onChange={(e) => onUpdateTrack(t.id, { pan: Number(e.target.value) })}
                          className="w-full"
                        />
                      </div>

                      <div className="flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() => onUpdateTrack(t.id, { offsetMs: (t.offsetMs ?? 0) - 5 })}
                          title="提前 5ms (-5ms)"
                          className="rounded px-1 text-slate-400 hover:bg-slate-800 hover:text-sky-300"
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateTrack(t.id, { offsetMs: 0 })}
                          title="时间偏移（点击归零）"
                          className={`min-w-[44px] text-center font-mono ${
                            (t.offsetMs ?? 0) === 0 ? 'text-slate-400' : 'text-sky-300 font-semibold'
                          }`}
                        >
                          {(t.offsetMs ?? 0) > 0 ? `+${t.offsetMs ?? 0}` : (t.offsetMs ?? 0)}ms
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateTrack(t.id, { offsetMs: (t.offsetMs ?? 0) + 5 })}
                          title="延后 5ms (+5ms)"
                          className="rounded px-1 text-slate-400 hover:bg-slate-800 hover:text-sky-300"
                        >
                          +5
                        </button>
                      </div>

                      <div className="flex items-center gap-1 text-[10px]">
                        <button
                          type="button"
                          onClick={() => {
                            const steps = [0, 15, 30, 80, 150, 300];
                            const cur = t.fadeInMs ?? 0;
                            const next = steps[(steps.indexOf(cur) + 1) % steps.length];
                            onUpdateTrack(t.id, { fadeInMs: next });
                          }}
                          title="点击切换首部淡入时长"
                          className="rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-slate-300 hover:border-sky-400/60 transition"
                        >
                          淡入{t.fadeInMs ?? 0}ms
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const steps = [0, 15, 30, 80, 150, 300];
                            const cur = t.fadeOutMs ?? 0;
                            const next = steps[(steps.indexOf(cur) + 1) % steps.length];
                            onUpdateTrack(t.id, { fadeOutMs: next });
                          }}
                          title="点击切换尾部淡出时长"
                          className="rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-slate-300 hover:border-sky-400/60 transition"
                        >
                          淡出{t.fadeOutMs ?? 0}ms
                        </button>
                      </div>
                    </div>

                    {/* 后期处理按钮组（克制统一暗灰底） */}
                    <div className="flex flex-wrap items-center gap-1">
                      {onDenoiseTrack && (
                        <button
                          type="button"
                          onClick={() => onDenoiseTrack(t.id)}
                          title="采样级 FFT 频谱降噪"
                          className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:border-sky-400/60 hover:text-sky-300 transition"
                        >
                          <Wand2 className="h-3 w-3" />
                          降噪
                        </button>
                      )}
                      {onSmartMasterTrack && (
                        <button
                          type="button"
                          onClick={() => onSmartMasterTrack(t.id)}
                          title="一键智能母带润色"
                          className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:border-sky-400/60 hover:text-sky-300 transition"
                        >
                          <Sparkles className="h-3 w-3" />
                          母带
                        </button>
                      )}
                      {onSplitTrackTakes && (
                        <button
                          type="button"
                          onClick={() => onSplitTrackTakes(t.id)}
                          title="按静音停顿自动切分为多个 Take"
                          className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:border-sky-400/60 hover:text-sky-300 transition"
                        >
                          <Scissors className="h-3 w-3" />
                          切Take
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 第二排：波形框选区间 + 选区操作 */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-400 font-mono">
                      选区 {Math.min(selStartSec, selEndSec).toFixed(2)}s –{' '}
                      {Math.max(selStartSec, selEndSec).toFixed(2)}s / {t.durationSec.toFixed(2)}s
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      {onPreviewTrackRegion && (
                        <button
                          type="button"
                          onClick={() => {
                            const s = Math.min(selStartSec, selEndSec);
                            const e = Math.max(selStartSec, selEndSec);
                            if (e > s + 0.05) onPreviewTrackRegion(t.id, s, e);
                          }}
                          title="试听当前框选区间"
                          className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300 hover:bg-sky-500/25"
                        >
                          <Play className="h-3 w-3" />
                          试听
                        </button>
                      )}
                      {onSilenceTrackRegion && (
                        <button
                          type="button"
                          onClick={() => {
                            const s = Math.min(selStartSec, selEndSec);
                            const e = Math.max(selStartSec, selEndSec);
                            if (e > s + 0.02) onSilenceTrackRegion(t.id, s, e);
                          }}
                          className="inline-flex items-center gap-1 rounded border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:border-sky-400/60 hover:text-sky-300"
                        >
                          <VolumeX className="h-3 w-3" />
                          静音
                        </button>
                      )}
                      {onTrimTrackRegion && (
                        <button
                          type="button"
                          onClick={() => {
                            const s = Math.min(selStartSec, selEndSec);
                            const e = Math.max(selStartSec, selEndSec);
                            if (e > s + 0.05) {
                              onTrimTrackRegion(t.id, s, e);
                              setSelStartSec(0);
                              setSelEndSec(Number((e - s).toFixed(2)));
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:border-sky-400/60 hover:text-sky-300"
                        >
                          <Crop className="h-3 w-3" />
                          裁剪
                        </button>
                      )}
                      {onDeclickTrack && (
                        <button
                          type="button"
                          onClick={() => onDeclickTrack(t.id)}
                          title="消除半音阶推杆咔哒声与口水音瞬态尖峰"
                          className="inline-flex items-center gap-1 rounded border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:border-sky-400/60 hover:text-sky-300"
                        >
                          <Zap className="h-3 w-3" />
                          消咔哒
                        </button>
                      )}
                      {onDebreathTrack && (
                        <button
                          type="button"
                          onClick={() => onDebreathTrack(t.id)}
                          title="智能识别换气呼吸声并温和压低 -12dB"
                          className="inline-flex items-center gap-1 rounded border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:border-sky-400/60 hover:text-sky-300"
                        >
                          <Wind className="h-3 w-3" />
                          压呼吸
                        </button>
                      )}
                      {onDepopTrack && (
                        <button
                          type="button"
                          onClick={() => onDepopTrack(t.id)}
                          title="动态抑制 120Hz 以下强气流喷麦冲击"
                          className="inline-flex items-center gap-1 rounded border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:border-sky-400/60 hover:text-sky-300"
                        >
                          <ShieldAlert className="h-3 w-3" />
                          防喷麦
                        </button>
                      )}
                    </div>
                  </div>
                  <div
                    onMouseDown={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                      const sec = Number((ratio * t.durationSec).toFixed(2));
                      dragAnchorSecRef.current = sec;
                      setSelStartSec(sec);
                      setSelEndSec(sec);
                    }}
                    onMouseMove={(e) => {
                      if (dragAnchorSecRef.current === null) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                      setSelEndSec(Number((ratio * t.durationSec).toFixed(2)));
                    }}
                    onMouseUp={() => {
                      dragAnchorSecRef.current = null;
                    }}
                    onMouseLeave={() => {
                      dragAnchorSecRef.current = null;
                    }}
                    className="relative flex h-12 cursor-crosshair select-none items-center gap-[1.5px] overflow-hidden rounded border border-[#283042] bg-[#141821] px-1.5"
                  >
                    {t.durationSec > 0 && (
                      <div
                        className="pointer-events-none absolute top-0 bottom-0 bg-sky-400/25 border-x border-sky-400"
                        style={{
                          left: `${(Math.min(selStartSec, selEndSec) / t.durationSec) * 100}%`,
                          width: `${Math.max(1, ((Math.abs(selEndSec - selStartSec)) / t.durationSec) * 100)}%`,
                        }}
                      />
                    )}
                    {t.peaks.map((pk, idx) => (
                      <div
                        key={idx}
                        className="z-10 flex-1 rounded-full bg-sky-400/75"
                        style={{ height: `${Math.max(8, pk * 90)}%` }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      ))}
    </section>
  );
};
