import type { HarmonicaKey } from './harmonicaMap';
import type { JamProgressionId, JamStyleId } from './jamStyles';
import type { PluginTabSong } from './pluginSystem';

export type BluesTechniqueTag =
  | '单音与把位'
  | '压音入门'
  | '蓝调音阶'
  | '颤音律动'
  | '经典 Riff'
  | '十二小节实战';

export interface BluesCourseSongEntry extends PluginTabSong {
  step: number;
  techniqueTag: BluesTechniqueTag;
  focus: string;
  techniqueTip: string;
  key: HarmonicaKey;
  jamStyleId: JamStyleId;
  jamProgressionId: JamProgressionId;
}

export const BLUES_COURSE_DONE_STORAGE_KEY = 'harpstudio_blues_course_done_v1';

/**
 * 布鲁斯 / Cross Harp（二把位）专项课程（C 调十孔口琴演奏 G 调布鲁斯）
 * 全部曲目均配套 Jam Band 12 小节布鲁斯伴奏（blues12 / blues12_quick）。
 */
export const BLUES_CROSS_HARP_SONGS: readonly BluesCourseSongEntry[] = [
  {
    id: 'blues_ch_01_root_groove',
    step: 1,
    techniqueTag: '单音与把位',
    title: 'Cross Harp 第1课 · 二把位根音与 b7 律动',
    focus: '用 C 调十孔吹奏 G 调二把位：稳定 2 吸（1）根音与 5 吸（b7）属七色彩',
    techniqueTip: '舌尖轻贴下齿背，喉咙打开深吸 2 孔，避免 2 吸音高偏低；5 吸轻巧点出 b7。',
    bpm: 76,
    harmonicaType: 'diatonic10',
    key: 'G',
    author: 'HarpStudio Blues',
    notation:
      '1(2) 1 5, | 1(2) b7(1) 5(1) | 4 5 b7 5 | 1(2) 0(2) | 1 5 b7 1\' | b7 5 4 1 | 5, 1 b7 5 | 1(4)',
    jamStyleId: 'blues_shuffle',
    jamProgressionId: 'blues12',
  },
  {
    id: 'blues_ch_02_4draw_bend',
    step: 2,
    techniqueTag: '压音入门',
    title: 'Cross Harp 第2课 · 4孔压音（#4 蓝调经过音）',
    focus: '掌握 4 孔吸气半音压音（#4/b5），练出经典蓝调下滑音（Blue Note）',
    techniqueTip: '先稳吹 4 吸（5），舌根微后缩发“啊→呜”口型顺滑压出 #4，再放松回到 4 吹（4）。',
    bpm: 72,
    harmonicaType: 'diatonic10',
    key: 'G',
    author: 'HarpStudio Blues',
    notation:
      '5(2) #4(1) 4(1) | 5 #4 4 1 | 4 5 #4 5 | 4(2) 1(2) | 5 #4 4 b3 | 1 4 5 #4 | 5(1.5) #4(0.5) 4 1 | 1(4)',
    jamStyleId: 'slow_blues',
    jamProgressionId: 'blues12',
  },
  {
    id: 'blues_ch_03_3draw_bend',
    step: 3,
    techniqueTag: '蓝调音阶',
    title: 'Cross Harp 第3课 · 3孔压音（b3 布鲁斯灵魂音）',
    focus: '打通 3 吸半音压音 b3 与 2 吸根音的呼应，构建完整 G 布鲁斯五声音阶',
    techniqueTip: '3 孔压音幅度略大于 4 孔，保持气息均匀不卡顿，b3→1 的落音要干净果断。',
    bpm: 74,
    harmonicaType: 'diatonic10',
    key: 'G',
    author: 'HarpStudio Blues',
    notation:
      '1 b3 4 #4 | 5 b3 1(2) | b3 1 5, 1 | b3(2) 1(2) | 4 5 b7 5 | #4 4 b3 1 | 1 b3 4 1 | 1(4)',
    jamStyleId: 'slow_blues',
    jamProgressionId: 'blues12',
  },
  {
    id: 'blues_ch_04_vibrato_trill',
    step: 4,
    techniqueTag: '颤音律动',
    title: 'Cross Harp 第4课 · 喉颤音与 4/5 孔律动长音',
    focus: '在 4 吸、5 吸长音中加入均匀腹式颤音与三连音 Shuffle 律动',
    techniqueTip: '长音用腹部轻微起伏带动气流感，不要用嘴唇抖动；高音 1\'（6 吹）保持松弛通透。',
    bpm: 80,
    harmonicaType: 'diatonic10',
    key: 'G',
    author: 'HarpStudio Blues',
    notation:
      '5(3)~ 4(1) | b7(3)~ 5(1) | 1\' b7 5 4 | 5(2)~ 1(2) | 5 4 5 b7 | 1\'(2)~ b7(2) | 5 #4 4 b3 | 1(4)',
    jamStyleId: 'blues_shuffle',
    jamProgressionId: 'blues12',
  },
  {
    id: 'blues_ch_05_chicago_riff',
    step: 5,
    techniqueTag: '经典 Riff',
    title: 'Cross Harp 第5课 · 芝加哥经典 Riff 问答句',
    focus: '用 Call & Response（呼与应）句式演奏经典芝加哥布鲁斯 Riff',
    techniqueTip: '前半小节紧奏 Riff（1-b3-4-5）后留出半拍呼吸空间，模仿人声唱腔的顿挫感。',
    bpm: 88,
    harmonicaType: 'diatonic10',
    key: 'G',
    author: 'HarpStudio Blues',
    notation:
      '1 b3 4 5 | 4 b3 1(2) | 0 4 #4 5 | b7 5 4 1 | 1\' b7 5 4 | #4 4 b3 1 | 5, 1 b3 4 | 5(2) 1(2)',
    jamStyleId: 'blues_shuffle',
    jamProgressionId: 'blues12_quick',
  },
  {
    id: 'blues_ch_06_12bar_showcase',
    step: 6,
    techniqueTag: '十二小节实战',
    title: 'Cross Harp 第6课 · 十二小节二把位综合独奏',
    focus: '融合 I-IV-V 十二小节结构、压音装饰与 Turnaround 结尾乐句',
    techniqueTip: '第 9–10 小节（V→IV 和弦转换）突出 5 孔与 4 孔压音张力，第 12 小节落回 2 吸根音收尾。',
    bpm: 92,
    harmonicaType: 'diatonic10',
    key: 'G',
    author: 'HarpStudio Blues',
    notation:
      '1 b3 4 #4 | 5 b7 5 4 | b3 1 5, 1 | 1(2) 0(2) | 4 5 b7 1\' | b7 5 4 b3 | 1 b3 4 1 | 1(2) 0(2) | 5 #4 4 b3 | 4 5 b7 5 | 1 b3 4 5 | 5, 5 1(2)',
    jamStyleId: 'blues_rock',
    jamProgressionId: 'blues12',
  },
] as const;

export function loadCompletedBluesCourseSteps(): number[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(BLUES_COURSE_DONE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((d): d is number => typeof d === 'number' && Number.isInteger(d))
      : [];
  } catch {
    return [];
  }
}

export function toggleBluesCourseStepCompleted(step: number): number[] {
  const prev = new Set(loadCompletedBluesCourseSteps());
  if (prev.has(step)) prev.delete(step);
  else prev.add(step);
  const next = Array.from(prev).sort((a, b) => a - b);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(BLUES_COURSE_DONE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}
