import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TRANSLATIONS } from '../i18n';
import { ShortcutsModal } from '../../components/ShortcutsModal';
import { PitchTrajectoryPanel } from '../../components/visualizer/PitchTrajectoryPanel';
import { ReedTunerPanel } from '../../components/visualizer/ReedTunerPanel';
import { MetronomeSectionMapEditor } from '../../components/metronome/MetronomeSectionMapEditor';
import { RecordingExportCard } from '../../components/RecordingExportCard';
import { AccuracyTrackerModal } from '../../components/AccuracyTrackerModal';
import { DEFAULT_SECTION_MAP } from '../metronomePresets';

describe('UI component SSR smoke tests', () => {
  it('renders ShortcutsModal across zh/en/ja and elder mode without errors', () => {
    for (const locale of ['zh', 'en', 'ja'] as const) {
      const t = TRANSLATIONS[locale];
      const html = renderToStaticMarkup(
        <ShortcutsModal open={true} onClose={() => {}} t={t} uiMode="elder" />,
      );
      expect(html).toContain(t.shortcutsModal.title);
      expect(html).toContain('Space');
    }
  });

  it('renders visualizer subpanels and metronome section map cleanly', () => {
    const t = TRANSLATIONS.zh;
    const waveHtml = renderToStaticMarkup(
      <PitchTrajectoryPanel
        t={t}
        match={null}
        pitchHz={null}
        rms={0}
        peak={0}
        waveMode="pitch"
        onChangeWaveMode={() => {}}
      />,
    );
    expect(waveHtml).toContain(t.stageWave.pitchLabel);
    expect(waveHtml).toContain('定格');

    const tunerHtml = renderToStaticMarkup(
      <ReedTunerPanel t={t} tuner={null} a4Hz={440} onChangeA4Hz={() => {}} />,
    );
    expect(tunerHtml).toContain('440 Hz');

    const secHtml = renderToStaticMarkup(
      <MetronomeSectionMapEditor
        sectionMap={DEFAULT_SECTION_MAP}
        activeSectionIndex={0}
        bpm={96}
        beatsPerBar={4}
        onChangeSectionMap={() => {}}
      />,
    );
    expect(secHtml).toContain('BPM');
  });

  it('renders RecordingExportCard in both advanced and elder modes', () => {
    const t = TRANSLATIONS.zh;
    const commonProps = {
      t,
      countInEnabled: false,
      onChangeCountInEnabled: () => {},
      recordWithBacking: true,
      onChangeRecordWithBacking: () => {},
      latencyCompensationMs: 0,
      onChangeLatencyCompensationMs: () => {},
      noiseGateEnabled: false,
      onChangeNoiseGateEnabled: () => {},
      noiseGateThresholdDb: -45,
      onChangeNoiseGateThresholdDb: () => {},
      loudnessNormalize: true,
      onChangeLoudnessNormalize: () => {},
      isSamplingNoise: false,
      hasNoiseProfile: false,
      onCaptureNoiseProfile: () => {},
      showRecSettings: false,
      onToggleRecSettings: () => {},
      isCalibrating: false,
      onCalibrateLatency: () => {},
      isRecording: false,
      punchInPhase: 'idle' as const,
      countInBeat: null,
      metroBeats: 4,
      tracks: [],
      track: null,
      onToggleRecord: () => {},
      onPreviewMix: () => {},
      onTogglePunchIn: () => {},
      loopA: 0,
      loopB: 0,
      exportFormat: 'wav' as const,
      onChangeExportFormat: () => {},
      videoExportProgress: null,
      onExportAudio: () => {},
      onExportVideo: () => {},
      backingVol: 0.8,
      onChangeBackingVol: () => {},
      onOpenProject: () => {},
      onSaveProject: () => {},
    };

    const advHtml = renderToStaticMarkup(<RecordingExportCard {...commonProps} uiMode="advanced" />);
    expect(advHtml).toContain('720p视频');

    const elderHtml = renderToStaticMarkup(<RecordingExportCard {...commonProps} uiMode="elder" />);
    expect(elderHtml).not.toContain('720p视频');
    expect(elderHtml).toContain('WAV');

    const trackerHtml = renderToStaticMarkup(
      <AccuracyTrackerModal
        stats={{ totalFrames: 180, inTuneFrames: 150, accuracyPct: 83 }}
        history={[{ date: '2026-12-09', totalFrames: 180, inTuneFrames: 150, accuracyPct: 83 }]}
        holeStats={[]}
        todayMetroBars={16}
        onResetToday={() => {}}
        onClearHistory={() => {}}
        onClose={() => {}}
      />,
    );
    expect(trackerHtml).toContain('每周练习报告');
    expect(trackerHtml).toContain('连续打卡');
    expect(trackerHtml).toContain('每日练琴目标');
  });
});
