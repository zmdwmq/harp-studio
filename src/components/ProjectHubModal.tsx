import React from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  FileDown,
  FolderOpen,
  FolderSync,
  HardDrive,
  Library,
  Music,
  PackageOpen,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Share2,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { ProjectHubConfig, SongProjectSummary } from '../adapters/projectHubStorage';
import type { SongMasteryLevel } from '../core/projectSerializer';
import { getLatestSongTechniqueEntry, type TechniqueHistoryEntry } from '../core/techniqueHistory';
import {
  buildProjectHubCatalogJson,
  loadFavoriteProjectIds,
  sortHubProjects,
  summarizeProjectHub,
  toggleFavoriteProjectId,
  type ProjectHubSortKey,
} from '../core/projectHubPrefs';

interface ProjectHubModalProps {
  open: boolean;
  onClose: () => void;
  config: ProjectHubConfig | null;
  projects: SongProjectSummary[];
  activeProjectId: string | null;
  isLoading: boolean;
  isBusy: boolean;
  canSaveCurrent: boolean;
  defaultTitle: string;
  hasCurrentScore: boolean;
  elderMode?: boolean;
  techniqueHistory?: TechniqueHistoryEntry[];
  onRefresh: () => void;
  onPickDir: () => void;
  onResetDefaultDir: () => void;
  onOpenDir: () => void;
  onSaveCurrentSong: (opts: {
    id?: string;
    title: string;
    artist: string;
    tags: string[];
    mastery: SongMasteryLevel;
    includeScore: boolean;
  }) => void;
  onOpenSong: (id: string) => void;
  onDeleteSong: (id: string) => void;
  onCycleMastery: (id: string, next: SongMasteryLevel) => void;
  onExportHarpPack: (
    mode: 'light' | 'full',
    title: string,
    artist: string,
    tags: string[]
  ) => void;
  onImportHarpPack: () => void;
}

const MASTERY_META: Record<
  SongMasteryLevel,
  { label: string; badgeCls: string; next: SongMasteryLevel }
> = {
  learning: {
    label: '学习中',
    badgeCls: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
    next: 'practicing',
  },
  practicing: {
    label: '熟练中',
    badgeCls: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    next: 'mastered',
  },
  mastered: {
    label: '已掌握',
    badgeCls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    next: 'learning',
  },
};

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export const ProjectHubModal: React.FC<ProjectHubModalProps> = ({
  open,
  onClose,
  config,
  projects,
  activeProjectId,
  isLoading,
  isBusy,
  canSaveCurrent,
  defaultTitle,
  hasCurrentScore,
  elderMode = false,
  techniqueHistory = [],
  onRefresh,
  onPickDir,
  onResetDefaultDir,
  onOpenDir,
  onSaveCurrentSong,
  onOpenSong,
  onDeleteSong,
  onCycleMastery,
  onExportHarpPack,
  onImportHarpPack,
}) => {
  const activeItem = React.useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  );

  const [title, setTitle] = React.useState(defaultTitle);
  const [artist, setArtist] = React.useState('');
  const [tagsText, setTagsText] = React.useState('');
  const [mastery, setMastery] = React.useState<SongMasteryLevel>('learning');
  const [includeScore, setIncludeScore] = React.useState(true);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [keyFilter, setKeyFilter] = React.useState<string>('all');
  const [masteryFilter, setMasteryFilter] = React.useState<'all' | SongMasteryLevel>('all');
  const [favoriteIds, setFavoriteIds] = React.useState<string[]>(() => loadFavoriteProjectIds());
  const [onlyFavorites, setOnlyFavorites] = React.useState(false);
  const [sortKey, setSortKey] = React.useState<ProjectHubSortKey>('updated_desc');

  const hubSummary = React.useMemo(
    () => summarizeProjectHub(projects, favoriteIds),
    [projects, favoriteIds]
  );

  const handleToggleFavorite = (id: string) => {
    setFavoriteIds((prev) => toggleFavoriteProjectId(id, prev));
  };

  const handleExportCatalogBackup = () => {
    const json = buildProjectHubCatalogJson(projects, favoriteIds, techniqueHistory);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `HarpStudio_Catalog_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  React.useEffect(() => {
    if (!open) return;
    if (activeItem) {
      setTitle(activeItem.title);
      setArtist(activeItem.artist);
      setTagsText(activeItem.tags.join(', '));
      setMastery(activeItem.mastery);
    } else {
      setTitle(defaultTitle);
    }
  }, [open, activeItem, defaultTitle]);

  const parsedTags = React.useMemo(
    () =>
      tagsText
        .split(/[,，\s]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    [tagsText]
  );

  const availableKeys = React.useMemo(() => {
    const set = new Set<string>();
    for (const p of projects) {
      if (p.harmonicaKey) set.add(p.harmonicaKey);
    }
    return Array.from(set).sort();
  }, [projects]);

  const filteredProjects = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const favSet = new Set(favoriteIds);
    const filtered = projects.filter((p) => {
      if (onlyFavorites && !favSet.has(p.id)) return false;
      if (keyFilter !== 'all' && p.harmonicaKey !== keyFilter) return false;
      if (masteryFilter !== 'all' && p.mastery !== masteryFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.artist.toLowerCase().includes(q) ||
        p.harmonicaKey.toLowerCase().includes(q) ||
        p.tags.some((tg) => tg.toLowerCase().includes(q))
      );
    });
    return sortHubProjects(filtered, sortKey, favoriteIds, techniqueHistory);
  }, [projects, searchQuery, keyFilter, masteryFilter, onlyFavorites, favoriteIds, sortKey, techniqueHistory]);

  const hasActiveFilter = Boolean(
    searchQuery.trim() || keyFilter !== 'all' || masteryFilter !== 'all' || onlyFavorites
  );

  const resetFilters = () => {
    setSearchQuery('');
    setKeyFilter('all');
    setMasteryFilter('all');
    setOnlyFavorites(false);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#283042] bg-[#141821] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶栏 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#283042] bg-[#0c0e14] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/40">
              <Library className="h-4 w-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className={`${elderMode ? 'text-base' : 'text-sm'} font-bold text-slate-100`}>
                  {elderMode ? '我的曲目库' : '曲目与项目中心 · 一首歌一个工作区'}
                </h2>
                <span className={`rounded-full bg-sky-500/20 px-2 py-0.5 font-mono ${elderMode ? 'text-xs' : 'text-[10px]'} font-semibold text-sky-300`}>
                  {elderMode
                    ? `${projects.length} 首曲目`
                    : `${hubSummary.totalCount} 首 · 已掌握 ${hubSummary.masteredCount} · ${formatFileSize(hubSummary.totalBytes)}`}
                </span>
              </div>
              <p className={`${elderMode ? 'text-xs' : 'text-[11px]'} text-slate-400`}>
                {elderMode
                  ? '保存喜欢的曲子、录音和简谱，随时点开接着吹'
                  : '集中归档伴奏、多轨录音、AB 段落、混音预设与关联简谱，并支持 `.harppack` 分享包互通'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!elderMode && (
              <button
                type="button"
                disabled={isBusy}
                onClick={onImportHarpPack}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40 transition"
              >
                <PackageOpen className="h-3.5 w-3.5" />
                导入 .harppack
              </button>
            )}
            <button
              type="button"
              disabled={isLoading || isBusy}
              onClick={onRefresh}
              title="从磁盘重新扫描并同步曲目目录"
              className={`inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#141821] text-slate-300 hover:border-sky-400 disabled:opacity-40 transition ${
                elderMode ? 'px-3 py-1.5 text-sm font-semibold' : 'px-2.5 py-1 text-xs'
              }`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              刷新扫描
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-slate-100 transition ${
                elderMode ? 'inline-flex items-center gap-1 border border-[#283042] px-3 py-1.5 text-sm font-semibold text-slate-200' : 'p-1'
              }`}
            >
              <X className="h-4 w-4" />
              {elderMode && <span>关闭</span>}
            </button>
          </div>
        </div>

        {/* 主体内容 */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* 存储路径与 Windows 文档安全提示条 */}
          {!elderMode && (
          <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <HardDrive className="h-4 w-4 shrink-0 text-sky-400" />
                <span className="shrink-0 text-slate-400">当前曲目库目录：</span>
                <code className="truncate rounded bg-[#141821] px-2 py-0.5 font-mono text-[11px] text-slate-200">
                  {config?.rootDir ?? '加载中...'}
                </code>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenDir}
                  title="打开曲目文件夹（可直接复制 .harpproj 备份）"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#141821] px-2 py-1 text-[11px] text-slate-300 hover:border-sky-400 transition"
                >
                  <FolderOpen className="h-3 w-3" />
                  打开文件夹
                </button>
                <button
                  type="button"
                  disabled={projects.length === 0}
                  onClick={handleExportCatalogBackup}
                  title="导出全部曲目清单、标签、收藏与技巧练习进度为 .json 备份"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#141821] px-2 py-1 text-[11px] text-emerald-300 hover:border-emerald-400 disabled:opacity-40 transition"
                >
                  <FileDown className="h-3 w-3" />
                  导出清单备份
                </button>
                <button
                  type="button"
                  onClick={onPickDir}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#141821] px-2 py-1 text-[11px] text-slate-300 hover:border-sky-400 transition"
                >
                  <FolderSync className="h-3 w-3" />
                  更改目录
                </button>
                {config?.isCustomDir && (
                  <button
                    type="button"
                    onClick={onResetDefaultDir}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#141821] px-2 py-1 text-[11px] text-amber-300 hover:border-amber-400 transition"
                  >
                    <RotateCcw className="h-3 w-3" />
                    恢复文档默认
                  </button>
                )}
              </div>
            </div>
            {config?.usingFallback && config.fallbackReason && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>{config.fallbackReason}</span>
              </div>
            )}
          </div>
          )}

          {/* 保存当前工作区 & 分享导出卡片 */}
          <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`inline-flex items-center gap-1.5 ${elderMode ? 'text-sm' : 'text-xs'} font-semibold text-slate-200`}>
                <Save className="h-3.5 w-3.5 text-sky-400" />
                {elderMode ? '保存当前曲目与录音' : '保存当前工作区 / 打包 `.harppack` 分享'}
              </span>
              {activeItem && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  正在编辑：{activeItem.title}
                </span>
              )}
            </div>

            <div className={`grid grid-cols-1 gap-2 ${elderMode ? '' : 'sm:grid-cols-3'}`}>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="曲目名称（如：送别）"
                className={`rounded-lg border border-[#283042] bg-[#141821] px-3 text-slate-100 outline-none focus:border-sky-400 ${
                  elderMode ? 'py-2.5 text-sm font-medium' : 'py-1.5 text-xs'
                }`}
              />
              {!elderMode && (
                <>
                  <input
                    type="text"
                    value={artist}
                    onChange={(e) => setArtist(e.target.value)}
                    placeholder="原唱 / 谱面出处（可选）"
                    className="rounded-lg border border-[#283042] bg-[#141821] px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-400"
                  />
                  <input
                    type="text"
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="标签（逗号分隔，如：民谣, 压音）"
                    className="rounded-lg border border-[#283042] bg-[#141821] px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-400"
                  />
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className={`flex flex-wrap items-center gap-2 ${elderMode ? 'text-sm' : 'text-[11px]'}`}>
                <span className="text-slate-400">掌握度：</span>
                {(['learning', 'practicing', 'mastered'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setMastery(lvl)}
                    className={`rounded-md border font-semibold transition ${
                      elderMode ? 'px-3 py-1.5 text-sm' : 'px-2 py-0.5 text-[11px]'
                    } ${
                      mastery === lvl
                        ? MASTERY_META[lvl].badgeCls
                        : 'border-[#283042] bg-[#141821] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {MASTERY_META[lvl].label}
                  </button>
                ))}
                {!elderMode && hasCurrentScore && (
                  <label className="ml-2 inline-flex cursor-pointer items-center gap-1 text-slate-300">
                    <input
                      type="checkbox"
                      checked={includeScore}
                      onChange={(e) => setIncludeScore(e.target.checked)}
                      className="rounded border-[#283042] bg-[#141821] accent-sky-500"
                    />
                    同时关联当前简谱
                  </label>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={!canSaveCurrent || isBusy}
                  onClick={() =>
                    onSaveCurrentSong({
                      id: activeProjectId ?? undefined,
                      title,
                      artist,
                      tags: parsedTags,
                      mastery,
                      includeScore,
                    })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg bg-sky-500 font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-40 transition ${
                    elderMode ? 'px-4 py-2.5 text-sm font-bold' : 'px-3 py-1.5 text-xs'
                  }`}
                >
                  <Save className={elderMode ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
                  {activeProjectId ? '更新当前曲目' : elderMode ? '保存当前曲目' : '保存到曲目中心'}
                </button>
                {activeProjectId && (
                  <button
                    type="button"
                    disabled={!canSaveCurrent || isBusy}
                    onClick={() =>
                      onSaveCurrentSong({
                        title,
                        artist,
                        tags: parsedTags,
                        mastery,
                        includeScore,
                      })
                    }
                    className={`inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#141821] text-slate-200 hover:border-sky-400 disabled:opacity-40 transition ${
                      elderMode ? 'px-3.5 py-2.5 text-sm' : 'px-2.5 py-1.5 text-xs'
                    }`}
                  >
                    另存为新曲目
                  </button>
                )}
                {!elderMode && (
                  <>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onExportHarpPack('light', title, artist, parsedTags)}
                      title="仅含简谱、AB段落标记与预设（体积仅数 KB，适合微信直接分享）"
                      className="inline-flex items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/15 px-2.5 py-1.5 text-xs font-semibold text-violet-300 hover:bg-violet-500/25 disabled:opacity-40 transition"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      导出轻量 .harppack
                    </button>
                    <button
                      type="button"
                      disabled={!canSaveCurrent || isBusy}
                      onClick={() => onExportHarpPack('full', title, artist, parsedTags)}
                      title="包含伴奏与示范音轨 WAV，对方导入后可直接跟吹开练"
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 disabled:opacity-40 transition"
                    >
                      导出完整 .harppack
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* 检索与筛选栏 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索曲名、歌手、调性或标签..."
                className="w-full rounded-lg border border-[#283042] bg-[#0c0e14] pl-8 pr-3 py-1.5 text-xs text-slate-200 outline-none focus:border-sky-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => setOnlyFavorites((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 transition ${
                  onlyFavorites
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-[#283042] bg-[#0c0e14] text-slate-400 hover:text-slate-200'
                }`}
              >
                <Star className={`h-3 w-3 ${onlyFavorites ? 'fill-amber-300 text-amber-300' : ''}`} />
                <span>只看收藏{hubSummary.favoriteCount > 0 ? ` (${hubSummary.favoriteCount})` : ''}</span>
              </button>

              {!elderMode && (
                <label className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#0c0e14] px-2 py-1 text-xs text-slate-300">
                  <ArrowUpDown className="h-3 w-3 text-slate-400" />
                  <select
                    aria-label="曲目排序方式"
                    value={sortKey}
                    onChange={(e) => setSortKey(e.target.value as ProjectHubSortKey)}
                    className="bg-transparent text-xs text-slate-200 outline-none"
                  >
                    <option value="updated_desc" className="bg-[#141821]">最近修改</option>
                    <option value="title_asc" className="bg-[#141821]">曲名排序</option>
                    <option value="key_asc" className="bg-[#141821]">按调性</option>
                    <option value="score_desc" className="bg-[#141821]">技巧评分最高</option>
                  </select>
                </label>
              )}

              <select
                value={keyFilter}
                onChange={(e) => setKeyFilter(e.target.value)}
                className="rounded-lg border border-[#283042] bg-[#0c0e14] px-2 py-1 text-xs text-slate-200"
              >
                <option value="all">全部调性</option>
                {availableKeys.map((k) => (
                  <option key={k} value={k}>
                    {k} 调
                  </option>
                ))}
              </select>

              {(['all', 'learning', 'practicing', 'mastered'] as const).map((mf) => (
                <button
                  key={mf}
                  type="button"
                  onClick={() => setMasteryFilter(mf)}
                  className={`rounded-lg border px-2.5 py-1 transition ${
                    masteryFilter === mf
                      ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                      : 'border-[#283042] bg-[#0c0e14] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mf === 'all' ? '全部' : MASTERY_META[mf].label}
                </button>
              ))}
            </div>
          </div>

          {/* 曲目列表 */}
          {filteredProjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#283042] bg-[#0c0e14] py-8 px-4 text-center space-y-2">
              <Music className="mx-auto h-6 w-6 text-slate-600" />
              <p className={`${elderMode ? 'text-sm' : 'text-xs'} font-medium text-slate-300`}>
                {projects.length === 0
                  ? '曲目中心暂无归档工程'
                  : '没有符合筛选条件的曲目'}
              </p>
              <p className="text-[11px] text-slate-500">
                {projects.length === 0
                  ? '加载伴奏、录制干声或离线转简谱后，点击上方「保存到曲目中心」，即可按歌曲归档全部工程与关联简谱；也可直接把 `.harpproj` 文件放入文档曲目目录后点击「刷新扫描」。'
                  : '可尝试清空搜索词或重置调性/收藏筛选条件，也可直接点右上方「刷新扫描」同步磁盘目录。'}
              </p>
              {hasActiveFilter && projects.length > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 transition"
                >
                  清空筛选条件
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {filteredProjects.map((item) => {
                const mMeta = MASTERY_META[item.mastery] ?? MASTERY_META.learning;
                const isActive = item.id === activeProjectId;
                const isFav = favoriteIds.includes(item.id);
                const latestCoach = getLatestSongTechniqueEntry(
                  techniqueHistory,
                  item.id,
                  item.title
                );
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between gap-2 rounded-xl border p-3 transition ${
                      isActive
                        ? 'border-sky-400/60 bg-sky-500/10'
                        : 'border-[#283042] bg-[#0c0e14] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className={`min-w-0 truncate ${elderMode ? 'text-base' : 'text-sm'} font-bold text-slate-100`}>
                            {item.title}
                          </h3>
                          {item.artist && (
                            <span className="max-w-[120px] truncate text-[11px] text-slate-400">
                              · {item.artist}
                            </span>
                          )}
                          {item.discoveredFromDisk && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                              磁盘发现
                            </span>
                          )}
                        </div>
                        <div className={`mt-1 flex flex-wrap items-center gap-1.5 font-mono ${elderMode ? 'text-xs' : 'text-[10px]'} text-slate-400`}>
                          <span className="rounded bg-[#141821] px-1.5 py-0.5 text-sky-300">
                            {item.harmonicaKey}调 · {item.harmonicaType}
                          </span>
                          <span>{Math.round(item.bpm)} BPM</span>
                          <span>{item.trackCount} 轨</span>
                          {item.hasBacking && (
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                              含伴奏
                            </span>
                          )}
                          {item.hasScore && (
                            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">
                              含简谱
                            </span>
                          )}
                          {latestCoach && (
                            <span
                              title={`最近技巧教练诊断 (${latestCoach.timestamp.slice(0, 10)})：颤音 ${latestCoach.vibratoScore} · 压音 ${latestCoach.hasBend ? latestCoach.bendScore : '—'} · 吐音 ${latestCoach.articulationScore}`}
                              className="rounded border border-amber-500/35 bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-300"
                            >
                              技巧 {latestCoach.grade} · {latestCoach.overallScore}分
                            </span>
                          )}
                          {!elderMode && <span>{formatFileSize(item.fileBytes)}</span>}
                        </div>
                        {!elderMode && item.tags.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {item.tags.map((tg) => (
                              <span
                                key={tg}
                                className="rounded bg-[#141821] px-1.5 py-0.5 text-[10px] text-slate-400"
                              >
                                #{tg}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(item.id)}
                          title={isFav ? '取消收藏置顶' : '收藏并置顶该曲目'}
                          className={`rounded-md border p-1 transition ${
                            isFav
                              ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                              : 'border-[#283042] bg-[#141821] text-slate-500 hover:text-amber-300'
                          }`}
                        >
                          <Star className={`h-3 w-3 ${isFav ? 'fill-amber-300' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onCycleMastery(item.id, mMeta.next)}
                          title="点击切换练习掌握度"
                          className={`shrink-0 rounded-md border font-semibold transition ${
                            elderMode ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[10px]'
                          } ${mMeta.badgeCls}`}
                        >
                          {mMeta.label}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
                      <span className={`font-mono ${elderMode ? 'text-xs' : 'text-[10px]'} text-slate-500`}>
                        更新于 {item.updatedAt.slice(0, 10)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onOpenSong(item.id)}
                          className={`inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 transition ${
                            elderMode ? 'px-3.5 py-2 text-sm' : 'px-2.5 py-1 text-[11px]'
                          }`}
                        >
                          {elderMode ? '打开这首歌' : '打开工作区'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onDeleteSong(item.id)}
                          title="从磁盘与曲目中心删除"
                          className={`rounded-lg border border-[#283042] bg-[#141821] text-slate-400 hover:border-rose-500/40 hover:text-rose-400 disabled:opacity-40 transition ${
                            elderMode ? 'p-2' : 'p-1.5'
                          }`}
                        >
                          <Trash2 className={elderMode ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
