import React from 'react';
import { Puzzle, X, Plus, Trash2, CheckCircle2, Code2, Upload, Download, Globe, RefreshCw } from 'lucide-react';
import {
  HarpStudioPlugin,
  OnlinePluginCatalogItem,
  PluginRegistryEntry,
  parsePluginCatalogJson,
} from '../core/pluginSystem';

function getPluginCapabilityTags(plugin: HarpStudioPlugin): string[] {
  const tags: string[] = [];
  if (plugin.presets?.length) tags.push(`${plugin.presets.length} 音色`);
  if (plugin.themes?.length) tags.push(`${plugin.themes.length} 主题`);
  if (plugin.tunings?.length) tags.push(`${plugin.tunings.length} 调弦`);
  if (plugin.tabs?.length) tags.push(`${plugin.tabs.length} 简谱`);
  if (plugin.metronomePresets?.length) tags.push(`${plugin.metronomePresets.length} 节拍预设`);
  if (plugin.actions?.length) tags.push(`${plugin.actions.length} 快捷动作`);
  if (plugin.onPitchDetected) tags.push('音高钩子');
  if (plugin.onBeat) tags.push('节拍钩子');
  if (plugin.onRecordingComplete) tags.push('录音钩子');
  if (tags.length === 0) tags.push('工作台模块');
  return tags;
}
import { AppLocale } from '../core/i18n';

interface PluginManagerModalProps {
  locale: AppLocale;
  entries: PluginRegistryEntry[];
  onTogglePlugin: (id: string, enabled: boolean) => void;
  onInstallScript: (code: string) => void | Promise<void>;
  onImportJsonPlugin: (jsonText: string) => void;
  onExportJsonPlugin: (id: string) => void;
  onUninstallPlugin: (id: string) => void;
  onClose: () => void;
}

const SAMPLE_PLUGIN_SCRIPT = `return {
  id: "custom.my-echo-preset",
  name: "我的空灵山谷预设",
  version: "1.0.0",
  author: "Me",
  description: "通过脚本插件注入一套自定义混响预设与快捷按钮",
  presets: [{
    id: "plugin_valley_echo",
    name: "空灵山谷",
    subtitle: "[自定义脚本插件] 超长混响空间感",
    highPassHz: 80,
    lowPassHz: 15000,
    eqLowDb: 0,
    eqMidFreq: 2000,
    eqMidDb: 1.0,
    eqHighDb: 2.0,
    compThresholdDb: -18,
    compRatio: 3.0,
    overdriveAmount: 0,
    reverbWet: 0.42,
    reverbDecaySec: 2.8,
    delayMs: 0,
    delayFeedback: 0
  }],
  actions: [{
    id: "apply-valley",
    label: "一键切到空灵山谷",
    onTrigger(host) {
      host.selectPresetById("plugin_valley_echo");
      host.setStatusMessage("已通过自定义插件切换到「空灵山谷」音色！");
    }
  }]
};`;

const PLUGIN_SCRIPT_TEMPLATES: { id: string; label: string; code: string }[] = [
  {
    id: 'preset-echo',
    label: '空灵山谷预设（音色 + 按钮）',
    code: SAMPLE_PLUGIN_SCRIPT,
  },
  {
    id: 'beat-hook',
    label: '每 4 小节呼吸提醒（onBeat 钩子）',
    code: `let lastBar = 0;
return {
  id: "custom.bar-breath-cue",
  name: "每 4 小节呼吸提醒",
  version: "1.0.0",
  author: "Me",
  description: "利用 onBeat(beat, bar, bpm) 节拍钩子，在每 4 小节第 1 拍触发换气提示",
  onBeat(beat, bar, bpm) {
    if (beat === 1 && bar % 4 === 0 && bar !== lastBar) {
      lastBar = bar;
      console.log("[HarpStudio 插件] 第 " + bar + " 小节 @ " + bpm + " BPM：注意放松换气");
    }
  }
};`,
  },
  {
    id: 'paddy-tuning',
    label: 'Paddy Richter 调弦（自定义调弦）',
    code: `return {
  id: "custom.paddy-richter",
  name: "Paddy Richter 十孔调弦",
  version: "1.0.0",
  author: "Me",
  description: "将十孔 C 调 3 孔吹音由 G4 升至 A4，方便凯尔特/民谣旋律流畅吹奏",
  tunings: [{
    id: "paddy_richter_c",
    name: "Paddy Richter (3吹=A4)",
    targetType: "diatonic10",
    holesC: [
      { hole: 1, label: "1", blowMidi: 60, drawMidi: 62, drawBends: [61] },
      { hole: 2, label: "2", blowMidi: 64, drawMidi: 67, drawBends: [66, 65] },
      { hole: 3, label: "3", blowMidi: 69, drawMidi: 71, drawBends: [70] },
      { hole: 4, label: "4", blowMidi: 72, drawMidi: 74, drawBends: [73] },
      { hole: 5, label: "5", blowMidi: 76, drawMidi: 77 },
      { hole: 6, label: "6", blowMidi: 79, drawMidi: 81, drawBends: [80] },
      { hole: 7, label: "7", blowMidi: 84, drawMidi: 83 },
      { hole: 8, label: "8", blowMidi: 88, drawMidi: 86, blowBends: [87] },
      { hole: 9, label: "9", blowMidi: 91, drawMidi: 89, blowBends: [90] },
      { hole: 10, label: "10", blowMidi: 96, drawMidi: 93, blowBends: [95, 94] }
    ]
  }]
};`,
  },
  {
    id: 'pitch-guard',
    label: '音准飘移记录器（onPitchDetected 钩子）',
    code: `let offCount = 0;
return {
  id: "custom.pitch-drift-guard",
  name: "音准飘移记录器",
  version: "1.0.0",
  author: "Me",
  description: "实时监听 onPitchDetected，统计偏差超过 ±25 音分的帧数",
  onPitchDetected(match) {
    if (match && Math.abs(match.centsOffset) > 25) {
      offCount++;
    }
  },
  actions: [{
    id: "show-off-count",
    label: "查看大偏差帧数",
    onTrigger(host) {
      host.setStatusMessage("本次超过 ±25¢ 的偏差帧数：" + offCount);
    }
  }]
};`,
  },
];

export const PluginManagerModal: React.FC<PluginManagerModalProps> = ({
  locale,
  entries,
  onTogglePlugin,
  onInstallScript,
  onImportJsonPlugin,
  onExportJsonPlugin,
  onUninstallPlugin,
  onClose,
}) => {
  const [showEditor, setShowEditor] = React.useState(false);
  const [showOnlineRepo, setShowOnlineRepo] = React.useState(false);
  const [directUrl, setDirectUrl] = React.useState('');
  const [repoUrl, setRepoUrl] = React.useState('');
  const [repoLoading, setRepoLoading] = React.useState(false);
  const [installingId, setInstallingId] = React.useState<string | null>(null);
  const [catalogItems, setCatalogItems] = React.useState<OnlinePluginCatalogItem[]>([]);
  const [scriptText, setScriptText] = React.useState(SAMPLE_PLUGIN_SCRIPT);
  const [errorMsg, setErrorMsg] = React.useState('');
  const jsonFileRef = React.useRef<HTMLInputElement | null>(null);

  const installedIds = React.useMemo(() => new Set(entries.map((e) => e.plugin.id)), [entries]);

  const [scriptRiskAccepted, setScriptRiskAccepted] = React.useState(false);

  const validateHttpUrl = (raw: string): string => {
    let parsed: URL;
    try {
      parsed = new URL(raw.trim());
    } catch {
      throw new Error('URL 格式无效');
    }
    const isLocalHost =
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '[::1]';
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocalHost)) {
      throw new Error('出于安全考虑，在线插件仅支持 https:// 协议（本地 localhost 调试除外）');
    }
    return parsed.toString();
  };

  const fetchPluginTextSafe = async (
    url: string,
    timeoutMs = 10_000,
    maxBytes = 1024 * 1024,
  ): Promise<string> => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const contentLen = Number(res.headers.get('content-length') || '0');
      if (contentLen > maxBytes) {
        throw new Error('插件响应体积超过 1MB 上限，已拒绝加载');
      }
      if (!res.body) {
        const text = await res.text();
        if (new TextEncoder().encode(text).byteLength > maxBytes) {
          throw new Error('插件响应体积超过 1MB 上限，已拒绝加载');
        }
        return text;
      }
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > maxBytes) {
            controller.abort();
            throw new Error('插件响应体积超过 1MB 上限，已拒绝加载');
          }
          chunks.push(value);
        }
      }
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.byteLength;
      }
      return new TextDecoder('utf-8').decode(merged);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error('请求超时（超过 10 秒），请检查网络连接');
      }
      throw err;
    } finally {
      window.clearTimeout(timer);
    }
  };

  const handleInstallFromUrl = async (url: string) => {
    const target = url.trim();
    if (!target) {
      setErrorMsg('请输入有效的 .harp-plugin.json URL');
      return;
    }
    try {
      setErrorMsg('');
      const safeUrl = validateHttpUrl(target);
      setRepoLoading(true);
      const text = await fetchPluginTextSafe(safeUrl);
      onImportJsonPlugin(text);
      setDirectUrl('');
    } catch (err) {
      setErrorMsg(`拉取失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setRepoLoading(false);
    }
  };

  const handleFetchCatalog = async () => {
    const target = repoUrl.trim();
    if (!target) {
      setErrorMsg('请输入仓库 index.json URL');
      return;
    }
    try {
      setErrorMsg('');
      const safeUrl = validateHttpUrl(target);
      setRepoLoading(true);
      const text = await fetchPluginTextSafe(safeUrl);
      const items = parsePluginCatalogJson(text);
      setCatalogItems(items);
      if (items.length === 0) {
        setErrorMsg('仓库索引中暂无可安装的插件条目');
      }
    } catch (err) {
      setErrorMsg(`拉取仓库失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setRepoLoading(false);
    }
  };

  const handleInstallCatalogItem = async (item: OnlinePluginCatalogItem) => {
    try {
      setErrorMsg('');
      setInstallingId(item.id);
      if (item.pluginJson) {
        onImportJsonPlugin(JSON.stringify(item.pluginJson));
        return;
      }
      if (item.downloadUrl) {
        const safeUrl = validateHttpUrl(item.downloadUrl);
        const text = await fetchPluginTextSafe(safeUrl);
        onImportJsonPlugin(text);
      }
    } catch (err) {
      setErrorMsg(`安装 ${item.name} 失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setInstallingId(null);
    }
  };

  const handleJsonFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setErrorMsg('');
      const text = await file.text();
      onImportJsonPlugin(text);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleInstall = async () => {
    if (!scriptRiskAccepted) {
      setErrorMsg('请先勾选下方的安全风险确认框');
      return;
    }
    try {
      setErrorMsg('');
      await onInstallScript(scriptText);
      setShowEditor(false);
      setScriptRiskAccepted(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="hs-titlebar-no-drag fixed inset-0 z-50 flex items-center justify-center bg-hs-backdrop p-4 pt-10 backdrop-blur-md"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={locale === 'en' ? 'Plugin Center' : locale === 'ja' ? 'プラグイン管理センター' : '插件中心'}
        className="hs-modal-in flex max-h-[84vh] w-full max-w-2xl flex-col rounded-2xl border border-hs-border bg-hs-panel shadow-[0_24px_64px_-12px_rgba(0,0,0,0.45)]"
      >
        <div className="flex items-center justify-between border-b border-hs-border px-6 py-4">
          <div className="flex items-center gap-2">
            <Puzzle className="h-5 w-5 text-hs-accent" />
            <h2 className="text-hs-base font-bold text-hs-text">
              {locale === 'en'
                ? 'Plugin Center (Extensible Architecture)'
                : locale === 'ja'
                  ? 'プラグイン管理センター'
                  : '插件中心（一切皆插件 · 能力扩展）'}
            </h2>
          </div>
          <button
            type="button"
            aria-label={locale === 'en' ? 'Close dialog' : locale === 'ja' ? '閉じる' : '关闭弹窗'}
            onClick={onClose}
            className="rounded-lg p-1 text-hs-muted hover:bg-hs-bg hover:text-hs-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-hs-xs text-hs-muted">
            <span>
              {locale === 'en'
                ? 'Plugins can register custom DSP presets, pitch hooks, and toolbar actions.'
                : locale === 'ja'
                  ? 'プラグインはDSP音色・ピッチ検出フック・操作ボタンを追加できます。'
                  : '插件可向软件注入新音色预设、实时音高钩子与快捷工具按钮。'}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={jsonFileRef}
                type="file"
                accept=".json,.harp-plugin.json,application/json"
                onChange={handleJsonFileChange}
                className="hidden"
              />
              <button
                onClick={() => jsonFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-hs-good-soft px-3 py-1.5 text-xs font-semibold text-hs-good-fg hover:bg-emerald-500/25 transition"
              >
                <Upload className="h-3.5 w-3.5" />
                导入 JSON 插件
              </button>
              <button
                onClick={() => setShowOnlineRepo((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-300 hover:bg-violet-500/25 transition"
              >
                <Globe className="h-3.5 w-3.5" />
                {showOnlineRepo ? '收起在线仓库' : '在线仓库 / URL'}
              </button>
              <button
                onClick={() => setShowEditor((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-hs-accent-soft px-3 py-1.5 text-xs font-semibold text-hs-accent hover:bg-sky-500/25 transition"
              >
                <Code2 className="h-3.5 w-3.5" />
                {showEditor ? '收起脚本编辑器' : '加载自定义 JS 插件'}
              </button>
            </div>
          </div>

          {!showEditor && errorMsg && (
            <p className="text-xs text-rose-400">{errorMsg}</p>
          )}

          {showOnlineRepo && (
            <div className="rounded-xl border border-violet-500/30 bg-hs-bg p-3.5 space-y-3">
              <div className="text-hs-xs font-semibold text-violet-400">
                在线曲谱 / 插件一键安装（支持 .harp-plugin.json 直链或仓库 index.json）
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="url"
                  value={directUrl}
                  onChange={(e) => setDirectUrl(e.target.value)}
                  placeholder="粘贴 .harp-plugin.json 直链 URL..."
                  className="flex-1 min-w-[220px] rounded-lg border border-hs-border bg-hs-panel px-2.5 py-1.5 text-hs-xs text-hs-text outline-none focus:border-violet-400"
                />
                <button
                  type="button"
                  disabled={repoLoading}
                  onClick={() => void handleInstallFromUrl(directUrl)}
                  className="inline-flex items-center gap-1 rounded-lg bg-violet-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-violet-400 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  拉取并安装
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="url"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="输入在线仓库 index.json URL（如 GitHub Raw / CDN 索引）..."
                  className="flex-1 min-w-[220px] rounded-lg border border-hs-border bg-hs-panel px-2.5 py-1.5 text-hs-xs text-hs-text outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  disabled={repoLoading}
                  onClick={() => void handleFetchCatalog()}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-hs-accent-soft px-3 py-1.5 text-xs font-semibold text-hs-accent hover:bg-sky-500/25 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${repoLoading ? 'animate-spin' : ''}`} />
                  拉取仓库列表
                </button>
              </div>

              {catalogItems.length > 0 && (
                <div className="max-h-48 space-y-2 overflow-y-auto pt-1">
                  {catalogItems.map((item) => {
                    const isInstalled = installedIds.has(item.id);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-hs-border bg-hs-panel px-3 py-2 text-hs-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-hs-text truncate">{item.name}</span>
                            <span className="font-mono text-[10px] text-hs-muted">v{item.version}</span>
                            <span className="text-[10px] text-hs-muted">by {item.author}</span>
                          </div>
                          {item.description && (
                            <p className="text-[11px] text-hs-muted truncate">{item.description}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={installingId === item.id}
                          onClick={() => void handleInstallCatalogItem(item)}
                          className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                            isInstalled
                              ? 'border border-emerald-500/30 bg-hs-good-soft text-hs-good-fg hover:bg-emerald-500/25'
                              : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                          }`}
                        >
                          {installingId === item.id ? '安装中...' : isInstalled ? '更新/重装' : '一键安装'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {showEditor && (
            <div className="rounded-xl border border-hs-border bg-hs-bg p-3">
              <div className="mb-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-500">
                安全提示：JS 脚本将直接在应用上下文中运行，请勿粘贴来源不明的脚本；若只需扩展主题、调弦或音色预设，推荐优先使用零代码「导入 JSON 插件」。
              </div>
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-hs-muted">快速模板：</span>
                {PLUGIN_SCRIPT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setScriptText(tpl.code);
                      setErrorMsg('');
                    }}
                    className="rounded-md border border-hs-border bg-hs-panel px-2 py-0.5 text-[10px] text-hs-accent hover:border-sky-400 hover:bg-sky-500/10 transition"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
              <textarea
                value={scriptText}
                onChange={(e) => setScriptText(e.target.value)}
                rows={10}
                className="w-full rounded-lg border border-hs-border bg-hs-panel p-2.5 font-mono text-[11px] text-hs-text outline-none focus:border-sky-400"
              />
              {errorMsg && <p className="mt-1.5 text-xs text-rose-400">{errorMsg}</p>}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-[11px] text-amber-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={scriptRiskAccepted}
                    onChange={(e) => setScriptRiskAccepted(e.target.checked)}
                    className="rounded"
                  />
                  我确认该脚本来自可信来源，并了解自定义 JS 代码的安全风险
                </label>
                <button
                  type="button"
                  disabled={!scriptRiskAccepted}
                  onClick={() => void handleInstall()}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  安装并启用插件
                </button>
              </div>
            </div>
          )}

          {/* 已注册插件列表 */}
          <div className="space-y-2.5">
            {entries.map(({ plugin, enabled }) => (
              <div
                key={plugin.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-hs-border bg-hs-bg p-3.5"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-hs-sm font-bold text-hs-text">{plugin.name}</span>
                    <span className="rounded bg-hs-panel px-1.5 py-0.5 font-mono text-[10px] text-hs-muted border border-hs-border">
                      v{plugin.version}
                    </span>
                    <span className="text-[11px] text-hs-muted">by {plugin.author}</span>
                    {enabled && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-500">
                        <CheckCircle2 className="h-3 w-3" /> 已启用
                      </span>
                    )}
                  </div>
                  <p className="text-hs-xs text-hs-muted">{plugin.description}</p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {getPluginCapabilityTags(plugin).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-hs-border bg-hs-panel px-1.5 py-0.5 text-[10px] text-hs-accent"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {Boolean(
                    plugin.presets?.length ||
                      plugin.tunings?.length ||
                      plugin.themes?.length ||
                      plugin.tabs?.length ||
                      plugin.metronomePresets?.length
                  ) && (
                    <button
                      onClick={() => onExportJsonPlugin(plugin.id)}
                      title={
                        plugin.isBuiltin
                          ? '导出内置插件为 .harp-plugin.json 模板'
                          : '导出为 .harp-plugin.json 分享给他人'
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-hs-border bg-hs-panel px-2 py-1 text-[11px] text-hs-sub hover:border-sky-400 hover:text-hs-accent transition"
                    >
                      <Download className="h-3 w-3" />
                      {plugin.isBuiltin ? '导出模板' : 'JSON'}
                    </button>
                  )}
                  <button
                    onClick={() => onTogglePlugin(plugin.id, !enabled)}
                    className={`rounded-lg px-3 py-1 text-hs-xs font-semibold transition ${
                      enabled
                        ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/40'
                        : 'bg-hs-panel text-hs-muted border border-hs-border'
                    }`}
                  >
                    {enabled ? '禁用' : '启用'}
                  </button>
                  {!plugin.isBuiltin && (
                    <button
                      onClick={() => onUninstallPlugin(plugin.id)}
                      title="卸载插件"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-hs-danger-soft hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
