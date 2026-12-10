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
import { LiveTabTranscriberPanel } from '../../components/LiveTabTranscriberPanel';
import { TechniqueCoachModal } from '../../components/TechniqueCoachModal';
import { ProjectHubModal } from '../../components/ProjectHubModal';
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
      expect(html).toContain('Ctrl');
      expect(html).toContain('G');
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
      <RecordingExportCard
        {...commonProps}
        uiMode="elder"
        loudnessPresetId="douyin"
        onOpenProjectHub={() => {}}
        activeSongTitle="茉莉花"
      />
    );
    expect(elderHtml).not.toContain('MP4');
    expect(elderHtml).not.toContain('响度自检');
    expect(elderHtml).toContain('WAV');
    expect(elderHtml).toContain('我的曲目库');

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
    expect(helpHtml).toContain('Phase Vocoder');
    expect(helpHtml).toContain('技巧教练');
    expect(helpHtml).toContain('.harppack');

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

    const transcriberHtml = renderToStaticMarkup(
      <LiveTabTranscriberPanel
        embedded={true}
        visible={true}
        harmonicaType="diatonic10"
        harmonicaKey="C"
        diatonicTuning="richter"
        chromaticTuning="solo"
        bpm={100}
        beatsPerBar={4}
        backingBeatGrid={{
          bpm: 100,
          confidence: 0.9,
          firstBeatSec: 0.1,
          beatsPerBar: 4,
          beatTimesSec: [0.1, 0.7],
          barTimesSec: [0.1],
        }}
        isRecording={false}
        micActive={false}
        match={null}
        tracks={[
          {
            id: 't1',
            name: 'Take 1',
            presetId: 'dry',
            volume: 1,
            muted: false,
            solo: false,
            offsetMs: 0,
            fadeInMs: 15,
            fadeOutMs: 30,
            durationSec: 4.5,
            peaks: [0.2, 0.5],
          },
        ]}
        onPreviewTrackRegion={() => {}}
        onGetTrackPcm={() => null}
        onDecodeAudioFile={async () => ({ samples: new Float32Array(0), sampleRate: 48000, durationSec: 0 })}
        onEnsureMic={async () => {}}
        onSendToFollowAlong={() => {}}
        onSaveScoreToProjectHub={() => {}}
        onSetVideoSubtitle={() => {}}
        onStatusMessage={() => {}}
      />
    );
    expect(transcriberHtml).toContain('导入音频转简谱');
    expect(transcriberHtml).toContain('音频离线转简谱');
    expect(transcriberHtml).toContain('入库曲目中心');

    const coachHtml = renderToStaticMarkup(
      <TechniqueCoachModal
        open={true}
        onClose={() => {}}
        tracks={[
          {
            id: 't1',
            name: 'Take 1',
            presetId: 'dry',
            volume: 1,
            muted: false,
            solo: false,
            offsetMs: 0,
            fadeInMs: 15,
            fadeOutMs: 30,
            durationSec: 4.5,
            peaks: [0.2, 0.5],
          },
        ]}
        selectedTrackId="t1"
        onSelectTrack={() => {}}
        report={{
          trackName: 'Take 1',
          durationSec: 4.5,
          harmonicaType: 'diatonic10',
          harmonicaKey: 'C',
          overallScore: 86,
          grade: 'A',
          vibrato: {
            score: 88,
            detectedCount: 1,
            sustainedCount: 1,
            avgRateHz: 5.4,
            avgDepthCents: 28,
            regularityPct: 84,
            instances: [
              {
                startSec: 0.4,
                endSec: 1.5,
                holeLabel: '6',
                noteName: 'A5',
                rateHz: 5.4,
                depthCents: 28,
                regularityPct: 84,
                score: 88,
                centsCurve: [0, 18, 28, 15, -18, -28, -12, 10],
              },
            ],
          },
          bend: {
            score: 82,
            detectedCount: 1,
            avgLockTimeMs: 95,
            avgOvershootCents: 12,
            avgHoldStabilityCents: 8.5,
            avgAccuracyCents: 7,
            instances: [
              {
                startSec: 2.0,
                endSec: 2.9,
                hole: 4,
                holeLabel: '4',
                action: 'draw_bend',
                noteName: 'C#5',
                targetMidi: 73,
                lockTimeMs: 95,
                overshootCents: 12,
                holdStabilityCents: 8.5,
                avgCentsOffset: -7,
                score: 82,
                curveCents: [95, 45, 10, -12, -6, -7, -5],
              },
            ],
          },
          articulation: {
            score: 88,
            noteCount: 8,
            avgAttackMs: 32,
            crispAttackPct: 88,
            separationPct: 85,
            airLeakPct: 3.2,
            muddySpots: [],
          },
          highlights: [
            {
              id: 's1',
              category: 'bend',
              severity: 'good',
              title: '4 孔压音落点精准',
              detail: '95ms 快速锁准',
              startSec: 2.0,
              endSec: 2.9,
              holeLabel: '4',
            },
          ],
          weakHoleStats: [
            {
              key: '4_draw_bend',
              label: '4 孔压音 (C#5)',
              frames: 12,
              avgCents: -18,
              avgAbsCents: 18,
              inTunePct: 72,
            },
          ],
          summary: '识别 8 个音符 · 颤音 5.4Hz',
        }}
        onPreviewRegion={() => {}}
        onGenerateWeakDrill={() => {}}
        currentEntryId="tech_now"
        history={[
          {
            id: 'tech_now',
            timestamp: '2026-12-10T04:00:00Z',
            songId: 'song_demo',
            songTitle: '茉莉花',
            trackName: 'Take 1',
            harmonicaType: 'diatonic10',
            harmonicaKey: 'C',
            overallScore: 86,
            grade: 'A',
            vibratoScore: 88,
            bendScore: 82,
            hasBend: true,
            articulationScore: 88,
            weakHoles: ['4 孔压音'],
          },
          {
            id: 'tech_prev',
            timestamp: '2026-12-09T04:00:00Z',
            songId: 'song_demo',
            songTitle: '茉莉花',
            trackName: 'Take 0',
            harmonicaType: 'diatonic10',
            harmonicaKey: 'C',
            overallScore: 78,
            grade: 'B',
            vibratoScore: 80,
            bendScore: 75,
            hasBend: true,
            articulationScore: 80,
            weakHoles: ['4 孔压音'],
          },
        ]}
      />
    );
    expect(coachHtml).toContain('口琴演奏技巧教练');
    expect(coachHtml).toContain('生成薄弱孔专项跟吹训练');
    expect(coachHtml).toContain('与上次同曲目对比');

    const elderCoachHtml = renderToStaticMarkup(
      <TechniqueCoachModal
        open={true}
        onClose={() => {}}
        tracks={[]}
        selectedTrackId={null}
        onSelectTrack={() => {}}
        report={{
          trackName: 'Take 1',
          durationSec: 4.5,
          harmonicaType: 'diatonic10',
          harmonicaKey: 'C',
          overallScore: 86,
          grade: 'A',
          vibrato: { score: 88, detectedCount: 1, sustainedCount: 1, avgRateHz: 5.4, avgDepthCents: 28, regularityPct: 84, instances: [] },
          bend: { score: 100, detectedCount: 0, avgLockTimeMs: null, avgOvershootCents: null, avgHoldStabilityCents: null, avgAccuracyCents: null, instances: [] },
          articulation: { score: 88, noteCount: 8, avgAttackMs: 32, crispAttackPct: 88, separationPct: 85, airLeakPct: 3.2, muddySpots: [] },
          highlights: [],
          weakHoleStats: [],
          summary: '长音较稳',
        }}
        onPreviewRegion={() => {}}
        elderMode={true}
      />
    );
    expect(elderCoachHtml).toContain('演奏技巧点评');

    const hubHtml = renderToStaticMarkup(
      <ProjectHubModal
        open={true}
        onClose={() => {}}
        config={{
          rootDir: 'C:\\Users\\Demo\\AppData\\Roaming\\HarpStudio\\projects',
          defaultDir: 'C:\\Users\\Demo\\Documents\\HarpStudio\\Projects',
          usingFallback: true,
          fallbackReason: '文档目录受受控文件夹保护，已自动回退 AppData',
          isCustomDir: false,
        }}
        projects={[
          {
            id: 'song_demo',
            title: '茉莉花',
            artist: '民歌',
            harmonicaType: 'chromatic12',
            harmonicaKey: 'C',
            bpm: 88,
            trackCount: 2,
            hasBacking: true,
            hasScore: true,
            tags: ['江南', '经典'],
            mastery: 'practicing',
            fileBytes: 2_500_000,
            createdAt: '2026-12-10T00:00:00Z',
            updatedAt: '2026-12-10T03:00:00Z',
            discoveredFromDisk: false,
          },
        ]}
        activeProjectId="song_demo"
        isLoading={false}
        isBusy={false}
        canSaveCurrent={true}
        defaultTitle="茉莉花"
        hasCurrentScore={true}
        techniqueHistory={[
          {
            id: 'tech_hub_1',
            timestamp: '2026-12-10T04:00:00Z',
            songId: 'song_demo',
            songTitle: '茉莉花',
            trackName: 'Take 1',
            harmonicaType: 'chromatic12',
            harmonicaKey: 'C',
            overallScore: 88,
            grade: 'A',
            vibratoScore: 87,
            bendScore: 100,
            hasBend: false,
            articulationScore: 90,
            weakHoles: [],
          },
        ]}
        onRefresh={() => {}}
        onPickDir={() => {}}
        onResetDefaultDir={() => {}}
        onOpenDir={() => {}}
        onSaveCurrentSong={() => {}}
        onOpenSong={() => {}}
        onDeleteSong={() => {}}
        onCycleMastery={() => {}}
        onExportHarpPack={() => {}}
        onImportHarpPack={() => {}}
      />
    );
    expect(hubHtml).toContain('曲目与项目中心');
    expect(hubHtml).toContain('茉莉花');
    expect(hubHtml).toContain('自动回退 AppData');
    expect(hubHtml).toContain('导出轻量 .harppack');
    expect(hubHtml).toContain('技巧 A · 88分');
    expect(hubHtml).toContain('只看收藏');
    expect(hubHtml).toContain('最近修改');
    expect(hubHtml).toContain('导出清单备份');

    const elderHubHtml = renderToStaticMarkup(
      <ProjectHubModal
        open={true}
        onClose={() => {}}
        config={null}
        projects={[
          {
            id: 'song_demo',
            title: '茉莉花',
            artist: '民歌',
            harmonicaType: 'chromatic12',
            harmonicaKey: 'C',
            bpm: 88,
            trackCount: 2,
            hasBacking: true,
            hasScore: true,
            tags: [],
            mastery: 'practicing',
            fileBytes: 2_500_000,
            createdAt: '2026-12-10T00:00:00Z',
            updatedAt: '2026-12-10T03:00:00Z',
            discoveredFromDisk: false,
          },
        ]}
        activeProjectId="song_demo"
        isLoading={false}
        isBusy={false}
        canSaveCurrent={true}
        defaultTitle="茉莉花"
        hasCurrentScore={false}
        elderMode={true}
        onRefresh={() => {}}
        onPickDir={() => {}}
        onResetDefaultDir={() => {}}
        onOpenDir={() => {}}
        onSaveCurrentSong={() => {}}
        onOpenSong={() => {}}
        onDeleteSong={() => {}}
        onCycleMastery={() => {}}
        onExportHarpPack={() => {}}
        onImportHarpPack={() => {}}
      />
    );
    expect(elderHubHtml).toContain('我的曲目库');
    expect(elderHubHtml).toContain('打开这首歌');
    expect(elderHubHtml).not.toContain('导出轻量 .harppack');
  });
});
