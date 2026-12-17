import type { CompPlayMode } from './jamStyles';

export type JamSectionMode = 'auto' | 'verse_a' | 'chorus_b' | 'bridge_lift';

export type JamHumanizeRole = 'kick' | 'snare' | 'hat' | 'perc' | 'bass' | 'comp';

export interface JamBarSectionInfo {
  section: 'A' | 'B' | 'C';
  useSectionBComp: boolean;
  isSectionTransitionBar: boolean;
  energyScale: number;
}

/**
 * 确定性 32-bit PRNG (Mulberry32)，用于可复现的伴奏人性化与回归基线。
 */
export function createSeededRng(seed: number): () => number {
  let state = (Math.floor(seed) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 基于种子、小节与步进生成可复现的 [0, 1) 伪随机值（无状态，适合实时与离线共用）。
 */
export function seededUnit(seed: number, barIndex: number, step: number, salt = 0): number {
  const combined =
    ((Math.floor(seed) * 73856093) ^
      ((barIndex + 1) * 19349663) ^
      ((step + 1) * 83492791) ^
      ((salt + 1) * 2971215073)) >>>
    0;
  return createSeededRng(combined)();
}

/**
 * 根据段落模式与当前小节索引判定段落质感（A 主歌 / B 副歌 / C 过门抬升）。
 */
export function resolveJamBarSection(
  barIndex: number,
  sectionBStartBar = 8,
  mode: JamSectionMode = 'auto'
): JamBarSectionInfo {
  const safeStart = Math.max(1, Math.round(sectionBStartBar));
  if (mode === 'verse_a') {
    return {
      section: 'A',
      useSectionBComp: false,
      isSectionTransitionBar: (barIndex + 1) % 8 === 0,
      energyScale: 0.94,
    };
  }
  if (mode === 'chorus_b') {
    return {
      section: 'B',
      useSectionBComp: true,
      isSectionTransitionBar: (barIndex + 1) % 8 === 0,
      energyScale: 1.05,
    };
  }
  if (mode === 'bridge_lift') {
    return {
      section: 'C',
      useSectionBComp: true,
      isSectionTransitionBar: (barIndex + 1) % 4 === 0,
      energyScale: 1.1,
    };
  }

  // auto：前 safeStart 小节为 A 段，之后进入 B 段；每 8 小节末尾为段落过渡加花小节
  const inB = barIndex >= safeStart;
  return {
    section: inB ? 'B' : 'A',
    useSectionBComp: inB,
    isSectionTransitionBar: (barIndex + 1) % 8 === 0,
    energyScale: inB ? 1.04 : 0.96,
  };
}

const ROLE_SALT: Record<JamHumanizeRole, number> = {
  kick: 11,
  snare: 23,
  hat: 37,
  perc: 53,
  bass: 71,
  comp: 97,
};

/**
 * 计算角色感知的微时值偏移（秒，非负）与力度微调系数。
 */
export function computeHumanizedStepTiming(params: {
  seed: number;
  barIndex: number;
  step: number;
  stepsPerBar: number;
  maxMs: number;
  role: JamHumanizeRole;
  amount?: number;
}): { offsetSec: number; velocityFactor: number } {
  const amount = Math.max(0, Math.min(1, params.amount ?? 1));
  if (amount <= 0) {
    return { offsetSec: 0, velocityFactor: 1 };
  }

  const salt = ROLE_SALT[params.role];
  const uTime = seededUnit(params.seed, params.barIndex, params.step, salt);
  const uVel = seededUnit(params.seed, params.barIndex, params.step, salt + 101);

  // 军鼓轻微后仰 (laid-back)、底鼓与贝斯更紧致、踩镲/伴奏有自然呼吸
  const roleTimeScale =
    params.role === 'kick' || params.role === 'bass'
      ? 0.45
      : params.role === 'snare'
        ? 0.95
        : 0.75;
  const maxSec = Math.max(0, params.maxMs) / 1000;
  const offsetSec = uTime * maxSec * roleTimeScale * amount;

  // 踩镲与打击乐增加 8/16 分音符强弱拍波浪
  const beatWave =
    params.role === 'hat' || params.role === 'perc'
      ? params.step % 2 === 0
        ? 1.04
        : 0.9
      : 1.0;
  const randVel = 0.93 + uVel * 0.12;
  const velocityFactor = (1 - amount) * 1 + amount * beatWave * randVel;

  return { offsetSec, velocityFactor };
}

/**
 * 仅在吉他扫弦模式（strum_down / strum_up）下为和弦内各音添加自然的拨弦展开延迟。
 */
export function computeStrumSpreadSec(
  noteIndex: number,
  totalNotes: number,
  playMode?: CompPlayMode
): number {
  if (totalNotes <= 1) return 0;
  if (playMode === 'strum_down') {
    return noteIndex * 0.009;
  }
  if (playMode === 'strum_up') {
    return (totalNotes - 1 - noteIndex) * 0.009;
  }
  return 0;
}
