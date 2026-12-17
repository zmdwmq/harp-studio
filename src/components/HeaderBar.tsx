import React from 'react';
import {
  ChevronDown,
  Copy,
  Crown,
  HelpCircle,
  Maximize2,
  Mic,
  Minimize2,
  Minus,
  Puzzle,
  Settings2,
  Square,
  X,
} from 'lucide-react';
import { invokeTauriCommand, isTauriRuntime } from '../adapters/platformAdapter';
import { AudioInputDevice, AudioOutputDevice, MeterAndPitchFrame } from '../audio/AudioEngine';
import { InputChannelMode } from '../audio/recorderWorklet';
import {
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaKey,
  HarmonicaType,
} from '../core/harmonicaMap';
import { AppLocale, I18nDict } from '../core/i18n';
import { useLicense } from '../core/license';
import { PluginTheme, PluginTuningExtension } from '../core/pluginSystem';
import { UiScaleTier } from '../core/uiScale';
import { UiExperienceMode, getExperienceModeVisibility } from '../core/experienceMode';
import { HeaderHarpPopover } from './header/HeaderHarpPopover';
import { HeaderPrefsPopover, PrefsPopoverPos } from './header/HeaderPrefsPopover';
import { PracticeGoalPill } from './header/PracticeGoalPill';
import { Button } from './ui';

const LazyUserBackupModal = React.lazy(() =>
  import('./UserBackupModal').then((m) => ({ default: m.UserBackupModal })),
);

export type ThemePreference = 'system' | 'dark' | 'light' | 'warm_paper' | 'vintage' | (string & {});
export type WorkspaceView = 'all' | 'practice' | 'record';

interface HeaderBarProps {
  t: I18nDict;
  onApplyComfortPreset?: () => void;
  uiScale?: UiScaleTier;
  onChangeUiScale?: (scale: UiScaleTier) => void;
  experienceMode?: UiExperienceMode;
  onChangeExperienceMode?: (mode: UiExperienceMode) => void;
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
  onOpenPracticeStats?: () => void;
  onOpenLicense?: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  t,
  onApplyComfortPreset,
  uiScale = 'standard',
  onChangeUiScale,
  experienceMode = 'studio',
  onChangeExperienceMode,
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
  onOpenPracticeStats,
  onOpenLicense,
}) => {
  const { isPro } = useLicense();
  const modeVisibility = getExperienceModeVisibility(experienceMode);
  const [openMenu, setOpenMenu] = React.useState<'harp' | 'prefs' | null>(null);
  const [showBackupModal, setShowBackupModal] = React.useState(false);
  const [prefsPos, setPrefsPos] = React.useState<PrefsPopoverPos | null>(null);
  const headerRef = React.useRef<HTMLElement | null>(null);
  const prefsBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const prefsMenuRef = React.useRef<HTMLDivElement | null>(null);
  const meterPct = Math.min(100, Math.round(meter.rms * 320));

  const computePrefsPos = React.useCallback(() => {
    if (!prefsBtnRef.current || typeof window === 'undefined') return null;
    const rect = prefsBtnRef.current.getBoundingClientRect();
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const width = Math.min(320, Math.max(240, vw - 24));
    const top = Math.max(12, rect.bottom + 8);
    const left = Math.max(12, Math.min(rect.right - width, vw - width - 12));
    const maxHeight = Math.max(220, vh - top - 16);
    return { top, left, width, maxHeight };
  }, []);

  React.useEffect(() => {
    if (!openMenu) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideHeader = headerRef.current?.contains(target) ?? false;
      const insidePrefsMenu = prefsMenuRef.current?.contains(target) ?? false;
      if (!insideHeader && !insidePrefsMenu) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', onDocClick);
    return () => window.removeEventListener('mousedown', onDocClick);
  }, [openMenu]);

  React.useEffect(() => {
    if (openMenu !== 'prefs') return;
    const syncPos = () => {
      const next = computePrefsPos();
      if (next) setPrefsPos(next);
    };
    syncPos();
    const rafId = window.requestAnimationFrame(syncPos);
    window.addEventListener('resize', syncPos);
    const ro =
      typeof ResizeObserver !== 'undefined' && headerRef.current
        ? new ResizeObserver(syncPos)
        : null;
    if (ro && headerRef.current) ro.observe(headerRef.current);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncPos);
      ro?.disconnect();
    };
  }, [openMenu, uiScale, workspaceView, locale, computePrefsPos]);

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
      className="hs-titlebar-drag relative z-30 flex flex-nowrap items-start justify-between gap-2.5 border-b border-hs-border bg-hs-panel px-4 py-2"
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2.5 gap-y-1.5">
        {/* 左侧：品牌标识 + 界面模式 + 工作区视图聚焦 */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2">
            <img
              src="./icon.png"
              alt="HarpStudio"
              className="h-8 w-8 rounded-hs-card object-cover shadow-hs-glow"
            />
            <div>
              <h1 className="text-hs-md font-bold tracking-wide text-hs-text leading-tight">
                HarpStudio
              </h1>
              <p className="hidden xl:block text-hs-2xs text-hs-muted leading-tight">
                {t.appSubtitle}
              </p>
            </div>
          </div>

          {onChangeExperienceMode && (
            <div
              className="hs-titlebar-no-drag inline-flex items-center rounded-hs-pill border border-hs-border bg-hs-bg p-0.5 text-hs-xs"
              role="group"
              aria-label="界面复杂度模式"
            >
              {(
                [
                  {
                    id: 'guided' as UiExperienceMode,
                    label: '引导',
                    tip: '引导模式：隐藏专业工程参数，聚焦选琴、30天课程与跟吹练习',
                  },
                  {
                    id: 'studio' as UiExperienceMode,
                    label: '工作台',
                    tip: '完整工作台：显示录音混音、多轨叠录与全部专业音频设置',
                  },
                ]
              ).map((opt) => {
                const active = experienceMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.tip}
                    onClick={() => onChangeExperienceMode(opt.id)}
                    className={`whitespace-nowrap rounded-hs-pill px-2.5 py-0.5 font-medium transition duration-hs-fast ${
                      active ? 'bg-hs-good-soft text-hs-good-fg shadow-hs-card' : 'text-hs-muted hover:text-hs-text'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}

          {modeVisibility.showWorkspaceViewCapsule && onChangeWorkspaceView && (
            <div
              className="hs-titlebar-no-drag inline-flex items-center rounded-hs-pill border border-hs-border bg-hs-bg p-0.5 text-hs-xs"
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
                    className={`whitespace-nowrap rounded-hs-pill px-2.5 py-0.5 font-medium transition duration-hs-fast ${
                      active ? 'bg-hs-accent-soft text-hs-accent shadow-hs-card' : 'text-hs-muted hover:text-hs-text'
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
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'harp' ? null : 'harp'))}
              className="inline-flex items-center gap-2 rounded-hs-pill border border-hs-border bg-hs-surface-1 px-3.5 py-1.5 text-hs-sm font-medium text-hs-text hover:border-hs-accent/60 transition duration-hs-fast"
            >
              <span className="text-hs-accent font-semibold">{t.harpTypes[harpType]}</span>
              <span className="text-hs-muted">·</span>
              <span className="font-mono font-bold text-hs-warn-fg">{harpKey}</span>
              <span className="text-hs-muted">·</span>
              <span className="text-hs-xs text-hs-muted">{tuningSummary}</span>
              <ChevronDown className="h-3.5 w-3.5 text-hs-muted" />
            </button>

            {openMenu === 'harp' && (
              <HeaderHarpPopover
                t={t}
                harpType={harpType}
                harpKey={harpKey}
                diatonicTuning={diatonicTuning}
                chromaticTuning={chromaticTuning}
                pluginTunings={pluginTunings}
                selectedPluginTuningId={selectedPluginTuningId}
                onChangeHarpType={onChangeHarpType}
                onChangeHarpKey={onChangeHarpKey}
                onChangeDiatonicTuning={onChangeDiatonicTuning}
                onChangeChromaticTuning={onChangeChromaticTuning}
                onSelectPluginTuning={onSelectPluginTuning}
              />
            )}
          </div>

          <div className="flex items-center gap-2 rounded-hs-pill border border-hs-border bg-hs-bg p-1 pr-3">
            <Button
              onClick={onToggleMic}
              variant={micActive ? 'success' : 'primary'}
              size="sm"
              pill
              leftIcon={<Mic className="h-3.5 w-3.5" />}
              className="font-semibold"
            >
              {micActive ? t.micOn : t.micOff}
            </Button>

            <div className="flex items-center gap-1.5">
              <div className="h-2 w-20 overflow-hidden rounded-hs-pill bg-hs-surface-1 border border-hs-border">
                <div
                  className={`h-full transition-all duration-75 ${
                    meter.clipping
                      ? 'bg-hs-danger'
                      : meterPct > 75
                        ? 'bg-hs-warn'
                        : 'bg-gradient-to-r from-hs-good to-hs-accent'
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
        </div>

        {/* 右侧：快捷功能图标与音频/偏好设置弹窗 */}
        <div className="flex flex-wrap items-center gap-1.5">
          {onOpenLicense && (
            <button
              type="button"
              onClick={onOpenLicense}
              title={isPro ? t.license.statusPro : t.license.modalTitle}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-hs-pill border px-2.5 py-1 text-hs-xs font-semibold transition duration-hs-fast ${
                isPro
                  ? 'border-hs-warn/45 bg-hs-warn-soft text-hs-warn-fg hover:bg-hs-warn/25'
                  : 'border-hs-border bg-hs-surface-1 text-hs-muted hover:border-hs-warn/50 hover:text-hs-warn-fg'
              }`}
            >
              <Crown className="h-3.5 w-3.5 shrink-0" />
              <span>{isPro ? t.license.badgePro : t.license.badgeFree}</span>
            </button>
          )}
          {onOpenPracticeStats && <PracticeGoalPill onClick={onOpenPracticeStats} />}

          {onToggleFocusStage && (
            <Button
              type="button"
              variant="subtle"
              size="sm"
              pill
              active={focusStage}
              onClick={onToggleFocusStage}
              title={focusStage ? '退出专注舞台模式 (F)' : '专注练琴舞台：隐藏右侧台并压缩伴奏条 (F)'}
              leftIcon={
                focusStage ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />
              }
              className="py-1.5"
            >
              <span className="hidden 2xl:inline">{focusStage ? '退出专注' : '专注舞台'}</span>
            </Button>
          )}

          {modeVisibility.showHeaderPluginsButton && (
            <Button
              onClick={onOpenPlugins}
              variant="subtle"
              size="sm"
              pill
              title={t.pluginsBtn}
              leftIcon={<Puzzle className="h-3.5 w-3.5" />}
              className="py-1.5 text-hs-sub"
            >
              <span className="hidden 2xl:inline">{t.pluginsBtn}</span>
            </Button>
          )}

          <div className="relative">
            <Button
              ref={prefsBtnRef}
              type="button"
              variant="subtle"
              size="sm"
              pill
              active={openMenu === 'prefs'}
              onClick={() => {
                if (openMenu === 'prefs') {
                  setOpenMenu(null);
                } else {
                  setPrefsPos(computePrefsPos());
                  setOpenMenu('prefs');
                }
              }}
              title="音频设备、脚踏开关、主题与语言设置"
              leftIcon={<Settings2 className="h-3.5 w-3.5" />}
              className="py-1.5 text-hs-sub"
            >
              <span className="hidden 2xl:inline">全局设置</span>
              {midiDeviceCount > 0 && (
                <span className="h-1.5 w-1.5 rounded-full bg-hs-good" title="已连接 MIDI 脚踏" />
              )}
            </Button>

            {openMenu === 'prefs' && (
              <HeaderPrefsPopover
                t={t}
                menuRef={prefsMenuRef}
                pos={prefsPos}
                isTauri={isTauri}
                uiScale={uiScale}
                onChangeUiScale={onChangeUiScale}
                experienceMode={experienceMode}
                onChangeExperienceMode={onChangeExperienceMode}
                onApplyComfortPreset={onApplyComfortPreset}
                devices={devices}
                selectedDeviceId={selectedDeviceId}
                onSelectDevice={onSelectDevice}
                outputDevices={outputDevices}
                selectedOutputDeviceId={selectedOutputDeviceId}
                onSelectOutputDevice={onSelectOutputDevice}
                onTestAudioOutput={onTestAudioOutput}
                monitorEnabled={monitorEnabled}
                onToggleMonitor={onToggleMonitor}
                audioBackend={audioBackend}
                onChangeAudioBackend={onChangeAudioBackend}
                wasapiBufferFrames={wasapiBufferFrames}
                onChangeWasapiBufferFrames={onChangeWasapiBufferFrames}
                inputChannelMode={inputChannelMode}
                onChangeInputChannelMode={onChangeInputChannelMode}
                themePref={themePref}
                pluginThemes={pluginThemes}
                onChangeTheme={onChangeTheme}
                locale={locale}
                onChangeLocale={onChangeLocale}
                midiDeviceCount={midiDeviceCount}
                onCloseMenu={() => setOpenMenu(null)}
                onOpenPedal={onOpenPedal}
                reducedMotion={reducedMotion}
                onToggleReducedMotion={onToggleReducedMotion}
                onOpenShortcuts={onOpenShortcuts}
                onOpenBackup={() => setShowBackupModal(true)}
              />
            )}
          </div>

          <Button
            onClick={onOpenHelp}
            variant="subtle"
            size="sm"
            pill
            title={t.helpBtn}
            leftIcon={<HelpCircle className="h-3.5 w-3.5" />}
            className="py-1.5 text-hs-sub"
          >
            <span className="hidden 2xl:inline">{t.helpBtn}</span>
          </Button>
        </div>
      </div>

      {isTauri && (
        <div className="hs-titlebar-no-drag ml-1 flex shrink-0 items-center gap-1 self-start border-l border-hs-border pl-2.5 pt-0.5">
          <button
            type="button"
            onClick={() => void invokeTauriCommand('window_minimize')}
            title="最小化"
            className="rounded-hs-control p-1.5 text-hs-muted hover:bg-hs-hover hover:text-hs-text transition duration-hs-fast"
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
            className="rounded-hs-control p-1.5 text-hs-muted hover:bg-hs-hover hover:text-hs-text transition duration-hs-fast"
          >
            {isMaximized ? <Copy className="h-3 w-3 -scale-x-100" /> : <Square className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={() => void invokeTauriCommand('window_close')}
            title="关闭窗口"
            className="rounded-hs-control p-1.5 text-hs-muted hover:bg-rose-500/80 hover:text-white transition duration-hs-fast"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {showBackupModal && (
        <React.Suspense fallback={null}>
          <LazyUserBackupModal open={showBackupModal} onClose={() => setShowBackupModal(false)} />
        </React.Suspense>
      )}
    </header>
  );
};
