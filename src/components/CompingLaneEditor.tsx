import React from 'react';
import { GitMerge, Play, X } from 'lucide-react';
import type { HarpTrackMeta } from '../audio/AudioEngine';
import { Card } from './ui';

interface CompingLaneEditorProps {
  tracks: HarpTrackMeta[];
  onCompTracks: (
    selections: { trackId: string; startSec: number; endSec: number }[],
    options?: { muteSourceTrackIds?: string[] }
  ) => void;
  onPreviewRegion?: (trackId: string, startSec: number, endSec: number) => void;
  onClose: () => void;
}

const SLICE_COUNT_OPTIONS = [2, 4, 6, 8] as const;

export const CompingLaneEditor: React.FC<CompingLaneEditorProps> = ({
  tracks,
  onCompTracks,
  onPreviewRegion,
  onClose,
}) => {
  const [sliceCount, setSliceCount] = React.useState<number>(4);
  const [muteSources, setMuteSources] = React.useState<boolean>(true);

  const maxDuration = React.useMemo(
    () => Math.max(0.5, ...tracks.map((tr) => tr.durationSec)),
    [tracks],
  );

  const slices = React.useMemo(() => {
    const out: { index: number; startSec: number; endSec: number }[] = [];
    for (let i = 0; i < sliceCount; i++) {
      out.push({
        index: i,
        startSec: Number(((i / sliceCount) * maxDuration).toFixed(2)),
        endSec: Number((((i + 1) / sliceCount) * maxDuration).toFixed(2)),
      });
    }
    return out;
  }, [sliceCount, maxDuration]);

  const [selectedBySlice, setSelectedBySlice] = React.useState<string[]>(() =>
    Array.from({ length: 4 }, () => tracks[0]?.id ?? ''),
  );

  React.useEffect(() => {
    setSelectedBySlice((prev) =>
      slices.map((s, idx) => {
        const curId = prev[idx];
        const curTrack = tracks.find((t) => t.id === curId);
        if (curTrack && curTrack.durationSec > s.startSec + 0.05) return curId;
        const fallback = tracks.find((t) => t.durationSec > s.startSec + 0.05) ?? tracks[0];
        return fallback?.id ?? '';
      }),
    );
  }, [slices, tracks]);

  const handleCommitComp = () => {
    const rawSelections = slices
      .map((s, idx) => {
        const trackId = selectedBySlice[idx];
        const tr = tracks.find((t) => t.id === trackId);
        if (!tr) return null;
        const clampedEnd = Math.min(tr.durationSec, s.endSec);
        if (clampedEnd <= s.startSec + 0.03) return null;
        return {
          trackId,
          startSec: s.startSec,
          endSec: Number(clampedEnd.toFixed(2)),
        };
      })
      .filter((x): x is { trackId: string; startSec: number; endSec: number } => Boolean(x));

    if (rawSelections.length === 0) return;
    const usedIds = Array.from(new Set(rawSelections.map((s) => s.trackId)));
    onCompTracks(rawSelections, {
      muteSourceTrackIds: muteSources ? usedIds : undefined,
    });
    onClose();
  };

  return (
    <Card variant="inset" padding="sm" className="mb-3 border-violet-500/35 space-y-2.5 text-hs-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitMerge className="h-3.5 w-3.5 text-violet-300" />
          <span className="font-semibold text-violet-300">
            可视化 Take 泳道 Comping（15ms Crossfade 无缝拼合）
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-hs-muted">时间切片:</span>
          {SLICE_COUNT_OPTIONS.map((cnt) => (
            <button
              key={cnt}
              type="button"
              onClick={() => setSliceCount(cnt)}
              className={`rounded border px-1.5 py-0.5 text-[11px] transition ${
                sliceCount === cnt
                  ? 'border-violet-400 bg-violet-500/25 text-violet-200 font-semibold'
                  : 'border-hs-border bg-hs-panel text-hs-sub hover:border-violet-400/50'
              }`}
            >
              {cnt}段
            </button>
          ))}
          <button
            type="button"
            onClick={onClose}
            className="ml-1 rounded p-1 text-hs-muted hover:text-hs-text"
            aria-label="关闭 Comping 泳道"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 时间切片标尺 */}
      <div className="space-y-1.5 overflow-x-auto">
        <div className="grid grid-cols-[110px_1fr] items-center gap-2 text-[10px] text-hs-muted font-mono">
          <span>Take 音轨</span>
          <div
            className="grid gap-1"
            style={{ gridTemplateColumns: `repeat(${sliceCount}, minmax(64px, 1fr))` }}
          >
            {slices.map((s) => (
              <div key={s.index} className="text-center">
                {s.startSec.toFixed(1)}s–{s.endSec.toFixed(1)}s
              </div>
            ))}
          </div>
        </div>

        {/* 每个 Take 的波形泳道 */}
        {tracks.map((tr) => {
          const peaks = tr.peaks?.length ? tr.peaks : [0.2, 0.35, 0.25, 0.4];
          return (
            <div key={tr.id} className="grid grid-cols-[110px_1fr] items-center gap-2">
              <div className="truncate pr-1">
                <div className="truncate font-medium text-hs-text">{tr.name}</div>
                <div className="font-mono text-[10px] text-hs-muted">
                  {tr.durationSec.toFixed(1)}s{tr.muted ? ' · 静音' : ''}
                </div>
              </div>
              <div
                className="grid gap-1"
                style={{ gridTemplateColumns: `repeat(${sliceCount}, minmax(64px, 1fr))` }}
              >
                {slices.map((s) => {
                  const available = tr.durationSec > s.startSec + 0.05;
                  const active = available && selectedBySlice[s.index] === tr.id;
                  const pStart = Math.floor((s.startSec / Math.max(0.1, tr.durationSec)) * peaks.length);
                  const pEnd = Math.max(
                    pStart + 1,
                    Math.min(
                      peaks.length,
                      Math.ceil((Math.min(s.endSec, tr.durationSec) / Math.max(0.1, tr.durationSec)) * peaks.length),
                    ),
                  );
                  const slicePeaks = available ? peaks.slice(pStart, pEnd) : [];
                  const barCount = Math.min(14, Math.max(4, slicePeaks.length));

                  return (
                    <div
                      key={s.index}
                      role="button"
                      tabIndex={available ? 0 : -1}
                      onClick={() => {
                        if (!available) return;
                        setSelectedBySlice((prev) =>
                          prev.map((id, idx) => (idx === s.index ? tr.id : id)),
                        );
                      }}
                      onKeyDown={(e) => {
                        if (!available) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedBySlice((prev) =>
                            prev.map((id, idx) => (idx === s.index ? tr.id : id)),
                          );
                        }
                      }}
                      className={`group relative flex h-10 items-center justify-center gap-[2px] rounded-md border px-1.5 transition ${
                        !available
                          ? 'cursor-not-allowed border-hs-border/40 bg-hs-bg/40 opacity-35'
                          : active
                            ? 'cursor-pointer border-violet-400 bg-violet-500/20 shadow-sm'
                            : 'cursor-pointer border-hs-border bg-hs-panel hover:border-violet-400/60'
                      }`}
                      title={
                        available
                          ? `点击选用 ${tr.name} 的 ${s.startSec.toFixed(1)}s–${Math.min(s.endSec, tr.durationSec).toFixed(1)}s`
                          : '该音轨在此时间段无录音'
                      }
                    >
                      {available &&
                        Array.from({ length: barCount }).map((_, bIdx) => {
                          const pIdx = Math.min(
                            slicePeaks.length - 1,
                            Math.floor((bIdx / barCount) * slicePeaks.length),
                          );
                          const val = Math.max(0.12, Math.min(1, slicePeaks[pIdx] ?? 0.2));
                          return (
                            <span
                              key={bIdx}
                              className={`w-1 rounded-full ${
                                active ? 'bg-violet-300' : 'bg-sky-400/55'
                              }`}
                              style={{ height: `${Math.round(val * 26)}px` }}
                            />
                          );
                        })}
                      {available && onPreviewRegion && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onPreviewRegion(tr.id, s.startSec, Math.min(tr.durationSec, s.endSec));
                          }}
                          className="absolute right-0.5 top-0.5 hidden rounded bg-hs-bg/90 p-0.5 text-hs-accent hover:text-white group-hover:inline-flex"
                          title="试听该片段"
                        >
                          <Play className="h-2.5 w-2.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hs-border/60 pt-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-hs-sub">
          <input
            type="checkbox"
            checked={muteSources}
            onChange={(e) => setMuteSources(e.target.checked)}
            className="accent-violet-400"
          />
          <span>合成后自动静音原 Take 轨</span>
        </label>
        <button
          type="button"
          onClick={handleCommitComp}
          className="inline-flex items-center gap-1.5 rounded-hs-control bg-violet-500 px-3 py-1 text-hs-xs font-semibold text-white hover:bg-violet-400"
        >
          <GitMerge className="h-3.5 w-3.5" />
          合成精选主轨
        </button>
      </div>
    </Card>
  );
};
