import { HarmonicaKey, HarmonicaType } from './harmonicaMap';
import type { JamProgressionId, JamStyleId } from './jamStyles';

export type CurriculumTier = 'beginner' | 'intermediate' | 'advanced';
export type CurriculumTrack = 'diatonic' | 'chromatic';

export interface CurriculumDayLesson {
  day: number;
  tier: CurriculumTier;
  title: string;
  focus: string;
  bpm: number;
  songKey: HarmonicaKey;
  notation: string;
  jamStyleId?: JamStyleId;
  jamProgressionId?: JamProgressionId;
}

const CURRICULUM_DONE_STORAGE_KEY = 'harpstudio_curriculum_done_v1';
const CHROMATIC_CURRICULUM_DONE_STORAGE_KEY = 'harpstudio_curriculum_chromatic_done_v1';

export const CURRICULUM_TIER_LABELS: Record<CurriculumTier, string> = {
  beginner: '入门基础 (Day 1–10)',
  intermediate: '进阶换气与律动 (Day 11–20)',
  advanced: '压音与高阶曲风 (Day 21–30)',
};

export const CHROMATIC_TIER_LABELS: Record<CurriculumTier, string> = {
  beginner: '持琴单音与推杆入门 (Day 1–10)',
  intermediate: '跨八度与3/7孔换气 (Day 11–20)',
  advanced: '爵士半音与综合表现 (Day 21–30)',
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

export const CHROMATIC_30_DAY_CURRICULUM: CurriculumDayLesson[] = [
  // Beginner: Day 1–10 (持琴单音与推杆入门)
  {
    day: 1,
    tier: 'beginner',
    title: 'Day 1 · 中音第 5 孔含琴与稳音',
    focus: '深含琴格，在 5 孔保持均匀吹吸 4 拍，建立干净共鸣音色',
    bpm: 60,
    songKey: 'C',
    notation: '1(2) 2(2) | 1(2) 2(2) | 1 1 2 2 | 1(4)',
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },
  {
    day: 2,
    tier: 'beginner',
    title: 'Day 2 · 中音 5–6 孔基础四音',
    focus: '打通 5吹(1)、5吸(2)、6吹(3)、6吸(4) 邻孔滑行',
    bpm: 64,
    songKey: 'C',
    notation: '1 2 3 4 | 4 3 2 1 | 1 3 2 4 | 3 2 1(2)',
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },
  {
    day: 3,
    tier: 'beginner',
    title: 'Day 3 · 7 孔“5/6/7”同向呼吸梳理',
    focus: '熟悉第 7 孔吹音(5)与吸音(6)相邻排列，避免气息断档',
    bpm: 68,
    songKey: 'C',
    notation: '3 4 5 6 | 6 5 4 3 | 1 3 5 6 | 5 4 3 1',
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },
  {
    day: 4,
    tier: 'beginner',
    title: 'Day 4 · 8 孔与中音八度闭环',
    focus: '重点练习第 8 孔吹音(高音1\')与吸音(7)的顺序过渡',
    bpm: 70,
    songKey: 'C',
    notation: "1 2 3 4 | 5 6 7 1' | 1' 7 6 5 | 4 3 2 1",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'canon',
  },
  {
    day: 5,
    tier: 'beginner',
    title: 'Day 5 · 1–4 孔低音八度共鸣',
    focus: '放松口腔开合，练透低音 1–4 孔吹吸（含 4吹/5吹 同音 1）',
    bpm: 64,
    songKey: 'C',
    notation: '1, 2, 3, 4, | 5, 6, 7, 1 | 1 7, 6, 5, | 4, 3, 2, 1,',
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'canon',
  },
  {
    day: 6,
    tier: 'beginner',
    title: 'Day 6 · 推杆首秀：#1 与 #4 单指按键',
    focus: '右手食指轻快按推杆到头再松开，不拖泥带水不漏气',
    bpm: 64,
    songKey: 'C',
    notation: '1 #1 1(2) | 4 #4 4(2) | 1 #1 2 #1 | 1(4)',
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },
  {
    day: 7,
    tier: 'beginner',
    title: 'Day 7 · 推杆下移半音：b3 与 b7 色彩音',
    focus: '借由 #2(b3) 与 #6(b7) 掌握推杆吸气组合，感受布鲁斯味',
    bpm: 68,
    songKey: 'C',
    notation: '1 b3 4 5 | b7 5 4 b3 | 1 b3 2 b7, | 1(4)',
    jamStyleId: 'blues_shuffle',
    jamProgressionId: 'blues12',
  },
  {
    day: 8,
    tier: 'beginner',
    title: 'Day 8 · 半音小步走：1 #1 2 b3 3 4 #4 5',
    focus: '连续半音阶上行与下行，建立“按-松”动作与呼吸同步感',
    bpm: 64,
    songKey: 'C',
    notation: '1 #1 2 #2 | 3 4 #4 5 | 5 #4 4 3 | b3 2 #1 1',
    jamStyleId: 'jazz_swing',
    jamProgressionId: 'ii_v_i',
  },
  {
    day: 9,
    tier: 'beginner',
    title: 'Day 9 · G 调一把位（仅需 #4 推杆）',
    focus: '用 C 调半音阶直接吹响 G 大调（固定调 4 升为 #4）',
    bpm: 72,
    songKey: 'G',
    notation: '1 2 3 4 | 5 6 7 1\' | 1\' 7 6 5 | 4 3 2 1',
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },
  {
    day: 10,
    tier: 'beginner',
    title: 'Day 10 · 入门结业：F 调一把位（仅需 b7）',
    focus: '巩固 F 大调降 7 音（推杆 6 孔吸/吹），流畅演绎民谣短曲',
    bpm: 74,
    songKey: 'F',
    notation: '5 3(0.5) 5(0.5) 1\'(2) | 6 1\'(0.5) 6(0.5) 5(2) | 5 1(0.5) 2(0.5) 3 2(0.5) 1(0.5) | 2(4)',
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },

  // Intermediate: Day 11–20 (跨八度与3/7孔换气)
  {
    day: 11,
    tier: 'intermediate',
    title: 'Day 11 · 4/5 孔与 8/9 孔同音 C 换气切换',
    focus: '解决半音阶独有的双吹 C（4吹/5吹、8吹/9吹）气息过多问题，趁机偷气吐气',
    bpm: 76,
    songKey: 'C',
    notation: "1 7, 1 2 | 3 5 1' 7 | 1' 5 3 1 | 7, 1(3)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'canon',
  },
  {
    day: 12,
    tier: 'intermediate',
    title: 'Day 12 · 3/7 孔推杆 B 音（B# / C）与连音滑行',
    focus: '利用“推杆吹 4/8 孔得 #C，吹 3/7 孔按推杆得 C”消除跨孔吹吸冲突',
    bpm: 72,
    songKey: 'C',
    notation: "7 1' 7 6 | 5 #4 5 7 | 1' 7 6 5 | 4 3 2 1",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },
  {
    day: 13,
    tier: 'intermediate',
    title: 'Day 13 · 9–12 孔高音区清晰度训练',
    focus: '收敛嘴唇形成细焦点气流，确保高音 1\'–5\' 不破音不啸叫',
    bpm: 74,
    songKey: 'C',
    notation: "1' 2' 3' 4' | 5' 4' 3' 2' | 1' 3' 5' 3' | 1'(4)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'canon',
  },
  {
    day: 14,
    tier: 'intermediate',
    title: 'Day 14 · 12 孔全音域两八度琶音跳进',
    focus: '低中高八度流畅跳孔（1,→3,→5,→1→3→5→1\'），保持腕部放松平移',
    bpm: 76,
    songKey: 'C',
    notation: "1, 3, 5, 1 | 3 5 1' 5 | 3 1 5, 3, | 1,(4)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },
  {
    day: 15,
    tier: 'intermediate',
    title: 'Day 15 · D 大调（#4 #1 双推杆）',
    focus: '同时高频切换 #4 与 #1 推杆，强化拇指按放与唇孔横向移动配合',
    bpm: 78,
    songKey: 'D',
    notation: '1 2 3 4 | 5 6 7 1\' | 6 5 4 3 | 2 3 1(2)',
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'canon',
  },
  {
    day: 16,
    tier: 'intermediate',
    title: 'Day 16 · Bb 大调（b7 b3 双推杆吸气）',
    focus: '流行与管乐常见 Bb 调，重点稳定推杆吸音的起音响应',
    bpm: 78,
    songKey: 'Bb',
    notation: '1 2 3 5 | 6 5 3 2 | 1 3 5 6 | 5 3 2 1',
    jamStyleId: 'jazz_swing',
    jamProgressionId: 'ii_v_i',
  },
  {
    day: 17,
    tier: 'intermediate',
    title: 'Day 17 · 跨八度回转与推杆装饰音（倚音）',
    focus: '在 3、5、1\' 上加入快速前置推杆半音倚音（#2→3 / #4→5）',
    bpm: 80,
    songKey: 'C',
    notation: '#2(0.25) 3(0.75) 5 #4(0.25) 5(0.75) 3 | #1(0.25) 2(0.75) 4 3(2) | #4(0.25) 5(0.75) 6 5 | 3 2 1(2)',
    jamStyleId: 'jazz_swing',
    jamProgressionId: 'rhythm_turnaround',
  },
  {
    day: 18,
    tier: 'intermediate',
    title: 'Day 18 · 和声小调（#5 推杆色彩）',
    focus: '在 A 小调旋律中自然加入升 5 级（G#），体验古典戏剧张力',
    bpm: 76,
    songKey: 'C',
    notation: '6, 7, 1 2 | 3 4 #5 6 | 6 #5 4 3 | 2 1 7, 6,',
    jamStyleId: 'slow_blues',
    jamProgressionId: 'minor_blues',
  },
  {
    day: 19,
    tier: 'intermediate',
    title: 'Day 19 · 八度双音（含孔舌堵基础）',
    focus: '以舌尖轻堵中间三孔吹响 1+5 跨四孔八度音，拓展半音阶和声厚度',
    bpm: 68,
    songKey: 'C',
    notation: '1+1(2) 2+2(2) | 3+3(2) 5+5(2) | 3+3 2+2 1+1(2)',
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'canon',
  },
  {
    day: 20,
    tier: 'intermediate',
    title: 'Day 20 · 进阶验收：A 大调（三升记号）抒情行板',
    focus: '连续掌控 #1、#4、#5 推杆音，保证音色甜美连贯',
    bpm: 76,
    songKey: 'A',
    notation: '3 5 6 5 | 3 2 1 2 | 3 5 6 1\' | 7 6 5(2)',
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },

  // Advanced: Day 21–30 (爵士半音与综合表现)
  {
    day: 21,
    tier: 'advanced',
    title: 'Day 21 · Eb 调爵士热身（b3 b6 b7）',
    focus: '爵士标准最爱调性之一：用三处降音构建丝滑 Swing 线条',
    bpm: 96,
    songKey: 'Eb',
    notation: '1 2 3 5 | 6 7 1\' 6 | 5 4 3 2 | 1(4)',
    jamStyleId: 'jazz_swing',
    jamProgressionId: 'ii_v_i',
  },
  {
    day: 22,
    tier: 'advanced',
    title: 'Day 22 · ii-V-I 导音连接（Dm7 → G7 → Cmaj7）',
    focus: '在和弦切换点准确咬住三音与七音（4→3、7→1），体现和声走向',
    bpm: 100,
    songKey: 'C',
    notation: '2(0.5) 4(0.5) 6(0.5) 1\'(0.5) 7(0.5) 5(0.5) 4(0.5) 2(0.5) | 3(0.5) 5(0.5) 7(0.5) 2\'(0.5) 1\'(2)',
    jamStyleId: 'jazz_swing',
    jamProgressionId: 'ii_v_i',
  },
  {
    day: 23,
    tier: 'advanced',
    title: 'Day 23 · Bebop 属七下行经过音',
    focus: '在 1 和 b7 之间嵌入大七度经过音（#6/7），使八分音符重拍落在和弦音上',
    bpm: 108,
    songKey: 'C',
    notation: "1'(0.5) 7(0.5) b7(0.5) 6(0.5) b6(0.5) 5(0.5) 4(0.5) 3(0.5) | 2(0.5) 4(0.5) 6(0.5) 1'(0.5) 7(1) 5(1)",
    jamStyleId: 'jazz_swing',
    jamProgressionId: 'ii_v_i',
  },
  {
    day: 24,
    tier: 'advanced',
    title: 'Day 24 · 围音（Enclosure）半音包夹',
    focus: '从上下半音包夹目标和弦音（#2→4→3、#4→6→5），提升推杆敏捷度',
    bpm: 104,
    songKey: 'C',
    notation: '#2(0.5) 4(0.5) 3(1) #4(0.5) 6(0.5) 5(1) | b7(0.5) 6(0.5) b6(0.5) 5(0.5) 3(1) 1(1)',
    jamStyleId: 'jazz_swing',
    jamProgressionId: 'rhythm_turnaround',
  },
  {
    day: 25,
    tier: 'advanced',
    title: 'Day 25 · 推杆颤音（Slide Trill）与手震叠加',
    focus: '快速点按推杆制造半音震音，随后长音接手震/喉震收尾',
    bpm: 84,
    songKey: 'C',
    notation: '3(0.25) 4(0.25) 3(0.25) 4(0.25) 3(1) 5(2) | 5(0.25) #5(0.25) 5(0.25) #5(0.25) 5(3)',
    jamStyleId: 'slow_blues',
    jamProgressionId: 'blues12',
  },
  {
    day: 26,
    tier: 'advanced',
    title: 'Day 26 · Ab 调与 Db 调“全推杆为主”黑键挑战',
    focus: '高比例推杆按压状态演奏，训练长时间按住推杆时的手指放松与不卡滞',
    bpm: 88,
    songKey: 'Ab',
    notation: '1 2 3 5 | 6 5 3 2 | 1 3 5 1\' | 7 6 5(2)',
    jamStyleId: 'jazz_swing',
    jamProgressionId: 'ii_v_i',
  },
  {
    day: 27,
    tier: 'advanced',
    title: 'Day 27 · 减音阶与全音阶色彩连接',
    focus: '在属七和弦上演奏全音阶与半全减音阶，营造悬置张力',
    bpm: 96,
    songKey: 'C',
    notation: '1 2 3 #4 | #5 b7 #5 #4 | 3 2 1 b7, | 1(4)',
    jamStyleId: 'jazz_swing',
    jamProgressionId: 'rhythm_turnaround',
  },
  {
    day: 28,
    tier: 'advanced',
    title: 'Day 28 · 三把位 C 调半音阶布鲁斯（D 小调色彩）',
    focus: '不用十孔超吹，用半音阶轻松演绎三把位布鲁斯短句',
    bpm: 92,
    songKey: 'C',
    notation: '2 4 5 #5 | 6 1\' 6 5 | #5 5 4 2 | 1(0.5) 2(3.5)',
    jamStyleId: 'blues_shuffle',
    jamProgressionId: 'minor_blues',
  },
  {
    day: 29,
    tier: 'advanced',
    title: 'Day 29 · 连续转调练习：C → Db → D → Eb 四调连冲',
    focus: '固定调思维下连续半音移调（1 #1 2 b3），磨炼12调自由切换能力',
    bpm: 92,
    songKey: 'C',
    notation: '1 2 3 5 | #1 #2 4 #5 | 2 3 #4 6 | b3 4 5 b7',
    jamStyleId: 'jazz_swing',
    jamProgressionId: 'rhythm_turnaround',
  },
  {
    day: 30,
    tier: 'advanced',
    title: 'Day 30 · 毕业考核：爵士标准曲综合主题演奏',
    focus: '融汇跨八度、ii-V-I 围音、推杆干净度与 Swing 律动完成毕业考',
    bpm: 108,
    songKey: 'C',
    notation: "3(0.5) 5(0.5) 7(0.5) 1'(0.5) 7(0.5) 6(0.5) #5(0.5) 6(0.5) | 2(0.5) 4(0.5) 6(0.5) 1'(0.5) b7(1) 5(1) | #4(0.5) 5(0.5) 3(0.5) 1(0.5) 2(0.5) #1(0.5) 2(1) | 1(4)",
    jamStyleId: 'jazz_swing',
    jamProgressionId: 'ii_v_i',
  },
];

export function resolveCurriculumTrack(harmonicaType: HarmonicaType): CurriculumTrack {
  return harmonicaType.startsWith('chromatic') ? 'chromatic' : 'diatonic';
}

export function getCurriculumByTrack(track: CurriculumTrack): CurriculumDayLesson[] {
  return track === 'chromatic' ? CHROMATIC_30_DAY_CURRICULUM : GRADED_30_DAY_CURRICULUM;
}

export function getCurriculumTierLabels(track: CurriculumTrack): Record<CurriculumTier, string> {
  return track === 'chromatic' ? CHROMATIC_TIER_LABELS : CURRICULUM_TIER_LABELS;
}

function curriculumStorageKey(track: CurriculumTrack): string {
  return track === 'chromatic'
    ? CHROMATIC_CURRICULUM_DONE_STORAGE_KEY
    : CURRICULUM_DONE_STORAGE_KEY;
}

export function loadCompletedCurriculumDays(track: CurriculumTrack = 'diatonic'): number[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(curriculumStorageKey(track));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((d): d is number => typeof d === 'number' && Number.isInteger(d))
      : [];
  } catch {
    return [];
  }
}

export function toggleCurriculumDayCompleted(
  day: number,
  track: CurriculumTrack = 'diatonic',
): number[] {
  const prev = new Set(loadCompletedCurriculumDays(track));
  if (prev.has(day)) prev.delete(day);
  else prev.add(day);
  const next = Array.from(prev).sort((a, b) => a - b);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(curriculumStorageKey(track), JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}
