import {
  BreathAction,
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  getHarmonicaLayout,
  midiToJianpuParts,
} from './harmonicaMap';
import type { HoleDiagnosticStat } from './pluginSystem';

export interface WeakHoleDrillPlan {
  id: string;
  title: string;
  notation: string;
  songKey: HarmonicaKey;
  bpm: number;
  weakLabels: string[];
  summary: string;
}

function formatJianpuToken(midi: number, harpKey: HarmonicaKey, harmonicaType: HarmonicaType): string {
  const parts = midiToJianpuParts(midi, harpKey, harmonicaType);
  if (parts.octaveDiff > 0) return `${parts.label}${"'".repeat(parts.octaveDiff)}`;
  if (parts.octaveDiff < 0) return `${parts.label}${','.repeat(-parts.octaveDiff)}`;
  return parts.label;
}

function resolveMidiForHoleAction(hole: HarmonicaHole, action: BreathAction): number | null {
  switch (action) {
    case 'blow':
      return hole.blowMidi;
    case 'draw':
      return hole.drawMidi;
    case 'draw_bend':
      return hole.drawBendMidis?.[0] ?? hole.drawMidi;
    case 'blow_bend':
      return hole.blowBendMidis?.[0] ?? hole.blowMidi;
    case 'overblow':
      return hole.overblowMidi ?? hole.blowMidi;
    case 'overdraw':
      return hole.overdrawMidi ?? hole.drawMidi;
    case 'slide_blow':
      return hole.slideBlowMidi ?? hole.blowMidi;
    case 'slide_draw':
      return hole.slideDrawMidi ?? hole.drawMidi;
    default:
      return null;
  }
}

export function isSlideHoleStat(stat: HoleDiagnosticStat): boolean {
  return stat.key.includes('slide_') || stat.label.includes('推杆');
}

export function selectWeakestHoleStats(
  holeStats: HoleDiagnosticStat[],
  maxHoles = 4,
): HoleDiagnosticStat[] {
  if (!holeStats.length) return [];
  const scored = [...holeStats].sort((a, b) => {
    const aScore = (100 - a.inTunePct) * 1.4 + a.avgAbsCents;
    const bScore = (100 - b.inTunePct) * 1.4 + b.avgAbsCents;
    return bScore - aScore;
  });
  const weak = scored.filter((h) => h.inTunePct < 85 || h.avgAbsCents >= 12);
  return (weak.length > 0 ? weak : scored).slice(0, maxHoles);
}

/**
 * 根据练琴准音率仪表盘的孔位偏差统计，一键生成针对性跟吹专项练习曲目。
 */
export function buildWeakHoleDrillPlan(params: {
  holeStats: HoleDiagnosticStat[];
  harmonicaType: HarmonicaType;
  harpKey: HarmonicaKey;
  diatonicTuning?: DiatonicTuning;
  chromaticTuning?: ChromaticTuning;
  customHolesC?: HarmonicaHole[];
  maxHoles?: number;
}): WeakHoleDrillPlan | null {
  const {
    holeStats,
    harmonicaType,
    harpKey,
    diatonicTuning = 'richter',
    chromaticTuning = 'solo',
    customHolesC,
    maxHoles = 4,
  } = params;

  const picked = selectWeakestHoleStats(holeStats, maxHoles);
  if (picked.length === 0) return null;

  const holes = getHarmonicaLayout(
    harmonicaType,
    harpKey,
    diatonicTuning,
    chromaticTuning,
    customHolesC,
  );
  if (holes.length === 0) return null;

  const bars: string[] = [];
  const weakLabels: string[] = [];

  for (const stat of picked) {
    const sepIdx = stat.key.indexOf('_');
    const holePart = sepIdx >= 0 ? stat.key.slice(0, sepIdx) : stat.key;
    const actionPart = (sepIdx >= 0 ? stat.key.slice(sepIdx + 1) : 'blow') as BreathAction;

    const holeObj =
      holes.find((h) => h.holeLabel === holePart || String(h.hole) === holePart) ?? holes[0];
    const targetMidi = resolveMidiForHoleAction(holeObj, actionPart);
    if (targetMidi === null) continue;

    // 使用同孔或邻孔自然音作为呼吸/指法过渡参照音，强化音准记忆
    const neighborMidi =
      actionPart === 'blow'
        ? holeObj.drawMidi
        : actionPart === 'draw'
          ? holeObj.blowMidi
          : actionPart.includes('draw')
            ? holeObj.drawMidi
            : holeObj.blowMidi;

    const targetTok = formatJianpuToken(targetMidi, harpKey, harmonicaType);
    const neighborTok = formatJianpuToken(neighborMidi, harpKey, harmonicaType);
    if (actionPart === 'slide_blow' || actionPart === 'slide_draw') {
      // 自然音 <-> 推杆音交替对比，专练推杆按放干净度与音准
      bars.push(`${neighborTok} ${targetTok} ${neighborTok} ${targetTok}`);
    } else {
      bars.push(`${targetTok} ${targetTok} ${neighborTok} ${targetTok}`);
    }
    weakLabels.push(stat.label);
  }

  if (bars.length === 0) return null;

  const hasSlideWeak = picked.some(isSlideHoleStat);
  return {
    id: `weak_drill_${Date.now()}`,
    title: `${hasSlideWeak ? '薄弱推杆专项：' : '薄弱孔专项：'}${weakLabels.slice(0, 3).join(' · ')}`,
    notation: bars.join(' | '),
    songKey: harpKey,
    bpm: 68,
    weakLabels,
    summary: hasSlideWeak
      ? `针对 ${weakLabels.join('、')} 生成 ${bars.length} 小节自然/推杆对比交替专项训练`
      : `针对 ${weakLabels.join('、')} 生成 ${bars.length} 小节稳音与换气对比训练`,
  };
}
