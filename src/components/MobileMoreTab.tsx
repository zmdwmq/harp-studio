import React from 'react';
import { Footprints, Puzzle, FolderOpen, Save, HelpCircle, Monitor } from 'lucide-react';
import { AudioInputDevice } from '../audio/AudioEngine';
import { AppLocale, I18nDict, LOCALE_OPTIONS } from '../core/i18n';
import { PluginTheme } from '../core/pluginSystem';
import { ANDROID_APP_VERSION } from '../core/version';
import { ThemePreference } from './HeaderBar';

interface MobileMoreTabProps {
  t: I18nDict;
  devices: AudioInputDevice[];
  selectedDeviceId: string;
  onSelectDevice: (id: string) => void;
  themePref: ThemePreference;
  pluginThemes: PluginTheme[];
  onChangeTheme: (th: ThemePreference) => void;
  locale: AppLocale;
  onChangeLocale: (loc: AppLocale) => void;
  midiDeviceCount: number;
  onOpenPedal: () => void;
  onOpenPlugins: () => void;
  onOpenProject: () => void;
  onSaveProject: () => void;
  onOpenHelp: () => void;
  onSwitchToDesktop?: () => void;
  statusMsg: string;
}

export const MobileMoreTab: React.FC<MobileMoreTabProps> = ({
  t,
  devices,
  selectedDeviceId,
  onSelectDevice,
  themePref,
  pluginThemes,
  onChangeTheme,
  locale,
  onChangeLocale,
  midiDeviceCount,
  onOpenPedal,
  onOpenPlugins,
  onOpenProject,
  onSaveProject,
  onOpenHelp,
  onSwitchToDesktop,
  statusMsg,
}) => {
  return (
    <section className="space-y-3 rounded-xl border border-[#283042] bg-[#141821] p-4 shadow-lg text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-slate-400">麦克风设备</span>
        <select
          value={selectedDeviceId}
          onChange={(e) => onSelectDevice(e.target.value)}
          className="max-w-[200px] rounded-lg border border-[#283042] bg-[#0c0e14] px-2 py-1.5 text-xs text-slate-200"
        >
          {devices.map((d) => (
            <option key={d.deviceId} value={d.deviceId}>
              {d.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-slate-400">界面主题</span>
        <select
          value={themePref}
          onChange={(e) => onChangeTheme(e.target.value as ThemePreference)}
          className="rounded-lg border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-200"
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
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-slate-400">界面语言</span>
        <select
          value={locale}
          onChange={(e) => onChangeLocale(e.target.value as AppLocale)}
          className="rounded-lg border border-[#283042] bg-[#0c0e14] px-2.5 py-1.5 text-xs text-slate-200"
        >
          {LOCALE_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2">
        <button
          type="button"
          onClick={onOpenPedal}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#283042] bg-[#0c0e14] py-3 text-slate-200"
        >
          <Footprints className="h-4 w-4 text-sky-400" />
          <span>脚踏开关 {midiDeviceCount > 0 ? `(${midiDeviceCount})` : ''}</span>
        </button>
        <button
          type="button"
          onClick={onOpenPlugins}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#283042] bg-[#0c0e14] py-3 text-slate-200"
        >
          <Puzzle className="h-4 w-4 text-sky-400" />
          <span>{t.pluginsBtn}</span>
        </button>
        <button
          type="button"
          onClick={onOpenProject}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#283042] bg-[#0c0e14] py-3 text-slate-200"
        >
          <FolderOpen className="h-4 w-4 text-emerald-400" />
          <span>{t.openProject}</span>
        </button>
        <button
          type="button"
          onClick={onSaveProject}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#283042] bg-[#0c0e14] py-3 text-slate-200"
        >
          <Save className="h-4 w-4 text-emerald-400" />
          <span>{t.saveProject}</span>
        </button>
        <button
          type="button"
          onClick={onOpenHelp}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#283042] bg-[#0c0e14] py-3 text-slate-200 active:scale-95 transition"
        >
          <HelpCircle className="h-4 w-4 text-sky-400" />
          <span>{t.helpBtn}</span>
        </button>
        {onSwitchToDesktop && (
          <button
            type="button"
            onClick={onSwitchToDesktop}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#283042] bg-[#0c0e14] py-3 text-slate-200 active:scale-95 transition"
          >
            <Monitor className="h-4 w-4 text-amber-400" />
            <span>切换桌面布局</span>
          </button>
        )}
      </div>

      <div className="pt-2 text-center font-mono text-[11px] text-slate-500">
        HarpStudio Android {ANDROID_APP_VERSION} · {statusMsg}
      </div>
    </section>
  );
};
