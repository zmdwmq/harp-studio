import { describe, expect, it } from 'vitest';
import {
  JAM_STYLES,
  barsToChordText,
  buildProgression,
  chordAtStep,
  chordSymbol,
  chordVoicingMidis,
  parseChordSymbol,
  parseChordText,
  recommendJamKeyPc,
  resolveArpeggioMidi,
  resolveBassMidi,
  resolveStyleMixProfile,
  stepDurationSec,
  stepsPerBarOf,
  transposeBars,
  voiceLeadChordMidis,
} from '../jamStyles';

describe('jamStyles', () => {
  it('parses chord symbols across qualities and accidentals', () => {
    expect(parseChordSymbol('C')).toEqual({ rootPc: 0, quality: 'maj' });
    expect(parseChordSymbol('Am')).toEqual({ rootPc: 9, quality: 'min' });
    expect(parseChordSymbol('G7')).toEqual({ rootPc: 7, quality: '7' });
    expect(parseChordSymbol('Fmaj7')).toEqual({ rootPc: 5, quality: 'maj7' });
    expect(parseChordSymbol('Dm7')).toEqual({ rootPc: 2, quality: 'm7' });
    expect(parseChordSymbol('Bdim')).toEqual({ rootPc: 11, quality: 'dim' });
    expect(parseChordSymbol('F♯m7b5')).toEqual({ rootPc: 6, quality: 'm7b5' });
    expect(parseChordSymbol('E♭7')).toEqual({ rootPc: 3, quality: '7' });
    expect(parseChordSymbol('invalid')).toBeNull();
    expect(parseChordSymbol('H7')).toBeNull();
  });

  it('parses chord text with pipes, newlines, multi-chord bars, and repeat markers', () => {
    const res = parseChordText('C7 | %\nDm7 G7 | - | Cmaj7');
    expect(res.error).toBeNull();
    expect(res.bars).toHaveLength(5);
    expect(barsToChordText(res.bars)).toBe('C7 | C7 | Dm7 G7 | Dm7 G7 | Cmaj7');
  });

  it('reports clear errors for malformed custom chord text', () => {
    expect(parseChordText('   ').error).toBeTruthy();
    expect(parseChordText('% | C7').error).toBeTruthy();
    expect(parseChordText('C7 D7 E7 F7 G7').error).toBeTruthy();
    expect(parseChordText('C7 | Xmaj7').error).toBeTruthy();
    const tooManyBars = Array.from({ length: 65 }, () => 'C7').join(' | ');
    expect(parseChordText(tooManyBars).error).toBeTruthy();
  });

  it('builds progressions and transposes bars accurately', () => {
    const blues = buildProgression('blues12', 7); // G blues
    expect(blues).toHaveLength(12);
    expect(chordSymbol(blues[0].chords[0])).toBe('G7');
    expect(chordSymbol(blues[4].chords[0])).toBe('C7');
    expect(chordSymbol(blues[8].chords[0])).toBe('D7');

    const quick = buildProgression('blues12_quick', 0);
    expect(quick[1].chords.map(chordSymbol)).toEqual(['F7']);
    expect(quick[10].chords.map(chordSymbol)).toEqual(['C7', 'F7']);

    const iiVi = buildProgression('ii_v_i', 3); // Eb ii-V-I: Fm7 -> Bb7 -> Ebmaj7
    expect(iiVi.map((b) => chordSymbol(b.chords[0]))).toEqual(['Fm7', 'Bb7', 'Ebmaj7', 'Ebmaj7']);

    const custom = buildProgression('custom', 0, 'Am7 | D7');
    expect(custom).toHaveLength(2);
    const transposed = transposeBars(custom, 2);
    expect(barsToChordText(transposed)).toBe('Bm7 | E7');
  });

  it('maps steps to chords, chord voicings, and bass tones including approach fallback', () => {
    const bar = {
      chords: [
        { rootPc: 2, quality: 'm7' as const },
        { rootPc: 7, quality: '7' as const },
      ],
    };
    expect(chordSymbol(chordAtStep(bar, 0, 8)!)).toBe('Dm7');
    expect(chordSymbol(chordAtStep(bar, 3, 8)!)).toBe('Dm7');
    expect(chordSymbol(chordAtStep(bar, 4, 8)!)).toBe('G7');
    expect(chordSymbol(chordAtStep(bar, 7, 8)!)).toBe('G7');

    const fullC7 = chordVoicingMidis({ rootPc: 0, quality: '7' }, 'full');
    expect(fullC7).toEqual([60, 64, 67, 70].map((m) => (m > 69 ? m - 12 : m)).sort((a, b) => a - b));
    const shellG7 = chordVoicingMidis({ rootPc: 7, quality: '7' }, 'shell');
    expect(shellG7).toHaveLength(2);
    const powerE = chordVoicingMidis({ rootPc: 4, quality: 'maj' }, 'power');
    expect(powerE).toHaveLength(3);

    const dm7 = { rootPc: 2, quality: 'm7' as const };
    const g7 = { rootPc: 7, quality: '7' as const };
    const fSharp7 = { rootPc: 6, quality: '7' as const };
    expect(resolveBassMidi('third', dm7, g7)).toBe(53); // D3(50)+3 = F3(53)
    expect(resolveBassMidi('fifth', g7, dm7)).toBe(50); // G2(43)+7 = D3(50)
    expect(resolveBassMidi('seventh', g7, dm7)).toBe(53); // G2(43)+10 = F3(53)
    expect(resolveBassMidi('approach', dm7, g7)).toBe(42); // G2(43)-1 = F#2(42)
    // Approach avoids colliding with current root (F#2(42) -> G2(43): below is 42 === root, so uses 44)
    expect(resolveBassMidi('approach', fSharp7, g7)).toBe(44);
  });

  it('computes swing, straight, 12/8 triplet, and 16th step durations', () => {
    const shuffle = JAM_STYLES.find((s) => s.id === 'blues_shuffle')!;
    const rock = JAM_STYLES.find((s) => s.id === 'blues_rock')!;
    const slow = JAM_STYLES.find((s) => s.id === 'slow_blues')!;
    const funk = JAM_STYLES.find((s) => s.id === 'funk')!;

    // At 120 BPM, 1 beat = 0.5s
    expect(stepDurationSec(shuffle, 120, 0)).toBeCloseTo(0.5 * 0.667, 5);
    expect(stepDurationSec(shuffle, 120, 1)).toBeCloseTo(0.5 * 0.333, 5);
    expect(stepDurationSec(rock, 120, 0)).toBeCloseTo(0.25, 5);
    expect(stepDurationSec(slow, 120, 0)).toBeCloseTo(0.5 / 3, 5);
    expect(stepDurationSec(funk, 120, 0)).toBeCloseTo(0.125, 5);
  });

  it('recommends 2nd position for diatonic blues and 1st position for chromatic/jazz', () => {
    // C diatonic (0) + Blues -> G (7)
    expect(recommendJamKeyPc(0, false, 'blues')).toBe(7);
    // C chromatic (0) + Blues -> C (0)
    expect(recommendJamKeyPc(0, true, 'blues')).toBe(0);
    // C diatonic (0) + Jazz/Pop -> C (0)
    expect(recommendJamKeyPc(0, false, 'jazz_pop')).toBe(0);
    // A diatonic (9) + Blues -> E (4)
    expect(recommendJamKeyPc(9, false, 'blues')).toBe(4);
  });

  it('ensures every JAM_STYLE has valid drum pattern lengths (0 for drumless or stepsPerBar)', () => {
    expect(JAM_STYLES.length).toBe(16);
    for (const style of JAM_STYLES) {
      const steps = stepsPerBarOf(style);
      expect(style.drums.kick.length === 0 || style.drums.kick.length === steps).toBe(true);
      expect(style.drums.snare.length === 0 || style.drums.snare.length === steps).toBe(true);
      expect(style.drums.hat.length === 0 || style.drums.hat.length === steps).toBe(true);
      if (style.drums.ride) {
        expect(style.drums.ride.length).toBe(steps);
      }
    }
  });

  it('resolves arpeggio chord tones within playable accompaniment register', () => {
    const cmaj = { rootPc: 0, quality: 'maj' as const };
    const r = resolveArpeggioMidi(cmaj, 0);
    const t = resolveArpeggioMidi(cmaj, 1);
    const f = resolveArpeggioMidi(cmaj, 2);
    const o = resolveArpeggioMidi(cmaj, 3);
    expect(r).toBe(48); // C3
    expect(t).toBe(52); // E3
    expect(f).toBe(55); // G3
    expect(o).toBe(60); // C4
    expect(resolveArpeggioMidi(cmaj, 0, 12)).toBe(60);
  });

  it('smoothly voice-leads chord progressions to minimize register jumps', () => {
    const cMaj = { rootPc: 0, quality: 'maj' as const };
    const gMaj = { rootPc: 7, quality: 'maj' as const };
    const aMin = { rootPc: 9, quality: 'min' as const };
    const fMaj = { rootPc: 5, quality: 'maj' as const };

    const first = voiceLeadChordMidis(cMaj, null, 'full');
    const second = voiceLeadChordMidis(gMaj, first, 'full');
    const third = voiceLeadChordMidis(aMin, second, 'full');
    const fourth = voiceLeadChordMidis(fMaj, third, 'full');

    const dist = (a: number[], b: number[]) =>
      a.reduce((sum, n, idx) => sum + Math.abs(n - (b[idx] ?? n)), 0);

    // Voice-led transitions should be smoother than root-position jumps
    expect(dist(first, second)).toBeLessThanOrEqual(dist(first, chordVoicingMidis(gMaj, 'full')));
    expect(dist(second, third)).toBeLessThanOrEqual(8);
    expect(dist(third, fourth)).toBeLessThanOrEqual(8);
    for (const chordNotes of [first, second, third, fourth]) {
      expect(chordNotes[0]).toBeGreaterThanOrEqual(45);
      expect(chordNotes[chordNotes.length - 1]).toBeLessThanOrEqual(72);
    }
  });

  it('resolves style mix profiles with valid MIDI CC ranges', () => {
    for (const style of JAM_STYLES) {
      const mix = resolveStyleMixProfile(style);
      expect(mix.reverbComp).toBeGreaterThanOrEqual(0);
      expect(mix.reverbComp).toBeLessThanOrEqual(127);
      expect(mix.panComp).toBeGreaterThanOrEqual(0);
      expect(mix.panComp).toBeLessThanOrEqual(127);
      expect(mix.humanizeMs).toBeGreaterThanOrEqual(0);
    }
  });
});
