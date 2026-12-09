import { HarmonicaKey } from './harmonicaMap';

export type CurriculumTier = 'beginner' | 'intermediate' | 'advanced';

export interface CurriculumDayLesson {
  day: number;
  tier: CurriculumTier;
  title: string;
  focus: string;
  bpm: number;
  songKey: HarmonicaKey;
  notation: string;
}

const CURRICULUM_DONE_STORAGE_KEY = 'harpstudio_curriculum_done_v1';

export const CURRICULUM_TIER_LABELS: Record<CurriculumTier, string> = {
  beginner: '入门基础 (Day 1–10)',
  intermediate: '进阶换气与律动 (Day 11–20)',
  advanced: '压音与高阶曲风 (Day 21–30)',
};

export const GRADED_30_DAY_CURRICULUM: CurriculumDayLesson[] = [
  // Beginner: Day 1–10
  {
    day: 1,
    tier: 'beginner',
    title: 'Day 1 · 4孔单音长音稳音',
    focus: '含住4孔单音，保持平稳呼气与吸气',
    bpm: 60,
    songKey: 'C',
    notation: '1(2) 2(2) | 1(2) 2(2) | 1 1 2 2 | 1(4)',
  },
  {
    day: 2,
    tier: 'beginner',
    title: 'Day 2 · 中音 1–3 阶梯吹吸',
    focus: '4吹→4吸→5吹，建立干净单音嘴型',
    bpm: 64,
    songKey: 'C',
    notation: '1 2 3 2 | 1 2 3(2) | 3 2 1 2 | 1(4)',
  },
  {
    day: 3,
    tier: 'beginner',
    title: 'Day 3 · 中音 1–5 五声音阶',
    focus: '打通 4/5/6 孔连续上行与下行',
    bpm: 68,
    songKey: 'C',
    notation: '1 2 3 4 | 5 4 3 2 | 1 3 5 3 | 1(4)',
  },
  {
    day: 4,
    tier: 'beginner',
    title: 'Day 4 · 玛丽有只小羊羔',
    focus: '练习 1-2-3-5 跨孔平滑移动',
    bpm: 76,
    songKey: 'C',
    notation: '3 2 1 2 | 3 3 3(2) | 2 2 2(2) | 3 5 5(2) | 3 2 1 2 | 3 3 3 3 | 2 2 3 2 | 1(4)',
  },
  {
    day: 5,
    tier: 'beginner',
    title: 'Day 5 · 小星星 (八度音程感知)',
    focus: '体会 6 孔吹吸与 5→6 的换气顺滑度',
    bpm: 76,
    songKey: 'C',
    notation: '1 1 5 5 | 6 6 5(2) | 4 4 3 3 | 2 2 1(2)',
  },
  {
    day: 6,
    tier: 'beginner',
    title: 'Day 6 · 欢乐颂 (中音区完整连奏)',
    focus: '6 孔与 7 孔过渡时注意第 7 孔吹吸反转',
    bpm: 84,
    songKey: 'C',
    notation: '3 3 4 5 | 5 4 3 2 | 1 1 2 3 | 3(1.5) 2(0.5) 2(2)',
  },
  {
    day: 7,
    tier: 'beginner',
    title: 'Day 7 · 中音大调完整音阶 (1–1\')',
    focus: '4吹到7吹完整八度，重点练 6吸→7吸→7吹',
    bpm: 72,
    songKey: 'C',
    notation: "1 2 3 4 | 5 6 7 1' | 1' 7 6 5 | 4 3 2 1",
  },
  {
    day: 8,
    tier: 'beginner',
    title: 'Day 8 · 两只老虎 (双连音八分音符)',
    focus: '练习 0.5 拍轻快吐音与换气节奏',
    bpm: 82,
    songKey: 'C',
    notation: '1 2 3 1 | 1 2 3 1 | 3 4 5(2) | 3 4 5(2) | 5(0.5) 6(0.5) 5(0.5) 4(0.5) 3 1 | 5(0.5) 6(0.5) 5(0.5) 4(0.5) 3 1',
  },
  {
    day: 9,
    tier: 'beginner',
    title: 'Day 9 · 低音区 1–4 孔共鸣巩固',
    focus: '打开口腔与喉咙，避免 2 孔吸气发闷或偏低',
    bpm: 64,
    songKey: 'C',
    notation: '1, 2, 3, 4, | 5, 6, 7, 1 | 1 7, 6, 5, | 4, 3, 2, 1,',
  },
  {
    day: 10,
    tier: 'beginner',
    title: 'Day 10 · 入门结业：送别 (主歌)',
    focus: '连贯气息表达与长音控制验收',
    bpm: 72,
    songKey: 'C',
    notation: "5 3(0.5) 5(0.5) 1'(2) | 6 1'(0.5) 6(0.5) 5(2) | 5 1(0.5) 2(0.5) 3 2(0.5) 1(0.5) | 2(4)",
  },

  // Intermediate: Day 11–20
  {
    day: 11,
    tier: 'intermediate',
    title: 'Day 11 · 三度模进跨孔训练',
    focus: '提升 1-3-2-4-3-5 跨孔定位准确度',
    bpm: 76,
    songKey: 'C',
    notation: "1 3 2 4 | 3 5 4 6 | 5 7 6 1' | 1' 6 7 5 | 6 4 5 3 | 4 2 3 1",
  },
  {
    day: 12,
    tier: 'intermediate',
    title: 'Day 12 · 大调分解和弦琶音',
    focus: '1-3-5-1\' 跳孔大跨度移琴不漏音',
    bpm: 78,
    songKey: 'C',
    notation: "1 3 5 1' | 1' 5 3 1 | 1(0.5) 3(0.5) 5(0.5) 1'(0.5) 5(0.5) 3(0.5) 1(1)",
  },
  {
    day: 13,
    tier: 'intermediate',
    title: 'Day 13 · 附点与切分律动',
    focus: '把握 1.5 拍 + 0.5 拍的前长后短摇摆感',
    bpm: 80,
    songKey: 'C',
    notation: '1(1.5) 2(0.5) 3(1.5) 5(0.5) | 6(1.5) 5(0.5) 3(2) | 5(1.5) 3(0.5) 2(1.5) 1(0.5) | 1(4)',
  },
  {
    day: 14,
    tier: 'intermediate',
    title: 'Day 14 · 3/4 拍圆舞曲律动 (雪绒花)',
    focus: '强-弱-弱三拍子重心与连音线呼吸',
    bpm: 84,
    songKey: 'C',
    notation: "3(2) 5 | 1'(3) | 7(2) 5 | 4(3) | 3(2) 3 | 3 4 5 | 6(3) | 5(3)",
  },
  {
    day: 15,
    tier: 'intermediate',
    title: 'Day 15 · 高音区 7–10 孔稳定吐音',
    focus: '收紧嘴型控制高音气流，防止高音尖刺',
    bpm: 72,
    songKey: 'C',
    notation: "1' 2' 3' 4' | 5' 4' 3' 2' | 1' 3' 5' 3' | 1'(4)",
  },
  {
    day: 16,
    tier: 'intermediate',
    title: 'Day 16 · 自然小调音阶 (1=Am/C)',
    focus: '以 6, 为主音感受小调哀婉色彩',
    bpm: 74,
    songKey: 'C',
    notation: '6, 7, 1 2 | 3 4 5 6 | 6 5 4 3 | 2 1 7, 6,',
  },
  {
    day: 17,
    tier: 'intermediate',
    title: 'Day 17 · 五声音阶抒情乐句',
    focus: '结合腹式气震音处理长音尾音',
    bpm: 76,
    songKey: 'C',
    notation: "5 6 1' 2' | 3'(2) 2' 1' | 6 5 3 2 | 1(2) 2 3 | 5(4)",
  },
  {
    day: 18,
    tier: 'intermediate',
    title: 'Day 18 · 十六分音符舌头吐音 (T-K)',
    focus: '连续同音颗粒感，不依赖喘气断音',
    bpm: 66,
    songKey: 'C',
    notation: '1(0.5) 1(0.5) 2(0.5) 2(0.5) 3(0.5) 3(0.5) 5(1) | 5(0.5) 5(0.5) 3(0.5) 3(0.5) 2(0.5) 2(0.5) 1(1)',
  },
  {
    day: 19,
    tier: 'intermediate',
    title: 'Day 19 · 爱尔兰民谣八度跳跃',
    focus: '练熟 5, → 5 与 1 → 1\' 八度快速切换',
    bpm: 84,
    songKey: 'C',
    notation: "5, 1 2 3 | 5 3 2 1 | 6, 1 2 3 | 5(2) 3(2)",
  },
  {
    day: 20,
    tier: 'intermediate',
    title: 'Day 20 · 进阶验收：友谊地久天长',
    focus: '低中音连贯过渡与附点呼吸控制',
    bpm: 78,
    songKey: 'C',
    notation: "5, | 1(1.5) 1(0.5) 1 3 | 2(1.5) 1(0.5) 2 3 | 1(1.5) 1(0.5) 3 5 | 6(4)",
  },

  // Advanced: Day 21–30
  {
    day: 21,
    tier: 'advanced',
    title: 'Day 21 · 4孔全音压音 (b7 / #1) 入门',
    focus: '舌根微后缩下沉，让 4 吸自然降半音并稳住 ±15¢',
    bpm: 60,
    songKey: 'C',
    notation: '2 b2 2 1 | 2 b2 2(2) | 1 2 b2 2 | 1(4)',
  },
  {
    day: 22,
    tier: 'advanced',
    title: 'Day 22 · 2孔吸与3孔全音压音',
    focus: '强化十孔最关键的 2 吸与 3 孔降半音/全音控制',
    bpm: 60,
    songKey: 'C',
    notation: '5, b7, 6, 5, | 7, b7, 6, 5, | 5, b7, 1 2 | 1(4)',
  },
  {
    day: 23,
    tier: 'advanced',
    title: 'Day 23 · 布鲁斯五声小调音阶 (2把位)',
    focus: '感受 G 调 2 把位（C 调琴）典型布鲁斯色彩',
    bpm: 72,
    songKey: 'C',
    notation: '5, b7, 1 #1 | 2 4 5 b7 | 5 4 2 #1 | 1 b7, 5,(2)',
  },
  {
    day: 24,
    tier: 'advanced',
    title: 'Day 24 · 蓝调滑音与 Turnaround 尾句',
    focus: '从 b3 滑入大三度 3，塑造地道布鲁斯张力',
    bpm: 74,
    songKey: 'C',
    notation: '5 4 b3 3 | 1 b7, 5, 1 | 2 b2 1 b7, | 5,(4)',
  },
  {
    day: 25,
    tier: 'advanced',
    title: 'Day 25 · 半音阶级进过渡 (#1 / b3 / #4)',
    focus: '半音阶练推杆按放同步，十孔练压音精准切入',
    bpm: 72,
    songKey: 'C',
    notation: '1 #1 2 b3 | 3 4 #4 5 | 5 #4 4 3 | b3 2 #1 1',
  },
  {
    day: 26,
    tier: 'advanced',
    title: 'Day 26 · 6孔吸压音与高把位衔接',
    focus: '6 孔半音压音 (b6) 衔接 6 吹与 7 吹',
    bpm: 68,
    songKey: 'C',
    notation: "6 b6 5 6 | b6 6 7 1' | 1' 7 6 b6 | 5(4)",
  },
  {
    day: 27,
    tier: 'advanced',
    title: 'Day 27 · 爵士 ii-V-I 导音连接',
    focus: '流畅串起 Dm7 - G7 - Cmaj7 的三音与七音',
    bpm: 80,
    songKey: 'C',
    notation: "4 2 6 5 | 7 5 4 3 | 5 7 1' 6 | 5 3 2 1",
  },
  {
    day: 28,
    tier: 'advanced',
    title: 'Day 28 · 十六分音符高速琶音冲刺',
    focus: '逐步拉高 BPM，保持换气与跨孔同步率 ≥90%',
    bpm: 88,
    songKey: 'C',
    notation: "1(0.5) 3(0.5) 5(0.5) 1'(0.5) 7(0.5) 5(0.5) 4(0.5) 2(0.5) | 3(0.5) 5(0.5) 6(0.5) 1'(0.5) 5(2)",
  },
  {
    day: 29,
    tier: 'advanced',
    title: 'Day 29 · 跨八度综合独奏小品',
    focus: '低中高三个八度串联，兼顾压音装饰与长音颤音',
    bpm: 78,
    songKey: 'C',
    notation: "5, 1 b3 3 | 5 6 1' 6 | 5 #4 4 b3 | 2 1 b7, 1",
  },
  {
    day: 30,
    tier: 'advanced',
    title: 'Day 30 · 毕业考核：12小节布鲁斯即兴主题',
    focus: '完整演绎 I-IV-V 十二小节结构，检验 30 天综合控制力',
    bpm: 82,
    songKey: 'C',
    notation: '5, b7, 1 b3 | 3 5 4 2 | 1 b7, 5, 1 | 4 #4 5 4 | b3 2 1 b7, | 5,(4)',
  },
];

export function loadCompletedCurriculumDays(): number[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(CURRICULUM_DONE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((d): d is number => typeof d === 'number' && Number.isInteger(d))
      : [];
  } catch {
    return [];
  }
}

export function toggleCurriculumDayCompleted(day: number): number[] {
  const prev = new Set(loadCompletedCurriculumDays());
  if (prev.has(day)) prev.delete(day);
  else prev.add(day);
  const next = Array.from(prev).sort((a, b) => a - b);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(CURRICULUM_DONE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}
