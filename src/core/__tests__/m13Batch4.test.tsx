import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TechniqueCoachModal } from '../../components/TechniqueCoachModal';
import { migrateProjectData } from '../projectSerializer';
import { analyzeHarmonicaTechnique } from '../techniqueCoach';
import { buildWeakHoleDrillPlan, isSlideHoleStat } from '../weakHoleDrill';

function appendTone(
  out: Float32Array,
  sampleRate: number,
  startSec: number,
  durSec: number,
  freqHz: number,
  amp = 0.25,
): void {
  const start = Math.floor(startSec * sampleRate);
  const count = Math.floor(durSec * sampleRate);
  for (let i = 0; i < count && start + i < out.length; i++) {
    const t = i / sampleRate;
    const env = Math.min(1, i / (sampleRate * 0.015)) * Math.min(1, (count - i) / (sampleRate * 0.015));
    out[start + i] += amp * env * Math.sin(2 * Math.PI * freqHz * t);
  }
}

describe('M13 Batch 4: chromatic technique coach, slide drill & project jamConfig', () => {
  it('computes 4 chromatic technique metrics from C4 -> C#4 (slide) -> C5 (octave leap) PCM', () => {
    const sr = 22050;
    const pcm = new Float32Array(sr * 2);
    // C4 (261.63Hz, hole 1 blow) -> C#4 (277.18Hz, hole 1 slide_blow) -> C5 (523.25Hz, hole 4/5 blow)
    appendTone(pcm, sr, 0.05, 0.45, 261.63);
    appendTone(pcm, sr, 0.56, 0.45, 277.18);
    appendTone(pcm, sr, 1.08, 0.45, 523.25);

    const report = analyzeHarmonicaTechnique(pcm, sr, {
      trackName: 'chromatic_test.wav',
      harmonicaType: 'chromatic12',
      harmonicaKey: 'C',
    });

    expect(report.chromatic).toBeDefined();
    expect(report.chromatic!.slideTransitionCount).toBeGreaterThanOrEqual(1);
    expect(report.chromatic!.slideCleanlinessScore).toBeGreaterThanOrEqual(0);
    expect(report.chromatic!.slideCleanlinessScore).toBeLessThanOrEqual(100);
    expect(report.chromatic!.octaveLeapCount).toBeGreaterThanOrEqual(1);
    expect(report.chromatic!.octaveAccuracyScore).toBeGreaterThanOrEqual(0);
    expect(report.chromatic!.repeatHoleBreathScore).toBeGreaterThanOrEqual(0);
    expect(report.chromatic!.vibratoScore).toBeGreaterThanOrEqual(0);

    const html = renderToStaticMarkup(
      <TechniqueCoachModal
        open={true}
        onClose={() => {}}
        tracks={[]}
        selectedTrackId={null}
        onSelectTrack={() => {}}
        report={report}
        onPreviewRegion={() => {}}
      />,
    );
    expect(html).toContain('半音阶专项评分');
    expect(html).toContain('推杆干净度');
    expect(html).toContain('八度跨度准度');
  });

  it('recognizes slide weak holes and builds natural-vs-slide contrast drills', () => {
    const slideStat = {
      key: '1_slide_blow',
      label: '1 孔推杆吹 (C#4)',
      frames: 15,
      avgCents: -24,
      avgAbsCents: 24,
      inTunePct: 55,
    };
    const naturalStat = {
      key: '5_blow',
      label: '5 孔吹 (C5)',
      frames: 18,
      avgCents: 3,
      avgAbsCents: 3,
      inTunePct: 95,
    };

    expect(isSlideHoleStat(slideStat)).toBe(true);
    expect(isSlideHoleStat(naturalStat)).toBe(false);

    const plan = buildWeakHoleDrillPlan({
      holeStats: [slideStat, naturalStat],
      harmonicaType: 'chromatic12',
      harpKey: 'C',
    });
    expect(plan).not.toBeNull();
    expect(plan!.title).toContain('薄弱推杆专项');
    expect(plan!.summary).toContain('推杆');
    // 1 孔自然吹 (1) 与 1 孔推杆吹 (#1) 交替
    expect(plan!.notation).toContain('1 #1 1 #1');
  });

  it('preserves valid jamConfig across migrateProjectData while staying compatible with legacy projects', () => {
    const legacy = migrateProjectData({
      version: 2,
      savedAt: '2026-12-01T00:00:00.000Z',
      harmonicaType: 'diatonic10',
      harmonicaKey: 'C',
      a4Hz: 440,
      backingTrack: null,
      backingParams: { volume: 0.8, tempoRate: 1, pitchSemitones: 0, loopEnabled: false, loopA: 0, loopB: 0 },
      tracks: [],
      customPresets: [],
    });
    expect(legacy.warnings).toHaveLength(0);
    expect(legacy.project.jamConfig).toBeUndefined();

    const withJam = migrateProjectData({
      version: 2,
      savedAt: '2026-12-10T00:00:00.000Z',
      harmonicaType: 'chromatic12',
      harmonicaKey: 'C',
      a4Hz: 442,
      backingTrack: null,
      backingParams: { volume: 0.8, tempoRate: 1, pitchSemitones: 0, loopEnabled: false, loopA: 0, loopB: 0 },
      tracks: [],
      customPresets: [],
      jamConfig: {
        styleId: 'jazz_swing',
        keyPc: 3,
        bpm: 120,
        progressionId: 'ii_v_i',
        volumes: { drums: 0.9, bass: 0.8, comp: 0.7 },
        master: 0.85,
        loops: 4,
      },
    });
    expect(withJam.warnings).toHaveLength(0);
    expect(withJam.project.jamConfig).toEqual({
      styleId: 'jazz_swing',
      keyPc: 3,
      bpm: 120,
      progressionId: 'ii_v_i',
      customText: undefined,
      volumes: { drums: 0.9, bass: 0.8, comp: 0.7 },
      master: 0.85,
      loops: 4,
    });
  });
});
