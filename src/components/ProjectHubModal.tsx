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
import { Button, Card, EmptyState, Modal, Pill } from './ui';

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
    badgeCls: 'border-sky-500/40 bg-hs-accent-soft text-hs-accent',
    next: 'practicing',
  },
  practicing: {
    label: '熟练中',
    badgeCls: 'border-amber-500/40 bg-hs-warn-soft text-hs-warn-fg',
    next: 'mastered',
  },
  mastered: {
    label: '已掌握',
    badgeCls: 'border-emerald-500/40 bg-hs-good-soft text-hs-good-fg',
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

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      className="max-h-[90vh]"
      icon={
        <span className="flex h-8 w-8 items-center justify-center rounded-hs-card bg-sky-500/20 text-hs-accent ring-1 ring-sky-400/40">
          <Library className="h-4 w-4" />
        </span>
      }
      title={
        <span className="inline-flex flex-wrap items-center gap-2">
          <span className="text-hs-md">
            曲目与项目中心 · 一首歌一个工作区
          </span>
          <Pill variant="accent" size="2xs" mono>
            {`${hubSummary.totalCount} 首 · 已掌握 ${hubSummary.masteredCount} · ${formatFileSize(hubSummary.totalBytes)}`}
          </Pill>
        </span>
      }
      subtitle="集中归档伴奏、多轨录音、AB 段落、混音预设与关联简谱，并支持 `.harppack` 分享包互通"
      headerExtra={
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="success"
            disabled={isBusy}
            onClick={onImportHarpPack}
            leftIcon={<PackageOpen className="h-3.5 w-3.5" />}
            className="font-semibold"
          >
            导入 .harppack
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={isLoading || isBusy}
            onClick={onRefresh}
            title="从磁盘重新扫描并同步曲目目录"
            leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />}
          >
            刷新扫描
          </Button>
        </div>
      }
      bodyClassName="space-y-4"
    >
      {/* 存储路径与 Windows 文档安全提示条 */}
      <Card variant="inset" padding="sm" className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-hs-sm">
          <div className="flex min-w-0 items-center gap-2">
            <HardDrive className="h-4 w-4 shrink-0 text-sky-400" />
            <span className="shrink-0 text-hs-muted">当前曲目库目录：</span>
            <code className="truncate rounded-hs-control bg-hs-panel px-2 py-0.5 font-mono text-hs-xs text-hs-text">
              {config?.rootDir ?? '加载中...'}
            </code>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="xs"
              variant="secondary"
              onClick={onOpenDir}
              title="打开曲目文件夹（可直接复制 .harpproj 备份）"
              leftIcon={<FolderOpen className="h-3 w-3" />}
              className="py-1 text-hs-xs"
            >
              打开文件夹
            </Button>
            <Button
              type="button"
              size="xs"
              variant="secondary"
              disabled={projects.length === 0}
              onClick={handleExportCatalogBackup}
              title="导出全部曲目清单、标签、收藏与技巧练习进度为 .json 备份"
              leftIcon={<FileDown className="h-3 w-3" />}
              className="py-1 text-hs-xs text-hs-good-fg hover:border-emerald-400"
            >
              导出清单备份
            </Button>
            <Button
              type="button"
              size="xs"
              variant="secondary"
              onClick={onPickDir}
              leftIcon={<FolderSync className="h-3 w-3" />}
              className="py-1 text-hs-xs"
            >
              更改目录
            </Button>
            {config?.isCustomDir && (
              <Button
                type="button"
                size="xs"
                variant="secondary"
                onClick={onResetDefaultDir}
                leftIcon={<RotateCcw className="h-3 w-3" />}
                className="py-1 text-hs-xs text-hs-warn-fg hover:border-amber-400"
              >
                恢复文档默认
              </Button>
            )}
          </div>
        </div>
        {config?.usingFallback && config.fallbackReason && (
          <div className="flex items-start gap-2 rounded-hs-control border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-hs-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>{config.fallbackReason}</span>
          </div>
        )}
      </Card>

      {/* 保存当前工作区 & 分享导出卡片 */}
      <Card variant="inset" padding="sm" className="p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-hs-sm font-semibold text-hs-text">
            <Save className="h-3.5 w-3.5 text-sky-400" />
            保存当前工作区 / 打包 `.harppack` 分享
          </span>
          {activeItem && (
            <Pill variant="success" size="2xs">
              <CheckCircle2 className="h-3 w-3" />
              正在编辑：{activeItem.title}
            </Pill>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="曲目名称（如：送别）"
            className="rounded-hs-control border border-hs-border bg-hs-panel px-3 py-1.5 text-hs-sm text-hs-text outline-none focus:border-sky-400"
          />
          <input
            type="text"
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
            placeholder="原唱 / 谱面出处（可选）"
            className="rounded-hs-control border border-hs-border bg-hs-panel px-2.5 py-1.5 text-hs-sm text-hs-text outline-none focus:border-sky-400"
          />
          <input
            type="text"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="标签（逗号分隔，如：民谣, 压音）"
            className="rounded-hs-control border border-hs-border bg-hs-panel px-2.5 py-1.5 text-hs-sm text-hs-text outline-none focus:border-sky-400"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-hs-xs">
            <span className="text-hs-muted">掌握度：</span>
            {(['learning', 'practicing', 'mastered'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setMastery(lvl)}
                className={`rounded-hs-control border px-2 py-0.5 text-hs-xs font-semibold transition duration-hs-fast ${
                  mastery === lvl
                    ? MASTERY_META[lvl].badgeCls
                    : 'border-hs-border bg-hs-panel text-hs-muted hover:text-hs-text'
                }`}
              >
                {MASTERY_META[lvl].label}
              </button>
            ))}
            {hasCurrentScore && (
              <label className="ml-2 inline-flex cursor-pointer items-center gap-1 text-hs-sub">
                <input
                  type="checkbox"
                  checked={includeScore}
                  onChange={(e) => setIncludeScore(e.target.checked)}
                  className="rounded border-hs-border bg-hs-panel accent-sky-500"
                />
                同时关联当前简谱
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="primary"
              size="md"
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
              leftIcon={<Save className="h-3.5 w-3.5" />}
            >
              {activeProjectId ? '更新当前曲目' : '保存到曲目中心'}
            </Button>
            {activeProjectId && (
              <Button
                type="button"
                variant="secondary"
                size="md"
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
              >
                另存为新曲目
              </Button>
            )}
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onExportHarpPack('light', title, artist, parsedTags)}
              title="仅含简谱、AB段落标记与预设（体积仅数 KB，适合微信直接分享）"
              className="inline-flex items-center gap-1 rounded-hs-control border border-violet-500/40 bg-violet-500/15 px-2.5 py-1.5 text-hs-sm font-semibold text-violet-300 hover:bg-violet-500/25 disabled:opacity-40 transition duration-hs-fast"
            >
              <Share2 className="h-3.5 w-3.5" />
              导出轻量 .harppack
            </button>
            <Button
              type="button"
              variant="warning"
              size="md"
              disabled={!canSaveCurrent || isBusy}
              onClick={() => onExportHarpPack('full', title, artist, parsedTags)}
              title="包含伴奏与示范音轨 WAV，对方导入后可直接跟吹开练"
              className="font-semibold"
            >
              导出完整 .harppack
            </Button>
          </div>
        </div>
      </Card>

      {/* 检索与筛选栏 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-hs-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索曲名、歌手、调性或标签..."
            className="w-full rounded-hs-control border border-hs-border bg-hs-bg pl-8 pr-3 py-1.5 text-hs-sm text-hs-text outline-none focus:border-sky-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-hs-xs">
          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-hs-control border px-2.5 py-1 transition duration-hs-fast ${
              onlyFavorites
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                : 'border-hs-border bg-hs-bg text-hs-muted hover:text-hs-text'
            }`}
          >
            <Star className={`h-3 w-3 ${onlyFavorites ? 'fill-amber-300 text-hs-warn-fg' : ''}`} />
            <span>只看收藏{hubSummary.favoriteCount > 0 ? ` (${hubSummary.favoriteCount})` : ''}</span>
          </button>

          <label className="inline-flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-bg px-2 py-1 text-hs-sm text-hs-sub">
            <ArrowUpDown className="h-3 w-3 text-hs-muted" />
            <select
              aria-label="曲目排序方式"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as ProjectHubSortKey)}
              className="bg-transparent text-hs-sm text-hs-text outline-none"
            >
              <option value="updated_desc" className="bg-hs-panel">最近修改</option>
              <option value="title_asc" className="bg-hs-panel">曲名排序</option>
              <option value="key_asc" className="bg-hs-panel">按调性</option>
              <option value="score_desc" className="bg-hs-panel">技巧评分最高</option>
            </select>
          </label>

          <select
            value={keyFilter}
            onChange={(e) => setKeyFilter(e.target.value)}
            className="rounded-hs-control border border-hs-border bg-hs-bg px-2 py-1 text-hs-sm text-hs-text"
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
              className={`rounded-hs-control border px-2.5 py-1 transition duration-hs-fast ${
                masteryFilter === mf
                  ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                  : 'border-hs-border bg-hs-bg text-hs-muted hover:text-hs-text'
              }`}
            >
              {mf === 'all' ? '全部' : MASTERY_META[mf].label}
            </button>
          ))}
        </div>
      </div>

      {/* 曲目列表 */}
      {filteredProjects.length === 0 ? (
        <EmptyState
          icon={<Music className="h-4 w-4" />}
          title={projects.length === 0 ? '曲目中心暂无归档工程' : '没有符合筛选条件的曲目'}
          description={
            projects.length === 0
              ? '加载伴奏、录制干声或离线转简谱后，点击上方「保存到曲目中心」，即可按歌曲归档全部工程与关联简谱；也可直接把 `.harpproj` 文件放入文档曲目目录后点击「刷新扫描」。'
              : '可尝试清空搜索词或重置调性/收藏筛选条件，也可直接点右上方「刷新扫描」同步磁盘目录。'
          }
          action={
            hasActiveFilter && projects.length > 0 ? (
              <Button type="button" size="sm" variant="accent-soft" onClick={resetFilters}>
                清空筛选条件
              </Button>
            ) : undefined
          }
        />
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
              <Card
                key={item.id}
                variant="inset"
                padding="sm"
                active={isActive}
                className="flex flex-col justify-between gap-2 transition duration-hs-fast hover:border-hs-border-strong"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="min-w-0 truncate text-hs-md font-bold text-hs-text">
                        {item.title}
                      </h3>
                      {item.artist && (
                        <span className="max-w-[120px] truncate text-hs-xs text-hs-muted">
                          · {item.artist}
                        </span>
                      )}
                      {item.discoveredFromDisk && (
                        <span className="rounded bg-hs-warn-soft px-1.5 py-0.5 text-hs-2xs text-hs-warn-fg">
                          磁盘发现
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-hs-2xs text-hs-muted">
                      <span className="rounded bg-hs-panel px-1.5 py-0.5 text-hs-accent">
                        {item.harmonicaKey}调 · {item.harmonicaType}
                      </span>
                      <span>{Math.round(item.bpm)} BPM</span>
                      <span>{item.trackCount} 轨</span>
                      {item.hasBacking && (
                        <span className="rounded bg-hs-surface-3 border border-hs-border px-1.5 py-0.5 text-hs-sub">
                          含伴奏
                        </span>
                      )}
                      {item.hasScore && (
                        <span className="rounded bg-hs-good-soft px-1.5 py-0.5 text-hs-good-fg">
                          含简谱
                        </span>
                      )}
                      {latestCoach && (
                        <span
                          title={`最近技巧教练诊断 (${latestCoach.timestamp.slice(0, 10)})：颤音 ${latestCoach.vibratoScore} · 压音 ${latestCoach.hasBend ? latestCoach.bendScore : '—'} · 吐音 ${latestCoach.articulationScore}`}
                          className="rounded border border-amber-500/35 bg-hs-warn-soft px-1.5 py-0.5 font-semibold text-hs-warn-fg"
                        >
                          技巧 {latestCoach.grade} · {latestCoach.overallScore}分
                        </span>
                      )}
                      <span>{formatFileSize(item.fileBytes)}</span>
                    </div>
                    {item.tags.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {item.tags.map((tg) => (
                          <span
                            key={tg}
                            className="rounded bg-hs-panel px-1.5 py-0.5 text-hs-2xs text-hs-muted"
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
                      className={`rounded-hs-control border p-1 transition duration-hs-fast ${
                        isFav
                          ? 'border-amber-400/50 bg-hs-warn-soft text-hs-warn-fg'
                          : 'border-hs-border bg-hs-panel text-hs-muted hover:text-hs-warn-fg'
                      }`}
                    >
                      <Star className={`h-3 w-3 ${isFav ? 'fill-amber-300' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onCycleMastery(item.id, mMeta.next)}
                      title="点击切换练习掌握度"
                      className={`shrink-0 rounded-hs-control border px-2 py-0.5 text-hs-2xs font-semibold transition duration-hs-fast ${mMeta.badgeCls}`}
                    >
                      {mMeta.label}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-hs-border pt-2">
                  <span className="font-mono text-hs-2xs text-hs-muted">
                    更新于 {item.updatedAt.slice(0, 10)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="accent-soft"
                      size="xs"
                      disabled={isBusy}
                      onClick={() => onOpenSong(item.id)}
                      className="py-1 text-hs-xs font-semibold"
                    >
                      打开工作区
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      disabled={isBusy}
                      onClick={() => onDeleteSong(item.id)}
                      title="从磁盘与曲目中心删除"
                      className="p-1.5 hover:border-rose-500/40 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </Modal>
  );
};
