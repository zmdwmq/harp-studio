import React from 'react';
import { Award, CheckCircle2, Play, ShieldCheck, Target, X } from 'lucide-react';
import type { PluginTabSong } from '../../core/pluginSystem';
import {
  RANK_EXAM_UPDATED_EVENT,
  buildTrackRankSummary,
  loadRankExamRecords,
  type RankInstrumentTrack,
} from '../../core/rankExam';
import type { PracticePbRecord } from './followAlongStorage';

interface RankExamDrawerProps {
  currentTrack: RankInstrumentTrack;
  allSongs: PluginTabSong[];
  pbMap: Record<string, PracticePbRecord>;
  activeExam: { rankId: string; songId: string } | null;
  onStartExamSong: (rankId: string, songId: string) => void;
  onClose: () => void;
}

export const RankExamDrawer: React.FC<RankExamDrawerProps> = ({
  currentTrack,
  allSongs,
  pbMap,
  activeExam,
  onStartExamSong,
  onClose,
}) => {
  const [viewTrack, setViewTrack] = React.useState<RankInstrumentTrack>(currentTrack);
  const [examTick, setExamTick] = React.useState(0);

  React.useEffect(() => {
    setViewTrack(currentTrack);
  }, [currentTrack]);

  React.useEffect(() => {
    const refresh = () => setExamTick((v) => v + 1);
    window.addEventListener(RANK_EXAM_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(RANK_EXAM_UPDATED_EVENT, refresh);
  }, []);

  const records = React.useMemo(() => {
    void examTick;
    return loadRankExamRecords();
  }, [examTick]);

  const summary = React.useMemo(
    () => buildTrackRankSummary(viewTrack, records, pbMap),
    [viewTrack, records, pbMap],
  );

  const songMap = React.useMemo(() => {
    const map = new Map<string, PluginTabSong>();
    for (const s of allSongs) {
      map.set(s.id, s);
    }
    return map;
  }, [allSongs]);

  const isViewingCurrentTrack = viewTrack === currentTrack;

  return (
    <div className="mb-3 rounded-hs-card border border-hs-border bg-hs-surface-elevated p-3 text-hs-xs">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-hs-warn-fg">
            <Award className="h-4 w-4 text-amber-400" />
            <span>段位考核</span>
          </span>

          <div className="inline-flex rounded-hs-control border border-hs-border bg-hs-panel p-0.5 text-hs-2xs">
            <button
              type="button"
              onClick={() => setViewTrack('diatonic')}
              className={`rounded px-2 py-0.5 transition ${
                viewTrack === 'diatonic'
                  ? 'bg-sky-500/20 text-hs-accent font-semibold'
                  : 'text-hs-muted hover:text-hs-text'
              }`}
            >
              十孔布鲁斯
            </button>
            <button
              type="button"
              onClick={() => setViewTrack('chromatic')}
              className={`rounded px-2 py-0.5 transition ${
                viewTrack === 'chromatic'
                  ? 'bg-violet-500/20 text-violet-300 font-semibold'
                  : 'text-hs-muted hover:text-hs-text'
              }`}
            >
              半音阶口琴
            </button>
          </div>

          <span className="font-mono text-hs-2xs text-hs-muted">
            已通过 {summary.passedCount}/{summary.totalCount} 阶
          </span>

          {summary.highestPassedRank && (
            <span className="inline-flex items-center gap-1 rounded-hs-pill border border-amber-400/40 bg-hs-warn-soft px-2 py-0.5 text-hs-2xs font-semibold text-hs-warn-fg">
              <ShieldCheck className="h-3 w-3" />
              当前称号：{summary.highestPassedRank.titleBadge}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          title="收起段位考核"
          className="inline-flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-panel px-2 py-0.5 text-hs-2xs text-hs-muted hover:text-hs-text transition"
        >
          <X className="h-3 w-3" />
          <span>收起</span>
        </button>
      </div>

      {!isViewingCurrentTrack && (
        <div className="mb-2.5 rounded-hs-control border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-hs-2xs text-hs-warn-fg">
          当前口琴类型为「{currentTrack === 'diatonic' ? '十孔口琴' : '半音阶口琴'}」，切换顶部乐器类型后即可直接挑战此赛道曲目。
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
        {summary.statuses.map((st) => {
          const { definition } = st;
          return (
            <div
              key={definition.id}
              className={`flex flex-col justify-between rounded-hs-card border p-2.5 transition ${
                st.passed
                  ? 'border-amber-400/45 bg-amber-500/10'
                  : 'border-hs-border bg-hs-panel'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-hs-text">{definition.name}</div>
                    <div className="mt-0.5 inline-flex items-center gap-1 text-hs-2xs text-hs-warn-fg">
                      <span>称号：{definition.titleBadge}</span>
                      <span className="text-hs-muted">·</span>
                      <span className="font-mono text-hs-accent">达标 ≥ {definition.minScore}%</span>
                    </div>
                  </div>
                  {st.passed ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-hs-pill border border-emerald-500/40 bg-hs-good-soft px-1.5 py-0.5 text-hs-2xs font-semibold text-hs-good-fg">
                      <CheckCircle2 className="h-3 w-3" />
                      已通过
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-hs-pill border border-hs-border bg-hs-bg px-1.5 py-0.5 font-mono text-hs-2xs text-hs-muted">
                      {st.passedSongsCount}/{st.totalSongsCount} 首
                    </span>
                  )}
                </div>

                <p className="mt-1.5 text-hs-2xs text-hs-muted leading-relaxed">
                  {definition.description}
                </p>

                <div className="mt-2 space-y-1.5">
                  {st.songProgress.map((sp) => {
                    const song = songMap.get(sp.songId);
                    const isActive =
                      activeExam?.rankId === definition.id && activeExam?.songId === sp.songId;
                    return (
                      <div
                        key={sp.songId}
                        className={`flex items-center justify-between gap-2 rounded-hs-control border px-2 py-1 text-hs-2xs ${
                          isActive
                            ? 'border-sky-400/60 bg-hs-accent-soft'
                            : 'border-hs-border bg-hs-bg/70'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium text-hs-text">
                            {song?.title ?? sp.songId}
                          </div>
                          <div className="font-mono text-[10px] text-hs-muted">
                            最高 {sp.effectiveScore}%{' '}
                            {sp.passed ? (
                              <span className="text-emerald-400">· 已达标</span>
                            ) : (
                              <span className="text-amber-400">· 差 {definition.minScore - sp.effectiveScore}%</span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!isViewingCurrentTrack}
                          onClick={() => onStartExamSong(definition.id, sp.songId)}
                          title={
                            isViewingCurrentTrack
                              ? `进入「${song?.title ?? sp.songId}」考核挑战`
                              : '请先切换至对应口琴类型'
                          }
                          className={`inline-flex shrink-0 items-center gap-1 rounded-hs-control px-2 py-0.5 text-[11px] font-medium transition disabled:opacity-40 ${
                            isActive
                              ? 'bg-sky-500 text-slate-950 font-semibold'
                              : 'border border-sky-500/35 bg-sky-500/10 text-hs-accent hover:bg-sky-500/20'
                          }`}
                        >
                          {isActive ? (
                            <>
                              <Target className="h-3 w-3" />
                              <span>考核中</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-2.5 w-2.5" />
                              <span>{sp.passed ? '重刷' : '去挑战'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between border-t border-hs-border/60 pt-1.5 font-mono text-[10px] text-hs-muted">
                <span>均分 {st.bestAvgScore}%</span>
                <span>考核 {st.attempts} 次 · 自由挑战不锁定</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
