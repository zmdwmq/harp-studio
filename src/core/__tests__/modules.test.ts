import { describe, expect, it } from 'vitest';
import { NoiseGateProcessor } from '../noiseGate';
import { encodeWav } from '../wavEncoder';
import {
  CURRENT_PROJECT_SCHEMA_VERSION,
  base64ToArrayBuffer,
  compressProjectJson,
  decompressProjectBytes,
  migrateProjectData,
  uint8ToBase64,
} from '../projectSerializer';
import { runSettingsMigrations, SETTINGS_SCHEMA_VERSION } from '../storageMigration';
import { buildDiagnosticsBundle, recordDiagnosticEvent } from '../diagnostics';
import { checkForAppUpdate, formatFriendlyUpdateError } from '../appUpdater';
import { buildWeakHoleDrillPlan, selectWeakestHoleStats } from '../weakHoleDrill';
import { abcToJianpu, musicXmlToJianpu } from '../scoreImporter';
import { GRADED_30_DAY_CURRICULUM } from '../gradedCurriculum';
import {
  DEFAULT_VIDEO_EXPORT_CONFIG,
  formatVideoConfigSummary,
  getVideoExportFileSuffix,
  pickVideoMimeAndExtension,
  resolveVideoDimensions,
} from '../videoExportPresets';
import { applyMidSideVocalCut } from '../vocalCut';
import { TrackUndoHistory } from '../../audio/trackEditorService';
import { BackingProcessor, needsBackingPitchTempo } from '../../audio/backingProcessor';
import { generateAcousticIrChannels, normalizeIrChannels } from '../reverbIrLibrary';
import { applyHarpPocketToBacking, buildHarpSidechainGuide } from '../mixPocket';
import { analyzeBackingBeatGrid, snapTimeToBeatGrid } from '../beatGridAnalyzer';
import {
  createAccuracyTrackerPlugin,
  parseJsonPlugin,
  parsePluginCatalogJson,
  serializePluginToJson,
} from '../pluginSystem';
import { midiBytesToJianpu } from '../midiParser';
import { detectBackingKey, detectKeyFromChroma } from '../keyDetector';
import { buildWeeklyPracticeReport, computePracticeStreak } from '../practiceSummary';
import { PracticeScorer, parseJianpuTab } from '../tabParser';
import { analyzeTrackForMastering, detectAudioTakes } from '../audioAnalysis';
import {
  buildEarTrainingPool,
  evaluateEarTrainingMatch,
  generateEarTrainingQuestion,
  updateHoleAccuracyStats,
} from '../earTraining';
import { BUILTIN_DSP_PRESETS } from '../dspPresets';
import {
  applySpectralNoiseReduction,
  estimateNoiseProfile,
} from '../spectralNoiseReduction';
import {
  LOUDNESS_PRESETS,
  evaluateLoudnessReport,
  formatExportLoudnessSummary,
  getLoudnessPresetById,
  normalizeAudioChannelsToLufs,
} from '../loudnessNormalizer';
import {
  attenuateBreathSegments,
  compAudioSegments,
  removeClicksDeClicker,
  silenceAudioRegion,
  suppressAirPops,
  trimAudioRegion,
} from '../audioEditing';
import {
  LiveTabTranscriberSession,
  computeIntonationSummary,
  transcribeEventsToLrc,
  transcribeEventsToNotation,
  transcribeEventsToVideoNotes,
} from '../liveTabTranscriber';

describe('NoiseGateProcessor', () => {
  it('passes signal unchanged when disabled', () => {
    const gate = new NoiseGateProcessor();
    gate.configure(false, -45);
    const input = new Float32Array([0.001, -0.002, 0.5]);
    const out = gate.process(input, 48000);
    expect(out).toBe(input);
  });

  it('attenuates quiet noise and opens for loud signal', () => {
    const gate = new NoiseGateProcessor();
    gate.configure(true, -30);
    gate.reset();

    const quiet = new Float32Array(2048).fill(0.001);
    const quietOut = gate.process(quiet, 48000);
    expect(Math.abs(quietOut[quietOut.length - 1])).toBeLessThan(0.0005);

    const loud = new Float32Array(2048).fill(0.5);
    const loudOut = gate.process(loud, 48000);
    expect(Math.abs(loudOut[loudOut.length - 1])).toBeGreaterThan(0.35);
  });
});

describe('encodeWav', () => {
  it('writes valid RIFF/WAVE 16-bit PCM header and clamped samples', () => {
    const chL = new Float32Array([0, 1.5, -1.5]);
    const chR = new Float32Array([0.5, -0.5, 0]);
    const wav = encodeWav([chL, chR], 44100);
    const view = new DataView(wav.buffer);

    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF');
    expect(String.fromCharCode(...wav.slice(8, 12))).toBe('WAVE');
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getUint32(24, true)).toBe(44100);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(3 * 2 * 2);

    // Clamped +1.5 -> 32767, -1.5 -> -32768
    expect(view.getInt16(44 + 4, true)).toBe(0x7fff);
    expect(view.getInt16(44 + 8, true)).toBe(-0x8000);
  });
});

describe('projectSerializer', () => {
  it('round-trips base64 and compressed project JSON', async () => {
    const sample = new Uint8Array([0, 1, 2, 127, 128, 255]);
    const b64 = uint8ToBase64(sample);
    const restored = new Uint8Array(base64ToArrayBuffer(b64));
    expect(Array.from(restored)).toEqual(Array.from(sample));

    const json = JSON.stringify({ version: 1, title: '口琴测试工程' });
    const compressed = await compressProjectJson(json);
    const text = await decompressProjectBytes(compressed);
    expect(text).toBe(json);
  });
});

describe('pluginSystem JSON validation', () => {
  it('round-trips valid JSON plugin with metronomePresets and tabs', () => {
    const raw = serializePluginToJson({
      id: 'community.test-pack',
      name: 'Test Pack',
      version: '1.0.0',
      author: 'Tester',
      description: 'Test',
      metronomePresets: [
        { id: 'm1', name: 'Shuffle', bpm: 80, beatsPerBar: 4, subdivision: 'swing' },
      ],
      tabs: [
        { id: 't1', title: 'Song', bpm: 90, harmonicaType: 'diatonic10', notation: '1 2 3' },
      ],
    });
    const parsed = parseJsonPlugin(raw);
    expect(parsed.id).toBe('community.test-pack');
    expect(parsed.metronomePresets).toHaveLength(1);
    expect(parsed.tabs).toHaveLength(1);
  });

  it('rejects malformed JSON and missing required fields', () => {
    expect(() => parseJsonPlugin('{bad json')).toThrow();
    expect(() => parseJsonPlugin(JSON.stringify({ name: 'No ID' }))).toThrow();
    expect(() => parseJsonPlugin(JSON.stringify({ id: 'x' }))).toThrow();
    expect(() =>
      parseJsonPlugin(
        JSON.stringify({
          id: 'bad.theme',
          name: 'Bad Theme',
          themes: [{ id: 't', name: 'T', vars: { bg: '#000' } }],
        })
      )
    ).toThrow();
  });

  it('tracks per-hole weakest pitch deviations in accuracy tracker plugin', () => {
    const tracker = createAccuracyTrackerPlugin();
    const emit = tracker.plugin.onPitchDetected!;
    for (let i = 0; i < 4; i++) {
      emit(
        {
          hole: 4,
          holeLabel: '4',
          action: 'blow',
          noteName: 'C5',
          targetMidi: 72,
          targetHz: 523.25,
          centsOffset: 2,
        },
        523.5
      );
      emit(
        {
          hole: 4,
          holeLabel: '4',
          action: 'draw',
          noteName: 'D5',
          targetMidi: 74,
          targetHz: 587.33,
          centsOffset: -20,
        },
        580
      );
    }

    const stats = tracker.getStats();
    expect(stats.totalFrames).toBe(8);
    expect(stats.accuracyPct).toBe(50);
    expect(stats.weakestHoles).toHaveLength(1);
    expect(stats.weakestHoles[0]).toMatchObject({ label: '4孔吸', avgCents: -20 });

    tracker.reset();
    expect(tracker.getStats().totalFrames).toBe(0);
    expect(tracker.getStats().weakestHoles).toHaveLength(0);
  });
});

describe('midiBytesToJianpu', () => {
  it('parses SMF MIDI bytes and converts melody notes to Jianpu', () => {
    // Minimal Format 0 MIDI: 480 PPQN, 120 BPM (500000 us/quarter), C4(60) D4(62) E4(64) quarter notes
    const smf = new Uint8Array([
      // MThd
      0x4d, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06, 0x00, 0x00, 0x00, 0x01, 0x01, 0xe0,
      // MTrk (32 bytes)
      0x4d, 0x54, 0x72, 0x6b, 0x00, 0x00, 0x00, 0x20,
      0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20, // Tempo 120 BPM
      0x00, 0x90, 0x3c, 0x64, // C4 on
      0x83, 0x60, 0x80, 0x3c, 0x00, // +480 ticks C4 off
      0x00, 0x90, 0x3e, 0x64, // D4 on
      0x83, 0x60, 0x80, 0x3e, 0x00, // +480 ticks D4 off
      0x00, 0x90, 0x40, 0x64, // E4 on
      0x83, 0x60, 0x80, 0x40, 0x00, // +480 ticks E4 off
      0x00, 0xff, 0x2f, 0x00, // End of track
    ]);

    const res = midiBytesToJianpu(smf, 'C');
    expect(res.bpm).toBe(120);
    expect(res.noteCount).toBe(3);
    expect(res.notation).toBe('1 2 3');
  });
});

describe('detectBackingKey', () => {
  it('detects G major triad and recommends G (1st pos) and C (2nd pos) harmonicas', () => {
    const sr = 22050;
    const len = sr * 2;
    const buf = new Float32Array(len);
    const freqs = [196.0, 246.94, 293.66, 392.0]; // G3, B3, D4, G4
    for (let i = 0; i < len; i++) {
      let s = 0;
      for (const f of freqs) {
        s += Math.sin((2 * Math.PI * f * i) / sr);
      }
      buf[i] = s / freqs.length;
    }

    const res = detectBackingKey(buf, sr);
    expect(res).not.toBeNull();
    expect(res!.key).toBe('G');
    expect(res!.mode).toBe('major');
    expect(res!.recommendedPos1Key).toBe('G');
    expect(res!.recommendedPos2Key).toBe('C');
  });
});

describe('PracticeScorer pitchCurve', () => {
  it('records target and actual MIDI pitch trajectory for replay chart', () => {
    const notes = parseJianpuTab('1 2', 'diatonic10', 'C', 'richter', 'solo', undefined, 0, 'C');
    const scorer = new PracticeScorer();
    scorer.reset(notes);
    scorer.recordFrame(0.2, {
      hole: 4,
      holeLabel: '4',
      action: 'blow',
      noteName: 'C5',
      targetMidi: 72,
      targetHz: 523.25,
      centsOffset: -15,
    });
    scorer.recordFrame(1.2, null);

    const report = scorer.buildReport('Test');
    expect(report.pitchCurve).toHaveLength(2);
    expect(report.pitchCurve[0].targetMidi).toBe(72);
    expect(report.pitchCurve[0].actualMidi).toBeCloseTo(71.85, 2);
    expect(report.pitchCurve[1].actualMidi).toBeNull();
  });
});

describe('parsePluginCatalogJson', () => {
  it('parses repository index.json in both array and { plugins } formats', () => {
    const json = JSON.stringify({
      plugins: [
        {
          id: 'community.blues-pack',
          name: '布鲁斯压音曲谱包',
          version: '1.0.0',
          author: 'HarpClub',
          downloadUrl: 'https://example.com/blues.harp-plugin.json',
        },
      ],
    });
    const items = parsePluginCatalogJson(json);
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe('community.blues-pack');
    expect(items[0].downloadUrl).toContain('blues.harp-plugin.json');
  });
});

describe('audioAnalysis (smart mastering & take splitting)', () => {
  it('analyzes harmonica dry signal and generates tailored mastering preset', () => {
    const sr = 22050;
    const len = sr;
    const buf = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      buf[i] = 0.25 * Math.sin((2 * Math.PI * 523.25 * i) / sr);
    }
    const res = analyzeTrackForMastering(buf, sr);
    expect(res.preset.id).toBe('smart_master_auto');
    expect(res.peakDb).toBeLessThan(0);
    expect(res.preset.compRatio).toBeGreaterThanOrEqual(2.5);
  });

  it('splits continuous recording into multiple takes separated by silence', () => {
    const sr = 16000;
    // 1.0s audio + 1.0s silence + 1.0s audio
    const buf = new Float32Array(sr * 3);
    for (let i = 0; i < sr; i++) {
      buf[i] = 0.3 * Math.sin((2 * Math.PI * 440 * i) / sr);
    }
    for (let i = sr * 2; i < sr * 3; i++) {
      buf[i] = 0.3 * Math.sin((2 * Math.PI * 523.25 * i) / sr);
    }
    const takes = detectAudioTakes(buf, sr);
    expect(takes).toHaveLength(2);
    expect(takes[0].endSec).toBeLessThan(takes[1].startSec);
  });
});

describe('earTraining', () => {
  it('builds bend focus pool, evaluates matches, and updates hole accuracy heatmap', () => {
    const pool = buildEarTrainingPool('diatonic10', 'C', 'richter', 'solo', undefined, 'bend_focus');
    expect(pool.length).toBeGreaterThan(5);
    expect(pool.every((t) => t.action === 'draw_bend' || t.action === 'blow_bend')).toBe(true);

    const q = generateEarTrainingQuestion(pool, 'phrase_2', () => 0.1);
    expect(q.targets).toHaveLength(2);

    const target = pool[0];
    const evalHit = evaluateEarTrainingMatch(target, {
      hole: target.hole,
      holeLabel: target.holeLabel,
      action: target.action,
      noteName: target.noteName,
      targetMidi: target.midi,
      targetHz: 440,
      centsOffset: -12,
    });
    expect(evalHit).toEqual({ hit: true, absCents: 12 });

    const stats = updateHoleAccuracyStats({}, target, true, 12);
    const statValues = Object.values(stats);
    expect(statValues).toHaveLength(1);
    expect(statValues[0].hits).toBe(1);
    expect(statValues[0].avgAbsCents).toBe(12);
  });
});

describe('dspPresets v0.59 acoustic IR & delay defaults', () => {
  it('defines reverbType, preDelayMs, and delay parameters on built-in presets', () => {
    expect(BUILTIN_DSP_PRESETS.bright_folk.reverbType).toBe('warm_studio');
    expect(BUILTIN_DSP_PRESETS.warm_chromatic.reverbType).toBe('concert_hall');
    expect(BUILTIN_DSP_PRESETS.chicago_blues.reverbType).toBe('vintage_amp_cab');
    expect(BUILTIN_DSP_PRESETS.chicago_blues.delayMs).toBe(95);
    expect(BUILTIN_DSP_PRESETS.chicago_blues.preDelayMs).toBe(20);
  });
});

describe('spectralNoiseReduction & loudnessNormalizer', () => {
  it('attenuates broadband background noise while preserving target tone', () => {
    const sr = 16000;
    const noise = new Float32Array(sr);
    for (let i = 0; i < sr; i++) {
      noise[i] = 0.03 * Math.sin(i * 1.73) * Math.cos(i * 0.91);
    }
    const profile = estimateNoiseProfile(noise);
    expect(profile.length).toBe(513);

    const signal = new Float32Array(sr);
    for (let i = 0; i < sr; i++) {
      // 前半段仅底噪，后半段加入 440Hz 琴声
      signal[i] = noise[i] + (i >= sr / 2 ? 0.35 * Math.sin((2 * Math.PI * 440 * i) / sr) : 0);
    }
    const denoised = applySpectralNoiseReduction(signal, profile, 16, 1.5);
    let rmsBefore = 0;
    let rmsAfter = 0;
    for (let i = 1024; i < sr / 2 - 1024; i++) {
      rmsBefore += signal[i] * signal[i];
      rmsAfter += denoised[i] * denoised[i];
    }
    expect(rmsAfter).toBeLessThan(rmsBefore * 0.3);
  });

  it('normalizes quiet audio channels toward -14 LUFS with -1dB peak ceiling', () => {
    const sr = 22050;
    const len = sr;
    const left = new Float32Array(len);
    const right = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const s = 0.05 * Math.sin((2 * Math.PI * 523.25 * i) / sr);
      left[i] = s;
      right[i] = s;
    }
    const res = normalizeAudioChannelsToLufs([left, right], sr, -14, -1.0);
    expect(res.beforeLufs).toBeLessThan(-18);
    expect(res.afterLufs).toBeGreaterThan(-16);
    expect(res.afterLufs).toBeLessThanOrEqual(-13);
    expect(res.peakDb).toBeLessThanOrEqual(-0.9);
  });

  it('normalizes toward Douyin (-16 LUFS) and Music (-12 LUFS) platform targets', () => {
    const sr = 22050;
    const makeTone = (amp: number) => {
      const ch0 = new Float32Array(sr);
      const ch1 = new Float32Array(sr);
      for (let i = 0; i < sr; i++) {
        const s = amp * Math.sin((2 * Math.PI * 523.25 * i) / sr);
        ch0[i] = s;
        ch1[i] = s;
      }
      return [ch0, ch1];
    };

    const douyin = normalizeAudioChannelsToLufs(makeTone(0.05), sr, -16, -1.0);
    expect(douyin.afterLufs).toBeGreaterThan(-17.5);
    expect(douyin.afterLufs).toBeLessThanOrEqual(-14.5);
    expect(douyin.peakDb).toBeLessThanOrEqual(-0.9);

    const music = normalizeAudioChannelsToLufs(makeTone(0.05), sr, -12, -1.0);
    expect(music.afterLufs).toBeGreaterThan(-13.5);
    expect(music.afterLufs).toBeLessThanOrEqual(-10.5);
    expect(music.peakDb).toBeLessThanOrEqual(-0.9);
  });

  it('evaluates loudness presets, self-check statuses, and export summary strings', () => {
    expect(LOUDNESS_PRESETS).toHaveLength(4);
    expect(getLoudnessPresetById('douyin').targetLufs).toBe(-16);
    expect(getLoudnessPresetById('music').targetLufs).toBe(-12);
    expect(getLoudnessPresetById('original').targetLufs).toBeNull();

    expect(evaluateLoudnessReport(-70, -80, 'bilibili').status).toBe('too_quiet');
    expect(evaluateLoudnessReport(-14, -0.1, 'bilibili').status).toBe('clipping_risk');
    expect(evaluateLoudnessReport(-28, -12, 'bilibili').status).toBe('too_quiet');
    expect(evaluateLoudnessReport(-8, -1.2, 'douyin').status).toBe('too_loud');
    expect(evaluateLoudnessReport(-15.5, -2.5, 'bilibili').status).toBe('ok');
    expect(evaluateLoudnessReport(-26, -10, 'original').status).toBe('too_quiet');
    expect(evaluateLoudnessReport(-8, -1.2, 'original').status).toBe('too_loud');
    expect(evaluateLoudnessReport(-15, -3.0, 'original').status).toBe('ok');

    expect(
      formatExportLoudnessSummary({
        presetId: 'douyin',
        targetLufs: -16,
        beforeLufs: -20.5,
        afterLufs: -16.0,
        gainDb: 4.5,
        peakDb: -1.4,
      })
    ).toContain('+4.5 dB');

    expect(
      formatExportLoudnessSummary({
        presetId: 'original',
        targetLufs: null,
        beforeLufs: -17.2,
        afterLufs: -17.2,
        gainDb: 0,
        peakDb: -2.1,
      })
    ).toContain('原始响度导出');
  });
});

describe('audioEditing (Silence, Trim, De-Clicker)', () => {
  it('silences a region smoothly and trims a region accurately', () => {
    const sr = 1000;
    const buf = new Float32Array(1000).fill(0.5);
    const silenced = silenceAudioRegion(buf, sr, 0.2, 0.5, 10);
    expect(silenced[350]).toBe(0);
    expect(silenced[50]).toBeCloseTo(0.5, 4);

    const trimmed = trimAudioRegion(buf, sr, 0.2, 0.6, 5);
    expect(trimmed.length).toBe(400);
    expect(trimmed[200]).toBeCloseTo(0.5, 4);
  });

  it('removes short isolated transient clicks while preserving sustained signal', () => {
    const sr = 16000;
    const buf = new Float32Array(sr);
    for (let i = 0; i < sr; i++) {
      buf[i] = 0.05 * Math.sin((2 * Math.PI * 220 * i) / sr);
    }
    // 注入 2 个样本宽的咔哒尖峰
    buf[4000] = 0.95;
    buf[4001] = 0.92;
    const res = removeClicksDeClicker(buf, sr, 5.0, 4);
    expect(res.clicksRemoved).toBeGreaterThanOrEqual(1);
    expect(Math.abs(res.output[4000])).toBeLessThan(0.2);
  });

  it('attenuates high-ZCR breath segments without destroying tonal notes', () => {
    const sr = 16000;
    const buf = new Float32Array(sr);
    // 前半段为模拟换气气声（中低电平 + 高过零率伪随机）
    for (let i = 0; i < sr / 2; i++) {
      buf[i] = 0.04 * (i % 2 === 0 ? 1 : -1) * Math.sin(i * 1.7);
    }
    // 后半段为 440Hz 口琴乐音
    for (let i = sr / 2; i < sr; i++) {
      buf[i] = 0.4 * Math.sin((2 * Math.PI * 440 * i) / sr);
    }
    const res = attenuateBreathSegments(buf, sr, 12);
    expect(res.breathRegions).toBeGreaterThanOrEqual(1);
    const breathRmsOut = Math.sqrt(
      res.output.slice(2000, 6000).reduce((a, v) => a + v * v, 0) / 4000
    );
    const breathRmsIn = Math.sqrt(
      buf.slice(2000, 6000).reduce((a, v) => a + v * v, 0) / 4000
    );
    expect(breathRmsOut).toBeLessThan(breathRmsIn * 0.6);
  });

  it('suppresses low-frequency air pop bursts dynamically', () => {
    const sr = 16000;
    const buf = new Float32Array(sr);
    for (let i = 0; i < sr; i++) {
      buf[i] = i < sr / 4 ? 0.45 * Math.sin((2 * Math.PI * 45 * i) / sr) : 0.2 * Math.sin((2 * Math.PI * 523 * i) / sr);
    }
    const res = suppressAirPops(buf, sr, 12);
    expect(res.popsSuppressed).toBeGreaterThanOrEqual(1);
    const popRmsOut = Math.sqrt(res.output.slice(1000, 3000).reduce((a, v) => a + v * v, 0) / 2000);
    const popRmsIn = Math.sqrt(buf.slice(1000, 3000).reduce((a, v) => a + v * v, 0) / 2000);
    expect(popRmsOut).toBeLessThan(popRmsIn * 0.7);
  });

  it('comps multiple audio slices with smooth crossfade', () => {
    const sr = 1000;
    const a = new Float32Array(500).fill(0.5);
    const b = new Float32Array(500).fill(0.5);
    const comped = compAudioSegments(
      [
        { samples: a, startSec: 0, endSec: 0.3 },
        { samples: b, startSec: 0.1, endSec: 0.4 },
      ],
      sr,
      10
    );
    expect(comped.length).toBe(590);
    expect(comped[100]).toBeCloseTo(0.5, 4);
  });
});

describe('LiveTabTranscriberSession', () => {
  it('debounces jitter, merges sustained notes, and summarizes intonation', () => {
    const session = new LiveTabTranscriberSession(0.08, 0.09);
    const noteC4 = {
      hole: 4,
      holeLabel: '4吹',
      action: 'blow' as const,
      noteName: 'C5',
      targetMidi: 72,
      targetHz: 523.25,
      centsOffset: 4,
    };
    const noteD4 = {
      hole: 4,
      holeLabel: '4吸',
      action: 'draw' as const,
      noteName: 'D5',
      targetMidi: 74,
      targetHz: 587.33,
      centsOffset: -22,
    };
    // 短暂杂音 (20ms) 后归于静音，应被过滤
    session.pushFrame(noteD4, 0.0, 'C', 'diatonic10');
    session.pushFrame(null, 0.02, 'C', 'diatonic10');
    session.pushFrame(null, 0.15, 'C', 'diatonic10');
    // 持续 C5 (0.2s - 0.55s，模拟 50ms 间隔帧)
    for (let t = 0.2; t <= 0.55; t += 0.05) {
      session.pushFrame(noteC4, t, 'C', 'diatonic10');
    }
    // 持续 D5 (0.6s - 0.9s)
    for (let t = 0.6; t <= 0.9; t += 0.05) {
      session.pushFrame(noteD4, t, 'C', 'diatonic10');
    }
    const events = session.finalize(0.95);
    expect(events).toHaveLength(2);
    expect(events[0].bdCode).toBe('+4');
    expect(events[0].jianpuToken).toBe('1');
    expect(events[1].bdCode).toBe('-4');
    expect(events[1].jianpuToken).toBe('2');

    const notation = transcribeEventsToNotation(events, 120);
    expect(notation).toContain('1');
    expect(notation).toContain('2');

    const summary = computeIntonationSummary(events);
    expect(summary.totalNotes).toBe(2);
    expect(summary.inTuneCount).toBe(1);
    expect(summary.flatCount).toBe(1);

    const lrc = transcribeEventsToLrc(events, 'C', '测试吹奏');
    expect(lrc).toContain('[00:00.20] 1 (+4)');
    expect(lrc).toContain('[00:00.60] 2 (-4)');

    const vNotes = transcribeEventsToVideoNotes(
      events,
      'diatonic10',
      'C',
      'richter',
      'solo',
      120
    );
    expect(vNotes).toHaveLength(2);
    expect(vNotes[0].startBeat).toBeCloseTo(0.4, 2);
    expect(vNotes[0].mapped?.hole).toBe(4);
  });
});

describe('projectSerializer sectionMarkers', () => {
  it('preserves backing section markers across gzip compress/decompress round-trip', async () => {
    const json = JSON.stringify({
      version: 1,
      savedAt: '2026-11-30T15:00:00Z',
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
      a4Hz: 440,
      backingTrack: null,
      backingParams: {
        volume: 0.8,
        tempoRate: 1,
        pitchSemitones: 0,
        loopEnabled: true,
        loopA: 12,
        loopB: 24,
      },
      tracks: [],
      customPresets: [],
      sectionMarkers: [{ id: 'm1', label: '副歌', startSec: 12, endSec: 24 }],
    });
    const compressed = await compressProjectJson(json);
    const restored = JSON.parse(await decompressProjectBytes(compressed));
    expect(restored.sectionMarkers).toHaveLength(1);
    expect(restored.sectionMarkers[0]).toMatchObject({
      label: '副歌',
      startSec: 12,
      endSec: 24,
    });
  });
});

import { buildChromaticScaleExercise, CHROMATIC_12_KEYS } from '../chromaticScales';

describe('chromaticScales (12-Key Chromatic Mastery)', () => {
  it('generates 12-key C major scale with zero slide notes and Db major with slide notes', () => {
    expect(CHROMATIC_12_KEYS).toHaveLength(12);
    const cMaj = buildChromaticScaleExercise({
      keyId: 'C',
      patternId: 'major',
      rangeMode: '1oct',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
    });
    expect(cMaj.totalNotes).toBe(15); // 8 up + 7 down
    expect(cMaj.slideCount).toBe(0);
    expect(cMaj.missingCount).toBe(0);

    const dbMaj = buildChromaticScaleExercise({
      keyId: 'Db',
      patternId: 'major',
      rangeMode: '1oct',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
    });
    expect(dbMaj.totalNotes).toBe(15);
    expect(dbMaj.slideCount).toBeGreaterThan(0);
    expect(dbMaj.missingCount).toBe(0);
  });

  it('generates melodic minor with distinct ascending and descending intervals', () => {
    const cMel = buildChromaticScaleExercise({
      keyId: 'C',
      patternId: 'melodic_minor',
      rangeMode: '1oct',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
    });
    expect(cMel.totalNotes).toBe(15);
    expect(cMel.missingCount).toBe(0);
    // Ascending 6th/7th (A, B) vs descending b7/b6 (Bb, Ab)
    const names = cMel.notes.map((n) => n.noteName);
    expect(names.some((n) => n.startsWith('A4') || n.startsWith('A5'))).toBe(true);
    expect(names.some((n) => n.startsWith('G#') || n.startsWith('Ab') || n.startsWith('A#') || n.startsWith('Bb'))).toBe(true);
  });
});

import { diagnoseChromaticPitch } from '../chromaticScales';

describe('chromaticScales advanced patterns & slide diagnostics', () => {
  it('generates thirds_seq, jazz_1235, and ii_v_i progressions cleanly', () => {
    const thirds = buildChromaticScaleExercise({
      keyId: 'C',
      patternId: 'thirds_seq',
      rangeMode: '1oct',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
    });
    expect(thirds.totalNotes).toBeGreaterThan(15);
    expect(thirds.missingCount).toBe(0);

    const jazz = buildChromaticScaleExercise({
      keyId: 'Eb',
      patternId: 'ii_v_i',
      rangeMode: '1oct',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
    });
    expect(jazz.totalNotes).toBe(13); // ii7(4) + V7(4) + Imaj7(5)
    expect(jazz.slideCount).toBeGreaterThan(0);
    expect(jazz.missingCount).toBe(0);
  });

  it('diagnoses missing_slide and extra_slide accurately', () => {
    const ebExercise = buildChromaticScaleExercise({
      keyId: 'Eb',
      patternId: 'major',
      rangeMode: '1oct',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
    });
    const ebRoot = ebExercise.notes[0]; // Eb4 (midi 63, usesSlide=true)
    const fNote = ebExercise.notes[1]; // F4 (midi 65, usesSlide=false)

    expect(
      diagnoseChromaticPitch(
        {
          hole: 1,
          holeLabel: '1',
          action: 'draw',
          noteName: 'D4',
          targetMidi: ebRoot.midi - 1,
          targetHz: 293.66,
          centsOffset: 0,
        },
        ebRoot
      )
    ).toBe('missing_slide');

    expect(
      diagnoseChromaticPitch(
        {
          hole: 2,
          holeLabel: '2',
          action: 'slide_draw',
          noteName: 'F#4',
          targetMidi: fNote.midi + 1,
          targetHz: 369.99,
          centsOffset: 0,
        },
        fNote
      )
    ).toBe('extra_slide');
  });
});

import { exportExerciseToJianpuText, pickChallengeKeys } from '../chromaticScales';

describe('chromaticScales export & random challenge', () => {
  it('picks 3 unique challenge keys and exports valid Jianpu bars', () => {
    const picked = pickChallengeKeys({}, 'major', 3);
    expect(picked).toHaveLength(3);
    expect(new Set(picked).size).toBe(3);

    const ex = buildChromaticScaleExercise({
      keyId: 'D',
      patternId: 'major',
      rangeMode: '1oct',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
    });
    const jianpu = exportExerciseToJianpuText(ex.notes, 'D');
    expect(jianpu).toContain('|');
    expect(jianpu.startsWith('1 2 3 4')).toBe(true);
  });
});

describe('chromaticScales jazz modes, fourths & octave leaps', () => {
  it('generates dorian, mixolydian, whole_tone, diminished, fourths_seq, and octaves_leap', () => {
    for (const patternId of [
      'dorian',
      'mixolydian',
      'whole_tone',
      'diminished',
      'fourths_seq',
      'octaves_leap',
    ] as const) {
      const res = buildChromaticScaleExercise({
        keyId: 'G',
        patternId,
        rangeMode: '1oct',
        harmonicaType: 'chromatic12',
        harpKey: 'C',
      });
      expect(res.totalNotes).toBeGreaterThanOrEqual(11);
      expect(res.missingCount).toBe(0);
    }
  });
});

describe('chromaticScales enharmonic & smooth_breath strategy', () => {
  it('provides enharmonicAlt hints on duplicate C/F notes and supports smooth_breath', () => {
    const std = buildChromaticScaleExercise({
      keyId: 'C',
      patternId: 'major',
      rangeMode: '1oct',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
      fingeringStrategy: 'standard',
    });
    const smooth = buildChromaticScaleExercise({
      keyId: 'C',
      patternId: 'major',
      rangeMode: '1oct',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
      fingeringStrategy: 'smooth_breath',
    });
    expect(std.totalNotes).toBe(smooth.totalNotes);
    // C5 (index 7, peak) or F4 has enharmonic alternatives on chromatic12
    const hasAlt = std.notes.some((n) => Boolean(n.enharmonicAlt));
    expect(hasAlt).toBe(true);
  });
});

import { CIRCLE_OF_FIFTHS_12_KEYS, CHROMATIC_ASC_12_KEYS } from '../chromaticScales';

describe('chromaticScales 12-key marathon order', () => {
  it('contains all 12 unique keys in Circle of Fifths and Chromatic orders', () => {
    expect(CIRCLE_OF_FIFTHS_12_KEYS).toHaveLength(12);
    expect(new Set(CIRCLE_OF_FIFTHS_12_KEYS).size).toBe(12);
    expect(CHROMATIC_ASC_12_KEYS).toHaveLength(12);
    expect(new Set(CHROMATIC_ASC_12_KEYS).size).toBe(12);
    expect(CIRCLE_OF_FIFTHS_12_KEYS[0]).toBe('C');
    expect(CIRCLE_OF_FIFTHS_12_KEYS[1]).toBe('G');
  });
});

import {
  getChromaticChordForStep,
  selectWeakestKeys,
  evaluateRhythmTiming,
} from '../chromaticScales';

describe('chromaticScales chord drone helper', () => {
  it('returns ii7, V7, Imaj7 chords dynamically for ii-V-I and minor/major drones', () => {
    const ii = getChromaticChordForStep('C', 'ii_v_i', 0);
    const v = getChromaticChordForStep('C', 'ii_v_i', 5);
    const i = getChromaticChordForStep('C', 'ii_v_i', 9);
    expect(ii.label).toBe('Dm7');
    expect(v.label).toBe('G7');
    expect(i.label).toBe('Cmaj7');

    const dor = getChromaticChordForStep('Eb', 'dorian', 0);
    expect(dor.label).toBe('Ebm');
    expect(dor.midis).toHaveLength(3);
  });

  it('selects weakest keys first based on bestAccuracy and pads with unpracticed keys', () => {
    const mastery = {
      'C:major': { bestAccuracy: 98, completions: 3 },
      'G:major': { bestAccuracy: 85, completions: 2 },
      'D:major': { bestAccuracy: 60, completions: 1 },
      'A:major': { bestAccuracy: 72, completions: 1 },
    };
    expect(selectWeakestKeys(mastery, 'major', 3)).toEqual(['D', 'A', 'G']);

    const sparse = {
      'C:major': { bestAccuracy: 98, completions: 2 },
    };
    const padded = selectWeakestKeys(sparse, 'major', 3);
    expect(padded).toHaveLength(3);
    expect(padded[0]).toBe('C');
  });

  it('evaluates rhythm timing within 120ms as onBeat', () => {
    expect(evaluateRhythmTiming(45)).toEqual({ onBeat: true, label: '准时 +45ms' });
    expect(evaluateRhythmTiming(120)).toEqual({ onBeat: true, label: '准时 +120ms' });
    expect(evaluateRhythmTiming(185)).toEqual({ onBeat: false, label: '拖拍 +185ms' });
  });

  it('builds sixths_seq and ii_v_i_guide exercises with matching chord progression', () => {
    const sixths = buildChromaticScaleExercise({
      keyId: 'C',
      patternId: 'sixths_seq',
      rangeMode: '1oct',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
    });
    expect(sixths.totalNotes).toBeGreaterThanOrEqual(10);
    // First pair is C4 (60) -> A4 (69), a major sixth (9 semitones)
    expect(sixths.notes[1].midi - sixths.notes[0].midi).toBe(9);

    const guide = buildChromaticScaleExercise({
      keyId: 'C',
      patternId: 'ii_v_i_guide',
      rangeMode: '1oct',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
    });
    expect(guide.totalNotes).toBe(12);
    // 7th of Dm7 (C5=72) resolves down a half-step to 3rd of G7 (B4=71)
    expect(guide.notes[3].midi).toBe(72);
    expect(guide.notes[4].midi).toBe(71);
    expect(getChromaticChordForStep('C', 'ii_v_i_guide', 4).label).toBe('G7');
  });

  it('builds slide_trill and modulation_sprint with enharmonicOptions and fingeringOverrides', () => {
    const trill = buildChromaticScaleExercise({
      keyId: 'C',
      patternId: 'slide_trill',
      rangeMode: '1oct',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
    });
    expect(trill.slideCount).toBeGreaterThan(0);
    // C4 (60) has enharmonic alternatives (e.g., 1 blow and 4 blow / 12 blow etc., or C5=72 has 4 blow and 5 blow)
    const multiOptNote = trill.notes.find((n) => n.enharmonicOptions && n.enharmonicOptions.length > 1);
    expect(multiOptNote).toBeDefined();

    if (multiOptNote && multiOptNote.enharmonicOptions) {
      const alt = multiOptNote.enharmonicOptions.find(
        (o) => o.hole !== multiOptNote.hole || o.action !== multiOptNote.action
      );
      if (alt) {
        const overridden = buildChromaticScaleExercise({
          keyId: 'C',
          patternId: 'slide_trill',
          rangeMode: '1oct',
          harmonicaType: 'chromatic12',
          harpKey: 'C',
          fingeringOverrides: {
            [multiOptNote.index]: { hole: alt.hole, action: alt.action },
          },
        });
        expect(overridden.notes[multiOptNote.index].hole).toBe(alt.hole);
        expect(overridden.notes[multiOptNote.index].action).toBe(alt.action);
      }
    }

    const mod = buildChromaticScaleExercise({
      keyId: 'C',
      patternId: 'modulation_sprint',
      rangeMode: '1oct',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
      modulationKeys: ['C', 'Eb', 'Gb', 'A'],
    });
    expect(mod.totalNotes).toBe(16);
    expect(mod.notes[0].segmentKeyId).toBe('C');
    expect(mod.notes[4].segmentKeyId).toBe('Eb');
    expect(getChromaticChordForStep('C', 'modulation_sprint', 4, mod.notes[4].segmentKeyId).label).toBe('Ebmaj7');
  });
});

import {
  buildCustomLickExercise,
  generateGuideTonePrompt,
  generateIiVGuidePair,
  parseCustomLickOffsets,
  selectStaleKeys,
} from '../chromaticScales';

describe('chromaticScales v0.49+ jazz/blues, 16-hole low_oct, custom lick & ear guide tones', () => {
  it('supports 16-hole low_oct C3 bass range and new jazz/blues patterns', () => {
    const low16 = buildChromaticScaleExercise({
      keyId: 'C',
      patternId: 'major',
      rangeMode: 'low_oct',
      harmonicaType: 'chromatic16',
      harpKey: 'C',
    });
    expect(low16.notes[0].midi).toBe(48); // C3
    expect(low16.breathReversals).toBeGreaterThanOrEqual(0);

    const blues12 = buildChromaticScaleExercise({
      keyId: 'C',
      patternId: 'blues_12bar',
      rangeMode: '1oct',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
    });
    expect(blues12.totalNotes).toBe(24);
    expect(blues12.notes[4].segmentKeyId).toBe('F');
    expect(getChromaticChordForStep('C', 'blues_12bar', 4, blues12.notes[4].segmentKeyId).label).toBe('F7');

    const bridge = buildChromaticScaleExercise({
      keyId: 'C',
      patternId: 'rhythm_bridge',
      rangeMode: '1oct',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
    });
    expect(bridge.totalNotes).toBe(16);
    expect(bridge.notes[0].segmentKeyId).toBe('E');
  });

  it('transposes custom jianpu licks across all 12 keys and generates guide tone prompts', () => {
    expect(parseCustomLickOffsets("1 b3 4 #4 '1")).toEqual([0, 3, 5, 6, 12]);
    const ebLick = buildCustomLickExercise({
      rawLick: '1 2 3 5',
      keyId: 'Eb',
      harmonicaType: 'chromatic12',
      harpKey: 'C',
    });
    expect(ebLick.totalNotes).toBe(4);
    expect(ebLick.notes[0].midi % 12).toBe(3); // Eb

    const prompt = generateGuideTonePrompt('Ab');
    expect(prompt.keyId).toBe('Ab');
    expect(['3', '7']).toContain(prompt.targetDegree);
    expect(prompt.chordMidis.length).toBe(4);

    const stale = selectStaleKeys(
      {
        'C:major': { completions: 2, lastPracticedAt: 1000 },
        'G:major': { completions: 1, lastPracticedAt: 5000 },
        'F:major': { completions: 1, lastPracticedAt: 200 },
      },
      'major',
      3
    );
    expect(stale).toEqual(['F', 'C', 'G']);

    const pair = generateIiVGuidePair(['C']);
    expect(pair[0].chordLabel).toBe('Dm7');
    expect(pair[0].targetDegree).toBe('7');
    expect(pair[1].chordLabel).toBe('G7');
    expect(pair[1].targetDegree).toBe('3');
  });
});

import { getDefaultBeatPattern } from '../../audio/Metronome';
import {
  BLUES_12_BAR_CHORDS,
  DEFAULT_METRONOME_PREFS,
  DEFAULT_SECTION_MAP,
  PRACTICE_ROUTINES,
  computeBeatTimingOffsetMs,
  estimateBpmFromPcm,
  getBluesBarChord,
  incrementTodayMetroBars,
  loadMetronomePrefs,
  loadTodayMetroStats,
  resolveSectionAtBar,
} from '../metronomePresets';

describe('metronomePresets & compound time helpers', () => {
  it('computes 12-bar blues chord cycle and 9/8 default accent pattern', () => {
    expect(BLUES_12_BAR_CHORDS.length).toBe(12);
    expect(getBluesBarChord(1)).toEqual({ barInCycle: 1, chord: 'I' });
    expect(getBluesBarChord(5)).toEqual({ barInCycle: 5, chord: 'IV' });
    expect(getBluesBarChord(9)).toEqual({ barInCycle: 9, chord: 'V' });
    expect(getBluesBarChord(13)).toEqual({ barInCycle: 1, chord: 'I' });

    const pat9 = getDefaultBeatPattern(9);
    expect(pat9.length).toBe(9);
    expect(pat9[0]).toBe('accent');
    expect(pat9[3]).toBe('secondary');
    expect(pat9[6]).toBe('secondary');

    const prefs = loadMetronomePrefs();
    expect(prefs.bpm).toBe(DEFAULT_METRONOME_PREFS.bpm);
    expect(prefs.swingRatio).toBeCloseTo(0.667, 2);
  });

  it('computes signed beat timing offset and estimates BPM from click train', () => {
    // 100 BPM => 600ms per beat
    expect(computeBeatTimingOffsetMs(1020, 1000, 600)).toBe(20);
    expect(computeBeatTimingOffsetMs(1585, 1000, 600)).toBe(-15);
    expect(PRACTICE_ROUTINES.length).toBeGreaterThanOrEqual(3);

    // 120 BPM click train at 8000 Hz for 6 seconds (every 0.5s = 4000 samples)
    const sr = 8000;
    const pcm = new Float32Array(sr * 6);
    for (let beat = 0; beat < 12; beat++) {
      const start = beat * (sr / 2);
      for (let k = 0; k < 200; k++) {
        pcm[start + k] = Math.exp(-k / 40);
      }
    }
    const detected = estimateBpmFromPcm(pcm, sr);
    expect(detected).not.toBeNull();
    expect(Math.abs((detected ?? 0) - 120)).toBeLessThanOrEqual(2);

    const s1 = resolveSectionAtBar(1, DEFAULT_SECTION_MAP);
    expect(s1?.index).toBe(0);
    expect(s1?.barInSection).toBe(1);
    const s5 = resolveSectionAtBar(5, DEFAULT_SECTION_MAP);
    expect(s5?.index).toBe(1);
    expect(s5?.barInSection).toBe(1);
    const s9 = resolveSectionAtBar(9, DEFAULT_SECTION_MAP);
    expect(s9?.index).toBe(0);

    const before = loadTodayMetroStats().bars;
    const after = incrementTodayMetroBars().bars;
    expect(after).toBe(before + 1);
  });

  it('detects key from live pitch-class chroma histogram', () => {
    // G major scale pitch classes: G(7), A(9), B(11), C(0), D(2), E(4), F#(6)
    const gMajorChroma = [3, 0, 4, 0, 2, 0, 2, 8, 0, 3, 0, 4];
    const detected = detectKeyFromChroma(gMajorChroma);
    expect(detected).not.toBeNull();
    expect(detected?.key).toBe('G');
    expect(detected?.mode).toBe('major');
    expect(detected?.songKeyIndex).toBe(7);
    expect(detectKeyFromChroma(new Array(12).fill(0))).toBeNull();
  });

  it('computes practice streak and builds weekly practice report', () => {
    const history = [
      { date: '2026-12-01', totalFrames: 100, inTuneFrames: 70, accuracyPct: 70 },
      { date: '2026-12-02', totalFrames: 200, inTuneFrames: 160, accuracyPct: 80 },
      { date: '2026-12-03', totalFrames: 150, inTuneFrames: 120, accuracyPct: 80 },
      { date: '2026-12-07', totalFrames: 120, inTuneFrames: 90, accuracyPct: 75 },
      { date: '2026-12-08', totalFrames: 180, inTuneFrames: 162, accuracyPct: 90 },
    ];
    // On 2026-12-09 (not yet practiced today), streak from 12-07..12-08 = 2, longest = 3
    const streak = computePracticeStreak(history, '2026-12-09');
    expect(streak.practicedToday).toBe(false);
    expect(streak.currentStreak).toBe(2);
    expect(streak.longestStreak).toBe(3);

    const report = buildWeeklyPracticeReport({
      history,
      todayFrames: 150,
      dailyGoalFrames: 300,
      pbMap: {
        song1: { bestScore: 92, bestGrade: 'S', playCount: 4, lastScores: [85, 92] },
      },
      todayMetroBars: 24,
      detectedKeys: [{ label: 'G 大调', count: 5 }],
      todayKey: '2026-12-09',
    });
    expect(report.activeDays).toBe(3); // 12-03..12-09 includes 12-03, 12-07, 12-08
    expect(report.weeklyFrames).toBe(450);
    expect(report.weeklyAccuracyPct).toBe(83);
    expect(report.todayGoalPct).toBe(50);
    expect(report.followAlongSongs).toBe(1);
    expect(report.todayMetroBars).toBe(24);
    expect(report.topDetectedKeys[0]?.label).toBe('G 大调');
  });

  it('migrates legacy unversioned .harpproj payloads and rejects future schema', () => {
    const legacy = {
      harmonicaType: 'diatonic',
      harmonicaKey: 'G',
      a4Hz: 999,
      tracks: [
        { id: 't1', name: 'Lead', wavBase64: 'AAAA', durationSec: 2.5 },
        { id: 'bad', name: 'Empty' },
      ],
    };
    const res = migrateProjectData(legacy);
    expect(res.project.version).toBe(CURRENT_PROJECT_SCHEMA_VERSION);
    expect(res.project.harmonicaType).toBe('diatonic10');
    expect(res.project.a4Hz).toBe(465);
    expect(res.project.backingParams.volume).toBe(0.8);
    expect(res.project.tracks).toHaveLength(1);
    expect(res.warnings.length).toBeGreaterThanOrEqual(2);

    expect(() => migrateProjectData({ version: 99 })).toThrow(/newer schema/i);
  });

  it('backs up corrupted localStorage JSON keys and clamps numeric prefs', () => {
    const map = new Map<string, string>([
      ['harpstudio_custom_presets', '{broken-json'],
      ['harpstudio_a4_hz', '900'],
      ['harpstudio_daily_goal_frames_v1', '600'],
    ]);
    const mockStorage = {
      get length() {
        return map.size;
      },
      clear: () => map.clear(),
      key: (i: number) => Array.from(map.keys())[i] ?? null,
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
      removeItem: (k: string) => {
        map.delete(k);
      },
    } as Storage;

    const report = runSettingsMigrations(mockStorage);
    expect(report.currentVersion).toBe(SETTINGS_SCHEMA_VERSION);
    expect(report.repairedKeys).toContain('harpstudio_custom_presets');
    expect(report.repairedKeys).toContain('harpstudio_a4_hz');
    expect(map.get('harpstudio_custom_presets')).toBeUndefined();
    expect(map.get('harpstudio_custom_presets__corrupt_backup')).toBe('{broken-json');
    expect(map.get('harpstudio_a4_hz')).toBe('440');
    expect(map.get('harpstudio_daily_goal_frames_v1')).toBe('600');
  });

  it('records diagnostic events and builds bundle cleanly', async () => {
    recordDiagnosticEvent('WARN', 'unit-test', 'sample warning');
    const bundle = await buildDiagnosticsBundle({ audioBackend: 'webaudio', micActive: false });
    expect(bundle.runtime).toBe('web');
    expect(bundle.audioContext.audioBackend).toBe('webaudio');
    expect(bundle.frontendEvents.some((e) => e.source === 'unit-test')).toBe(true);
  });

  it('returns unsupported safely when checking updates outside Tauri runtime', async () => {
    const res = await checkForAppUpdate();
    expect(res.supported).toBe(false);
    expect(res.available).toBe(false);
  });

  it('formats raw updater errors into friendly localized messages', () => {
    expect(
      formatFriendlyUpdateError('Could not fetch a valid release JSON from the remote', 'zh')
    ).toContain('暂时无法连接到更新服务器');
    expect(
      formatFriendlyUpdateError('Could not fetch a valid release JSON from the remote', 'en')
    ).toContain('Unable to reach the update server');
    expect(formatFriendlyUpdateError('minisign signature verification failed', 'zh')).toContain(
      '更新包安全校验未通过'
    );
    expect(formatFriendlyUpdateError('permission denied on target', 'zh')).toContain('权限');
    expect(formatFriendlyUpdateError('unexpected error 999', 'zh')).toContain('检查更新失败');
  });

  it('selects weakest holes and generates a playable Follow-Along drill', () => {
    const stats = [
      { key: '4_blow', label: '4孔吹', frames: 20, avgCents: 2, avgAbsCents: 4, inTunePct: 92 },
      { key: '3_draw_bend', label: '3孔压音', frames: 18, avgCents: -24, avgAbsCents: 25, inTunePct: 45 },
      { key: '2_draw', label: '2孔吸', frames: 16, avgCents: -15, avgAbsCents: 16, inTunePct: 68 },
    ];
    const weakest = selectWeakestHoleStats(stats, 2);
    expect(weakest.map((w) => w.key)).toEqual(['3_draw_bend', '2_draw']);

    const plan = buildWeakHoleDrillPlan({
      holeStats: stats,
      harmonicaType: 'diatonic10',
      harpKey: 'C',
    });
    expect(plan).not.toBeNull();
    expect(plan?.weakLabels).toEqual(['3孔压音', '2孔吸']);
    expect(plan?.notation).toContain('|');
    expect(plan?.songKey).toBe('C');
    expect(buildWeakHoleDrillPlan({ holeStats: [], harmonicaType: 'diatonic10', harpKey: 'C' })).toBeNull();
  });

  it('imports ABC and MusicXML scores into playable Jianpu notation', () => {
    const abc = [
      'X:1',
      'T:Twinkle ABC',
      'M:4/4',
      'L:1/4',
      'Q:1/4=84',
      'K:G',
      'G G d d | e e d2 |',
    ].join('\n');
    const abcRes = abcToJianpu(abc);
    expect(abcRes.title).toBe('Twinkle ABC');
    expect(abcRes.songKey).toBe('G');
    expect(abcRes.bpm).toBe(84);
    expect(abcRes.noteCount).toBe(7);
    expect(abcRes.notation).toContain('|');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <score-partwise version="3.1">
        <work><work-title>Ode XML</work-title></work>
        <part id="P1">
          <measure number="1">
            <attributes><divisions>2</divisions><key><fifths>0</fifths></key></attributes>
            <sound tempo="96"/>
            <note><pitch><step>E</step><octave>5</octave></pitch><duration>2</duration></note>
            <note><pitch><step>F</step><octave>5</octave></pitch><duration>2</duration></note>
            <note><pitch><step>G</step><octave>5</octave></pitch><duration>4</duration></note>
          </measure>
        </part>
      </score-partwise>`;
    const xmlRes = musicXmlToJianpu(xml);
    expect(xmlRes.title).toBe('Ode XML');
    expect(xmlRes.songKey).toBe('C');
    expect(xmlRes.bpm).toBe(96);
    expect(xmlRes.noteCount).toBe(3);
    expect(xmlRes.notation).toBe('3 4 5(2)');
  });

  it('provides a complete 30-day graded curriculum across 3 tiers', () => {
    expect(GRADED_30_DAY_CURRICULUM).toHaveLength(30);
    expect(GRADED_30_DAY_CURRICULUM.filter((d) => d.tier === 'beginner')).toHaveLength(10);
    expect(GRADED_30_DAY_CURRICULUM.filter((d) => d.tier === 'intermediate')).toHaveLength(10);
    expect(GRADED_30_DAY_CURRICULUM.filter((d) => d.tier === 'advanced')).toHaveLength(10);
  });

  it('resolves video dimensions, MP4/WebM container negotiation, suffixes, and summaries', () => {
    expect(resolveVideoDimensions('720p')).toEqual({
      width: 1280,
      height: 720,
      videoBitsPerSecond: 3_500_000,
    });
    expect(resolveVideoDimensions('1080p')).toEqual({
      width: 1920,
      height: 1080,
      videoBitsPerSecond: 7_000_000,
    });

    const mp4Hit = pickVideoMimeAndExtension('auto_mp4', (m) => m.startsWith('video/mp4'));
    expect(mp4Hit.extension).toBe('mp4');
    expect(mp4Hit.usedFallback).toBe(false);

    const mp4Fallback = pickVideoMimeAndExtension('auto_mp4', (m) => m === 'video/webm;codecs=vp9,opus');
    expect(mp4Fallback.extension).toBe('webm');
    expect(mp4Fallback.mimeType).toBe('video/webm;codecs=vp9,opus');
    expect(mp4Fallback.usedFallback).toBe(true);

    const explicitWebm = pickVideoMimeAndExtension('webm', (m) => m.startsWith('video/webm'));
    expect(explicitWebm.extension).toBe('webm');
    expect(explicitWebm.usedFallback).toBe(false);

    expect(
      getVideoExportFileSuffix({
        ...DEFAULT_VIDEO_EXPORT_CONFIG,
        layoutMode: 'overlay_green',
        resolution: '1080p',
      })
    ).toBe('_OverlayGreen_1080p');
    expect(
      getVideoExportFileSuffix({
        ...DEFAULT_VIDEO_EXPORT_CONFIG,
        layoutMode: 'overlay_black',
        resolution: '720p',
      })
    ).toBe('_OverlayBlack_720p');
    expect(
      formatVideoConfigSummary({
        ...DEFAULT_VIDEO_EXPORT_CONFIG,
        layoutMode: 'overlay_green',
        resolution: '1080p',
        containerPref: 'webm',
      })
    ).toBe('绿幕叠加 · 1080p · WebM');
  });

  it('attenuates centered vocal band while preserving bass and stereo side signals in Mid-Side vocal cut', () => {
    const sr = 22050;
    const len = sr; // 1 second
    const rms = (arr: Float32Array, start = 2000) => {
      let s = 0;
      for (let i = start; i < arr.length; i++) s += arr[i] * arr[i];
      return Math.sqrt(s / (arr.length - start));
    };

    // 1. Centered 1kHz vocal signal (L === R)
    const vocalL = new Float32Array(len);
    const vocalR = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const v = 0.5 * Math.sin((2 * Math.PI * 1000 * i) / sr);
      vocalL[i] = v;
      vocalR[i] = v;
    }
    const offRes = applyMidSideVocalCut(vocalL, vocalR, sr, { strength: 0 });
    expect(rms(offRes.left)).toBeCloseTo(rms(vocalL), 4);

    const cutVocal = applyMidSideVocalCut(vocalL, vocalR, sr, { strength: 1.0 });
    expect(rms(cutVocal.left)).toBeLessThan(rms(vocalL) * 0.25);

    // 2. Centered 80Hz bass/kick signal (L === R) should remain largely intact
    const bassL = new Float32Array(len);
    const bassR = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const v = 0.5 * Math.sin((2 * Math.PI * 80 * i) / sr);
      bassL[i] = v;
      bassR[i] = v;
    }
    const cutBass = applyMidSideVocalCut(bassL, bassR, sr, { strength: 1.0 });
    expect(rms(cutBass.left)).toBeGreaterThan(rms(bassL) * 0.65);

    // 3. Stereo side signal (L === -R at 1kHz) must be preserved
    const sideL = new Float32Array(len);
    const sideR = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const v = 0.4 * Math.sin((2 * Math.PI * 1000 * i) / sr);
      sideL[i] = v;
      sideR[i] = -v;
    }
    const cutSide = applyMidSideVocalCut(sideL, sideR, sr, { strength: 1.0 });
    expect(rms(cutSide.left)).toBeCloseTo(rms(sideL), 4);
    expect(rms(cutSide.right)).toBeCloseTo(rms(sideR), 4);
  });

  it('tracks undo/redo history capped at maxSteps and manages BackingProcessor state', () => {
    const history = new TrackUndoHistory<{ id: string; peaks: number[] }>(2);
    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(false);

    history.push([{ id: 't1', peaks: [0.1] }]);
    history.push([{ id: 't2', peaks: [0.2] }]);
    history.push([{ id: 't3', peaks: [0.3] }]); // caps at 2 snapshots (t2, t3)
    expect(history.canUndo()).toBe(true);

    const prev1 = history.undo([{ id: 'cur', peaks: [0.4] }]);
    expect(prev1?.[0].id).toBe('t3');
    expect(history.canRedo()).toBe(true);

    const prev2 = history.undo([{ id: 't3', peaks: [0.3] }]);
    expect(prev2?.[0].id).toBe('t2');
    expect(history.canUndo()).toBe(false);

    const redone = history.redo([{ id: 't2', peaks: [0.2] }]);
    expect(redone?.[0].id).toBe('t3');

    history.push([{ id: 't4', peaks: [0.5] }]);
    expect(history.canRedo()).toBe(false);

    const bp = new BackingProcessor();
    expect(bp.getRawBuffer()).toBeNull();
    expect(bp.isStereo()).toBe(false);
    expect(bp.setVocalCut(0.65)).toBe(true);
    expect(bp.setVocalCut(0.65)).toBe(false);
    expect(bp.getVocalCut()).toBe(0.65);

    expect(needsBackingPitchTempo(1.0, 0)).toBe(false);
    expect(needsBackingPitchTempo(0.75, 0)).toBe(true);
    expect(needsBackingPitchTempo(1.0, 3)).toBe(true);

    bp.setHqEnabled(false);
    expect(bp.isHqEnabled()).toBe(false);
    expect(bp.getStatus()).toBe('realtime');
    bp.setHqEnabled(true);
    expect(bp.isHqEnabled()).toBe(true);
    expect(bp.getStatus()).toBe('idle');
    bp.setHqEnabled(false);
  });

  it('generates normalized, stereo-decorrelated acoustic IRs and clamps custom IRs to 6s', () => {
    const spaces = [
      'warm_studio',
      'concert_hall',
      'intimate_club',
      'vintage_amp_cab',
      'plate',
      'hall',
      'spring',
    ] as const;

    for (const space of spaces) {
      const { left, right } = generateAcousticIrChannels(24000, 1.5, space);
      expect(left.length).toBeGreaterThan(1000);
      expect(right.length).toBe(left.length);
      let diff = 0;
      for (let i = 0; i < left.length; i++) {
        expect(Number.isFinite(left[i])).toBe(true);
        expect(Number.isFinite(right[i])).toBe(true);
        diff += Math.abs(left[i] - right[i]);
      }
      expect(diff).toBeGreaterThan(0.1);
    }

    const longRaw = new Float32Array(24000 * 8).fill(0.5);
    longRaw[10] = Number.NaN;
    const norm = normalizeIrChannels([longRaw], 24000, 0.08);
    expect(norm[0].length).toBe(24000 * 6);
    expect(Number.isFinite(norm[0][10])).toBe(true);
  });

  it('ducks backing 2.15kHz mid-band during harp phrases while preserving 80Hz bass', () => {
    const sr = 24000;
    const len = sr; // 1s
    const rms = (arr: Float32Array, start = 4000) => {
      let s = 0;
      for (let i = start; i < arr.length; i++) s += arr[i] * arr[i];
      return Math.sqrt(s / (arr.length - start));
    };

    const backingMid = new Float32Array(len);
    const backingBass = new Float32Array(len);
    const harpTone = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      backingMid[i] = 0.5 * Math.sin((2 * Math.PI * 2150 * i) / sr);
      backingBass[i] = 0.5 * Math.sin((2 * Math.PI * 80 * i) / sr);
      harpTone[i] = 0.4 * Math.sin((2 * Math.PI * 523.25 * i) / sr);
    }

    const guide = buildHarpSidechainGuide(
      [{ samples: harpTone, sampleRate: sr, offsetMs: 0, volume: 1.0 }],
      len,
      sr
    );
    const offOut = applyHarpPocketToBacking([backingMid], guide, sr, 'off');
    expect(rms(offOut[0])).toBeCloseTo(rms(backingMid), 5);

    const gentleOut = applyHarpPocketToBacking([backingMid], guide, sr, 'gentle');
    const soloOut = applyHarpPocketToBacking([backingMid], guide, sr, 'solo');
    expect(rms(gentleOut[0])).toBeLessThan(rms(backingMid) * 0.85);
    expect(rms(soloOut[0])).toBeLessThan(rms(gentleOut[0]));

    const soloBass = applyHarpPocketToBacking([backingBass], guide, sr, 'solo');
    expect(rms(soloBass[0])).toBeGreaterThan(rms(backingBass) * 0.75);
  });

  it('extracts BPM, firstBeatSec, and beat/bar grid from synthetic 120 BPM pulse track and snaps loop points', () => {
    const sr = 22050;
    const durSec = 8;
    const samples = new Float32Array(sr * durSec);
    const firstOffsetSec = 0.15;
    const beatPeriodSec = 0.5; // 120 BPM

    for (let t = firstOffsetSec; t < durSec - 0.1; t += beatPeriodSec) {
      const startIdx = Math.floor(t * sr);
      const kickLen = Math.floor(0.08 * sr);
      for (let i = 0; i < kickLen && startIdx + i < samples.length; i++) {
        const env = Math.exp((-i / sr) * 45);
        samples[startIdx + i] += 0.85 * Math.sin((2 * Math.PI * 75 * i) / sr) * env;
      }
    }

    const grid = analyzeBackingBeatGrid(samples, sr, durSec, 4);
    expect(grid).not.toBeNull();
    expect(Math.abs(grid!.bpm - 120)).toBeLessThan(2);
    expect(Math.abs(grid!.firstBeatSec - firstOffsetSec)).toBeLessThan(0.03);
    expect(grid!.beatTimesSec.length).toBeGreaterThanOrEqual(14);
    expect(grid!.barTimesSec.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < grid!.beatTimesSec.length; i++) {
      expect(grid!.beatTimesSec[i]).toBeGreaterThan(grid!.beatTimesSec[i - 1]);
    }

    const snapped = snapTimeToBeatGrid(grid!.beatTimesSec[2] + 0.04, grid);
    expect(snapped).toBe(grid!.beatTimesSec[2]);
    expect(snapTimeToBeatGrid(1.23, null)).toBe(1.23);
  });
});
