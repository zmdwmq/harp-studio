import { HarmonicaKey, HarmonicaType } from './harmonicaMap';
import type { PluginTabSong } from './pluginSystem';
import { parseJianpuTab } from './tabParser';

export type SongDifficultyLevel = 'beginner' | 'intermediate' | 'challenge';

export interface SongDifficultyAssessment {
  level: SongDifficultyLevel;
  label: string;
  reason: string;
}

export const SONG_DIFFICULTY_META: Record<
  SongDifficultyLevel,
  { label: string; badgeClass: string }
> = {
  beginner: {
    label: '入门',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  intermediate: {
    label: '进阶',
    badgeClass: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  challenge: {
    label: '挑战',
    badgeClass: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
  },
};

export function assessSongDifficulty(
  song: PluginTabSong,
  harmonicaType: HarmonicaType,
  harpKey: HarmonicaKey
): SongDifficultyAssessment {
  if (song.difficulty) {
    const label = SONG_DIFFICULTY_META[song.difficulty].label;
    const reason =
      song.difficulty === 'beginner'
        ? '适合单音起步'
        : song.difficulty === 'intermediate'
          ? '含换气/进阶节奏'
          : '含高阶压音或高速段落';
    return { level: song.difficulty, label, reason };
  }

  const notes = parseJianpuTab(
    song.notation,
    harmonicaType,
    harpKey,
    'richter',
    'solo',
    undefined,
    0,
    song.key ?? harpKey
  ).filter((n) => !n.isRest);

  if (notes.length === 0) {
    return { level: 'beginner', label: '入门', reason: '无压音 · 节奏平缓' };
  }

  let bendCount = 0;
  let maxBendDepth = 0;
  let overCount = 0;
  let slideCount = 0;
  let fastNoteCount = 0;

  for (const n of notes) {
    if (n.durationBeats < 0.35) fastNoteCount++;
    const m = n.mapped;
    if (!m) continue;
    if (m.bendDepth > 0) {
      bendCount++;
      if (m.bendDepth > maxBendDepth) maxBendDepth = m.bendDepth;
    }
    if (m.action === 'overblow' || m.action === 'overdraw') overCount++;
    if (m.action === 'slide_blow' || m.action === 'slide_draw') slideCount++;
  }

  const bendRatio = bendCount / notes.length;
  const bpm = song.bpm ?? 84;

  if (
    overCount > 0 ||
    maxBendDepth >= 2 ||
    bendRatio >= 0.22 ||
    bpm > 125 ||
    fastNoteCount >= 6
  ) {
    const reasons: string[] = [];
    if (overCount > 0) reasons.push('含超吹');
    else if (bendCount > 0) reasons.push('含深度压音');
    if (bpm > 125 || fastNoteCount >= 6) reasons.push(`快节奏 ${bpm} BPM`);
    return {
      level: 'challenge',
      label: '挑战',
      reason: reasons.join(' · ') || '高阶技巧',
    };
  }

  if (
    bendCount > 0 ||
    slideCount >= 3 ||
    bpm > 100 ||
    fastNoteCount > 0 ||
    notes.length >= 48
  ) {
    const reasons: string[] = [];
    if (bendCount > 0) reasons.push('含压音');
    else if (slideCount >= 3) reasons.push('含推键半音');
    if (bpm > 100) reasons.push(`${bpm} BPM`);
    if (reasons.length === 0) reasons.push('篇幅较长');
    return {
      level: 'intermediate',
      label: '进阶',
      reason: reasons.join(' · '),
    };
  }

  return {
    level: 'beginner',
    label: '入门',
    reason: '无压音 · 节奏平缓',
  };
}
