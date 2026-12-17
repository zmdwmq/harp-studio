import React from 'react';
import { createPortal } from 'react-dom';
import {
  Database,
  Eye,
  Footprints,
  Globe,
  Headphones,
  Keyboard,
  Music,
  Palette,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  GUIDE_INSTRUMENT_PRESETS,
  getEffectiveSoundEngineMode,
  getGuideInstrumentProgram,
  getSoundFontLoadState,
  setGuideInstrumentProgram,
  setSoundEngineMode,
  subscribeSoundFontState,
} from '../../audio/soundFontService';
import { requestProUpgrade, useLicense } from '../../core/license';
import type { AudioInputDevice, AudioOutputDevice } from '../../audio/AudioEngine';
import type { InputChannelMode } from '../../audio/recorderWorklet';
import { AppLocale, I18nDict, LOCALE_OPTIONS } from '../../core/i18n';
import type { PluginTheme } from '../../core/pluginSystem';
import { UI_SCALE_OPTIONS, UiScaleTier } from '../../core/uiScale';
import { UiExperienceMode } from '../../core/experienceMode';
import type { ThemePreference } from '../HeaderBar';
import { Button, ProBadge, SegmentedControl } from '../ui';

export interface PrefsPopoverPos {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

export interface HeaderPrefsPopoverProps {
  t: I18nDict;
  menuRef: React.RefObject<HTMLDivElement>;
  pos: PrefsPopoverPos | null;
  isTauri: boolean;
  uiScale: UiScaleTier;
  onChangeUiScale?: (scale: UiScaleTier) => void;
  experienceMode?: UiExperienceMode;
  onChangeExperienceMode?: (mode: UiExperienceMode) => void;
  onApplyComfortPreset?: () => void;
  devices: AudioInputDevice[];
  selectedDeviceId: string;
  onSelectDevice: (id: string) => void;
  outputDevices: AudioOutputDevice[];
  selectedOutputDeviceId: string;
  onSelectOutputDevice?: (id: string) => void;
  onTestAudioOutput?: () => void;
  monitorEnabled: boolean;
  onToggleMonitor: () => void;
  audioBackend: 'webaudio' | 'wasapi';
  onChangeAudioBackend?: (backend: 'webaudio' | 'wasapi') => void;
  wasapiBufferFrames: number;
  onChangeWasapiBufferFrames?: (frames: number) => void;
  inputChannelMode: InputChannelMode;
  onChangeInputChannelMode?: (mode: InputChannelMode) => void;
  themePref: ThemePreference;
  pluginThemes: PluginTheme[];
  onChangeTheme: (theme: ThemePreference) => void;
  locale: AppLocale;
  onChangeLocale: (locale: AppLocale) => void;
  midiDeviceCount: number;
  onCloseMenu: () => void;
  onOpenPedal: () => void;
  reducedMotion: boolean;
  onToggleReducedMotion?: () => void;
  onOpenShortcuts?: () => void;
  onOpenBackup?: () => void;
}

export const HeaderPrefsPopover: React.FC<HeaderPrefsPopoverProps> = ({
  t,
  menuRef,
  pos,
  isTauri,
  uiScale,
  onChangeUiScale,
  experienceMode = 'studio',
  onChangeExperienceMode,
  onApplyComfortPreset,
  devices,
  selectedDeviceId,
  onSelectDevice,
  outputDevices,
  selectedOutputDeviceId,
  onSelectOutputDevice,
  onTestAudioOutput,
  monitorEnabled,
  onToggleMonitor,
  audioBackend,
  onChangeAudioBackend,
  wasapiBufferFrames,
  onChangeWasapiBufferFrames,
  inputChannelMode,
  onChangeInputChannelMode,
  themePref,
  pluginThemes,
  onChangeTheme,
  locale,
  onChangeLocale,
  midiDeviceCount,
  onCloseMenu,
  onOpenPedal,
  reducedMotion,
  onToggleReducedMotion,
  onOpenShortcuts,
  onOpenBackup,
}) => {
  const license = useLicense();
  const [, setSfTick] = React.useState(0);
  React.useEffect(() => subscribeSoundFontState(() => setSfTick((v) => v + 1)), []);

  const effectiveSoundMode = getEffectiveSoundEngineMode();
  const guideProgram = getGuideInstrumentProgram();
  const sfLoadState = getSoundFontLoadState();

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={menuRef}
      data-hs-prefs-popover="true"
      style={
        pos
          ? {
              top: pos.top,
              left: pos.left,
              width: pos.width,
              maxHeight: pos.maxHeight,
            }
          : { top: 56, left: 12, width: 320, maxHeight: '75vh' }
      }
      className="hs-titlebar-no-drag hs-fade-in fixed z-50 overflow-y-auto rounded-hs-modal border border-hs-border bg-hs-panel p-4 shadow-hs-modal space-y-3 text-hs-sm"
    >
      <div className="text-hs-xs font-semibold uppercase tracking-wider text-hs-muted">
        音频设备与系统偏好
      </div>

      <label className="block space-y-1">
        <span className="text-hs-xs text-hs-muted">输入设备（麦克风 / 声卡）</span>
        <select
          value={selectedDeviceId}
          onChange={(e) => onSelectDevice(e.target.value)}
          className="w-full rounded-hs-control border border-hs-border bg-hs-bg px-2.5 py-1.5 text-hs-sm text-hs-text"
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
        <span className="text-hs-xs text-hs-muted">输出设备（扬声器 / 耳机）</span>
        <div className="flex items-center gap-1.5">
          <select
            value={selectedOutputDeviceId}
            onChange={(e) => onSelectOutputDevice?.(e.target.value)}
            disabled={outputDevices.length === 0}
            className="flex-1 min-w-0 rounded-hs-control border border-hs-border bg-hs-bg px-2.5 py-1.5 text-hs-sm text-hs-text disabled:opacity-50"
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
            <Button
              type="button"
              variant="accent-soft"
              size="sm"
              onClick={onTestAudioOutput}
              leftIcon={<Volume2 className="h-3.5 w-3.5" />}
              className="py-1.5"
            >
              试音
            </Button>
          )}
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={monitorEnabled}
        onClick={onToggleMonitor}
        title={t.monitorTip}
        className={`flex w-full items-center justify-between rounded-hs-control border px-3 py-2 text-hs-xs transition duration-hs-fast ${
          monitorEnabled
            ? 'border-hs-warn/40 bg-hs-warn-soft text-hs-warn-fg'
            : 'border-hs-border bg-hs-surface-1 text-hs-sub hover:border-hs-accent/60'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Headphones className="h-3.5 w-3.5" />
          <span>软件耳返（实时监听）</span>
        </span>
        <span
          aria-hidden="true"
          className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-hs-pill border transition-colors duration-hs-fast ${
            monitorEnabled
              ? 'border-transparent bg-hs-accent'
              : 'border-hs-border-strong bg-hs-panel'
          }`}
        >
          <span
            className={`inline-block h-3 w-3 rounded-full bg-white shadow-sm transition-transform duration-hs-fast ${
              monitorEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
            }`}
          />
        </span>
      </button>

      {experienceMode === 'studio' && isTauri && onChangeAudioBackend && (
        <label className="block space-y-1">
          <span className="text-hs-xs text-hs-muted">音频采集引擎 (Windows)</span>
          <select
            value={audioBackend}
            onChange={(e) => onChangeAudioBackend(e.target.value as 'webaudio' | 'wasapi')}
            className="w-full rounded-hs-control border border-hs-border bg-hs-bg px-2.5 py-1.5 text-hs-sm text-hs-text"
          >
            <option value="webaudio">WebAudio (默认实时效果链)</option>
            <option value="wasapi">原生 WASAPI (cpal 低延迟采集)</option>
          </select>
        </label>
      )}

      {experienceMode === 'studio' && isTauri && audioBackend === 'wasapi' && onChangeWasapiBufferFrames && (
        <label className="block space-y-1">
          <span className="text-hs-xs text-hs-muted">WASAPI 缓冲帧数 (低延迟调节)</span>
          <select
            value={wasapiBufferFrames}
            onChange={(e) => onChangeWasapiBufferFrames(Number(e.target.value))}
            className="w-full rounded-hs-control border border-hs-border bg-hs-bg px-2.5 py-1.5 text-hs-sm text-hs-text"
          >
            <option value={0}>系统默认 (最稳)</option>
            <option value={512}>512 samples (~10.7ms)</option>
            <option value={256}>256 samples (~5.3ms)</option>
            <option value={128}>128 samples (~2.7ms 超低延迟)</option>
            <option value={64}>64 samples (~1.3ms 极速声卡)</option>
          </select>
        </label>
      )}

      {experienceMode === 'studio' && onChangeInputChannelMode && (
        <label className="block space-y-1">
          <span className="text-hs-xs text-hs-muted">声卡输入通道</span>
          <select
            value={inputChannelMode}
            onChange={(e) => onChangeInputChannelMode(e.target.value as InputChannelMode)}
            className="w-full rounded-hs-control border border-hs-border bg-hs-bg px-2.5 py-1.5 text-hs-sm text-hs-text"
          >
            <option value="ch1">通道 1 (左声道 / 单声道默认)</option>
            <option value="ch2">通道 2 (右声道 / 双口声卡 Input 2)</option>
            <option value="mix">立体声混合 (Ch1 + Ch2 平均)</option>
          </select>
        </label>
      )}

      <div className="grid grid-cols-2 gap-2 pt-1">
        <label className="block space-y-1">
          <span className="inline-flex items-center gap-1 text-hs-xs text-hs-muted">
            <Palette className="h-3 w-3" /> 界面主题
          </span>
          <select
            value={themePref}
            onChange={(e) => onChangeTheme(e.target.value as ThemePreference)}
            className="w-full rounded-hs-control border border-hs-border bg-hs-bg px-2 py-1.5 text-hs-sm text-hs-text"
          >
            <option value="system">{t.themeSystem}</option>
            <option value="dark">{t.themeDark}</option>
            <option value="light">{t.themeLight}</option>
            <option value="warm_paper">{t.themeWarmPaper}</option>
            <option value="vintage">{t.themeVintage}</option>
            {pluginThemes.map((pt) => (
              <option key={pt.id} value={pt.id}>
                {pt.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="inline-flex items-center gap-1 text-hs-xs text-hs-muted">
            <Globe className="h-3 w-3" /> 语言
          </span>
          <select
            value={locale}
            onChange={(e) => onChangeLocale(e.target.value as AppLocale)}
            className="w-full rounded-hs-control border border-hs-border bg-hs-bg px-2 py-1.5 text-hs-sm text-hs-text"
          >
            {LOCALE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {onChangeUiScale && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-hs-xs text-hs-muted">界面缩放</span>
          </div>
          <SegmentedControl<UiScaleTier>
            size="sm"
            fullWidth
            ariaLabel="界面缩放档位"
            value={uiScale}
            onChange={onChangeUiScale}
            options={UI_SCALE_OPTIONS.map((opt) => ({
              value: opt.id,
              label: opt.label,
            }))}
          />
        </div>
      )}

      {onApplyComfortPreset && (
        <button
          type="button"
          onClick={() => {
            onApplyComfortPreset();
            onCloseMenu();
          }}
          className="flex w-full items-center justify-between rounded-hs-control border border-hs-good/30 bg-hs-good-soft px-2.5 py-1.5 text-left text-hs-xs text-hs-good-fg hover:bg-hs-good/20 transition duration-hs-fast"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Eye className="h-3.5 w-3.5 shrink-0" />
            {t.elderMode}
          </span>
          <span className="text-hs-2xs text-hs-muted">{t.prefsComfortSub}</span>
        </button>
      )}

      {experienceMode === 'studio' && (
        <button
          type="button"
          onClick={() => {
            onCloseMenu();
            onOpenPedal();
          }}
          className="flex w-full items-center justify-between rounded-hs-control border border-hs-border bg-hs-surface-1 px-3 py-2 text-hs-sm text-hs-sub hover:border-hs-accent/60 hover:text-hs-accent transition duration-hs-fast"
        >
          <span className="inline-flex items-center gap-1.5">
            <Footprints className="h-3.5 w-3.5 text-hs-accent" />
            {t.prefsPedalMap}
          </span>
          <span className="text-hs-2xs text-hs-muted">
            {midiDeviceCount > 0 ? `已连 ${midiDeviceCount} 台` : '配置'}
          </span>
        </button>
      )}

      {/* MIDI 音色引擎（GeneralUser GS Pro 独享 / 轻量合成切换 + 示范乐器） */}
      <div className="space-y-2 rounded-hs-control border border-hs-border bg-hs-surface-1 p-2.5">
        <div className="flex items-center justify-between gap-2 text-hs-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-hs-sub">
            <Music className="h-3.5 w-3.5 text-hs-accent" />
            <span>{t.soundEngineLabel}</span>
            {!license.isPro && <ProBadge />}
          </span>
          {sfLoadState === 'loading' && (
            <span className="text-hs-2xs text-hs-accent">{t.prefsGsLoading}</span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-hs-control border border-hs-border bg-hs-panel p-0.5">
          <button
            type="button"
            onClick={() => {
              if (!license.isPro) {
                onCloseMenu();
                requestProUpgrade('soundfont_gs', t.soundEngineGs);
                return;
              }
              setSoundEngineMode('gs');
            }}
            className={`rounded-hs-control px-2 py-1 text-hs-xs font-medium transition duration-hs-fast ${
              effectiveSoundMode === 'gs'
                ? 'bg-hs-accent-soft text-hs-accent shadow-hs-card font-semibold'
                : 'text-hs-muted hover:text-hs-text'
            }`}
          >
            {t.soundEngineGs}
          </button>
          <button
            type="button"
            onClick={() => setSoundEngineMode('synth')}
            className={`rounded-hs-control px-2 py-1 text-hs-xs font-medium transition duration-hs-fast ${
              effectiveSoundMode === 'synth'
                ? 'bg-hs-accent-soft text-hs-accent shadow-hs-card font-semibold'
                : 'text-hs-muted hover:text-hs-text'
            }`}
          >
            {t.soundEngineSynth}
          </button>
        </div>

        <label className="flex items-center justify-between gap-2 text-hs-xs text-hs-muted">
          <span>{t.guideInstrumentLabel}</span>
          <select
            value={guideProgram}
            disabled={!license.isPro || effectiveSoundMode !== 'gs'}
            onChange={(e) => setGuideInstrumentProgram(Number(e.target.value))}
            className="rounded-hs-control border border-hs-border bg-hs-panel px-2 py-1 text-hs-xs text-hs-text disabled:opacity-50"
          >
            {GUIDE_INSTRUMENT_PRESETS.map((p) => (
              <option key={p.program} value={p.program}>
                {p.labelZh} / {p.labelEn}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {onToggleReducedMotion && (
          <button
            type="button"
            onClick={onToggleReducedMotion}
            className={`flex items-center justify-between rounded-hs-control border px-2.5 py-1.5 text-hs-xs transition duration-hs-fast ${
              reducedMotion
                ? 'border-hs-accent/40 bg-hs-accent-soft text-hs-accent'
                : 'border-hs-border bg-hs-surface-1 text-hs-sub hover:border-hs-accent/60'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3" />
              {t.prefsReducedMotion}
            </span>
            <span>{reducedMotion ? t.recStatusOn : t.recStatusOff}</span>
          </button>
        )}

        {onOpenShortcuts && (
          <button
            type="button"
            onClick={() => {
              onCloseMenu();
              onOpenShortcuts();
            }}
            className="flex items-center justify-between rounded-hs-control border border-hs-border bg-hs-surface-1 px-2.5 py-1.5 text-hs-xs text-hs-sub hover:border-hs-accent/60 hover:text-hs-accent transition duration-hs-fast"
          >
            <span className="inline-flex items-center gap-1">
              <Keyboard className="h-3 w-3 text-hs-accent" />
              {t.prefsShortcuts}
            </span>
            <kbd className="rounded bg-hs-surface-3 border border-hs-border px-1 font-mono text-hs-2xs text-hs-sub">?</kbd>
          </button>
        )}
      </div>

      {onOpenBackup && (
        <button
          type="button"
          onClick={() => {
            onCloseMenu();
            onOpenBackup();
          }}
          className="flex w-full items-center justify-between rounded-hs-control border border-hs-border bg-hs-surface-1 px-3 py-2 text-hs-sm text-hs-sub hover:border-hs-good/60 hover:text-hs-good-fg transition duration-hs-fast"
        >
          <span className="inline-flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5 text-hs-good-fg" />
            <span>{t.prefsDataBackup}</span>
          </span>
          <span className="text-hs-2xs text-hs-good-fg">{t.freeBadge}</span>
        </button>
      )}
      {experienceMode === 'guided' && onChangeExperienceMode && (
        <button
          type="button"
          onClick={() => {
            onChangeExperienceMode('studio');
            onCloseMenu();
          }}
          className="flex w-full items-center justify-center rounded-hs-control border border-hs-accent/35 bg-hs-accent-soft px-3 py-1.5 text-hs-xs font-medium text-hs-accent hover:bg-hs-accent/20 transition duration-hs-fast"
        >
          切到完整工作台以调整 WASAPI / 声道 / 脚踏
        </button>
      )}
    </div>,
    document.body,
  );
};
