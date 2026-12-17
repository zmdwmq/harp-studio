import React from 'react';
import type { AudioEngine, BackingTrackInfo, HarpTrackMeta } from '../audio/AudioEngine';
import type { UiExperienceMode } from '../core/experienceMode';
import type { VideoJianpuSubtitle } from '../audio/VideoExporter';
import { exportDiagnosticsReport } from '../core/diagnostics';
import type { ChromaticTuning, DiatonicTuning, HarmonicaHole, HarmonicaKey, HarmonicaType, PitchMatchResult } from '../core/harmonicaMap';
import type { AppLocale, I18nDict } from '../core/i18n';
import type { PedalActionId, PedalBindings } from '../core/pedalController';
import type { HoleDiagnosticStat, PluginRegistryEntry, PluginTabSong, PluginTheme, createAccuracyTrackerPlugin } from '../core/pluginSystem';
import type { SongMasteryLevel } from '../core/projectSerializer';
import type { TechniqueCoachReport } from '../core/techniqueCoach';
import { safeSetItem } from '../core/safeStorage';
import type { TechniqueHistoryEntry } from '../core/techniqueHistory';
import type { ProjectHubConfig, SongProjectSummary } from '../adapters/projectHubStorage';
import { APP_VERSION } from '../core/version';
import type { VideoExportConfig } from '../core/videoExportPresets';
import type { ThemePreference } from './HeaderBar';
import type { StudioDockTab } from './StudioExtensionCard';
import { resolveThemeVideoColors, type BusyProgressTask } from '../hooks/useProjectAndExport';
import { ExportProgressModal } from './ExportProgressModal';
import type { LoopbackLatencyResult } from '../audio/audioEngineLatencyProbe';
import type { TapLatencyResult } from '../audio/tapLatencyCalibration';

const HelpModal = React.lazy(() =>
  import('./HelpAndOnboarding').then((m) => ({ default: m.HelpModal })),
);
const OnboardingModal = React.lazy(() =>
  import('./HelpAndOnboarding').then((m) => ({ default: m.OnboardingModal })),
);
const CircleOfFifthsModal = React.lazy(() =>
  import('./CircleOfFifthsModal').then((m) => ({ default: m.CircleOfFifthsModal })),
);
const PluginManagerModal = React.lazy(() =>
  import('./PluginManagerModal').then((m) => ({ default: m.PluginManagerModal })),
);
const LicenseModal = React.lazy(() =>
  import('./LicenseModal').then((m) => ({ default: m.LicenseModal })),
);
const AccuracyTrackerModal = React.lazy(() =>
  import('./AccuracyTrackerModal').then((m) => ({ default: m.AccuracyTrackerModal })),
);
const PedalConfigModal = React.lazy(() =>
  import('./PedalConfigModal').then((m) => ({ default: m.PedalConfigModal })),
);
const ShortcutsModal = React.lazy(() =>
  import('./ShortcutsModal').then((m) => ({ default: m.ShortcutsModal })),
);
const VideoExportModal = React.lazy(() =>
  import('./VideoExportModal').then((m) => ({ default: m.VideoExportModal })),
);
const TechniqueCoachModal = React.lazy(() =>
  import('./TechniqueCoachModal').then((m) => ({ default: m.TechniqueCoachModal })),
);
const ProjectHubModal = React.lazy(() =>
  import('./ProjectHubModal').then((m) => ({ default: m.ProjectHubModal })),
);
const LatencyCalibrationModal = React.lazy(() =>
  import('./LatencyCalibrationModal').then((m) => ({
    default: m.LatencyCalibrationModal,
  })),
);

const ONBOARDED_STORAGE_KEY = 'harpstudio_onboarded_v1';

export interface AppModalsLayerProps {
  engine: AudioEngine;
  locale: AppLocale;
  t: I18nDict;
  themePref: ThemePreference;
  pluginThemes: PluginTheme[];
  harpType: HarmonicaType;
  harpKey: HarmonicaKey;
  onChangeHarpType?: (type: HarmonicaType) => void;
  onChangeHarpKey?: (key: HarmonicaKey) => void;
  diatonicTuning: DiatonicTuning;
  chromaticTuning: ChromaticTuning;
  activePluginTuningHolesC?: HarmonicaHole[];
  micActive: boolean;
  onToggleMic?: () => void;
  liveRms?: number;
  liveMatch?: PitchMatchResult | null;
  monitorEnabled: boolean;
  monitorFxMode: 'dry' | 'warm' | 'hall';
  showOnboarding: boolean;
  setShowOnboarding: (v: boolean) => void;
  showHelp: boolean;
  setShowHelp: (v: boolean) => void;
  showCircleOfFifths: boolean;
  setShowCircleOfFifths: (v: boolean) => void;
  showPlugins: boolean;
  setShowPlugins: (v: boolean) => void;
  pluginEntries: PluginRegistryEntry[];
  onTogglePlugin: (id: string, enabled: boolean) => void;
  onInstallPluginScript: (code: string) => Promise<void>;
  onImportJsonPlugin: (jsonText: string) => void;
  onExportJsonPlugin: (id: string) => void;
  onUninstallPlugin: (id: string) => void;
  showAccuracyDashboard: boolean;
  setShowAccuracyDashboard: (v: boolean) => void;
  accuracyTracker: ReturnType<typeof createAccuracyTrackerPlugin> | null;
  todayMetroBars: number;
  bumpAccuracyDashboardTick: () => void;
  setInjectedChromaticTabs: (tabs: PluginTabSong[]) => void;
  setExternalFollowTabId: (id: string | null) => void;
  selectStudioDockTab: (tab: StudioDockTab) => void;
  showPedal: boolean;
  setShowPedal: (v: boolean) => void;
  pedalBindings: PedalBindings;
  learningPedalAction: PedalActionId | null;
  setLearningPedalAction: (a: PedalActionId | null) => void;
  updatePedalBindings: (b: PedalBindings) => void;
  midiSupported: boolean;
  midiDevices: string[];
  showShortcuts: boolean;
  setShowShortcuts: (v: boolean) => void;
  showVideoExportModal: boolean;
  setShowVideoExportModal: (v: boolean) => void;
  videoExportConfig: VideoExportConfig;
  setVideoExportConfig: React.Dispatch<React.SetStateAction<VideoExportConfig>>;
  handleExportVideo: (cfg: VideoExportConfig) => Promise<void>;
  track: BackingTrackInfo | null;
  tracks: HarpTrackMeta[];
  jianpuSubtitle?: VideoJianpuSubtitle;
  videoExportProgress: number | null;
  busyProgressTask?: BusyProgressTask | null;
  coachTrackId?: string | null;
  coachReport?: TechniqueCoachReport | null;
  techniqueHistory?: TechniqueHistoryEntry[];
  coachEntryId?: string | null;
  onSelectCoachTrack?: (id: string) => void;
  onCloseCoach?: () => void;
  showProjectHub?: boolean;
  onCloseProjectHub?: () => void;
  hubConfig?: ProjectHubConfig | null;
  hubProjects?: SongProjectSummary[];
  activeSongId?: string | null;
  hubDraftTitle?: string | null;
  hubLoading?: boolean;
  hubBusy?: boolean;
  hasCurrentScore?: boolean;
  onRefreshHub?: () => void;
  onPickHubDir?: () => void;
  onResetHubDir?: () => void;
  onOpenHubDir?: () => void;
  onSaveToHub?: (opts: {
    id?: string;
    title: string;
    artist: string;
    tags: string[];
    mastery: SongMasteryLevel;
    includeScore: boolean;
  }) => void;
  onOpenFromHub?: (id: string) => void;
  onDeleteFromHub?: (id: string) => void;
  onCycleHubMastery?: (id: string, next: SongMasteryLevel) => void;
  onExportHarpPack?: (
    mode: 'light' | 'full',
    title: string,
    artist: string,
    tags: string[]
  ) => void;
  onImportHarpPack?: () => void;
  showLicenseModal?: boolean;
  lockedFeatureLabel?: string | null;
  onCloseLicenseModal?: () => void;
  showLatencyModal?: boolean;
  onCloseLatencyModal?: () => void;
  audioBackend?: 'webaudio' | 'wasapi';
  latencyCompensationMs?: number;
  onChangeLatencyCompensationMs?: React.Dispatch<React.SetStateAction<number>>;
  measuredLatencyMs?: number | null;
  isCalibrating?: boolean;
  isRecording?: boolean;
  experienceMode?: UiExperienceMode;
  onChangeExperienceMode?: (mode: UiExperienceMode) => void;
  onRunLoopbackCalibration?: () => Promise<LoopbackLatencyResult>;
  onRunTapCalibration?: (
    onBeat?: (beatIndex: number, totalBeats: number) => void,
    isCancelled?: () => boolean,
  ) => Promise<TapLatencyResult>;
  setStatusMsg: (msg: string) => void;
}

export const AppModalsLayer: React.FC<AppModalsLayerProps> = ({
  engine,
  locale,
  t,
  themePref,
  pluginThemes,
  harpType,
  harpKey,
  onChangeHarpType,
  onChangeHarpKey,
  diatonicTuning,
  chromaticTuning,
  activePluginTuningHolesC,
  micActive,
  onToggleMic,
  liveRms = 0,
  liveMatch = null,
  experienceMode = 'studio',
  onChangeExperienceMode,
  monitorEnabled,
  monitorFxMode,
  showOnboarding,
  setShowOnboarding,
  showHelp,
  setShowHelp,
  showCircleOfFifths,
  setShowCircleOfFifths,
  showPlugins,
  setShowPlugins,
  pluginEntries,
  onTogglePlugin,
  onInstallPluginScript,
  onImportJsonPlugin,
  onExportJsonPlugin,
  onUninstallPlugin,
  showAccuracyDashboard,
  setShowAccuracyDashboard,
  accuracyTracker,
  todayMetroBars,
  bumpAccuracyDashboardTick,
  setInjectedChromaticTabs,
  setExternalFollowTabId,
  selectStudioDockTab,
  showPedal,
  setShowPedal,
  pedalBindings,
  learningPedalAction,
  setLearningPedalAction,
  updatePedalBindings,
  midiSupported,
  midiDevices,
  showShortcuts,
  setShowShortcuts,
  showVideoExportModal,
  setShowVideoExportModal,
  videoExportConfig,
  setVideoExportConfig,
  handleExportVideo,
  track,
  tracks,
  jianpuSubtitle,
  videoExportProgress,
  busyProgressTask = null,
  coachTrackId = null,
  coachReport = null,
  techniqueHistory = [],
  coachEntryId = null,
  onSelectCoachTrack,
  onCloseCoach,
  showLicenseModal = false,
  lockedFeatureLabel = null,
  onCloseLicenseModal,
  showLatencyModal = false,
  onCloseLatencyModal,
  audioBackend = 'webaudio',
  latencyCompensationMs = 0,
  onChangeLatencyCompensationMs,
  measuredLatencyMs = null,
  isCalibrating = false,
  isRecording = false,
  onRunLoopbackCalibration,
  onRunTapCalibration,
  showProjectHub = false,
  onCloseProjectHub,
  hubConfig = null,
  hubProjects = [],
  activeSongId = null,
  hubDraftTitle = null,
  hubLoading = false,
  hubBusy = false,
  hasCurrentScore = false,
  onRefreshHub,
  onPickHubDir,
  onResetHubDir,
  onOpenHubDir,
  onSaveToHub,
  onOpenFromHub,
  onDeleteFromHub,
  onCycleHubMastery,
  onExportHarpPack,
  onImportHarpPack,
  setStatusMsg,
}) => {
  const launchWeakHoleDrillFromStats = async (
    holeStats: HoleDiagnosticStat[],
    author: string,
    emptyMessage: string,
    onDone: () => void,
  ) => {
    const { buildWeakHoleDrillPlan } = await import('../core/weakHoleDrill');
    const plan = buildWeakHoleDrillPlan({
      holeStats,
      harmonicaType: harpType,
      harpKey,
      diatonicTuning,
      chromaticTuning,
      customHolesC: activePluginTuningHolesC,
    });
    if (!plan) {
      setStatusMsg(emptyMessage);
      return;
    }
    setInjectedChromaticTabs([
      {
        id: plan.id,
        title: plan.title,
        bpm: plan.bpm,
        harmonicaType: harpType,
        key: plan.songKey,
        notation: plan.notation,
        author,
      },
    ]);
    setExternalFollowTabId(plan.id);
    selectStudioDockTab('follow');
    onDone();
    setStatusMsg(plan.summary);
  };

  return (
    <React.Suspense fallback={null}>
    {showOnboarding && (
      <OnboardingModal
        locale={locale}
        harpType={harpType}
        harpKey={harpKey}
        onChangeHarpType={onChangeHarpType}
        onChangeHarpKey={onChangeHarpKey}
        micActive={micActive}
        onToggleMic={onToggleMic}
        liveRms={liveRms}
        liveMatch={liveMatch}
        onQuickStartBeginnerSong={() => selectStudioDockTab('follow')}
        experienceMode={experienceMode}
        onChangeExperienceMode={onChangeExperienceMode}
        onClose={() => {
          setShowOnboarding(false);
          safeSetItem(ONBOARDED_STORAGE_KEY, '1');
        }}
      />
    )}

    {showHelp && (
      <HelpModal
        locale={locale}
        onClose={() => setShowHelp(false)}
        onReplayTour={() => setShowOnboarding(true)}
        onExportDiagnostics={async () => {
          const res = await exportDiagnosticsReport({
            audioBackend: engine.getAudioBackend(),
            measuredRoundTripMs: engine.getMeasuredRoundTripMs(),
            micActive,
            monitorEnabled,
            monitorFxMode,
            harmonicaType: harpType,
            harmonicaKey: harpKey,
            locale,
            audioMemory: engine.getMemoryStats(),
            projectHub: hubConfig
              ? {
                  rootDir: hubConfig.rootDir,
                  usingFallback: hubConfig.usingFallback,
                  fallbackReason: hubConfig.fallbackReason,
                  projectCount: hubProjects.length,
                }
              : null,
          });
          if (res.saved) {
            setStatusMsg(
              locale === 'en'
                ? `Diagnostics exported: ${res.filePath ?? 'diagnostics.json'}`
                : locale === 'ja'
                  ? `診断ログを書き出しました: ${res.filePath ?? 'diagnostics.json'}`
                  : `已导出诊断包：${res.filePath ?? 'diagnostics.json'}`,
            );
          }
        }}
      />
    )}

    {showCircleOfFifths && (
      <CircleOfFifthsModal
        locale={locale}
        harpKey={harpKey}
        onClose={() => setShowCircleOfFifths(false)}
      />
    )}

    {showPlugins && (
      <PluginManagerModal
        locale={locale}
        entries={pluginEntries}
        onTogglePlugin={onTogglePlugin}
        onInstallScript={onInstallPluginScript}
        onImportJsonPlugin={onImportJsonPlugin}
        onExportJsonPlugin={onExportJsonPlugin}
        onUninstallPlugin={onUninstallPlugin}
        onClose={() => setShowPlugins(false)}
      />
    )}

    {showAccuracyDashboard && accuracyTracker && (
      <AccuracyTrackerModal
        stats={accuracyTracker.getStats()}
        history={accuracyTracker.getHistory()}
        holeStats={accuracyTracker.getAllHoleStats()}
        todayMetroBars={todayMetroBars}
        onResetToday={() => {
          accuracyTracker.reset();
          bumpAccuracyDashboardTick();
          setStatusMsg('[准音统计插件] 已重置今日统计');
        }}
        onClearHistory={() => {
          accuracyTracker.clearHistory();
          bumpAccuracyDashboardTick();
          setStatusMsg('[准音统计插件] 已清空全部历史打卡与孔位诊断记录');
        }}
        onLaunchWeakHoleDrill={() =>
          void launchWeakHoleDrillFromStats(
            accuracyTracker.getAllHoleStats(),
            '准音诊断专项',
            '[准音统计插件] 暂无足够孔位偏差样本，吹奏几个音符后再试',
            () => setShowAccuracyDashboard(false),
          )
        }
        onClose={() => setShowAccuracyDashboard(false)}
      />
    )}

    {showPedal && (
      <PedalConfigModal
        open={showPedal}
        onClose={() => setShowPedal(false)}
        bindings={pedalBindings}
        learningAction={learningPedalAction}
        onStartLearn={setLearningPedalAction}
        onChangeBindings={updatePedalBindings}
        midiSupported={midiSupported}
        midiDevices={midiDevices}
      />
    )}

    {showShortcuts && (
      <ShortcutsModal open={showShortcuts} onClose={() => setShowShortcuts(false)} t={t} />
    )}

    {showLicenseModal && onCloseLicenseModal && (
      <LicenseModal
        t={t}
        lockedFeatureLabel={lockedFeatureLabel}
        onStatusMessage={setStatusMsg}
        onClose={onCloseLicenseModal}
      />
    )}

    {showVideoExportModal && (
      <VideoExportModal
        open={showVideoExportModal}
        onClose={() => setShowVideoExportModal(false)}
        config={videoExportConfig}
        onChangeConfig={setVideoExportConfig}
        onStartExport={() => {
          setShowVideoExportModal(false);
          void handleExportVideo(videoExportConfig);
        }}
        harmonicaType={harpType}
        harmonicaKey={harpKey}
        diatonicTuning={diatonicTuning}
        chromaticTuning={chromaticTuning}
        customHolesC={activePluginTuningHolesC}
        title={
          track ? track.name.replace(/\.[^.]+$/, '') : tracks[0]?.name || 'HarpStudio_Cover'
        }
        subtitle={`${harpKey} · ${t.harpTypes[harpType]}`}
        versionText={APP_VERSION}
        themeColors={resolveThemeVideoColors(themePref, pluginThemes)}
        labels={
          locale === 'en'
            ? { playingText: '♪ Playing...', holePrefix: 'Hole' }
            : locale === 'ja'
              ? { playingText: '♪ 演奏中...', holePrefix: '穴' }
              : { playingText: '♪ 吹奏中...', holePrefix: '孔' }
        }
        jianpuSubtitle={jianpuSubtitle}
        isExporting={videoExportProgress !== null}
      />
    )}

    {coachTrackId && coachReport && onCloseCoach && (
      <TechniqueCoachModal
        open={Boolean(coachTrackId && coachReport)}
        onClose={onCloseCoach}
        tracks={tracks}
        selectedTrackId={coachTrackId}
        onSelectTrack={(id) => onSelectCoachTrack?.(id)}
        report={coachReport}
        history={techniqueHistory}
        currentEntryId={coachEntryId}
        onPreviewRegion={(id, s, e) => engine.previewTrackRegion(id, s, e)}
        onGenerateWeakDrill={(stats) =>
          void launchWeakHoleDrillFromStats(
            stats,
            '技巧教练专项',
            '暂无足够压音/偏差孔位样本，先多吹几个压音后再试',
            onCloseCoach,
          )
        }
      />
    )}

    {showProjectHub && onCloseProjectHub && (
      <ProjectHubModal
        open={showProjectHub}
        onClose={onCloseProjectHub}
        config={hubConfig}
        projects={hubProjects}
        activeProjectId={activeSongId}
        isLoading={hubLoading}
        isBusy={hubBusy}
        canSaveCurrent={Boolean(track || tracks.length > 0 || hasCurrentScore)}
        defaultTitle={
          hubDraftTitle ||
          (track
            ? track.name.replace(/\.[^.]+$/, '')
            : tracks[0]?.name || '我的口琴曲目')
        }
        hasCurrentScore={hasCurrentScore}
        techniqueHistory={techniqueHistory}
        onRefresh={() => onRefreshHub?.()}
        onPickDir={() => onPickHubDir?.()}
        onResetDefaultDir={() => onResetHubDir?.()}
        onOpenDir={() => onOpenHubDir?.()}
        onSaveCurrentSong={(opts) => onSaveToHub?.(opts)}
        onOpenSong={(id) => {
          onOpenFromHub?.(id);
          onCloseProjectHub();
        }}
        onDeleteSong={(id) => onDeleteFromHub?.(id)}
        onCycleMastery={(id, next) => onCycleHubMastery?.(id, next)}
        onExportHarpPack={(mode, title, artist, tags) =>
          onExportHarpPack?.(mode, title, artist, tags)
        }
        onImportHarpPack={() => onImportHarpPack?.()}
      />
    )}
    <ExportProgressModal task={busyProgressTask} locale={locale} />
    {showLatencyModal &&
      onCloseLatencyModal &&
      onChangeLatencyCompensationMs &&
      onRunLoopbackCalibration &&
      onRunTapCalibration && (
        <LatencyCalibrationModal
          open={showLatencyModal}
          onClose={onCloseLatencyModal}
          t={t}
          audioBackend={audioBackend}
          latencyCompensationMs={latencyCompensationMs}
          onChangeLatencyCompensationMs={onChangeLatencyCompensationMs}
          measuredLatencyMs={measuredLatencyMs}
          isCalibrating={isCalibrating}
          isRecording={isRecording}
          onRunLoopbackCalibration={onRunLoopbackCalibration}
          onRunTapCalibration={onRunTapCalibration}
        />
      )}
  </React.Suspense>
  );
};
