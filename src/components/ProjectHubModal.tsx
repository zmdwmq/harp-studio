import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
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
  Trash2,
  X,
} from 'lucide-react';
import type { ProjectHubConfig, SongProjectSummary } from '../adapters/projectHubStorage';
import type { SongMasteryLevel } from '../core/projectSerializer';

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
    return projects.filter((p) => {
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
  }, [projects, searchQuery, keyFilter, masteryFilter]);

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
                <h2 className="text-sm font-bold text-slate-100">
                  曲目与项目中心 · 一首歌一个工作区
                </h2>
                <span className="rounded-full bg-sky-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                  {projects.length} 首曲目
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                集中归档伴奏、多轨录音、AB 段落、混音预设与关联简谱，并支持 `.harppack` 分享包互通
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={onImportHarpPack}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40 transition"
            >
              <PackageOpen className="h-3.5 w-3.5" />
              导入 .harppack
            </button>
            <button
              type="button"
              disabled={isLoading || isBusy}
              onClick={onRefresh}
              title="从磁盘重新扫描并同步曲目目录"
              className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#141821] px-2.5 py-1 text-xs text-slate-300 hover:border-sky-400 disabled:opacity-40 transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              刷新扫描
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/[0.06] hover:text-slate-100 transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 主体内容 */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* 存储路径与 Windows 文档安全提示条 */}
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
                  className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#141821] px-2 py-1 text-[11px] text-slate-300 hover:border-sky-400 transition"
                >
                  <FolderOpen className="h-3 w-3" />
                  打开文件夹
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

          {/* 保存当前工作区 & 分享导出卡片 */}
          <div className="rounded-xl border border-[#283042] bg-[#0c0e14] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Save className="h-3.5 w-3.5 text-sky-400" />
                保存当前工作区 / 打包 `.harppack` 分享
              </span>
              {activeItem && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  正在编辑：{activeItem.title}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="曲目名称（如：送别）"
                className="rounded-lg border border-[#283042] bg-[#141821] px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-400"
              />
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
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="text-slate-400">掌握度：</span>
                {(['learning', 'practicing', 'mastered'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setMastery(lvl)}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold transition ${
                      mastery === lvl
                        ? MASTERY_META[lvl].badgeCls
                        : 'border-[#283042] bg-[#141821] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {MASTERY_META[lvl].label}
                  </button>
                ))}
                {hasCurrentScore && (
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
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-40 transition"
                >
                  <Save className="h-3.5 w-3.5" />
                  {activeProjectId ? '更新当前曲目' : '保存到曲目中心'}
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
                    className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#141821] px-2.5 py-1.5 text-xs text-slate-200 hover:border-sky-400 disabled:opacity-40 transition"
                  >
                    另存为新曲目
                  </button>
                )}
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
            <div className="rounded-xl border border-dashed border-[#283042] bg-[#0c0e14] py-8 px-4 text-center space-y-1.5">
              <Music className="mx-auto h-6 w-6 text-slate-600" />
              <p className="text-xs font-medium text-slate-300">
                {projects.length === 0
                  ? '曲目中心暂无归档工程'
                  : '没有符合筛选条件的曲目'}
              </p>
              <p className="text-[11px] text-slate-500">
                加载伴奏或录制干声后，点击上方「保存到曲目中心」，即可按歌曲归档全部工程与关联简谱；也可直接把 `.harpproj` 文件放入文档曲目目录后点击「刷新扫描」。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {filteredProjects.map((item) => {
                const mMeta = MASTERY_META[item.mastery] ?? MASTERY_META.learning;
                const isActive = item.id === activeProjectId;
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
                          <h3 className="truncate text-sm font-bold text-slate-100">
                            {item.title}
                          </h3>
                          {item.artist && (
                            <span className="text-[11px] text-slate-400">· {item.artist}</span>
                          )}
                          {item.discoveredFromDisk && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                              磁盘发现
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-slate-400">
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
                          <span>{formatFileSize(item.fileBytes)}</span>
                        </div>
                        {item.tags.length > 0 && (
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

                      <button
                        type="button"
                        onClick={() => onCycleMastery(item.id, mMeta.next)}
                        title="点击切换练习掌握度"
                        className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${mMeta.badgeCls}`}
                      >
                        {mMeta.label}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
                      <span className="font-mono text-[10px] text-slate-500">
                        更新于 {item.updatedAt.slice(0, 10)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onOpenSong(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 transition"
                        >
                          打开工作区
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onDeleteSong(item.id)}
                          title="从磁盘与曲目中心删除"
                          className="rounded-lg border border-[#283042] bg-[#141821] p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400 disabled:opacity-40 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
