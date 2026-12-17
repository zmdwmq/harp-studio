import { HARMONICA_KEYS, HarmonicaKey, HarmonicaType } from './harmonicaMap';

export interface HarmonicaRangeBounds {
  minMidi: number;
  maxMidi: number;
  idealCenterMidi: number;
}

export function getComfortableHarmonicaRange(
  harmonicaType: HarmonicaType = 'diatonic10',
  songKey: HarmonicaKey = 'C',
): HarmonicaRangeBounds {
  const keyOffset = HARMONICA_KEYS.find((k) => k.key === songKey)?.semitoneOffset ?? 0;
  if (harmonicaType === 'tremolo24') {
    return {
      minMidi: 48 + keyOffset,
      maxMidi: 84 + keyOffset,
      idealCenterMidi: 67 + keyOffset,
    };
  }
  if (
    harmonicaType === 'chromatic12' ||
    harmonicaType === 'chromatic14' ||
    harmonicaType === 'chromatic16'
  ) {
    const lowOffset = harmonicaType === 'chromatic12' ? 0 : -12;
    return {
      minMidi: 60 + lowOffset,
      maxMidi: 96,
      idealCenterMidi: 74,
    };
  }
  // diatonic10: Richter C4 (60) to C7 (96), comfortable core 60..91
  return {
    minMidi: 60 + keyOffset,
    maxMidi: 91 + keyOffset,
    idealCenterMidi: 72 + keyOffset,
  };
}

export interface ScoreRangeFitResult {
  shiftOctaves: number;
  shiftSemitones: number;
  coveragePct: number;
}

/**
 * 为导入的 MIDI / MusicXML 旋律计算最佳整八度平移量，使音符尽可能落入目标口琴舒适音域。
 */
export function fitMidiNotesToHarmonicaRange(
  midis: readonly number[],
  harmonicaType: HarmonicaType = 'diatonic10',
  songKey: HarmonicaKey = 'C',
): ScoreRangeFitResult {
  if (midis.length === 0) {
    return { shiftOctaves: 0, shiftSemitones: 0, coveragePct: 100 };
  }
  const bounds = getComfortableHarmonicaRange(harmonicaType, songKey);
  const candidateOctaves = [0, 1, -1, 2, -2, 3, -3];

  let bestOctaves = 0;
  let bestScore = -Infinity;
  let bestCoveragePct = 0;

  for (const oct of candidateOctaves) {
    const shift = oct * 12;
    let inRangeCount = 0;
    let outPenalty = 0;
    let centerDistSum = 0;

    for (const rawMidi of midis) {
      const m = rawMidi + shift;
      if (m >= bounds.minMidi && m <= bounds.maxMidi) {
        inRangeCount++;
      } else {
        outPenalty += m < bounds.minMidi ? bounds.minMidi - m : m - bounds.maxMidi;
      }
      centerDistSum += Math.abs(m - bounds.idealCenterMidi);
    }

    const coveragePct = Math.round((inRangeCount / midis.length) * 100);
    const avgDist = centerDistSum / midis.length;
    // Prioritize highest in-range coverage, then smallest out-of-range distance, then minimal octave shift, then center proximity
    const score = inRangeCount * 10000 - outPenalty * 100 - Math.abs(oct) * 50 - avgDist * 0.1;
    if (score > bestScore) {
      bestScore = score;
      bestOctaves = oct;
      bestCoveragePct = coveragePct;
    }
  }

  return {
    shiftOctaves: bestOctaves,
    shiftSemitones: bestOctaves * 12,
    coveragePct: bestCoveragePct,
  };
}
