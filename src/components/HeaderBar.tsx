import React from 'react';
import {
  Mic,
  Headphones,
  Palette,
  Globe,
  HelpCircle,
  Puzzle,
  Footprints,
  Smartphone,
  Volume2,
  ChevronDown,
  Settings2,
} from 'lucide-react';
import { AudioInputDevice, AudioOutputDevice, MeterAndPitchFrame } from '../audio/AudioEngine';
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
export type UiMode = 'simple' | 'advanced';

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
  onSwitchToMobile?: () => void;
  onOpenHelp: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  t,
  uiMode,
  onChangeUiMode,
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
  onSwitchToMobile,
  onOpenHelp,
}) => {
  const [openMenu, setOpenMenu] = React.useState<'harp' | 'prefs' | null>(null);
  const headerRef = React.useRef<HTMLElement | null>(null);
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

  React.useEffect(() => {
    if (!window.harpDesktop?.setTitleBarTheme) return;
    const resolved: 'dark' | 'light' | 'vintage' =
      themePref === 'light'
        ? 'light'
        : themePref === 'vintage'
          ? 'vintage'
          : themePref === 'dark'
            ? 'dark'
            : typeof window !== 'undefined' &&
                window.matchMedia?.('(prefers-color-scheme: light)').matches
              ? 'light'
              : 'dark';
    window.harpDesktop.setTitleBarTheme(resolved);
  }, [themePref]);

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

  const isElectron =
    typeof navigator !== 'undefined' && navigator.userAgent.includes('Electron');
  const isMacElectron =
    isElectron && typeof navigator !== 'undefined' && navigator.userAgent.includes('Mac');

  return (
    <header
      ref={headerRef}
      className={`hs-titlebar-drag relative z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#283042] bg-[#141821] py-2.5 backdrop-blur-md ${
        isMacElectron ? 'pl-20 pr-5' : isElectron ? 'pl-5 pr-36' : 'px-5'
      }`}
    >
      {/* 左侧：品牌标识 + 简洁/高级切换 */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 text-sm font-black text-white shadow-[0_0_14px_rgba(56,189,248,0.35)]">
            H
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-wide text-slate-100 leading-tight">
              HarpStudio
            </h1>
            <p className="text-[10px] text-slate-400 leading-tight">{t.appSubtitle}</p>
          </div>
        </div>

        <div className="inline-flex rounded-full border border-[#283042] bg-[#0c0e14] p-0.5">
          <button
            onClick={() => onChangeUiMode('simple')}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
              uiMode === 'simple'
                ? 'bg-sky-500/20 text-sky-300 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.simpleMode}
          </button>
          <button
            onClick={() => onChangeUiMode('advanced')}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
              uiMode === 'advanced'
                ? 'bg-sky-500/20 text-sky-300 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.advancedMode}
          </button>
        </div>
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
        <button
          onClick={onOpenPedal}
          title="MIDI / 蓝牙脚踏开关设置"
          className="inline-flex items-center gap-1 rounded-full border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-300 hover:border-sky-400 hover:text-sky-300 transition"
        >
          <Footprints className="h-3.5 w-3.5" />
          <span>脚踏</span>
          {midiDeviceCount > 0 && (
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          )}
        </button>

        <button
          onClick={onOpenPlugins}
          className="inline-flex items-center gap-1 rounded-full border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-300 hover:border-sky-400 hover:text-sky-300 transition"
        >
          <Puzzle className="h-3.5 w-3.5" />
          {t.pluginsBtn}
        </button>

        {/* 音频设备 & 外观偏好弹出面板 */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'prefs' ? null : 'prefs'))}
            title="音频设备、试音、主题与语言设置"
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs transition ${
              openMenu === 'prefs'
                ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-sky-400 hover:text-sky-300'
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span>设备/偏好</span>
          </button>

          {openMenu === 'prefs' && (
            <div className="hs-titlebar-no-drag hs-fade-in absolute right-0 top-full mt-2 w-80 rounded-2xl border border-[#283042] bg-[#141821] p-4 shadow-2xl space-y-3 z-50 text-xs">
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

              {onSwitchToMobile && (
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onSwitchToMobile();
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#283042] bg-[#0c0e14] py-1.5 text-xs text-slate-300 hover:border-sky-400 hover:text-sky-300 transition"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>切换至手机 4-Tab 移动布局</span>
                </button>
              )}
            </div>
          )}
        </div>

        <button
          onClick={onOpenHelp}
          className="inline-flex items-center gap-1 rounded-full border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-300 hover:border-sky-400 hover:text-sky-300 transition"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          {t.helpBtn}
        </button>
      </div>
    </header>
  );
};
