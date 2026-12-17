import { describe, expect, it } from 'vitest';
import { parseJianpuTab } from '../tabParser';
import { getJamStyle, parseChordText, stepsPerBarOf } from '../jamStyles';
import {
  auditSongAccompanimentDiversity,
  generateSongAccompaniment,
} from '../songAccompaniment';
import { resolvePhraseDrumFill } from '../../audio/jamBandEngine';

describe('songAccompaniment & pop_waltz', () => {
  it('defines pop_waltz with 3/4 meter and 6 steps per bar', () => {
    const waltz = getJamStyle('pop_waltz');
    expect(waltz.id).toBe('pop_waltz');
    expect(waltz.beatsPerBar).toBe(3);
    expect(stepsPerBarOf(waltz)).toBe(6);
    expect(waltz.drums.kick.length).toBe(6);
    expect(waltz.drums.snare.length).toBe(6);
    expect(waltz.drums.hat.length).toBe(6);
  });

  it('harmonizes Ode to Joy (4/4, no explicit chords) into a 16-bar parseable C-major classical march', () => {
    const notes = parseJianpuTab(
      '3 3 4 5 | 5 4 3 2 | 1 1 2 3 | 3(1.5) 2(0.5) 2(2) | 3 3 4 5 | 5 4 3 2 | 1 1 2 3 | 2(1.5) 1(0.5) 1(2) | 2 2 3 1 | 2 3(0.5) 4(0.5) 3 1 | 2 3(0.5) 4(0.5) 3 2 | 1 2 5,(2) | 3 3 4 5 | 5 4 3 2 | 1 1 2 3 | 2(1.5) 1(0.5) 1(2)',
      'diatonic10',
      'C',
    );
    const plan = generateSongAccompaniment(notes, 'C', { bpm: 92, title: '欢乐颂' });
    expect(plan.styleId).toBe('classical_march');
    expect(plan.beatsPerBar).toBe(4);
    expect(plan.totalBars).toBe(16);
    expect(plan.source).toBe('curated_arrangement');
    expect(plan.barChords[0]).toContain('C');
    expect(plan.barChords[15]).toContain('C');
    const parsed = parseChordText(plan.customText);
    expect(parsed.error).toBeNull();
    expect(parsed.bars).toHaveLength(16);
  });

  it('selects viennese_waltz for 3/4 melodies', () => {
    const notes = parseJianpuTab('1 1 1 | 5 3 1 | 2 2 2 | 1(3)', 'diatonic10', 'C');
    const plan = generateSongAccompaniment(notes, 'C', { bpm: 96, title: '三拍练习' });
    expect(plan.styleId).toBe('viennese_waltz');
    expect(plan.beatsPerBar).toBe(3);
    expect(plan.totalBars).toBe(4);
  });

  it('detects blues alterations and chooses a blues style + dominant chords', () => {
    const notes = parseJianpuTab('5,(2) b7,(1) 1(1) | #1(1) 2(1) b3(1) 2(1)', 'diatonic10', 'C');
    const plan = generateSongAccompaniment(notes, 'C', { bpm: 88, title: '2把位布鲁斯音阶' });
    expect(plan.styleId).toBe('blues_shuffle');
    expect(plan.barChords.some((c) => c.includes('7'))).toBe(true);
  });

  it('preserves and transposes explicit chord annotations to the selected songKey', () => {
    const notes = parseJianpuTab('[Am] 6 1 3 6 | [F] 4 6 1 4 | [G] 5 7 2 5 | [C] 1(4)', 'diatonic10', 'G');
    const plan = generateSongAccompaniment(notes, 'G', { bpm: 80 });
    expect(plan.source).toBe('explicit_chords');
    expect(plan.barChords).toEqual(['Em', 'C', 'D', 'G']);
  });

  it('harmonizes minor-key melodies with minor tonic and dominant chords', () => {
    const notes = parseJianpuTab(
      '6, 1 3 6 | 4 2 4 6 | 3 #5 7 3 | 6(4)',
      'chromatic12',
      'C',
    );
    const plan = generateSongAccompaniment(notes, 'C', { bpm: 78, title: '小调练习' });
    expect(plan.styleId).toBe('acoustic_folk_finger');
    expect(plan.barChords[0]).toContain('Am');
    expect(plan.barChords[3]).toContain('Am');
    expect(plan.barChords[2]).toContain('E7');
  });

  it('routes custom pentatonic melodies to chinese_folk_guzheng and supports styleOverride', () => {
    const notes = parseJianpuTab('1 2 3 5 | 6 5 3 2 | 1 3 5 6 | 5(4)', 'diatonic10', 'C');
    const plan = generateSongAccompaniment(notes, 'C', { bpm: 84, title: '自定义五声小曲' });
    expect(plan.styleId).toBe('chinese_folk_guzheng');

    const overridden = generateSongAccompaniment(notes, 'G', {
      bpm: 84,
      title: '自定义五声小曲',
      styleOverride: 'bossa_nova',
      barChordOverrides: { 1: 'C D' },
    });
    expect(overridden.styleId).toBe('bossa_nova');
    expect(overridden.barChords[0]).toContain('G');
    expect(overridden.barChords[1]).toBe('C D');
  });

  it('audits accompaniment diversity across styles and generates 4/8-bar phrase drum fills', () => {
    const notes = parseJianpuTab('1 2 3 4 | 5 4 3 2 | 1 3 5 1\' | 5(4)', 'diatonic10', 'C');
    const report = auditSongAccompanimentDiversity(notes, 'C', [
      'acoustic_folk_finger',
      'bossa_nova',
      'blues_shuffle',
      'classical_march',
    ]);
    expect(report.allDistinctLabels).toBe(true);
    expect(report.passesThreshold).toBe(true);
    expect(report.minStyleDistance).toBeGreaterThanOrEqual(0.22);

    // Non-phrase bar (barIndex=1) leaves drum hits untouched
    const normalBar = resolvePhraseDrumFill(1, 7, 8, true, undefined, undefined, undefined);
    expect(normalBar.snare).toBeUndefined();

    // 4th bar (barIndex=3) adds 2-step snare fill
    const bar4Pre = resolvePhraseDrumFill(3, 6, 8, true, undefined, undefined, undefined);
    const bar4Last = resolvePhraseDrumFill(3, 7, 8, true, undefined, undefined, undefined);
    expect(bar4Pre.snare).toBeGreaterThan(0.3);
    expect(bar4Last.snare).toBeGreaterThan(0.5);

    // 8th bar (barIndex=7) adds turnaround kick + hat accent on final step
    const bar8Last = resolvePhraseDrumFill(7, 7, 8, true, undefined, undefined, undefined);
    expect(bar8Last.kick).toBeGreaterThan(0.4);
    expect(bar8Last.hat).toBeGreaterThan(0.5);
  });
});
