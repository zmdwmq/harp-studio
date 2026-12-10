import React from 'react';
import { AudioEngine, BackingTrackInfo, HarpTrackMeta, MeterAndPitchFrame, MetronomeSound } from '../audio/AudioEngine';
import type { VideoJianpuSubtitle } from '../audio/VideoExporter';
import { BreathAction, ChromaticTuning, DiatonicTuning, HarmonicaHole, HarmonicaKey, HarmonicaType } from '../core/harmonicaMap';
import type { PluginTabSong } from '../core/pluginSystem';
import { FollowAlongPanel } from './FollowAlongPanel';
import { UiMode } from './HeaderBar';

const ChromaticMasteryPanel = React.lazy(() =>
  import('./ChromaticMasteryPanel').then((m) => ({ default: m.ChromaticMasteryPanel })),
);
const EarTrainingPanel = React.lazy(() =>
  import('./EarTrainingPanel').then((m) => ({ default: m.EarTrainingPanel })),
);
const LiveTabTranscriberPanel = React.lazy(() =>
  import('./LiveTabTranscriberPanel').then((m) => ({ default: m.LiveTabTranscriberPanel })),
);

export type StudioDockTab = 'follow' | 'chromatic' | 'ear' | 'transcriber' | 'tracks' | 'all' | 'none';

interface StudioExtensionCardProps {
  uiMode: UiMode;
  studioDockTab: StudioDockTab;
  onSelectStudioDockTab: (tab: StudioDockTab) => void;
  pluginTabs: PluginTabSong[];
  injectedChromaticTabs: PluginTabSong[];
  externalFollowTabId: string | null;
  chromaticMasteryPluginEnabled: boolean;
  liveTabTranscriberPluginEnabled: boolean;
  earTrainingPluginEnabled: boolean;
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
  uiMode,
  studioDockTab,
  onSelectStudioDockTab,
  pluginTabs,
  injectedChromaticTabs,
  externalFollowTabId,
  chromaticMasteryPluginEnabled,
  liveTabTranscriberPluginEnabled,
  earTrainingPluginEnabled,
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
  onStatusMessage,
  onSendChromaticToFollow,
  onSaveScoreToProjectHub,
  onSubtitleStateChange,
  syncedTempo,
}) => {
  const isElder = uiMode === 'elder';
  const hasFollowTabs = pluginTabs.length > 0 || injectedChromaticTabs.length > 0;
  if (
    uiMode === 'simple' ||
    (isElder && !hasFollowTabs) ||
    (!isElder &&
      pluginTabs.length === 0 &&
      !chromaticMasteryPluginEnabled &&
      !liveTabTranscriberPluginEnabled &&
      !earTrainingPluginEnabled)
  ) {
    return null;
  }

  const ensureMic = async () => {
    if (!micActive) await onToggleMic();
  };

  return (
    <div className="rounded-xl border border-[#283042] bg-[#141821] shadow-lg">
      {!isElder && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {pluginTabs.length > 0 && (
            <button
              type="button"
              onClick={() => onSelectStudioDockTab(studioDockTab === 'follow' ? 'none' : 'follow')}
              className={`rounded-lg px-3 py-1 font-medium active:scale-95 transition ${
                studioDockTab === 'follow' || studioDockTab === 'all'
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
              }`}
            >
              动态简谱跟吹
            </button>
          )}
          {chromaticMasteryPluginEnabled && (
            <button
              type="button"
              onClick={() =>
                onSelectStudioDockTab(studioDockTab === 'chromatic' ? 'none' : 'chromatic')
              }
              className={`rounded-lg px-3 py-1 font-medium active:scale-95 transition ${
                studioDockTab === 'chromatic' || studioDockTab === 'all'
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
              }`}
            >
              半音阶 12 调
            </button>
          )}
          {earTrainingPluginEnabled && (
            <button
              type="button"
              onClick={() => onSelectStudioDockTab(studioDockTab === 'ear' ? 'none' : 'ear')}
              className={`rounded-lg px-3 py-1 font-medium active:scale-95 transition ${
                studioDockTab === 'ear' || studioDockTab === 'all'
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
              }`}
            >
              听音找孔训练
            </button>
          )}
          {liveTabTranscriberPluginEnabled && (
            <button
              type="button"
              onClick={() =>
                onSelectStudioDockTab(studioDockTab === 'transcriber' ? 'none' : 'transcriber')
              }
              className={`rounded-lg px-3 py-1 font-medium active:scale-95 transition ${
                studioDockTab === 'transcriber' || studioDockTab === 'all'
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
              }`}
            >
              复盘简谱轨
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => onSelectStudioDockTab(studioDockTab === 'all' ? 'follow' : 'all')}
            className={`rounded-md px-2 py-0.5 transition ${
              studioDockTab === 'all'
                ? 'bg-sky-500/15 text-sky-300'
                : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
            }`}
          >
            {studioDockTab === 'all' ? '单栏聚焦' : '全部平铺'}
          </button>
          <button
            type="button"
            onClick={() => onSelectStudioDockTab('none')}
            className={`rounded-md px-2 py-0.5 transition ${
              studioDockTab === 'none'
                ? 'bg-white/[0.08] text-slate-200'
                : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
            }`}
          >
            收起
          </button>
        </div>
        </div>
      )}

      {(isElder || studioDockTab !== 'none') && (
        <div className="p-2 space-y-2.5">
          {hasFollowTabs &&
            (isElder || studioDockTab === 'follow' || studioDockTab === 'all') && (
              <FollowAlongPanel
                embedded={isElder || studioDockTab !== 'all'}
                elderMode={isElder}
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
              />
            )}

          {chromaticMasteryPluginEnabled &&
            (studioDockTab === 'chromatic' || studioDockTab === 'all') && (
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
                  onChangeHarpType('chromatic12');
                  engine.setHarmonicaConfig(
                    'chromatic12',
                    harpKey,
                    diatonicTuning,
                    chromaticTuning,
                    activePluginHolesC
                  );
                  onStatusMessage('已切换为 12孔半音阶口琴');
                }}
                onSendToFollowAlong={onSendChromaticToFollow}
                onTargetCueChange={onTargetCueChange}
                onStatusMessage={onStatusMessage}
              />
              </React.Suspense>
            )}

          {earTrainingPluginEnabled &&
            (studioDockTab === 'ear' || studioDockTab === 'all') && (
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
              />
              </React.Suspense>
            )}

          {liveTabTranscriberPluginEnabled &&
            (studioDockTab === 'transcriber' || studioDockTab === 'all' || isRecording) && (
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
          )}
        </div>
      )}
    </div>
  );
};
