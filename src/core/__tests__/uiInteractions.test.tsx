// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioEngine } from '../../audio/AudioEngine';
import { AppFooterBar } from '../../components/AppFooterBar';
import { HeaderBar } from '../../components/HeaderBar';
import { ExportProgressModal } from '../../components/ExportProgressModal';
import { LatencyCalibrationModal } from '../../components/LatencyCalibrationModal';
import { LicenseModal } from '../../components/LicenseModal';
import { ProjectHubModal } from '../../components/ProjectHubModal';
import { RecordingExportCard } from '../../components/RecordingExportCard';
import { StudioExtensionCard, type StudioDockTab } from '../../components/StudioExtensionCard';
import { TechniqueCoachModal } from '../../components/TechniqueCoachModal';
import { UserBackupModal } from '../../components/UserBackupModal';
import { FollowAlongToolbar } from '../../components/followAlong/FollowAlongToolbar';
import { Button, Card, CardHeader, EmptyState, Modal, Pill, ProGate, Slider } from '../../components/ui';
import { __setLicenseStatusForTest, onProUpgradeRequested } from '../license';
import {
  migrateLegacyElderPreference,
  THEME_STORAGE_KEY,
  UI_MODE_STORAGE_KEY,
  UI_SCALE_STORAGE_KEY,
} from '../../hooks/useAppPreferences';
import { useGlobalShortcuts } from '../../hooks/useGlobalShortcuts';
import { TRANSLATIONS } from '../i18n';
import { DEFAULT_METRONOME_PREFS } from '../metronomePresets';
import { PROJECT_HUB_FAVORITES_KEY } from '../projectHubPrefs';
import type { TechniqueHistoryEntry } from '../techniqueHistory';
import { resolveEffectiveUiScale } from '../uiScale';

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
  it('1. HeaderBar 3-state workspace capsule switches views and comfort preset fires callback', async () => {
    const onChangeWorkspaceView = vi.fn();
    const onApplyComfortPreset = vi.fn();
    const baseProps = {
      t: TRANSLATIONS.zh,
      onApplyComfortPreset,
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

    await renderNode(<HeaderBar {...baseProps} />);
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

    const prefsBtn = container.querySelector('button[title="音频设备、脚踏开关、主题与语言设置"]') as HTMLButtonElement | null;
    await clickButton(prefsBtn ?? undefined);
    const comfortBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('长辈一键舒适')
    ) as HTMLButtonElement | undefined;
    await clickButton(comfortBtn);
    expect(onApplyComfortPreset).toHaveBeenCalledTimes(1);
  });

  it('2. ProjectHubModal search, empty-filter reset, favorite pinning, score sorting, save, and open work', async () => {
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

    await renderNode(<ProjectHubModal {...hubProps} />);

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

    // Open workspace button triggers onOpenSong
    await clickButton(findButtonByText('打开工作区'));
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

  it('5. RecordingExportCard simple mode triggers onOpenProjectHub via "曲目: 茉莉花"', async () => {
    const onOpenProjectHub = vi.fn();
    await renderNode(
      <RecordingExportCard
        t={TRANSLATIONS.zh}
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

    await clickButton(findButtonByText('曲目: 茉莉花'));
    expect(onOpenProjectHub).toHaveBeenCalledTimes(1);
  });

  it('6. Core UI primitives (Button, Card, Pill, Modal, Slider) handle refs, accessibility, and interactions', async () => {
    const onBtnClick = vi.fn();
    const onPillClick = vi.fn();
    const onCloseModal = vi.fn();
    const onSliderChange = vi.fn();
    const btnRef = React.createRef<HTMLButtonElement>();

    await renderNode(
      <div>
        <Card variant="panel" padding="md">
          <CardHeader title="测试标题" subtitle="副标题" />
          <Button ref={btnRef} variant="primary" size="sm" onClick={onBtnClick}>
            主按钮
          </Button>
          <Pill variant="accent" dot>
            静态徽章
          </Pill>
          <Pill variant="success" onClick={onPillClick}>
            可点徽章
          </Pill>
          <Slider
            label="增益"
            valueText="50%"
            min={0}
            max={100}
            step={5}
            value={50}
            onChange={onSliderChange}
          />
        </Card>
        <Modal open={true} onClose={onCloseModal} title="测试弹窗">
          <div>弹窗内容</div>
        </Modal>
      </div>
    );

    expect(btnRef.current).toBeInstanceOf(HTMLButtonElement);
    await clickButton(findButtonByText('主按钮'));
    expect(onBtnClick).toHaveBeenCalledTimes(1);

    await clickButton(findButtonByText('可点徽章'));
    expect(onPillClick).toHaveBeenCalledTimes(1);

    const sliderInput = container.querySelector('input[type="range"]') as HTMLInputElement;
    expect(sliderInput).toBeTruthy();
    await setInputValue(sliderInput, '75');
    expect(onSliderChange).toHaveBeenCalledWith(75);

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    const closeBtn = container.querySelector('button[aria-label="关闭弹窗"]') as HTMLElement;
    await clickButton(closeBtn);
    expect(onCloseModal).toHaveBeenCalledTimes(1);

    // Backdrop click closes modal
    const backdrop = dialog?.parentElement;
    expect(backdrop).toBeTruthy();
    await clickButton(backdrop!);
    expect(onCloseModal).toHaveBeenCalledTimes(2);
  });

  it('7. HeaderBar scale switcher emits standard/large/xlarge and legacy elder preference migrates cleanly', async () => {
    expect(resolveEffectiveUiScale('standard')).toBe('standard');
    expect(resolveEffectiveUiScale('xlarge')).toBe('xlarge');

    localStorage.setItem(UI_MODE_STORAGE_KEY, 'elder');
    expect(migrateLegacyElderPreference(localStorage)).toBe(true);
    expect(localStorage.getItem(UI_MODE_STORAGE_KEY)).toBe('simple');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('warm_paper');
    expect(localStorage.getItem(UI_SCALE_STORAGE_KEY)).toBe('large');

    // Already chosen xlarge scale is preserved when migrating legacy elder mode
    localStorage.setItem(UI_MODE_STORAGE_KEY, 'elder');
    localStorage.setItem(UI_SCALE_STORAGE_KEY, 'xlarge');
    expect(migrateLegacyElderPreference(localStorage)).toBe(true);
    expect(localStorage.getItem(UI_SCALE_STORAGE_KEY)).toBe('xlarge');

    const onChangeUiScale = vi.fn();
    await renderNode(
      <HeaderBar
        t={TRANSLATIONS.zh}
        uiScale="standard"
        onChangeUiScale={onChangeUiScale}
        harpType="diatonic10"
        harpKey="C"
        diatonicTuning="richter"
        chromaticTuning="solo"
        onChangeHarpType={() => {}}
        onChangeHarpKey={() => {}}
        onChangeDiatonicTuning={() => {}}
        onChangeChromaticTuning={() => {}}
        devices={[]}
        selectedDeviceId="default"
        onSelectDevice={() => {}}
        micActive={false}
        onToggleMic={() => {}}
        meter={{
          rms: 0,
          peak: 0,
          clipping: false,
          pitchHz: null,
          confidence: 0,
          match: null,
          tuner: null,
        }}
        monitorEnabled={false}
        onToggleMonitor={() => {}}
        themePref="dark"
        onChangeTheme={() => {}}
        locale="zh"
        onChangeLocale={() => {}}
        onOpenPlugins={() => {}}
        onOpenPedal={() => {}}
        onOpenHelp={() => {}}
      />
    );

    const prefsBtn = container.querySelector('button[title="音频设备、脚踏开关、主题与语言设置"]') as HTMLButtonElement;
    // Simulate wrapped top-bar button near left edge of viewport
    vi.spyOn(prefsBtn, 'getBoundingClientRect').mockReturnValue({
      x: 80,
      y: 52,
      left: 80,
      top: 52,
      right: 112,
      bottom: 84,
      width: 32,
      height: 32,
      toJSON: () => ({}),
    });
    await clickButton(prefsBtn);

    const popover = document.body.querySelector('[data-hs-prefs-popover="true"]') as HTMLElement;
    expect(popover).toBeTruthy();
    expect(popover.className).toContain('fixed');
    expect(parseFloat(popover.style.left)).toBeGreaterThanOrEqual(12);
    expect(parseFloat(popover.style.top)).toBeGreaterThanOrEqual(92);

    const scaleGroup = document.body.querySelector('[aria-label="界面缩放档位"]');
    expect(scaleGroup).toBeTruthy();

    const findBodyBtn = (text: string) =>
      Array.from(document.body.querySelectorAll('button')).find((b) =>
        b.textContent?.includes(text)
      );
    await clickButton(findBodyBtn('大字'));
    await clickButton(findBodyBtn('超大'));
    expect(onChangeUiScale.mock.calls.map((c) => c[0])).toEqual(['large', 'xlarge']);
  });

  it('8. HeaderPrefsPopover software monitor toggle and StudioExtensionCard dock tab switching work', async () => {
    __setLicenseStatusForTest({ isPro: true });
    const onToggleMonitor = vi.fn();
    await renderNode(
      <HeaderBar
        t={TRANSLATIONS.zh}
        uiScale="standard"
        onChangeUiScale={() => {}}
        harpType="diatonic10"
        harpKey="C"
        diatonicTuning="richter"
        chromaticTuning="solo"
        onChangeHarpType={() => {}}
        onChangeHarpKey={() => {}}
        onChangeDiatonicTuning={() => {}}
        onChangeChromaticTuning={() => {}}
        devices={[]}
        selectedDeviceId="default"
        onSelectDevice={() => {}}
        micActive={false}
        onToggleMic={() => {}}
        meter={{
          rms: 0,
          peak: 0,
          clipping: false,
          pitchHz: null,
          confidence: 0,
          match: null,
          tuner: null,
        }}
        monitorEnabled={false}
        onToggleMonitor={onToggleMonitor}
        themePref="dark"
        onChangeTheme={() => {}}
        locale="zh"
        onChangeLocale={() => {}}
        onOpenPlugins={() => {}}
        onOpenPedal={() => {}}
        onOpenHelp={() => {}}
      />
    );

    const prefsBtn = container.querySelector('button[title="音频设备、脚踏开关、主题与语言设置"]') as HTMLButtonElement;
    await clickButton(prefsBtn);
    const monitorBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('软件耳返')
    );
    await clickButton(monitorBtn);
    expect(onToggleMonitor).toHaveBeenCalledTimes(1);

    // StudioExtensionCard tab switch + collapse/expand
    const mockEngine = {
      setHarmonicaConfig: () => {},
      startCountIn: () => {},
      getA4Hz: () => 440,
      previewTrackRegion: () => {},
      getTrackPcm: () => null,
      decodeAudioFileToMono: async () => ({ samples: new Float32Array(0), sampleRate: 48000, durationSec: 0 }),
      startJam: vi.fn(() => true),
      updateJam: vi.fn(),
      stopJam: vi.fn(),
      isJamRunning: vi.fn(() => false),
      setOnJamPosition: vi.fn(),
    } as unknown as AudioEngine;

    const DockHost: React.FC<{ onTabSeen?: (tab: StudioDockTab) => void }> = ({ onTabSeen }) => {
      const [tab, setTab] = React.useState<StudioDockTab>('follow');
      return (
        <StudioExtensionCard
          studioDockTab={tab}
          onSelectStudioDockTab={(next) => {
            setTab(next);
            onTabSeen?.(next);
          }}
          pluginTabs={[
            { id: 't1', title: '小星星', harmonicaType: 'diatonic10', notation: '1 1 5 5', bpm: 90 },
          ]}
          injectedChromaticTabs={[]}
          externalFollowTabId={null}
          chromaticMasteryPluginEnabled={true}
          liveTabTranscriberPluginEnabled={false}
          earTrainingPluginEnabled={false}
          jamBandPluginEnabled={true}
          engine={mockEngine}
          harpType="diatonic10"
          onChangeHarpType={() => {}}
          harpKey="C"
          onChangeHarpKey={() => {}}
          diatonicTuning="richter"
          chromaticTuning="solo"
          meter={{
            rms: 0,
            peak: 0,
            clipping: false,
            pitchHz: null,
            confidence: 0,
            match: null,
            tuner: null,
          }}
          micActive={false}
          onToggleMic={async () => {}}
          metroBpm={90}
          metroBeats={4}
          metroSound={DEFAULT_METRONOME_PREFS.sound}
          metroVol={0.6}
          isRecording={false}
          tracks={[]}
          track={null}
          currentTimeSec={0}
          isPlaying={false}
          onTogglePlay={() => {}}
          onStopPlay={() => {}}
          onTargetCueChange={() => {}}
          onRenderJamToBackingTrack={async () => {}}
          onStatusMessage={() => {}}
          onSendChromaticToFollow={() => {}}
          onSubtitleStateChange={() => {}}
        />
      );
    };

    const tabLog: StudioDockTab[] = [];
    await renderNode(<DockHost onTabSeen={(next) => tabLog.push(next)} />);
    expect(container.querySelector('[aria-label="底部练琴扩展区"]')).toBeTruthy();

    await clickButton(findButtonByText('半音阶 12 调'));
    await clickButton(findButtonByText('收起'));
    expect(container.textContent).toContain('已收起，点击标签或「展开」恢复练琴扩展舱');
    await clickButton(findButtonByText('展开'));
    expect(tabLog).toEqual(['chromatic', 'none', 'follow']);

    await clickButton(findButtonByText('即兴伴奏'));
    await act(async () => {
      await import('../../components/JamBandPanel');
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(container.querySelector('[aria-label="即兴伴奏面板"]')).toBeTruthy();
    expect(container.textContent).toContain('渲染为录音底轨');
  });

  it('9. EmptyState renders hints/actions and AppFooterBar toast emits semantic tones', async () => {
    const onAction = vi.fn();
    await renderNode(
      <EmptyState
        title="暂无音轨"
        description="点击下方按钮或直接拖入伴奏"
        hints={['Space 播放', 'R 录音']}
        action={<Button onClick={onAction}>立即导入</Button>}
      />
    );
    expect(container.textContent).toContain('暂无音轨');
    expect(container.textContent).toContain('Space 播放');
    await clickButton(findButtonByText('立即导入'));
    expect(onAction).toHaveBeenCalledTimes(1);

    const footerBase = {
      t: TRANSLATIONS.zh,
      locale: 'zh' as const,
      toastVisible: true,
      isDraggingAudio: false,
      onDragLeaveAudio: () => {},
      onDropAudioFile: () => {},
      audioBackend: 'webaudio' as const,
      wasapiStats: null,
      onChangeAudioBackend: () => {},
      monitorEnabled: false,
      onToggleMonitor: () => {},
      midiDevicesCount: 0,
      onOpenPedal: () => {},
      onOpenShortcuts: () => {},
    };

    await renderNode(<AppFooterBar {...footerBase} statusMsg="✓ 工程已保存" />);
    expect(container.querySelector('[role="status"]')?.getAttribute('data-toast-tone')).toBe('success');

    await renderNode(<AppFooterBar {...footerBase} statusMsg="导出失败：磁盘已满" />);
    expect(container.querySelector('[role="status"]')?.getAttribute('data-toast-tone')).toBe('danger');

    await renderNode(<AppFooterBar {...footerBase} statusMsg="就绪" />);
    expect(container.querySelector('[role="status"]')?.getAttribute('data-toast-tone')).toBe('info');
  });

  it('10. ProGate blocks locked Pro features in Free mode and unlocks in Pro mode', async () => {
    __setLicenseStatusForTest({ isPro: false });
    const upgradeCalls: string[] = [];
    const unsub = onProUpgradeRequested((req) => {
      upgradeCalls.push(req.featureLabel ?? '');
    });

    await renderNode(
      <ProGate feature="jam_band_accompaniment" featureLabel="即兴伴奏">
        <div>PRO_CONTENT</div>
      </ProGate>
    );
    expect(container.textContent).not.toContain('PRO_CONTENT');
    expect(container.textContent).toContain('即兴伴奏');
    await clickButton(findButtonByText('解锁 Pro 买断版'));
    expect(upgradeCalls).toEqual(['即兴伴奏']);

    await act(async () => {
      __setLicenseStatusForTest({ isPro: true });
    });
    await renderNode(
      <ProGate feature="jam_band_accompaniment" featureLabel="即兴伴奏">
        <div>PRO_CONTENT</div>
      </ProGate>
    );
    expect(container.textContent).toContain('PRO_CONTENT');
    unsub();
  });

  it('11. LicenseModal renders Free and Pro states with request code and comparison table', async () => {
    await act(async () => {
      __setLicenseStatusForTest({
        isPro: false,
        requestCode: 'HSREQ-ABCD-1234-EF56',
      });
    });

    await renderNode(
      <LicenseModal
        t={TRANSLATIONS.zh}
        lockedFeatureLabel="即兴伴奏"
        onStatusMessage={() => {}}
        onClose={() => {}}
      />
    );
    expect(document.body.textContent).toContain('HSREQ-ABCD-1234-EF56');
    expect(document.body.textContent).toContain('当前为免费版');
    expect(document.body.textContent).toContain('¥68');
    expect(document.body.textContent).toContain('support@harpstudio.app');
    expect(document.body.textContent).toContain('即兴伴奏');
    expect(document.body.textContent).toContain('免费版 vs Pro 一次性买断版');

    await act(async () => {
      __setLicenseStatusForTest({
        isPro: true,
        requestCode: 'HSREQ-ABCD-1234-EF56',
        note: 'order-999',
      });
    });
    expect(document.body.textContent).toContain('Pro 买断版已激活');
    expect(document.body.textContent).toContain('order-999');

    // Two-step confirmation for deactivating local license
    const deactivateBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('移除本机授权')
    );
    expect(deactivateBtn).toBeTruthy();
    await clickButton(deactivateBtn!);
    expect(document.body.textContent).toContain('确认移除');
    const cancelBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '取消'
    );
    expect(cancelBtn).toBeTruthy();
    await clickButton(cancelBtn!);
    expect(document.body.textContent).toContain('移除本机授权');
  });

  it('12. ExportProgressModal renders percentage, stage and triggers onCancel', async () => {
    const onCancel = vi.fn();
    await renderNode(
      <ExportProgressModal
        locale="zh"
        task={{
          kind: 'audio',
          title: '正在导出 WAV 音频',
          stage: '正在写入磁盘...',
          progress: 0.48,
          onCancel,
        }}
      />
    );
    expect(container.textContent).toContain('正在导出 WAV 音频');
    expect(container.textContent).toContain('正在写入磁盘...');
    expect(container.textContent).toContain('48%');
    await clickButton(findButtonByText('取消导出'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('13. ProGate switches copy by locale & Free recording on Follow tab does not pop transcriber lock card', async () => {
    await act(async () => {
      __setLicenseStatusForTest({ isPro: false });
    });

    await renderNode(
      <ProGate feature="jam_band_accompaniment" featureLabel="Jam Band" locale="en">
        <div>PRO_EN</div>
      </ProGate>
    );
    expect(container.textContent).toContain('Unlock Pro');
    expect(container.textContent).toContain('one-time offline license');

    const mockEngine = {
      setHarmonicaConfig: () => {},
      startCountIn: () => {},
      getA4Hz: () => 440,
      previewTrackRegion: () => {},
      getTrackPcm: () => null,
      decodeAudioFileToMono: async () => ({
        samples: new Float32Array(0),
        sampleRate: 48000,
        durationSec: 0,
      }),
      startJam: vi.fn(() => true),
      updateJam: vi.fn(),
      stopJam: vi.fn(),
      isJamRunning: vi.fn(() => false),
      setOnJamPosition: vi.fn(),
    } as unknown as AudioEngine;

    await renderNode(
      <StudioExtensionCard
        studioDockTab="follow"
        onSelectStudioDockTab={() => {}}
        pluginTabs={[
          { id: 't1', title: '小星星', harmonicaType: 'diatonic10', notation: '1 1 5 5', bpm: 90 },
        ]}
        injectedChromaticTabs={[]}
        externalFollowTabId={null}
        chromaticMasteryPluginEnabled={false}
        liveTabTranscriberPluginEnabled={true}
        earTrainingPluginEnabled={false}
        jamBandPluginEnabled={false}
        engine={mockEngine}
        harpType="diatonic10"
        onChangeHarpType={() => {}}
        harpKey="C"
        onChangeHarpKey={() => {}}
        diatonicTuning="richter"
        chromaticTuning="solo"
        meter={{
          rms: 0,
          peak: 0,
          clipping: false,
          pitchHz: null,
          confidence: 0,
          match: null,
          tuner: null,
        }}
        micActive={false}
        onToggleMic={async () => {}}
        metroBpm={90}
        metroBeats={4}
        metroSound={DEFAULT_METRONOME_PREFS.sound}
        metroVol={0.6}
        isRecording={true}
        tracks={[]}
        track={null}
        currentTimeSec={0}
        isPlaying={false}
        onTogglePlay={() => {}}
        onStopPlay={() => {}}
        onTargetCueChange={() => {}}
        onRenderJamToBackingTrack={async () => {}}
        onStatusMessage={() => {}}
        onSendChromaticToFollow={() => {}}
        onSubtitleStateChange={() => {}}
      />
    );
    expect(container.textContent).not.toContain('解锁录音/伴奏自动扒谱转简谱');
  });

  it('18. LatencyCalibrationModal handles loopback failure -> tap sync switch and manual fine-tune', async () => {
    let compMs = 15;
    const setCompMs: React.Dispatch<React.SetStateAction<number>> = (next) => {
      compMs = typeof next === 'function' ? next(compMs) : next;
    };
    const onLoopback = vi.fn(async () => ({ ok: false, reason: 'no_signal' as const }));
    const onTap = vi.fn(async () => ({
      ok: true,
      latencyMs: 38,
      beatOffsets: [
        { beatIndex: 0, offsetMs: null },
        { beatIndex: 1, offsetMs: 38 },
        { beatIndex: 2, offsetMs: 39 },
        { beatIndex: 3, offsetMs: 37 },
      ],
      usedCount: 3,
    }));

    const renderModal = async () => {
      await renderNode(
        <LatencyCalibrationModal
          open={true}
          onClose={() => {}}
          t={TRANSLATIONS.zh}
          audioBackend="wasapi"
          latencyCompensationMs={compMs}
          onChangeLatencyCompensationMs={setCompMs}
          measuredLatencyMs={38}
          isCalibrating={false}
          isRecording={false}
          onRunLoopbackCalibration={onLoopback}
          onRunTapCalibration={onTap}
        />,
      );
    };

    await renderModal();
    expect(container.textContent).toContain('WASAPI');
    expect(container.textContent).toContain('15 ms');

    // Run loopback -> fails -> offers switch to tap sync
    await clickButton(findButtonByText('开始外放探测'));
    expect(onLoopback).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('切换到戴耳机对拍');

    // Switch to tap sync tab and run 8-beat calibration
    await clickButton(findButtonByText('切换到戴耳机对拍'));
    await clickButton(findButtonByText('开始 8 拍对拍校准'));
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('38 ms');
    expect(container.textContent).toContain('+39');

    // Manual fine-tune +5ms & reset
    await clickButton(findButtonByText('+5ms'));
    expect(compMs).toBe(20);
    await clickButton(findButtonByText('归零'));
    expect(compMs).toBe(0);
  });

  it('15. FollowAlongToolbar shows Pro badge on Export Sheet for Free users & UserBackupModal summarizes assets', async () => {
    await act(async () => {
      __setLicenseStatusForTest({ isPro: false });
    });

    const onOpenExport = vi.fn();
    const fileInputRef = React.createRef<HTMLInputElement>();

    await renderNode(
      <FollowAlongToolbar
        embedded={true}
        theaterMode={false}
        collapsed={false}
        showCustomEditor={false}
        selectedTabId="tab_ode_to_joy"
        allSongs={[{ id: 'tab_ode_to_joy', title: '欢乐颂', harmonicaType: 'diatonic10', notation: '3 3 4 5', bpm: 100 }]}
        importedSongs={[]}
        isPracticing={false}
        isCountingIn={false}
        harpKey="C"
        songKey="C"
        notationMode="movable"
        showPracticeSettings={false}
        fileInputRef={fileInputRef}
        onToggleCollapsed={() => {}}
        onSelectSongOrCustom={() => {}}
        onDeleteImportedSong={() => {}}
        onImportJianpuFile={() => {}}
        onChangeSongKey={() => {}}
        onChangeNotationMode={() => {}}
        onOpenImageImport={() => {}}
        onOpenTabSheetExport={onOpenExport}
        onTogglePracticeSettings={() => {}}
        onTogglePractice={() => {}}
        onToggleTheaterMode={() => {}}
      />,
    );

    const exportBtn = findButtonByText('导出谱纸');
    expect(exportBtn).toBeDefined();
    expect(exportBtn!.textContent).toContain('PRO');
    await clickButton(exportBtn!);
    expect(onOpenExport).toHaveBeenCalledTimes(1);

    localStorage.setItem('harpstudio_practice_log_v1', JSON.stringify({ '2026-12-15': 180 }));
    await renderNode(<UserBackupModal open={true} onClose={() => {}} />);
    expect(container.textContent).toContain('个人练琴与配置全量备份 / 恢复（免费）');
    expect(container.textContent).toContain('1 天');
    expect(container.textContent).toContain('导出备份 (.harpbackup.json)');

    // Modal Escape key closes dialog & UserBackupModal renders English copy under en locale
    const onCloseModal = vi.fn();
    localStorage.setItem('harpstudio_locale_v1', 'en');
    await renderNode(<UserBackupModal open={true} onClose={onCloseModal} />);
    expect(container.textContent).toContain('Full Practice & Settings Backup / Restore (Free)');
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onCloseModal).toHaveBeenCalledTimes(1);
    localStorage.setItem('harpstudio_locale_v1', 'zh');
  });

  it('16. HeaderBar guided/studio experience switch hides workspace capsule and plugins in guided mode', async () => {
    const onChangeExperienceMode = vi.fn();
    await renderNode(
      <HeaderBar
        t={TRANSLATIONS.zh}
        experienceMode="guided"
        onChangeExperienceMode={onChangeExperienceMode}
        workspaceView="all"
        onChangeWorkspaceView={() => {}}
        harpType="diatonic10"
        harpKey="C"
        diatonicTuning="richter"
        chromaticTuning="solo"
        onChangeHarpType={() => {}}
        onChangeHarpKey={() => {}}
        onChangeDiatonicTuning={() => {}}
        onChangeChromaticTuning={() => {}}
        devices={[]}
        selectedDeviceId=""
        onSelectDevice={() => {}}
        micActive={false}
        onToggleMic={() => {}}
        meter={{
          rms: 0,
          peak: 0,
          clipping: false,
          pitchHz: null,
          confidence: 0,
          match: null,
          tuner: null,
        }}
        monitorEnabled={false}
        onToggleMonitor={() => {}}
        themePref="dark"
        onChangeTheme={() => {}}
        locale="zh"
        onChangeLocale={() => {}}
        onOpenPlugins={() => {}}
        onOpenPedal={() => {}}
        onOpenHelp={() => {}}
      />,
    );

    expect(container.querySelector('[aria-label="界面复杂度模式"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="工作区视图聚焦"]')).toBeNull();
    expect(findButtonByText(TRANSLATIONS.zh.pluginsBtn)).toBeUndefined();

    const studioBtn = findButtonByText('工作台');
    expect(studioBtn).toBeDefined();
    await clickButton(studioBtn!);
    expect(onChangeExperienceMode).toHaveBeenCalledWith('studio');
  });
});
