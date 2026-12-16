import { JAM_STYLES, JamStyle, JamStyleId } from './jamStyles';

export interface JamStyleFingerprint {
  id: JamStyleId;
  beatsPerBar: number;
  stepsPerBeat: number;
  swingRatio: number;
  defaultBpm: number;
  hasDrums: boolean;
  drumPatternKey: string;
  drumDensity: number;
  bassDensity: number;
  bassStepsKey: string;
  compDensity: number;
  compModeKey: string;
  compTone: string;
  arpeggioSustain: boolean;
  hasPad: boolean;
  hasCompB: boolean;
  gmCompProgram: number;
  gmBassProgram: number;
}

function activeStepsFromString(pattern: string | undefined): string {
  if (!pattern) return '';
  const idx: number[] = [];
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch !== '.' && ch !== ' ') idx.push(i);
  }
  return idx.join(',');
}

function jaccardDistance(setA: string[], setB: string[]): number {
  const a = new Set(setA.filter(Boolean));
  const b = new Set(setB.filter(Boolean));
  if (a.size === 0 && b.size === 0) return 0;
  let inter = 0;
  a.forEach((v) => {
    if (b.has(v)) inter += 1;
  });
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : 1 - inter / union;
}

export function extractJamStyleFingerprint(style: JamStyle): JamStyleFingerprint {
  const totalSteps = Math.max(1, style.beatsPerBar * style.stepsPerBeat);
  const kick = activeStepsFromString(style.drums.kick);
  const snare = activeStepsFromString(style.drums.snare);
  const hat = activeStepsFromString(style.drums.hat);
  const ride = activeStepsFromString(style.drums.ride);
  const drumHits =
    (kick ? kick.split(',').length : 0) +
    (snare ? snare.split(',').length : 0) +
    (hat ? hat.split(',').length : 0) +
    (ride ? ride.split(',').length : 0);

  const compModes = Array.from(
    new Set(style.comp.map((c) => `${c.mode ?? 'block'}:${c.voicing}`)),
  ).sort();

  return {
    id: style.id,
    beatsPerBar: style.beatsPerBar,
    stepsPerBeat: style.stepsPerBeat,
    swingRatio: style.swingRatio,
    defaultBpm: style.defaultBpm,
    hasDrums: drumHits > 0,
    drumPatternKey: `k[${kick}]|s[${snare}]|h[${hat}]|r[${ride}]`,
    drumDensity: drumHits / totalSteps,
    bassDensity: style.bass.length / totalSteps,
    bassStepsKey: style.bass.map((b) => `${b.step}:${String(b.tone)}`).join(','),
    compDensity: style.comp.length / totalSteps,
    compModeKey: `${compModes.join('+')}|steps=${style.comp.map((c) => c.step).join(',')}`,
    compTone: style.compTone,
    arpeggioSustain: Boolean(style.arpeggioSustain),
    hasPad: Boolean(style.pad && style.pad.length > 0),
    hasCompB: Boolean(style.compB && style.compB.length > 0),
    gmCompProgram: style.gm?.comp ?? 0,
    gmBassProgram: style.gm?.bass ?? 33,
  };
}

export function computeJamStyleDistance(
  a: JamStyleFingerprint,
  b: JamStyleFingerprint,
): number {
  if (a.id === b.id) return 0;

  // 1. Drum groove distance (0..1)
  const drumJaccard = jaccardDistance(
    a.drumPatternKey.split(/[|,]/),
    b.drumPatternKey.split(/[|,]/),
  );
  const drumPresenceDiff = a.hasDrums !== b.hasDrums ? 1 : 0;
  const drumDensityDiff = Math.min(1, Math.abs(a.drumDensity - b.drumDensity) / 1.5);
  const drumDist = 0.55 * drumJaccard + 0.25 * drumPresenceDiff + 0.2 * drumDensityDiff;

  // 2. Bass groove distance (0..1)
  const bassJaccard = jaccardDistance(
    a.bassStepsKey.split(','),
    b.bassStepsKey.split(','),
  );
  const bassDensityDiff = Math.min(1, Math.abs(a.bassDensity - b.bassDensity) / 0.8);
  const bassDist = 0.75 * bassJaccard + 0.25 * bassDensityDiff;

  // 3. Comp texture & arrangement layer distance (0..1)
  const compJaccard = jaccardDistance(
    a.compModeKey.split(/[+,=]/),
    b.compModeKey.split(/[+,=]/),
  );
  const compToneDiff = a.compTone !== b.compTone ? 1 : 0;
  const sustainDiff = a.arpeggioSustain !== b.arpeggioSustain ? 1 : 0;
  const padDiff = a.hasPad !== b.hasPad ? 1 : 0;
  const compBDiff = a.hasCompB !== b.hasCompB ? 1 : 0;
  const compDist =
    0.45 * compJaccard +
    0.25 * compToneDiff +
    0.1 * sustainDiff +
    0.1 * padDiff +
    0.1 * compBDiff;

  // 4. Meter, swing, tempo & GM instrumentation distance (0..1)
  const meterDiff = a.beatsPerBar !== b.beatsPerBar || a.stepsPerBeat !== b.stepsPerBeat ? 1 : 0;
  const swingDiff = Math.min(1, Math.abs(a.swingRatio - b.swingRatio) / 0.17);
  const bpmDiff = Math.min(1, Math.abs(a.defaultBpm - b.defaultBpm) / 60);
  const gmDiff =
    (a.gmCompProgram !== b.gmCompProgram ? 0.65 : 0) +
    (a.gmBassProgram !== b.gmBassProgram ? 0.35 : 0);
  const feelDist = 0.3 * meterDiff + 0.2 * swingDiff + 0.15 * bpmDiff + 0.35 * gmDiff;

  return Number(
    (0.28 * drumDist + 0.2 * bassDist + 0.28 * compDist + 0.24 * feelDist).toFixed(4),
  );
}

export interface StyleAuditPair {
  a: JamStyleId;
  b: JamStyleId;
  distance: number;
}

export interface StyleAuditReport {
  styleCount: number;
  pairsChecked: number;
  minDistance: number;
  closestPair: StyleAuditPair | null;
  violations: StyleAuditPair[];
}

export function auditAllJamStyles(minThreshold = 0.22): StyleAuditReport {
  const fps = JAM_STYLES.map(extractJamStyleFingerprint);
  let minDistance = 1;
  let closestPair: StyleAuditPair | null = null;
  const violations: StyleAuditPair[] = [];
  let pairsChecked = 0;

  for (let i = 0; i < fps.length; i += 1) {
    for (let j = i + 1; j < fps.length; j += 1) {
      const distance = computeJamStyleDistance(fps[i], fps[j]);
      pairsChecked += 1;
      const pair: StyleAuditPair = { a: fps[i].id, b: fps[j].id, distance };
      if (distance < minDistance) {
        minDistance = distance;
        closestPair = pair;
      }
      if (distance < minThreshold) {
        violations.push(pair);
      }
    }
  }

  return {
    styleCount: fps.length,
    pairsChecked,
    minDistance,
    closestPair,
    violations,
  };
}
