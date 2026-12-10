export type LickCategory = 'blues' | 'jazz' | 'pop' | 'classical';

export const LICK_CATEGORY_LABELS: Record<LickCategory, string> = {
  blues: '布鲁斯',
  jazz: '爵士',
  pop: '流行',
  classical: '古典',
};

export interface PresetLickEntry {
  id: string;
  category: LickCategory;
  label: string;
  text: string;
  tip: string;
}

/** 32 条半音阶精选乐句库（布鲁斯 / 爵士 / 流行 / 古典 各 8 条） */
export const CHROMATIC_PRESET_LICKS: PresetLickEntry[] = [
  // 布鲁斯 (8)
  {
    id: 'lick_blues_turnaround',
    category: 'blues',
    label: 'Blues 回转经典',
    text: '1 b3 4 #4 5 b7 5 1',
    tip: '涵盖 b3/#4/b7 三处关键推杆音',
  },
  {
    id: 'lick_blues_descent',
    category: 'blues',
    label: '布鲁斯下行蓝音',
    text: "'1 b7 5 #4 4 b3 1",
    tip: '从高八度主音一路穿切降五音滑落',
  },
  {
    id: 'lick_blues_shuffle_riff',
    category: 'blues',
    label: 'Shuffle 切分主题',
    text: '.5 1 b3 3 | 5 b3 1 .b7 1',
    tip: '小三度滑入大三度，营造 Shuffle 摇摆张力',
  },
  {
    id: 'lick_blues_call_response',
    category: 'blues',
    label: 'IV 级和弦呼应句',
    text: '4 b6 6 b7 | 6 4 b3 1',
    tip: '适合在 12 小节第 5 小节 IV7 时切入',
  },
  {
    id: 'lick_blues_double_chrome',
    category: 'blues',
    label: '半音围攻五音',
    text: 'b3 3 4 #4 5 | b7 5 4 b3 1',
    tip: '连续 4 个半音上行直冲 5 音高潮',
  },
  {
    id: 'lick_blues_boogie_bass',
    category: 'blues',
    label: 'Boogie Woogie 律动',
    text: '.1 .3 .5 .6 .b7 .6 .5 .3',
    tip: '低音区夯实和弦骨架，练稳推杆吸气',
  },
  {
    id: 'lick_blues_v_turn',
    category: 'blues',
    label: 'V7 属七收尾转回',
    text: "5 4 b3 2 | b2 1 .b7 .5 1",
    tip: '9–12 小节转回 I 级的半音解决线条',
  },
  {
    id: 'lick_blues_minor_hook',
    category: 'blues',
    label: '小调布鲁斯呼喊',
    text: "1 b3 4 5 | b7 '1 b7 5 4 b3",
    tip: '高张力小调五声核心乐句',
  },

  // 爵士 (8)
  {
    id: 'lick_jazz_251_enc',
    category: 'jazz',
    label: 'ii-V-I 围音',
    text: '2 4 6 1 | 7 5 4 3',
    tip: '精准连接 Dm7 三五音与 G7 七三音解决',
  },
  {
    id: 'lick_jazz_bebop_dom',
    category: 'jazz',
    label: 'Bebop 属七下行',
    text: "'1 b7 6 b6 5 4 3 1",
    tip: '强拍踩稳和弦骨干音的经典 Bebop 音阶句',
  },
  {
    id: 'lick_jazz_1235',
    category: 'jazz',
    label: 'Coltrane 1-2-3-5 模进',
    text: "1 2 3 5 | 2 3 #4 6 | 3 #4 #5 7",
    tip: '逐级模进训练多调推杆快速转换',
  },
  {
    id: 'lick_jazz_altered_v',
    category: 'jazz',
    label: '变化属七 V7alt',
    text: '5 b6 #6 7 | b3 b2 1',
    tip: '融合 b9/#9/#5 外音创造剧烈爵士解决',
  },
  {
    id: 'lick_jazz_guide_line',
    category: 'jazz',
    label: '导音半音连接',
    text: '4 3 b3 2 | 7 b7 6 5',
    tip: '专注和弦三七音的平滑半音下行线',
  },
  {
    id: 'lick_jazz_honeysuckle',
    category: 'jazz',
    label: 'Swing 四度跳进',
    text: "3 6 5 '1 | 7 5 4 3",
    tip: '摇摆标准曲常用跨孔四度旋律线条',
  },
  {
    id: 'lick_jazz_min7b5',
    category: 'jazz',
    label: '小调 ii-V (m7b5)',
    text: '2 4 b6 1 | 7 b6 5 3',
    tip: '半减七和弦降六度半音特征音句',
  },
  {
    id: 'lick_jazz_turnback',
    category: 'jazz',
    label: 'I-vi-ii-V 半音回转',
    text: "1 7 6 b6 | 5 #4 4 3",
    tip: '标准曲尾奏 4 小节万用下行通道',
  },

  // 流行 (8)
  {
    id: 'lick_pop_pent_leap',
    category: 'pop',
    label: '五声跳跃流行句',
    text: "1 2 3 5 | 6 '1 6 5",
    tip: '明快开放的流行华彩起承句',
  },
  {
    id: 'lick_pop_ballad_1645',
    category: 'pop',
    label: '抒情 1-6-4-5 副歌线',
    text: "3 5 '1 7 | 6 5 4 3 2",
    tip: '流畅的歌唱性连奏曲线，练 7 孔呼吸衔接',
  },
  {
    id: 'lick_pop_appoggiatura',
    category: 'pop',
    label: '流行推杆半音润色',
    text: '#2 3 5 #4 5 | 6 #5 6 5 3',
    tip: '用短暂推杆前倚音润色大调三音与五音',
  },
  {
    id: 'lick_pop_rnb_run',
    category: 'pop',
    label: 'R&B 五声转音',
    text: "'1 6 5 b5 4 | 3 2 1 .6 1",
    tip: '经过 b5 音的快速丝滑装饰转音',
  },
  {
    id: 'lick_pop_city_maj7',
    category: 'pop',
    label: 'City Pop 大七上行',
    text: "1 3 5 7 | '2 '1 7 6 5",
    tip: '突显 Maj7 与 Nine 音的都市浪漫和声',
  },
  {
    id: 'lick_pop_suspension',
    category: 'pop',
    label: 'Sus4 留音解决',
    text: "5 4 3 2 | 4 3 2 1",
    tip: '经典的级进叹息落音，注重连音细腻度',
  },
  {
    id: 'lick_pop_bossa',
    category: 'pop',
    label: 'Bossa Nova 轻盈切分',
    text: "3 5 6 7 | #5 6 5 3",
    tip: '带一点拉丁小调微醺味道的推杆倚音',
  },
  {
    id: 'lick_pop_anthem_climb',
    category: 'pop',
    label: '副歌推向高音区',
    text: "5 6 '1 '2 | '3 '2 '1 6 5",
    tip: '平滑过渡第 8 孔高音 1 与高音 3',
  },

  // 古典 (8)
  {
    id: 'lick_cls_bach_cello',
    category: 'classical',
    label: '巴赫大提琴组曲模进',
    text: "1 5 '1 '3 | '2 '1 7 '1 5",
    tip: '大跳分解和弦练习清晰单音精准度',
  },
  {
    id: 'lick_cls_fur_elise',
    category: 'classical',
    label: '致爱丽丝半音摆动',
    text: "3 #2 3 #2 | 3 .7 2 1 .6",
    tip: '高频推杆按放弹性与纯净度最佳试金石',
  },
  {
    id: 'lick_cls_harmonic_min',
    category: 'classical',
    label: '和声小调戏剧下行',
    text: "6 #5 4 3 | 2 1 .7 .6",
    tip: '大二度半增音程（#5→4）练准推杆音准',
  },
  {
    id: 'lick_cls_baroque_ornament',
    category: 'classical',
    label: '巴洛克半音回音',
    text: '5 #5 5 #4 5 | 3 4 3 #2 3',
    tip: '围绕骨干音上下邻音半音回旋装饰',
  },
  {
    id: 'lick_cls_mozart_rondo',
    category: 'classical',
    label: '莫扎特回旋曲音型',
    text: "7 6 #5 6 | '1 '2 '1 7 '1",
    tip: '轻巧颗粒感吐音串联推杆',
  },
  {
    id: 'lick_cls_arpeggio_cadence',
    category: 'classical',
    label: '古典属七终止琶音',
    text: '.5 .7 2 4 | 5 4 3 2 1',
    tip: '完整覆盖低音区到中音区的属七解决',
  },
  {
    id: 'lick_cls_waltz_leap',
    category: 'classical',
    label: '圆舞曲八度优雅跳音',
    text: "1 5 '1 | 7 6 5 | 4 3 2",
    tip: '练稳大跳后立即收敛唇型的控制力',
  },
  {
    id: 'lick_cls_chromatic_etude',
    category: 'classical',
    label: '半音阶练习曲（连音）',
    text: '1 #1 2 #2 | 3 4 #4 5 | #5 6 #6 7',
    tip: '一个八度全部 12 个半音连贯均速推进',
  },
];
