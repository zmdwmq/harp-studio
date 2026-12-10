import { describe, expect, it } from 'vitest';
import { DEFAULT_CHROMATIC_TEMPLATES } from '../../components/chromatic/chromaticMasteryStorage';
import { CHROMATIC_PRESET_LICKS } from '../chromaticLickLibrary';
import { CHROMATIC_PATTERNS, buildCustomLickExercise } from '../chromaticScales';
import { getHarmonicaLayout } from '../harmonicaMap';
import {
  classifyMidiForImprov,
  getHoleImprovGuidance,
  getImprovPitchSets,
  loadImprovHistory,
  recommendHarpKeyForPosition,
  saveImprovSessionReport,
  scoreImprovSession,
} from '../improvCoach';

describe('improvCoach & chromatic materials', () => {
  it('builds diatonic position pitch sets for 1st, 2nd, and 3rd position blues', () => {
    const g7 = { rootPc: 7, quality: '7' as const };
    const pos1 = getImprovPitchSets(g7, 7, false, 1, 'blues');
    expect(pos1.scaleLabel).toContain('一把位');
    expect(pos1.chordPcs).toEqual(new Set([7, 11, 2, 5])); // G B D F
    expect(pos1.scalePcs).toEqual(new Set([7, 9, 10, 11, 2, 4])); // G Major Blues

    const pos2 = getImprovPitchSets(g7, 7, false, 2, 'blues');
    expect(pos2.scaleLabel).toContain('二把位');
    expect(pos2.scalePcs).toEqual(new Set([7, 10, 0, 1, 2, 5])); // G Blues (Cross Harp)

    const pos3 = getImprovPitchSets(g7, 7, false, 3, 'blues');
    expect(pos3.scaleLabel).toContain('三把位');
    expect(pos3.scalePcs).toEqual(new Set([7, 9, 10, 0, 1, 2, 4, 5]));
  });

  it('auto-selects jazz chord-scales for chromatic harmonica across chord qualities', () => {
    const dm7 = getImprovPitchSets({ rootPc: 2, quality: 'm7' }, 0, true, 1, 'auto_jazz');
    expect(dm7.scaleLabel).toContain('Dorian');
    expect(dm7.scalePcs).toEqual(new Set([2, 4, 5, 7, 9, 11, 0]));

    const g7 = getImprovPitchSets({ rootPc: 7, quality: '7' }, 0, true, 1, 'auto_jazz');
    expect(g7.scaleLabel).toContain('Mixolydian');
    expect(g7.scalePcs).toEqual(new Set([7, 9, 11, 0, 2, 4, 5]));

    const cmaj7 = getImprovPitchSets({ rootPc: 0, quality: 'maj7' }, 0, true, 1, 'auto_jazz');
    expect(cmaj7.scaleLabel).toContain('Ionian');
    expect(cmaj7.scalePcs).toEqual(new Set([0, 2, 4, 5, 7, 9, 11]));

    const bm7b5 = getImprovPitchSets({ rootPc: 11, quality: 'm7b5' }, 0, true, 1, 'auto_jazz');
    expect(bm7b5.scaleLabel).toContain('Locrian');

    const bdim = getImprovPitchSets({ rootPc: 11, quality: 'dim' }, 0, true, 1, 'auto_jazz');
    expect(bdim.scaleLabel).toContain('减音阶');
  });

  it('classifies MIDIs, hole bends, chromatic slides, and recommends harp keys', () => {
    // G7 chord on C diatonic harp (2nd position cross harp): hole 2 draw = G4 (67, chord tone), hole 3 draw = B4 (71, chord tone), hole 3 draw_bend = Bb/A/Ab
    const ctx = getImprovPitchSets({ rootPc: 7, quality: '7' }, 7, false, 2, 'blues');
    expect(classifyMidiForImprov(67, ctx)).toBe('chord'); // G
    expect(classifyMidiForImprov(61, ctx)).toBe('scale'); // Db blue note
    expect(classifyMidiForImprov(64, ctx)).toBe('avoid'); // E natural avoid in G blues scale/G7 chord

    const diatonicC = getHarmonicaLayout('diatonic10', 'C');
    const hole3 = diatonicC.find((h) => h.hole === 3)!;
    const h3Guide = getHoleImprovGuidance(hole3, ctx);
    expect(h3Guide.draw).toBe('chord'); // B is 3rd of G7
    expect(h3Guide.bendTier).toBe('scale'); // Bb is b3 in G blues scale

    const chrCtx = getImprovPitchSets({ rootPc: 2, quality: 'm7' }, 0, true, 1, 'auto_jazz');
    const chrC = getHarmonicaLayout('chromatic12', 'C');
    const hole1 = chrC.find((h) => h.hole === 1)!; // blow=C(60, m7 chord 7th), draw=D(62, root), slideBlow=C#(61, avoid)
    const chrGuide1 = getHoleImprovGuidance(hole1, chrCtx);
    expect(chrGuide1.blow).toBe('chord');
    expect(chrGuide1.draw).toBe('chord');
    expect(chrGuide1.slideBlow).toBe('avoid');
    const hole2 = chrC.find((h) => h.hole === 2)!; // blow=E(64, Dorian 9th scale), draw=F(65, chord 3rd)
    const chrGuide2 = getHoleImprovGuidance(hole2, chrCtx);
    expect(chrGuide2.blow).toBe('scale');
    expect(chrGuide2.draw).toBe('chord');

    // Recommended harp keys for G(7) song: Pos 1 -> G(7), Pos 2 -> C(0), Pos 3 -> F(5)
    expect(recommendHarpKeyForPosition(7, 1)).toBe(7);
    expect(recommendHarpKeyForPosition(7, 2)).toBe(0);
    expect(recommendHarpKeyForPosition(7, 3)).toBe(5);
  });

  it('scores improv sessions and persists history cleanly', () => {
    const strongReport = scoreImprovSession(
      [
        { midi: 55, tier: 'chord', onBeat: true },
        { midi: 60, tier: 'chord', onBeat: true },
        { midi: 64, tier: 'chord', onBeat: true },
        { midi: 67, tier: 'chord', onBeat: true },
        { midi: 74, tier: 'scale', onBeat: true },
      ],
      { styleId: 'blues_shuffle', keyPc: 0, bpm: 96, harpType: 'diatonic10' }
    );
    expect(strongReport.grade).toBe('S');
    expect(strongReport.chordToneRate).toBe(80);
    expect(strongReport.scaleToneRate).toBe(100);
    expect(strongReport.rhythmFitRate).toBe(100);
    expect(strongReport.rangeSpanSemitones).toBe(19);
    expect(strongReport.lowPct + strongReport.midPct + strongReport.highPct).toBe(100);

    const weakReport = scoreImprovSession(
      [
        { midi: 61, tier: 'avoid', onBeat: false },
        { midi: 63, tier: 'avoid', onBeat: false },
        { midi: 61, tier: 'avoid', onBeat: false },
      ],
      { styleId: 'jazz_swing', keyPc: 0, bpm: 120, harpType: 'chromatic12' }
    );
    expect(weakReport.grade).toBe('C');

    const store = new Map<string, string>();
    const prevWin = globalThis.window;
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
        },
      },
      configurable: true,
    });
    try {
      expect(loadImprovHistory()).toEqual([]);
      const saved = saveImprovSessionReport(strongReport);
      expect(saved).toHaveLength(1);
      expect(loadImprovHistory()[0].id).toBe(strongReport.id);
    } finally {
      Object.defineProperty(globalThis, 'window', {
        value: prevWin,
        configurable: true,
      });
    }
  });

  it('provides 32 valid preset licks across 4 categories and 12 valid templates', () => {
    expect(CHROMATIC_PRESET_LICKS.length).toBeGreaterThanOrEqual(30);
    const categories = new Set(CHROMATIC_PRESET_LICKS.map((l) => l.category));
    expect(categories).toEqual(new Set(['blues', 'jazz', 'pop', 'classical']));

    for (const lick of CHROMATIC_PRESET_LICKS) {
      const ex = buildCustomLickExercise({
        rawLick: lick.text,
        keyId: 'C',
        harmonicaType: 'chromatic12',
        harpKey: 'C',
      });
      expect(ex.notes.length).toBeGreaterThan(0);
    }

    expect(DEFAULT_CHROMATIC_TEMPLATES.length).toBeGreaterThanOrEqual(10);
    const validPatternIds = new Set(CHROMATIC_PATTERNS.map((p) => p.id));
    for (const tpl of DEFAULT_CHROMATIC_TEMPLATES) {
      expect(validPatternIds.has(tpl.patternId)).toBe(true);
      expect(tpl.builtin).toBe(true);
    }
  });
});
