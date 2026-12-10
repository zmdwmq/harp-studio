import { HarmonicaKey } from './harmonicaMap';
import type { JamProgressionId, JamStyleId } from './jamStyles';
import type { PluginTabSong } from './pluginSystem';

export type ChromaticSongTier = 'beginner' | 'intermediate' | 'advanced';

export const CHROMATIC_SONG_TIER_LABELS: Record<ChromaticSongTier, string> = {
  beginner: '入门级 (无推杆/少推杆)',
  intermediate: '进阶级 (转调与半音推杆)',
  advanced: '高阶级 (跨八度/爵士/古典)',
};

export interface ChromaticSongEntry extends PluginTabSong {
  tier: ChromaticSongTier;
  focus: string;
  key: HarmonicaKey;
  jamStyleId: JamStyleId;
  jamProgressionId: JamProgressionId;
  jamCustomChords?: string;
}

/** 18 首半音阶分级曲库（公版经典与简谱教学简化版） */
export const CHROMATIC_GRADED_SONGS: ChromaticSongEntry[] = [
  // 入门级（6 首）
  {
    id: 'chr_song_ode_to_joy',
    tier: 'beginner',
    title: '欢乐颂（半音阶中音版）',
    focus: '5–8 孔中音区稳音连接，熟悉第 7 孔同向吹吸',
    bpm: 84,
    harmonicaType: 'chromatic12',
    key: 'C',
    author: 'Beethoven / HarpStudio',
    notation:
      '3 3 4 5 | 5 4 3 2 | 1 1 2 3 | 3(1.5) 2(0.5) 2(2) | 3 3 4 5 | 5 4 3 2 | 1 1 2 3 | 2(1.5) 1(0.5) 1(2)',
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'canon',
  },
  {
    id: 'chr_song_twinkle_var',
    tier: 'beginner',
    title: '小星星主题变奏',
    focus: '建立跨孔 1→5、5→6 与清晰八分吐音脉冲',
    bpm: 80,
    harmonicaType: 'chromatic12',
    key: 'C',
    author: 'Mozart / HarpStudio',
    notation:
      '1 1 5 5 | 6 6 5(2) | 4 4 3 3 | 2 2 1(2) | 5(0.5) 5(0.5) 4(0.5) 4(0.5) 3(0.5) 3(0.5) 2(1) | 5 4 3 2 | 1(4)',
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },
  {
    id: 'chr_song_farewell',
    tier: 'beginner',
    title: '送别（半音阶抒情版）',
    focus: '深长气息控制与 6 吸→8 吹跨孔平稳滑行',
    bpm: 72,
    harmonicaType: 'chromatic12',
    key: 'C',
    author: 'J. P. Ordway / HarpStudio',
    notation:
      "5 3(0.5) 5(0.5) 1'(2) | 6 1'(1) 5(2) | 5 1(0.5) 2(0.5) 3 2(0.5) 1(0.5) | 2(4) | 5 3(0.5) 5(0.5) 1'(1.5) 7(0.5) | 6 1'(1) 5(2) | 5 2(0.5) 3(0.5) 4 7,(0.5) 1(0.5) | 1(4)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'canon',
  },
  {
    id: 'chr_song_red_river_valley',
    tier: 'beginner',
    title: '红河谷（经典民谣）',
    focus: '低中音区 5, 6, 7, 1 自然衔接，体会弱起连奏',
    bpm: 82,
    harmonicaType: 'chromatic12',
    key: 'C',
    author: 'Traditional / HarpStudio',
    notation:
      "5,(0.5) 1(0.5) 3(1) 3(1) 3(0.5) 2(0.5) | 3(0.5) 2(0.5) 1(2) | 5,(0.5) 1(0.5) 3(1) 1(1) 3(0.5) 5(0.5) | 4(3) | 6(0.5) 5(0.5) 4(1) 4(1) 3(0.5) 2(0.5) | 5(0.5) 4(0.5) 3(2) | 5,(0.5) 7,(0.5) 2(1) 3(1) 2(0.5) 1(0.5) | 1(3)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },
  {
    id: 'chr_song_auld_lang_syne',
    tier: 'beginner',
    title: '友谊地久天长（温暖抒情）',
    focus: '附点节奏（1.5+0.5拍）与五声音阶大跳音准控制',
    bpm: 76,
    harmonicaType: 'chromatic12',
    key: 'C',
    author: 'Scottish Folk / HarpStudio',
    notation:
      "5,(1) 1(1.5) 1(0.5) 1(1) 3(1) | 2(1.5) 1(0.5) 2(1) 3(1) | 1(1.5) 1(0.5) 3(1) 5(1) | 6(3) 6(1) | 5(1.5) 3(0.5) 3(1) 1(1) | 2(1.5) 1(0.5) 2(1) 3(0.5) 2(0.5) | 1(1.5) 6,(0.5) 6,(1) 5,(1) | 1(4)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },
  {
    id: 'chr_song_brahms_lullaby',
    tier: 'beginner',
    title: '勃拉姆斯摇篮曲',
    focus: '轻柔气声起音与手震颤音结尾',
    bpm: 68,
    harmonicaType: 'chromatic12',
    key: 'C',
    author: 'Johannes Brahms / HarpStudio',
    notation:
      "3(0.5) 3(0.5) 5(2) | 3(0.5) 3(0.5) 5(2) | 3(0.5) 5(0.5) 1'(1) 7(1) | 6(1.5) 6(0.5) 5(1) | 2(0.5) 3(0.5) 4(1) 2(1) | 2(0.5) 3(0.5) 4(2) | 2(0.5) 4(0.5) 7(0.5) 6(0.5) 5(1) 7(1) | 1'(3)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'canon',
  },

  // 进阶级（6 首）
  {
    id: 'chr_song_greensleeves',
    tier: 'intermediate',
    title: '绿袖子（含 #4/#5 推杆）',
    focus: '自然融入 #4 与 #5 推杆色彩变化，体现古典和声小调韵味',
    bpm: 78,
    harmonicaType: 'chromatic12',
    key: 'C',
    author: 'Traditional / HarpStudio',
    notation:
      "6,(1) 1(2) 2(1) | 3(1.5) 4(0.5) 3(1) 2(2) | 7,(1) 5,(1.5) 6,(0.5) 7,(1) | 1(2) 6,(1) 6,(1.5) #5,(0.5) 6,(1) | 7,(2) #5,(1) 5,(2) | 6,(1) 1(2) 2(1) | 3(1.5) 4(0.5) 3(1) 2(2) | 7,(1) 5,(1.5) 6,(0.5) 7,(1) | 1(1.5) 7,(0.5) 6,(1) #5,(1.5) #4,(0.5) #5,(1) | 6,(3)",
    jamStyleId: 'slow_blues',
    jamProgressionId: 'minor_blues',
  },
  {
    id: 'chr_song_amazing_grace',
    tier: 'intermediate',
    title: '奇异恩典（G 调推杆实战）',
    focus: '以 C 调半音阶演奏 G 大调，稳定踩准 F#（#4 推杆）音准',
    bpm: 70,
    harmonicaType: 'chromatic12',
    key: 'G',
    author: 'Traditional / HarpStudio',
    notation:
      "5,(1) 1(2) 3(0.5) 1(0.5) | 3(2) 2(1) | 1(2) 6,(1) | 5,(2) 5,(1) | 1(2) 3(0.5) 1(0.5) | 3(2) 2(1) | 5(3) | 3(1) 5(1.5) 3(0.5) 1(1) | 3(2) 2(1) | 1(2) 6,(1) | 5,(2) 5,(1) | 1(2) 3(0.5) 1(0.5) | 3(2) 2(1) | 1(3)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },
  {
    id: 'chr_song_beautiful_dreamer',
    tier: 'intermediate',
    title: '美丽的梦神（连音推杆换气）',
    focus: '优雅长线条中的半音经过音（#4→5 / #2→3）顺滑推杆衔接',
    bpm: 74,
    harmonicaType: 'chromatic12',
    key: 'C',
    author: 'Stephen Foster / HarpStudio',
    notation:
      "5(1.5) 3(0.5) 2(1) | 1(2) 6,(1) | 5,(1.5) #4,(0.5) 5,(1) | 3(3) | 4(1.5) 2(0.5) 7,(1) | 6,(2) 4(1) | 3(1.5) #2(0.5) 3(1) | 2(3) | 5(1.5) 3(0.5) 2(1) | 1(2) 6,(1) | 5,(1.5) 1(0.5) 3(1) | 5(2) 3(1) | 6(1.5) 4(0.5) 2(1) | 5,(1.5) 7,(0.5) 2(1) | 1(3)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'canon',
  },
  {
    id: 'chr_song_scarborough_fair',
    tier: 'intermediate',
    title: '斯卡布罗集市（Dorian 调式）',
    focus: '练熟 D Dorian 中的大六度与小七度色彩，强化气息强弱对比',
    bpm: 80,
    harmonicaType: 'chromatic12',
    key: 'C',
    author: 'English Folk / HarpStudio',
    notation:
      "2(2) 2(1) | 6(2) 6(1) | 3(1) 4(1) 3(1) | 2(3) | r(1) 6(1) 1'(1) | 2'(2) 1'(1) | 6(1) 7(1) 5(1) | 6(3) | 2'(2) 2'(1) | 2'(1) 1'(1) 6(1) | 6(1) 5(1) 4(1) | 3(1) 2(2) | 2(1) 6(1) 5(1) | 4(1) 3(1) 2(1) | 1(1) 2(2) | 2(3)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },
  {
    id: 'chr_song_jasmine_chromatic',
    tier: 'intermediate',
    title: '茉莉花（半音阶润色版）',
    focus: '五声音阶中加入精致 #4 / b7 倚音润饰，练好轻盈推杆触键',
    bpm: 82,
    harmonicaType: 'chromatic12',
    key: 'C',
    author: 'Chinese Folk / HarpStudio',
    notation:
      "3(1) 3(0.5) 5(0.5) 6(0.5) 1'(0.5) 1'(0.5) 6(0.5) | 5(1) 5(0.5) 6(0.5) 5(2) | 3(1) 3(0.5) 5(0.5) 6(0.5) 1'(0.5) 1'(0.5) 6(0.5) | 5(1) #4(0.5) 5(0.5) 5(2) | 5(1) 5(1) 5(1) 3(0.5) 5(0.5) | 6(1) 6(1) 5(2) | 3(1) 2(0.5) 3(0.5) 5(1) 3(0.5) 2(0.5) | 1(1) 2(0.5) 1(0.5) 1(2)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'canon',
  },
  {
    id: 'chr_song_danny_boy',
    tier: 'intermediate',
    title: '伦敦德里小调（F 调抒情旋律）',
    focus: '用 F 调推杆控制 b7 音，练习 3 孔与 7 孔同音顺畅换气',
    bpm: 68,
    harmonicaType: 'chromatic12',
    key: 'F',
    author: 'Irish Air / HarpStudio',
    notation:
      "7,(0.5) 1(0.5) 2(0.5) | 3(1.5) 2(0.5) 3(0.5) 6(0.5) 5(0.5) 3(0.5) | 2(0.5) 1(0.5) 6,(2) 1(0.5) 2(0.5) 3(0.5) | 4(1.5) 3(0.5) 2(0.5) 1(0.5) 2(0.5) 3(0.5) | 2(3) | 5(0.5) 6(0.5) 7(0.5) | 1'(1.5) 7(0.5) 6(0.5) 5(0.5) 6(0.5) 5(0.5) | 3(0.5) 1(0.5) 2(2) 5(0.5) 6(0.5) 7(0.5) | 1'(1.5) 2'(0.5) 1'(0.5) 6(0.5) 5(0.5) 3(0.5) | 1(3)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },

  // 高阶级（6 首）
  {
    id: 'chr_song_canon_variation',
    tier: 'advanced',
    title: '卡农主题高音区变奏',
    focus: '跨越 8–12 孔高音区十六分流动音型，考验极小唇孔聚焦与敏捷平移',
    bpm: 78,
    harmonicaType: 'chromatic12',
    key: 'C',
    author: 'Pachelbel / HarpStudio',
    notation:
      "3'(2) 2'(2) | 1'(2) 7(2) | 6(2) 5(2) | 6(2) 7(2) | 1'(0.5) 7(0.5) 1'(0.5) 1(0.5) 7,(0.5) 5(0.5) 2(0.5) 3(0.5) | 1(0.5) 1'(0.5) 7(0.5) 6(0.5) 7(0.5) 3'(0.5) 5'(0.5) 6'(0.5) | 4'(0.5) 3'(0.5) 2'(0.5) 4'(0.5) 3'(0.5) 2'(0.5) 1'(0.5) 7(0.5) | 6(0.5) 5(0.5) 4(0.5) 3(0.5) 2(1) 5(1)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'canon',
  },
  {
    id: 'chr_song_fur_elise',
    tier: 'advanced',
    title: '致爱丽丝主题（高频 #4/#2 推杆）',
    focus: '经典半音半拍交替（3→#2→3→#2→3），专项锤炼推杆瞬间弹性与干净度',
    bpm: 92,
    harmonicaType: 'chromatic12',
    key: 'C',
    author: 'Beethoven / HarpStudio',
    notation:
      "3'(0.5) #2'(0.5) | 3'(0.5) #2'(0.5) 3'(0.5) 7(0.5) 2'(0.5) 1'(0.5) | 6(1.5) 1(0.5) 3(0.5) 6(0.5) | 7(1.5) 3(0.5) #5(0.5) 7(0.5) | 1'(1.5) 3(0.5) 3'(0.5) #2'(0.5) | 3'(0.5) #2'(0.5) 3'(0.5) 7(0.5) 2'(0.5) 1'(0.5) | 6(1.5) 1(0.5) 3(0.5) 6(0.5) | 7(1.5) 3(0.5) 1'(0.5) 7(0.5) | 6(2)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'canon',
  },
  {
    id: 'chr_song_blue_danube',
    tier: 'advanced',
    title: '蓝色多瑙河主题（3/4 律动跳音）',
    focus: '大调主和弦分解音跨八度大跳与高音区轻巧吐音',
    bpm: 112,
    harmonicaType: 'chromatic12',
    key: 'C',
    author: 'J. Strauss II / HarpStudio',
    notation:
      "1(1) 1(1) 3(1) | 5(2) 5(1) | 5'(1) 5'(1) r(1) | 3'(1) 3'(1) r(1) | 1(1) 1(1) 3(1) | 5(2) 5(1) | 5'(1) 5'(1) r(1) | 4'(1) 4'(1) r(1) | 7,(1) 7,(1) 2(1) | 6(2) 6(1) | 6'(1) 6'(1) r(1) | 4'(1) 4'(1) r(1) | 5,(1) 5,(1) 2(1) | 5(2) 3(1) | 1(3)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'pop_1564',
  },
  {
    id: 'chr_song_autumn_ii_v_i',
    tier: 'advanced',
    title: '秋叶风格 ii-V-I 爵士旋律',
    focus: '在 ii-V-I 序列中走准 3 音与 7 音，加入 Eb 调 b3/b7 软推杆摆动',
    bpm: 104,
    harmonicaType: 'chromatic12',
    key: 'Eb',
    author: 'Jazz Standard Study / HarpStudio',
    notation:
      "6,(0.5) 7,(0.5) 1(0.5) | 4(3) | 5,(0.5) 6,(0.5) 7,(0.5) | 3(3) | 4,(0.5) 5,(0.5) 6,(0.5) | 2(3) | 3,(0.5) #4,(0.5) #5,(0.5) | 1(3) | 6,(0.5) 7,(0.5) 1(0.5) | 4(3) | 5,(0.5) 6,(0.5) 7,(0.5) | 3(3) | #4(0.5) 3(0.5) 2(0.5) 1(0.5) | 7,(1) #5,(1) 6,(2)",
    jamStyleId: 'jazz_swing',
    jamProgressionId: 'ii_v_i',
  },
  {
    id: 'chr_song_minor_blues_theme',
    tier: 'advanced',
    title: '夏日时光风格小调布鲁斯主题',
    focus: '结合 b3、#4 推杆半音滑奏与慢板 12/8 手震颤音收尾',
    bpm: 68,
    harmonicaType: 'chromatic12',
    key: 'C',
    author: 'Blues Study / HarpStudio',
    notation:
      "5(0.5) 3(0.5) | 5(3) | 4(0.5) 3(0.5) 4(0.5) 5(0.5) 3(1) | 1(1) 6,(2) | 5(0.5) 3(0.5) | 2(3) | 1(0.5) 2(0.5) 3(1) 2(0.5) 1(0.5) | 7,(3) | 5(0.5) 3(0.5) | 5(3) | 4(0.5) 3(0.5) 4(0.5) 5(0.5) 3(0.5) 5(0.5) | 6(3) | 1'(0.5) 6(0.5) 5(0.5) 3(0.5) 5(0.5) 3(0.5) | 2(1) 1(1) 6,(2)",
    jamStyleId: 'slow_blues',
    jamProgressionId: 'minor_blues',
  },
  {
    id: 'chr_song_turkish_march',
    tier: 'advanced',
    title: '土耳其进行曲主题（半音阶极速）',
    focus: '高频 16 分音符半音绕指（7 6 #5 6 1\'）训练推杆极速复位',
    bpm: 112,
    harmonicaType: 'chromatic12',
    key: 'C',
    author: 'Mozart / HarpStudio',
    notation:
      "7(0.5) 6(0.5) #5(0.5) 6(0.5) | 1'(2) | 2'(0.5) 1'(0.5) 7(0.5) 1'(0.5) | 3'(2) | 4'(0.5) 3'(0.5) #2'(0.5) 3'(0.5) | 7'(0.5) 6'(0.5) #5'(0.5) 6'(0.5) 7'(0.5) 6'(0.5) #5'(0.5) 6'(0.5) | 1''(2) | 6'(1) 1''(1) | 7'(0.5) 6'(0.5) 5'(0.5) #4'(0.5) | 5'(1) 3'(1)",
    jamStyleId: 'pop_ballad',
    jamProgressionId: 'canon',
  },
];
