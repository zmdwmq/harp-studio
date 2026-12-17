import { HarmonicaKey } from './harmonicaMap';
import { TabNoteEvent } from './tabParser';
import {
  formatHoleNotation,
  groupNotesByMeasure,
  inferBeatsPerMeasure,
} from './tabSheetExporter';

const TPQN = 480;

export interface ScoreExportOptions {
  title?: string;
  bpm?: number;
  songKey?: HarmonicaKey;
  includeLyrics?: boolean;
  includeChords?: boolean;
  includeHoleLabels?: boolean;
}

function encodeVlq(value: number): number[] {
  let v = Math.max(0, Math.floor(value));
  const bytes: number[] = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

function writeUint32BE(out: number[], val: number): void {
  out.push((val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff);
}

function writeUint16BE(out: number[], val: number): void {
  out.push((val >>> 8) & 0xff, val & 0xff);
}

/**
 * 将 TabNoteEvent[] 编码为标准 MIDI 文件字节流（SMF Format 0, 480 TPQN）。
 */
export function tabNotesToMidiBytes(
  notes: TabNoteEvent[],
  options: ScoreExportOptions = {}
): Uint8Array {
  const bpm = Math.max(30, Math.min(240, Math.round(options.bpm ?? 92)));
  const beatsPerBar = Math.max(1, Math.min(12, inferBeatsPerMeasure(notes)));
  const title = (options.title || 'HarpStudio Score').trim();
  const encoder = new TextEncoder();

  const trackBytes: number[] = [];

  // Track Name (FF 03)
  const titleBytes = Array.from(encoder.encode(title)).slice(0, 120);
  trackBytes.push(0x00, 0xff, 0x03, ...encodeVlq(titleBytes.length), ...titleBytes);

  // Set Tempo (FF 51 03 tt tt tt)
  const usPerQuarter = Math.round(60_000_000 / bpm);
  trackBytes.push(
    0x00,
    0xff,
    0x51,
    0x03,
    (usPerQuarter >>> 16) & 0xff,
    (usPerQuarter >>> 8) & 0xff,
    usPerQuarter & 0xff
  );

  // Time Signature (FF 58 04 nn dd cc bb), dd=2 -> 2^2 = 4 (quarter note)
  trackBytes.push(0x00, 0xff, 0x58, 0x04, beatsPerBar, 0x02, 24, 8);

  // Program Change: Channel 0 -> 22 (Harmonica, 0-based = 22)
  trackBytes.push(0x00, 0xc0, 22);

  interface MidiScheduledEvent {
    tick: number;
    order: number; // 0 = noteOff, 1 = noteOn
    bytes: number[];
  }

  const events: MidiScheduledEvent[] = [];
  for (const n of notes) {
    if (n.isRest) continue;
    const midi = Math.max(0, Math.min(127, Math.round(n.targetMidi)));
    const startTick = Math.max(0, Math.round(n.startBeat * TPQN));
    const durTicks = Math.max(24, Math.round(n.durationBeats * TPQN));
    events.push({ tick: startTick, order: 1, bytes: [0x90, midi, 96] });
    events.push({ tick: startTick + durTicks, order: 0, bytes: [0x80, midi, 0] });
  }

  events.sort((a, b) => (a.tick !== b.tick ? a.tick - b.tick : a.order - b.order));

  let prevTick = 0;
  for (const ev of events) {
    const delta = Math.max(0, ev.tick - prevTick);
    prevTick = ev.tick;
    trackBytes.push(...encodeVlq(delta), ...ev.bytes);
  }

  // End of Track (FF 2F 00)
  trackBytes.push(0x00, 0xff, 0x2f, 0x00);

  const fileBytes: number[] = [];
  // MThd
  fileBytes.push(0x4d, 0x54, 0x68, 0x64);
  writeUint32BE(fileBytes, 6);
  writeUint16BE(fileBytes, 0); // Format 0
  writeUint16BE(fileBytes, 1); // 1 track
  writeUint16BE(fileBytes, TPQN);

  // MTrk
  fileBytes.push(0x4d, 0x54, 0x72, 0x6b);
  writeUint32BE(fileBytes, trackBytes.length);
  fileBytes.push(...trackBytes);

  return new Uint8Array(fileBytes);
}

const KEY_TO_FIFTHS: Record<HarmonicaKey, number> = {
  'Low C': 0,
  C: 0,
  G: 1,
  'Low D': 2,
  D: 2,
  A: 3,
  E: 4,
  B: 5,
  'F#': 6,
  'Low F': -1,
  F: -1,
  Bb: -2,
  'Low Eb': -3,
  Eb: -3,
  Ab: -4,
  Db: -5,
};

const STEP_MAP: { step: string; alter: number }[] = [
  { step: 'C', alter: 0 },
  { step: 'C', alter: 1 },
  { step: 'D', alter: 0 },
  { step: 'E', alter: -1 },
  { step: 'E', alter: 0 },
  { step: 'F', alter: 0 },
  { step: 'F', alter: 1 },
  { step: 'G', alter: 0 },
  { step: 'A', alter: -1 },
  { step: 'A', alter: 0 },
  { step: 'B', alter: -1 },
  { step: 'B', alter: 0 },
];

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function durationBeatsToXml(beats: number): { type: string; dot: boolean } {
  if (beats >= 3.5) return { type: 'whole', dot: false };
  if (beats >= 2.75) return { type: 'half', dot: true };
  if (beats >= 1.75) return { type: 'half', dot: false };
  if (beats >= 1.35) return { type: 'quarter', dot: true };
  if (beats >= 0.85) return { type: 'quarter', dot: false };
  if (beats >= 0.65) return { type: 'eighth', dot: true };
  if (beats >= 0.35) return { type: 'eighth', dot: false };
  return { type: '16th', dot: false };
}

function parseChordXml(chord: string): { step: string; alter: number; kind: string } | null {
  const m = chord.trim().match(/^([A-G])([#b]?)(.*)$/i);
  if (!m) return null;
  const step = m[1].toUpperCase();
  const alter = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const suffix = (m[3] || '').toLowerCase();
  let kind = 'major';
  if (suffix.startsWith('maj7')) kind = 'major-seventh';
  else if (suffix.startsWith('m7') || suffix.startsWith('min7')) kind = 'minor-seventh';
  else if (suffix.startsWith('m') || suffix.startsWith('min')) kind = 'minor';
  else if (suffix.startsWith('7')) kind = 'dominant';
  else if (suffix.startsWith('dim')) kind = 'diminished';
  return { step, alter, kind };
}

/**
 * 将 TabNoteEvent[] 导出为标准 MusicXML 3.1 (score-partwise) 文档，可直接导入 MuseScore / Cubase / Sibelius。
 */
export function tabNotesToMusicXml(
  notes: TabNoteEvent[],
  options: ScoreExportOptions = {}
): string {
  const title = escapeXml((options.title || 'HarpStudio Score').trim());
  const bpm = Math.max(30, Math.min(240, Math.round(options.bpm ?? 92)));
  const beatsPerBar = Math.max(1, Math.min(12, inferBeatsPerMeasure(notes)));
  const fifths = options.songKey ? (KEY_TO_FIFTHS[options.songKey] ?? 0) : 0;
  const includeLyrics = options.includeLyrics ?? true;
  const includeChords = options.includeChords ?? true;
  const includeHoleLabels = options.includeHoleLabels ?? true;

  const measures = groupNotesByMeasure(notes);
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">',
    '<score-partwise version="3.1">',
    '  <work>',
    `    <work-title>${title}</work-title>`,
    '  </work>',
    '  <identification>',
    '    <encoding>',
    '      <software>HarpStudio</software>',
    '    </encoding>',
    '  </identification>',
    '  <part-list>',
    '    <score-part id="P1">',
    '      <part-name>Harmonica</part-name>',
    '    </score-part>',
    '  </part-list>',
    '  <part id="P1">',
  ];

  measures.forEach((m, mIdx) => {
    lines.push(`    <measure number="${mIdx + 1}">`);
    if (mIdx === 0) {
      lines.push('      <attributes>');
      lines.push(`        <divisions>${TPQN}</divisions>`);
      lines.push('        <key>');
      lines.push(`          <fifths>${fifths}</fifths>`);
      lines.push('        </key>');
      lines.push('        <time>');
      lines.push(`          <beats>${beatsPerBar}</beats>`);
      lines.push('          <beat-type>4</beat-type>');
      lines.push('        </time>');
      lines.push('        <clef>');
      lines.push('          <sign>G</sign>');
      lines.push('          <line>2</line>');
      lines.push('        </clef>');
      lines.push('      </attributes>');
      lines.push(`      <direction placement="above">`);
      lines.push('        <direction-type>');
      lines.push(`          <metronome><beat-unit>quarter</beat-unit><per-minute>${bpm}</per-minute></metronome>`);
      lines.push('        </direction-type>');
      lines.push(`        <sound tempo="${bpm}"/>`);
      lines.push('      </direction>');
    }

    for (const note of m.notes) {
      if (includeChords && note.chord) {
        const parsedChord = parseChordXml(note.chord);
        if (parsedChord) {
          lines.push('      <harmony>');
          lines.push('        <root>');
          lines.push(`          <root-step>${parsedChord.step}</root-step>`);
          if (parsedChord.alter !== 0) {
            lines.push(`          <root-alter>${parsedChord.alter}</root-alter>`);
          }
          lines.push('        </root>');
          lines.push(`        <kind>${parsedChord.kind}</kind>`);
          lines.push('      </harmony>');
        }
      }

      if (includeHoleLabels && !note.isRest && note.mapped) {
        const holeInfo = formatHoleNotation(note.mapped);
        if (holeInfo.text) {
          lines.push('      <direction placement="below">');
          lines.push('        <direction-type>');
          lines.push(`          <words>${escapeXml(holeInfo.text)}</words>`);
          lines.push('        </direction-type>');
          lines.push('      </direction>');
        }
      }

      const durDivisions = Math.max(60, Math.round(note.durationBeats * TPQN));
      const { type, dot } = durationBeatsToXml(note.durationBeats);

      lines.push('      <note>');
      if (note.isRest) {
        lines.push('        <rest/>');
      } else {
        const midi = Math.max(0, Math.min(127, Math.round(note.targetMidi)));
        const pc = ((midi % 12) + 12) % 12;
        const octave = Math.floor(midi / 12) - 1;
        const pitchInfo = STEP_MAP[pc];
        lines.push('        <pitch>');
        lines.push(`          <step>${pitchInfo.step}</step>`);
        if (pitchInfo.alter !== 0) {
          lines.push(`          <alter>${pitchInfo.alter}</alter>`);
        }
        lines.push(`          <octave>${octave}</octave>`);
        lines.push('        </pitch>');
      }
      lines.push(`        <duration>${durDivisions}</duration>`);
      lines.push(`        <type>${type}</type>`);
      if (dot) {
        lines.push('        <dot/>');
      }
      if (includeLyrics && !note.isRest && note.lyric) {
        lines.push('        <lyric number="1">');
        lines.push('          <syllabic>single</syllabic>');
        lines.push(`          <text>${escapeXml(note.lyric)}</text>`);
        lines.push('        </lyric>');
      }
      lines.push('      </note>');
    }

    lines.push('    </measure>');
  });

  lines.push('  </part>');
  lines.push('</score-partwise>');
  return lines.join('\n');
}
