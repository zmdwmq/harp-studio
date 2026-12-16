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
import { Button, Card, EmptyState, Pill } from './ui';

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
    <Card as="section" variant="panel" padding="md">
      <div className={`${collapsed ? '' : 'mb-3 '}flex flex-wrap items-center justify-between gap-2`}>
        <button
          onClick={toggleCollapsed}
          title={collapsed ? t.expandStage : t.collapseStage}
          className="inline-flex items-center gap-1.5 text-hs-sm font-semibold uppercase tracking-wider text-hs-muted hover:text-hs-accent transition duration-hs-fast"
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
              <Button
                type="button"
                size="xs"
                variant="subtle"
                onClick={onUndo}
                disabled={!canUndo}
                title="撤销上一步音轨编辑 (Ctrl+Z)"
                leftIcon={<Undo2 className="h-3 w-3" />}
                className="py-1 text-hs-xs"
              >
                撤销
              </Button>
              <Button
                type="button"
                size="xs"
                variant="subtle"
                onClick={onRedo}
                disabled={!canRedo}
                title="重做音轨编辑 (Ctrl+Y)"
                leftIcon={<Redo2 className="h-3 w-3" />}
                className="py-1"
              />
            </div>
          )}
          {onCompTracks && tracks.length >= 2 && (
            <Button
              type="button"
              size="sm"
              variant="subtle"
              active={compOpen}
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
              leftIcon={<GitMerge className="h-3.5 w-3.5" />}
              className={compOpen ? 'border-violet-400 bg-violet-500/20 text-violet-200' : ''}
            >
              精选拼合
            </Button>
          )}
          <Button
            onClick={onImportTrack}
            variant="accent-soft"
            size="sm"
            leftIcon={<FolderPlus className="h-3.5 w-3.5" />}
          >
            {t.importTrackBtn}
          </Button>
        </div>
      </div>

      {!collapsed && compOpen && onCompTracks && tracks.length >= 1 && (
        <Card variant="inset" padding="sm" className="mb-3 border-violet-500/35 space-y-2 text-hs-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-violet-300">
              多轨精选拼合（Comping · 15ms Crossfade 无缝拼接）
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="xs"
                variant="secondary"
                onClick={() => {
                  const base = tracks[0];
                  setCompSegments((prev) => [
                    ...prev,
                    { trackId: base.id, startSec: 0, endSec: Number(base.durationSec.toFixed(2)) },
                  ]);
                }}
                leftIcon={<Plus className="h-3 w-3" />}
                className="text-hs-xs"
              >
                加片段
              </Button>
              <button
                type="button"
                onClick={() => {
                  onCompTracks(compSegments);
                  setCompOpen(false);
                }}
                className="inline-flex items-center gap-1 rounded-hs-control bg-violet-500 px-2.5 py-0.5 text-hs-xs font-semibold text-white hover:bg-violet-400"
              >
                <GitMerge className="h-3 w-3" />
                合成主轨
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            {compSegments.map((seg, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-2 text-hs-xs">
                <span className="w-10 font-mono text-hs-muted">#{idx + 1}</span>
                <select
                  value={seg.trackId}
                  onChange={(e) =>
                    setCompSegments((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, trackId: e.target.value } : s))
                    )
                  }
                  className="flex-1 min-w-[120px] rounded-hs-control border border-hs-border bg-hs-panel px-2 py-1 text-hs-text"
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
                  className="w-16 rounded-hs-control border border-hs-border bg-hs-panel px-1.5 py-1 font-mono text-hs-text"
                />
                <span className="text-hs-muted">–</span>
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
                  className="w-16 rounded-hs-control border border-hs-border bg-hs-panel px-1.5 py-1 font-mono text-hs-text"
                />
                <button
                  type="button"
                  onClick={() => setCompSegments((prev) => prev.filter((_, i) => i !== idx))}
                  className="rounded p-1 text-hs-muted hover:text-rose-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {!collapsed && (tracks.length === 0 ? (
        <EmptyState
          compact
          icon={<Layers className="h-4 w-4" />}
          title={t.tracksEmpty}
          hints={['Space 播放/暂停', 'R 开始/停止录音', '拖入音频文件加载伴奏']}
        />
      ) : (
        <div className="flex flex-col gap-2.5">
          {tracks.map((t, trackIndex) => (
            <div
              key={t.id}
              className={`flex flex-col gap-2 rounded-hs-card border px-3.5 py-2.5 transition-all ${
                t.muted
                  ? 'border-hs-border bg-hs-bg opacity-65'
                  : t.solo
                    ? 'border-emerald-500/45 bg-hs-card ring-1 ring-emerald-500/25 shadow-hs-card'
                    : 'border-hs-border bg-hs-card shadow-hs-card hover:border-sky-500/35'
              }`}
            >
              {/* 通道条主控行：通道标识 + M/S 灯 + 波形轨 + 音色/声像/音量 */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* 通道编号与轨名 */}
                <div className="flex min-w-[148px] items-center gap-2">
                  <span
                    className={`flex h-7 w-6 shrink-0 items-center justify-center rounded-hs-control font-mono text-hs-2xs font-bold ${
                      t.muted
                        ? 'bg-hs-warn-soft text-amber-400 border border-amber-500/30'
                        : t.solo
                          ? 'bg-emerald-500/20 text-hs-good-fg border border-emerald-500/40'
                          : 'bg-hs-accent-soft text-hs-accent border border-sky-500/30'
                    }`}
                  >
                    {String(trackIndex + 1).padStart(2, '0')}
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <input
                      value={t.name}
                      onChange={(e) => onUpdateTrack(t.id, { name: e.target.value })}
                      className="w-28 truncate bg-transparent text-hs-sm font-semibold text-hs-text outline-none focus:text-hs-accent"
                    />
                    <span className="font-mono text-hs-2xs text-hs-muted">
                      {t.durationSec.toFixed(1)}s
                    </span>
                  </div>
                </div>

                {/* 硬件感 M / S 状态按键 */}
                <div className="flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-bg p-0.5">
                  <button
                    onClick={() => onUpdateTrack(t.id, { muted: !t.muted })}
                    title="静音 (Mute)"
                    className={`h-6 w-6 rounded-hs-control text-hs-xs font-bold transition duration-hs-fast ${
                      t.muted
                        ? 'bg-amber-500 text-slate-950 shadow-[0_0_10px_rgba(245,158,11,0.55)]'
                        : 'text-hs-muted hover:bg-hs-hover hover:text-hs-text'
                    }`}
                  >
                    M
                  </button>
                  <button
                    onClick={() => onUpdateTrack(t.id, { solo: !t.solo })}
                    title="独奏 (Solo)"
                    className={`h-6 w-6 rounded-hs-control text-hs-xs font-bold transition duration-hs-fast ${
                      t.solo
                        ? 'bg-emerald-400 text-slate-950 shadow-[0_0_10px_rgba(52,211,153,0.55)]'
                        : 'text-hs-muted hover:bg-hs-hover hover:text-hs-text'
                    }`}
                  >
                    S
                  </button>
                </div>

                {/* 迷你波形轨道 */}
                <div className="flex h-8 flex-1 min-w-[130px] items-center gap-[1.5px] rounded-hs-control border border-hs-border bg-hs-bg px-2 shadow-inner">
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
                <div className="flex flex-wrap items-center gap-2 rounded-hs-control border border-hs-border bg-hs-bg px-2.5 py-1">
                  <select
                    value={t.presetId}
                    onChange={(e) => onUpdateTrack(t.id, { presetId: e.target.value as DspPresetId })}
                    className="rounded-hs-control border border-hs-border bg-hs-panel px-2 py-1 text-hs-xs text-hs-text outline-none focus:border-sky-400"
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

                  <Button
                    type="button"
                    size="xs"
                    variant="secondary"
                    active={editingTrackId === t.id}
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
                    leftIcon={<SlidersHorizontal className="h-3 w-3" />}
                    className="py-1 font-semibold"
                  >
                    精修
                  </Button>

                  {onAnalyzeTrackTechnique && (
                    <Button
                      type="button"
                      size="xs"
                      variant="warning"
                      onClick={() => onAnalyzeTrackTechnique(t.id)}
                      title="分析此轨的颤音速率/幅度、压音落点与吐音起音清晰度"
                      leftIcon={<Award className="h-3 w-3" />}
                      className="py-1 font-semibold"
                    >
                      技巧点评
                    </Button>
                  )}

                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => onDeleteTrack(t.id)}
                    title="删除此轨"
                    className="p-1 hover:bg-hs-danger-soft hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {/* 可展开的「精修」抽屉（声像/偏移/淡入淡出 + 后期处理 + 波形框选） */}
              {editingTrackId === t.id && (
                <Card variant="inset" padding="none" className="hs-fade-in w-full mt-1 p-2.5 space-y-2">
                  {t.pitchTrack && t.pitchTrack.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 border-b border-hs-border pb-1.5 text-hs-2xs">
                      <span className="font-semibold text-hs-accent">吹奏孔位轨迹:</span>
                      <div className="flex flex-wrap items-center gap-1">
                        {t.pitchTrack
                          .filter((pt, i, arr) => i === 0 || pt.holeLabel !== arr[i - 1].holeLabel)
                          .slice(0, 18)
                          .map((pt, idx) => (
                            <Pill
                              key={`${pt.tSec}-${idx}`}
                              variant={pt.isBend ? 'warning' : 'accent'}
                              size="2xs"
                              mono
                              title={`${pt.tSec}s · ${pt.cents > 0 ? `+${pt.cents}` : pt.cents} cents`}
                            >
                              {pt.holeLabel}
                            </Pill>
                          ))}
                      </div>
                    </div>
                  )}
                  {/* 第一排：声像 Pan + 时间偏移 + 首尾淡入淡出 */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hs-border pb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex w-24 items-center gap-1 text-hs-2xs" title="左右声像 (点击归中)">
                        <button
                          type="button"
                          onClick={() => onUpdateTrack(t.id, { pan: 0 })}
                          className="w-7 text-left font-mono text-hs-muted hover:text-hs-accent"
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

                      <div className="flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-card px-1.5 py-0.5 text-hs-2xs">
                        <button
                          type="button"
                          onClick={() => onUpdateTrack(t.id, { offsetMs: (t.offsetMs ?? 0) - 5 })}
                          title="提前 5ms (-5ms)"
                          className="rounded px-1 text-hs-muted hover:bg-hs-hover hover:text-hs-accent"
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateTrack(t.id, { offsetMs: 0 })}
                          title="时间偏移（点击归零）"
                          className={`min-w-[44px] text-center font-mono ${
                            (t.offsetMs ?? 0) === 0 ? 'text-hs-muted' : 'text-hs-accent font-semibold'
                          }`}
                        >
                          {(t.offsetMs ?? 0) > 0 ? `+${t.offsetMs ?? 0}` : (t.offsetMs ?? 0)}ms
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateTrack(t.id, { offsetMs: (t.offsetMs ?? 0) + 5 })}
                          title="延后 5ms (+5ms)"
                          className="rounded px-1 text-hs-muted hover:bg-hs-hover hover:text-hs-accent"
                        >
                          +5
                        </button>
                      </div>

                      <div className="flex items-center gap-1 text-hs-2xs">
                        <button
                          type="button"
                          onClick={() => {
                            const steps = [0, 15, 30, 80, 150, 300];
                            const cur = t.fadeInMs ?? 0;
                            const next = steps[(steps.indexOf(cur) + 1) % steps.length];
                            onUpdateTrack(t.id, { fadeInMs: next });
                          }}
                          title="点击切换首部淡入时长"
                          className="rounded-hs-control border border-hs-border bg-hs-card px-1.5 py-0.5 font-mono text-hs-sub hover:border-sky-400/60 transition duration-hs-fast"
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
                          className="rounded-hs-control border border-hs-border bg-hs-card px-1.5 py-0.5 font-mono text-hs-sub hover:border-sky-400/60 transition duration-hs-fast"
                        >
                          淡出{t.fadeOutMs ?? 0}ms
                        </button>
                      </div>
                    </div>

                    {/* 后期处理按钮组（克制统一暗灰底） */}
                    <div className="flex flex-wrap items-center gap-1">
                      {onDenoiseTrack && (
                        <Button
                          type="button"
                          size="xs"
                          variant="secondary"
                          onClick={() => onDenoiseTrack(t.id)}
                          title="采样级 FFT 频谱降噪"
                          leftIcon={<Wand2 className="h-3 w-3" />}
                        >
                          降噪
                        </Button>
                      )}
                      {onSmartMasterTrack && (
                        <Button
                          type="button"
                          size="xs"
                          variant="secondary"
                          onClick={() => onSmartMasterTrack(t.id)}
                          title="一键智能母带润色"
                          leftIcon={<Sparkles className="h-3 w-3" />}
                        >
                          母带
                        </Button>
                      )}
                      {onSplitTrackTakes && (
                        <Button
                          type="button"
                          size="xs"
                          variant="secondary"
                          onClick={() => onSplitTrackTakes(t.id)}
                          title="按静音停顿自动切分为多个 Take"
                          leftIcon={<Scissors className="h-3 w-3" />}
                        >
                          切Take
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* 第二排：波形框选区间 + 选区操作 */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-hs-xs">
                    <span className="text-hs-muted font-mono">
                      选区 {Math.min(selStartSec, selEndSec).toFixed(2)}s –{' '}
                      {Math.max(selStartSec, selEndSec).toFixed(2)}s / {t.durationSec.toFixed(2)}s
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      {onPreviewTrackRegion && (
                        <Button
                          type="button"
                          size="xs"
                          variant="accent-soft"
                          onClick={() => {
                            const s = Math.min(selStartSec, selEndSec);
                            const e = Math.max(selStartSec, selEndSec);
                            if (e > s + 0.05) onPreviewTrackRegion(t.id, s, e);
                          }}
                          title="试听当前框选区间"
                          leftIcon={<Play className="h-3 w-3" />}
                          className="font-semibold"
                        >
                          试听
                        </Button>
                      )}
                      {onSilenceTrackRegion && (
                        <Button
                          type="button"
                          size="xs"
                          variant="secondary"
                          onClick={() => {
                            const s = Math.min(selStartSec, selEndSec);
                            const e = Math.max(selStartSec, selEndSec);
                            if (e > s + 0.02) onSilenceTrackRegion(t.id, s, e);
                          }}
                          leftIcon={<VolumeX className="h-3 w-3" />}
                        >
                          静音
                        </Button>
                      )}
                      {onTrimTrackRegion && (
                        <Button
                          type="button"
                          size="xs"
                          variant="secondary"
                          onClick={() => {
                            const s = Math.min(selStartSec, selEndSec);
                            const e = Math.max(selStartSec, selEndSec);
                            if (e > s + 0.05) {
                              onTrimTrackRegion(t.id, s, e);
                              setSelStartSec(0);
                              setSelEndSec(Number((e - s).toFixed(2)));
                            }
                          }}
                          leftIcon={<Crop className="h-3 w-3" />}
                        >
                          裁剪
                        </Button>
                      )}
                      {onDeclickTrack && (
                        <Button
                          type="button"
                          size="xs"
                          variant="secondary"
                          onClick={() => onDeclickTrack(t.id)}
                          title="消除半音阶推杆咔哒声与口水音瞬态尖峰"
                          leftIcon={<Zap className="h-3 w-3" />}
                        >
                          消咔哒
                        </Button>
                      )}
                      {onDebreathTrack && (
                        <Button
                          type="button"
                          size="xs"
                          variant="secondary"
                          onClick={() => onDebreathTrack(t.id)}
                          title="智能识别换气呼吸声并温和压低 -12dB"
                          leftIcon={<Wind className="h-3 w-3" />}
                        >
                          压呼吸
                        </Button>
                      )}
                      {onDepopTrack && (
                        <Button
                          type="button"
                          size="xs"
                          variant="secondary"
                          onClick={() => onDepopTrack(t.id)}
                          title="动态抑制 120Hz 以下强气流喷麦冲击"
                          leftIcon={<ShieldAlert className="h-3 w-3" />}
                        >
                          防喷麦
                        </Button>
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
                    className="relative flex h-12 cursor-crosshair select-none items-center gap-[1.5px] overflow-hidden rounded-hs-control border border-hs-border bg-hs-panel px-1.5"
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
                </Card>
              )}
            </div>
          ))}
        </div>
      ))}
    </Card>
  );
};
