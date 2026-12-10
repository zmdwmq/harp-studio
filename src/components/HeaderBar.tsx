import React from 'react';
import {
  Mic,
  Headphones,
  Palette,
  Globe,
  HelpCircle,
  Puzzle,
  Footprints,
  Volume2,
  ChevronDown,
  Settings2,
  Minus,
  Square,
  Copy,
  X,
  Maximize2,
  Minimize2,
  Keyboard,
  Sparkles,
  SlidersHorizontal,
  Eye,
  Check,
} from 'lucide-react';
import { invokeTauriCommand, isTauriRuntime } from '../adapters/platformAdapter';
import { AudioInputDevice, AudioOutputDevice, MeterAndPitchFrame } from '../audio/AudioEngine';
import { InputChannelMode } from '../audio/recorderWorklet';
import {
  ChromaticTuning,
  DiatonicTuning,
  HARMONICA_KEYS,
  HarmonicaKey,
  HarmonicaType,
} from '../core/harmonicaMap';
import { AppLocale, I18nDict, LOCALE_OPTIONS } from '../core/i18n';
import { PluginTheme, PluginTuningExtension } from '../core/pluginSystem';

export type ThemePreference = 'system' | 'dark' | 'light' | 'vintage' | (string & {});
export type UiMode = 'simple' | 'advanced' | 'elder';
export type WorkspaceView = 'all' | 'practice' | 'record';

const HARMONICA_TYPE_IDS: HarmonicaType[] = [
  'diatonic10',
  'chromatic12',
  'chromatic14',
  'chromatic16',
  'tremolo24',
];

interface HeaderBarProps {
  t: I18nDict;
  uiMode: UiMode;
  onChangeUiMode: (mode: UiMode) => void;
  workspaceView?: WorkspaceView;
  onChangeWorkspaceView?: (view: WorkspaceView) => void;
  harpType: HarmonicaType;
  harpKey: HarmonicaKey;
  diatonicTuning: DiatonicTuning;
  chromaticTuning: ChromaticTuning;
  onChangeHarpType: (type: HarmonicaType) => void;
  onChangeHarpKey: (key: HarmonicaKey) => void;
  onChangeDiatonicTuning: (tuning: DiatonicTuning) => void;
  onChangeChromaticTuning: (tuning: ChromaticTuning) => void;
  pluginTunings?: PluginTuningExtension[];
  selectedPluginTuningId?: string | null;
  onSelectPluginTuning?: (id: string | null) => void;
  devices: AudioInputDevice[];
  selectedDeviceId: string;
  onSelectDevice: (id: string) => void;
  outputDevices?: AudioOutputDevice[];
  selectedOutputDeviceId?: string;
  onSelectOutputDevice?: (id: string) => void;
  onTestAudioOutput?: () => void;
  micActive: boolean;
  onToggleMic: () => void;
  meter: MeterAndPitchFrame;
  monitorEnabled: boolean;
  onToggleMonitor: () => void;
  themePref: ThemePreference;
  pluginThemes?: PluginTheme[];
  onChangeTheme: (theme: ThemePreference) => void;
  locale: AppLocale;
  onChangeLocale: (locale: AppLocale) => void;
  onOpenPlugins: () => void;
  onOpenPedal: () => void;
  midiDeviceCount?: number;
  audioBackend?: 'webaudio' | 'wasapi';
  onChangeAudioBackend?: (backend: 'webaudio' | 'wasapi') => void;
  inputChannelMode?: InputChannelMode;
  onChangeInputChannelMode?: (mode: InputChannelMode) => void;
  wasapiBufferFrames?: number;
  onChangeWasapiBufferFrames?: (frames: number) => void;
  onOpenHelp: () => void;
  focusStage?: boolean;
  onToggleFocusStage?: () => void;
  reducedMotion?: boolean;
  onToggleReducedMotion?: () => void;
  onOpenShortcuts?: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  t,
  uiMode,
  onChangeUiMode,
  workspaceView = 'all',
  onChangeWorkspaceView,
  harpType,
  harpKey,
  diatonicTuning,
  chromaticTuning,
  onChangeHarpType,
  onChangeHarpKey,
  onChangeDiatonicTuning,
  onChangeChromaticTuning,
  pluginTunings = [],
  selectedPluginTuningId = null,
  onSelectPluginTuning,
  devices,
  selectedDeviceId,
  onSelectDevice,
  outputDevices = [],
  selectedOutputDeviceId = '',
  onSelectOutputDevice,
  onTestAudioOutput,
  micActive,
  onToggleMic,
  meter,
  monitorEnabled,
  onToggleMonitor,
  themePref,
  pluginThemes = [],
  onChangeTheme,
  locale,
  onChangeLocale,
  onOpenPlugins,
  onOpenPedal,
  midiDeviceCount = 0,
  audioBackend = 'webaudio',
  onChangeAudioBackend,
  inputChannelMode = 'ch1',
  onChangeInputChannelMode,
  wasapiBufferFrames = 0,
  onChangeWasapiBufferFrames,
  onOpenHelp,
  focusStage = false,
  onToggleFocusStage,
  reducedMotion = false,
  onToggleReducedMotion,
  onOpenShortcuts,
}) => {
  const [openMenu, setOpenMenu] = React.useState<'harp' | 'prefs' | 'uiMode' | null>(null);
  const [prefsAlign, setPrefsAlign] = React.useState<'left' | 'right'>('right');
  const headerRef = React.useRef<HTMLElement | null>(null);
  const prefsBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const meterPct = Math.min(100, Math.round(meter.rms * 320));

  React.useEffect(() => {
    if (!openMenu) return;
    const onDocClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', onDocClick);
    return () => window.removeEventListener('mousedown', onDocClick);
  }, [openMenu]);

  const activePluginTuning = selectedPluginTuningId
    ? pluginTunings.find((pt) => pt.id === selectedPluginTuningId)
    : undefined;
  const tuningSummary = activePluginTuning
    ? activePluginTuning.name
    : harpType === 'diatonic10'
      ? diatonicTuning.toUpperCase()
      : harpType === 'tremolo24'
        ? '24孔标准'
        : chromaticTuning.toUpperCase();

  const isTauri = isTauriRuntime();
  const [isMaximized, setIsMaximized] = React.useState(false);

  React.useEffect(() => {
    if (!isTauri) return;
    const syncMaximized = () => {
      void invokeTauriCommand<boolean>('window_is_maximized').then((val) => {
        setIsMaximized(Boolean(val));
      });
    };
    syncMaximized();
    window.addEventListener('resize', syncMaximized);
    return () => window.removeEventListener('resize', syncMaximized);
  }, [isTauri]);
  return (
    <header
      ref={headerRef}
      data-tauri-drag-region={isTauri ? true : undefined}
      className="hs-titlebar-drag relative z-30 flex flex-nowrap items-start justify-between gap-3 border-b border-[#283042] bg-[#141821] px-5 py-2.5 backdrop-blur-md"
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3">
      {/* 左侧：品牌标识 + 简洁/高级切换 */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2.5">
          <img
            src="./icon.png"
            alt="HarpStudio"
            className="h-8 w-8 rounded-xl object-cover shadow-[0_0_14px_rgba(56,189,248,0.28)]"
          />
          <div>
            <h1 className="text-sm font-bold tracking-wide text-slate-100 leading-tight">
              HarpStudio
            </h1>
            <p className="text-[10px] text-slate-400 leading-tight">{t.appSubtitle}</p>
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'uiMode' ? null : 'uiMode'))}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#283042] bg-[#0c0e14] px-3 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400/60 transition"
            title="切换界面模式"
          >
            {uiMode === 'simple' && <Sparkles className="h-3.5 w-3.5 text-sky-400" />}
            {uiMode === 'advanced' && <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-400" />}
            {uiMode === 'elder' && <Eye className="h-3.5 w-3.5 text-emerald-400" />}
            <span>
              {uiMode === 'simple'
                ? t.simpleMode
                : uiMode === 'advanced'
                  ? t.advancedMode
                  : t.elderMode}
            </span>
            <ChevronDown className="h-3 w-3 text-slate-400" />
          </button>

          {openMenu === 'uiMode' && (
            <div className="absolute left-0 top-full z-50 mt-1.5 w-64 rounded-xl border border-[#283042] bg-[#141821] p-1.5 shadow-2xl">
              {(
                [
                  {
                    id: 'simple' as UiMode,
                    label: t.simpleMode,
                    desc: '清爽练习界面，专注吹奏与录音',
                    icon: <Sparkles className="h-4 w-4 text-sky-400" />,
                    activeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
                  },
                  {
                    id: 'advanced' as UiMode,
                    label: t.advancedMode,
                    desc: '完整工作台：简谱跟吹、多轨、练耳、插件',
                    icon: <SlidersHorizontal className="h-4 w-4 text-indigo-400" />,
                    activeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
                  },
                  {
                    id: 'elder' as UiMode,
                    label: t.elderMode,
                    desc: '大字暖纸护眼，精简参数、易看易点',
                    icon: <Eye className="h-4 w-4 text-emerald-400" />,
                    activeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
                  },
                ]
              ).map((item) => {
                const active = uiMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onChangeUiMode(item.id);
                      setOpenMenu(null);
                    }}
                    className={`flex w-full items-start gap-2.5 rounded-lg border px-2.5 py-2 text-left transition ${
                      active
                        ? item.activeClass
                        : 'border-transparent text-slate-200 hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">{item.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span>{item.label}</span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </span>
                      <span className="mt-0.5 block whitespace-normal text-[10px] leading-snug text-slate-400">
                        {item.desc}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {uiMode !== 'elder' && onChangeWorkspaceView && (
          <div
            className="hs-titlebar-no-drag inline-flex items-center rounded-full border border-[#283042] bg-[#0c0e14] p-0.5 text-[11px]"
            role="group"
            aria-label="工作区视图聚焦"
          >
            {(
              [
                {
                  id: 'all' as WorkspaceView,
                  label: '全部',
                  tip: '完整工作台：练琴面板与右侧录音导出台同屏展示',
                },
                {
                  id: 'practice' as WorkspaceView,
                  label: '练琴',
                  tip: '练琴聚焦：隐藏右栏录制控制台，专注波形/口琴/节拍与跟吹',
                },
                {
                  id: 'record' as WorkspaceView,
                  label: '录音',
                  tip: '录音翻奏聚焦：隐藏练琴扩展卡，聚焦伴奏、调音台、多轨与导出',
                },
              ]
            ).map((opt) => {
              const active = workspaceView === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.tip}
                  onClick={() => onChangeWorkspaceView(opt.id)}
                  className={`whitespace-nowrap rounded-full px-2.5 py-0.5 font-medium transition ${
                    active
                      ? 'bg-sky-500/20 text-sky-300 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 中间：口琴配置胶囊 + 麦克风与电平 */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'harp' ? null : 'harp'))}
            className="inline-flex items-center gap-2 rounded-full border border-[#283042] bg-[#0c0e14] px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/60 transition"
          >
            <span className="text-sky-300 font-semibold">{t.harpTypes[harpType]}</span>
            <span className="text-slate-600">·</span>
            <span className="font-mono font-bold text-amber-300">{harpKey}</span>
            <span className="text-slate-600">·</span>
            <span className="text-[11px] text-slate-400">{tuningSummary}</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {openMenu === 'harp' && (
            <div className="hs-titlebar-no-drag hs-fade-in absolute left-0 top-full mt-2 w-72 rounded-2xl border border-[#283042] bg-[#141821] p-3.5 shadow-2xl space-y-2.5 z-50">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                口琴型号与调性配置
              </div>
              <div className="space-y-2 text-xs">
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-400">口琴类型</span>
                  <select
                    value={harpType}
                    onChange={(e) => onChangeHarpType(e.target.value as HarmonicaType)}
                    className="w-full rounded-lg border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    {HARMONICA_TYPE_IDS.map((id) => (
                      <option key={id} value={id}>
                        {t.harpTypes[id]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-400">口琴调性</span>
                  <select
                    value={harpKey}
                    onChange={(e) => onChangeHarpKey(e.target.value as HarmonicaKey)}
                    className="w-full rounded-lg border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    {HARMONICA_KEYS.map((k) => (
                      <option key={k.key} value={k.key}>
                        {k.key} 调
                      </option>
                    ))}
                  </select>
                </label>

                {harpType === 'diatonic10' && (
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">十孔调弦排列</span>
                    <select
                      value={
                        selectedPluginTuningId &&
                        pluginTunings.some(
                          (pt) => pt.id === selectedPluginTuningId && pt.targetType === 'diatonic10'
                        )
                          ? `plugin:${selectedPluginTuningId}`
                          : diatonicTuning
                      }
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v.startsWith('plugin:')) {
                          onSelectPluginTuning?.(v.slice(7));
                        } else {
                          onSelectPluginTuning?.(null);
                          onChangeDiatonicTuning(v as DiatonicTuning);
                        }
                      }}
                      className="w-full rounded-lg border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-200"
                    >
                      <option value="richter">Richter (标准)</option>
                      <option value="paddy">Paddy Richter</option>
                      <option value="country">Country (乡村)</option>
                      <option value="melody_maker">Melody Maker (MM)</option>
                      <option value="natural_minor">Natural Minor (自然小调)</option>
                      {pluginTunings
                        .filter((pt) => pt.targetType === 'diatonic10')
                        .map((pt) => (
                          <option key={pt.id} value={`plugin:${pt.id}`}>
                            [插件] {pt.name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}

                {(harpType === 'chromatic12' ||
                  harpType === 'chromatic14' ||
                  harpType === 'chromatic16') && (
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">半音阶调弦</span>
                    <select
                      value={
                        selectedPluginTuningId &&
                        pluginTunings.some(
                          (pt) => pt.id === selectedPluginTuningId && pt.targetType === harpType
                        )
                          ? `plugin:${selectedPluginTuningId}`
                          : chromaticTuning
                      }
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v.startsWith('plugin:')) {
                          onSelectPluginTuning?.(v.slice(7));
                        } else {
                          onSelectPluginTuning?.(null);
                          onChangeChromaticTuning(v as ChromaticTuning);
                        }
                      }}
                      className="w-full rounded-lg border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-200"
                    >
                      <option value="solo">Solo (标准)</option>
                      <option value="c6">C6 (爵士六和弦)</option>
                      {pluginTunings
                        .filter((pt) => pt.targetType === harpType)
                        .map((pt) => (
                          <option key={pt.id} value={`plugin:${pt.id}`}>
                            [插件] {pt.name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 麦克风开关 + 实时 VU 电平 */}
        <div className="flex items-center gap-2 rounded-full border border-[#283042] bg-[#0c0e14] p-1 pr-3">
          <button
            onClick={onToggleMic}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
              micActive
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
            }`}
          >
            <Mic className="h-3.5 w-3.5" />
            {micActive ? t.micOn : t.micOff}
          </button>

          <div className="flex items-center gap-1.5">
            <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-75 ${
                  meter.clipping
                    ? 'bg-rose-500'
                    : meterPct > 75
                      ? 'bg-amber-400'
                      : 'bg-gradient-to-r from-emerald-400 to-sky-400'
                }`}
                style={{ width: `${meterPct}%` }}
              />
            </div>
            <span
              className={`h-2 w-2 rounded-full ${
                meter.clipping ? 'bg-rose-500 animate-ping' : 'bg-slate-700'
              }`}
            />
          </div>
        </div>

        {uiMode === 'advanced' && (
          <button
            onClick={onToggleMonitor}
            title={t.monitorTip}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs border transition ${
              monitorEnabled
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border-[#283042] bg-[#0c0e14] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Headphones className="h-3.5 w-3.5" />
            {monitorEnabled ? t.monitorOn : t.monitorOff}
          </button>
        )}
      </div>

      {/* 右侧：快捷功能图标与音频/偏好设置弹窗 */}
      <div className="flex flex-wrap items-center gap-1.5">
        {onToggleFocusStage && (
          <button
            type="button"
            onClick={onToggleFocusStage}
            title={focusStage ? '退出专注舞台模式 (F)' : '专注练琴舞台：隐藏右侧台并压缩伴奏条 (F)'}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs transition ${
              focusStage
                ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-sky-400 hover:text-sky-300'
            }`}
          >
            {focusStage ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span className="hidden 2xl:inline">{focusStage ? '退出专注' : '专注舞台'}</span>
          </button>
        )}

        <button
          onClick={onOpenPlugins}
          title={t.pluginsBtn}
          className="inline-flex items-center gap-1 rounded-full border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-300 hover:border-sky-400 hover:text-sky-300 transition"
        >
          <Puzzle className="h-3.5 w-3.5" />
          <span className="hidden 2xl:inline">{t.pluginsBtn}</span>
        </button>

        {/* 音频设备 & 外观偏好弹出面板 */}
        <div className="relative">
          <button
            ref={prefsBtnRef}
            type="button"
            onClick={() => {
              if (openMenu !== 'prefs' && prefsBtnRef.current) {
                const rect = prefsBtnRef.current.getBoundingClientRect();
                setPrefsAlign(rect.right < 340 ? 'left' : 'right');
              }
              setOpenMenu((m) => (m === 'prefs' ? null : 'prefs'));
            }}
            title="音频设备、脚踏开关、主题与语言设置"
            className={`relative inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs transition ${
              openMenu === 'prefs'
                ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-sky-400 hover:text-sky-300'
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span className="hidden 2xl:inline">全局设置</span>
            {midiDeviceCount > 0 && (
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" title="已连接 MIDI 脚踏" />
            )}
          </button>

          {openMenu === 'prefs' && (
            <div
              className={`hs-titlebar-no-drag hs-fade-in absolute ${
                prefsAlign === 'left' ? 'left-0' : 'right-0'
              } top-full mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#283042] bg-[#141821] p-4 shadow-2xl space-y-3 z-50 text-xs`}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                音频设备与系统偏好
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-slate-400">输入设备（麦克风 / 声卡）</span>
                <select
                  value={selectedDeviceId}
                  onChange={(e) => onSelectDevice(e.target.value)}
                  className="w-full rounded-lg border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-200"
                >
                  {devices.length === 0 ? (
                    <option value="">{t.defaultMic}</option>
                  ) : (
                    devices.map((d) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label}
                      </option>
                    ))
                  )}
                </select>
              </label>

              <div className="space-y-1">
                <span className="text-[11px] text-slate-400">输出设备（扬声器 / 耳机）</span>
                <div className="flex items-center gap-1.5">
                  <select
                    value={selectedOutputDeviceId}
                    onChange={(e) => onSelectOutputDevice?.(e.target.value)}
                    disabled={outputDevices.length === 0}
                    className="flex-1 min-w-0 rounded-lg border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-200 disabled:opacity-50"
                  >
                    {outputDevices.length === 0 ? (
                      <option value="">系统默认输出</option>
                    ) : (
                      outputDevices.map((d) => (
                        <option key={d.deviceId} value={d.deviceId}>
                          {d.label}
                        </option>
                      ))
                    )}
                  </select>
                  {onTestAudioOutput && (
                    <button
                      type="button"
                      onClick={onTestAudioOutput}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/25"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      试音
                    </button>
                  )}
                </div>
              </div>

              {isTauri && onChangeAudioBackend && (
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-400">音频采集引擎 (Windows)</span>
                  <select
                    value={audioBackend}
                    onChange={(e) =>
                      onChangeAudioBackend(e.target.value as 'webaudio' | 'wasapi')
                    }
                    className="w-full rounded-lg border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <option value="webaudio">WebAudio (默认实时效果链)</option>
                    <option value="wasapi">原生 WASAPI (cpal 低延迟采集)</option>
                  </select>
                </label>
              )}

              {isTauri && audioBackend === 'wasapi' && onChangeWasapiBufferFrames && (
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-400">WASAPI 缓冲帧数 (低延迟调节)</span>
                  <select
                    value={wasapiBufferFrames}
                    onChange={(e) => onChangeWasapiBufferFrames(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <option value={0}>系统默认 (最稳)</option>
                    <option value={512}>512 samples (~10.7ms)</option>
                    <option value={256}>256 samples (~5.3ms)</option>
                    <option value={128}>128 samples (~2.7ms 超低延迟)</option>
                    <option value={64}>64 samples (~1.3ms 极速声卡)</option>
                  </select>
                </label>
              )}

              {onChangeInputChannelMode && (
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-400">声卡输入通道</span>
                  <select
                    value={inputChannelMode}
                    onChange={(e) => onChangeInputChannelMode(e.target.value as InputChannelMode)}
                    className="w-full rounded-lg border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <option value="ch1">通道 1 (左声道 / 单声道默认)</option>
                    <option value="ch2">通道 2 (右声道 / 双口声卡 Input 2)</option>
                    <option value="mix">立体声混合 (Ch1 + Ch2 平均)</option>
                  </select>
                </label>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="block space-y-1">
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <Palette className="h-3 w-3" /> 界面主题
                  </span>
                  <select
                    value={themePref}
                    onChange={(e) => onChangeTheme(e.target.value as ThemePreference)}
                    className="w-full rounded-lg border border-[#283042] bg-[#0c0e14] px-2 py-1.5 text-xs text-slate-200"
                  >
                    <option value="system">{t.themeSystem}</option>
                    <option value="dark">{t.themeDark}</option>
                    <option value="light">{t.themeLight}</option>
                    <option value="vintage">{t.themeVintage}</option>
                    {pluginThemes.map((pt) => (
                      <option key={pt.id} value={pt.id}>
                        {pt.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <Globe className="h-3 w-3" /> 语言
                  </span>
                  <select
                    value={locale}
                    onChange={(e) => onChangeLocale(e.target.value as AppLocale)}
                    className="w-full rounded-lg border border-[#283042] bg-[#0c0e14] px-2 py-1.5 text-xs text-slate-200"
                  >
                    {LOCALE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenPedal();
                }}
                className="flex w-full items-center justify-between rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-2 text-xs text-slate-300 hover:border-sky-400 hover:text-sky-300 transition"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Footprints className="h-3.5 w-3.5 text-sky-400" />
                  MIDI / 蓝牙脚踏开关映射
                </span>
                <span className="text-[10px] text-slate-400">
                  {midiDeviceCount > 0 ? `已连 ${midiDeviceCount} 台` : '配置'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                {onToggleReducedMotion && (
                  <button
                    type="button"
                    onClick={onToggleReducedMotion}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] transition ${
                      reducedMotion
                        ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                        : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-sky-400'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="h-3 w-3" />
                      减弱动效
                    </span>
                    <span>{reducedMotion ? '开' : '关'}</span>
                  </button>
                )}

                {onOpenShortcuts && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenShortcuts();
                    }}
                    className="flex items-center justify-between rounded-lg border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-sky-400 hover:text-sky-300 transition"
                  >
                    <span className="inline-flex items-center gap-1">
                      <Keyboard className="h-3 w-3 text-sky-400" />
                      快捷键
                    </span>
                    <kbd className="rounded bg-slate-800 px-1 font-mono text-[10px] text-slate-300">?</kbd>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <button
          onClick={onOpenHelp}
          title={t.helpBtn}
          className="inline-flex items-center gap-1 rounded-full border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-300 hover:border-sky-400 hover:text-sky-300 transition"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          <span className="hidden 2xl:inline">{t.helpBtn}</span>
        </button>
      </div>
      </div>

      {isTauri && (
        <div className="hs-titlebar-no-drag ml-1 flex shrink-0 items-center gap-1 self-start border-l border-[#283042] pl-2.5 pt-0.5">
          <button
            type="button"
            onClick={() => void invokeTauriCommand('window_minimize')}
            title="最小化"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-slate-100 transition"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              void invokeTauriCommand<boolean>('window_toggle_maximize').then((val) => {
                setIsMaximized(Boolean(val));
              })
            }
            title={isMaximized ? '向下还原' : '最大化'}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-slate-100 transition"
          >
            {isMaximized ? <Copy className="h-3 w-3 -scale-x-100" /> : <Square className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={() => void invokeTauriCommand('window_close')}
            title="关闭窗口"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/80 hover:text-white transition"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </header>
  );
};
