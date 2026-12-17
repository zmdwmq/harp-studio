import { describe, expect, it } from 'vitest';
import { midiBytesToJianpu } from '../midiParser';
import { tabNotesToMidiBytes, tabNotesToMusicXml } from '../scoreExporter';
import { parseJianpuTab } from '../tabParser';

describe('scoreExporter (MIDI & MusicXML)', () => {
  it('encodes valid SMF Format 0 MIDI bytes and round-trips through midiBytesToJianpu', () => {
    const notes = parseJianpuTab('1 2 3 5 | 5(2) 0 1(1.5) 2(0.5)', 'diatonic10', 'C');
    const bytes = tabNotesToMidiBytes(notes, {
      title: 'Test Melody',
      bpm: 100,
      songKey: 'C',
    });

    // Check MThd and MTrk magic headers
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe('MThd');
    expect(String.fromCharCode(...bytes.slice(14, 18))).toBe('MTrk');

    const parsed = midiBytesToJianpu(bytes, 'C');
    expect(parsed.noteCount).toBe(7); // 7 non-rest notes
    expect(parsed.bpm).toBe(100);
    expect(parsed.notation.length).toBeGreaterThan(0);
  });

  it('generates valid MusicXML 3.1 with measures, key fifths, dots, lyrics, chords, and XML escaping', () => {
    const notes = parseJianpuTab('1 3(1.5) 2(0.5) 0', 'diatonic10', 'G');
    notes[0].lyric = '哈&哈';
    notes[0].chord = 'G7';

    const xml = tabNotesToMusicXml(notes, {
      title: 'Ode <Test> & Joy',
      bpm: 96,
      songKey: 'G',
      includeLyrics: true,
      includeChords: true,
      includeHoleLabels: true,
    });

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<score-partwise version="3.1">');
    expect(xml).toContain('<work-title>Ode &lt;Test&gt; &amp; Joy</work-title>');
    expect(xml).toContain('<fifths>1</fifths>');
    expect(xml).toContain('<sound tempo="96"/>');
    expect(xml).toContain('<dot/>');
    expect(xml).toContain('<rest/>');
    expect(xml).toContain('<text>哈&amp;哈</text>');
    expect(xml).toContain('<root-step>G</root-step>');
    expect(xml).toContain('<kind>dominant</kind>');
    expect(xml).toContain('<words>4+</words>');
  });
});
