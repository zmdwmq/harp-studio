// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioEngine } from '../../audio/AudioEngine';
import { HeaderBar } from '../../components/HeaderBar';
import { ProjectHubModal } from '../../components/ProjectHubModal';
import { RecordingExportCard } from '../../components/RecordingExportCard';
import { TechniqueCoachModal } from '../../components/TechniqueCoachModal';
import { useGlobalShortcuts } from '../../hooks/useGlobalShortcuts';
import { TRANSLATIONS } from '../i18n';
import { DEFAULT_METRONOME_PREFS } from '../metronomePresets';
import { PROJECT_HUB_FAVORITES_KEY } from '../projectHubPrefs';
import type { TechniqueHistoryEntry } from '../techniqueHistory';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
});

async function renderNode(node: React.ReactElement): Promise<void> {
  await act(async () => {
    root.render(node);
  });
}

function findButtonByText(text: string): HTMLButtonElement | undefined {
  return Array.from(container.querySelectorAll('button')).find((b) =>
    b.textContent?.includes(text)
  );
}

async function clickButton(btn: HTMLElement | undefined): Promise<void> {
  expect(btn).toBeTruthy();
  await act(async () => {
    btn!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

async function setInputValue(input: HTMLInputElement, value: string): Promise<void> {
  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  await act(async () => {
    nativeSetter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('UI DOM interaction regression tests', () => {
  it('1. HeaderBar 3-state workspace capsule switches views and hides in elder mode', async () => {
    const onChangeWorkspaceView = vi.fn();
    const baseProps = {
      t: TRANSLATIONS.zh,
      onChangeUiMode: () => {},
      workspaceView: 'all' as const,
      onChangeWorkspaceView,
      harpType: 'diatonic10' as const,
      harpKey: 'C' as const,
      diatonicTuning: 'richter' as const,
      chromaticTuning: 'solo' as const,
      onChangeHarpType: () => {},
      onChangeHarpKey: () => {},
      onChangeDiatonicTuning: () => {},
      onChangeChromaticTuning: () => {},
      devices: [],
      selectedDeviceId: 'default',
      onSelectDevice: () => {},
      micActive: false,
      onToggleMic: () => {},
      meter: {
        rms: 0,
        peak: 0,
        clipping: false,
        pitchHz: null,
        confidence: 0,
        match: null,
        tuner: null,
      },
      monitorEnabled: false,
      onToggleMonitor: () => {},
      themePref: 'dark' as const,
      onChangeTheme: () => {},
      locale: 'zh' as const,
      onChangeLocale: () => {},
      onOpenPlugins: () => {},
      onOpenPedal: () => {},
      onOpenHelp: () => {},
    };

    await renderNode(<HeaderBar {...baseProps} uiMode="advanced" />);
    const group = container.querySelector('[aria-label="工作区视图聚焦"]');
    expect(group).toBeTruthy();

    await clickButton(findButtonByText('练琴'));
    await clickButton(findButtonByText('录音'));
    await clickButton(findButtonByText('全部'));
    expect(onChangeWorkspaceView.mock.calls.map((c) => c[0])).toEqual([
      'practice',
      'record',
      'all',
    ]);

    await renderNode(<HeaderBar {...baseProps} uiMode="elder" />);
    expect(container.querySelector('[aria-label="工作区视图聚焦"]')).toBeNull();
  });

  it('2. ProjectHubModal search, empty-filter reset, favorite pinning, score sorting, save, and elder mode work', async () => {
    const onSaveCurrentSong = vi.fn();
    const onOpenSong = vi.fn();
    const projects = [
      {
        id: 'song_low',
        title: '小星星',
        artist: '童谣',
        harmonicaType: 'diatonic10',
        harmonicaKey: 'C',
        bpm: 100,
        trackCount: 1,
        hasBacking: false,
        hasScore: true,
        tags: ['入门'],
        mastery: 'learning' as const,
        fileBytes: 1200,
        createdAt: '2026-12-09T00:00:00Z',
        updatedAt: '2026-12-10T04:00:00Z',
        discoveredFromDisk: false,
      },
      {
        id: 'song_high',
        title: '茉莉花',
        artist: '民歌',
        harmonicaType: 'chromatic12',
        harmonicaKey: 'F',
        bpm: 88,
        trackCount: 2,
        hasBacking: true,
        hasScore: true,
        tags: ['江南'],
        mastery: 'mastered' as const,
        fileBytes: 3400,
        createdAt: '2026-12-09T00:00:00Z',
        updatedAt: '2026-12-10T01:00:00Z',
        discoveredFromDisk: false,
      },
    ];
    const history: TechniqueHistoryEntry[] = [
      {
        id: 't_high',
        timestamp: '2026-12-10T02:00:00Z',
        songId: 'song_high',
        songTitle: '茉莉花',
        trackName: 'Take 1',
        harmonicaType: 'chromatic12',
        harmonicaKey: 'F',
        overallScore: 95,
        grade: 'S',
        vibratoScore: 94,
        bendScore: 100,
        hasBend: false,
        articulationScore: 96,
        weakHoles: [],
      },
    ];

    const hubProps = {
      open: true,
      onClose: () => {},
      config: null,
      projects,
      activeProjectId: null,
      isLoading: false,
      isBusy: false,
      canSaveCurrent: true,
      defaultTitle: '测试曲',
      hasCurrentScore: true,
      techniqueHistory: history,
      onRefresh: () => {},
      onPickDir: () => {},
      onResetDefaultDir: () => {},
      onOpenDir: () => {},
      onSaveCurrentSong,
      onOpenSong,
      onDeleteSong: () => {},
      onCycleMastery: () => {},
      onExportHarpPack: () => {},
      onImportHarpPack: () => {},
    };

    await renderNode(<ProjectHubModal {...hubProps} elderMode={false} />);

    // Sort by technique score puts 茉莉花 (95) before 小星星
    const sortSelect = container.querySelector('select[aria-label="曲目排序方式"]') as HTMLSelectElement;
    expect(sortSelect).toBeTruthy();
    await act(async () => {
      sortSelect.value = 'score_desc';
      sortSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const titlesAfterSort = Array.from(container.querySelectorAll('h3')).map((h) => h.textContent?.trim());
    expect(titlesAfterSort).toEqual(['茉莉花', '小星星']);

    // Search non-existent keyword -> shows empty state + reset button restores both items
    const searchInput = container.querySelector('input[placeholder*="搜索曲名"]') as HTMLInputElement;
    await setInputValue(searchInput, '完全不存在的歌名');
    expect(container.textContent).toContain('没有符合筛选条件的曲目');
    await clickButton(findButtonByText('清空筛选条件'));
    expect(container.querySelectorAll('h3')).toHaveLength(2);

    // Star 小星星 and toggle "只看收藏"
    const starBtns = Array.from(
      container.querySelectorAll('button[title="收藏并置顶该曲目"], button[title="取消收藏置顶"]')
    );
    await clickButton(starBtns[1] as HTMLElement); // 小星星 is 2nd after score_desc
    expect(JSON.parse(localStorage.getItem(PROJECT_HUB_FAVORITES_KEY) || '[]')).toContain('song_low');

    await clickButton(findButtonByText('只看收藏'));
    const favTitles = Array.from(container.querySelectorAll('h3')).map((h) => h.textContent?.trim());
    expect(favTitles).toEqual(['小星星']);

    // Save current song
    await clickButton(findButtonByText('保存到曲目中心'));
    expect(onSaveCurrentSong).toHaveBeenCalledWith(
      expect.objectContaining({
        title: '测试曲',
        includeScore: true,
      })
    );

    // Elder mode hides .harppack export and shows large "打开这首歌" button
    await renderNode(<ProjectHubModal {...hubProps} elderMode={true} />);
    expect(container.textContent).not.toContain('导出轻量 .harppack');
    await clickButton(findButtonByText('打开这首歌'));
    expect(onOpenSong).toHaveBeenCalled();
  });

  it('3. TechniqueCoachModal replays highlighted spot region and launches weak-hole drill', async () => {
    const onPreviewRegion = vi.fn();
    const onGenerateWeakDrill = vi.fn();
    await renderNode(
      <TechniqueCoachModal
        open={true}
        onClose={() => {}}
        tracks={[
          {
            id: 'trk_1',
            name: 'Take 1',
            presetId: 'dry',
            volume: 1,
            muted: false,
            solo: false,
            offsetMs: 0,
            fadeInMs: 10,
            fadeOutMs: 20,
            durationSec: 5,
            peaks: [0.2, 0.4],
          },
        ]}
        selectedTrackId="trk_1"
        onSelectTrack={() => {}}
        report={{
          trackName: 'Take 1',
          durationSec: 5,
          harmonicaType: 'diatonic10',
          harmonicaKey: 'C',
          overallScore: 86,
          grade: 'A',
          vibrato: { score: 85, detectedCount: 0, sustainedCount: 1, avgRateHz: null, avgDepthCents: null, regularityPct: 0, instances: [] },
          bend: { score: 84, detectedCount: 0, avgLockTimeMs: null, avgOvershootCents: null, avgHoldStabilityCents: null, avgAccuracyCents: null, instances: [] },
          articulation: { score: 88, noteCount: 6, avgAttackMs: 30, crispAttackPct: 90, separationPct: 84, airLeakPct: 2, muddySpots: [] },
          highlights: [
            {
              id: 'spot_1',
              category: 'articulation',
              severity: 'warn',
              title: '2孔吸音起音偏柔',
              detail: '建议舌尖轻微断奏',
              startSec: 1.5,
              endSec: 2.3,
              holeLabel: '-2',
            },
          ],
          weakHoleStats: [
            { key: '2_draw', label: '2 孔吸音 (G4)', frames: 20, avgCents: -16, avgAbsCents: 16, inTunePct: 68 },
          ],
          summary: '测试点评',
        }}
        currentEntryId="cur_1"
        history={[
          {
            id: 'cur_1',
            timestamp: '2026-12-10T04:00:00Z',
            songId: 's1',
            songTitle: '送别',
            trackName: 'Take 1',
            harmonicaType: 'diatonic10',
            harmonicaKey: 'C',
            overallScore: 86,
            grade: 'A',
            vibratoScore: 85,
            bendScore: 84,
            hasBend: false,
            articulationScore: 88,
            weakHoles: [],
          },
          {
            id: 'prev_1',
            timestamp: '2026-12-09T04:00:00Z',
            songId: 's1',
            songTitle: '送别',
            trackName: 'Take 0',
            harmonicaType: 'diatonic10',
            harmonicaKey: 'C',
            overallScore: 76,
            grade: 'B',
            vibratoScore: 78,
            bendScore: 75,
            hasBend: false,
            articulationScore: 78,
            weakHoles: [],
          },
        ]}
        onPreviewRegion={onPreviewRegion}
        onGenerateWeakDrill={onGenerateWeakDrill}
      />
    );

    expect(container.textContent).toContain('与上次同曲目对比');
    expect(container.textContent).toContain('综合 +10');

    await clickButton(findButtonByText('定位重听'));
    expect(onPreviewRegion).toHaveBeenCalledTimes(1);
    expect(onPreviewRegion.mock.calls[0][0]).toBe('trk_1');
    expect(onPreviewRegion.mock.calls[0][1]).toBeCloseTo(1.35, 2);
    expect(onPreviewRegion.mock.calls[0][2]).toBeCloseTo(2.45, 2);

    await clickButton(findButtonByText('生成薄弱孔专项跟吹训练'));
    expect(onGenerateWeakDrill).toHaveBeenCalledTimes(1);
    expect(onGenerateWeakDrill.mock.calls[0][0]).toHaveLength(1);
  });

  it('4. useGlobalShortcuts handles Ctrl+Shift+P, G beat-snap, and Escape modal guard', async () => {
    const onToggleProjectHub = vi.fn();
    const onCloseProjectHub = vi.fn();
    const onToggleSnapLoopToBeat = vi.fn();
    const handleToggleRecord = vi.fn();
    const preMuteRef = { current: 0.5 };
    const mockEngine = {
      canUndo: () => false,
      canRedo: () => false,
      setMetronomeConfig: () => {},
    } as unknown as AudioEngine;

    const ShortcutHost: React.FC<{ hubOpen: boolean }> = ({ hubOpen }) => {
      useGlobalShortcuts({
        engine: mockEngine,
        hasTrack: true,
        showHelp: false,
        setShowHelp: () => {},
        showCircleOfFifths: false,
        setShowCircleOfFifths: () => {},
        showPlugins: false,
        setShowPlugins: () => {},
        showPedal: false,
        setShowPedal: () => {},
        showShortcuts: false,
        setShowShortcuts: () => {},
        showOnboarding: false,
        showProjectHub: hubOpen,
        onCloseProjectHub,
        onToggleProjectHub,
        onToggleSnapLoopToBeat,
        setFocusStage: () => {},
        setStatusMsg: () => {},
        handleUndoTrackEdit: () => {},
        handleRedoTrackEdit: () => {},
        handleToggleRecord,
        handleTogglePlay: () => {},
        metronomePluginEnabled: false,
        metroEnabled: false,
        setMetroEnabled: () => {},
        metroBpm: 100,
        setMetroBpm: () => {},
        metroBeats: 4,
        metroSubdivision: DEFAULT_METRONOME_PREFS.subdivision,
        metroSound: DEFAULT_METRONOME_PREFS.sound,
        metroVol: DEFAULT_METRONOME_PREFS.volume,
        setMetroVol: () => {},
        preMuteMetroVolRef: preMuteRef,
        metroBeatPattern: ['accent', 'normal', 'normal', 'normal'],
        metroGapPlayBars: 0,
        metroGapMuteBars: 0,
        metroRandomDropRate: 0,
        metroSwingRatio: 0.62,
        metroSubVolumeRatio: 0.6,
        metroGroovePattern: 'none',
        metroCustomGrooveMask: [],
        metroPolyrhythm: 'off',
        metroTrainer: { enabled: false, mode: 'up', everyBars: 4, stepBpm: 5, targetBpm: 140 },
      });
      return <div />;
    };

    await renderNode(<ShortcutHost hubOpen={false} />);
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', ctrlKey: true, shiftKey: true }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'g' }));
    });
    expect(onToggleProjectHub).toHaveBeenCalledTimes(1);
    expect(onToggleSnapLoopToBeat).toHaveBeenCalledTimes(1);

    await renderNode(<ShortcutHost hubOpen={true} />);
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'g' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onToggleSnapLoopToBeat).toHaveBeenCalledTimes(1);
    expect(handleToggleRecord).not.toHaveBeenCalled();
    expect(onCloseProjectHub).toHaveBeenCalledTimes(1);
  });

  it('5. RecordingExportCard elder mode triggers onOpenProjectHub via "我的曲目库"', async () => {
    const onOpenProjectHub = vi.fn();
    await renderNode(
      <RecordingExportCard
        t={TRANSLATIONS.zh}
        uiMode="elder"
        countInEnabled={false}
        onChangeCountInEnabled={() => {}}
        recordWithBacking={true}
        onChangeRecordWithBacking={() => {}}
        latencyCompensationMs={0}
        onChangeLatencyCompensationMs={() => {}}
        noiseGateEnabled={false}
        onChangeNoiseGateEnabled={() => {}}
        noiseGateThresholdDb={-45}
        onChangeNoiseGateThresholdDb={() => {}}
        isSamplingNoise={false}
        hasNoiseProfile={false}
        onCaptureNoiseProfile={() => {}}
        showRecSettings={false}
        onToggleRecSettings={() => {}}
        isCalibrating={false}
        onCalibrateLatency={() => {}}
        isRecording={false}
        punchInPhase="idle"
        countInBeat={null}
        metroBeats={4}
        tracks={[]}
        track={null}
        onToggleRecord={() => {}}
        onPreviewMix={() => {}}
        onTogglePunchIn={() => {}}
        loopA={0}
        loopB={0}
        exportFormat="wav"
        onChangeExportFormat={() => {}}
        videoExportProgress={null}
        onExportAudio={() => {}}
        onExportVideo={() => {}}
        backingVol={0.8}
        onChangeBackingVol={() => {}}
        onOpenProject={() => {}}
        onSaveProject={() => {}}
        onOpenProjectHub={onOpenProjectHub}
        activeSongTitle="茉莉花"
      />
    );

    await clickButton(findButtonByText('我的曲目库'));
    expect(onOpenProjectHub).toHaveBeenCalledTimes(1);
  });
});
