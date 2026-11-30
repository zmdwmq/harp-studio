import { describe, expect, it } from 'vitest';
import { NoiseGateProcessor } from '../noiseGate';
import { encodeWav } from '../wavEncoder';
import {
  base64ToArrayBuffer,
  compressProjectJson,
  decompressProjectBytes,
  uint8ToBase64,
} from '../projectSerializer';
import {
  createAccuracyTrackerPlugin,
  parseJsonPlugin,
  serializePluginToJson,
} from '../pluginSystem';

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
