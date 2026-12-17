import React from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Drum,
  Ear,
  FileMusic,
  LayoutGrid,
  Maximize2,
  Music2,
} from 'lucide-react';
import { AudioEngine, BackingTrackInfo, HarpTrackMeta, MeterAndPitchFrame, MetronomeSound } from '../audio/AudioEngine';
import type { JamConfig } from '../audio/jamBandEngine';
import type { VideoJianpuSubtitle } from '../audio/VideoExporter';
import {
  BreathAction,
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  normalizeKeyForHarmonicaType,
} from '../core/harmonicaMap';
import type { ImprovOverlayContext } from '../core/improvCoach';
import type { UiExperienceMode } from '../core/experienceMode';
import { useLicense } from '../core/license';
import type { PluginTabSong } from '../core/pluginSystem';
import { FollowAlongPanel } from './FollowAlongPanel';
import { Button, Card, ProBadge, ProGate } from './ui';

const ChromaticMasteryPanel = React.lazy(() =>
  import('./ChromaticMasteryPanel').then((m) => ({ default: m.ChromaticMasteryPanel })),
);
const JamBandPanel = React.lazy(() =>
  import('./JamBandPanel').then((m) => ({ default: m.JamBandPanel })),
);
const EarTrainingPanel = React.lazy(() =>
  import('./EarTrainingPanel').then((m) => ({ default: m.EarTrainingPanel })),
);
const LiveTabTranscriberPanel = React.lazy(() =>
  import('./LiveTabTranscriberPanel').then((m) => ({ default: m.LiveTabTranscriberPanel })),
);

export type StudioDockTab = 'follow' | 'chromatic' | 'jam' | 'ear' | 'transcriber' | 'tracks' | 'all' | 'none';

interface StudioExtensionCardProps {
  experienceMode?: UiExperienceMode;
  studioDockTab: StudioDockTab;
  onSelectStudioDockTab: (tab: StudioDockTab) => void;
  pluginTabs: PluginTabSong[];
  injectedChromaticTabs: PluginTabSong[];
  externalFollowTabId: string | null;
  chromaticMasteryPluginEnabled: boolean;
  liveTabTranscriberPluginEnabled: boolean;
  earTrainingPluginEnabled: boolean;
  jamBandPluginEnabled?: boolean;
  engine: AudioEngine;
  harpType: HarmonicaType;
  onChangeHarpType: (type: HarmonicaType) => void;
  harpKey: HarmonicaKey;
  onChangeHarpKey: (k: HarmonicaKey) => void;
  diatonicTuning: DiatonicTuning;
  chromaticTuning: ChromaticTuning;
  activePluginHolesC?: HarmonicaHole[];
  meter: MeterAndPitchFrame;
  micActive: boolean;
  onToggleMic: () => Promise<void>;
  metroBpm: number;
  onChangeMetroBpm?: (bpm: number) => void;
  metroEnabled?: boolean;
  onSetMetroEnabled?: (enabled: boolean) => void;
  metroBeats: number;
  metroSound: MetronomeSound;
  metroVol: number;
  isRecording: boolean;
  tracks: HarpTrackMeta[];
  track: BackingTrackInfo | null;
  currentTimeSec: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onStopPlay: () => void;
  onTargetCueChange: (cue: { hole: number; action: BreathAction } | null) => void;
  onImprovOverlayChange?: (ctx: ImprovOverlayContext | null) => void;
  onRenderJamToBackingTrack?: (cfg: JamConfig) => Promise<void>;
  onStatusMessage: (msg: string) => void;
  onSendChromaticToFollow: (tab: PluginTabSong) => void;
  onSaveScoreToProjectHub?: (payload: {
    title: string;
    notation: string;
    bpm: number;
    key: HarmonicaKey;
    harmonicaType: HarmonicaType;
  }) => void;
  onSubtitleStateChange: (sub: VideoJianpuSubtitle | undefined) => void;
  syncedTempo?: { bpm: number; isSwing: boolean; nonce: number } | null;
}

export const StudioExtensionCard: React.FC<StudioExtensionCardProps> = ({
  experienceMode = 'studio',
  studioDockTab,
  onSelectStudioDockTab,
  pluginTabs,
  injectedChromaticTabs,
  externalFollowTabId,
  chromaticMasteryPluginEnabled,
  liveTabTranscriberPluginEnabled,
  earTrainingPluginEnabled,
  jamBandPluginEnabled = true,
  engine,
  harpType,
  onChangeHarpType,
  harpKey,
  onChangeHarpKey,
  diatonicTuning,
  chromaticTuning,
  activePluginHolesC,
  meter,
  micActive,
  onToggleMic,
  metroBpm,
  onChangeMetroBpm,
  metroEnabled,
  onSetMetroEnabled,
  metroBeats,
  metroSound,
  metroVol,
  isRecording,
  tracks,
  track,
  currentTimeSec,
  isPlaying,
  onTogglePlay,
  onStopPlay,
  onTargetCueChange,
  onImprovOverlayChange,
  onRenderJamToBackingTrack,
  onStatusMessage,
  onSendChromaticToFollow,
  onSaveScoreToProjectHub,
  onSubtitleStateChange,
  syncedTempo,
}) => {
  const { isPro } = useLicense();
  const isGuided = experienceMode === 'guided';
  const hasFollowTabs = pluginTabs.length > 0 || injectedChromaticTabs.length > 0;

  const ensureMic = async () => {
    if (!micActive) await onToggleMic();
  };

  const dockTabs: Array<{ id: Exclude<StudioDockTab, 'tracks' | 'all' | 'none'>; label: string; icon: React.ReactNode; isProFeature?: boolean }> = [];
  if (pluginTabs.length > 0) {
    dockTabs.push({ id: 'follow', label: '动态简谱跟吹', icon: <BookOpen className="h-3.5 w-3.5" /> });
  }
  if (chromaticMasteryPluginEnabled && (!isGuided || harpType.startsWith('chromatic'))) {
    dockTabs.push({ id: 'chromatic', label: '半音阶 12 调', icon: <Music2 className="h-3.5 w-3.5" />, isProFeature: true });
  }
  if (jamBandPluginEnabled) {
    dockTabs.push({ id: 'jam', label: '即兴伴奏', icon: <Drum className="h-3.5 w-3.5" />, isProFeature: true });
  }
  if (earTrainingPluginEnabled) {
    dockTabs.push({ id: 'ear', label: '听音找孔训练', icon: <Ear className="h-3.5 w-3.5" />, isProFeature: true });
  }
  if (liveTabTranscriberPluginEnabled && !isGuided) {
    dockTabs.push({ id: 'transcriber', label: '复盘简谱轨', icon: <FileMusic className="h-3.5 w-3.5" />, isProFeature: true });
  }
  const firstAvailableTab: StudioDockTab = dockTabs[0]?.id ?? 'follow';
  const isCollapsed = studioDockTab === 'none';

  return (
    <Card variant="panel" padding="none" className="overflow-hidden">
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 ${
          isCollapsed ? '' : 'border-b border-hs-border'
        }`}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-hs-control border border-hs-border bg-hs-bg p-0.5 text-hs-sm"
            role="tablist"
            aria-label="底部练琴扩展区"
          >
            {dockTabs.map((tab) => {
              const active = studioDockTab === tab.id || studioDockTab === 'all';
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectStudioDockTab(studioDockTab === tab.id ? 'none' : tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-hs-control px-2.5 py-1 font-medium active:scale-95 transition duration-hs-fast ${
                    active
                      ? 'bg-sky-500/20 text-hs-accent shadow-sm'
                      : 'text-hs-muted hover:bg-hs-hover hover:text-hs-text'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.isProFeature && !isPro && <ProBadge />}
                </button>
              );
            })}
          </div>
          {isCollapsed && (
            <span className="text-hs-xs text-hs-muted">
              已收起，点击标签或「展开」恢复练琴扩展舱
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {dockTabs.length > 1 && (
            <Button
              type="button"
              size="xs"
              variant="subtle"
              active={studioDockTab === 'all'}
              onClick={() =>
                onSelectStudioDockTab(studioDockTab === 'all' ? firstAvailableTab : 'all')
              }
              leftIcon={
                studioDockTab === 'all' ? (
                  <Maximize2 className="h-3 w-3" />
                ) : (
                  <LayoutGrid className="h-3 w-3" />
                )
              }
            >
              {studioDockTab === 'all' ? '单栏聚焦' : '全部平铺'}
            </Button>
          )}
          <Button
            type="button"
            size="xs"
            variant="subtle"
            active={isCollapsed}
            onClick={() => onSelectStudioDockTab(isCollapsed ? firstAvailableTab : 'none')}
            leftIcon={
              isCollapsed ? (
                <ChevronDown className="h-3 w-3" />
              ) : (
                <ChevronUp className="h-3 w-3" />
              )
            }
          >
            {isCollapsed ? '展开' : '收起'}
          </Button>
        </div>
      </div>

      {studioDockTab !== 'none' && (
        <div className="p-2 space-y-2.5">
          {hasFollowTabs &&
            (studioDockTab === 'follow' || studioDockTab === 'all') && (
              <FollowAlongPanel
                experienceMode={experienceMode}
                embedded={studioDockTab !== 'all'}
                tabs={[...injectedChromaticTabs, ...pluginTabs]}
                externalTabId={externalFollowTabId}
                harmonicaType={harpType}
                harpKey={harpKey}
                onChangeHarpKey={(k) => {
                  onChangeHarpKey(k);
                  engine.setHarmonicaConfig(
                    harpType,
                    k,
                    diatonicTuning,
                    chromaticTuning,
                    activePluginHolesC
                  );
                }}
                diatonicTuning={diatonicTuning}
                chromaticTuning={chromaticTuning}
                customHolesC={activePluginHolesC}
                match={meter.match}
                meterRms={meter.rms}
                pitchConfidence={meter.confidence}
                micActive={micActive}
                onEnsureMic={ensureMic}
                onStartCountIn={(bpmVal, onDone) =>
                  engine.startCountIn(
                    { bpm: bpmVal, beatsPerBar: metroBeats, sound: metroSound, volume: metroVol },
                    () => {},
                    onDone
                  )
                }
                onTargetCueChange={onTargetCueChange}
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
                syncedTempo={syncedTempo}
                onStartJamPractice={(opts) =>
                  engine.startJam({
                    styleId: opts.styleId,
                    keyPc: opts.keyPc,
                    bpm: opts.bpm,
                    progressionId: opts.progressionId,
                    customText: opts.customText,
                    gmOverride: opts.gmOverride,
                    volumes: {
                      drums: 0.85,
                      bass: 0.85,
                      comp: 0.85,
                      ...(opts.volumes ?? {}),
                    },
                    master: 0.75,
                    loops: 0,
                  })
                }
                onUpdateJamPractice={(opts) =>
                  engine.updateJam?.({
                    ...opts,
                    volumes: opts.volumes
                      ? {
                          drums: 0.85,
                          bass: 0.85,
                          comp: 0.85,
                          ...opts.volumes,
                        }
                      : undefined,
                  })
                }
                onStopJamPractice={() => engine.stopJam?.()}
                onSetJamLoopRange={(range) => engine.setJamLoopRange?.(range)}
                onSeekJamBar={(barIndex, stepInBar) => engine.seekJamBar?.(barIndex, stepInBar)}
                subscribeJamState={(cb) => engine.subscribeJamState?.(cb) ?? (() => {})}
                subscribeJamPosition={(cb) => engine.subscribeJamPosition?.(cb) ?? (() => {})}
                getSharedAudioContext={() => engine.getSharedAudioContext?.() ?? null}
              />
            )}

          {chromaticMasteryPluginEnabled &&
            (studioDockTab === 'chromatic' || studioDockTab === 'all') && (
              <ProGate
                feature="chromatic_12_keys"
                featureLabel="半音阶 12 调大师训练"
                description="解锁 12 个调性指法切换、36 首半音阶分级曲库与跟吹联动。"
              >
                <React.Suspense fallback={null}>
                  <ChromaticMasteryPanel
                embedded={studioDockTab !== 'all'}
                syncedTempo={syncedTempo}
                harmonicaType={harpType}
                harpKey={harpKey}
                chromaticTuning={chromaticTuning}
                customHolesC={activePluginHolesC}
                match={meter.match}
                micActive={micActive}
                onEnsureMic={ensureMic}
                onSwitchToChromatic={() => {
                  const nextKey = normalizeKeyForHarmonicaType('chromatic12', harpKey);
                  onChangeHarpType('chromatic12');
                  if (nextKey !== harpKey) onChangeHarpKey(nextKey);
                  engine.setHarmonicaConfig(
                    'chromatic12',
                    nextKey,
                    diatonicTuning,
                    chromaticTuning,
                    activePluginHolesC
                  );
                  onStatusMessage('已切换为 12孔半音阶口琴');
                }}
                onSendToFollowAlong={onSendChromaticToFollow}
                onTargetCueChange={onTargetCueChange}
                onStatusMessage={onStatusMessage}
                getSharedAudioContext={() => engine.getSharedAudioContext?.() ?? null}
              />
                </React.Suspense>
              </ProGate>
            )}

          {jamBandPluginEnabled && (studioDockTab === 'jam' || studioDockTab === 'all') && (
            <ProGate
              feature="jam_band_accompaniment"
              featureLabel="即兴伴奏（Jam 乐队教练）"
              description="解锁多风格自动鼓点/贝斯/和弦伴奏与即兴练习混缩导出。"
            >
              <React.Suspense fallback={null}>
                <JamBandPanel
                embedded={studioDockTab !== 'all'}
                engine={engine}
                harpType={harpType}
                harpKey={harpKey}
                metroBpm={metroBpm}
                onChangeMetroBpm={onChangeMetroBpm}
                metroEnabled={metroEnabled}
                onSetMetroEnabled={onSetMetroEnabled}
                match={meter.match}
                onImprovOverlayChange={onImprovOverlayChange}
                onRenderToBackingTrack={onRenderJamToBackingTrack}
                onStatusMessage={onStatusMessage}
              />
              </React.Suspense>
            </ProGate>
          )}

          {earTrainingPluginEnabled &&
            (studioDockTab === 'ear' || studioDockTab === 'all') && (
              <ProGate
                feature="ear_training_drill"
                featureLabel="听音找孔训练"
                description="解锁音程/孔位盲听训练与即时吹奏判分。"
              >
                <React.Suspense fallback={null}>
                  <EarTrainingPanel
                embedded={studioDockTab !== 'all'}
                harmonicaType={harpType}
                harpKey={harpKey}
                diatonicTuning={diatonicTuning}
                chromaticTuning={chromaticTuning}
                customHolesC={activePluginHolesC}
                match={meter.match}
                micActive={micActive}
                onEnsureMic={ensureMic}
                onStatusMessage={onStatusMessage}
                getSharedAudioContext={() => engine.getSharedAudioContext?.() ?? null}
              />
                </React.Suspense>
              </ProGate>
            )}

          {liveTabTranscriberPluginEnabled &&
            (isPro
              ? studioDockTab === 'transcriber' || studioDockTab === 'all' || isRecording
              : studioDockTab === 'transcriber' || studioDockTab === 'all') && (
            <ProGate
              feature="live_tab_transcriber"
              featureLabel="复盘简谱轨"
              description="解锁录音/伴奏自动扒谱转简谱与一键入库曲目中心。"
            >
              <React.Suspense fallback={null}>
                <LiveTabTranscriberPanel
                embedded={studioDockTab !== 'all'}
                visible={studioDockTab === 'transcriber' || studioDockTab === 'all'}
                harmonicaType={harpType}
                harmonicaKey={harpKey}
                diatonicTuning={diatonicTuning}
                chromaticTuning={chromaticTuning}
                customHolesC={activePluginHolesC}
                bpm={metroBpm}
                beatsPerBar={metroBeats}
                a4Hz={engine.getA4Hz()}
                backingBeatGrid={track?.beatGrid ?? null}
                isRecording={isRecording}
                micActive={micActive}
                match={meter.match}
                tracks={tracks}
                onPreviewTrackRegion={(id, s, e) => engine.previewTrackRegion(id, s, e)}
                onGetTrackPcm={(id) => engine.getTrackPcm(id)}
                onDecodeAudioFile={(buf) => engine.decodeAudioFileToMono(buf)}
                onApplyDetectedKey={(k) => {
                  onChangeHarpKey(k);
                  engine.setHarmonicaConfig(
                    harpType,
                    k,
                    diatonicTuning,
                    chromaticTuning,
                    activePluginHolesC
                  );
                }}
                onEnsureMic={ensureMic}
                onSendToFollowAlong={onSendChromaticToFollow}
                onSaveScoreToProjectHub={onSaveScoreToProjectHub}
                onSetVideoSubtitle={onSubtitleStateChange}
                onStatusMessage={onStatusMessage}
              />
              </React.Suspense>
            </ProGate>
          )}
        </div>
      )}
    </Card>
  );
};
