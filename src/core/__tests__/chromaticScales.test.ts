import { describe, expect, it } from 'vitest';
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
