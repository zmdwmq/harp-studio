import {
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
  getHarmonicaLayout,
  mapMidiToHarmonicaTarget,
  midiToJianpuParts,
} from './harmonicaMap';
import { TabNoteEvent } from './tabParser';

export interface TranscribedNoteEvent {
  id: string;
  startSec: number;
  durationSec: number;
  holeLabel: string;
  bdCode: string;
  noteName: string;
  targetMidi: number;
  avgCentsOffset: number;
  jianpuToken: string;
}

export interface IntonationSummary {
  totalNotes: number;
  inTuneCount: number;
  sharpCount: number;
  flatCount: number;
  avgAbsCents: number;
}

export function formatBdCode(match: PitchMatchResult): string {
  const hole = match.hole;
  switch (match.action) {
    case 'blow':
      return `+${hole}`;
    case 'draw':
      return `-${hole}`;
    case 'draw_bend':
      return `-${hole}'`;
    case 'blow_bend':
      return `+${hole}'`;
    case 'overblow':
      return `+${hole}ob`;
    case 'overdraw':
      return `-${hole}od`;
    case 'slide_blow':
      return `+${hole}s`;
    case 'slide_draw':
      return `-${hole}s`;
  }
}

export function formatJianpuToken(
  midi: number,
  key: HarmonicaKey,
  type: HarmonicaType
): string {
  const parts = midiToJianpuParts(midi, key, type);
  const oct =
    parts.octaveDiff > 0
      ? '^'.repeat(parts.octaveDiff)
      : parts.octaveDiff < 0
        ? '.'.repeat(-parts.octaveDiff)
        : '';
  return `${parts.label}${oct}`;
}

interface PendingNote {
  startSec: number;
  lastSec: number;
  match: PitchMatchResult;
  centsSum: number;
  frameCount: number;
  key: HarmonicaKey;
  type: HarmonicaType;
}

export class LiveTabTranscriberSession {
  private readonly minNoteSec: number;
  private readonly maxGapSec: number;
  private pending: PendingNote | null = null;
  private events: TranscribedNoteEvent[] = [];
  private seq = 1;

  constructor(minNoteSec = 0.08, maxGapSec = 0.09) {
    this.minNoteSec = minNoteSec;
    this.maxGapSec = maxGapSec;
  }

  reset(): void {
    this.pending = null;
    this.events = [];
    this.seq = 1;
  }

  pushFrame(
    match: PitchMatchResult | null,
    timeSec: number,
    key: HarmonicaKey,
    type: HarmonicaType = 'diatonic10'
  ): void {
    if (!match) {
      if (this.pending && timeSec - this.pending.lastSec > this.maxGapSec) {
        this.commitPending(this.pending.lastSec);
      }
      return;
    }

    if (
      this.pending &&
      this.pending.match.targetMidi === match.targetMidi &&
      timeSec - this.pending.lastSec <= this.maxGapSec
    ) {
      this.pending.lastSec = timeSec;
      this.pending.centsSum += match.centsOffset;
      this.pending.frameCount += 1;
      return;
    }

    if (this.pending) {
      this.commitPending(timeSec);
    }

    this.pending = {
      startSec: timeSec,
      lastSec: timeSec,
      match,
      centsSum: match.centsOffset,
      frameCount: 1,
      key,
      type,
    };
  }

  finalize(endSec: number): TranscribedNoteEvent[] {
    if (this.pending) {
      this.commitPending(Math.max(endSec, this.pending.lastSec));
    }
    return [...this.events];
  }

  getEvents(): TranscribedNoteEvent[] {
    return [...this.events];
  }

  private commitPending(endSec: number): void {
    const p = this.pending;
    this.pending = null;
    if (!p) return;
    const durationSec = Math.max(0, endSec - p.startSec);
    if (durationSec < this.minNoteSec && p.frameCount < 3) return;
    const effectiveDur = Math.max(durationSec, this.minNoteSec);
    const avgCents = Math.round(p.centsSum / Math.max(1, p.frameCount));
    this.events.push({
      id: `tx-${this.seq++}`,
      startSec: Number(p.startSec.toFixed(2)),
      durationSec: Number(effectiveDur.toFixed(2)),
      holeLabel: p.match.holeLabel,
      bdCode: formatBdCode(p.match),
      noteName: p.match.noteName,
      targetMidi: p.match.targetMidi,
      avgCentsOffset: avgCents,
      jianpuToken: formatJianpuToken(p.match.targetMidi, p.key, p.type),
    });
  }
}

export function transcribeEventsToNotation(
  events: TranscribedNoteEvent[],
  bpm = 100
): string {
  if (events.length === 0) return '';
  const beatSec = 60 / Math.max(40, bpm);
  const tokens: string[] = [];
  let beatAcc = 0;

  for (const ev of events) {
    const beats = Math.max(0.5, Math.min(4, Math.round((ev.durationSec / beatSec) * 2) / 2));
    const suffix = beats >= 2 ? ' -'.repeat(Math.floor(beats) - 1) : '';
    tokens.push(`${ev.jianpuToken}${suffix}`);
    beatAcc += beats;
    if (beatAcc >= 4) {
      tokens.push('|');
      beatAcc = 0;
    }
  }
  return tokens.join(' ').replace(/\s+\|\s*$/, '');
}

export function computeIntonationSummary(events: TranscribedNoteEvent[]): IntonationSummary {
  if (events.length === 0) {
    return { totalNotes: 0, inTuneCount: 0, sharpCount: 0, flatCount: 0, avgAbsCents: 0 };
  }
  let inTuneCount = 0;
  let sharpCount = 0;
  let flatCount = 0;
  let absSum = 0;
  for (const ev of events) {
    absSum += Math.abs(ev.avgCentsOffset);
    if (ev.avgCentsOffset > 15) {
      sharpCount++;
    } else if (ev.avgCentsOffset < -15) {
      flatCount++;
    } else {
      inTuneCount++;
    }
  }
  return {
    totalNotes: events.length,
    inTuneCount,
    sharpCount,
    flatCount,
    avgAbsCents: Math.round(absSum / events.length),
  };
}

function formatLrcTimestamp(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const centis = Math.floor((rem - whole) * 100);
  return `[${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(centis).padStart(2, '0')}]`;
}

/** 导出带精确时间戳的 .lrc 复盘简谱/孔位字幕 */
export function transcribeEventsToLrc(
  events: TranscribedNoteEvent[],
  harmonicaKey: HarmonicaKey,
  title = 'HarpStudio 复盘简谱'
): string {
  const header = [`[ti:${title} (${harmonicaKey}调)]`, '[by:HarpStudio 边录边记插件]'];
  const lines = events.map((ev) => {
    const cents = ev.avgCentsOffset >= 0 ? `+${ev.avgCentsOffset}c` : `${ev.avgCentsOffset}c`;
    return `${formatLrcTimestamp(ev.startSec)} ${ev.jianpuToken} (${ev.bdCode}) · ${ev.noteName} ${cents}`;
  });
  return [...header, ...lines].join('\n');
}

function parseLabelParts(label: string, octaveDiff: number): {
  degree: number;
  accidental: '' | '#' | 'b';
  octaveDiff: number;
} {
  const accidental: '' | '#' | 'b' = label.startsWith('#')
    ? '#'
    : label.startsWith('b')
      ? 'b'
      : '';
  const numStr = accidental ? label.slice(1) : label;
  const degree = Math.max(1, Math.min(7, Number(numStr) || 1));
  return { degree, accidental, octaveDiff };
}

/** 将复盘音符序列转为按真实录制时间轴对齐的 720p 视频简谱字幕事件 */
export function transcribeEventsToVideoNotes(
  events: TranscribedNoteEvent[],
  harmonicaType: HarmonicaType,
  harmonicaKey: HarmonicaKey,
  diatonicTuning: DiatonicTuning,
  chromaticTuning: ChromaticTuning,
  bpm: number,
  customHolesC?: HarmonicaHole[]
): TabNoteEvent[] {
  const beatsPerSec = Math.max(40, bpm) / 60;
  const layout = getHarmonicaLayout(
    harmonicaType,
    harmonicaKey,
    diatonicTuning,
    chromaticTuning,
    customHolesC
  );
  return events.map((ev) => {
    const movableParts = midiToJianpuParts(ev.targetMidi, harmonicaKey, harmonicaType);
    const fixedParts = midiToJianpuParts(ev.targetMidi, 'C', harmonicaType);
    const movable = parseLabelParts(movableParts.label, movableParts.octaveDiff);
    const fixedDo = parseLabelParts(fixedParts.label, fixedParts.octaveDiff);
    const startBeat = ev.startSec * beatsPerSec;
    const durationBeats = Math.max(0.25, ev.durationSec * beatsPerSec);
    return {
      id: ev.id,
      degree: movable.degree,
      accidental: movable.accidental,
      octaveDiff: movable.octaveDiff,
      fixedDo,
      targetMidi: ev.targetMidi,
      mapped: mapMidiToHarmonicaTarget(ev.targetMidi, layout),
      startBeat,
      durationBeats,
      measureIndex: Math.floor(startBeat / 4),
      rawToken: ev.jianpuToken,
    };
  });
}
