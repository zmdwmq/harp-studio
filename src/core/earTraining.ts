import {
  BreathAction,
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
  getHarmonicaLayout,
  midiToNoteName,
} from './harmonicaMap';

export type EarTrainingMode = 'single' | 'bend_focus' | 'bend_ladder' | 'interval_blues' | 'phrase_2';

export interface EarTrainingTarget {
  hole: number;
  holeLabel: string;
  action: BreathAction;
  midi: number;
  noteName: string;
  bendDepth: number;
  actionLabel: string;
}

export interface EarTrainingQuestion {
  id: string;
  mode: EarTrainingMode;
  targets: EarTrainingTarget[];
}

export interface HoleAccuracyStat {
  key: string;
  holeLabel: string;
  action: BreathAction;
  actionLabel: string;
  attempts: number;
  hits: number;
  avgAbsCents: number;
  lastCents: number;
}

export function formatEarActionLabel(action: BreathAction, bendDepth = 0): string {
  switch (action) {
    case 'blow':
      return '吹';
    case 'draw':
      return '吸';
    case 'slide_blow':
      return '推杆吹';
    case 'slide_draw':
      return '推杆吸';
    case 'draw_bend':
      return `吸压${Math.max(1, bendDepth)}`;
    case 'blow_bend':
      return `吹压${Math.max(1, bendDepth)}`;
    case 'overblow':
      return '超吹';
    case 'overdraw':
      return '超吸';
  }
}

export function buildEarTrainingPool(
  harmonicaType: HarmonicaType,
  harpKey: HarmonicaKey,
  diatonicTuning: DiatonicTuning = 'richter',
  chromaticTuning: ChromaticTuning = 'solo',
  customHolesC?: HarmonicaHole[],
  mode: EarTrainingMode = 'single'
): EarTrainingTarget[] {
  const layout = getHarmonicaLayout(
    harmonicaType,
    harpKey,
    diatonicTuning,
    chromaticTuning,
    customHolesC
  );

  const naturalTargets: EarTrainingTarget[] = [];
  const bendOrSlideTargets: EarTrainingTarget[] = [];

  for (const h of layout) {
    naturalTargets.push({
      hole: h.hole,
      holeLabel: h.holeLabel,
      action: 'blow',
      midi: h.blowMidi,
      noteName: midiToNoteName(h.blowMidi),
      bendDepth: 0,
      actionLabel: '吹',
    });
    naturalTargets.push({
      hole: h.hole,
      holeLabel: h.holeLabel,
      action: 'draw',
      midi: h.drawMidi,
      noteName: midiToNoteName(h.drawMidi),
      bendDepth: 0,
      actionLabel: '吸',
    });

    if (h.drawBendMidis?.length) {
      h.drawBendMidis.forEach((m, idx) => {
        bendOrSlideTargets.push({
          hole: h.hole,
          holeLabel: h.holeLabel,
          action: 'draw_bend',
          midi: m,
          noteName: midiToNoteName(m),
          bendDepth: idx + 1,
          actionLabel: formatEarActionLabel('draw_bend', idx + 1),
        });
      });
    }
    if (h.blowBendMidis?.length) {
      h.blowBendMidis.forEach((m, idx) => {
        bendOrSlideTargets.push({
          hole: h.hole,
          holeLabel: h.holeLabel,
          action: 'blow_bend',
          midi: m,
          noteName: midiToNoteName(m),
          bendDepth: idx + 1,
          actionLabel: formatEarActionLabel('blow_bend', idx + 1),
        });
      });
    }
    if (h.slideBlowMidi !== undefined) {
      bendOrSlideTargets.push({
        hole: h.hole,
        holeLabel: h.holeLabel,
        action: 'slide_blow',
        midi: h.slideBlowMidi,
        noteName: midiToNoteName(h.slideBlowMidi),
        bendDepth: 0,
        actionLabel: '推杆吹',
      });
    }
    if (h.slideDrawMidi !== undefined) {
      bendOrSlideTargets.push({
        hole: h.hole,
        holeLabel: h.holeLabel,
        action: 'slide_draw',
        midi: h.slideDrawMidi,
        noteName: midiToNoteName(h.slideDrawMidi),
        bendDepth: 0,
        actionLabel: '推杆吸',
      });
    }
  }

  if (mode === 'bend_ladder') {
    const pureBends = bendOrSlideTargets.filter(
      (t) => t.action === 'draw_bend' || t.action === 'blow_bend'
    );
    if (pureBends.length > 0) return pureBends;
  }
  if ((mode === 'bend_focus' || mode === 'bend_ladder') && bendOrSlideTargets.length > 0) {
    return bendOrSlideTargets;
  }
  return naturalTargets;
}

function getTargetStatKey(target: EarTrainingTarget): string {
  return `${target.holeLabel}_${target.action}_${target.bendDepth}`;
}

function pickWeightedTarget(
  pool: EarTrainingTarget[],
  rng: () => number,
  statsMap?: Record<string, HoleAccuracyStat>
): EarTrainingTarget {
  if (!statsMap || Object.keys(statsMap).length === 0) {
    return pool[Math.floor(rng() * pool.length)];
  }
  const weights = pool.map((t) => {
    const st = statsMap[getTargetStatKey(t)];
    if (!st || st.attempts === 0) return 1.5;
    const hitRate = st.hits / st.attempts;
    const weakness = 1 - hitRate; // 0..1
    const centsPenalty = Math.min(1, st.avgAbsCents / 40);
    return 1 + weakness * 3 + centsPenalty;
  });
  const total = weights.reduce((s, w) => s + w, 0);
  let r = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

export function generateEarTrainingQuestion(
  pool: EarTrainingTarget[],
  mode: EarTrainingMode,
  rng: () => number = Math.random,
  statsMap?: Record<string, HoleAccuracyStat>,
  weakOnly = false
): EarTrainingQuestion {
  let safePool = pool.length > 0 ? pool : [];
  if (weakOnly && statsMap && safePool.length > 0) {
    const weakSubset = safePool.filter((t) => {
      const st = statsMap[getTargetStatKey(t)];
      return !st || st.attempts === 0 || st.hits / st.attempts < 0.8 || st.avgAbsCents > 18;
    });
    if (weakSubset.length > 0) {
      safePool = weakSubset;
    }
  }
  if (safePool.length === 0) {
    return {
      id: `eq-${Date.now()}`,
      mode,
      targets: [],
    };
  }
  const first = pickWeightedTarget(safePool, rng, statsMap);
  if (mode === 'interval_blues' && safePool.length > 1) {
    // 音程/布鲁斯听辨：优先挑选相差 3, 4, 5, 6, 7, 10, 12 半音的目标音作为第二音
    const bluesIntervals = new Set([3, 4, 5, 6, 7, 10, 12]);
    const intervalCandidates = safePool.filter(
      (t) => t.midi !== first.midi && bluesIntervals.has(Math.abs(t.midi - first.midi))
    );
    const secondPool =
      intervalCandidates.length > 0
        ? intervalCandidates
        : safePool.filter((t) => t.midi !== first.midi);
    const second =
      secondPool.length > 0 ? pickWeightedTarget(secondPool, rng, statsMap) : first;
    return {
      id: `eq-${Date.now()}-${Math.floor(rng() * 1000)}`,
      mode,
      targets: [first, second],
    };
  }
  if (mode !== 'phrase_2' || safePool.length === 1) {
    return {
      id: `eq-${Date.now()}-${Math.floor(rng() * 1000)}`,
      mode,
      targets: [first],
    };
  }

  // 二音短句优先挑选音高接近（<= 7 半音）的第二个目标音，更符合真实吹奏习惯
  const nearby = safePool.filter(
    (t) => t.midi !== first.midi && Math.abs(t.midi - first.midi) <= 7
  );
  const secondPool = nearby.length > 0 ? nearby : safePool.filter((t) => t.midi !== first.midi);
  const second =
    secondPool.length > 0 ? pickWeightedTarget(secondPool, rng, statsMap) : first;

  return {
    id: `eq-${Date.now()}-${Math.floor(rng() * 1000)}`,
    mode,
    targets: [first, second],
  };
}

export function evaluateEarTrainingMatch(
  target: EarTrainingTarget,
  match: PitchMatchResult | null,
  toleranceCents = 40
): { hit: boolean; absCents: number } {
  if (!match) return { hit: false, absCents: 99 };
  const absCents = Math.abs(match.centsOffset);
  const sameNote =
    match.targetMidi === target.midi ||
    (match.hole === target.hole && match.action === target.action);
  return {
    hit: sameNote && absCents <= toleranceCents,
    absCents: Math.round(absCents),
  };
}

export function updateHoleAccuracyStats(
  prev: Record<string, HoleAccuracyStat>,
  target: EarTrainingTarget,
  hit: boolean,
  absCents: number
): Record<string, HoleAccuracyStat> {
  const statKey = `${target.holeLabel}_${target.action}_${target.bendDepth}`;
  const existing = prev[statKey];
  const nextAttempts = (existing?.attempts ?? 0) + 1;
  const nextHits = (existing?.hits ?? 0) + (hit ? 1 : 0);
  const clampedCents = Math.min(99, Math.max(0, Math.round(absCents)));
  const nextAvg = existing
    ? Math.round((existing.avgAbsCents * existing.attempts + clampedCents) / nextAttempts)
    : clampedCents;

  return {
    ...prev,
    [statKey]: {
      key: statKey,
      holeLabel: target.holeLabel,
      action: target.action,
      actionLabel: target.actionLabel,
      attempts: nextAttempts,
      hits: nextHits,
      avgAbsCents: nextAvg,
      lastCents: clampedCents,
    },
  };
}
