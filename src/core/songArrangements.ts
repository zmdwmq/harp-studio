import type { JamGmPrograms, JamStyleId } from './jamStyles';

export interface CuratedSongArrangement {
  songId: string;
  styleId: JamStyleId;
  arrangementLabel: string;
  beatsPerBar?: 3 | 4;
  /** 首调 1=C 逐小节和弦进行（运行时自动按 songKey 移调） */
  chordsC: string;
  gmOverride?: Partial<JamGmPrograms>;
  recommendedVolumes?: {
    drums?: number;
    bass?: number;
    comp?: number;
  };
}

const DRUMLESS_VOLUMES = { drums: 0, bass: 0.85, comp: 0.85 } as const;
const SOFT_PERC_VOLUMES = { drums: 0.45, bass: 0.82, comp: 0.85 } as const;

export const CURATED_SONG_ARRANGEMENTS: readonly CuratedSongArrangement[] = [
  // =========================================================================
  // 1. 动态跟吹主曲库（6 首）
  // =========================================================================
  {
    songId: 'tab_ode_to_joy',
    styleId: 'classical_march',
    arrangementLabel: '大众经典编配 · 古典管弦进行',
    beatsPerBar: 4,
    chordsC:
      'C | G | C | G7 | C | G | F G | C | G | G | G C | F G | C | G | F G | C',
    recommendedVolumes: SOFT_PERC_VOLUMES,
  },
  {
    songId: 'tab_twinkle_star',
    styleId: 'classical_piano_arp',
    arrangementLabel: '大众经典编配 · 莫扎特钢琴分解',
    beatsPerBar: 4,
    chordsC:
      'C | F C | F C | G7 C | C F | C G7 | C F | C G7 | C | F C | F C | G7 C',
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'tab_blues_scale_drill',
    styleId: 'blues_shuffle',
    arrangementLabel: '二把位布鲁斯 Shuffle 律动',
    beatsPerBar: 4,
    chordsC: 'G7 | C7 G7 | G7',
  },
  {
    songId: 'tab_farewell_song',
    styleId: 'acoustic_folk_finger',
    arrangementLabel: '大众经典编配 · 民谣木吉他指弹',
    beatsPerBar: 4,
    chordsC:
      'C | F C | C Am | G | C | F C | C G7 | C | F | G C | F Am | G | C | F C | C G7 | C',
    recommendedVolumes: SOFT_PERC_VOLUMES,
  },
  {
    songId: 'tab_jasmine_flower',
    styleId: 'chinese_folk_guzheng',
    arrangementLabel: '大众经典编配 · 国风古筝竹韵',
    beatsPerBar: 4,
    chordsC:
      'C | G | C | G | C | F C | C Em | C | Dm G | C | Dm G | C | C Em | F C | Dm G | C',
    recommendedVolumes: SOFT_PERC_VOLUMES,
  },
  {
    songId: 'tab_canon_theme',
    styleId: 'baroque_canon',
    arrangementLabel: '大众经典编配 · 巴洛克卡农弦乐',
    beatsPerBar: 4,
    chordsC:
      'C G | Am Em | F C | F G | C G | Am Em | F C | F G | C G | Am Em | F C | F G | C G | Am Em | F G | C',
    recommendedVolumes: DRUMLESS_VOLUMES,
  },

  // =========================================================================
  // 2. 半音阶 36 首分级曲库（入门 12 + 进阶 12 + 高阶 12）
  // =========================================================================
  {
    songId: 'chr_song_ode_to_joy',
    styleId: 'classical_march',
    arrangementLabel: '大众经典编配 · 古典管弦进行',
    beatsPerBar: 4,
    chordsC:
      'C | G | C | G7 | C | G | F G | C | G | G | G C | F G | C | G | F G | C',
    recommendedVolumes: SOFT_PERC_VOLUMES,
  },
  {
    songId: 'chr_song_twinkle_var',
    styleId: 'classical_piano_arp',
    arrangementLabel: '大众经典编配 · 莫扎特钢琴分解',
    beatsPerBar: 4,
    chordsC:
      'C | F C | F C | G7 C | C F | C G7 | C | F C | F C | G7 C | G7 | C',
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_farewell',
    styleId: 'acoustic_folk_finger',
    arrangementLabel: '大众经典编配 · 民谣木吉他指弹',
    beatsPerBar: 4,
    chordsC:
      'C | F C | C Am | G | C | F C | C G7 | C | F | G C | F Am | G | C | F C | C G7 | C',
    recommendedVolumes: SOFT_PERC_VOLUMES,
  },
  {
    songId: 'chr_song_red_river_valley',
    styleId: 'acoustic_folk_finger',
    arrangementLabel: '大众经典编配 · 北美民谣吉他指弹',
    beatsPerBar: 4,
    chordsC:
      'C | C | C | G7 | F | C | G7 | C | C | C | G7 | C | F | C | G7 | C',
    recommendedVolumes: SOFT_PERC_VOLUMES,
  },
  {
    songId: 'chr_song_auld_lang_syne',
    styleId: 'acoustic_folk_finger',
    arrangementLabel: '大众经典编配 · 苏格兰民谣吉他弦乐',
    beatsPerBar: 4,
    chordsC:
      'C | G7 | C | F | C | G7 | Am F | C | C | G7 | C | F | C | G7 | Am F | C',
    gmOverride: { pad: 49 },
    recommendedVolumes: SOFT_PERC_VOLUMES,
  },
  {
    songId: 'chr_song_brahms_lullaby',
    styleId: 'classical_piano_arp',
    arrangementLabel: '大众经典编配 · 摇篮曲钢琴柔音',
    beatsPerBar: 4,
    chordsC:
      'C | C | C | G7 | G7 | G7 | G7 | C | F | C | F | C | F | C | G7 | C',
    gmOverride: { comp: 0, pad: 49 },
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_old_folks_at_home',
    styleId: 'country_folk_strum',
    arrangementLabel: '大众经典编配 · 乡村木吉他扫弦',
    beatsPerBar: 4,
    chordsC:
      'C | F C | C | G7 | C | F C | G7 | C | G7 | C | F | G7 | C | F C | G7 | C',
    recommendedVolumes: SOFT_PERC_VOLUMES,
  },
  {
    songId: 'chr_song_shenandoah',
    styleId: 'acoustic_folk_finger',
    arrangementLabel: '大众经典编配 · 民谣木吉他指弹',
    beatsPerBar: 4,
    chordsC:
      'C | C | F C | C Am | G7 | C | F | G7 | C | C | F | C Am | G7 | C | C | G7 | C',
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_home_on_the_range',
    styleId: 'viennese_waltz',
    arrangementLabel: '大众经典编配 · 三拍牧场圆舞曲',
    beatsPerBar: 3,
    chordsC:
      'C | C | F | F | C | C | G7 | G7 | C | C | F | F | C | G7 | C',
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_when_the_saints',
    styleId: 'country_folk_strum',
    arrangementLabel: '大众经典编配 · 轻快民谣管乐律动',
    beatsPerBar: 4,
    chordsC:
      'C | C | C | G7 | C | F | C G7 | C | C | C | C | G7 | C | F | C G7 | C',
  },
  {
    songId: 'chr_song_oh_susanna',
    styleId: 'country_folk_strum',
    arrangementLabel: '大众经典编配 · 乡村木吉他扫弦',
    beatsPerBar: 4,
    chordsC:
      'C | C | C | C | G7 | C | C | G7 | C | F | F | C | G7 | C | C | G7 | C',
  },
  {
    songId: 'chr_song_edelweiss_folk',
    styleId: 'viennese_waltz',
    arrangementLabel: '大众经典编配 · 阿尔卑斯三拍圆舞曲',
    beatsPerBar: 3,
    chordsC:
      'C | G7 | C | F | C | Am | F | G7 | C | G7 | C | F | C | G7 | C | C | G7 | C | F | G7 | C | G7 | C | F | C | G7 | C | C',
    recommendedVolumes: DRUMLESS_VOLUMES,
  },

  // 进阶级 12 首
  {
    songId: 'chr_song_greensleeves',
    styleId: 'folk_6_8_arpeggio',
    arrangementLabel: '大众经典编配 · 文艺复兴 6/8 鲁特琴分解',
    beatsPerBar: 4,
    chordsC:
      'Am | C | G | Am | E7 | Am | C | G | Am | E7 | Am | C | G | Am | E7 | C | G | Am',
    gmOverride: { comp: 24, bass: 42, pad: 49 },
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_amazing_grace',
    styleId: 'viennese_waltz',
    arrangementLabel: '大众经典编配 · 圣咏三拍风琴弦乐',
    beatsPerBar: 3,
    chordsC:
      'C | C | F | C | C | C | G7 | C | C | F | C | C | G7 | C | C | C | F | C | C | G7 | C',
    gmOverride: { comp: 19, bass: 42, pad: 48 },
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_beautiful_dreamer',
    styleId: 'folk_6_8_arpeggio',
    arrangementLabel: '大众经典编配 · 竖琴 6/8 梦幻分解',
    beatsPerBar: 4,
    chordsC:
      'C | C | C | E7 | F | F | C | G7 | C | C | C | C | F | G7 | C',
    gmOverride: { comp: 46, bass: 42, pad: 49 },
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_scarborough_fair',
    styleId: 'acoustic_folk_finger',
    arrangementLabel: '大众经典编配 · 英伦 Dorian 木吉他指弹',
    beatsPerBar: 4,
    chordsC:
      'Dm | Dm | C | Dm | F | C | Dm | Am | Dm | Dm | C | Dm | Dm | C | C | Dm',
    gmOverride: { comp: 24, bass: 42, pad: 49 },
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_jasmine_chromatic',
    styleId: 'chinese_folk_guzheng',
    arrangementLabel: '大众经典编配 · 国风古筝竹韵',
    beatsPerBar: 4,
    chordsC:
      'C | G | C | G | C | F C | C Em | C | Dm G | C | Dm G | C | F C | G C',
    recommendedVolumes: SOFT_PERC_VOLUMES,
  },
  {
    songId: 'chr_song_danny_boy',
    styleId: 'acoustic_folk_finger',
    arrangementLabel: '大众经典编配 · 爱尔兰民谣吉他弦乐',
    beatsPerBar: 4,
    chordsC:
      'C | F | C | G7 | G7 | C | Am | F G7 | C | C',
    gmOverride: { comp: 24, bass: 42, pad: 49 },
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_minuet_g',
    styleId: 'baroque_canon',
    arrangementLabel: '大众经典编配 · 巴赫羽管键琴小步舞曲',
    beatsPerBar: 4,
    chordsC:
      'C | C | F | C | Dm | C | G7 | C | C | C | F | C | Dm | C | G7 | C',
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_swan_saint_saens',
    styleId: 'classical_piano_arp',
    arrangementLabel: '大众经典编配 · 圣桑《天鹅》竖琴大提琴',
    beatsPerBar: 4,
    chordsC:
      'C | C | Am | Em | F | G7 | C G7 | C | C | C | Am | Em | F | G7 | C',
    gmOverride: { comp: 46, bass: 42, pad: 49 },
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_la_vie_folk',
    styleId: 'viennese_waltz',
    arrangementLabel: '大众经典编配 · 法式香颂手风琴圆舞曲',
    beatsPerBar: 3,
    chordsC:
      'C | Am | Dm | G7 | C | Dm | G7 | C | C | Am | Dm | G7 | C | G7 | C',
    gmOverride: { comp: 21, bass: 32, pad: 49 },
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_house_rising_sun',
    styleId: 'folk_6_8_arpeggio',
    arrangementLabel: '大众经典编配 · 日升之屋 6/8 标志爬音',
    beatsPerBar: 4,
    chordsC:
      'Am | C | D | F | Am | C | E7 | E7 | Am | C | D | F | Am | E7 | Am',
    recommendedVolumes: { drums: 0.65, bass: 0.85, comp: 0.9 },
  },
  {
    songId: 'chr_song_blue_bossa_theme',
    styleId: 'bossa_nova',
    arrangementLabel: '大众经典编配 · Blue Bossa 尼龙吉他切分',
    beatsPerBar: 4,
    chordsC:
      'Cm7 | Fm7 | Dm7b5 | G7 | Cm7 | Fm7 | Cm7 | Cm7 | Fm7 | Dm7b5 | G7 | Cm7 | Dm7b5 G7 | Cm7',
    recommendedVolumes: { drums: 0.6, bass: 0.85, comp: 0.88 },
  },
  {
    songId: 'chr_song_el_condor_pasa',
    styleId: 'folk_6_8_arpeggio',
    arrangementLabel: '大众经典编配 · 安第斯山鹰木吉他分解',
    beatsPerBar: 4,
    chordsC:
      'Am | Am | C | Am | C | Am | G Am | Am | Am | Am | C | Am | C | Am | G Am | Am',
    gmOverride: { comp: 24, bass: 32, pad: 75 },
    recommendedVolumes: SOFT_PERC_VOLUMES,
  },

  // 高阶级 12 首
  {
    songId: 'chr_song_canon_variation',
    styleId: 'baroque_canon',
    arrangementLabel: '大众经典编配 · 巴洛克卡农弦乐',
    beatsPerBar: 4,
    chordsC:
      'C G | Am Em | F C | F G | C G | Am Em | F C | F G | C G | Am Em | F C | F G | C',
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_fur_elise',
    styleId: 'classical_piano_arp',
    arrangementLabel: '大众经典编配 · 贝多芬钢琴分解和弦',
    beatsPerBar: 4,
    chordsC:
      'Am | Am E7 | Am | E7 | Am | Am E7 | Am | E7 Am | C | G | Am | E7 | Am | Am E7 | Am | E7 | Am',
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_blue_danube',
    styleId: 'viennese_waltz',
    arrangementLabel: '大众经典编配 · 维也纳圆舞曲管弦',
    beatsPerBar: 3,
    chordsC:
      'C | C | C | C | C | C | G7 | G7 | G7 | G7 | G7 | G7 | G7 | G7 | C',
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_autumn_ii_v_i',
    styleId: 'jazz_swing',
    arrangementLabel: '大众经典编配 · 秋叶标准 ii-V-I 爵士',
    beatsPerBar: 4,
    chordsC:
      'Dm7 | G7 | Cmaj7 | Fmaj7 | Bm7b5 | E7 | Am | Am | Dm7 | G7 | Cmaj7 | Fmaj7 | Bm7b5 E7 | Am',
  },
  {
    songId: 'chr_song_minor_blues_theme',
    styleId: 'slow_blues',
    arrangementLabel: '大众经典编配 · 夏日时光慢板小调布鲁斯',
    beatsPerBar: 4,
    chordsC:
      'Am7 | Am7 | Dm7 | Am7 | Am7 | E7 | Dm7 | E7 | Am7 | Am7 | Dm7 | F7 | Dm7 E7 | Am7',
  },
  {
    songId: 'chr_song_turkish_march',
    styleId: 'classical_march',
    arrangementLabel: '大众经典编配 · 莫扎特土耳其进行曲',
    beatsPerBar: 4,
    chordsC:
      'Am | Am | Am | C | Am | Am | Am | Am | G | C | G | C | Dm Am | E7 | Am | Am | C | C | Am',
    gmOverride: { comp: 6, bass: 43, pad: 48 },
    recommendedVolumes: SOFT_PERC_VOLUMES,
  },
  {
    songId: 'chr_song_flight_bumblebee_etude',
    styleId: 'classical_march',
    arrangementLabel: '古典疾速弦乐拨奏',
    beatsPerBar: 4,
    chordsC: 'Am | C | Dm E7 | Am',
    gmOverride: { comp: 45, bass: 43, pad: 48 },
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_take_five_groove',
    styleId: 'jazz_swing',
    arrangementLabel: '爵士俱乐部摇摆律动',
    beatsPerBar: 4,
    chordsC: 'Cm7 | Cm7 | Fm7 | Cm7 | Fm7 | Cm7',
  },
  {
    songId: 'chr_song_dvorak_humoresque',
    styleId: 'classical_piano_arp',
    arrangementLabel: '大众经典编配 · 德沃夏克弦乐钢琴',
    beatsPerBar: 4,
    chordsC: 'C | F C | C G7 | C | C | F C | Dm G7 | C',
    gmOverride: { comp: 0, bass: 45, pad: 48 },
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_chopin_nocturne_etude',
    styleId: 'classical_piano_arp',
    arrangementLabel: '大众经典编配 · 肖邦式夜曲钢琴分解',
    beatsPerBar: 4,
    chordsC: 'C | C | C | G7 | G7 | C | C | G7 | C',
    gmOverride: { comp: 0, bass: 42, pad: 49 },
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'chr_song_funk_chromatic_riff',
    styleId: 'funk',
    arrangementLabel: '放克十六分切分律动',
    beatsPerBar: 4,
    chordsC: 'C7 | C7 | F7 | C7',
  },
  {
    songId: 'chr_song_giant_steps_etude',
    styleId: 'jazz_swing',
    arrangementLabel: '现代爵士三度转调 Swing',
    beatsPerBar: 4,
    chordsC:
      'Cmaj7 | Ab7 | Abmaj7 | E7 | Emaj7 | C7 | Cmaj7 | G7 | Abmaj7 | F#7 | Dm7 G7 | Cmaj7',
  },

  // =========================================================================
  // 3. 布鲁斯 Cross Harp 专项课程（6 首）
  // =========================================================================
  {
    songId: 'blues_ch_01_root_groove',
    styleId: 'blues_shuffle',
    arrangementLabel: '12小节二把位布鲁斯 Shuffle',
    beatsPerBar: 4,
    chordsC: 'C7 | C7 | F7 | C7 | C7 | F7 | G7 | C7',
  },
  {
    songId: 'blues_ch_02_4draw_bend',
    styleId: 'slow_blues',
    arrangementLabel: '慢板 12/8 布鲁斯风琴伴奏',
    beatsPerBar: 4,
    chordsC: 'C7 | C7 | F7 | C7 | F7 | C7 | G7 | C7',
  },
  {
    songId: 'blues_ch_03_3draw_bend',
    styleId: 'slow_blues',
    arrangementLabel: '慢板 12/8 布鲁斯风琴伴奏',
    beatsPerBar: 4,
    chordsC: 'C7 | C7 | G7 | C7 | F7 | C7 | G7 | C7',
  },
  {
    songId: 'blues_ch_04_vibrato_trill',
    styleId: 'blues_shuffle',
    arrangementLabel: '芝加哥布鲁斯 Shuffle',
    beatsPerBar: 4,
    chordsC: 'C7 | F7 | C7 | C7 | F7 | F7 | G7 | C7',
  },
  {
    songId: 'blues_ch_05_chicago_riff',
    styleId: 'blues_shuffle',
    arrangementLabel: '芝加哥布鲁斯 Quick Change',
    beatsPerBar: 4,
    chordsC: 'C7 | F7 | C7 | C7 | F7 | C7 | G7 | C7',
  },
  {
    songId: 'blues_ch_06_12bar_showcase',
    styleId: 'blues_rock',
    arrangementLabel: '布鲁斯摇滚十二小节强力律动',
    beatsPerBar: 4,
    chordsC:
      'C7 | C7 | C7 | C7 | F7 | F7 | C7 | C7 | G7 | F7 | C7 | G7 C7',
  },

  // =========================================================================
  // 4. 30 天分级课程经典曲目（按 songId 匹配）
  // =========================================================================
  {
    songId: 'cur_d4_mary',
    styleId: 'classical_piano_arp',
    arrangementLabel: '钢琴分解和弦伴奏',
    beatsPerBar: 4,
    chordsC: 'C | C | G7 | C | C | C | G7 | C',
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'cur_d5_twinkle',
    styleId: 'classical_piano_arp',
    arrangementLabel: '莫扎特钢琴分解伴奏',
    beatsPerBar: 4,
    chordsC: 'C | F C | F C | G7 C',
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
  {
    songId: 'cur_d6_ode_to_joy',
    styleId: 'classical_march',
    arrangementLabel: '古典管弦进行伴奏',
    beatsPerBar: 4,
    chordsC: 'C | G | C | G7',
    recommendedVolumes: SOFT_PERC_VOLUMES,
  },
  {
    songId: 'cur_d8_two_tigers',
    styleId: 'country_folk_strum',
    arrangementLabel: '轻快木吉他扫弦伴奏',
    beatsPerBar: 4,
    chordsC: 'C | C | C | C | F C | F C',
  },
  {
    songId: 'cur_d10_farewell',
    styleId: 'acoustic_folk_finger',
    arrangementLabel: '民谣木吉他指弹伴奏',
    beatsPerBar: 4,
    chordsC: 'C | F C | C Am | G',
    recommendedVolumes: SOFT_PERC_VOLUMES,
  },
  {
    songId: 'cur_d14_edelweiss',
    styleId: 'viennese_waltz',
    arrangementLabel: '三拍圆舞曲伴奏',
    beatsPerBar: 3,
    chordsC: 'C | G7 | C | F | C | G7 | C',
    recommendedVolumes: DRUMLESS_VOLUMES,
  },
];

const ARRANGEMENT_BY_ID = new Map<string, CuratedSongArrangement>(
  CURATED_SONG_ARRANGEMENTS.map((entry) => [entry.songId, entry]),
);

/**
 * 将和弦进行字符串精确对齐到曲谱实际小节数（不足时安全循环末句/主和弦，超出时截断并确保末小节落主和弦）
 */
export function alignChordsToBarCount(chordsText: string, targetBars: number): string[] {
  const rawBars = chordsText
    .split('|')
    .map((b) => b.trim())
    .filter(Boolean);
  if (rawBars.length === 0 || targetBars <= 0) return rawBars;
  if (rawBars.length === targetBars) return rawBars;
  if (rawBars.length > targetBars) {
    const sliced = rawBars.slice(0, targetBars);
    sliced[sliced.length - 1] = rawBars[rawBars.length - 1];
    return sliced;
  }
  const out = [...rawBars];
  while (out.length < targetBars) {
    out.push(rawBars[out.length % rawBars.length]);
  }
  return out;
}

/**
 * 根据 songId 或曲目标题查找大众经典编配档案
 */
export function findCuratedArrangement(
  songId?: string,
  title?: string,
): CuratedSongArrangement | null {
  if (songId) {
    const exact = ARRANGEMENT_BY_ID.get(songId);
    if (exact) return exact;
  }
  const cleanTitle = (title ?? '').toLowerCase();
  if (!cleanTitle) return null;
  if (cleanTitle.includes('卡农')) return ARRANGEMENT_BY_ID.get('tab_canon_theme') ?? null;
  if (cleanTitle.includes('欢乐颂')) return ARRANGEMENT_BY_ID.get('tab_ode_to_joy') ?? null;
  if (cleanTitle.includes('小星星')) return ARRANGEMENT_BY_ID.get('tab_twinkle_star') ?? null;
  if (cleanTitle.includes('茉莉花')) return ARRANGEMENT_BY_ID.get('tab_jasmine_flower') ?? null;
  if (cleanTitle.includes('送别')) return ARRANGEMENT_BY_ID.get('tab_farewell_song') ?? null;
  if (cleanTitle.includes('致爱丽丝')) return ARRANGEMENT_BY_ID.get('chr_song_fur_elise') ?? null;
  if (cleanTitle.includes('蓝色多瑙河')) return ARRANGEMENT_BY_ID.get('chr_song_blue_danube') ?? null;
  if (cleanTitle.includes('日升之屋')) return ARRANGEMENT_BY_ID.get('chr_song_house_rising_sun') ?? null;
  if (cleanTitle.includes('绿袖子')) return ARRANGEMENT_BY_ID.get('chr_song_greensleeves') ?? null;
  if (cleanTitle.includes('摇篮曲')) return ARRANGEMENT_BY_ID.get('chr_song_brahms_lullaby') ?? null;
  if (cleanTitle.includes('奇异恩典')) return ARRANGEMENT_BY_ID.get('chr_song_amazing_grace') ?? null;
  if (cleanTitle.includes('红河谷')) return ARRANGEMENT_BY_ID.get('chr_song_red_river_valley') ?? null;
  if (cleanTitle.includes('友谊地久天长')) return ARRANGEMENT_BY_ID.get('chr_song_auld_lang_syne') ?? null;
  if (cleanTitle.includes('土耳其进行曲')) return ARRANGEMENT_BY_ID.get('chr_song_turkish_march') ?? null;
  if (cleanTitle.includes('幽默曲')) return ARRANGEMENT_BY_ID.get('chr_song_dvorak_humoresque') ?? null;
  return null;
}
