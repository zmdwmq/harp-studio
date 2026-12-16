import React from 'react';
import { Lightbulb } from 'lucide-react';
import { AppLocale } from '../core/i18n';

const TIPS_BY_LOCALE: Record<AppLocale, string[]> = {
  zh: [
    '使用雅马哈 AG06mk2 等带硬件监听的声卡时，请保持「耳返：关」，避免声音重叠产生回声。',
    '十孔口琴不会算伴奏移调？切到「高级模式」，用「移调换算」选原曲调和 1~12 把位即可一键匹配！',
    '录完第 1 轨后，在「高级模式」可继续叠录和声轨，或导入本地音频分轨一起混音。',
    '舞台左上角支持一键切换「简谱」或「音名」，并可切到「调琴频率监测」辅助修琴。',
    '没录完的曲子记得点「保存工程 (.harpproj)」，下次打开可完整还原伴奏、多轨与音色！',
    '练布鲁斯摇摆律动时，节拍器节奏型可选「摇摆 Shuffle」搭配 12/8 拍或 4/4 拍。',
    '叠录慢半拍？用「一键校准」测算声卡延迟，或在多轨机架用 -5/+5ms 微调对齐，并可开启「预备拍」。',
    '舞台选择「曲目调性」可自动计算把位并高亮布鲁斯音阶，下方实时音高轨迹图助你练稳压音与颤音。',
    '录完后点「视频」按钮可一键导出 720p 动态口琴孔位动画视频（加载动态简谱时自动叠加滚动简谱与歌词字幕）！',
    '点顶部「插件」可切换扩展主题/调弦/音色，也支持在线仓库/URL 一键安装或导入导出 .harp-plugin.json！',
    '导入伴奏后会自动测调并推荐 1/2 把位口琴调性；多轨机架支持一键「母带」润色、「切Take」与「A-B 局部补录」。',
    '动态简谱支持导入 .mid/.midi 文件、点击小节框选 A-B 循环（连 2 遍≥90分提速）、练后抢拍/拖拍与音分复盘叠加，以及 Space/R/踏板控制！',
    '开启「听音找孔 & 压音肌肉记忆」插件，支持压音阶梯靶心 (±22¢ 稳音充能)、布鲁斯音程听辨与「只练薄弱孔」；顶部插件栏可打开「准音仪表盘」辅助调琴！',
    '录音前可先点「采样底噪」提取环境噪声；多轨机架支持「降噪」「修音(框选静音/裁剪/消咔哒)」「Pan声像」与 -14 LUFS 导出标准化！',
    '「半音阶 12 调」现已支持 27 种音阶/布鲁斯/爵士模式、乐句 12 调移调机、和弦导音盲吹、16 孔倍低音专项、Walking Bass 伴奏与生疏调复习！',
    '节拍器点击 LED 可自定义强/弱/静音拍，支持 Tap 测速、静音稳拍盲打、自动阶梯提速、2/4 反拍与同步伴奏倍速！',
    '「实时扒谱」支持从已录音轨直读音高轨迹、1/4~1/16/三连音节拍量化、单音半音微调/合并/删误判，并一键发送至动态简谱跟吹！',
    '桌面端可直接将 MP3/WAV/FLAC 伴奏文件拖入窗口加载，点击口琴孔位或音阶卡片均可直接试听音高！',
    '顶部「全部 / 练琴 / 录音」视图胶囊可一键屏蔽无关面板；按 Ctrl+Shift+P 随时打开曲目与项目中心！',
    '导入伴奏后已自动测拍生成节拍网格，按 G 键可切换「AB 按拍吸附」，搭配 Phase Vocoder 享受高音质移调变速！',
    '调音台支持真实声学卷积 IR（含自定义 .wav IR 导入）与伴奏「口琴中频让位」，搭配 B 站/抖音/网易云响度预设一键出片！',
    '「复盘简谱轨」支持导入音频离线自动转简谱并「入库曲目中心」，多轨机架点「技巧点评」可追踪颤音/压音/吐音进步曲线！',
    '在「曲目中心」可星标收藏常练曲目、导出目录清单备份，或一键打包轻量/完整 .harppack 分享给琴友直接跟吹！',
    '没有伴奏音频也能练！打开「即兴伴奏」即可按调实时合成 6 种风格伴奏，孔位舞台还会实时标注和弦内音并给即兴打分！',
    '半音阶「30天课程/曲库」现已内置 30 天专属路径与 18 首带推杆标记曲目，还支持推杆干净度与 3/7 孔换气四维技巧点评！',
    '顶部「今日目标环」可实时追踪练习时长与严格连续打卡（不支持补签），点击即可打开成就徽章墙，跟吹曲目按准确度与次数解锁 1–3★！',
    '戴耳机叠录对不准？点击录音区「校准 Xms」胶囊可用「8 拍对拍校准」测算耳机与声卡真实延迟，且按 WebAudio/WASAPI 分别记忆！',
    'Pro 用户已内置 GeneralUser GS 真实乐器音色库（支持钢琴/电钢琴/口琴/尼龙吉他示范切换），还能一键导出高清 PNG / A4 可打印孔位谱纸！',
    '换电脑或重装系统前，在「设置 → 个人数据备份」或动力仪表盘免费导出 .harpbackup.json，完整带走打卡、段位、自建曲谱与调音台预设！',
  ],
  en: [
    'Using a hardware-monitoring interface (e.g. AG06mk2)? Keep Software Monitor OFF to avoid echo.',
    'Not sure how many semitones to transpose? Switch to Advanced Mode and use the Key Helper (1–12 positions).',
    'In Advanced Mode, you can overdub harmony tracks or import local audio stems into the multi-track rack.',
    'Toggle between Jianpu (numbered notation) and Note Names, or switch to Reed Tuner to check reed pitch.',
    'Save unfinished sessions as .harpproj files to restore your backing, tracks, and custom presets anytime.',
    'Practicing Blues? Try the "Swing Shuffle" subdivision with 12/8 or 4/4 in the Metronome.',
    'Experiencing overdub latency? Run Auto Calibrate, nudge tracks by ±5ms, or enable 1-bar Count-in.',
    'Pick a Song Key on the stage to auto-compute the Position, highlight Blues scales, and view the live Pitch Curve.',
    'Click "Video" to export a 720p animated harmonica video (auto-overlays scrolling Jianpu & lyrics when Follow-Along is active).',
    'Open "Plugins" to toggle packs, install directly from an online repository/URL, or import/export .harp-plugin.json packs.',
    'Backing tracks auto-detect song key & recommend 1st/2nd position harps; the rack supports Smart Master, Split Takes & A-B Punch-In.',
    'Follow-Along supports .mid/.midi import, click-measure A-B loops (2-pass ≥90 BPM ramp), per-note timing/cents review overlay, and Space/R/pedal shortcuts!',
    'Try Ear Training for ±22¢ Bend Target Ladder, Blues Intervals & Weak-Only drills, and open the Accuracy Dashboard in Plugins for per-hole reed bias diagnostics!',
    'Sample room noise before recording; the rack offers FFT Denoise, Waveform Edit (Silence/Trim/De-Click), Pan (L/C/R), and -14 LUFS export normalization!',
    'Chromatic 12-Key now offers 27 patterns (Blues/Bebop/Rhythm), a 12-key Lick Transposer, Guide-Tone ear drills, 16-hole low-octave focus, Walking Bass & stale-key review!',
    'Click Metronome LEDs to customize accents/mutes; try Tap Tempo, Gap Click mute bars, Speed Trainer auto-ramp, 2/4 backbeat & backing tempo sync!',
    'Live Tab Transcriber extracts tabs directly from recorded track pitch curves, quantizes to 1/4–1/16/triplet grids, supports inline note edits, and sends straight to Follow-Along!',
    'Drag and drop MP3/WAV/FLAC files anywhere onto the desktop window to load a backing track, or click any hole/note card to audition its pitch!',
    'Use the top "All / Practice / Record" capsule to focus your workspace instantly, or press Ctrl+Shift+P to open Song & Project Hub!',
    'Press G to toggle Beat-Grid AB Loop Snap, and enjoy Phase Vocoder HQ pitch/tempo with Mid-Side Vocal Cut in Mix / Sections!',
    'Tone offers Acoustic Convolution IR reverb (with custom .wav IR import), Harmonica Mid-Pocket ducking, and platform loudness presets (-14/-16/-12 LUFS)!',
    'Transcribe solo audio files offline into Jianpu & archive straight to Song Hub, or click "Coach" on any track to score Vibrato, Bend & Tonguing!',
    'Star favorites, sort by technique score, and share light or full .harppack bundles from Song & Project Hub so friends can jam along right away!',
    'No backing file needed: open "Jam Backing" to synthesize 6 live grooves with real-time chord/scale hole guidance, or render it straight to a recording stem!',
    'Chromatic players now get a 30-day curriculum, 18 graded songs with slide markers, 32 categorized licks, 12 templates & Slide/Breath/Octave coaching!',
    'Click the top Daily Goal Ring to track minutes, strict daily streaks (no make-up), 10 achievement badges & dual-criteria 1–3★ song mastery!',
    'Headphone overdub out of sync? Click the Recording calibration pill for the 8-Beat Tap Sync wizard—compensated separately for WebAudio & WASAPI!',
    'Pro unlocks the built-in GeneralUser GS SoundFont (Piano/EP/Harmonica/Guitar guide tones) plus 1-click high-DPI PNG & A4 printable hole tab sheets!',
    'Moving PCs? Export a free .harpbackup.json from Settings or Practice Tracker to keep your streaks, rank exams, custom tabs & DSP presets safe!',
  ],
  ja: [
    'AG06mk2 などハードウェアモニター付き機器を使う場合、「モニター：OFF」にするとエコーを防げます。',
    '移調の計算が難しい時は「アドバンス」モードの移調計算機能で1〜12ポジションを自動計算できます。',
    'アドバンスモードでは重ね録り（オーバーダブ）やローカル音声のマルチトラック追加が可能です。',
    'ステージ左上で「数字譜 / 音名」の切替や「調律チューナー（440/442/443Hz）」が使えます。',
    '作業途中の曲は「保存 (.harpproj)」で伴奏・トラック・カスタム音色を丸ごと保存できます。',
    'ブルースの練習にはメトロノームの「スウィング Shuffle」＋ 12/8拍子がおすすめです。',
    '重ね録りのズレ対策には「自動補正」やトラックごとの ±5ms 微調整、1小節カウントインが便利です。',
    '曲のキーを選ぶとポジションを自動計算し、ブルーススケール強調やリアルタイム音程軌跡を表示します。',
    '「動画」で720p動画を書き出し（動的譜面表示中はカラオケ数字譜・歌詞字幕も自動合成されます）。',
    '「プラグイン」からテーマ・配列・音色の追加や、オンラインリポジトリ/URLからのワンクリック導入が可能です。',
    '伴奏読込時にキーを自動判定し推奨ハーモニカを提案；マルチトラックでは「マスタリング」「Take分割」「A-Bパンチイン」に対応。',
    '動的譜面は .mid/.midi 読込、小節クリックA-Bループ（連続2回≥90点で加速）、演奏後のタイミング/セント誤差オーバーレイ、Space/R/ペダル操作に対応！',
    '「聴音・ベンド記憶」で±22¢ベンドターゲット・ブルース音程・弱点ホール集中練習ができ、プラグイン欄から「音程ダッシュボード」でリード調律診断も可能です！',
    '「ノイズ採取」後のFFTノイズ除去、波形範囲のミュート/トリム/クリック除去、L/Rパン、-14 LUFS書き出しに対応！',
    '「クロマチック12キー基礎」は27種パターン、フレーズ12キー移調機、ガイドトーン盲吹き、16穴低音域特化、Walking Bass伴奏＆復習機能を搭載！',
    'メトロノームLEDクリックで強弱/ミュート設定可能！Tap計測、ミュート小節練習、自動ステップ加速、2/4バックビート＆伴奏速度同期も搭載！',
    '「リアルタイム採譜」は録音トラックのピッチ軌跡から直接採譜し、1/4〜1/16/3連符クオンタイズ・半音微調整/結合/削除に対応、そのまま動的譜面へ送信できます！',
    'デスクトップ版はMP3/WAV/FLACをウィンドウへドラッグ＆ドロップで伴奏読込でき、ホールや音符カードをクリックして試聴できます！',
    '上部の「全部 / 練琴 / 録音」カプセルで画面を即切替！Ctrl+Shift+P で曲・プロジェクトハブをいつでも開けます。',
    'G キーで「伴奏ビートグリッド吸着」を切替可能！Phase Vocoder 高音質移調＆速度変更と Mid-Side ボーカル低減も試してみてください。',
    '実録音畳み込みIRリバーブ（.wav IR読込可）＋ハーモニカ帯域ダッキング＋動画プラットフォーム別音量プリセットでプロ並みの仕上がりに！',
    '音声ファイルからオフラインで数字譜を採譜しそのまま曲ハブへ登録、トラック欄の「テクニック診断」でビブラート/ベンドの成長も比較できます！',
    '曲ハブでお気に入り登録やカタログバックアップ、軽量/フル .harppack パッケージの書き出し＆共有ができます！',
    '伴奏音源がなくても練習OK！「即興伴奏」で6スタイルをリアルタイム合成し、ステージ上のコードトーン指引や即興採点、録音底トラック書き出しが使えます！',
    'クロマチック向けに専用30日コース、18曲の段階別レパートリー（⇥スライド記号付）、32フレーズ、スライド/息継ぎ/オクターブ診断を新搭載！',
    '上部の「今日の目標リング」から練習時間・厳格な連続記録（補填不可）・10種バッジ・正確度＆回数による曲別1〜3★習熟度を確認できます！',
    'ヘッドホン録音でズレる時は録音カードの補正バッジから「8拍タップ同期」を実行！WebAudio / WASAPI 別に自動で遅延を記憶します。',
    'Pro 版では内蔵 GeneralUser GS リアル音源（ピアノ/エレピ/ハーモニカ等切替可）に加え、高画質 PNG / A4 印刷用ホール譜面の書き出しに対応！',
    'PC移行時は設定やダッシュボードから無料で .harpbackup.json を書き出し可能！連続記録・段位・自作譜面・音色プリセットを丸ごと復元できます。',
  ],
};

export const ScrollingTipsTicker: React.FC<{ locale: AppLocale }> = ({ locale }) => {
  const tips = TIPS_BY_LOCALE[locale];
  const [index, setIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);

  React.useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % tips.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, [paused, tips.length]);

  return (
    <button
      onClick={() => setIndex((prev) => (prev + 1) % tips.length)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      title="点击切换下一条小提示"
      className="flex min-w-0 max-w-full items-center gap-1.5 truncate text-left text-hs-xs text-hs-accent/90 hover:text-sky-200 transition duration-hs-fast"
    >
      <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-400" />
      <span className="truncate">{tips[index % tips.length]}</span>
    </button>
  );
};
