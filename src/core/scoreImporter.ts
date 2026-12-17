import { HarmonicaKey, HarmonicaType, midiToJianpuParts } from './harmonicaMap';
import { fitMidiNotesToHarmonicaRange } from './scoreRangeFit';

export interface ImportedScoreResult {
  title: string;
  songKey: HarmonicaKey;
  bpm: number;
  notation: string;
  noteCount: number;
  autoTransposedOctaves?: number;
  rangeCoveragePct?: number;
}

const LETTER_SEMITONE: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const FLAT_ORDER = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];

const FIFTHS_TO_KEY: Record<number, HarmonicaKey> = {
  [-7]: 'B',
  [-6]: 'F#',
  [-5]: 'Db',
  [-4]: 'Ab',
  [-3]: 'Eb',
  [-2]: 'Bb',
  [-1]: 'F',
  0: 'C',
  1: 'G',
  2: 'D',
  3: 'A',
  4: 'E',
  5: 'B',
  6: 'F#',
  7: 'Db',
};

const KEY_TO_FIFTHS: Record<string, number> = {
  C: 0,
  G: 1,
  D: 2,
  A: 3,
  E: 4,
  B: 5,
  'F#': 6,
  'C#': 7,
  F: -1,
  Bb: -2,
  Eb: -3,
  Ab: -4,
  Db: -5,
  Gb: -6,
  Cb: -7,
  Am: 0,
  Em: 1,
  Bm: 2,
  'F#m': 3,
  'C#m': 4,
  'G#m': 5,
  Dm: -1,
  Gm: -2,
  Cm: -3,
  Fm: -4,
  Bbm: -5,
  Ebm: -6,
};

function buildKeySignatureAccidentals(fifths: number): Record<string, number> {
  const acc: Record<string, number> = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 };
  if (fifths > 0) {
    for (let i = 0; i < Math.min(7, fifths); i++) {
      acc[SHARP_ORDER[i]] = 1;
    }
  } else if (fifths < 0) {
    for (let i = 0; i < Math.min(7, -fifths); i++) {
      acc[FLAT_ORDER[i]] = -1;
    }
  }
  return acc;
}

function formatJianpuNoteWithBeats(
  midi: number | null,
  beats: number,
  songKey: HarmonicaKey,
): string {
  const roundedBeats = Math.max(0.25, Math.round(beats * 4) / 4);
  const durSuffix = Math.abs(roundedBeats - 1) > 0.01 ? `(${roundedBeats})` : '';
  if (midi === null) {
    return `0${durSuffix}`;
  }
  const parts = midiToJianpuParts(midi, songKey, 'diatonic10');
  const octaveStr =
    parts.octaveDiff > 0
      ? "'".repeat(parts.octaveDiff)
      : parts.octaveDiff < 0
        ? ','.repeat(-parts.octaveDiff)
        : '';
  return `${parts.label}${octaveStr}${durSuffix}`;
}

function parseAbcFraction(raw: string, fallback: number): number {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.includes('/')) {
    const [a, b] = trimmed.split('/');
    const num = a === '' ? 1 : Number(a);
    const den = b === '' ? 2 : Number(b);
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
      return num / den;
    }
    return fallback;
  }
  const n = Number(trimmed);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * 解析 ABC 记谱法 (.abc) 为 HarpStudio 动态简谱格式。
 */
export function abcToJianpu(abcText: string): ImportedScoreResult {
  const lines = abcText.replace(/\r\n/g, '\n').split('\n');
  let title = 'ABC 导入简谱';
  let bpm = 90;
  let fifths = 0;
  let songKey: HarmonicaKey = 'C';
  let defaultLenQuarter = 0.5; // L:1/8 -> 0.5 quarter note
  let hasExplicitL = false;
  let meterRatio = 1; // 4/4 = 1

  const bodyLines: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.replace(/%.*$/, '').trim();
    if (!line) continue;

    if (/^[A-Za-z]:/.test(line)) {
      const field = line[0];
      const val = line.slice(2).trim();
      if (field === 'T' && title === 'ABC 导入简谱' && val) {
        title = val;
      } else if (field === 'M') {
        if (val === 'C' || val === 'C|') {
          meterRatio = 1;
        } else {
          meterRatio = parseAbcFraction(val, 1);
        }
        if (!hasExplicitL) {
          defaultLenQuarter = meterRatio < 0.75 ? 0.25 : 0.5;
        }
      } else if (field === 'L') {
        hasExplicitL = true;
        defaultLenQuarter = parseAbcFraction(val, 0.5) * 4;
      } else if (field === 'Q') {
        const eqIdx = val.indexOf('=');
        const tempoNum = eqIdx >= 0 ? Number(val.slice(eqIdx + 1).trim()) : Number(val);
        if (Number.isFinite(tempoNum) && tempoNum >= 30 && tempoNum <= 240) {
          bpm = Math.round(tempoNum);
        }
      } else if (field === 'K') {
        const keyToken = val.split(/\s+/)[0] || 'C';
        const normKey = keyToken.charAt(0).toUpperCase() + keyToken.slice(1);
        if (normKey in KEY_TO_FIFTHS) {
          fifths = KEY_TO_FIFTHS[normKey];
          songKey = FIFTHS_TO_KEY[fifths] ?? 'C';
        }
      }
      continue;
    }

    bodyLines.push(line);
  }

  // 清除和弦标记 "..."、装饰音 !...! 与行内字段 [K:...]
  const body = bodyLines
    .join(' ')
    .replace(/"[^"]*"/g, ' ')
    .replace(/![^!]*!/g, ' ')
    .replace(/\[[A-Za-z]:[^\]]*\]/g, ' ');

  const keyAcc = buildKeySignatureAccidentals(fifths);
  let barAcc = { ...keyAcc };

  const measures: string[] = [];
  let currentBar: string[] = [];
  let noteCount = 0;

  const tokenRe = /(\|{1,2}|:\||\|:|\[?\|\]?)|(\^{1,2}|_{1,2}|=)?([A-Ga-gzx])([',]*)(\d*\/\d*|\d+)?/g;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(body)) !== null) {
    if (m[1]) {
      if (currentBar.length > 0) {
        measures.push(currentBar.join(' '));
        currentBar = [];
      }
      barAcc = { ...keyAcc };
      continue;
    }

    const accStr = m[2] ?? '';
    const letter = m[3];
    const octMod = m[4] ?? '';
    const durStr = m[5] ?? '';

    const durMult = durStr ? parseAbcFraction(durStr, 1) : 1;
    const beats = defaultLenQuarter * durMult;

    if (letter === 'z' || letter === 'x') {
      currentBar.push(formatJianpuNoteWithBeats(null, beats, songKey));
      continue;
    }

    const upper = letter.toUpperCase();
    const isLower = letter >= 'a' && letter <= 'g';
    let octave = isLower ? 5 : 4;
    for (const ch of octMod) {
      if (ch === "'") octave++;
      else if (ch === ',') octave--;
    }

    if (accStr === '^^') barAcc[upper] = 2;
    else if (accStr === '^') barAcc[upper] = 1;
    else if (accStr === '__') barAcc[upper] = -2;
    else if (accStr === '_') barAcc[upper] = -1;
    else if (accStr === '=') barAcc[upper] = 0;

    const midi = (octave + 1) * 12 + (LETTER_SEMITONE[upper] ?? 0) + (barAcc[upper] ?? 0);
    currentBar.push(formatJianpuNoteWithBeats(midi, beats, songKey));
    noteCount++;
  }

  if (currentBar.length > 0) {
    measures.push(currentBar.join(' '));
  }

  if (noteCount === 0) {
    throw new Error('ABC 乐谱中未识别到有效音符');
  }

  return {
    title,
    songKey,
    bpm,
    notation: measures.join(' | '),
    noteCount,
  };
}

function readXmlTagText(block: string, tag: string): string | null {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = re.exec(block);
  return match ? match[1].trim() : null;
}

/**
 * 解析 MusicXML (.xml / .musicxml) 第一声部旋律为 HarpStudio 动态简谱格式（零 DOM 依赖）。
 */
export function musicXmlToJianpu(
  xmlText: string,
  targetHarmonicaType: HarmonicaType = 'diatonic10',
): ImportedScoreResult {
  const title =
    readXmlTagText(xmlText, 'work-title') ||
    readXmlTagText(xmlText, 'movement-title') ||
    'MusicXML 导入简谱';

  // 只取第一个 <part> 的主旋律
  const partMatch = /<part\b[^>]*>([\s\S]*?)<\/part>/i.exec(xmlText);
  const partBody = partMatch ? partMatch[1] : xmlText;

  let divisions = 1;
  let fifths = 0;
  let songKey: HarmonicaKey = 'C';
  let bpm = 90;
  let noteCount = 0;

  const tempoAttr = /<sound\b[^>]*\btempo=["']?(\d+(?:\.\d+)?)["']?/i.exec(xmlText);
  if (tempoAttr) {
    const parsedTempo = Math.round(Number(tempoAttr[1]));
    if (parsedTempo >= 30 && parsedTempo <= 240) bpm = parsedTempo;
  }

  const rawMeasures: Array<Array<{ midi: number | null; beats: number; songKey: HarmonicaKey }>> = [];
  const allMidis: number[] = [];
  const measureRe = /<measure\b[^>]*>([\s\S]*?)<\/measure>/gi;
  let mm: RegExpExecArray | null;

  while ((mm = measureRe.exec(partBody)) !== null) {
    const mBlock = mm[1];

    const divStr = readXmlTagText(mBlock, 'divisions');
    if (divStr && Number(divStr) > 0) divisions = Number(divStr);

    const fifthsStr = readXmlTagText(mBlock, 'fifths');
    if (fifthsStr !== null && Number.isFinite(Number(fifthsStr))) {
      fifths = Number(fifthsStr);
      songKey = FIFTHS_TO_KEY[fifths] ?? 'C';
    }

    const barEvents: Array<{ midi: number | null; beats: number; songKey: HarmonicaKey }> = [];
    const noteRe = /<note\b[^>]*>([\s\S]*?)<\/note>/gi;
    let nm: RegExpExecArray | null;

    while ((nm = noteRe.exec(mBlock)) !== null) {
      const nBlock = nm[1];
      if (/<chord\b/i.test(nBlock) || /<grace\b/i.test(nBlock)) continue;
      if (/<tie\b[^>]*type=["']stop["']/i.test(nBlock) && !/<tie\b[^>]*type=["']start["']/i.test(nBlock)) {
        continue;
      }

      const durVal = Number(readXmlTagText(nBlock, 'duration') ?? divisions);
      const beats = Number.isFinite(durVal) && durVal > 0 ? durVal / Math.max(1, divisions) : 1;

      if (/<rest\b/i.test(nBlock)) {
        barEvents.push({ midi: null, beats, songKey });
        continue;
      }

      const step = (readXmlTagText(nBlock, 'step') ?? '').toUpperCase();
      const octave = Number(readXmlTagText(nBlock, 'octave') ?? 4);
      const alter = Number(readXmlTagText(nBlock, 'alter') ?? 0);
      if (!(step in LETTER_SEMITONE) || !Number.isFinite(octave)) continue;

      const midi = (octave + 1) * 12 + LETTER_SEMITONE[step] + (Number.isFinite(alter) ? alter : 0);
      barEvents.push({ midi, beats, songKey });
      allMidis.push(midi);
      noteCount++;
    }

    if (barEvents.length > 0) {
      rawMeasures.push(barEvents);
    }
  }

  if (noteCount === 0) {
    throw new Error('MusicXML 文件中未识别到有效旋律音符');
  }

  const fit = fitMidiNotesToHarmonicaRange(allMidis, targetHarmonicaType, songKey);
  const measures = rawMeasures.map((bar) =>
    bar
      .map((ev) =>
        formatJianpuNoteWithBeats(
          ev.midi === null ? null : ev.midi + fit.shiftSemitones,
          ev.beats,
          ev.songKey,
        ),
      )
      .join(' '),
  );

  return {
    title,
    songKey,
    bpm,
    notation: measures.join(' | '),
    noteCount,
    autoTransposedOctaves: fit.shiftOctaves,
    rangeCoveragePct: fit.coveragePct,
  };
}
