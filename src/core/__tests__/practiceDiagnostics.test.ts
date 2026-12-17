import { describe, expect, it } from 'vitest';
import { diagnoseLiveFrame, summarizePracticeDiagnostics } from '../practiceDiagnostics';
import { PracticeScorer, parseJianpuTab } from '../tabParser';
import type { PitchMatchResult } from '../harmonicaMap';

function makeMatch(overrides: Partial<PitchMatchResult>): PitchMatchResult {
  return {
    hole: 4,
    holeLabel: '4',
    action: 'blow',
    noteName: 'C5',
    targetMidi: 72,
    targetHz: 523.25,
    centsOffset: 0,
    ...overrides,
  };
}

describe('practiceDiagnostics', () => {
  const blow4Note = {
    isRest: false,
    targetMidi: 72,
    mapped: { hole: 4, holeLabel: '4', action: 'blow' as const, bendDepth: 0 },
  };

  const draw4Note = {
    isRest: false,
    targetMidi: 74,
    mapped: { hole: 4, holeLabel: '4', action: 'draw' as const, bendDepth: 0 },
  };

  const draw3BendNote = {
    isRest: false,
    targetMidi: 69,
    mapped: { hole: 3, holeLabel: '3', action: 'draw_bend' as const, bendDepth: 2 },
  };

  it('returns null when note is accurately matched or rest', () => {
    expect(
      diagnoseLiveFrame({
        note: blow4Note,
        match: makeMatch({ centsOffset: 10 }),
        rms: 0.08,
        confidence: 0.95,
      })
    ).toBeNull();

    expect(
      diagnoseLiveFrame({
        note: { isRest: true, targetMidi: 0, mapped: null },
        match: makeMatch({}),
      })
    ).toBeNull();
  });

  it('detects wrong_breath when hole matches but blow/draw is reversed', () => {
    const res = diagnoseLiveFrame({
      note: blow4Note,
      match: makeMatch({ hole: 4, action: 'draw', targetMidi: 74, noteName: 'D5' }),
    });
    expect(res?.kind).toBe('wrong_breath');
    expect(res?.message).toContain('吹/吸反了');
  });

  it('detects adjacent_hole with directional hint', () => {
    const rightHole = diagnoseLiveFrame({
      note: blow4Note,
      match: makeMatch({ hole: 5, action: 'blow', targetMidi: 76, noteName: 'E5' }),
    });
    expect(rightHole?.kind).toBe('adjacent_hole');
    expect(rightHole?.message).toContain('往左');

    const leftHole = diagnoseLiveFrame({
      note: blow4Note,
      match: makeMatch({ hole: 3, action: 'blow', targetMidi: 67, noteName: 'G4' }),
    });
    expect(leftHole?.kind).toBe('adjacent_hole');
    expect(leftHole?.message).toContain('往右');
  });

  it('detects hole_bleed when blowing audibly with low YIN confidence', () => {
    const res = diagnoseLiveFrame({
      note: blow4Note,
      match: null,
      rms: 0.04,
      confidence: 0.55,
    });
    expect(res?.kind).toBe('hole_bleed');
    expect(res?.label).toBe('疑似串孔');
  });

  it('detects accidental_bend on straight bendable draw/blow notes', () => {
    const flatDraw = diagnoseLiveFrame({
      note: draw4Note,
      match: makeMatch({ hole: 4, action: 'draw', targetMidi: 74, centsOffset: -35 }),
    });
    expect(flatDraw?.kind).toBe('accidental_bend');

    const bendAction = diagnoseLiveFrame({
      note: draw4Note,
      match: makeMatch({ hole: 4, action: 'draw_bend', targetMidi: 73, centsOffset: 0 }),
    });
    expect(bendAction?.kind).toBe('accidental_bend');
  });

  it('detects bend_depth when target bend is too shallow or too deep', () => {
    const shallow = diagnoseLiveFrame({
      note: draw3BendNote,
      match: makeMatch({ hole: 3, action: 'draw_bend', targetMidi: 70, centsOffset: 0 }),
    });
    expect(shallow?.kind).toBe('bend_depth');
    expect(shallow?.label).toBe('压音偏浅');

    const deep = diagnoseLiveFrame({
      note: draw3BendNote,
      match: makeMatch({ hole: 3, action: 'draw_bend', targetMidi: 68, centsOffset: 0 }),
    });
    expect(deep?.kind).toBe('bend_depth');
    expect(deep?.label).toBe('压音偏深');
  });

  it('ignores single-frame glitches in summary and aggregates PracticeScorer diagnostics', () => {
    const emptySummary = summarizePracticeDiagnostics([
      { noteLabel: '1(4+)', counts: { wrong_breath: 1 } },
    ]);
    expect(emptySummary).toHaveLength(0);

    const notes = parseJianpuTab('1 2', 'diatonic10', 'C');
    const scorer = new PracticeScorer();
    scorer.reset(notes);

    // Note 0 (1 = 4+): simulate 3 frames of 4- (wrong_breath)
    const wrongBreathMatch = makeMatch({ hole: 4, action: 'draw', targetMidi: 74, noteName: 'D5' });
    scorer.recordFrame(0.1, wrongBreathMatch, 0.05, 0.9);
    scorer.recordFrame(0.2, wrongBreathMatch, 0.05, 0.9);
    scorer.recordFrame(0.3, wrongBreathMatch, 0.05, 0.9);

    // Note 1 (2 = 4-): simulate 2 frames of hole bleed
    scorer.recordFrame(1.1, null, 0.04, 0.52);
    scorer.recordFrame(1.2, null, 0.04, 0.55);

    const report = scorer.buildReport('Test Song', 'movable');
    expect(report.diagnostics).toBeDefined();
    expect(report.diagnostics?.some((d) => d.kind === 'wrong_breath')).toBe(true);
    expect(report.diagnostics?.some((d) => d.kind === 'hole_bleed')).toBe(true);
  });
});
