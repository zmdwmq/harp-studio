import { describe, expect, it } from 'vitest';
import { BackingProcessor } from '../../audio/backingProcessor';
import { TrackUndoHistory } from '../../audio/trackEditorService';
import {
  remapEventsToKey,
  transcribeAudioBufferToJianpu,
} from '../audioToJianpu';
import { analyzeBackingBeatGrid, snapTimeToBeatGrid } from '../beatGridAnalyzer';
import {
  buildDiagnosticsBundle,
  recordSchemaMigration,
  recordSlowOperation,
} from '../diagnostics';
import { BUILTIN_DSP_PRESETS } from '../dspPresets';
import {
  buildHarpPack,
  compressHarpPack,
  decompressHarpPack,
  parseAndValidateHarpPack,
} from '../harpPack';
import { midiToHz } from '../harmonicaMap';
import { applyHarpPocketToBacking, buildHarpSidechainGuide } from '../mixPocket';
import {
  CURRENT_PROJECT_SCHEMA_VERSION,
  compressProjectJson,
  decompressProjectBytes,
  migrateProjectData,
} from '../projectSerializer';
import { parseJianpuTab } from '../tabParser';
import { analyzeHarmonicaTechnique } from '../techniqueCoach';
import {
  computeTechniqueDelta,
  createTechniqueHistoryEntry,
  getLatestSongTechniqueEntry,
  recordTechniqueHistoryEntry,
  type TechniqueHistoryEntry,
} from '../techniqueHistory';
import {
  buildProjectHubCatalogJson,
  sortHubProjects,
  summarizeProjectHub,
  toggleFavoriteProjectId,
} from '../projectHubPrefs';

interface SynthNoteSpec {
  midi: number | null; // null = rest
  durSec: number;
  amplitude?: number;
  vibratoCents?: number;
  vibratoHz?: number;
}

function synthesizeHarmonicaPhrase(notes: SynthNoteSpec[], sampleRate = 48000): Float32Array {
  const totalSec = notes.reduce((acc, n) => acc + n.durSec, 0);
  const totalSamples = Math.ceil(totalSec * sampleRate);
  const out = new Float32Array(totalSamples);
  let cursor = 0;

  for (const note of notes) {
    const len = Math.round(note.durSec * sampleRate);
    if (note.midi === null) {
      cursor += len;
      continue;
    }
    const baseHz = midiToHz(note.midi, 440);
    const amp = note.amplitude ?? 0.55;
    const attack = Math.min(Math.floor(0.012 * sampleRate), Math.floor(len * 0.25));
    const release = Math.min(Math.floor(0.025 * sampleRate), Math.floor(len * 0.25));
    const vibCents = note.vibratoCents ?? 0;
    const vibHz = note.vibratoHz ?? 5.5;
    let phase = 0;

    for (let i = 0; i < len && cursor + i < totalSamples; i++) {
      const t = i / sampleRate;
      const ratio =
        vibCents !== 0 ? Math.pow(2, (vibCents * Math.sin(2 * Math.PI * vibHz * t)) / 1200) : 1;
      phase += (2 * Math.PI * baseHz * ratio) / sampleRate;
      let env = 1;
      if (i < attack) env = i / Math.max(1, attack);
      else if (i >= len - release) env = (len - i) / Math.max(1, release);
      const wave =
        0.72 * Math.sin(phase) + 0.22 * Math.sin(2 * phase) + 0.06 * Math.sin(3 * phase);
      out[cursor + i] = amp * env * wave;
    }
    cursor += len;
  }

  return out;
}

function synthesizeBeatBacking(
  bpm: number,
  durationSec: number,
  firstBeatSec: number,
  sampleRate = 48000
): Float32Array {
  const len = Math.floor(durationSec * sampleRate);
  const out = new Float32Array(len);
  const periodSec = 60 / bpm;
  for (let beatIdx = 0; ; beatIdx++) {
    const t = firstBeatSec + beatIdx * periodSec;
    if (t >= durationSec - 0.05) break;
    const startSample = Math.round(t * sampleRate);
    const burstLen = Math.floor(0.045 * sampleRate);
    const amp = beatIdx % 4 === 0 ? 0.9 : 0.65;
    for (let k = 0; k < burstLen && startSample + k < len; k++) {
      const decay = Math.exp(-k / (0.012 * sampleRate));
      const thump = Math.sin((2 * Math.PI * 110 * k) / sampleRate);
      const click = 0.4 * Math.sin((2 * Math.PI * 1400 * k) / sampleRate);
      out[startSample + k] += amp * decay * (thump + click);
    }
  }
  return out;
}

function createMockAudioBuffer(channels: Float32Array[], sampleRate = 48000): AudioBuffer {
  const len = channels[0]?.length ?? 0;
  return {
    sampleRate,
    length: len,
    duration: len / sampleRate,
    numberOfChannels: channels.length,
    getChannelData: (ch: number) => channels[ch] ?? channels[0],
    copyFromChannel: (dest: Float32Array, ch: number) => {
      dest.set((channels[ch] ?? channels[0]).subarray(0, dest.length));
    },
    copyToChannel: (src: Float32Array, ch: number) => {
      if (!channels[ch]) channels[ch] = new Float32Array(len);
      channels[ch].set(src.subarray(0, len));
    },
  } as unknown as AudioBuffer;
}

describe('M10-E1: Core Audio Pipeline Integration Tests', () => {
  it('1. Audio-to-Jianpu splits repeated notes, emits rests/barlines/dashes & roundtrips parseJianpuTab', () => {
    // 120 BPM => 0.5s/beat: C5 C5 G5 G5 | A5 A5 G5(2) | 0 F5 E5 D5 | C5(2)
    // Add short 20ms tonguing gap (< maxGapSec 60ms) between repeated notes to test dip onset detection
    const phrase = synthesizeHarmonicaPhrase([
      { midi: 72, durSec: 0.47 },
      { midi: null, durSec: 0.03 },
      { midi: 72, durSec: 0.48 },
      { midi: null, durSec: 0.02 },
      { midi: 79, durSec: 0.47 },
      { midi: null, durSec: 0.03 },
      { midi: 79, durSec: 0.5 },
      { midi: 81, durSec: 0.47 },
      { midi: null, durSec: 0.03 },
      { midi: 81, durSec: 0.5 },
      { midi: 79, durSec: 1.0 },
      { midi: null, durSec: 0.5 }, // 1-beat rest
      { midi: 77, durSec: 0.5 },
      { midi: 76, durSec: 0.5 },
      { midi: 74, durSec: 0.5 },
      { midi: 72, durSec: 1.0 },
    ]);

    const res = transcribeAudioBufferToJianpu(phrase, 48000, {
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
      fallbackBpm: 120,
      beatGrid: {
        bpm: 120,
        confidence: 0.95,
        firstBeatSec: 0,
        beatsPerBar: 4,
        beatTimesSec: Array.from({ length: 18 }, (_, i) => i * 0.5),
        barTimesSec: [0, 2, 4, 6],
      },
      quantizeGrid: '1/8',
      autoDetectKey: true,
      includeRests: true,
    });

    expect(res.events.map((e) => e.targetMidi)).toEqual([
      72, 72, 79, 79, 81, 81, 79, 77, 76, 74, 72,
    ]);
    expect(res.notation).toContain('|');
    expect(res.notation).toContain('0');
    expect(res.displayNotation).toContain('-');
    expect(res.detectedKey?.recommendedPos1Key).toBe('C');

    const parsedCanonical = parseJianpuTab(res.notation, 'diatonic10', 'C');
    const parsedDisplay = parseJianpuTab(res.displayNotation, 'diatonic10', 'C');
    const nonRestCanon = parsedCanonical.filter((n) => !n.isRest).map((n) => n.targetMidi);
    const nonRestDisplay = parsedDisplay.filter((n) => !n.isRest).map((n) => n.targetMidi);
    expect(nonRestCanon).toEqual([72, 72, 79, 79, 81, 81, 79, 77, 76, 74, 72]);
    expect(nonRestDisplay).toEqual(nonRestCanon);
    expect(parsedCanonical.some((n) => n.isRest)).toBe(true);
  });

  it('2. Audio-to-Jianpu detects G major key and cleanly remaps Jianpu/hole tokens', () => {
    const gPhrase = synthesizeHarmonicaPhrase([
      { midi: 67, durSec: 0.48 }, // G4
      { midi: 71, durSec: 0.48 }, // B4
      { midi: 74, durSec: 0.48 }, // D5
      { midi: 79, durSec: 0.96 }, // G5
      { midi: 78, durSec: 0.48 }, // F#5
      { midi: 74, durSec: 0.48 }, // D5
      { midi: 67, durSec: 0.96 }, // G4
    ]);

    const res = transcribeAudioBufferToJianpu(gPhrase, 48000, {
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
      fallbackBpm: 120,
      autoDetectKey: true,
      quantizeGrid: '1/8',
    });

    expect(res.detectedKey?.recommendedPos1Key).toBe('G');
    expect(res.effectiveKey).toBe('G');
    expect(res.events[0]?.jianpuToken).toBe('1');

    const remappedToC = remapEventsToKey(res.events, 'diatonic10', 'C');
    expect(remappedToC[0]?.jianpuToken).toBe('5.');
    expect(remappedToC[0]?.bdCode).toBe('-2');
    expect(remappedToC[1]?.jianpuToken).toBe('7.');
    expect(remappedToC[1]?.bdCode).toBe('-3');
  });

  it('3. Audio-to-Jianpu preserves vibrato tone as one note and ignores silence / tiny clicks', () => {
    const vibrato = synthesizeHarmonicaPhrase([
      { midi: 69, durSec: 1.0, vibratoCents: 28, vibratoHz: 5.5 },
    ]);
    const vibRes = transcribeAudioBufferToJianpu(vibrato, 48000, {
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
      fallbackBpm: 120,
    });
    expect(vibRes.events.length).toBe(1);
    expect(vibRes.events[0]?.targetMidi).toBe(69);

    const silence = new Float32Array(48000);
    const silRes = transcribeAudioBufferToJianpu(silence, 48000, {
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
    });
    expect(silRes.events).toHaveLength(0);

    // 20ms isolated click surrounded by silence
    const click = new Float32Array(48000);
    for (let i = 0; i < 960; i++) {
      click[20000 + i] = 0.6 * Math.sin((2 * Math.PI * 440 * i) / 48000);
    }
    const clickRes = transcribeAudioBufferToJianpu(click, 48000, {
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
    });
    expect(clickRes.events).toHaveLength(0);
  });

  it('4. parseJianpuTab accurately extends beat duration with "-" sustain dashes', () => {
    const notes = parseJianpuTab('1 1 5 5 | 6 6 5 - | 4 4 3 - - -', 'diatonic10', 'C');
    expect(notes).toHaveLength(10);
    expect(notes[6].degree).toBe(5);
    expect(notes[6].durationBeats).toBe(2);
    expect(notes[9].degree).toBe(3);
    expect(notes[9].durationBeats).toBe(4);
    expect(notes[7].startBeat).toBe(8);
    expect(notes[9].startBeat).toBe(10);
  });

  it('5. Beat Grid analysis integrates with Audio-to-Jianpu and AB loop beat snapping', () => {
    const backing = synthesizeBeatBacking(120, 8, 0.25, 48000);
    const grid = analyzeBackingBeatGrid(backing, 48000, 8, 4);
    expect(grid).not.toBeNull();
    expect(Math.abs(grid!.bpm - 120)).toBeLessThanOrEqual(1.5);

    const snapped = snapTimeToBeatGrid(0.76, grid);
    expect(Math.abs(snapped - 0.75)).toBeLessThan(0.05);

    // Solo harmonica enters right around beat 1 (firstBeatSec + 0.5s)
    const solo = synthesizeHarmonicaPhrase([
      { midi: null, durSec: grid!.firstBeatSec + 60 / grid!.bpm },
      { midi: 72, durSec: 0.48 },
      { midi: 74, durSec: 0.48 },
      { midi: 76, durSec: 0.96 },
    ]);
    const res = transcribeAudioBufferToJianpu(solo, 48000, {
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
      beatGrid: grid,
      quantizeGrid: '1/8',
    });
    expect(res.usedBeatGrid).toBe(true);
    expect(res.bpm).toBe(grid!.bpm);
    const snappedFirstStart = snapTimeToBeatGrid(res.events[0]!.startSec, grid);
    expect(Math.abs(res.events[0]!.startSec - snappedFirstStart)).toBeLessThan(0.03);
  });

  it('6. Harp Pocket attenuates 2.15kHz mid-band during active playing without mutating inputs', () => {
    const sr = 48000;
    const len = sr; // 1.0s
    const bass = new Float32Array(len);
    const mid = new Float32Array(len);
    const backingL = new Float32Array(len);
    const backingR = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      bass[i] = 0.25 * Math.sin((2 * Math.PI * 100 * i) / sr);
      mid[i] = 0.25 * Math.sin((2 * Math.PI * 2150 * i) / sr);
      backingL[i] = bass[i] + mid[i];
      backingR[i] = bass[i] + mid[i];
    }
    const backingLBackup = new Float32Array(backingL);

    // Harp active only in [0.4s, 0.9s]
    const harpTrack = new Float32Array(Math.floor(0.5 * sr));
    for (let i = 0; i < harpTrack.length; i++) {
      harpTrack[i] = 0.6 * Math.sin((2 * Math.PI * 880 * i) / sr);
    }
    const guide = buildHarpSidechainGuide(
      [{ samples: harpTrack, sampleRate: sr, offsetMs: 400, volume: 1 }],
      len,
      sr,
      1.0
    );

    const outOff = applyHarpPocketToBacking([backingL, backingR], guide, sr, 'off');
    const outGentle = applyHarpPocketToBacking([backingL, backingR], guide, sr, 'gentle');
    const outSolo = applyHarpPocketToBacking([backingL, backingR], guide, sr, 'solo');

    // Inputs untouched
    expect(backingL).toEqual(backingLBackup);

    const rmsRange = (arr: Float32Array, s0: number, s1: number) => {
      let sum = 0;
      for (let i = s0; i < s1; i++) sum += arr[i] * arr[i];
      return Math.sqrt(sum / (s1 - s0));
    };

    const quietRmsOff = rmsRange(outOff[0], 2000, 12000);
    const quietRmsSolo = rmsRange(outSolo[0], 2000, 12000);
    expect(Math.abs(quietRmsSolo - quietRmsOff)).toBeLessThan(0.01);

    const activeOff = rmsRange(outOff[0], 26000, 40000);
    const activeGentle = rmsRange(outGentle[0], 26000, 40000);
    const activeSolo = rmsRange(outSolo[0], 26000, 40000);
    expect(activeGentle).toBeLessThan(activeOff * 0.96);
    expect(activeSolo).toBeLessThan(activeGentle);
  });

  it('7. BackingProcessor safely falls back to Worklet outside Tauri & invalidates cache on changes', async () => {
    const proc = new BackingProcessor();
    const len = 4800;
    const chL = new Float32Array(len).fill(0.2);
    const chR = new Float32Array(len).fill(-0.1);
    const buf = createMockAudioBuffer([chL, chR], 48000);
    const createCtx = () =>
      ({
        createBuffer: (chCount: number, length: number, sr: number) =>
          createMockAudioBuffer(
            Array.from({ length: chCount }, () => new Float32Array(length)),
            sr
          ),
      }) as unknown as BaseAudioContext;

    proc.setBackingBuffer(buf);
    expect(proc.getRawBuffer()).toBe(buf);
    expect(proc.isStereo()).toBe(true);

    // Effective buffer caches vocalCut processing and reuses until vocalCut or backing changes
    expect(proc.getEffectiveBuffer(createCtx)).toBe(buf);
    expect(proc.setVocalCut(0.8)).toBe(true);
    const cut1 = proc.getEffectiveBuffer(createCtx);
    const cut2 = proc.getEffectiveBuffer(createCtx);
    expect(cut1).not.toBe(buf);
    expect(cut1).toBe(cut2);

    // Non-Tauri env falls back cleanly from HQ Rust stretch to 'realtime'
    const hqBuf = await proc.renderHqBuffer(createCtx, 0.9, 2);
    expect(hqBuf).toBeNull();
    expect(proc.getStatus()).toBe('realtime');

    proc.setHqEnabled(false);
    expect(proc.isHqEnabled()).toBe(false);
    expect(proc.getStatus()).toBe('realtime');

    // Clearing or replacing backing clears caches cleanly
    proc.setBackingBuffer(null);
    expect(proc.getEffectiveBuffer(createCtx)).toBeNull();
    expect(proc.getCachedHqBuffer(1, 0)).toBeNull();
  });

  it('8. projectSerializer migrateProjectData normalizes legacy schemas and rejects future versions', () => {
    const legacyRaw = {
      // version omitted
      harmonicaType: 'diatonic',
      harmonicaKey: 'G',
      a4Hz: 999,
      backingParams: { tempoRate: 1.1, pitchSemitones: -2 },
      tracks: [
        {
          name: 'Legacy Take',
          volume: 5.5,
          muted: 0,
          solo: 1,
          durationSec: 4.2,
          wavBase64: 'AAAA',
        },
      ],
    };

    const migrated = migrateProjectData(legacyRaw);
    expect(migrated.project.version).toBe(CURRENT_PROJECT_SCHEMA_VERSION);
    expect(migrated.project.harmonicaType).toBe('diatonic10');
    expect(migrated.project.a4Hz).toBe(465);
    expect(migrated.project.tracks[0]?.id).toBe('migrated_track_1');
    expect(migrated.project.tracks[0]?.volume).toBe(2);
    expect(migrated.warnings.length).toBeGreaterThanOrEqual(2);

    expect(() =>
      migrateProjectData({ version: 99, harmonicaType: 'diatonic10', harmonicaKey: 'C' })
    ).toThrow(/newer schema/i);
  });

  it('9. TechniqueCoach accurately detects vibrato rate, depth, and regularity', () => {
    const tone = synthesizeHarmonicaPhrase([
      { midi: 69, durSec: 1.2, vibratoCents: 30, vibratoHz: 5.5 }, // A4 5.5Hz ±30c vibrato
    ]);
    const report = analyzeHarmonicaTechnique(tone, 48000, {
      trackName: 'Vibrato Take',
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
    });

    expect(report.vibrato.detectedCount).toBeGreaterThanOrEqual(1);
    expect(Math.abs((report.vibrato.avgRateHz ?? 0) - 5.5)).toBeLessThan(0.6);
    expect(Math.abs((report.vibrato.avgDepthCents ?? 0) - 30)).toBeLessThan(10);
    expect(report.vibrato.regularityPct).toBeGreaterThanOrEqual(65);
    expect(report.vibrato.score).toBeGreaterThanOrEqual(80);
  });

  it('10. TechniqueCoach scores clean Hole 4 draw bend above sloppy overshooting bend', () => {
    const sr = 48000;
    const synthBendTake = (overshootCents: number, wobbleCents: number): Float32Array => {
      const len = Math.floor(0.8 * sr);
      const out = new Float32Array(len);
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        let midi = 73; // Db5 (Hole 4 draw bend target on C harp)
        if (t < 0.14) {
          // 140ms smooth glide from D5 (74) to Db5 (73)
          midi = 74 - t / 0.14;
        } else if (t < 0.24 && overshootCents > 0) {
          // Overshoot below Db5
          const p = (t - 0.14) / 0.10;
          midi = 73 - (overshootCents / 100) * Math.sin(Math.PI * p);
        } else if (wobbleCents > 0) {
          midi = 73 + (wobbleCents / 100) * Math.sin(2 * Math.PI * 9.0 * t);
        }
        const hz = midiToHz(midi, 440);
        phase += (2 * Math.PI * hz) / sr;
        const env = t < 0.015 ? t / 0.015 : t > 0.77 ? (0.8 - t) / 0.03 : 1;
        out[i] = 0.55 * env * (0.75 * Math.sin(phase) + 0.25 * Math.sin(2 * phase));
      }
      return out;
    };

    const cleanReport = analyzeHarmonicaTechnique(synthBendTake(0, 0), sr, {
      trackName: 'Clean Bend',
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
    });
    const sloppyReport = analyzeHarmonicaTechnique(synthBendTake(45, 22), sr, {
      trackName: 'Sloppy Bend',
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
    });

    expect(cleanReport.bend.detectedCount).toBeGreaterThanOrEqual(1);
    expect(cleanReport.bend.instances[0].hole).toBe(4);
    expect(cleanReport.bend.instances[0].action).toBe('draw_bend');
    expect(cleanReport.bend.instances[0].lockTimeMs).toBeLessThanOrEqual(180);
    expect(cleanReport.bend.instances[0].overshootCents).toBeLessThanOrEqual(20);
    expect(cleanReport.bend.score).toBeGreaterThanOrEqual(75);

    expect(sloppyReport.bend.detectedCount).toBeGreaterThanOrEqual(1);
    expect(sloppyReport.bend.instances[0].overshootCents).toBeGreaterThanOrEqual(30);
    expect(cleanReport.bend.score).toBeGreaterThan(sloppyReport.bend.score);
  });

  it('11. TechniqueCoach differentiates crisp tonguing attacks from sluggish muddy swells', () => {
    const sr = 48000;
    const synthAttackSeq = (attackSec: number, gapSec: number): Float32Array => {
      const notes = [72, 74, 76, 79];
      const noteLen = Math.floor(0.32 * sr);
      const gapLen = Math.floor(gapSec * sr);
      const out = new Float32Array(notes.length * (noteLen + gapLen));
      let cursor = 0;
      for (const midi of notes) {
        const hz = midiToHz(midi, 440);
        for (let i = 0; i < noteLen; i++) {
          const t = i / sr;
          const env =
            t < attackSec
              ? t / Math.max(1e-4, attackSec)
              : t > 0.28
                ? (0.32 - t) / 0.04
                : 1;
          out[cursor + i] =
            0.55 * env * (0.75 * Math.sin(2 * Math.PI * hz * t) + 0.25 * Math.sin(4 * Math.PI * hz * t));
        }
        cursor += noteLen + gapLen;
      }
      return out;
    };

    const crisp = analyzeHarmonicaTechnique(synthAttackSeq(0.015, 0.06), sr, {
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
    });
    const muddy = analyzeHarmonicaTechnique(synthAttackSeq(0.14, 0.015), sr, {
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
    });

    expect(crisp.articulation.noteCount).toBeGreaterThanOrEqual(4);
    expect(muddy.articulation.avgAttackMs).toBeGreaterThan(crisp.articulation.avgAttackMs);
    expect(crisp.articulation.score).toBeGreaterThan(muddy.articulation.score);
  });

  it('12. Memory-budgeted TrackUndoHistory evicts old buffers & BackingProcessor reports cache bytes', () => {
    interface MockTrack {
      id: string;
      peaks: number[];
      buffer: Float32Array;
    }
    // 10_000 floats = 40_000 bytes per unique buffer; budget = 90_000 bytes -> at most 2 old unique retained buffers
    const history = new TrackUndoHistory<MockTrack>(
      12,
      90_000,
      (tr) => tr.buffer.byteLength,
      (tr) => tr.buffer
    );

    const b1 = new Float32Array(10_000);
    const b2 = new Float32Array(10_000);
    const b3 = new Float32Array(10_000);
    const b4 = new Float32Array(10_000);

    history.push([{ id: '1', peaks: [0.1], buffer: b1 }]);
    history.push([{ id: '2', peaks: [0.2], buffer: b2 }]);
    history.push([{ id: '3', peaks: [0.3], buffer: b3 }]);

    const active = [{ id: '4', peaks: [0.4], buffer: b4 }];
    expect(history.getUniqueRetainedBytes(active)).toBeLessThanOrEqual(90_000);

    // Most recent snapshot (b3) must remain undoable
    const undone = history.undo(active);
    expect(undone?.[0]?.id).toBe('3');
    // Oldest snapshot (b1) was evicted due to 90KB budget
    const undone2 = history.undo(undone!);
    expect(undone2?.[0]?.id).toBe('2');
    expect(history.undo(undone2!)).toBeNull();

    // BackingProcessor cache memory reporting & cleanup
    const proc = new BackingProcessor();
    const mockBuf = createMockAudioBuffer(
      [new Float32Array(4000), new Float32Array(4000)],
      48000
    );
    const createCtx = () =>
      ({
        createBuffer: (chCount: number, length: number, sr: number) =>
          createMockAudioBuffer(
            Array.from({ length: chCount }, () => new Float32Array(length)),
            sr
          ),
      }) as unknown as BaseAudioContext;

    proc.setBackingBuffer(mockBuf);
    proc.setVocalCut(0.7);
    proc.getEffectiveBuffer(createCtx);
    const beforeClear = proc.getCacheMemoryBytes();
    expect(beforeClear.rawBytes).toBe(32000);
    expect(beforeClear.vocalCutBytes).toBe(32000);
    expect(beforeClear.totalBytes).toBe(64000);

    proc.clearCache();
    const afterClear = proc.getCacheMemoryBytes();
    expect(afterClear.vocalCutBytes).toBe(0);
    expect(afterClear.hqBytes).toBe(0);
    expect(afterClear.totalBytes).toBe(32000);
  });

  it('13. Project Schema v1->v2 migration preserves M8/M9/M10 fields across compress/decompress', async () => {
    const v1Sample = {
      version: 1,
      savedAt: '2026-12-09T00:00:00.000Z',
      harmonicaType: 'chromatic12',
      harmonicaKey: 'C',
      a4Hz: 442,
      backingTrack: null,
      backingParams: {
        volume: 0.75,
        tempoRate: 0.9,
        pitchSemitones: 2,
        loopEnabled: true,
        loopA: 4,
        loopB: 16,
      },
      tracks: [],
      customPresets: [],
    };
    const v1Migrated = migrateProjectData(v1Sample);
    expect(v1Migrated.project.version).toBe(2);
    expect(v1Migrated.warnings.some((w) => w.includes('v1 -> v2'))).toBe(true);

    const v2Payload = {
      ...v1Migrated.project,
      backingParams: {
        ...v1Migrated.project.backingParams,
        vocalCutStrength: 0.85,
        harpPocketMode: 'solo' as const,
        hqPitchEnabled: true,
      },
      songMeta: {
        id: 'song_farewell',
        title: '送别',
        artist: '李叔同',
        tags: ['民谣', '长音'],
        bpm: 84,
        mastery: 'practicing' as const,
      },
      linkedScore: {
        title: '送别',
        bpm: 84,
        key: 'C' as const,
        notation: '5 3 5 | 1^ - -',
        author: '曲库',
      },
      beatGrid: {
        bpm: 84,
        confidence: 0.92,
        firstBeatSec: 0.2,
        beatsPerBar: 4,
        beatTimesSec: [0.2, 0.914],
        barTimesSec: [0.2],
      },
    };
    const compressed = await compressProjectJson(JSON.stringify(v2Payload));
    const jsonBack = await decompressProjectBytes(compressed);
    const parsedBack = migrateProjectData(JSON.parse(jsonBack));
    expect(parsedBack.project.backingParams.vocalCutStrength).toBe(0.85);
    expect(parsedBack.project.backingParams.harpPocketMode).toBe('solo');
    expect(parsedBack.project.backingParams.hqPitchEnabled).toBe(true);
    expect(parsedBack.project.songMeta?.title).toBe('送别');
    expect(parsedBack.project.linkedScore?.notation).toBe('5 3 5 | 1^ - -');
    expect(parsedBack.project.beatGrid?.bpm).toBe(84);
  });

  it('14. .harppack bundle supports light & full share modes and rejects invalid/newer packs', async () => {
    const lightPack = buildHarpPack({
      title: '蓝调 12 小节热身',
      artist: 'Coach',
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
      bpm: 96,
      tags: ['Blues', '压音'],
      sectionMarkers: [{ id: 'm1', label: 'A段', startSec: 0, endSec: 8 }],
      linkedScore: { title: '蓝调', bpm: 96, key: 'C', notation: '2- 3- 4- | 5 -' },
      dspPreset: { ...BUILTIN_DSP_PRESETS.bright_folk },
    });
    const packedBytes = await compressHarpPack(lightPack);
    const { pack: restored } = await decompressHarpPack(packedBytes);
    expect(restored.format).toBe('harppack');
    expect(restored.title).toBe('蓝调 12 小节热身');
    expect(restored.bpm).toBe(96);
    expect(restored.linkedScore?.notation).toBe('2- 3- 4- | 5 -');
    expect(restored.backingTrack).toBeNull();

    expect(() => parseAndValidateHarpPack({ format: 'wrong', version: 1 })).toThrow(/harppack/i);
    expect(() => parseAndValidateHarpPack({ format: 'harppack', version: 99 })).toThrow(/更高版本/);
  });

  it('15. Diagnostics bundle captures slow ops, schema migrations, audio memory, and project hub', async () => {
    recordSlowOperation('openProject', 420, 'test_song.harpproj', 250);
    recordSlowOperation('fastOp', 20, 'ignored', 250);
    recordSchemaMigration('harpproj', ['Migrated project schema v1 -> v2']);

    const bundle = await buildDiagnosticsBundle({
      audioBackend: 'wasapi',
      sampleRate: 48000,
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
      audioMemory: {
        backingRawBytes: 1024,
        backingCacheBytes: 2048,
        tracksBytes: 4096,
        undoRetainedBytes: 512,
        totalBytes: 7680,
      },
      projectHub: {
        rootDir: 'C:\\Users\\Demo\\Documents\\HarpStudio\\Projects',
        usingFallback: false,
        fallbackReason: null,
        projectCount: 3,
      },
    });

    expect(bundle.recentSlowOps.some((o) => o.op === 'openProject' && o.durationMs === 420)).toBe(true);
    expect(bundle.recentSlowOps.some((o) => o.op === 'fastOp')).toBe(false);
    expect(bundle.schemaMigrations.some((m) => m.kind === 'harpproj')).toBe(true);
    expect(bundle.audioContext.audioMemory?.totalBytes).toBe(7680);
    expect(bundle.audioContext.projectHub?.projectCount).toBe(3);
  });

  it('16. TechniqueHistory tracks score progression, song matching, and deduplicates updates', () => {
    const mockReportA = {
      trackName: 'Take 1',
      durationSec: 4,
      harmonicaType: 'diatonic10' as const,
      harmonicaKey: 'C' as const,
      overallScore: 76,
      grade: 'B' as const,
      vibrato: { score: 74, detectedCount: 1, sustainedCount: 1, avgRateHz: 5.1, avgDepthCents: 24, regularityPct: 78, instances: [] },
      bend: { score: 72, detectedCount: 1, avgLockTimeMs: 120, avgOvershootCents: 22, avgHoldStabilityCents: 12, avgAccuracyCents: 11, instances: [] },
      articulation: { score: 82, noteCount: 6, avgAttackMs: 42, crispAttackPct: 80, separationPct: 79, airLeakPct: 5, muddySpots: [] },
      highlights: [],
      weakHoleStats: [
        { key: '4_draw_bend', label: '4 孔压音 (C#5)', frames: 18, avgCents: -20, avgAbsCents: 20, inTunePct: 65 },
      ],
      summary: 'mock A',
    };
    const mockReportB = {
      ...mockReportA,
      overallScore: 88,
      grade: 'A' as const,
      vibrato: { ...mockReportA.vibrato, score: 86 },
      bend: { ...mockReportA.bend, score: 84 },
      articulation: { ...mockReportA.articulation, score: 94 },
    };

    const e1 = createTechniqueHistoryEntry(mockReportA, {
      songId: 'song_jasmine',
      songTitle: '茉莉花',
      trackName: 'Take 1',
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
    });
    const otherSong: TechniqueHistoryEntry = {
      ...createTechniqueHistoryEntry(mockReportA, {
        songId: 'song_other',
        songTitle: '送别',
        trackName: 'Take 1',
        harmonicaType: 'chromatic12',
        harmonicaKey: 'C',
      }),
      overallScore: 70,
    };
    const e2 = createTechniqueHistoryEntry(mockReportB, {
      songId: 'song_jasmine',
      songTitle: '茉莉花',
      trackName: 'Take 2',
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
    });

    let history = recordTechniqueHistoryEntry(e1, []);
    history = recordTechniqueHistoryEntry(otherSong, history);
    history = recordTechniqueHistoryEntry(e2, history);
    // Re-recording same id deduplicates cleanly
    history = recordTechniqueHistoryEntry(e2, history);
    expect(history).toHaveLength(3);
    expect(history[0].id).toBe(e2.id);

    const byId = getLatestSongTechniqueEntry(history, 'song_jasmine', '其他名称');
    expect(byId?.id).toBe(e2.id);
    const byTitle = getLatestSongTechniqueEntry(history, null, ' 茉莉花 ');
    expect(byTitle?.id).toBe(e2.id);

    // Same-song comparison prefers e1 (+12 overall) rather than otherSong (+18)
    const sameSongDelta = computeTechniqueDelta(history, e2);
    expect(sameSongDelta?.sameSong).toBe(true);
    expect(sameSongDelta?.overallDelta).toBe(12);
    expect(sameSongDelta?.vibratoDelta).toBe(12);
    expect(sameSongDelta?.bendDelta).toBe(12);
    expect(sameSongDelta?.articulationDelta).toBe(12);

    // New unseen song falls back to latest global entry
    const unseen = createTechniqueHistoryEntry(mockReportB, {
      songId: 'song_new',
      songTitle: '新曲子',
      trackName: 'Take 1',
      harmonicaType: 'diatonic10',
      harmonicaKey: 'G',
    });
    const fallbackDelta = computeTechniqueDelta(history, unseen);
    expect(fallbackDelta?.sameSong).toBe(false);
    expect(fallbackDelta?.previousEntry.id).toBe(e2.id);
  });

  it('17. ProjectHubPrefs handles favorite pinning, 4-mode sorting, summary, and catalog JSON backup', () => {
    const sampleProjects = [
      {
        id: 'p_beta',
        title: '送别',
        artist: '李叔同',
        harmonicaType: 'chromatic12',
        harmonicaKey: 'C',
        bpm: 80,
        trackCount: 1,
        hasBacking: true,
        hasScore: true,
        tags: [],
        mastery: 'learning' as const,
        fileBytes: 1000,
        createdAt: '2026-12-08T00:00:00Z',
        updatedAt: '2026-12-10T03:00:00Z',
        discoveredFromDisk: false,
      },
      {
        id: 'p_alpha',
        title: '茉莉花',
        artist: '民歌',
        harmonicaType: 'diatonic10',
        harmonicaKey: 'A',
        bpm: 92,
        trackCount: 2,
        hasBacking: true,
        hasScore: true,
        tags: [],
        mastery: 'mastered' as const,
        fileBytes: 2500,
        createdAt: '2026-12-09T00:00:00Z',
        updatedAt: '2026-12-10T01:00:00Z',
        discoveredFromDisk: false,
      },
      {
        id: 'p_gamma',
        title: '月亮代表我的心',
        artist: '邓丽君',
        harmonicaType: 'chromatic12',
        harmonicaKey: 'F',
        bpm: 72,
        trackCount: 1,
        hasBacking: false,
        hasScore: true,
        tags: [],
        mastery: 'practicing' as const,
        fileBytes: 1500,
        createdAt: '2026-12-10T00:00:00Z',
        updatedAt: '2026-12-10T02:00:00Z',
        discoveredFromDisk: false,
      },
    ];
    const techHistory: TechniqueHistoryEntry[] = [
      {
        id: 'th_alpha',
        timestamp: '2026-12-10T01:30:00Z',
        songId: 'p_alpha',
        songTitle: '茉莉花',
        trackName: 'Take 1',
        harmonicaType: 'diatonic10',
        harmonicaKey: 'A',
        overallScore: 94,
        grade: 'S',
        vibratoScore: 92,
        bendScore: 95,
        hasBend: true,
        articulationScore: 95,
        weakHoles: [],
      },
    ];

    let favs = toggleFavoriteProjectId('p_alpha', []);
    expect(favs).toEqual(['p_alpha']);
    // Unfavoriting removes id cleanly
    expect(toggleFavoriteProjectId('p_alpha', favs)).toEqual([]);

    // Pin p_gamma while verifying other modes within non-favorite group
    favs = ['p_gamma'];
    const byUpdated = sortHubProjects(sampleProjects, 'updated_desc', favs, techHistory);
    expect(byUpdated.map((p) => p.id)).toEqual(['p_gamma', 'p_beta', 'p_alpha']);

    const byKey = sortHubProjects(sampleProjects, 'key_asc', [], techHistory);
    expect(byKey.map((p) => p.harmonicaKey)).toEqual(['A', 'C', 'F']);

    const byScore = sortHubProjects(sampleProjects, 'score_desc', [], techHistory);
    expect(byScore[0].id).toBe('p_alpha');

    const summary = summarizeProjectHub(sampleProjects, favs);
    expect(summary).toEqual({
      totalCount: 3,
      favoriteCount: 1,
      masteredCount: 1,
      totalBytes: 5000,
    });

    const json = JSON.parse(buildProjectHubCatalogJson(sampleProjects, favs, techHistory));
    expect(json.summary.totalCount).toBe(3);
    expect(json.projects.find((p: { id: string }) => p.id === 'p_gamma').favorite).toBe(true);
    expect(json.projects.find((p: { id: string }) => p.id === 'p_alpha').latestTechniqueScore.grade).toBe('S');
  });
});
