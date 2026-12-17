import { HARMONICA_KEYS, HarmonicaKey, HarmonicaType } from './harmonicaMap';
import { fitMidiNotesToHarmonicaRange } from './scoreRangeFit';

interface RawMidiNote {
  startTick: number;
  durationTicks: number;
  midi: number;
  channel: number;
}

const MAJOR_SEMITONE_TO_JIANPU = [
  '1',
  '#1',
  '2',
  'b3',
  '3',
  '4',
  '#4',
  '5',
  '#5',
  '6',
  'b7',
  '7',
];

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function readUint16BE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function readVlq(bytes: Uint8Array, posRef: { pos: number }, end: number): number {
  let value = 0;
  for (let i = 0; i < 4 && posRef.pos < end; i++) {
    const b = bytes[posRef.pos++];
    value = (value << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) break;
  }
  return value;
}

function quantizeBeats(beats: number): number {
  const candidates = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];
  let best = 1;
  let bestDiff = Number.POSITIVE_INFINITY;
  for (const c of candidates) {
    const d = Math.abs(beats - c);
    if (d < bestDiff) {
      bestDiff = d;
      best = c;
    }
  }
  return best;
}

function midiPitchToJianpuToken(
  midi: number,
  durBeats: number,
  keyOffset: number
): string {
  const rel = midi - keyOffset - 60; // C4 = 60 as middle 1
  const octaveDiff = Math.floor(rel / 12);
  const degreeIdx = ((rel % 12) + 12) % 12;
  const base = MAJOR_SEMITONE_TO_JIANPU[degreeIdx];
  const octSuffix =
    octaveDiff > 0
      ? "'".repeat(Math.min(2, octaveDiff))
      : octaveDiff < 0
        ? ','.repeat(Math.min(2, -octaveDiff))
        : '';
  const durSuffix = durBeats === 1 ? '' : `(${durBeats})`;
  return `${base}${octSuffix}${durSuffix}`;
}

/**
 * 纯 TypeScript 标准 MIDI 文件（SMF Format 0/1）解析并转换为动态简谱文本
 */
export function midiBytesToJianpu(
  bytes: Uint8Array,
  songKey: HarmonicaKey = 'C',
  targetHarmonicaType: HarmonicaType = 'diatonic10',
): {
  title?: string;
  bpm: number;
  key: HarmonicaKey;
  notation: string;
  noteCount: number;
  autoTransposedOctaves: number;
  rangeCoveragePct: number;
} {
  if (bytes.length < 14 || String.fromCharCode(...bytes.slice(0, 4)) !== 'MThd') {
    throw new Error('无效的 MIDI 文件头（缺少 MThd）');
  }

  const headerLen = readUint32BE(bytes, 4);
  const numTracks = readUint16BE(bytes, 10);
  const division = readUint16BE(bytes, 12);
  const ticksPerQuarter = division > 0 && (division & 0x8000) === 0 ? division : 480;

  let offset = 8 + headerLen;
  let detectedBpm = 100;
  let hasTempo = false;
  let detectedTitle: string | undefined;

  const trackNotesList: RawMidiNote[][] = [];

  for (let t = 0; t < numTracks && offset + 8 <= bytes.length; t++) {
    const chunkId = String.fromCharCode(...bytes.slice(offset, offset + 4));
    const chunkLen = readUint32BE(bytes, offset + 4);
    const chunkStart = offset + 8;
    const chunkEnd = Math.min(bytes.length, chunkStart + chunkLen);
    offset = chunkEnd;

    if (chunkId !== 'MTrk') continue;

    const posRef = { pos: chunkStart };
    let absTick = 0;
    let runningStatus = 0;
    const activeNotes = new Map<string, { startTick: number; midi: number; channel: number }>();
    const notes: RawMidiNote[] = [];

    while (posRef.pos < chunkEnd) {
      const delta = readVlq(bytes, posRef, chunkEnd);
      absTick += delta;
      if (posRef.pos >= chunkEnd) break;

      let status = bytes[posRef.pos];
      if (status < 0x80) {
        if (runningStatus === 0) break;
        status = runningStatus;
      } else {
        posRef.pos++;
        if (status < 0xf0) {
          runningStatus = status;
        }
      }

      if (status === 0xff) {
        if (posRef.pos >= chunkEnd) break;
        const metaType = bytes[posRef.pos++];
        const metaLen = readVlq(bytes, posRef, chunkEnd);
        const metaEnd = Math.min(chunkEnd, posRef.pos + metaLen);
        if (metaType === 0x51 && metaLen === 3 && !hasTempo && posRef.pos + 3 <= chunkEnd) {
          const usPerQuarter =
            (bytes[posRef.pos] << 16) |
            (bytes[posRef.pos + 1] << 8) |
            bytes[posRef.pos + 2];
          if (usPerQuarter > 0) {
            detectedBpm = Math.max(40, Math.min(180, Math.round(60_000_000 / usPerQuarter)));
            hasTempo = true;
          }
        } else if (metaType === 0x03 && !detectedTitle && metaLen > 0) {
          try {
            const name = new TextDecoder('utf-8').decode(bytes.slice(posRef.pos, metaEnd)).trim();
            if (name) detectedTitle = name;
          } catch {
            // ignore
          }
        }
        posRef.pos = metaEnd;
      } else if (status === 0xf0 || status === 0xf7) {
        const syxLen = readVlq(bytes, posRef, chunkEnd);
        posRef.pos = Math.min(chunkEnd, posRef.pos + syxLen);
      } else {
        const cmd = status & 0xf0;
        const ch = status & 0x0f;
        const p1 = bytes[posRef.pos++] ?? 0;
        const p2 = cmd !== 0xc0 && cmd !== 0xd0 ? (bytes[posRef.pos++] ?? 0) : 0;

        if (cmd === 0x90 && p2 > 0) {
          activeNotes.set(`${ch}_${p1}`, { startTick: absTick, midi: p1, channel: ch });
        } else if (cmd === 0x80 || (cmd === 0x90 && p2 === 0)) {
          const k = `${ch}_${p1}`;
          const active = activeNotes.get(k);
          if (active) {
            notes.push({
              startTick: active.startTick,
              durationTicks: Math.max(1, absTick - active.startTick),
              midi: active.midi,
              channel: ch,
            });
            activeNotes.delete(k);
          }
        }
      }
    }

    if (notes.length > 0) {
      trackNotesList.push(notes);
    }
  }

  // 优先选择非打击乐（channel !== 9）且音符数最多/音区偏高（主旋律）的音轨
  const candidateTracks = trackNotesList
    .map((tr) => tr.filter((n) => n.channel !== 9))
    .filter((tr) => tr.length > 0);

  if (candidateTracks.length === 0) {
    throw new Error('MIDI 中未找到可用的旋律音轨');
  }

  candidateTracks.sort((a, b) => {
    if (Math.abs(b.length - a.length) > 8) return b.length - a.length;
    const avgA = a.reduce((s, n) => s + n.midi, 0) / a.length;
    const avgB = b.reduce((s, n) => s + n.midi, 0) / b.length;
    return avgB - avgA;
  });

  const rawMelody = candidateTracks[0].slice().sort((a, b) => a.startTick - b.startTick);

  // 同拍多音复调简化为最高旋律音
  const mono: RawMidiNote[] = [];
  const onsetTol = Math.max(1, Math.floor(ticksPerQuarter * 0.08));
  for (const n of rawMelody) {
    const prev = mono[mono.length - 1];
    if (prev && Math.abs(n.startTick - prev.startTick) <= onsetTol) {
      if (n.midi > prev.midi) {
        mono[mono.length - 1] = n;
      }
    } else {
      mono.push(n);
    }
  }

  const keyOffset = HARMONICA_KEYS.find((k) => k.key === songKey)?.semitoneOffset ?? 0;
  const slicedMono = mono.slice(0, 240);
  const fit = fitMidiNotesToHarmonicaRange(
    slicedMono.map((n) => n.midi),
    targetHarmonicaType,
    songKey,
  );
  const tokens: string[] = [];
  let cursorTick = slicedMono[0].startTick;
  let barBeats = 0;

  for (const n of slicedMono) {
    const gapBeats = (n.startTick - cursorTick) / ticksPerQuarter;
    if (gapBeats >= 0.45) {
      const restDur = quantizeBeats(gapBeats);
      tokens.push(restDur === 1 ? '0' : `0(${restDur})`);
      barBeats += restDur;
      if (barBeats >= 4) {
        tokens.push('|');
        barBeats = barBeats % 4;
      }
    }
    const durBeats = quantizeBeats(n.durationTicks / ticksPerQuarter);
    tokens.push(midiPitchToJianpuToken(n.midi + fit.shiftSemitones, durBeats, keyOffset));
    cursorTick = n.startTick + n.durationTicks;
    barBeats += durBeats;
    if (barBeats >= 4) {
      tokens.push('|');
      barBeats = barBeats % 4;
    }
  }

  return {
    title: detectedTitle,
    bpm: detectedBpm,
    key: songKey,
    notation: tokens.join(' ').replace(/\s+\|\s*$/, ''),
    noteCount: mono.length,
    autoTransposedOctaves: fit.shiftOctaves,
    rangeCoveragePct: fit.coveragePct,
  };
}
