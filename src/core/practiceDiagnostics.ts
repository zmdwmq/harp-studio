import { BreathAction, PitchMatchResult } from './harmonicaMap';

export type PracticeDiagnosticKind =
  | 'wrong_breath'
  | 'adjacent_hole'
  | 'hole_bleed'
  | 'accidental_bend'
  | 'bend_depth';

export interface DiagnosticMappedTarget {
  hole: number;
  holeLabel: string;
  action: BreathAction;
  bendDepth: number;
}

export interface DiagnosticNoteRef {
  isRest?: boolean;
  targetMidi: number;
  mapped: DiagnosticMappedTarget | null;
}

export interface LiveDiagnosticResult {
  kind: PracticeDiagnosticKind;
  label: string;
  message: string;
}

export interface PracticeDiagnosticSummary {
  kind: PracticeDiagnosticKind;
  title: string;
  count: number;
  tip: string;
  exampleNotes: string[];
}

function actionLabel(action: BreathAction): string {
  switch (action) {
    case 'blow':
    case 'slide_blow':
      return '吹气';
    case 'draw':
    case 'slide_draw':
      return '吸气';
    case 'draw_bend':
      return '吸音压音';
    case 'blow_bend':
      return '吹音压音';
    case 'overblow':
      return '超吹';
    case 'overdraw':
      return '超吸';
  }
}

function isLikelyBendableHole(hole: number, action: BreathAction): boolean {
  if (action === 'draw' && hole >= 1 && hole <= 6) return true;
  if (action === 'blow' && hole >= 8 && hole <= 10) return true;
  return false;
}

function isNoteMatched(note: DiagnosticNoteRef, match: PitchMatchResult | null): boolean {
  if (note.isRest || !match) return false;
  const isBendTarget = Boolean(note.mapped && note.mapped.bendDepth > 0);
  const hitByMidi = match.targetMidi === note.targetMidi;
  const hitByHole =
    !isBendTarget &&
    note.mapped !== null &&
    match.hole === note.mapped.hole &&
    match.action === note.mapped.action;
  return (hitByMidi || hitByHole) && Math.abs(match.centsOffset) <= 45;
}

/**
 * 针对单帧实时识别结果进行口琴技法与孔位错误诊断。
 * 返回 null 表示命中或静音/无需提示。
 */
export function diagnoseLiveFrame(input: {
  note: DiagnosticNoteRef;
  match: PitchMatchResult | null;
  rms?: number;
  confidence?: number;
}): LiveDiagnosticResult | null {
  const { note, match, rms, confidence } = input;
  if (note.isRest) return null;

  // 有明显吹奏音量但 YIN 置信度不足（常见于同时吹响两个邻孔或杂音）
  if (!match) {
    if (
      rms !== undefined &&
      rms >= 0.018 &&
      confidence !== undefined &&
      confidence < 0.78
    ) {
      return {
        kind: 'hole_bleed',
        label: '疑似串孔',
        message: '检测到杂音或同时吹响邻孔，请收小嘴型只吹单孔',
      };
    }
    return null;
  }

  const mapped = note.mapped;

  // 直音在可压音孔位上明显偏低（-25¢ 及以上），优先提示可能误压音
  if (
    mapped &&
    mapped.bendDepth === 0 &&
    match.targetMidi === note.targetMidi &&
    match.centsOffset <= -25 &&
    isLikelyBendableHole(mapped.hole, mapped.action)
  ) {
    return {
      kind: 'accidental_bend',
      label: '疑似误压音',
      message: '音偏低了，可能是喉咙太紧不小心压音，放松口腔保持平稳气息',
    };
  }

  // 已命中目标音，无需纠错提示
  if (isNoteMatched(note, match)) return null;

  if (!mapped) return null;

  // 1. 目标是压音时，检查压音深度（偏高=没压到位，偏低=压过头）
  if (mapped.bendDepth > 0 && match.hole === mapped.hole) {
    if (match.targetMidi > note.targetMidi || (match.targetMidi === note.targetMidi && match.centsOffset > 25)) {
      return {
        kind: 'bend_depth',
        label: '压音偏浅',
        message: '压音还没到位，舌根再微沉一点把音往下带',
      };
    }
    if (match.targetMidi < note.targetMidi || (match.targetMidi === note.targetMidi && match.centsOffset < -25)) {
      return {
        kind: 'bend_depth',
        label: '压音偏深',
        message: '压音过头了，稍微放松一点舌位让音高回升',
      };
    }
  }

  // 2. 同孔但吹吸或动作不同
  if (match.hole === mapped.hole && match.action !== mapped.action) {
    if (
      mapped.bendDepth === 0 &&
      (match.action === 'draw_bend' || match.action === 'blow_bend')
    ) {
      return {
        kind: 'accidental_bend',
        label: '疑似误压音',
        message: '音偏低了，可能是喉咙太紧不小心压音，放松口腔保持平稳气息',
      };
    }
    const targetIsBlow = mapped.action === 'blow' || mapped.action === 'slide_blow';
    const targetIsDraw = mapped.action === 'draw' || mapped.action === 'slide_draw';
    const actualIsBlow = match.action === 'blow' || match.action === 'slide_blow';
    const actualIsDraw = match.action === 'draw' || match.action === 'slide_draw';
    if ((targetIsBlow && actualIsDraw) || (targetIsDraw && actualIsBlow)) {
      return {
        kind: 'wrong_breath',
        label: '吹吸反了',
        message: `孔位对了但吹/吸反了（目标 ${mapped.hole} 孔${actionLabel(mapped.action)}，你${actionLabel(match.action)}了）`,
      };
    }
  }

  // 3. 同一音高但明显偏低（非压音音符在可压音孔位上偏低 25~140 音分）
  if (
    mapped.bendDepth === 0 &&
    match.targetMidi === note.targetMidi &&
    match.centsOffset <= -25 &&
    isLikelyBendableHole(mapped.hole, mapped.action)
  ) {
    return {
      kind: 'accidental_bend',
      label: '疑似误压音',
      message: '音偏低了，可能是喉咙太紧不小心压音，放松口腔保持平稳气息',
    };
  }

  // 4. 同吹吸方向但偏了一孔
  if (
    Math.abs(match.hole - mapped.hole) === 1 &&
    actionLabel(match.action) === actionLabel(mapped.action)
  ) {
    const moveDir = match.hole > mapped.hole ? '左' : '右';
    return {
      kind: 'adjacent_hole',
      label: '偏了一孔',
      message: `偏了一孔（目标 ${mapped.hole} 孔，吹到 ${match.hole} 孔去了，琴身往${moveDir}微移一点）`,
    };
  }

  return null;
}

const DIAGNOSTIC_META: Record<
  PracticeDiagnosticKind,
  { title: string; tip: string }
> = {
  wrong_breath: {
    title: '吹 / 吸方向混淆',
    tip: '部分音符孔位找对了但吹吸搞反，建议看清蓝色(+)为吹、橙色(-)为吸，先放慢 BPM 练吹吸切换。',
  },
  adjacent_hole: {
    title: '邻孔偏移（找孔不准）',
    tip: '多次吹到目标孔的隔壁孔，建议用“单音滑行”放慢速度，记住相邻孔位的嘴型移动距离。',
  },
  hole_bleed: {
    title: '疑似串孔 / 双音杂音',
    tip: '吹奏时出现低置信度杂音，通常是不小心同时含住了相邻孔，建议收窄口型或尝试舌堵法聚焦单孔。',
  },
  accidental_bend: {
    title: '直音疑似误压音',
    tip: '不需要压音的音符出现明显偏低，注意不要含太浅或喉咙用力吸气，保持口腔打开、气息平稳。',
  },
  bend_depth: {
    title: '压音深度不稳定',
    tip: '压音音符偏高或压过头，建议打开“听音与压音训练”对照音准条微调舌根高度。',
  },
};

/**
 * 将练琴过程中各音符累计的帧级诊断计数汇总为可执行的练习报告建议。
 */
export function summarizePracticeDiagnostics(
  noteCounts: {
    noteLabel: string;
    counts: Partial<Record<PracticeDiagnosticKind, number>>;
  }[]
): PracticeDiagnosticSummary[] {
  const totals = new Map<PracticeDiagnosticKind, { count: number; notes: Set<string> }>();

  for (const item of noteCounts) {
    for (const [k, v] of Object.entries(item.counts) as [PracticeDiagnosticKind, number | undefined][]) {
      if (!v || v < 2) continue; // 忽略偶发 1 帧抖动
      const entry = totals.get(k) ?? { count: 0, notes: new Set<string>() };
      entry.count += v;
      if (item.noteLabel) entry.notes.add(item.noteLabel);
      totals.set(k, entry);
    }
  }

  return Array.from(totals.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 4)
    .map(([kind, data]) => ({
      kind,
      title: DIAGNOSTIC_META[kind].title,
      count: data.count,
      tip: DIAGNOSTIC_META[kind].tip,
      exampleNotes: Array.from(data.notes).slice(0, 4),
    }));
}
