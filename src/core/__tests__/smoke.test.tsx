import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TRANSLATIONS } from '../i18n';
import { ShortcutsModal } from '../../components/ShortcutsModal';
import { PitchTrajectoryPanel } from '../../components/visualizer/PitchTrajectoryPanel';
import { ReedTunerPanel } from '../../components/visualizer/ReedTunerPanel';
import { MetronomeSectionMapEditor } from '../../components/metronome/MetronomeSectionMapEditor';
import { RecordingExportCard } from '../../components/RecordingExportCard';
import { AccuracyTrackerModal } from '../../components/AccuracyTrackerModal';
import { HelpModal } from '../../components/HelpAndOnboarding';
import { MetronomeProDrawer } from '../../components/metronome/MetronomeProDrawer';
import { ChromaticInfoRibbon } from '../../components/chromatic/ChromaticInfoRibbon';
import { FollowAlongToolbar } from '../../components/followAlong/FollowAlongToolbar';
import { FollowAlongReviewBar } from '../../components/followAlong/FollowAlongReviewBar';
import { CurriculumDrawer } from '../../components/followAlong/CurriculumDrawer';
import { VideoExportModal } from '../../components/VideoExportModal';
import { DEFAULT_VIDEO_EXPORT_CONFIG } from '../videoExportPresets';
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

    const advHtml = renderToStaticMarkup(
      <RecordingExportCard
        {...commonProps}
        uiMode="advanced"
        loudnessPresetId="douyin"
        exportFormat="video"
        videoConfigSummary="16:9 舞台 · 1080p · MP4优先"
        onOpenVideoExportModal={() => {}}
      />
    );
    expect(advHtml).toContain('MP4');
    expect(advHtml).toContain('预览 / 模板设置');
    expect(advHtml).toContain('抖音 -16');
    expect(advHtml).toContain('响度自检');

    const elderHtml = renderToStaticMarkup(
      <RecordingExportCard {...commonProps} uiMode="elder" loudnessPresetId="douyin" />
    );
    expect(elderHtml).not.toContain('MP4');
    expect(elderHtml).not.toContain('响度自检');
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

  it('renders HelpModal, MetronomeProDrawer, ChromaticInfoRibbon, and FollowAlong extracted subcomponents', () => {
    const helpHtml = renderToStaticMarkup(
      <HelpModal locale="zh" onClose={() => {}} onReplayTour={() => {}} onExportDiagnostics={() => {}} />,
    );
    expect(helpHtml).toContain('检查更新');
    expect(helpHtml).toContain('导出诊断包');

    const metroDrawerHtml = renderToStaticMarkup(
      <MetronomeProDrawer
        bpm={96}
        beatsPerBar={4}
        subdivision="quarter"
        pan={0}
        todayBars={12}
        enabled={false}
        gapPlayBars={0}
        gapMuteBars={0}
        randomDropRate={0}
        swingRatio={0.62}
        subVolumeRatio={0.6}
        trainer={{ enabled: false, mode: 'up', everyBars: 4, stepBpm: 5, targetBpm: 140 }}
        groovePattern="none"
        polyrhythm="off"
        activeGrooveMask={null}
        currentStep16={-1}
        rhythmCoachEnabled={false}
        followBackingPlay={false}
        abLockEnabled={false}
        beat1OffsetMs={0}
        sectionMapEnabled={false}
        sectionMap={DEFAULT_SECTION_MAP}
        hasBackingTrack={false}
        blues12Bar={false}
        visualPendulum={false}
        goalMinutes={0}
        countInEnabled={false}
        tempoRate={1}
        onSetBackbeat24={() => {}}
        onResetPrefs={() => {}}
        onChangeGroovePattern={() => {}}
        onChangeCustomGrooveMask={() => {}}
        onChangePolyrhythm={() => {}}
        onChangeSwingRatio={() => {}}
        onChangeSubVolumeRatio={() => {}}
        onToggleBlues12Bar={() => {}}
        onChangeGapConfig={() => {}}
        onChangeRandomDropRate={() => {}}
        onChangeTrainer={() => {}}
        onChangeGoalMinutes={() => {}}
        onToggleSectionMap={() => {}}
        onChangeSectionMap={() => {}}
        onToggleRhythmCoach={() => {}}
        onToggleVisualPendulum={() => {}}
        onToggleCountIn={() => {}}
        onDetectBackingBpm={() => {}}
        onToggleFollowBackingPlay={() => {}}
        onToggleAbLock={() => {}}
        onChangeBeat1OffsetMs={() => {}}
        onNudgeMs={() => {}}
        onSyncTempoRate={() => {}}
        onBroadcastTempoSync={() => {}}
        onChangePan={() => {}}
      />,
    );
    expect(metroDrawerHtml).toContain('律动与音型');

    const chromRibbonHtml = renderToStaticMarkup(
      <ChromaticInfoRibbon
        totalNotes={15}
        slideCount={3}
        slideRatio={20}
        breathReversals={2}
        breathReversalCount={1}
        fingeringStrategy="standard"
        isPracticing={false}
        activeCustomLick={null}
        countInLeft={0}
        hasCurrentNote={true}
        stepIdx={0}
        progressPct={0}
        patternId="major"
        activeChordLabel="C"
        slideDiagnostic={null}
        waitForNote={true}
        lastRhythmFeedback={null}
        rhythmSummary={null}
        pitchBiasReport={null}
        streamLayout="strip"
        showSettings={false}
        rangeMode="1oct"
        notationMode="movable"
        bpm={76}
        backingMode="off"
        onSmoothBreath={() => {}}
        onClearCustomLick={() => {}}
        onToggleStreamLayout={() => {}}
        onToggleSettings={() => {}}
      />,
    );
    expect(chromRibbonHtml).toContain('推杆音');

    const followToolbarHtml = renderToStaticMarkup(
      <FollowAlongToolbar
        embedded={true}
        theaterMode={false}
        collapsed={false}
        showCustomEditor={false}
        selectedTabId="demo"
        allSongs={[{ id: 'demo', title: 'Demo Song', bpm: 80, harmonicaType: 'diatonic10', notation: '1 2 3' }]}
        importedSongs={[]}
        isPracticing={false}
        isCountingIn={false}
        harpKey="C"
        songKey="C"
        notationMode="movable"
        showPracticeSettings={false}
        fileInputRef={{ current: null }}
        onToggleCollapsed={() => {}}
        onSelectSongOrCustom={() => {}}
        onDeleteImportedSong={() => {}}
        onImportJianpuFile={() => {}}
        onChangeSongKey={() => {}}
        onChangeNotationMode={() => {}}
        onOpenImageImport={() => {}}
        onTogglePracticeSettings={() => {}}
        onTogglePractice={() => {}}
        onToggleTheaterMode={() => {}}
      />,
    );
    expect(followToolbarHtml).toContain('开始跟吹');

    const followReviewHtml = renderToStaticMarkup(
      <FollowAlongReviewBar
        isPracticing={false}
        loopEnabled={false}
        autoRampBpm={false}
        livePracticeBpm={80}
        rampStreak={0}
        lastReviewReport={{
          songTitle: 'Demo Song',
          totalNotes: 16,
          perfectCount: 12,
          goodCount: 3,
          missCount: 1,
          hitRatePct: 95,
          avgAbsCents: 11,
          totalScore: 92,
          grade: 'S',
          weakSpots: [],
          details: [],
          pitchCurve: [],
        }}
        showReviewOverlay={true}
        onToggleReviewOverlay={() => {}}
        onShowReport={() => {}}
        onClearReview={() => {}}
      />,
    );
    expect(followReviewHtml).toContain('92 分');

    const curriculumHtml = renderToStaticMarkup(
      <CurriculumDrawer
        completedDays={[1, 2]}
        activeDay={3}
        onSelectLesson={() => {}}
        onToggleCompleteDay={() => {}}
        onClose={() => {}}
      />,
    );
    expect(curriculumHtml).toContain('30 天分级练琴路径');
    expect(curriculumHtml).toContain('已完成 2/30');

    const videoModalHtml = renderToStaticMarkup(
      <VideoExportModal
        open={true}
        onClose={() => {}}
        config={{ ...DEFAULT_VIDEO_EXPORT_CONFIG, layoutMode: 'overlay_green', resolution: '1080p' }}
        onChangeConfig={() => {}}
        onStartExport={() => {}}
        harmonicaType="diatonic10"
        harmonicaKey="C"
        diatonicTuning="richter"
        chromaticTuning="solo"
        title="Demo Cover"
        subtitle="C · 十孔布鲁斯"
        versionText="v0.55"
      />
    );
    expect(videoModalHtml).toContain('成品视频模板与实时预览');
    expect(videoModalHtml).toContain('剪映绿幕叠加');
    expect(videoModalHtml).toContain('1920×1080');
  });
});
