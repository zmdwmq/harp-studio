import React from 'react';
import {
  Award,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Drum,
  FileSpreadsheet,
  Maximize2,
  Minimize2,
  Play,
  SlidersHorizontal,
  Square,
  Trash2,
} from 'lucide-react';
import {
  HARMONICA_KEYS,
  HarmonicaKey,
  HarmonicaType,
  getAvailableKeysForHarmonicaType,
} from '../../core/harmonicaMap';
import { FREE_FOLLOW_SONG_LIMIT, useLicense } from '../../core/license';
import { TRANSLATIONS } from '../../core/i18n';
import { loadLocalePreference } from '../../hooks/useAppPreferences';
import { PluginTabSong } from '../../core/pluginSystem';
import {
  SONG_DIFFICULTY_META,
  type SongDifficultyAssessment,
  type SongDifficultyLevel,
} from '../../core/songDifficulty';
import { computeSongMasteryStars } from '../../core/practiceStats';
import { ProBadge } from '../ui';
import type { PracticePbRecord } from './followAlongStorage';
import { MasteryStarsBadge } from './MasteryStarsBadge';

export interface FollowAlongToolbarProps {
  embedded: boolean;
  theaterMode: boolean;
  collapsed: boolean;
  showCustomEditor: boolean;
  selectedTabId: string;
  allSongs: PluginTabSong[];
  songDifficultyMap?: Record<string, SongDifficultyAssessment>;
  difficultyFilter?: 'all' | SongDifficultyLevel;
  onChangeDifficultyFilter?: (filter: 'all' | SongDifficultyLevel) => void;
  importedSongs: PluginTabSong[];
  pbMap?: Record<string, PracticePbRecord>;
  isPracticing: boolean;
  isCountingIn: boolean;
  harmonicaType?: HarmonicaType;
  harpKey: HarmonicaKey;
  songKey: HarmonicaKey;
  notationMode: 'fixed' | 'movable';
  showPracticeSettings: boolean;
  showCurriculum?: boolean;
  showRankExam?: boolean;
  highestRankTitle?: string | null;
  jamPracticeRunning?: boolean;
  fileInputRef: React.RefObject<HTMLInputElement>;
  onToggleCollapsed: () => void;
  onSelectSongOrCustom: (value: string) => void;
  onDeleteImportedSong: (id: string) => void;
  onImportJianpuFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onChangeHarpKey?: (key: HarmonicaKey) => void;
  onChangeSongKey: (key: HarmonicaKey) => void;
  onChangeNotationMode: (mode: 'fixed' | 'movable') => void;
  onOpenImageImport: () => void;
  onOpenTabSheetExport?: () => void;
  onToggleCurriculum?: () => void;
  onToggleRankExam?: () => void;
  onToggleJamPractice?: () => void;
  onTogglePracticeSettings: () => void;
  onTogglePractice: () => void;
  onToggleTheaterMode: () => void;
}

export const FollowAlongToolbar: React.FC<FollowAlongToolbarProps> = ({
  embedded,
  theaterMode,
  collapsed,
  showCustomEditor,
  selectedTabId,
  allSongs,
  songDifficultyMap = {},
  difficultyFilter = 'all',
  onChangeDifficultyFilter,
  importedSongs,
  pbMap = {},
  isPracticing,
  isCountingIn,
  harmonicaType = 'diatonic10',
  harpKey,
  songKey,
  notationMode,
  showPracticeSettings,
  showCurriculum = false,
  showRankExam = false,
  highestRankTitle = null,
  jamPracticeRunning = false,
  fileInputRef,
  onToggleCollapsed,
  onSelectSongOrCustom,
  onDeleteImportedSong,
  onImportJianpuFile,
  onChangeHarpKey,
  onChangeSongKey,
  onChangeNotationMode,
  onOpenImageImport,
  onOpenTabSheetExport,
  onToggleCurriculum,
  onToggleRankExam,
  onToggleJamPractice,
  onTogglePracticeSettings,
  onTogglePractice,
  onToggleTheaterMode,
}) => {
  const { isPro } = useLicense();
  const tabSheetLabels = TRANSLATIONS[loadLocalePreference()].tabSheet;
  return (
    <div className={`${collapsed ? '' : 'mb-3 '}flex flex-wrap items-center justify-between gap-2`}>
      {embedded && !theaterMode ? (
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-hs-sub">
          <BookOpen className="h-4 w-4 text-emerald-400" />
          <span>动态简谱跟吹 & 孔位映射</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={onToggleCollapsed}
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-hs-muted hover:text-hs-accent transition duration-hs-fast"
        >
          {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          <BookOpen className="h-4 w-4 text-emerald-400" />
          <span>动态简谱跟吹 & 孔位映射（插件）</span>
        </button>
      )}

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {onChangeDifficultyFilter && (
          <div
            className="inline-flex items-center rounded-lg border border-hs-border bg-hs-bg p-0.5 text-[11px]"
            role="group"
            aria-label="曲库难度筛选"
          >
            {(
              [
                { id: 'all', label: '全部' },
                { id: 'beginner', label: '入门' },
                { id: 'intermediate', label: '进阶' },
                { id: 'challenge', label: '挑战' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={isPracticing || isCountingIn}
                onClick={() => onChangeDifficultyFilter(opt.id)}
                className={`rounded-md px-2 py-0.5 font-medium transition disabled:opacity-50 ${
                  difficultyFilter === opt.id
                    ? 'bg-sky-500/20 text-hs-accent'
                    : 'text-hs-muted hover:text-hs-text'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        <select
          value={showCustomEditor ? '__custom__' : selectedTabId}
          disabled={isPracticing || isCountingIn}
          onChange={(e) => onSelectSongOrCustom(e.target.value)}
          className="rounded-lg border border-hs-border bg-hs-bg px-2 py-1 text-xs text-hs-text disabled:opacity-50"
        >
          {allSongs
            .filter(
              (tb) =>
                difficultyFilter === 'all' ||
                tb.id === selectedTabId ||
                songDifficultyMap[tb.id]?.level === difficultyFilter
            )
            .map((tb) => {
              const origIdx = allSongs.findIndex((x) => x.id === tb.id);
              const rec = pbMap[tb.id];
              const stars = rec ? computeSongMasteryStars(rec.bestScore, rec.playCount) : 0;
              const starPrefix = stars > 0 ? `${'★'.repeat(stars)} ` : '';
              const lockedPrefix = !isPro && origIdx >= FREE_FOLLOW_SONG_LIMIT ? '[Pro] ' : '';
              const diff = songDifficultyMap[tb.id];
              const diffPrefix = diff ? `[${diff.label}] ` : '';
              return (
                <option key={tb.id} value={tb.id}>
                  {lockedPrefix}{diffPrefix}{starPrefix}{tb.title}
                </option>
              );
            })}
          <option value="__custom__">自定义简谱...</option>
        </select>

        {!showCustomEditor && songDifficultyMap[selectedTabId] && (() => {
          const diff = songDifficultyMap[selectedTabId];
          const meta = SONG_DIFFICULTY_META[diff.level];
          return (
            <span
              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
              title={diff.reason}
            >
              {diff.label} · {diff.reason}
            </span>
          );
        })()}

        {!showCustomEditor && (
          <MasteryStarsBadge
            bestScore={pbMap[selectedTabId]?.bestScore ?? 0}
            playCount={pbMap[selectedTabId]?.playCount ?? 0}
            compact
          />
        )}

        {!showCustomEditor && importedSongs.some((s) => s.id === selectedTabId) && (
          <button
            type="button"
            disabled={isPracticing || isCountingIn}
            onClick={() => onDeleteImportedSong(selectedTabId)}
            title="删除当前导入/自建的简谱"
            className="rounded-lg border border-hs-border bg-hs-bg p-1 text-hs-muted hover:border-rose-400 hover:text-rose-400 disabled:opacity-40 transition"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.json,.harp-tab.json,.mid,.midi,.abc,.xml,.musicxml,audio/midi,text/plain,application/json,application/xml,text/xml"
          onChange={onImportJianpuFile}
          className="hidden"
        />
        <div className="flex flex-wrap items-center gap-1 rounded-hs-control border border-hs-border bg-hs-surface-1/80 px-1.5 py-0.5">
          {onChangeHarpKey && (
            <select
              value={harpKey}
              disabled={isPracticing || isCountingIn}
              onChange={(e) => onChangeHarpKey(e.target.value as HarmonicaKey)}
              title="选择当前吹奏的口琴调性"
              className="h-6 rounded border border-transparent bg-transparent px-1.5 text-[11px] font-medium text-hs-accent hover:bg-hs-surface-3 disabled:opacity-50"
            >
              {getAvailableKeysForHarmonicaType(harmonicaType).map((k) => (
                <option key={k.key} value={k.key}>
                  {k.key}调口琴
                </option>
              ))}
            </select>
          )}

          <select
            value={songKey}
            disabled={isPracticing || isCountingIn}
            onChange={(e) => onChangeSongKey(e.target.value as HarmonicaKey)}
            title="选择曲谱原调（1=?），系统将据此计算固定调简谱与实际孔位"
            className="h-6 rounded border border-transparent bg-transparent px-1.5 text-[11px] font-medium text-hs-good hover:bg-hs-surface-3 disabled:opacity-50"
          >
            {HARMONICA_KEYS.map((k) => (
              <option key={k.key} value={k.key}>
                谱 1={k.key}
              </option>
            ))}
          </select>

          <div
            className="inline-flex h-6 items-center rounded border border-hs-border bg-hs-bg p-0.5"
            title="切换固定调简谱（1=C，随曲谱调性与移调实时变化）或首调简谱（曲谱原谱）"
          >
            <button
              type="button"
              onClick={() => onChangeNotationMode('fixed')}
              className={`rounded px-1.5 py-0.5 text-[11px] font-medium leading-none transition ${
                notationMode === 'fixed'
                  ? 'bg-sky-500/20 text-hs-accent'
                  : 'text-hs-muted hover:text-hs-text'
              }`}
            >
              固定调 1=C
            </button>
            <button
              type="button"
              onClick={() => onChangeNotationMode('movable')}
              className={`rounded px-1.5 py-0.5 text-[11px] font-medium leading-none transition ${
                notationMode === 'movable'
                  ? 'bg-sky-500/20 text-hs-accent'
                  : 'text-hs-muted hover:text-hs-text'
              }`}
            >
              首调原谱
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePractice}
            className={`inline-flex h-7 items-center gap-1.5 rounded-hs-control px-3.5 text-xs font-bold transition active:scale-95 ${
              isPracticing || isCountingIn
                ? 'bg-rose-500 text-white shadow-[0_4px_14px_-4px_rgba(244,63,94,0.5)] hover:bg-rose-400'
                : 'bg-emerald-500 text-slate-950 shadow-[0_4px_14px_-4px_rgba(16,185,129,0.5)] hover:bg-emerald-400'
            }`}
          >
            {isPracticing || isCountingIn ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isCountingIn ? '预备拍...' : isPracticing ? '结束打分' : '开始跟吹'}</span>
          </button>

          {onToggleJamPractice && (
            <button
              type="button"
              onClick={onToggleJamPractice}
              title="一键开关当前课程或曲目的实时合成伴奏"
              className={`inline-flex h-7 items-center gap-1 rounded-hs-control border px-2.5 text-[11px] font-medium transition active:scale-95 ${
                jamPracticeRunning
                  ? 'border-amber-500/60 bg-amber-500/20 text-hs-warn'
                  : 'border-hs-border bg-hs-bg text-hs-sub hover:border-sky-400 hover:text-hs-accent'
              }`}
            >
              <Drum className="h-3 w-3" />
              <span>{jamPracticeRunning ? '停伴奏' : '伴奏开'}</span>
            </button>
          )}
        </div>

        <span className="hidden h-5 w-px bg-hs-border sm:inline-block" aria-hidden="true" />

        <button
          type="button"
          disabled={isPracticing || isCountingIn}
          onClick={onOpenImageImport}
          title="从本地简谱图片或 Ctrl+V 截图识别导入"
          className="inline-flex h-7 items-center gap-1 rounded-hs-control border border-sky-500/35 bg-sky-500/10 px-2.5 text-[11px] font-medium text-hs-accent hover:bg-sky-500/20 disabled:opacity-50 transition active:scale-95"
        >
          <span>图片识谱</span>
        </button>

        {onToggleCurriculum && (
          <button
            type="button"
            disabled={isPracticing || isCountingIn}
            onClick={onToggleCurriculum}
            title="打开 30 天分级练琴路径（十孔 / 半音阶 / 半音阶分级曲库）"
            className={`inline-flex h-7 items-center gap-1 rounded-hs-control border px-2.5 text-[11px] transition active:scale-95 disabled:opacity-50 ${
              showCurriculum
                ? 'border-emerald-500/50 bg-emerald-500/20 text-hs-good'
                : 'border-hs-border bg-hs-bg text-hs-sub hover:border-emerald-400/60 hover:text-hs-good'
            }`}
          >
            <span>30天课程/曲库</span>
          </button>
        )}

        {onToggleRankExam && (
          <button
            type="button"
            disabled={isPracticing || isCountingIn}
            onClick={onToggleRankExam}
            title="打开分乐器段位考核（十孔布鲁斯 / 半音阶独立段位，软性解锁）"
            className={`inline-flex h-7 items-center gap-1 rounded-hs-control border px-2.5 text-[11px] transition active:scale-95 disabled:opacity-50 ${
              showRankExam
                ? 'border-amber-500/50 bg-amber-500/20 text-hs-warn'
                : 'border-hs-border bg-hs-bg text-hs-sub hover:border-amber-400/60 hover:text-hs-warn'
            }`}
          >
            <Award className="h-3 w-3 text-hs-warn" />
            <span>{highestRankTitle ? `段位·${highestRankTitle}` : '段位考核'}</span>
          </button>
        )}

        {onOpenTabSheetExport && (
          <button
            type="button"
            disabled={isPracticing || isCountingIn}
            onClick={onOpenTabSheetExport}
            title={tabSheetLabels.toolbarTitle}
            className="inline-flex h-7 items-center gap-1 rounded-hs-control border border-hs-border bg-hs-bg px-2.5 text-[11px] text-hs-sub hover:border-amber-400/60 hover:text-hs-warn transition active:scale-95 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3 w-3 text-hs-warn" />
            <span>{tabSheetLabels.toolbarBtn}</span>
            {!isPro && <ProBadge />}
          </button>
        )}

        <button
          type="button"
          onClick={onTogglePracticeSettings}
          title="展开/收起跟吹辅助设置（BPM、移调、导入/编谱/分享、卡点等）"
          className={`inline-flex h-7 items-center gap-1 rounded-hs-control border px-2.5 text-[11px] transition active:scale-95 ${
            showPracticeSettings
              ? 'border-sky-500/40 bg-hs-accent-soft text-hs-accent'
              : 'border-hs-border bg-hs-bg text-hs-sub hover:border-sky-400'
          }`}
        >
          <SlidersHorizontal className="h-3 w-3" />
          <span>设置与曲谱</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheaterMode}
          title={theaterMode ? '退出全屏沉浸模式' : '进入全屏沉浸跟吹模式'}
          className="inline-flex h-7 items-center gap-1 rounded-hs-control border border-hs-border bg-hs-bg px-2 text-[11px] text-hs-sub hover:border-sky-400 hover:text-hs-accent active:scale-95 transition"
        >
          {theaterMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          <span>{theaterMode ? '退出沉浸' : '沉浸'}</span>
        </button>
      </div>
    </div>
  );
};
