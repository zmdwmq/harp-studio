import React from 'react';
import {
  Music2,
  Mic,
  Sliders,
  Settings,
  Circle,
  Square,
  Play,
  Download,
  Video,
  X,
} from 'lucide-react';
import {
  AudioInputDevice,
  BackingTrackInfo,
  HarpTrackMeta,
  MeterAndPitchFrame,
  MetronomeSound,
  MetronomeSubdivision,
} from '../audio/AudioEngine';
import { DspPreset, DspPresetId } from '../core/dspPresets';
import {
  BreathAction,
  ChromaticTuning,
  DiatonicTuning,
  HARMONICA_KEYS,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
} from '../core/harmonicaMap';
import { AppLocale, I18nDict } from '../core/i18n';
import { PluginMetronomePreset, PluginTabSong, PluginTheme, PluginTuningExtension } from '../core/pluginSystem';
import { ThemePreference } from './HeaderBar';
import { HarmonicaVisualizer } from './HarmonicaVisualizer';
import { FollowAlongPanel } from './FollowAlongPanel';
import { EarTrainingPanel } from './EarTrainingPanel';
import { ChromaticMasteryPanel } from './ChromaticMasteryPanel';
import type { VideoJianpuSubtitle } from '../audio/VideoExporter';
import type { BackingSectionMarker } from '../core/projectSerializer';
import { MetronomeBar } from './MetronomeBar';
import { PresetPanel } from './PresetPanel';
import { TrackListPanel } from './TrackListPanel';
import { WaveformPanel } from './WaveformPanel';
import { MobileMoreTab } from './MobileMoreTab';

export type MobileTab = 'stage' | 'studio' | 'tone' | 'more';

export interface MobileLayoutProps {
  t: I18nDict;
  locale: AppLocale;
  onChangeLocale: (loc: AppLocale) => void;
  themePref: ThemePreference;
  pluginThemes: PluginTheme[];
  onChangeTheme: (th: ThemePreference) => void;
  harpType: HarmonicaType;
  harpKey: HarmonicaKey;
  diatonicTuning: DiatonicTuning;
  chromaticTuning: ChromaticTuning;
  pluginTunings: PluginTuningExtension[];
  selectedPluginTuningId: string | null;
  activeCustomHolesC?: HarmonicaHole[];
  onChangeHarpType: (ht: HarmonicaType) => void;
  onChangeHarpKey: (k: HarmonicaKey) => void;
  onChangeDiatonicTuning: (tn: DiatonicTuning) => void;
  onChangeChromaticTuning: (ct: ChromaticTuning) => void;
  onSelectPluginTuning: (id: string | null) => void;
  devices: AudioInputDevice[];
  selectedDeviceId: string;
  onSelectDevice: (id: string) => void;
  micActive: boolean;
  onToggleMic: () => void;
  meter: MeterAndPitchFrame;
  a4Hz: number;
  onChangeA4Hz: (hz: number) => void;
  track: BackingTrackInfo | null;
  currentTimeSec: number;
  isPlaying: boolean;
  tempoRate: number;
  pitchSemitones: number;
  loopEnabled: boolean;
  loopA: number;
  loopB: number;
  onImportTrack: () => void;
  onTogglePlay: () => void;
  onStopPlay: () => void;
  onSeek: (sec: number) => void;
  onTempoChange: (rate: number) => void;
  onPitchChange: (semis: number) => void;
  onSetLoopA: () => void;
  onSetLoopB: () => void;
  onToggleLoop: () => void;
  onOpenCircleOfFifths: () => void;
  metroEnabled: boolean;
  metroBpm: number;
  metroBeats: number;
  metroSubdivision: MetronomeSubdivision;
  metroSound: MetronomeSound;
  metroVol: number;
  currentBeat: number;
  metronomePluginEnabled: boolean;
  pluginMetronomePresets: PluginMetronomePreset[];
  onApplyMetronomePreset: (preset: PluginMetronomePreset) => void;
  multitrackRackPluginEnabled: boolean;
  earTrainingPluginEnabled?: boolean;
  chromaticMasteryPluginEnabled?: boolean;
  onSubtitleStateChange?: (sub: VideoJianpuSubtitle | undefined) => void;
  onSmartMasterTrack?: (id: string) => void;
  onSplitTrackTakes?: (id: string) => void;
  onDenoiseTrack?: (id: string) => void;
  onDeclickTrack?: (id: string) => void;
  onSilenceTrackRegion?: (id: string, startSec: number, endSec: number) => void;
  onTrimTrackRegion?: (id: string, startSec: number, endSec: number) => void;
  sectionMarkers?: BackingSectionMarker[];
  onAddSectionMarker?: (marker: BackingSectionMarker) => void;
  onDeleteSectionMarker?: (id: string) => void;
  onApplySectionRange?: (startSec: number, endSec: number, label: string) => void;
  onToggleMetro: () => void;
  onChangeMetroBpm: (bpm: number) => void;
  onChangeMetroBeats: (beats: number) => void;
  onChangeMetroSubdivision: (sub: MetronomeSubdivision) => void;
  onChangeMetroSound: (s: MetronomeSound) => void;
  onChangeMetroVol: (v: number) => void;
  allPresets: DspPreset[];
  presetId: DspPresetId;
  editingParams: DspPreset;
  onSelectPreset: (p: DspPreset) => void;
  onChangeDspParams: (p: DspPreset) => void;
  onSaveCustomPreset: (name: string) => void;
  onDeleteCustomPreset: (id: string) => void;
  tracks: HarpTrackMeta[];
  onImportTrackToRack: () => void;
  onUpdateTrack: (
    id: string,
    patch: Partial<
      Pick<
        HarpTrackMeta,
        'name' | 'presetId' | 'volume' | 'pan' | 'muted' | 'solo' | 'offsetMs' | 'fadeInMs' | 'fadeOutMs'
      >
    >
  ) => void;
  onDeleteTrack: (id: string) => void;
  isRecording: boolean;
  countInEnabled: boolean;
  onToggleCountIn: (v: boolean) => void;
  countInBeat: number | null;
  recordWithBacking: boolean;
  onToggleRecordWithBacking: (v: boolean) => void;
  latencyCompensationMs: number;
  onChangeLatencyMs: (ms: number) => void;
  isCalibrating: boolean;
  onCalibrateLatency: () => void;
  noiseGateEnabled: boolean;
  onToggleNoiseGate: (v: boolean) => void;
  noiseGateThresholdDb: number;
  onChangeNoiseGateDb: (db: number) => void;
  onToggleRecord: () => void;
  onPreviewMix: () => void;
  onExportAudio: (fmt: 'wav' | 'mp3') => void;
  onExportVideo: () => void;
  videoExportProgress: number | null;
  backingVol: number;
  onChangeBackingVol: (v: number) => void;
  onSaveProject: () => void;
  onOpenProject: () => void;
  onOpenPlugins: () => void;
  onOpenPedal: () => void;
  midiDeviceCount: number;
  onOpenHelp: () => void;
  onSwitchToDesktop: () => void;
  pluginTabs: PluginTabSong[];
  followAlongTargetCue: { hole: number; action: BreathAction } | null;
  onFollowAlongTargetCueChange: (cue: { hole: number; action: BreathAction } | null) => void;
  onStartFollowCountIn: (bpm: number, onDone: () => void) => () => void;
  onEnsureMic: () => Promise<void>;
  onStatusMessage: (msg: string) => void;
  statusMsg: string;
}

const HARP_TYPE_IDS: HarmonicaType[] = [
  'diatonic10',
  'chromatic12',
  'chromatic14',
  'chromatic16',
  'tremolo24',
];

export const MobileLayout: React.FC<MobileLayoutProps> = (props) => {
  const {
    t,
    locale,
    onChangeLocale,
    themePref,
    pluginThemes,
    onChangeTheme,
    harpType,
    harpKey,
    diatonicTuning,
    chromaticTuning,
    pluginTunings,
    selectedPluginTuningId,
    activeCustomHolesC,
    onChangeHarpType,
    onChangeHarpKey,
    onChangeDiatonicTuning,
    onChangeChromaticTuning,
    onSelectPluginTuning,
    devices,
    selectedDeviceId,
    onSelectDevice,
    micActive,
    onToggleMic,
    meter,
    a4Hz,
    onChangeA4Hz,
    track,
    currentTimeSec,
    isPlaying,
    tempoRate,
    pitchSemitones,
    loopEnabled,
    loopA,
    loopB,
    onImportTrack,
    onTogglePlay,
    onStopPlay,
    onSeek,
    onTempoChange,
    onPitchChange,
    onSetLoopA,
    onSetLoopB,
    onToggleLoop,
    onOpenCircleOfFifths,
    metroEnabled,
    metroBpm,
    metroBeats,
    metroSubdivision,
    metroSound,
    metroVol,
    currentBeat,
    metronomePluginEnabled,
    pluginMetronomePresets,
    onApplyMetronomePreset,
    multitrackRackPluginEnabled,
    earTrainingPluginEnabled = true,
    chromaticMasteryPluginEnabled = true,
    onSubtitleStateChange,
    onSmartMasterTrack,
    onSplitTrackTakes,
    onDenoiseTrack,
    onDeclickTrack,
    onSilenceTrackRegion,
    onTrimTrackRegion,
    sectionMarkers,
    onAddSectionMarker,
    onDeleteSectionMarker,
    onApplySectionRange,
    onToggleMetro,
    onChangeMetroBpm,
    onChangeMetroBeats,
    onChangeMetroSubdivision,
    onChangeMetroSound,
    onChangeMetroVol,
    allPresets,
    presetId,
    editingParams,
    onSelectPreset,
    onChangeDspParams,
    onSaveCustomPreset,
    onDeleteCustomPreset,
    tracks,
    onImportTrackToRack,
    onUpdateTrack,
    onDeleteTrack,
    isRecording,
    countInEnabled,
    onToggleCountIn,
    countInBeat,
    recordWithBacking,
    onToggleRecordWithBacking,
    latencyCompensationMs,
    onChangeLatencyMs,
    isCalibrating,
    onCalibrateLatency,
    noiseGateEnabled,
    onToggleNoiseGate,
    noiseGateThresholdDb,
    onChangeNoiseGateDb,
    onToggleRecord,
    onPreviewMix,
    onExportAudio,
    onExportVideo,
    videoExportProgress,
    backingVol,
    onChangeBackingVol,
    onSaveProject,
    onOpenProject,
    onOpenPlugins,
    onOpenPedal,
    midiDeviceCount,
    onOpenHelp,
    onSwitchToDesktop,
    pluginTabs,
    followAlongTargetCue,
    onFollowAlongTargetCueChange,
    onStartFollowCountIn,
    onEnsureMic,
    onStatusMessage,
    statusMsg,
  } = props;

  const [activeTab, setActiveTab] = React.useState<MobileTab>('stage');
  const [showHarpPicker, setShowHarpPicker] = React.useState(false);
  const [injectedChromaticTabs, setInjectedChromaticTabs] = React.useState<PluginTabSong[]>([]);
  const [externalTabId, setExternalTabId] = React.useState<string | null>(null);
  const [toastVisible, setToastVisible] = React.useState(false);
  const toastInitRef = React.useRef(false);

  React.useEffect(() => {
    if (!toastInitRef.current) {
      toastInitRef.current = true;
      return;
    }
    if (!statusMsg) return;
    setToastVisible(true);
    const timer = window.setTimeout(() => setToastVisible(false), 2800);
    return () => window.clearTimeout(timer);
  }, [statusMsg]);

  const meterPct = Math.min(100, Math.round(meter.peak * 135));
  const showThumbBar = activeTab === 'stage' || activeTab === 'studio';

  return (
    <div
      className={`flex min-h-screen flex-col bg-[#0c0e14] text-slate-100 ${
        showThumbBar ? 'pb-32' : 'pb-20'
      }`}
    >
      {/* 顶部精简栏（适配 20:9 挖孔屏安全区） */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2.5 border-b border-white/[0.08] bg-[#141821]/95 px-3.5 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur-md">
        <button
          type="button"
          onClick={() => setShowHarpPicker(true)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-sky-500/35 bg-sky-500/15 px-3.5 py-1.5 text-xs font-semibold text-sky-300 active:scale-95 transition"
        >
          <Music2 className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate max-w-[145px]">
            {t.harpTypes[harpType]} · {harpKey}
          </span>
        </button>

        {/* 迷你电平条 */}
        <div className="flex flex-1 max-w-[100px] items-center gap-1.5">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#090c12] border border-white/[0.06]">
            <div
              className={`h-full transition-all duration-75 ${
                meter.clipping ? 'bg-rose-500' : meterPct > 75 ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${meterPct}%` }}
            />
          </div>
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${meter.clipping ? 'bg-rose-500 animate-ping' : 'bg-slate-700'}`}
          />
        </div>

        <button
          type="button"
          onClick={onToggleMic}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold active:scale-95 transition ${
            micActive
              ? 'bg-emerald-500 text-slate-950 shadow-[0_0_12px_rgba(16,185,129,0.4)]'
              : 'bg-sky-500 text-slate-950 shadow-[0_0_12px_rgba(56,189,248,0.35)]'
          }`}
        >
          <Mic className="h-3.5 w-3.5" />
          {micActive ? '已开麦' : '开麦'}
        </button>
      </header>

      {/* 主内容区 */}
      <main className="flex-1 space-y-3 p-3">
        {activeTab === 'stage' && (
          <>
            <HarmonicaVisualizer
              t={t}
              type={harpType}
              harpKey={harpKey}
              diatonicTuning={diatonicTuning}
              chromaticTuning={chromaticTuning}
              customHolesC={activeCustomHolesC}
              mobileView={true}
              targetCue={followAlongTargetCue}
              pitchHz={meter.pitchHz}
              match={meter.match}
              tuner={meter.tuner}
              a4Hz={a4Hz}
              onChangeA4Hz={onChangeA4Hz}
            />
            {(pluginTabs.length > 0 || injectedChromaticTabs.length > 0) && (
              <FollowAlongPanel
                tabs={[...injectedChromaticTabs, ...pluginTabs]}
                externalTabId={externalTabId}
                harmonicaType={harpType}
                harpKey={harpKey}
                onChangeHarpKey={onChangeHarpKey}
                diatonicTuning={diatonicTuning}
                chromaticTuning={chromaticTuning}
                customHolesC={activeCustomHolesC}
                match={meter.match}
                micActive={micActive}
                onEnsureMic={onEnsureMic}
                onStartCountIn={onStartFollowCountIn}
                onTargetCueChange={onFollowAlongTargetCueChange}
                onStatusMessage={onStatusMessage}
                hasBackingTrack={Boolean(track)}
                backingTimeSec={currentTimeSec}
                onStartBacking={() => {
                  if (!isPlaying) onTogglePlay();
                }}
                onStopBacking={() => {
                  if (isPlaying) onStopPlay();
                }}
                onSubtitleStateChange={onSubtitleStateChange}
              />
            )}
            {earTrainingPluginEnabled && (
              <EarTrainingPanel
                harmonicaType={harpType}
                harpKey={harpKey}
                diatonicTuning={diatonicTuning}
                chromaticTuning={chromaticTuning}
                customHolesC={activeCustomHolesC}
                match={meter.match}
                micActive={micActive}
                onEnsureMic={onEnsureMic}
                onStatusMessage={onStatusMessage}
              />
            )}
            {chromaticMasteryPluginEnabled && (
              <ChromaticMasteryPanel
                harmonicaType={harpType}
                harpKey={harpKey}
                chromaticTuning={chromaticTuning}
                customHolesC={activeCustomHolesC}
                match={meter.match}
                micActive={micActive}
                onEnsureMic={onEnsureMic}
                onSwitchToChromatic={() => onChangeHarpType('chromatic12')}
                onSendToFollowAlong={(tab) => {
                  setInjectedChromaticTabs([tab]);
                  setExternalTabId(tab.id);
                  onStatusMessage(`已将「${tab.title}」发送至上方动态简谱跟吹舞台`);
                }}
                onTargetCueChange={onFollowAlongTargetCueChange}
                onStatusMessage={onStatusMessage}
              />
            )}
            {metronomePluginEnabled && (
              <MetronomeBar
                t={t}
                enabled={metroEnabled}
                bpm={metroBpm}
                beatsPerBar={metroBeats}
                subdivision={metroSubdivision}
                sound={metroSound}
                volume={metroVol}
                currentBeat={currentBeat}
                presets={pluginMetronomePresets}
                onApplyPreset={onApplyMetronomePreset}
                onToggle={onToggleMetro}
                onChangeBpm={onChangeMetroBpm}
                onChangeBeatsPerBar={onChangeMetroBeats}
                onChangeSubdivision={onChangeMetroSubdivision}
                onChangeSound={onChangeMetroSound}
                onChangeVolume={onChangeMetroVol}
              />
            )}
          </>
        )}

        {activeTab === 'studio' && (
          <>
            <WaveformPanel
              t={t}
              compact={false}
              harpType={harpType}
              harpKey={harpKey}
              track={track}
              currentTimeSec={currentTimeSec}
              isPlaying={isPlaying}
              tempoRate={tempoRate}
              pitchSemitones={pitchSemitones}
              loopEnabled={loopEnabled}
              loopA={loopA}
              loopB={loopB}
              onImportTrack={onImportTrack}
              onTogglePlay={onTogglePlay}
              onStop={onStopPlay}
              onSeek={onSeek}
              onTempoChange={onTempoChange}
              onPitchChange={onPitchChange}
              onSetLoopA={onSetLoopA}
              onSetLoopB={onSetLoopB}
              onToggleLoop={onToggleLoop}
              onSelectHarpKey={onChangeHarpKey}
              onOpenCircleOfFifths={onOpenCircleOfFifths}
              sectionMarkers={sectionMarkers}
              onAddSectionMarker={onAddSectionMarker}
              onDeleteSectionMarker={onDeleteSectionMarker}
              onApplySectionRange={onApplySectionRange}
            />

            {/* 移动录音控制卡（大号圆形录音按钮 + 降噪门 + 延迟校准） */}
            <section className="rounded-xl border border-[#283042] bg-[#141821] p-4 shadow-lg space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <label className="flex items-center gap-1.5 text-slate-300">
                  <input
                    type="checkbox"
                    checked={countInEnabled}
                    onChange={(e) => onToggleCountIn(e.target.checked)}
                    className="rounded"
                  />
                  {t.countInLabel}
                </label>
                <label className="flex items-center gap-1.5 text-slate-300">
                  <input
                    type="checkbox"
                    checked={recordWithBacking}
                    onChange={(e) => onToggleRecordWithBacking(e.target.checked)}
                    className="rounded"
                  />
                  {t.syncBackingLabel}
                </label>
              </div>

              {/* 大号拇指录音按钮 + 试听 */}
              <div className="flex items-center justify-center gap-5 py-2">
                <button
                  type="button"
                  onClick={onToggleRecord}
                  className={`flex h-20 w-20 flex-col items-center justify-center rounded-full text-xs font-bold shadow-xl transition active:scale-95 ${
                    isRecording
                      ? 'bg-rose-600 text-white animate-pulse ring-4 ring-rose-500/40'
                      : countInBeat !== null
                        ? 'bg-amber-500 text-slate-950 animate-pulse ring-4 ring-amber-400/40'
                        : 'bg-rose-500 text-white hover:bg-rose-400 ring-4 ring-rose-500/20'
                  }`}
                >
                  {isRecording || countInBeat !== null ? (
                    <Square className="h-6 w-6 mb-0.5" />
                  ) : (
                    <Circle className="h-6 w-6 mb-0.5 fill-current" />
                  )}
                  <span>
                    {countInBeat !== null
                      ? `${countInBeat}/${metroBeats}`
                      : isRecording
                        ? '停止'
                        : '录音'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onPreviewMix}
                  disabled={tracks.length === 0 && !track}
                  className="inline-flex h-12 items-center gap-1.5 rounded-xl border border-[#283042] bg-[#1b202c] px-5 text-xs font-semibold text-slate-100 disabled:opacity-40"
                >
                  <Play className="h-4 w-4" />
                  {t.previewMix}
                </button>
              </div>

              {/* 前端降噪门 */}
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-2 text-xs">
                <label className="flex items-center gap-1.5 text-slate-300">
                  <input
                    type="checkbox"
                    checked={noiseGateEnabled}
                    onChange={(e) => onToggleNoiseGate(e.target.checked)}
                    className="rounded"
                  />
                  <span>前端降噪门</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={-60}
                    max={-25}
                    step={1}
                    value={noiseGateThresholdDb}
                    disabled={!noiseGateEnabled}
                    onChange={(e) => onChangeNoiseGateDb(Number(e.target.value))}
                    className="w-24 disabled:opacity-40"
                  />
                  <span className="font-mono text-[11px] text-slate-400">{noiseGateThresholdDb}dB</span>
                </div>
              </div>

              {/* 延迟校准 */}
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-2 text-xs">
                <span className="text-slate-400">{t.latencyCalibrateLabel}:</span>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 rounded border border-[#283042] bg-[#141821] px-1.5 py-0.5 font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() => onChangeLatencyMs(Math.max(-500, latencyCompensationMs - 5))}
                      className="px-1.5 py-0.5 text-slate-300"
                    >
                      -5
                    </button>
                    <span className="min-w-[40px] text-center text-sky-300">{latencyCompensationMs}ms</span>
                    <button
                      type="button"
                      onClick={() => onChangeLatencyMs(Math.min(500, latencyCompensationMs + 5))}
                      className="px-1.5 py-0.5 text-slate-300"
                    >
                      +5
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={onCalibrateLatency}
                    disabled={isCalibrating || isRecording || countInBeat !== null}
                    className="rounded-md border border-sky-500/30 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-300 disabled:opacity-40"
                  >
                    {isCalibrating ? t.calibratingBtn : t.calibrateBtn}
                  </button>
                </div>
              </div>

              {/* 导出 3 按钮 */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onExportAudio('wav')}
                  disabled={(tracks.length === 0 && !track) || videoExportProgress !== null}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  WAV
                </button>
                <button
                  type="button"
                  onClick={() => onExportAudio('mp3')}
                  disabled={(tracks.length === 0 && !track) || videoExportProgress !== null}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-sky-500 py-2.5 text-xs font-bold text-slate-950 disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  MP3
                </button>
                <button
                  type="button"
                  onClick={onExportVideo}
                  disabled={tracks.length === 0 && !track}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-violet-500 py-2.5 text-xs font-bold text-white disabled:opacity-40"
                >
                  <Video className="h-3.5 w-3.5" />
                  {videoExportProgress !== null ? `${Math.round(videoExportProgress * 100)}%` : t.exportVideoBtn}
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1 text-xs">
                <span className="text-slate-400 whitespace-nowrap">{t.backingVol}</span>
                <input
                  type="range"
                  min={0}
                  max={1.2}
                  step={0.05}
                  value={backingVol}
                  onChange={(e) => onChangeBackingVol(Number(e.target.value))}
                  className="flex-1"
                />
                <span className="w-10 text-right font-mono text-slate-400">
                  {Math.round(backingVol * 100)}%
                </span>
              </div>
            </section>

            {multitrackRackPluginEnabled && (
              <TrackListPanel
                t={t}
                tracks={tracks}
                presets={allPresets}
                onImportTrack={onImportTrackToRack}
                onUpdateTrack={onUpdateTrack}
                onDeleteTrack={onDeleteTrack}
                onSmartMasterTrack={onSmartMasterTrack}
                onSplitTrackTakes={onSplitTrackTakes}
                onDenoiseTrack={onDenoiseTrack}
                onDeclickTrack={onDeclickTrack}
                onSilenceTrackRegion={onSilenceTrackRegion}
                onTrimTrackRegion={onTrimTrackRegion}
              />
            )}
          </>
        )}

        {activeTab === 'tone' && (
          <PresetPanel
            t={t}
            compact={false}
            presets={allPresets}
            selectedPresetId={presetId}
            editingParams={editingParams}
            onSelectPreset={onSelectPreset}
            onChangeParams={onChangeDspParams}
            onSaveCustomPreset={onSaveCustomPreset}
            onDeleteCustomPreset={onDeleteCustomPreset}
          />
        )}

        {activeTab === 'more' && (
          <MobileMoreTab
            t={t}
            devices={devices}
            selectedDeviceId={selectedDeviceId}
            onSelectDevice={onSelectDevice}
            themePref={themePref}
            pluginThemes={pluginThemes}
            onChangeTheme={onChangeTheme}
            locale={locale}
            onChangeLocale={onChangeLocale}
            midiDeviceCount={midiDeviceCount}
            onOpenPedal={onOpenPedal}
            onOpenPlugins={onOpenPlugins}
            onOpenProject={onOpenProject}
            onSaveProject={onSaveProject}
            onOpenHelp={onOpenHelp}
            onSwitchToDesktop={onSwitchToDesktop}
            statusMsg={statusMsg}
          />
        )}
      </main>

      {/* 20:9 拇指热区悬浮快捷控制条（舞台与录音页可见） */}
      {showThumbBar && (
        <div
          className="fixed left-3 right-3 z-30 flex items-center gap-2 rounded-2xl border border-white/[0.1] bg-[#141821]/92 px-3 py-2 shadow-[0_8px_28px_-6px_rgba(0,0,0,0.8)] backdrop-blur-md"
          style={{ bottom: 'calc(4rem + env(safe-area-inset-bottom))' }}
        >
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!track}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#283042] bg-[#0c0e14] text-xs font-semibold text-slate-200 active:scale-95 disabled:opacity-40 transition"
          >
            {isPlaying ? <Square className="h-3.5 w-3.5 text-sky-400" /> : <Play className="h-3.5 w-3.5 text-sky-400" />}
            <span>{isPlaying ? '暂停' : '播放伴奏'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleRecord}
            className={`inline-flex h-10 flex-[1.2] items-center justify-center gap-1.5 rounded-xl text-xs font-bold active:scale-95 transition ${
              isRecording || countInBeat !== null
                ? 'bg-rose-600 text-white animate-pulse'
                : 'bg-rose-500 text-white shadow-[0_4px_14px_-4px_rgba(244,63,94,0.5)]'
            }`}
          >
            {isRecording || countInBeat !== null ? (
              <Square className="h-3.5 w-3.5" />
            ) : (
              <Circle className="h-3.5 w-3.5 fill-current" />
            )}
            <span>
              {countInBeat !== null
                ? `预备拍 ${countInBeat}`
                : isRecording
                  ? '停止录音'
                  : '一键录音'}
            </span>
          </button>

          {metronomePluginEnabled && (
            <button
              type="button"
              onClick={onToggleMetro}
              className={`inline-flex h-10 items-center justify-center rounded-xl border px-3 text-xs font-semibold active:scale-95 transition ${
                metroEnabled
                  ? 'border-emerald-500/45 bg-emerald-500/20 text-emerald-300'
                  : 'border-[#283042] bg-[#0c0e14] text-slate-300'
              }`}
            >
              {metroBpm}
            </button>
          )}
        </div>
      )}

      {/* 移动端浮动玻璃胶囊 Toast */}
      {toastVisible && (
        <div
          className="hs-fade-in fixed left-1/2 z-40 flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-full border border-white/[0.12] bg-[#141821]/95 px-4 py-2 text-xs text-slate-100 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.85)] backdrop-blur-md"
          style={{
            bottom: showThumbBar
              ? 'calc(7.75rem + env(safe-area-inset-bottom))'
              : 'calc(4.5rem + env(safe-area-inset-bottom))',
          }}
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
          <span className="truncate">{statusMsg}</span>
        </div>
      )}

      {/* 底部 4-Tab 导航栏 */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-4 border-t border-white/[0.08] bg-[#141821]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
        {(
          [
            { id: 'stage', label: '舞台', icon: Music2 },
            { id: 'studio', label: '录音', icon: Mic },
            { id: 'tone', label: '音色', icon: Sliders },
            { id: 'more', label: '更多', icon: Settings },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-medium active:scale-95 transition ${
                active ? 'text-sky-400' : 'text-slate-400'
              }`}
            >
              {active && (
                <span className="absolute top-0 h-0.5 w-8 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
              )}
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* 预备拍全屏大字倒计时浮层 */}
      {countInBeat !== null && (
        <div
          onClick={onToggleRecord}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/75 backdrop-blur-md"
        >
          <span className="text-xs uppercase tracking-widest text-amber-300">预备拍 Count-in</span>
          <span className="my-2 font-mono text-8xl font-black text-amber-400 animate-pulse">
            {countInBeat}
          </span>
          <span className="text-xs text-slate-400">第 {countInBeat} / {metroBeats} 拍（点击屏幕可取消）</span>
        </div>
      )}

      {/* 口琴型号与调性底部 Bottom Sheet 抽屉 */}
      {showHarpPicker && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowHarpPicker(false);
          }}
          className="fixed inset-0 z-50 flex items-end bg-black/70 backdrop-blur-md"
        >
          <div className="hs-fade-in w-full rounded-t-3xl border-t border-white/[0.1] bg-[#141821] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-16px_48px_rgba(0,0,0,0.75)] space-y-4">
            <div className="mx-auto h-1 w-10 rounded-full bg-slate-600/80" />
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-100">选择口琴与调性</span>
              <button
                type="button"
                onClick={() => setShowHarpPicker(false)}
                className="rounded-lg p-1 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <span className="text-slate-400">口琴类型</span>
              <div className="flex flex-wrap gap-1.5">
                {HARP_TYPE_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeHarpType(id)}
                    className={`rounded-lg px-2.5 py-1.5 font-medium ${
                      harpType === id
                        ? 'bg-sky-500 text-slate-950 font-bold'
                        : 'border border-[#283042] bg-[#0c0e14] text-slate-300'
                    }`}
                  >
                    {t.harpTypes[id]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <span className="text-slate-400">口琴调性</span>
              <div className="grid grid-cols-4 gap-1.5">
                {HARMONICA_KEYS.map((k) => (
                  <button
                    key={k.key}
                    type="button"
                    onClick={() => onChangeHarpKey(k.key)}
                    className={`rounded-lg py-1.5 font-mono ${
                      harpKey === k.key
                        ? 'bg-emerald-500 text-slate-950 font-bold'
                        : 'border border-[#283042] bg-[#0c0e14] text-slate-300'
                    }`}
                  >
                    {k.key}
                  </button>
                ))}
              </div>
            </div>

            {(harpType === 'diatonic10' ||
              harpType === 'chromatic12' ||
              harpType === 'chromatic14' ||
              harpType === 'chromatic16') && (
              <div className="space-y-2 text-xs">
                <span className="text-slate-400">调弦排列</span>
                <select
                  value={
                    selectedPluginTuningId &&
                    pluginTunings.some((pt) => pt.id === selectedPluginTuningId && pt.targetType === harpType)
                      ? `plugin:${selectedPluginTuningId}`
                      : harpType === 'diatonic10'
                        ? diatonicTuning
                        : chromaticTuning
                  }
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v.startsWith('plugin:')) {
                      onSelectPluginTuning(v.slice(7));
                    } else {
                      onSelectPluginTuning(null);
                      if (harpType === 'diatonic10') {
                        onChangeDiatonicTuning(v as DiatonicTuning);
                      } else {
                        onChangeChromaticTuning(v as ChromaticTuning);
                      }
                    }
                  }}
                  className="w-full rounded-lg border border-[#283042] bg-[#0c0e14] px-3 py-2 text-xs text-slate-200"
                >
                  {harpType === 'diatonic10' ? (
                    <>
                      <option value="richter">Richter (标准)</option>
                      <option value="paddy">Paddy Richter</option>
                      <option value="country">Country (乡村)</option>
                      <option value="melody_maker">Melody Maker (MM)</option>
                      <option value="natural_minor">Natural Minor (自然小调)</option>
                    </>
                  ) : (
                    <>
                      <option value="solo">Solo (标准)</option>
                      <option value="c6">C6 (爵士六和弦)</option>
                    </>
                  )}
                  {pluginTunings
                    .filter((pt) => pt.targetType === harpType)
                    .map((pt) => (
                      <option key={pt.id} value={`plugin:${pt.id}`}>
                        [插件] {pt.name}
                      </option>
                    ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowHarpPicker(false)}
              className="w-full rounded-xl bg-sky-500 py-2.5 text-xs font-bold text-slate-950"
            >
              确定
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
