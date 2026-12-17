import { getKeyPitchClass, HarmonicaKey, HarmonicaType } from './harmonicaMap';
import { TabNoteEvent } from './tabParser';
import {
  chordSymbol,
  getJamStyle,
  JamChord,
  JamGmPrograms,
  JamStyleId,
  normalizePc,
  parseChordSymbol,
} from './jamStyles';
import { alignChordsToBarCount, findCuratedArrangement } from './songArrangements';
import { inferBeatsPerMeasure } from './tabSheetExporter';
import { computeJamStyleDistance, extractJamStyleFingerprint } from './jamStyleAudit';

export interface SongAccompanimentPlan {
  styleId: JamStyleId;
  progressionId: 'custom';
  keyPc: number;
  beatsPerBar: 3 | 4;
  totalBars: number;
  customText: string;
  barChords: string[];
  source: 'explicit_chords' | 'curated_arrangement' | 'melody_harmonized';
  arrangementLabel?: string;
  gmOverride?: Partial<JamGmPrograms>;
  recommendedVolumes?: {
    drums?: number;
    bass?: number;
    comp?: number;
  };
}

export interface SongAccompanimentOptions {
  bpm?: number;
  harmonicaType?: HarmonicaType;
  songId?: string;
  title?: string;
  preferredStyleId?: JamStyleId;
  /** 用户在跟吹界面手动切换的伴奏风格（最高优先级） */
  styleOverride?: JamStyleId;
  explicitCustomChords?: string;
  beatsPerBar?: number;
  /** 用户在伴奏条上逐小节微调的和弦映射（0-based 小节索引 -> 和弦文本，如 "F G"） */
  barChordOverrides?: Record<number, string>;
}

/** 返回当前调性常用顺阶和弦，供伴奏条快捷点选 */
export function getDiatonicChordChoices(keyPc: number): string[] {
  const specs: Array<[number, JamChord['quality']]> = [
    [0, 'maj'],
    [2, 'min'],
    [4, 'min'],
    [5, 'maj'],
    [7, 'maj'],
    [7, '7'],
    [9, 'min'],
  ];
  return specs.map(([deg, quality]) => chordSymbol({ rootPc: normalizePc(keyPc + deg), quality }));
}

function applyBarChordOverrides(
  bars: string[],
  overrides?: Record<number, string>,
): string[] {
  if (!overrides) return bars;
  return bars.map((bar, idx) => {
    const raw = overrides[idx]?.trim();
    if (!raw) return bar;
    const tokens = raw
      .split(/\s+/)
      .slice(0, 4)
      .filter((tok) => parseChordSymbol(tok) !== null);
    return tokens.length > 0 ? tokens.join(' ') : bar;
  });
}

interface ChordCandidate {
  rootPc: number;
  quality: JamChord['quality'];
  tones: number[];
  rootTone: number;
  thirdTone: number;
  fifthTone: number;
  seventhTone: number | null;
  prior: number;
}

const POP_PALETTE: ChordCandidate[] = [
  { rootPc: 0, quality: 'maj', tones: [0, 4, 7], rootTone: 0, thirdTone: 4, fifthTone: 7, seventhTone: null, prior: 0.45 },
  { rootPc: 7, quality: 'maj', tones: [7, 11, 2], rootTone: 7, thirdTone: 11, fifthTone: 2, seventhTone: null, prior: 0.35 },
  { rootPc: 5, quality: 'maj', tones: [5, 9, 0], rootTone: 5, thirdTone: 9, fifthTone: 0, seventhTone: null, prior: 0.3 },
  { rootPc: 9, quality: 'min', tones: [9, 0, 4], rootTone: 9, thirdTone: 0, fifthTone: 4, seventhTone: null, prior: 0.25 },
  { rootPc: 2, quality: 'min', tones: [2, 5, 9], rootTone: 2, thirdTone: 5, fifthTone: 9, seventhTone: null, prior: 0.15 },
  { rootPc: 4, quality: 'min', tones: [4, 7, 11], rootTone: 4, thirdTone: 7, fifthTone: 11, seventhTone: null, prior: 0.1 },
  { rootPc: 7, quality: '7', tones: [7, 11, 2, 5], rootTone: 7, thirdTone: 11, fifthTone: 2, seventhTone: 5, prior: 0.2 },
];

const BLUES_PALETTE: ChordCandidate[] = [
  { rootPc: 0, quality: '7', tones: [0, 4, 7, 10], rootTone: 0, thirdTone: 4, fifthTone: 7, seventhTone: 10, prior: 0.5 },
  { rootPc: 5, quality: '7', tones: [5, 9, 0, 3], rootTone: 5, thirdTone: 9, fifthTone: 0, seventhTone: 3, prior: 0.35 },
  { rootPc: 7, quality: '7', tones: [7, 11, 2, 5], rootTone: 7, thirdTone: 11, fifthTone: 2, seventhTone: 5, prior: 0.3 },
  { rootPc: 10, quality: 'maj', tones: [10, 2, 5], rootTone: 10, thirdTone: 2, fifthTone: 5, seventhTone: null, prior: 0.1 },
];

const MINOR_PALETTE: ChordCandidate[] = [
  { rootPc: 9, quality: 'min', tones: [9, 0, 4], rootTone: 9, thirdTone: 0, fifthTone: 4, seventhTone: null, prior: 0.5 },
  { rootPc: 2, quality: 'min', tones: [2, 5, 9], rootTone: 2, thirdTone: 5, fifthTone: 9, seventhTone: null, prior: 0.35 },
  { rootPc: 4, quality: '7', tones: [4, 8, 11, 2], rootTone: 4, thirdTone: 8, fifthTone: 11, seventhTone: 2, prior: 0.32 },
  { rootPc: 4, quality: 'min', tones: [4, 7, 11], rootTone: 4, thirdTone: 7, fifthTone: 11, seventhTone: null, prior: 0.16 },
  { rootPc: 0, quality: 'maj', tones: [0, 4, 7], rootTone: 0, thirdTone: 4, fifthTone: 7, seventhTone: null, prior: 0.24 },
  { rootPc: 5, quality: 'maj', tones: [5, 9, 0], rootTone: 5, thirdTone: 9, fifthTone: 0, seventhTone: null, prior: 0.2 },
  { rootPc: 7, quality: 'maj', tones: [7, 11, 2], rootTone: 7, thirdTone: 11, fifthTone: 2, seventhTone: null, prior: 0.2 },
];

function detectMinorContext(notes: TabNoteEvent[]): boolean {
  const pitched = notes.filter((n) => !n.isRest && n.degree >= 1 && n.degree <= 7);
  if (pitched.length === 0) return false;
  const last = pitched[pitched.length - 1];
  if (last.degree !== 6 || last.accidental !== '') return false;
  const hasRaisedFifth = pitched.some((n) => n.degree === 5 && n.accidental === '#');
  if (hasRaisedFifth) return true;
  let laWeight = 0;
  let doWeight = 0;
  for (const n of pitched) {
    const dur = Math.max(0.125, n.durationBeats || 1);
    if (n.degree === 6 && n.accidental === '') laWeight += dur;
    if (n.degree === 1 && n.accidental === '') doWeight += dur;
  }
  return laWeight >= doWeight * 0.9;
}

const DEGREE_SEMITONE = [0, 2, 4, 5, 7, 9, 11] as const;

function notePitchClassC(note: TabNoteEvent): number | null {
  if (note.isRest || note.degree < 1 || note.degree > 7) return null;
  let pc = DEGREE_SEMITONE[note.degree - 1];
  if (note.accidental === '#') pc += 1;
  else if (note.accidental === 'b') pc -= 1;
  return normalizePc(pc);
}

function transposeChordSymbol(rawChord: string, keyPc: number): string | null {
  const parsed = parseChordSymbol(rawChord);
  if (!parsed) return null;
  return chordSymbol({
    rootPc: normalizePc(parsed.rootPc + keyPc),
    quality: parsed.quality,
  });
}

function scoreCandidate(
  candidate: ChordCandidate,
  pcWeights: Map<number, number>,
  opts: {
    isFirstBar: boolean;
    isLastBar: boolean;
    isPhraseEnd: boolean;
    prevRootPc: number | null;
    tonicRootPc: number;
    dominantRootPc: number;
  },
): number {
  let score = candidate.prior;
  if (opts.isFirstBar && candidate.rootPc === opts.tonicRootPc) score += 0.9;
  if (opts.isLastBar && candidate.rootPc === opts.tonicRootPc) score += 1.6;
  if (opts.isPhraseEnd && !opts.isLastBar && candidate.rootPc === opts.dominantRootPc) score += 0.55;
  if (
    opts.prevRootPc !== null &&
    opts.prevRootPc === candidate.rootPc &&
    candidate.rootPc !== opts.tonicRootPc
  ) {
    score -= 0.25;
  }

  for (const [pc, weight] of pcWeights.entries()) {
    if (pc === candidate.rootTone) {
      score += weight * 3.0;
    } else if (pc === candidate.thirdTone) {
      score += weight * 2.6;
    } else if (pc === candidate.fifthTone) {
      score += weight * 2.3;
    } else if (candidate.seventhTone !== null && pc === candidate.seventhTone) {
      score += weight * 1.9;
    } else if (
      pc === normalizePc(candidate.rootTone + 1) ||
      pc === normalizePc(candidate.thirdTone + 1)
    ) {
      score -= weight * 1.6;
    } else {
      score += weight * 0.2;
    }
  }

  return score;
}

function pickBestCandidate(
  palette: ChordCandidate[],
  pcWeights: Map<number, number>,
  opts: {
    isFirstBar: boolean;
    isLastBar: boolean;
    isPhraseEnd: boolean;
    prevRootPc: number | null;
    tonicRootPc: number;
    dominantRootPc: number;
  },
): { best: ChordCandidate; score: number } {
  let best = palette[0];
  let bestScore = -Infinity;
  for (const cand of palette) {
    const s = scoreCandidate(cand, pcWeights, opts);
    if (s > bestScore) {
      bestScore = s;
      best = cand;
    }
  }
  return { best, score: bestScore };
}

function accumulateWeights(
  barNotes: TabNoteEvent[],
  beatsPerBar: number,
  rangeStartBeat = 0,
  rangeEndBeat = Infinity,
): Map<number, number> {
  const weights = new Map<number, number>();
  let cursor = 0;
  for (const n of barNotes) {
    const dur = Math.max(0.125, n.durationBeats || 1);
    const noteStart = cursor;
    const noteEnd = cursor + dur;
    cursor = noteEnd;

    const overlap = Math.min(noteEnd, rangeEndBeat) - Math.max(noteStart, rangeStartBeat);
    if (overlap <= 0.001) continue;

    const pc = notePitchClassC(n);
    if (pc === null) continue;

    const beatPos = noteStart % beatsPerBar;
    const beatBonus = beatPos < 0.15 ? 1.8 : Math.abs(beatPos - 2) < 0.15 && beatsPerBar === 4 ? 1.3 : 1.0;
    weights.set(pc, (weights.get(pc) ?? 0) + overlap * beatBonus);
  }
  return weights;
}

function detectPentatonicRatio(notes: TabNoteEvent[]): number {
  const pitched = notes.filter((n) => !n.isRest && n.degree >= 1 && n.degree <= 7);
  if (pitched.length < 8) return 0;
  let pent = 0;
  for (const n of pitched) {
    if (
      n.accidental === '' &&
      (n.degree === 1 || n.degree === 2 || n.degree === 3 || n.degree === 5 || n.degree === 6)
    ) {
      pent += 1;
    }
  }
  return pent / pitched.length;
}

function inferCustomStyleId(
  notes: TabNoteEvent[],
  beatsPerBar: 3 | 4,
  bpm: number,
  isBlues: boolean,
  isMinor: boolean,
): JamStyleId {
  if (beatsPerBar === 3) return 'viennese_waltz';
  if (isBlues) return bpm < 74 ? 'slow_blues' : 'blues_shuffle';
  if (!isMinor && detectPentatonicRatio(notes) >= 0.88) return 'chinese_folk_guzheng';
  if (isMinor) return 'acoustic_folk_finger';
  if (bpm >= 102) return 'country_folk_strum';
  if (bpm <= 84) return 'acoustic_folk_finger';
  return 'classical_piano_arp';
}

/**
 * 根据曲目实际音符、小节、拍号、和弦标注、曲库大众编配与调性，生成针对当前曲子的伴奏方案。
 */
export function generateSongAccompaniment(
  notes: TabNoteEvent[],
  songKey: HarmonicaKey,
  options?: SongAccompanimentOptions,
): SongAccompanimentPlan {
  const keyPc = getKeyPitchClass(songKey);
  const curated = findCuratedArrangement(options?.songId, options?.title);
  const inferredBeats = inferBeatsPerMeasure(notes);
  const beatsPerBar: 3 | 4 =
    options?.beatsPerBar === 3 ||
    (options?.beatsPerBar === undefined && (curated?.beatsPerBar === 3 || inferredBeats === 3))
      ? 3
      : 4;

  const hasBluesAlterations = notes.some(
    (n) => !n.isRest && ((n.degree === 3 && n.accidental === 'b') || (n.degree === 7 && n.accidental === 'b')),
  );
  const titleHint = `${options?.songId ?? ''} ${options?.title ?? ''}`.toLowerCase();
  const isBlues = hasBluesAlterations || titleHint.includes('blues') || titleHint.includes('布鲁斯');
  const isMinor = !isBlues && detectMinorContext(notes);
  const bpm = options?.bpm ?? 88;

  let styleId: JamStyleId;
  if (options?.styleOverride) {
    styleId = options.styleOverride;
  } else if (curated) {
    styleId = curated.styleId;
  } else if (beatsPerBar === 3) {
    styleId = options?.preferredStyleId === 'pop_waltz' ? 'pop_waltz' : 'viennese_waltz';
  } else if (options?.preferredStyleId && options.preferredStyleId !== 'pop_waltz') {
    styleId = options.preferredStyleId;
  } else {
    styleId = inferCustomStyleId(notes, beatsPerBar, bpm, isBlues, isMinor);
  }

  const gmOverride = options?.styleOverride ? undefined : curated?.gmOverride;
  const recommendedVolumes = options?.styleOverride ? undefined : curated?.recommendedVolumes;
  const arrangementLabel = options?.styleOverride
    ? `跨界编配 · ${getJamStyle(options.styleOverride).label}`
    : curated?.arrangementLabel ?? `智能编配 · ${getJamStyle(styleId).label}`;

  if (options?.explicitCustomChords?.trim()) {
    const rawBars = options.explicitCustomChords
      .split('|')
      .map((b) => b.trim())
      .filter(Boolean);
    const transposedBars = rawBars
      .map((bar) =>
        bar
          .split(/\s+/)
          .map((tok) => transposeChordSymbol(tok, keyPc) ?? tok)
          .join(' '),
      )
      .filter(Boolean);
    if (transposedBars.length > 0) {
      const finalBars = applyBarChordOverrides(transposedBars, options.barChordOverrides);
      return {
        styleId,
        progressionId: 'custom',
        keyPc,
        beatsPerBar,
        totalBars: finalBars.length,
        customText: finalBars.join(' | '),
        barChords: finalBars,
        source: 'explicit_chords',
        arrangementLabel,
        gmOverride,
        recommendedVolumes,
      };
    }
  }

  if (notes.length === 0) {
    const fallbackRoot = chordSymbol({ rootPc: keyPc, quality: isBlues ? '7' : 'maj' });
    const fallbackV = chordSymbol({ rootPc: normalizePc(keyPc + 7), quality: isBlues ? '7' : 'maj' });
    const barChords = [fallbackRoot, fallbackRoot, fallbackV, fallbackRoot];
    return {
      styleId,
      progressionId: 'custom',
      keyPc,
      beatsPerBar,
      totalBars: barChords.length,
      customText: barChords.join(' | '),
      barChords,
      source: 'melody_harmonized',
      arrangementLabel,
      gmOverride,
      recommendedVolumes,
    };
  }

  const measureMap = new Map<number, TabNoteEvent[]>();
  let maxMeasure = 0;
  for (const n of notes) {
    const m = Math.max(0, n.measureIndex || 0);
    if (m > maxMeasure) maxMeasure = m;
    const arr = measureMap.get(m);
    if (arr) arr.push(n);
    else measureMap.set(m, [n]);
  }

  const totalBars = maxMeasure + 1;
  const hasInlineExplicitChords = notes.some((n) => Boolean(n.chord));

  if (curated && !hasInlineExplicitChords) {
    const alignedBars = alignChordsToBarCount(curated.chordsC, totalBars);
    const transposedBars = alignedBars.map((bar) =>
      bar
        .split(/\s+/)
        .map((tok) => transposeChordSymbol(tok, keyPc) ?? tok)
        .join(' '),
    );
    const finalBars = applyBarChordOverrides(transposedBars, options?.barChordOverrides);
    return {
      styleId,
      progressionId: 'custom',
      keyPc,
      beatsPerBar,
      totalBars: finalBars.length,
      customText: finalBars.join(' | '),
      barChords: finalBars,
      source: 'curated_arrangement',
      arrangementLabel,
      gmOverride,
      recommendedVolumes,
    };
  }

  const palette = isBlues ? BLUES_PALETTE : isMinor ? MINOR_PALETTE : POP_PALETTE;
  const tonicRootPc = isMinor ? 9 : 0;
  const dominantRootPc = isMinor ? 4 : 7;
  const barChords: string[] = [];
  let anyExplicit = false;
  let prevRootPc: number | null = null;

  for (let m = 0; m < totalBars; m++) {
    const barNotes = measureMap.get(m) ?? [];
    const explicitTokens: string[] = [];
    for (const n of barNotes) {
      if (n.chord) {
        const transposed = transposeChordSymbol(n.chord, keyPc);
        if (transposed && explicitTokens[explicitTokens.length - 1] !== transposed) {
          explicitTokens.push(transposed);
        }
      }
    }
    if (explicitTokens.length > 0) {
      anyExplicit = true;
      const joined = explicitTokens.slice(0, 2).join(' ');
      barChords.push(joined);
      const lastParsed = parseChordSymbol(explicitTokens[explicitTokens.length - 1]);
      prevRootPc = lastParsed ? normalizePc(lastParsed.rootPc - keyPc) : null;
      continue;
    }

    const isFirstBar = m === 0;
    const isLastBar = m === totalBars - 1;
    const isPhraseEnd = (m + 1) % 4 === 0;

    const fullWeights = accumulateWeights(barNotes, beatsPerBar);
    if (fullWeights.size === 0 && !isFirstBar && !isLastBar && barChords.length > 0) {
      const prevParts = barChords[barChords.length - 1].split(/\s+/);
      barChords.push(prevParts[prevParts.length - 1]);
      continue;
    }
    const wholePick = pickBestCandidate(palette, fullWeights, {
      isFirstBar,
      isLastBar,
      isPhraseEnd,
      prevRootPc,
      tonicRootPc,
      dominantRootPc,
    });

    if (beatsPerBar === 4 && barNotes.length >= 2) {
      const firstHalfWeights = accumulateWeights(barNotes, beatsPerBar, 0, 2);
      const secondHalfWeights = accumulateWeights(barNotes, beatsPerBar, 2, 4);
      if (firstHalfWeights.size > 0 && secondHalfWeights.size > 0) {
        const firstPick = pickBestCandidate(palette, firstHalfWeights, {
          isFirstBar,
          isLastBar: false,
          isPhraseEnd: false,
          prevRootPc,
          tonicRootPc,
          dominantRootPc,
        });
        const secondPick = pickBestCandidate(palette, secondHalfWeights, {
          isFirstBar: false,
          isLastBar,
          isPhraseEnd,
          prevRootPc: firstPick.best.rootPc,
          tonicRootPc,
          dominantRootPc,
        });
        const combinedSplitScore = firstPick.score + secondPick.score;
        if (
          firstPick.best.rootPc !== secondPick.best.rootPc &&
          combinedSplitScore > wholePick.score * 1.28 + 1.1
        ) {
          const c1 = chordSymbol({
            rootPc: normalizePc(firstPick.best.rootPc + keyPc),
            quality: firstPick.best.quality,
          });
          const c2 = chordSymbol({
            rootPc: normalizePc(secondPick.best.rootPc + keyPc),
            quality: secondPick.best.quality,
          });
          barChords.push(`${c1} ${c2}`);
          prevRootPc = secondPick.best.rootPc;
          continue;
        }
      }
    }

    const sym = chordSymbol({
      rootPc: normalizePc(wholePick.best.rootPc + keyPc),
      quality: wholePick.best.quality,
    });
    barChords.push(sym);
    prevRootPc = wholePick.best.rootPc;
  }

  const finalBars = applyBarChordOverrides(barChords, options?.barChordOverrides);
  return {
    styleId,
    progressionId: 'custom',
    keyPc,
    beatsPerBar,
    totalBars,
    customText: finalBars.join(' | '),
    barChords: finalBars,
    source: anyExplicit ? 'explicit_chords' : 'melody_harmonized',
    arrangementLabel,
    gmOverride,
    recommendedVolumes,
  };
}

export interface AccompanimentDiversityReport {
  styleIds: JamStyleId[];
  minStyleDistance: number;
  allDistinctLabels: boolean;
  passesThreshold: boolean;
}

/**
 * 审计同一首曲目在不同伴奏风格下的编配差异度，确保切换风格时律动、配器与织体明显区分。
 */
export function auditSongAccompanimentDiversity(
  notes: TabNoteEvent[],
  songKey: HarmonicaKey,
  styleIds: JamStyleId[],
  minThreshold = 0.22,
): AccompanimentDiversityReport {
  const plans = styleIds.map((styleOverride) =>
    generateSongAccompaniment(notes, songKey, { styleOverride }),
  );
  const labels = new Set(plans.map((p) => p.arrangementLabel ?? p.styleId));
  const fps = plans.map((p) => extractJamStyleFingerprint(getJamStyle(p.styleId)));
  let minStyleDistance = fps.length < 2 ? 0 : 1;
  for (let i = 0; i < fps.length; i += 1) {
    for (let j = i + 1; j < fps.length; j += 1) {
      const dist = computeJamStyleDistance(fps[i], fps[j]);
      if (dist < minStyleDistance) minStyleDistance = dist;
    }
  }
  return {
    styleIds: plans.map((p) => p.styleId),
    minStyleDistance,
    allDistinctLabels: labels.size === styleIds.length,
    passesThreshold: fps.length < 2 ? true : minStyleDistance >= minThreshold,
  };
}
