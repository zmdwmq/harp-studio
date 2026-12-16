import React from 'react';
import { CheckCircle2, Drum, GraduationCap, Music2 } from 'lucide-react';
import {
  CHROMATIC_GRADED_SONGS,
  CHROMATIC_SONG_TIER_LABELS,
  ChromaticSongEntry,
  ChromaticSongTier,
} from '../../core/chromaticSongLibrary';
import {
  CurriculumDayLesson,
  CurriculumTier,
  CurriculumTrack,
  getCurriculumByTrack,
  getCurriculumTierLabels,
  loadCompletedCurriculumDays,
  resolveCurriculumTrack,
} from '../../core/gradedCurriculum';
import { HarmonicaType } from '../../core/harmonicaMap';
import {
  BLUES_CROSS_HARP_SONGS,
  type BluesCourseSongEntry,
} from '../../core/bluesCrossHarpCourse';
import { computeSongMasteryStars } from '../../core/practiceStats';
import type { PracticePbRecord } from './followAlongStorage';
import { MasteryStarsBadge } from './MasteryStarsBadge';

export type CurriculumDrawerView =
  | 'diatonic'
  | 'blues_cross_harp'
  | 'chromatic'
  | 'chromatic_songs';

export interface CurriculumDrawerProps {
  harmonicaType?: HarmonicaType;
  completedDays: number[];
  completedBluesSteps?: number[];
  activeDay: number | null;
  activeSongId?: string | null;
  pbMap?: Record<string, PracticePbRecord>;
  onSelectLesson: (lesson: CurriculumDayLesson, withJam?: boolean) => void;
  onSelectChromaticSong?: (song: ChromaticSongEntry, withJam?: boolean) => void;
  onSelectBluesLesson?: (lesson: BluesCourseSongEntry, withJam?: boolean) => void;
  onToggleCompleteDay: (day: number, track: CurriculumTrack) => void;
  onToggleBluesStep?: (step: number) => void;
  onClose: () => void;
}

export const CurriculumDrawer: React.FC<CurriculumDrawerProps> = ({
  harmonicaType = 'diatonic10',
  completedDays,
  completedBluesSteps = [],
  activeDay,
  activeSongId,
  pbMap = {},
  onSelectLesson,
  onSelectChromaticSong,
  onSelectBluesLesson,
  onToggleCompleteDay,
  onToggleBluesStep,
  onClose,
}) => {
  const defaultTrack = resolveCurriculumTrack(harmonicaType);
  const [view, setView] = React.useState<CurriculumDrawerView>(defaultTrack);
  const [tier, setTier] = React.useState<CurriculumTier>('beginner');
  const [songTier, setSongTier] = React.useState<ChromaticSongTier>('beginner');

  React.useEffect(() => {
    const nextTrack = resolveCurriculumTrack(harmonicaType);
    setView((prev) => {
      if (nextTrack === 'chromatic' && prev === 'chromatic_songs') return prev;
      if (nextTrack === 'diatonic' && prev === 'blues_cross_harp') return prev;
      return nextTrack;
    });
  }, [harmonicaType]);

  const activeTrack: CurriculumTrack = view === 'diatonic' ? 'diatonic' : 'chromatic';
  const trackLessons = React.useMemo(() => getCurriculumByTrack(activeTrack), [activeTrack]);
  const tierLabels = React.useMemo(() => getCurriculumTierLabels(activeTrack), [activeTrack]);
  const lessons = React.useMemo(
    () => trackLessons.filter((l) => l.tier === tier),
    [trackLessons, tier],
  );

  // 当视图切换为另一种琴型路径时，优先同步展示对应路径的已完成进度
  const viewCompletedDays = React.useMemo(() => {
    if (activeTrack === defaultTrack) return completedDays;
    return loadCompletedCurriculumDays(activeTrack);
  }, [activeTrack, defaultTrack, completedDays]);
  const completedSet = React.useMemo(() => new Set(viewCompletedDays), [viewCompletedDays]);
  const completedBluesSet = React.useMemo(
    () => new Set(completedBluesSteps),
    [completedBluesSteps],
  );

  const filteredSongs = React.useMemo(
    () => CHROMATIC_GRADED_SONGS.filter((s) => s.tier === songTier),
    [songTier],
  );

  return (
    <div className="hs-fade-in space-y-2.5 rounded-hs-card border border-emerald-500/35 bg-hs-bg p-3 text-hs-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hs-border pb-2">
        <div className="flex flex-wrap items-center gap-2">
          <GraduationCap className="h-4 w-4 text-emerald-400" />
          <span className="font-semibold text-hs-good-fg">
            {view === 'chromatic_songs'
              ? '半音阶分级曲库'
              : view === 'blues_cross_harp'
                ? '布鲁斯 Cross Harp（二把位）'
                : '30 天分级练琴路径'}
          </span>
          {view === 'blues_cross_harp' ? (
            <span className="rounded-full bg-hs-warn-soft px-2 py-0.5 font-mono text-hs-2xs text-hs-warn-fg">
              已完成 {completedBluesSteps.length}/{BLUES_CROSS_HARP_SONGS.length} 课
            </span>
          ) : view !== 'chromatic_songs' ? (
            <span className="rounded-full bg-hs-good-soft px-2 py-0.5 font-mono text-hs-2xs text-hs-good-fg">
              已完成 {viewCompletedDays.length}/30
            </span>
          ) : (
            <span className="rounded-full bg-teal-500/15 px-2 py-0.5 font-mono text-hs-2xs text-teal-300">
              精选 {CHROMATIC_GRADED_SONGS.length} 首 · ★{' '}
              {CHROMATIC_GRADED_SONGS.reduce(
                (acc, s) =>
                  acc +
                  computeSongMasteryStars(pbMap[s.id]?.bestScore ?? 0, pbMap[s.id]?.playCount ?? 0),
                0,
              )}
              /{CHROMATIC_GRADED_SONGS.length * 3}
            </span>
          )}

          <div className="inline-flex rounded-hs-control border border-hs-border bg-hs-card p-0.5">
            {(
              [
                { id: 'diatonic', label: '十孔 30 天' },
                { id: 'blues_cross_harp', label: '布鲁斯二把位' },
                { id: 'chromatic', label: '半音阶 30 天' },
                { id: 'chromatic_songs', label: '半音阶曲库' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={`rounded px-2 py-0.5 text-hs-2xs font-medium transition ${
                  view === tab.id
                    ? 'bg-sky-500/20 text-hs-accent'
                    : 'text-hs-muted hover:text-hs-text'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {view === 'blues_cross_harp' ? (
            <span className="rounded-hs-control border border-amber-400/35 bg-amber-500/10 px-2 py-1 text-hs-2xs text-hs-warn-fg">
              C 调十孔 · 1=G 二把位 · 配套 12 小节布鲁斯 Jam
            </span>
          ) : view !== 'chromatic_songs'
            ? (['beginner', 'intermediate', 'advanced'] as const).map((tKey) => (
                <button
                  key={tKey}
                  type="button"
                  onClick={() => setTier(tKey)}
                  className={`rounded-hs-control px-2 py-1 text-hs-2xs font-medium transition ${
                    tier === tKey
                      ? 'border border-emerald-400/50 bg-emerald-500/20 text-hs-good-fg'
                      : 'border border-hs-border bg-hs-card text-hs-muted hover:text-hs-text'
                  }`}
                >
                  {tierLabels[tKey]}
                </button>
              ))
            : (['beginner', 'intermediate', 'advanced'] as const).map((sKey) => (
                <button
                  key={sKey}
                  type="button"
                  onClick={() => setSongTier(sKey)}
                  className={`rounded-hs-control px-2 py-1 text-hs-2xs font-medium transition ${
                    songTier === sKey
                      ? 'border border-teal-400/50 bg-teal-500/20 text-teal-300'
                      : 'border border-hs-border bg-hs-card text-hs-muted hover:text-hs-text'
                  }`}
                >
                  {CHROMATIC_SONG_TIER_LABELS[sKey]}
                </button>
              ))}
          <button
            type="button"
            onClick={onClose}
            className="rounded-hs-control border border-hs-border bg-hs-card px-2 py-1 text-hs-2xs text-hs-muted hover:text-hs-text"
          >
            收起
          </button>
        </div>
      </div>

      {view === 'blues_cross_harp' ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {BLUES_CROSS_HARP_SONGS.map((lesson) => {
            const done = completedBluesSet.has(lesson.step);
            const isActive = activeSongId === lesson.id;
            return (
              <div
                key={lesson.id}
                className={`flex items-center justify-between gap-2 rounded-hs-control border px-2.5 py-2 transition ${
                  isActive
                    ? 'border-amber-400 bg-hs-warn-soft'
                    : 'border-hs-border bg-hs-card hover:border-amber-500/45'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectBluesLesson?.(lesson, false)}
                  title={lesson.techniqueTip}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-hs-text truncate">
                    <span className="shrink-0 rounded bg-amber-500/20 px-1 py-0.5 text-[10px] text-hs-warn-fg">
                      {lesson.techniqueTag}
                    </span>
                    <span className="truncate">{lesson.title}</span>
                    <MasteryStarsBadge
                      bestScore={pbMap[lesson.id]?.bestScore ?? 0}
                      playCount={pbMap[lesson.id]?.playCount ?? 0}
                      compact
                    />
                  </div>
                  <div className="mt-0.5 text-hs-2xs text-hs-muted truncate">
                    {lesson.focus} · {lesson.bpm} BPM
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectBluesLesson?.(lesson, true)}
                  title="载入课程并开启 12 小节布鲁斯伴奏"
                  className="inline-flex shrink-0 items-center gap-1 rounded-hs-control border border-amber-500/35 bg-hs-warn-soft px-1.5 py-1 text-hs-2xs font-medium text-hs-warn-fg hover:bg-amber-500/25 transition"
                >
                  <Drum className="h-3 w-3" />
                  <span>带伴奏</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleBluesStep?.(lesson.step)}
                  title={done ? '取消打卡' : '标记本课已完成'}
                  className={`shrink-0 rounded-hs-control p-1 transition ${
                    done
                      ? 'text-emerald-400 hover:text-hs-good-fg'
                      : 'text-hs-muted hover:text-hs-text'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      ) : view !== 'chromatic_songs' ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {lessons.map((lesson) => {
            const done = completedSet.has(lesson.day);
            const isActive = activeTrack === defaultTrack && activeDay === lesson.day;
            return (
              <div
                key={`${activeTrack}-${lesson.day}`}
                className={`flex items-center justify-between gap-2 rounded-hs-control border px-2.5 py-2 transition ${
                  isActive
                    ? 'border-sky-400 bg-hs-accent-soft'
                    : 'border-hs-border bg-hs-card hover:border-emerald-500/45'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectLesson(lesson, false)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-hs-text truncate">
                    <span className="truncate">{lesson.title}</span>
                    <span className="shrink-0 font-mono text-hs-2xs text-sky-400">
                      {lesson.bpm} BPM
                    </span>
                  </div>
                  <div className="mt-0.5 text-hs-2xs text-hs-muted truncate">{lesson.focus}</div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectLesson(lesson, true)}
                  title="载入课程并一键开启合成伴奏开练"
                  className="inline-flex shrink-0 items-center gap-1 rounded-hs-control border border-sky-500/35 bg-hs-accent-soft px-1.5 py-1 text-hs-2xs font-medium text-hs-accent hover:bg-sky-500/25 transition"
                >
                  <Drum className="h-3 w-3" />
                  <span>带伴奏</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleCompleteDay(lesson.day, activeTrack)}
                  title={done ? '取消打卡' : '标记本日已完成'}
                  className={`shrink-0 rounded-hs-control p-1 transition ${
                    done
                      ? 'text-emerald-400 hover:text-hs-good-fg'
                      : 'text-hs-muted hover:text-hs-text'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {filteredSongs.map((song) => {
            const isActive = activeSongId === song.id;
            return (
              <div
                key={song.id}
                className={`flex items-center justify-between gap-2 rounded-hs-control border px-2.5 py-2 transition ${
                  isActive
                    ? 'border-teal-400 bg-teal-500/15'
                    : 'border-hs-border bg-hs-card hover:border-teal-500/45'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectChromaticSong?.(song, false)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-hs-text truncate">
                    <Music2 className="h-3 w-3 shrink-0 text-teal-400" />
                    <span className="truncate">{song.title}</span>
                    <MasteryStarsBadge
                      bestScore={pbMap[song.id]?.bestScore ?? 0}
                      playCount={pbMap[song.id]?.playCount ?? 0}
                      compact
                    />
                    <span className="shrink-0 font-mono text-hs-2xs text-teal-300">
                      1={song.key} · {song.bpm}
                    </span>
                  </div>
                  <div className="mt-0.5 text-hs-2xs text-hs-muted truncate">{song.focus}</div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectChromaticSong?.(song, true)}
                  title="载入曲目并一键开启合成伴奏开练"
                  className="inline-flex shrink-0 items-center gap-1 rounded-hs-control border border-teal-500/35 bg-teal-500/15 px-1.5 py-1 text-hs-2xs font-medium text-teal-300 hover:bg-teal-500/25 transition"
                >
                  <Drum className="h-3 w-3" />
                  <span>带伴奏</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
