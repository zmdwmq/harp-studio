/**
 * 历代工程文件格式回归夹具（v0 无版本号 / v1 早期 / v2 当前完整版），
 * 用于保障 `migrateProjectData()` 对所有历史工程的向后兼容。
 */

export const LEGACY_UNVERSIONED_PROJECT_FIXTURE = {
  harmonicaType: 'diatonic',
  harmonicaKey: 'C',
  tracks: [
    {
      id: 'trk-legacy-1',
      name: 'Take 1',
      presetId: 'bright_folk',
      volume: 1.0,
      muted: false,
      solo: false,
      offsetMs: 0,
      durationSec: 4.5,
      wavBase64: 'UklGRg==',
    },
    {
      // 损坏（无 wavBase64）的轨应被安全跳过并记录 warning
      id: 'trk-corrupt',
      name: 'Empty',
      wavBase64: '',
    },
  ],
};

export const V1_PROJECT_FIXTURE = {
  version: 1,
  savedAt: '2025-10-01T08:00:00.000Z',
  harmonicaType: 'chromatic12',
  harmonicaKey: 'C',
  a4Hz: 442,
  backingParams: {
    volume: 0.75,
    tempoRate: 0.9,
    pitchSemitones: 2,
    loopEnabled: true,
    loopA: 4,
    loopB: 16,
  },
  tracks: [
    {
      id: 'trk-v1-1',
      name: 'Main Solo',
      presetId: 'warm_blues',
      volume: 1.1,
      muted: false,
      solo: false,
      offsetMs: -25,
      fadeInMs: 15,
      fadeOutMs: 30,
      durationSec: 12.2,
      wavBase64: 'UklGRg==',
    },
  ],
};

export const V2_COMPLETE_PROJECT_FIXTURE = {
  version: 2,
  savedAt: '2026-12-17T00:00:00.000Z',
  harmonicaType: 'diatonic10',
  harmonicaKey: 'G',
  a4Hz: 440,
  backingParams: {
    volume: 0.85,
    tempoRate: 1.0,
    pitchSemitones: 0,
    loopEnabled: false,
    loopA: 0,
    loopB: 0,
    vocalCutStrength: 0.4,
    harpPocketMode: 'gentle',
    hqPitchEnabled: true,
  },
  beatGrid: {
    bpm: 96,
    confidence: 0.9,
    firstBeatSec: 0.25,
    beatTimesSec: [0.25, 0.875, 1.5, 2.125],
    barTimesSec: [0.25],
  },
  sectionMarkers: [{ id: 'sec-1', label: 'Verse', timeSec: 4.0 }],
  songMeta: {
    id: 'song-1',
    title: 'Cross Harp Blues',
    artist: 'Test Player',
    tags: ['blues'],
    bpm: 96,
    mastery: 'practicing',
  },
  linkedScore: {
    title: 'Cross Harp Blues',
    bpm: 96,
    key: 'D',
    notation: '1 b3 4 5 | b7 5 4 b3',
  },
  jamConfig: {
    styleId: 'blues_shuffle',
    keyPc: 7,
    bpm: 96,
    progressionId: 'blues12',
    volumes: { drums: 0.8, bass: 0.85, comp: 0.7 },
    master: 0.85,
    loops: 2,
  },
  tracks: [
    {
      id: 'trk-v2-1',
      name: 'Blues Lick',
      presetId: 'chicago_amp',
      volume: 1.0,
      pan: -0.2,
      muted: false,
      solo: false,
      offsetMs: 0,
      fadeInMs: 10,
      fadeOutMs: 25,
      durationSec: 8.0,
      wavBase64: 'UklGRg==',
      pitchTrack: [
        { tSec: 0.3, holeLabel: '2-', cents: -4, isBend: false, targetMidi: 67, action: 'draw' },
      ],
    },
  ],
  customPresets: [],
};
