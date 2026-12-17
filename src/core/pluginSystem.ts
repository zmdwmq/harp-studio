import { DspPreset } from './dspPresets';
import { HarmonicaHole, HarmonicaKey, HarmonicaType, PitchMatchResult } from './harmonicaMap';
import type { JamProgressionId, JamStyleId } from './jamStyles';

export interface PluginTuningExtension {
  id: string;
  name: string;
  targetType: HarmonicaType;
  /** 基于 C 调的孔位排列（系统会自动按当前调性做半音偏移） */
  holesC: HarmonicaHole[];
}

export interface PluginTheme {
  id: string;
  name: string;
  vars: {
    bg: string;
    panel: string;
    card: string;
    border: string;
    text: string;
    textSub: string;
    muted: string;
    accent: string;
  };
}

export interface PluginTabSong {
  id: string;
  title: string;
  bpm: number;
  harmonicaType: HarmonicaType;
  key?: HarmonicaKey;
  difficulty?: 'beginner' | 'intermediate' | 'challenge';
  notation: string;
  author?: string;
  jamStyleId?: JamStyleId;
  jamProgressionId?: JamProgressionId;
  jamCustomChords?: string;
}

export interface PluginMetronomePreset {
  id: string;
  name: string;
  bpm: number;
  beatsPerBar: number;
  subdivision: 'quarter' | 'eighth' | 'triplet' | 'sixteenth' | 'swing';
  sound?: 'electronic' | 'woodblock' | 'drumkit' | 'cowbell' | 'shaker' | 'voice';
}

export interface PluginAction {
  id: string;
  label: string;
  onTrigger: (host: PluginHostContext) => void;
}

export interface PluginHostContext {
  getHarpType: () => HarmonicaType;
  getHarpKey: () => HarmonicaKey;
  setStatusMessage: (msg: string) => void;
  selectPresetById: (id: string) => void;
}

export interface HarpStudioPlugin {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  isBuiltin?: boolean;
  /** 插件注入的专属音色预设 */
  presets?: DspPreset[];
  /** 插件注入的自定义口琴调弦 */
  tunings?: PluginTuningExtension[];
  /** 插件注入的界面主题 */
  themes?: PluginTheme[];
  /** 插件注入的动态跟吹练习曲谱 */
  tabs?: PluginTabSong[];
  /** 插件注入的节拍器节奏型预设 */
  metronomePresets?: PluginMetronomePreset[];
  /** 插件注入的快捷动作按钮 */
  actions?: PluginAction[];
  /** 实时音高识别钩子 */
  onPitchDetected?: (match: PitchMatchResult | null, freqHz: number | null) => void;
  /** 节拍器主拍钩子（beat 与 bar 均为从 1 开始的计数） */
  onBeat?: (beat: number, bar: number, bpm: number) => void;
  /** 录音完成钩子 */
  onRecordingComplete?: (durationSec: number, trackName: string) => void;
}

export interface PluginRegistryEntry {
  plugin: HarpStudioPlugin;
  enabled: boolean;
}

export class PluginManager {
  private entries: Map<string, PluginRegistryEntry> = new Map();
  private listeners: Set<() => void> = new Set();

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const l of this.listeners) l();
  }

  register(plugin: HarpStudioPlugin, enabled = true): void {
    this.entries.set(plugin.id, { plugin, enabled });
    this.notify();
  }

  unregister(id: string): void {
    if (this.entries.delete(id)) {
      this.notify();
    }
  }

  setEnabled(id: string, enabled: boolean): void {
    const entry = this.entries.get(id);
    if (entry && entry.enabled !== enabled) {
      entry.enabled = enabled;
      this.notify();
    }
  }

  getAll(): PluginRegistryEntry[] {
    return Array.from(this.entries.values());
  }

  getEnabledPlugins(): HarpStudioPlugin[] {
    return Array.from(this.entries.values())
      .filter((e) => e.enabled)
      .map((e) => e.plugin);
  }

  getEnabledPresets(): DspPreset[] {
    return this.getEnabledPlugins().flatMap((p) => p.presets ?? []);
  }

  getEnabledTunings(targetType?: HarmonicaType): PluginTuningExtension[] {
    const all = this.getEnabledPlugins().flatMap((p) => p.tunings ?? []);
    return targetType ? all.filter((t) => t.targetType === targetType) : all;
  }

  getEnabledThemes(): PluginTheme[] {
    return this.getEnabledPlugins().flatMap((p) => p.themes ?? []);
  }

  getEnabledTabs(): PluginTabSong[] {
    return this.getEnabledPlugins().flatMap((p) => p.tabs ?? []);
  }

  getEnabledMetronomePresets(): PluginMetronomePreset[] {
    return this.getEnabledPlugins().flatMap((p) => p.metronomePresets ?? []);
  }

  getEnabledActions(): { pluginId: string; action: PluginAction }[] {
    const list: { pluginId: string; action: PluginAction }[] = [];
    for (const p of this.getEnabledPlugins()) {
      for (const act of p.actions ?? []) {
        list.push({ pluginId: p.id, action: act });
      }
    }
    return list;
  }

  emitPitch(match: PitchMatchResult | null, freqHz: number | null): void {
    for (const p of this.getEnabledPlugins()) {
      try {
        p.onPitchDetected?.(match, freqHz);
      } catch {
        // 隔离单个插件异常，避免中断实时音频检测循环
      }
    }
  }

  emitBeat(beat: number, bar: number, bpm: number): void {
    for (const p of this.getEnabledPlugins()) {
      try {
        p.onBeat?.(beat, bar, bpm);
      } catch {
        // 隔离单个插件异常，避免影响节拍器调度
      }
    }
  }

  emitRecordingComplete(durationSec: number, trackName: string): void {
    for (const p of this.getEnabledPlugins()) {
      try {
        p.onRecordingComplete?.(durationSec, trackName);
      } catch {
        // 隔离单个插件异常，避免影响后续插件与主流程
      }
    }
  }
}

const MAX_PLUGIN_SCRIPT_BYTES = 64 * 1024;
const SHADOWED_GLOBALS = [
  'window',
  'globalThis',
  'self',
  'document',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'localStorage',
  'sessionStorage',
  'navigator',
  '__TAURI__',
  '__TAURI_INTERNALS__',
] as const;

const FORBIDDEN_SCRIPT_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(__TAURI__|__TAURI_INTERNALS__|__TAURI_IPC__)\b/,
    reason: '禁止插件脚本直接访问 Tauri 原生 IPC 接口',
  },
  {
    pattern: /\b(localStorage|sessionStorage|indexedDB)\b/,
    reason: '禁止插件脚本直接读写浏览器本地存储',
  },
  {
    pattern: /\b(XMLHttpRequest|WebSocket|EventSource|importScripts)\b|\bfetch\s*\(/,
    reason: '禁止插件脚本发起网络请求',
  },
  {
    pattern: /\b(eval|Function)\s*\(|\bimport\s*\(/,
    reason: '禁止插件脚本动态执行外部代码或动态导入',
  },
  {
    pattern: /\bdocument\s*\.\s*(cookie|write|createElement)\b|\bwindow\s*\.\s*(open|location|top|parent)\b/,
    reason: '禁止插件脚本操作宿主页面 DOM 或跳转窗口',
  },
];

/** 静态检查用户 JS 插件脚本，拦截明显的网络/IPC/存储/DOM 逃逸调用 */
export function validatePluginScriptCode(code: string): void {
  if (!code || !code.trim()) {
    throw new Error('插件脚本不能为空');
  }
  if (code.length > MAX_PLUGIN_SCRIPT_BYTES) {
    throw new Error('插件脚本体积超过 64KB 上限');
  }
  for (const rule of FORBIDDEN_SCRIPT_PATTERNS) {
    if (rule.pattern.test(code)) {
      throw new Error(`安全拦截：${rule.reason}`);
    }
  }
}

function assertValidPluginObject(result: unknown): HarpStudioPlugin {
  if (!result || typeof result !== 'object') {
    throw new Error('插件必须返回包含 id 和 name 的对象');
  }
  const obj = result as Partial<HarpStudioPlugin>;
  if (!obj.id || !obj.name) {
    throw new Error('插件必须返回包含 id 和 name 的对象');
  }
  return obj as HarpStudioPlugin;
}

/** 从用户脚本字符串安全加载插件对象（屏蔽敏感宿主全局对象） */
export function evaluatePluginScript(code: string): HarpStudioPlugin {
  validatePluginScriptCode(code);
  const fn = new Function(...SHADOWED_GLOBALS, `"use strict";\n${code}`);
  const result = fn(...SHADOWED_GLOBALS.map(() => undefined));
  return assertValidPluginObject(result);
}

/**
 * 异步加载用户 JS 插件：优先同步执行，若在严格 CSP（禁止 unsafe-eval）环境下被拦截，
 * 自动回退为受限全局遮蔽的 blob: ES 模块加载并立即释放 Blob URL。
 */
export async function evaluatePluginScriptAsync(code: string): Promise<HarpStudioPlugin> {
  validatePluginScriptCode(code);
  try {
    return evaluatePluginScript(code);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isCspEvalBlocked =
      err instanceof EvalError || /unsafe-eval|Content Security Policy|Refused to evaluate/i.test(msg);
    if (!isCspEvalBlocked || typeof Blob === 'undefined' || typeof URL === 'undefined') {
      throw err;
    }
    const params = SHADOWED_GLOBALS.join(', ');
    const args = SHADOWED_GLOBALS.map(() => 'undefined').join(', ');
    const moduleSource = `export default (function(${params}) {\n"use strict";\n${code}\n})(${args});`;
    const blobUrl = URL.createObjectURL(new Blob([moduleSource], { type: 'text/javascript' }));
    try {
      const mod = (await import(/* @vite-ignore */ blobUrl)) as { default?: unknown };
      return assertValidPluginObject(mod.default);
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  }
}

/** 内置示例插件 1：进阶口琴音色与和声小调扩展包 */
export const BUILTIN_TONE_PACK_PLUGIN: HarpStudioPlugin = {
  id: 'builtin.jazz-ballad-pack',
  name: '爵士抒情音色扩展包',
  version: '1.1.0',
  author: 'HarpStudio Official',
  description: '新增「午夜爵士大厅」与「复古唱片机」两套高阶 DSP 音色预设',
  isBuiltin: true,
  presets: [
    {
      id: 'plugin_midnight_jazz',
      name: '午夜爵士大厅',
      subtitle: '[插件] 丝滑中低频 + 2.4s 宽广厅堂混响',
      highPassHz: 70,
      lowPassHz: 9500,
      eqLowDb: 2.0,
      eqMidFreq: 650,
      eqMidDb: 1.5,
      eqHighDb: -2.5,
      compThresholdDb: -21,
      compRatio: 3.5,
      overdriveAmount: 0.08,
      reverbWet: 0.34,
      reverbDecaySec: 2.4,
      delayMs: 0,
      delayFeedback: 0,
    },
    {
      id: 'plugin_lofi_vinyl',
      name: '复古 Lo-Fi 唱片',
      subtitle: '[插件] 窄频带复古滤波 + 轻微电子管饱和',
      highPassHz: 220,
      lowPassHz: 3600,
      eqLowDb: -2.5,
      eqMidFreq: 1100,
      eqMidDb: 4.0,
      eqHighDb: -4.5,
      compThresholdDb: -20,
      compRatio: 4.0,
      overdriveAmount: 0.35,
      reverbWet: 0.16,
      reverbDecaySec: 1.0,
      delayMs: 0,
      delayFeedback: 0,
    },
  ],
};

/** 内置示例插件 3：主题扩展包（赛博霓虹 & 森林墨绿） */
export const BUILTIN_THEME_PACK_PLUGIN: HarpStudioPlugin = {
  id: 'builtin.theme-pack',
  name: '主题扩展包（赛博 / 森林）',
  version: '1.0.0',
  author: 'HarpStudio Official',
  description: '通过插件 themes 接口注入「赛博霓虹」与「森林墨绿」两套界面主题',
  isBuiltin: true,
  themes: [
    {
      id: 'plugin_cyber_neon',
      name: '[插件] 赛博霓虹',
      vars: {
        bg: '#090614',
        panel: '#120c24',
        card: '#1b1336',
        border: '#3b246b',
        text: '#f5f3ff',
        textSub: '#ddd6fe',
        muted: '#a78bfa',
        accent: '#e879f9',
      },
    },
    {
      id: 'plugin_forest_ink',
      name: '[插件] 森林墨绿',
      vars: {
        bg: '#09120e',
        panel: '#101d17',
        card: '#162820',
        border: '#254436',
        text: '#ecfdf5',
        textSub: '#a7f3d0',
        muted: '#6ee7b7',
        accent: '#10b981',
      },
    },
  ],
};

const ACTION_SHORT_LABELS: Record<string, string> = {
  blow: '吹',
  draw: '吸',
  draw_bend: '吸压',
  blow_bend: '吹压',
  overblow: '超吹',
  overdraw: '超吸',
  slide_blow: '推吹',
  slide_draw: '推吸',
};

export interface WeakHoleStat {
  label: string;
  frames: number;
  avgCents: number;
  avgAbsCents: number;
}

export interface HoleDiagnosticStat {
  key: string;
  label: string;
  frames: number;
  avgCents: number;
  avgAbsCents: number;
  inTunePct: number;
}

export interface AccuracyDailyRecord {
  date: string;
  totalFrames: number;
  inTuneFrames: number;
  accuracyPct: number;
}

const ACCURACY_HISTORY_STORAGE_KEY = 'harpstudio_accuracy_history_v1';

function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 内置示例插件 2：练琴准音率实时统计与调琴诊断插件 */
export function createAccuracyTrackerPlugin(options?: {
  onOpenDashboard?: () => void;
  storageKey?: string;
}): {
  plugin: HarpStudioPlugin;
  getStats: () => {
    totalFrames: number;
    inTuneFrames: number;
    accuracyPct: number;
    weakestHoles: WeakHoleStat[];
  };
  getAllHoleStats: () => HoleDiagnosticStat[];
  getHistory: () => AccuracyDailyRecord[];
  clearHistory: () => void;
  reset: () => void;
} {
  const storageKey = options?.storageKey ?? ACCURACY_HISTORY_STORAGE_KEY;
  let totalFrames = 0;
  let inTuneFrames = 0;
  let framesSinceSave = 0;
  let history: AccuracyDailyRecord[] = [];
  const holeMap = new Map<
    string,
    { label: string; frames: number; inTuneFrames: number; absCentsSum: number; signedCentsSum: number }
  >();

  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(storageKey) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as {
        history?: AccuracyDailyRecord[];
        holes?: Record<string, { label: string; frames: number; inTuneFrames: number; absCentsSum: number; signedCentsSum: number }>;
      };
      if (Array.isArray(parsed.history)) {
        history = parsed.history.slice(-30);
        const today = getTodayDateKey();
        const todayRec = history.find((h) => h.date === today);
        if (todayRec) {
          totalFrames = todayRec.totalFrames;
          inTuneFrames = todayRec.inTuneFrames;
        }
      }
      if (parsed.holes && typeof parsed.holes === 'object') {
        for (const [k, v] of Object.entries(parsed.holes)) {
          if (v && typeof v.frames === 'number') {
            holeMap.set(k, v);
          }
        }
      }
    }
  } catch {
    // ignore storage errors
  }

  const persistState = () => {
    try {
      if (typeof localStorage === 'undefined') return;
      const today = getTodayDateKey();
      const pct = totalFrames > 0 ? Math.round((inTuneFrames / totalFrames) * 100) : 0;
      const others = history.filter((h) => h.date !== today);
      if (totalFrames > 0) {
        history = [...others, { date: today, totalFrames, inTuneFrames, accuracyPct: pct }].slice(-30);
      } else {
        history = others;
      }
      const holesObj: Record<string, unknown> = {};
      for (const [k, v] of holeMap.entries()) {
        holesObj[k] = v;
      }
      localStorage.setItem(storageKey, JSON.stringify({ history, holes: holesObj }));
    } catch {
      // ignore storage errors
    }
  };

  const getWeakestHoles = (limit = 3): WeakHoleStat[] =>
    Array.from(holeMap.values())
      .filter((h) => h.frames >= 3 && h.absCentsSum / h.frames > 10)
      .map((h) => ({
        label: h.label,
        frames: h.frames,
        avgCents: Math.round(h.signedCentsSum / h.frames),
        avgAbsCents: Math.round(h.absCentsSum / h.frames),
      }))
      .sort((a, b) => b.avgAbsCents - a.avgAbsCents)
      .slice(0, limit);

  const getAllHoleStats = (): HoleDiagnosticStat[] =>
    Array.from(holeMap.entries())
      .filter(([, h]) => h.frames >= 2)
      .map(([key, h]) => ({
        key,
        label: h.label,
        frames: h.frames,
        avgCents: Math.round(h.signedCentsSum / h.frames),
        avgAbsCents: Math.round(h.absCentsSum / h.frames),
        inTunePct: Math.round((h.inTuneFrames / h.frames) * 100),
      }))
      .sort((a, b) => b.avgAbsCents - a.avgAbsCents);

  const plugin: HarpStudioPlugin = {
    id: 'builtin.pitch-accuracy-tracker',
    name: '练琴准音率统计器',
    version: '1.2.0',
    author: 'HarpStudio Official',
    description: '实时统计准音命中率（±10¢ 内），持久化跨天打卡趋势并定位长期偏高/偏低孔位（辅助调琴诊断）',
    isBuiltin: true,
    onPitchDetected(match) {
      if (!match) return;
      totalFrames++;
      const inTune = Math.abs(match.centsOffset) <= 10;
      if (inTune) {
        inTuneFrames++;
      }
      const key = `${match.holeLabel || match.hole}_${match.action}`;
      const label = `${match.holeLabel || match.hole}孔${ACTION_SHORT_LABELS[match.action] ?? match.action}`;
      const prev = holeMap.get(key) ?? {
        label,
        frames: 0,
        inTuneFrames: 0,
        absCentsSum: 0,
        signedCentsSum: 0,
      };
      prev.frames++;
      if (inTune) prev.inTuneFrames++;
      prev.absCentsSum += Math.abs(match.centsOffset);
      prev.signedCentsSum += match.centsOffset;
      holeMap.set(key, prev);

      framesSinceSave++;
      if (framesSinceSave >= 15) {
        framesSinceSave = 0;
        persistState();
      }
    },
    actions: [
      {
        id: 'dashboard',
        label: '准音仪表盘',
        onTrigger() {
          persistState();
          options?.onOpenDashboard?.();
        },
      },
      {
        id: 'report',
        label: '查看本次准音率',
        onTrigger(host) {
          persistState();
          const pct = totalFrames > 0 ? Math.round((inTuneFrames / totalFrames) * 100) : 0;
          const weakest = getWeakestHoles(3);
          const weakText =
            weakest.length > 0
              ? ` ｜ 易跑偏：${weakest
                  .map((w) => `${w.label}(${w.avgCents >= 0 ? '+' : ''}${w.avgCents}¢)`)
                  .join(' · ')}`
              : '';
          host.setStatusMessage(
            `[准音统计插件] 今日有效检测 ${totalFrames} 次，准音率：${pct}%（±10¢ 内）${weakText}`
          );
        },
      },
      {
        id: 'reset',
        label: '重置准音统计',
        onTrigger(host) {
          totalFrames = 0;
          inTuneFrames = 0;
          holeMap.clear();
          persistState();
          host.setStatusMessage('[准音统计插件] 已清零重新统计');
        },
      },
    ],
  };

  return {
    plugin,
    getStats: () => ({
      totalFrames,
      inTuneFrames,
      accuracyPct: totalFrames > 0 ? Math.round((inTuneFrames / totalFrames) * 100) : 0,
      weakestHoles: getWeakestHoles(3),
    }),
    getAllHoleStats,
    getHistory: () => [...history],
    clearHistory: () => {
      totalFrames = 0;
      inTuneFrames = 0;
      history = [];
      holeMap.clear();
      persistState();
    },
    reset: () => {
      totalFrames = 0;
      inTuneFrames = 0;
      holeMap.clear();
      persistState();
    },
  };
}

/** 内置示例插件 3：动态简谱跟吹与练琴打分模块（可开关） */
export const BUILTIN_FOLLOW_ALONG_PLUGIN: HarpStudioPlugin = {
  id: 'builtin.follow-along-practice',
  name: '动态简谱跟吹与练琴打分',
  version: '1.13.0',
  author: 'HarpStudio Official',
  description:
    '支持卡拉OK扫光、简谱减时/增时线、小节线与实时命中标记、全屏沉浸跟吹、倍速/A-B循环、示范引导音与伴奏同步',
  isBuiltin: true,
  tabs: [
    {
      id: 'tab_ode_to_joy',
      title: '欢乐颂（完整版）',
      bpm: 92,
      harmonicaType: 'diatonic10',
      author: 'Beethoven / HarpStudio',
      notation:
        '3 3 4 5 | 5 4 3 2 | 1 1 2 3 | 3(1.5) 2(0.5) 2(2) | 3 3 4 5 | 5 4 3 2 | 1 1 2 3 | 2(1.5) 1(0.5) 1(2) | 2 2 3 1 | 2 3(0.5) 4(0.5) 3 1 | 2 3(0.5) 4(0.5) 3 2 | 1 2 5,(2) | 3 3 4 5 | 5 4 3 2 | 1 1 2 3 | 2(1.5) 1(0.5) 1(2)',
    },
    {
      id: 'tab_twinkle_star',
      title: '小星星（完整版）',
      bpm: 88,
      harmonicaType: 'diatonic10',
      author: 'Mozart / HarpStudio',
      notation:
        '1 1 5 5 | 6 6 5(2) | 4 4 3 3 | 2 2 1(2) | 5 5 4 4 | 3 3 2(2) | 5 5 4 4 | 3 3 2(2) | 1 1 5 5 | 6 6 5(2) | 4 4 3 3 | 2 2 1(2)',
    },
    {
      id: 'tab_blues_scale_drill',
      title: '2把位布鲁斯音阶（含b3/b7）',
      bpm: 76,
      harmonicaType: 'diatonic10',
      author: 'HarpStudio',
      notation:
        '5,(2) b7,(1) 1(1) | #1(1) 2(1) b3(1) 2(1) | 1(1) b7,(1) 5,(2)',
    },
    {
      id: 'tab_farewell_song',
      title: '送别（完整版）',
      bpm: 76,
      harmonicaType: 'tremolo24',
      author: 'J. P. Ordway / HarpStudio',
      notation:
        "5 3(0.5) 5(0.5) 1'(2) | 6 1'(1) 5(2) | 5 1(0.5) 2(0.5) 3 2(0.5) 1(0.5) | 2(4) | 5 3(0.5) 5(0.5) 1'(1.5) 7(0.5) | 6 1'(1) 5(2) | 5 2(0.5) 3(0.5) 4 7,(0.5) 1(0.5) | 1(4) | 6 1'(1) 1'(2) | 7 6(0.5) 7(0.5) 1'(2) | 6(0.5) 7(0.5) 1'(0.5) 6(0.5) 6(0.5) 5(0.5) 3(0.5) 1(0.5) | 2(4) | 5 3(0.5) 5(0.5) 1'(1.5) 7(0.5) | 6 1'(1) 5(2) | 5 2(0.5) 3(0.5) 4 7,(0.5) 1(0.5) | 1(4)",
    },
    {
      id: 'tab_jasmine_flower',
      title: '茉莉花（完整版）',
      bpm: 86,
      harmonicaType: 'tremolo24',
      author: 'Chinese Folk / HarpStudio',
      notation:
        "3 3(0.5) 5(0.5) 6(0.5) 1'(0.5) 1'(0.5) 6(0.5) | 5 5(0.5) 6(0.5) 5(2) | 3 3(0.5) 5(0.5) 6(0.5) 1'(0.5) 1'(0.5) 6(0.5) | 5 5(0.5) 6(0.5) 5(2) | 5 5 5 3(0.5) 5(0.5) | 6 6 5(2) | 3 2(0.5) 3(0.5) 5 3(0.5) 2(0.5) | 1 2(0.5) 1(0.5) 1(2) | 3(0.5) 2(0.5) 1(0.5) 3(0.5) 2(1.5) 3(0.5) | 5 6(0.5) 1'(0.5) 5(2) | 2(1.5) 3(0.5) 5(0.5) 6(0.5) 3(0.5) 2(0.5) | 1(1.5) 2(0.5) 1(2) | 3(1.5) 2(0.5) 1(0.5) 2(0.5) 3(1) | 5(0.5) 6(0.5) 1'(0.5) 6(0.5) 5(2) | 3(0.5) 2(0.5) 1(0.5) 2(0.5) 3(1) 2(1) | 1(4)",
    },
    {
      id: 'tab_canon_theme',
      title: '卡农主题（完整分段）',
      bpm: 76,
      harmonicaType: 'chromatic12',
      author: 'Pachelbel / HarpStudio',
      notation:
        "3'(2) 2'(2) | 1'(2) 7(2) | 6(2) 5(2) | 6(2) 7(2) | 1'(1) 7(1) 6(1) 5(1) | 4(1) 3(1) 4(1) 2(1) | 3(1) 5(1) 1'(1) 7(1) | 6(1) 3(1) 4(1) 5(1) | 1'(0.5) 7(0.5) 1'(0.5) 1(0.5) 7,(0.5) 5(0.5) 2(0.5) 3(0.5) | 1(0.5) 1'(0.5) 7(0.5) 6(0.5) 7(0.5) 3'(0.5) 5'(0.5) 6'(0.5) | 4'(0.5) 3'(0.5) 2'(0.5) 4'(0.5) 3'(0.5) 2'(0.5) 1'(0.5) 7(0.5) | 6(0.5) 5(0.5) 4(0.5) 3(0.5) 2(1) 5(1) | 3'(1) 2'(1) 1'(1) 7(1) | 6(1) 5(1) 6(1) 7(1) | 1'(2) 5(2) | 1'(4)",
    },
  ],
};

/** 内置示例插件 4：可开关节拍器与布鲁斯节奏型扩展包 */
export const BUILTIN_METRONOME_PLUGIN: HarpStudioPlugin = {
  id: 'builtin.metronome',
  name: '节拍器与口琴节奏型扩展',
  version: '1.1.0',
  author: 'HarpStudio Official',
  description: '控制主界面与移动端节拍器面板显隐，并内置布鲁斯 Shuffle、民谣 6/8、华尔兹等 6 组节奏型预设',
  isBuiltin: true,
  metronomePresets: [
    {
      id: 'metro_blues_shuffle_12_8',
      name: '12/8 布鲁斯 Shuffle',
      bpm: 76,
      beatsPerBar: 12,
      subdivision: 'swing',
      sound: 'drumkit',
    },
    {
      id: 'metro_chicago_4_4',
      name: '4/4 芝加哥摇摆',
      bpm: 92,
      beatsPerBar: 4,
      subdivision: 'swing',
      sound: 'woodblock',
    },
    {
      id: 'metro_folk_6_8',
      name: '6/8 民谣摇曳',
      bpm: 104,
      beatsPerBar: 6,
      subdivision: 'quarter',
      sound: 'woodblock',
    },
    {
      id: 'metro_folk_standard_4_4',
      name: '4/4 民谣标准',
      bpm: 90,
      beatsPerBar: 4,
      subdivision: 'eighth',
      sound: 'woodblock',
    },
    {
      id: 'metro_waltz_3_4',
      name: '3/4 华尔兹',
      bpm: 108,
      beatsPerBar: 3,
      subdivision: 'quarter',
      sound: 'electronic',
    },
    {
      id: 'metro_funk_groove_4_4',
      name: '4/4 放克切分',
      bpm: 100,
      beatsPerBar: 4,
      subdivision: 'sixteenth',
      sound: 'cowbell',
    },
  ],
};

/** 内置示例插件 5：可开关多轨叠录机架模块 */
export const BUILTIN_MULTITRACK_RACK_PLUGIN: HarpStudioPlugin = {
  id: 'builtin.multitrack-rack',
  name: '多轨叠录机架与分轨混音',
  version: '1.3.0',
  author: 'HarpStudio Official',
  description: '控制桌面端与移动端多轨叠录机架显隐（含单轨 Pan 声像、FFT 降噪、波形修音、母带与 Take 切片）',
  isBuiltin: true,
};

/** 内置示例插件 6：听音找孔与压音肌肉记忆闯关训练 */
export const BUILTIN_EAR_TRAINING_PLUGIN: HarpStudioPlugin = {
  id: 'builtin.ear-training',
  name: '听音找孔 & 压音肌肉记忆训练',
  version: '1.0.0',
  author: 'HarpStudio Official',
  description:
    '随机播目标音或二音短句，实时检测吹奏命中与压音准度，并生成各孔位准确率热力图',
  isBuiltin: true,
};

/** 内置示例插件 7：半音阶 12 调基本功与推杆专项训练营 */
export const BUILTIN_CHROMATIC_MASTERY_PLUGIN: HarpStudioPlugin = {
  id: 'builtin.chromatic-mastery',
  name: '半音阶 12 调音阶与推杆基本功',
  version: '1.0.0',
  author: 'HarpStudio Official',
  description:
    '覆盖 12 调大/小调、和声/旋律小调、半音阶与三/属七琶音，实时标注推杆动作并支持卡点过关与打卡记录',
  isBuiltin: true,
};

/** 内置示例插件 8：边录边记 · 复盘简谱轨 */
export const BUILTIN_LIVE_TAB_TRANSCRIBER_PLUGIN: HarpStudioPlugin = {
  id: 'builtin.live-tab-transcriber',
  name: '边录边记 · 复盘简谱轨',
  version: '1.0.0',
  author: 'HarpStudio Official',
  description:
    '录音或吹奏时实时采集 YIN 音高与孔位，自动生成带音分准度统计的口琴复盘简谱，支持一键发送至动态跟吹舞台',
  isBuiltin: true,
};

/** 内置示例插件 9：即兴伴奏引擎 & 即兴教练 */
export const BUILTIN_JAM_BAND_PLUGIN: HarpStudioPlugin = {
  id: 'builtin.jam-band',
  name: '即兴伴奏引擎 & 即兴教练',
  version: '1.0.0',
  author: 'HarpStudio Official',
  description:
    '按调与 BPM 实时合成鼓组/贝斯/和弦伴奏（6 大风格与自定义进行），提供孔位和弦内音指引、即兴评分与离线合成 WAV 录音底轨',
  isBuiltin: true,
};

const REQUIRED_THEME_VARS: (keyof PluginTheme['vars'])[] = [
  'bg',
  'panel',
  'card',
  'border',
  'text',
  'textSub',
  'muted',
  'accent',
];

/** 解析并校验零代码 JSON 插件（.harp-plugin.json） */
export function parseJsonPlugin(jsonText: string): HarpStudioPlugin {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new Error('JSON 格式无效，请检查语法');
  }
  if (!raw || typeof raw !== 'object') {
    throw new Error('插件 JSON 必须是一个对象');
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || !obj.id.trim()) {
    throw new Error('插件 JSON 缺少有效的 id 字段');
  }
  if (typeof obj.name !== 'string' || !obj.name.trim()) {
    throw new Error('插件 JSON 缺少有效的 name 字段');
  }

  if (obj.themes !== undefined) {
    if (!Array.isArray(obj.themes)) {
      throw new Error('themes 字段必须为数组');
    }
    for (const th of obj.themes) {
      if (!th || typeof th !== 'object') throw new Error('theme 项格式无效');
      const tObj = th as Record<string, unknown>;
      if (typeof tObj.id !== 'string' || typeof tObj.name !== 'string') {
        throw new Error('theme 必须包含 id 与 name');
      }
      const vars = tObj.vars as Record<string, unknown> | undefined;
      if (!vars || typeof vars !== 'object') {
        throw new Error(`主题 ${tObj.name} 缺少 vars 对象`);
      }
      for (const k of REQUIRED_THEME_VARS) {
        if (typeof vars[k] !== 'string' || !vars[k]) {
          throw new Error(`主题 ${tObj.name} 缺少颜色变量 vars.${k}`);
        }
      }
    }
  }

  return {
    id: obj.id.trim(),
    name: obj.name.trim(),
    version: typeof obj.version === 'string' && obj.version.trim() ? obj.version.trim() : '1.0.0',
    author: typeof obj.author === 'string' && obj.author.trim() ? obj.author.trim() : 'Community',
    description: typeof obj.description === 'string' ? obj.description : 'JSON 配置扩展插件',
    presets: Array.isArray(obj.presets) ? (obj.presets as DspPreset[]) : undefined,
    tunings: Array.isArray(obj.tunings) ? (obj.tunings as PluginTuningExtension[]) : undefined,
    themes: Array.isArray(obj.themes) ? (obj.themes as PluginTheme[]) : undefined,
    tabs: Array.isArray(obj.tabs) ? (obj.tabs as PluginTabSong[]) : undefined,
    metronomePresets: Array.isArray(obj.metronomePresets)
      ? (obj.metronomePresets as PluginMetronomePreset[])
      : undefined,
  };
}

/** 将插件中的纯配置部分导出为可分享的 .harp-plugin.json 字符串 */
export function serializePluginToJson(plugin: HarpStudioPlugin): string {
  const payload: Record<string, unknown> = {
    id: plugin.id,
    name: plugin.name,
    version: plugin.version,
    author: plugin.author,
    description: plugin.description,
  };
  if (plugin.presets?.length) payload.presets = plugin.presets;
  if (plugin.tunings?.length) payload.tunings = plugin.tunings;
  if (plugin.themes?.length) payload.themes = plugin.themes;
  if (plugin.tabs?.length) payload.tabs = plugin.tabs;
  if (plugin.metronomePresets?.length) payload.metronomePresets = plugin.metronomePresets;
  return JSON.stringify(payload, null, 2);
}

export interface OnlinePluginCatalogItem {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  tags: string[];
  downloadUrl?: string;
  pluginJson?: Record<string, unknown>;
}

/** 解析在线插件/曲谱仓库 index.json 列表 */
export function parsePluginCatalogJson(rawText: string): OnlinePluginCatalogItem[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('仓库索引 JSON 格式无效');
  }
  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).plugins)
      ? ((parsed as Record<string, unknown>).plugins as unknown[])
      : null;

  if (!list) {
    throw new Error('仓库索引必须为数组或包含 plugins 数组的对象');
  }

  const items: OnlinePluginCatalogItem[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;
    if (typeof obj.id !== 'string' || !obj.id.trim()) continue;
    if (typeof obj.name !== 'string' || !obj.name.trim()) continue;
    const downloadUrl =
      typeof obj.downloadUrl === 'string' && obj.downloadUrl.trim()
        ? obj.downloadUrl.trim()
        : undefined;
    const pluginJson =
      obj.pluginJson && typeof obj.pluginJson === 'object'
        ? (obj.pluginJson as Record<string, unknown>)
        : undefined;
    if (!downloadUrl && !pluginJson) continue;
    items.push({
      id: obj.id.trim(),
      name: obj.name.trim(),
      version: typeof obj.version === 'string' && obj.version.trim() ? obj.version.trim() : '1.0.0',
      author: typeof obj.author === 'string' && obj.author.trim() ? obj.author.trim() : 'Community',
      description: typeof obj.description === 'string' ? obj.description : '',
      tags: Array.isArray(obj.tags) ? obj.tags.filter((x): x is string => typeof x === 'string') : [],
      downloadUrl,
      pluginJson,
    });
  }
  return items;
}
