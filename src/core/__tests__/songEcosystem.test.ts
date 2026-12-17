import { describe, expect, it } from 'vitest';
import {
  buildHarpPack,
  compressHarpPack,
  decompressHarpPack,
  parseAndValidateHarpPack,
} from '../harpPack';
import { midiBytesToJianpu } from '../midiParser';
import { musicXmlToJianpu } from '../scoreImporter';
import { fitMidiNotesToHarmonicaRange } from '../scoreRangeFit';
import { auditBuiltInSongCatalog } from '../songCatalogAudit';

function makeValidSmfBytes(midiNotes: number[]): Uint8Array {
  const events: number[] = [];
  for (const m of midiNotes) {
    events.push(0x00, 0x90, m & 0x7f, 0x64);
    events.push(0x83, 0x60, 0x80, m & 0x7f, 0x00); // 480 ticks = 1 quarter note
  }
  events.push(0x00, 0xff, 0x2f, 0x00);

  const trackLen = events.length;
  const header = [
    0x4d, 0x54, 0x68, 0x64, // MThd
    0x00, 0x00, 0x00, 0x06,
    0x00, 0x00, // format 0
    0x00, 0x01, // 1 track
    0x01, 0xe0, // 480 ticks/quarter
    0x4d, 0x54, 0x72, 0x6b, // MTrk
    (trackLen >> 24) & 0xff,
    (trackLen >> 16) & 0xff,
    (trackLen >> 8) & 0xff,
    trackLen & 0xff,
  ];
  return new Uint8Array([...header, ...events]);
}

describe('M56 song ecosystem', () => {
  it('audits all built-in songs with complete license attribution and valid notation', () => {
    const report = auditBuiltInSongCatalog();
    expect(report.totalSongs).toBeGreaterThanOrEqual(42);
    expect(report.auditedSongs).toBe(report.totalSongs);
    expect(report.issues).toEqual([]);
  });

  it('rejects malformed, unsupported, or corrupted .harppack imports safely', async () => {
    expect(() => parseAndValidateHarpPack(null)).toThrow();
    expect(() => parseAndValidateHarpPack({ format: 'other', version: 1 })).toThrow();
    expect(() =>
      parseAndValidateHarpPack({ format: 'harppack', version: 99, harmonicaType: 'diatonic10' }),
    ).toThrow();
    expect(() =>
      parseAndValidateHarpPack({ format: 'harppack', version: 1, harmonicaType: 'kazoo' }),
    ).toThrow(/不支持的口琴类型/);
    expect(() =>
      parseAndValidateHarpPack({
        format: 'harppack',
        version: 1,
        harmonicaType: 'diatonic10',
        harmonicaKey: 'Z#',
      }),
    ).toThrow(/不支持的口琴调性/);
    expect(() =>
      parseAndValidateHarpPack({
        format: 'harppack',
        version: 1,
        harmonicaType: 'diatonic10',
        harmonicaKey: 'C',
        linkedScore: { title: 'bad', bpm: 90, key: 'C', notation: '| | |' },
      }),
    ).toThrow(/有效可吹奏音符/);
    expect(() =>
      parseAndValidateHarpPack({
        format: 'harppack',
        version: 1,
        harmonicaType: 'diatonic10',
        harmonicaKey: 'C',
        backingTrack: { name: 'bad.wav', wavBase64: 'bm90LWEtd2F2LWZpbGU=' },
      }),
    ).toThrow(/WAV 音频头已损坏/);

    await expect(decompressHarpPack(new Uint8Array())).rejects.toThrow(/空文件/);

    const validPack = buildHarpPack({
      title: 'Test Pack',
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
      bpm: 96,
      linkedScore: {
        title: 'Twinkle',
        bpm: 96,
        key: 'C',
        notation: '1 1 5 5 | 6 6 5(2)',
      },
    });
    const compressed = await compressHarpPack(validPack);
    const restored = await decompressHarpPack(compressed);
    expect(restored.pack.title).toBe('Test Pack');
    expect(restored.pack.linkedScore?.notation).toContain('1 1 5 5');
  });

  it('auto-transposes out-of-range MIDI and MusicXML notes into comfortable harmonica range', () => {
    const lowFit = fitMidiNotesToHarmonicaRange([36, 38, 40, 43], 'diatonic10', 'C');
    expect(lowFit.shiftOctaves).toBe(2);
    expect(lowFit.coveragePct).toBe(100);

    const smfLow = makeValidSmfBytes([36, 38, 40, 43]); // C2 D2 E2 G2 -> C4 D4 E4 G4
    const midiRes = midiBytesToJianpu(smfLow, 'C', 'diatonic10');
    expect(midiRes.autoTransposedOctaves).toBe(2);
    expect(midiRes.rangeCoveragePct).toBe(100);
    expect(midiRes.notation).toBe('1 2 3 5');

    const highXml = `<?xml version="1.0"?>
      <score-partwise>
        <work><work-title>High Melody</work-title></work>
        <part id="P1">
          <measure number="1">
            <attributes><divisions>1</divisions><key><fifths>0</fifths></key></attributes>
            <note><pitch><step>C</step><octave>7</octave></pitch><duration>1</duration></note>
            <note><pitch><step>D</step><octave>7</octave></pitch><duration>1</duration></note>
            <note><pitch><step>E</step><octave>7</octave></pitch><duration>1</duration></note>
            <note><pitch><step>G</step><octave>7</octave></pitch><duration>1</duration></note>
          </measure>
        </part>
      </score-partwise>`;
    const xmlRes = musicXmlToJianpu(highXml, 'diatonic10');
    expect(xmlRes.autoTransposedOctaves).toBeLessThan(0);
    expect(xmlRes.rangeCoveragePct).toBe(100);
  });
});
