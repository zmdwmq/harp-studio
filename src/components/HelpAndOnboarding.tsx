import React from 'react';
import { HelpCircle, X, ChevronRight, ChevronLeft, Lightbulb, Sparkles } from 'lucide-react';
import { AppLocale } from '../core/i18n';

const TIPS_BY_LOCALE: Record<AppLocale, string[]> = {
  zh: [
    '💡 使用雅马哈 AG06mk2 等带硬件监听的声卡时，请保持「耳返：关」，避免声音重叠产生回声。',
    '💡 十孔口琴不会算伴奏移调？切到「高级模式」，用「移调换算」选原曲调和 1~12 把位即可一键匹配！',
    '💡 录完第 1 轨后，在「高级模式」可继续叠录和声轨，或导入本地音频分轨一起混音。',
    '💡 舞台左上角支持一键切换「简谱」或「音名」，并可切到「调琴频率监测」辅助修琴。',
    '💡 没录完的曲子记得点「保存工程 (.harpproj)」，下次打开可完整还原伴奏、多轨与音色！',
    '💡 练布鲁斯摇摆律动时，节拍器节奏型可选「摇摆 Shuffle」搭配 12/8 拍或 4/4 拍。',
    '💡 叠录慢半拍？用「一键校准」测算声卡延迟，或在多轨机架用 -5/+5ms 微调对齐，并可开启「预备拍」。',
    '💡 舞台选择「曲目调性」可自动计算把位并高亮布鲁斯音阶，下方实时音高轨迹图助你练稳压音与颤音。',
    '💡 录完后点「视频」按钮可一键导出 720p 动态口琴孔位动画视频（加载动态简谱时自动叠加滚动简谱与歌词字幕）！',
    '💡 点顶部「插件」可切换扩展主题/调弦/音色，也支持在线仓库/URL 一键安装或导入导出 .harp-plugin.json！',
    '💡 导入伴奏后会自动测调并推荐 1/2 把位口琴调性；多轨机架支持一键「母带」润色、「切Take」与「A-B 局部补录」。',
    '💡 动态简谱支持导入 .mid/.midi 文件、点击小节框选 A-B 循环（连 2 遍≥90分提速）、练后抢拍/拖拍与音分复盘叠加，以及 Space/R/踏板控制！',
    '💡 开启「听音找孔 & 压音肌肉记忆」插件，支持压音阶梯靶心 (±22¢ 稳音充能)、布鲁斯音程听辨与「只练薄弱孔」；顶部插件栏可打开「准音仪表盘」辅助调琴！',
    '💡 录音前可先点「采样底噪」提取环境噪声；多轨机架支持「降噪」「修音(框选静音/裁剪/消咔哒)」「Pan声像」与 -14 LUFS 导出标准化！',
    '💡 「半音阶 12 调」现已支持 27 种音阶/布鲁斯/爵士模式、乐句 12 调移调机、和弦导音盲吹、16 孔倍低音专项、Walking Bass 伴奏与生疏调复习！',
    '💡 节拍器点击 LED 可自定义强/弱/静音拍，支持 Tap 测速、静音稳拍盲打、自动阶梯提速、2/4 反拍与同步伴奏倍速！',
    '💡 「实时扒谱」支持从已录音轨直读音高轨迹、1/4~1/16/三连音节拍量化、单音半音微调/合并/删误判，并一键发送至动态简谱跟吹！',
    '💡 桌面端可直接将 MP3/WAV/FLAC 伴奏文件拖入窗口加载，点击口琴孔位或音阶卡片均可直接试听音高！',
  ],
  en: [
    '💡 Using a hardware-monitoring interface (e.g. AG06mk2)? Keep Software Monitor OFF to avoid echo.',
    '💡 Not sure how many semitones to transpose? Switch to Advanced Mode and use the Key Helper (1–12 positions).',
    '💡 In Advanced Mode, you can overdub harmony tracks or import local audio stems into the multi-track rack.',
    '💡 Toggle between Jianpu (numbered notation) and Note Names, or switch to Reed Tuner to check reed pitch.',
    '💡 Save unfinished sessions as .harpproj files to restore your backing, tracks, and custom presets anytime.',
    '💡 Practicing Blues? Try the "Swing Shuffle" subdivision with 12/8 or 4/4 in the Metronome.',
    '💡 Experiencing overdub latency? Run Auto Calibrate, nudge tracks by ±5ms, or enable 1-bar Count-in.',
    '💡 Pick a Song Key on the stage to auto-compute the Position, highlight Blues scales, and view the live Pitch Curve.',
    '💡 Click "Video" to export a 720p animated harmonica video (auto-overlays scrolling Jianpu & lyrics when Follow-Along is active).',
    '💡 Open "Plugins" to toggle packs, install directly from an online repository/URL, or import/export .harp-plugin.json packs.',
    '💡 Backing tracks auto-detect song key & recommend 1st/2nd position harps; the rack supports Smart Master, Split Takes & A-B Punch-In.',
    '💡 Follow-Along supports .mid/.midi import, click-measure A-B loops (2-pass ≥90 BPM ramp), per-note timing/cents review overlay, and Space/R/pedal shortcuts!',
    '💡 Try Ear Training for ±22¢ Bend Target Ladder, Blues Intervals & Weak-Only drills, and open the Accuracy Dashboard in Plugins for per-hole reed bias diagnostics!',
    '💡 Sample room noise before recording; the rack offers FFT Denoise, Waveform Edit (Silence/Trim/De-Click), Pan (L/C/R), and -14 LUFS export normalization!',
    '💡 Chromatic 12-Key now offers 27 patterns (Blues/Bebop/Rhythm), a 12-key Lick Transposer, Guide-Tone ear drills, 16-hole low-octave focus, Walking Bass & stale-key review!',
    '💡 Click Metronome LEDs to customize accents/mutes; try Tap Tempo, Gap Click mute bars, Speed Trainer auto-ramp, 2/4 backbeat & backing tempo sync!',
    '💡 Live Tab Transcriber extracts tabs directly from recorded track pitch curves, quantizes to 1/4–1/16/triplet grids, supports inline note edits, and sends straight to Follow-Along!',
    '💡 Drag and drop MP3/WAV/FLAC files anywhere onto the desktop window to load a backing track, or click any hole/note card to audition its pitch!',
  ],
  ja: [
    '💡 AG06mk2 などハードウェアモニター付き機器を使う場合、「モニター：OFF」にするとエコーを防げます。',
    '💡 移調の計算が難しい時は「アドバンス」モードの移調計算機能で1〜12ポジションを自動計算できます。',
    '💡 アドバンスモードでは重ね録り（オーバーダブ）やローカル音声のマルチトラック追加が可能です。',
    '💡 ステージ左上で「数字譜 / 音名」の切替や「調律チューナー（440/442/443Hz）」が使えます。',
    '💡 作業途中の曲は「保存 (.harpproj)」で伴奏・トラック・カスタム音色を丸ごと保存できます。',
    '💡 ブルースの練習にはメトロノームの「スウィング Shuffle」＋ 12/8拍子がおすすめです。',
    '💡 重ね録りのズレ対策には「自動補正」やトラックごとの ±5ms 微調整、1小節カウントインが便利です。',
    '💡 曲のキーを選ぶとポジションを自動計算し、ブルーススケール強調やリアルタイム音程軌跡を表示します。',
    '💡 「動画」で720p動画を書き出し（動的譜面表示中はカラオケ数字譜・歌詞字幕も自動合成されます）。',
    '💡 「プラグイン」からテーマ・配列・音色の追加や、オンラインリポジトリ/URLからのワンクリック導入が可能です。',
    '💡 伴奏読込時にキーを自動判定し推奨ハーモニカを提案；マルチトラックでは「マスタリング」「Take分割」「A-Bパンチイン」に対応。',
    '💡 動的譜面は .mid/.midi 読込、小節クリックA-Bループ（連続2回≥90点で加速）、演奏後のタイミング/セント誤差オーバーレイ、Space/R/ペダル操作に対応！',
    '💡 「聴音・ベンド記憶」で±22¢ベンドターゲット・ブルース音程・弱点ホール集中練習ができ、プラグイン欄から「音程ダッシュボード」でリード調律診断も可能です！',
    '💡 「ノイズ採取」後のFFTノイズ除去、波形範囲のミュート/トリム/クリック除去、L/Rパン、-14 LUFS書き出しに対応！',
    '💡 「クロマチック12キー基礎」は27種パターン、フレーズ12キー移調機、ガイドトーン盲吹き、16穴低音域特化、Walking Bass伴奏＆復習機能を搭載！',
    '💡 メトロノームLEDクリックで強弱/ミュート設定可能！Tap計測、ミュート小節練習、自動ステップ加速、2/4バックビート＆伴奏速度同期も搭載！',
    '💡 「リアルタイム採譜」は録音トラックのピッチ軌跡から直接採譜し、1/4〜1/16/3連符クオンタイズ・半音微調整/結合/削除に対応、そのまま動的譜面へ送信できます！',
    '💡 デスクトップ版はMP3/WAV/FLACをウィンドウへドラッグ＆ドロップで伴奏読込でき、ホールや音符カードをクリックして試聴できます！',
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
      className="flex max-w-2xl items-center gap-1.5 truncate text-left text-[11px] text-sky-300/90 hover:text-sky-200 transition"
    >
      <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-400" />
      <span className="truncate">{tips[index % tips.length]}</span>
    </button>
  );
};

const ONBOARDING_STEPS: Record<AppLocale, { title: string; desc: string }[]> = {
  zh: [
    {
      title: '1. 选择你的口琴与图谱',
      desc: '在顶部栏选择「十孔布鲁斯（12调）」「半音阶（12/14/16孔）」或「24孔复音」。舞台区支持「简谱 / 音名」「标准音高 / 口琴音高(-8va)」切换、把位与布鲁斯音阶高亮、实时音高轨迹图以及「调琴频率监测」，舞台与多轨机架均支持折叠收起。',
    },
    {
      title: '2. 连接麦克风 / 声卡与脚踏',
      desc: '点击「开启麦克风」即可看到实时输入电平与孔位高亮。使用带硬件监听的声卡请保持「耳返：关」。双手持琴时可点右上角「全局设置」进入「脚踏开关映射」，一键绑定 MIDI 或蓝牙翻谱脚踏控制录音与切歌。',
    },
    {
      title: '3. 伴奏测调、节拍器拓展与多轨叠录',
      desc: '导入伴奏后自动测调并推荐把位；展开波形区「混音 / 段落」可调升降调、倍速与段落标记。高级模式节拍器支持 Tap 测速、点击 LED 改重音、Gap Click 静音稳拍、阶梯自动提速与同步伴奏倍速，多轨支持「母带」与「A-B 局部补录」。',
    },
    {
      title: '4. 简谱跟吹、12调基本功、实时扒谱与出片',
      desc: '底部工作台支持切换「动态简谱」「半音阶12调」「听音压音」「实时扒谱」插件（统一采用 B吹/D吸 + Slide 徽标）。录完可导出 WAV/MP3 或带简谱字幕的 720p 视频，并通过「插件」从本地或在线仓库扩展。',
    },
  ],
  en: [
    {
      title: '1. Harmonica Stage, Scales & Pitch Curve',
      desc: 'Select 10-hole Diatonic (12 keys), Chromatic (12/14/16-hole), or 24-hole Tremolo. Toggle Jianpu/Notes, Standard/Harmonica (-8va) octave, Position & Blues scale highlights, live Pitch Curve, and Reed Tuner. Both the stage and track rack are collapsible.',
    },
    {
      title: '2. Mic, Interface & Foot Pedals',
      desc: 'Click "Enable Mic" for live VU metering and hole highlighting (keep Software Monitor OFF for hardware-monitoring interfaces). Open top-right "Settings" -> "Pedal Mapping" to bind MIDI or Bluetooth page-turner pedals.',
    },
    {
      title: '3. Key Detection, Pro Metronome & Overdubs',
      desc: 'Backing tracks auto-detect key & position; expand "Mix / Sections" on the waveform for transpose, tempo, and markers. Advanced Metronome offers Tap Tempo, clickable LED accents, Gap Click mute bars, Speed Trainer ramp, Smart Master & A-B Punch-In.',
    },
    {
      title: '4. Follow-Along, Chromatic 12-Key, Live Tab & Export',
      desc: 'Switch tabs in the studio dock for Follow-Along (unified B/D + Slide notation), Chromatic 12-Key Mastery, Ear Training, or Live Tab Transcriber. Export WAV/MP3 or 720p subtitled videos anytime.',
    },
  ],
  ja: [
    {
      title: '1. ハーモニカ表示・音階・音程軌跡',
      desc: '10ホールズ（12調）、クロマチック（12/14/16穴）、24穴複音を選択可能。数字譜/音名、標準/-8va表記、ポジション＆ブルース音階強調、リアルタイム音程軌跡、調律チューナーに対応し、ステージとトラック欄は折りたたみ可能です。',
    },
    {
      title: '2. マイク・I/F・フットペダル連携',
      desc: '「マイク接続」でリアルタイム表示（ハードウェアモニター使用時はモニターOFF）。右上の「設定」内のペダル設定からMIDI/Bluetoothペダルを学習登録できます。',
    },
    {
      title: '3. 伴奏キー判定・高機能メトロノーム・重ね録り',
      desc: '伴奏読込時にキー自動判定；波形の「Mix / セクション」で移調・速度・マーカーを調整可能。アドバンス版のメトロノームはTap計測、LEDクリック強弱、ミュート小節訓練、自動加速、A-Bパンチインに対応します。',
    },
    {
      title: '4. 動的譜面・12キー・リアルタイム採譜・動画出力',
      desc: '下部ドックで「動的譜面（統一B/D+Slide表記）」「クロマチック12キー」「聴音訓練」「リアルタイム採譜」を切替可能。WAV/MP3や字幕付き720p動画を書き出せます。',
    },
  ],
};

export const OnboardingModal: React.FC<{
  locale: AppLocale;
  onClose: () => void;
}> = ({ locale, onClose }) => {
  const steps = ONBOARDING_STEPS[locale];
  const [stepIdx, setStepIdx] = React.useState(0);
  const isLast = stepIdx === steps.length - 1;

  const titleText =
    locale === 'zh'
      ? '欢迎使用 HarpStudio · 新手引导'
      : locale === 'en'
        ? 'Welcome to HarpStudio · Quick Tour'
        : 'HarpStudio へようこそ · クイックガイド';

  return (
    <div className="hs-titlebar-no-drag fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 pt-10 backdrop-blur-md">
      <div className="hs-fade-in w-full max-w-lg rounded-2xl border border-white/[0.08] bg-[#141821] p-6 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85)]">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-sky-400" />
            <h2 className="text-base font-bold text-slate-100">{titleText}</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 步骤进度条 */}
        <div className="mb-4 flex gap-1.5">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                i <= stepIdx ? 'bg-sky-400' : 'bg-[#283042]'
              }`}
            />
          ))}
        </div>

        <div className="min-h-[120px] rounded-xl border border-[#283042] bg-[#0c0e14] p-4">
          <h3 className="mb-2 text-sm font-bold text-sky-300">{steps[stepIdx].title}</h3>
          <p className="text-xs leading-relaxed text-slate-300">{steps[stepIdx].desc}</p>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <button
            onClick={onClose}
            className="text-xs text-slate-400 hover:text-slate-200"
          >
            {locale === 'zh' ? '跳过引导' : locale === 'en' ? 'Skip' : 'スキップ'}
          </button>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <button
                onClick={() => setStepIdx((s) => s - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#1b202c] px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                {locale === 'zh' ? '上一步' : locale === 'en' ? 'Back' : '戻る'}
              </button>
            )}
            <button
              onClick={() => (isLast ? onClose() : setStepIdx((s) => s + 1))}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400"
            >
              {isLast
                ? locale === 'zh'
                  ? '开始使用'
                  : locale === 'en'
                    ? 'Get Started'
                    : '始める'
                : locale === 'zh'
                  ? '下一步'
                  : locale === 'en'
                    ? 'Next'
                    : '次へ'}
              {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const HelpModal: React.FC<{
  locale: AppLocale;
  onClose: () => void;
  onReplayTour: () => void;
}> = ({ locale, onClose, onReplayTour }) => {
  const isEn = locale === 'en';
  const isJa = locale === 'ja';

  return (
    <div className="hs-titlebar-no-drag fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 pt-10 backdrop-blur-md">
      <div className="hs-fade-in flex max-h-[84vh] w-full max-w-2xl flex-col rounded-2xl border border-white/[0.08] bg-[#141821] shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85)]">
        <div className="flex items-center justify-between border-b border-[#283042] px-6 py-4">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-sky-400" />
            <h2 className="text-base font-bold text-slate-100">
              {isEn ? 'HarpStudio User Guide & FAQ' : isJa ? 'HarpStudio ヘルプ & FAQ' : 'HarpStudio 使用帮助与常见问题'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs leading-relaxed text-slate-300">
          <section className="rounded-xl border border-[#283042] bg-[#0c0e14] p-4">
            <h3 className="mb-1.5 text-sm font-bold text-sky-300">
              {isEn ? '1. Quick Workflow' : isJa ? '1. 基本的な使い方' : '一、快速录音 4 步曲'}
            </h3>
            <p>
              {isEn
                ? 'Select your harmonica type & key -> Enable Microphone -> (Optional) Import backing track -> Click Record -> Audition presets & export WAV/MP3 or save .harpproj.'
                : isJa
                  ? 'ハーモニカの種類と調を選択 → マイク接続 → （任意）伴奏読込 → 録音開始 → 音色を選択して WAV/MP3 書き出し、または .harpproj 保存。'
                  : '① 顶部选好口琴型号与调性 → ② 点击「开启麦克风」→ ③ 导入伴奏（或直接独奏）→ ④ 点击「开始录音」，录完可切换预设试听并导出 WAV/MP3，或保存为 .harpproj 工程。'}
            </p>
          </section>

          <section className="rounded-xl border border-[#283042] bg-[#0c0e14] p-4">
            <h3 className="mb-1.5 text-sm font-bold text-sky-300">
              {isEn ? '2. Simple vs Advanced Mode' : isJa ? '2. シンプル / アドバンスモード' : '二、简洁模式 vs 高级模式'}
            </h3>
            <p>
              {isEn
                ? 'Simple Mode keeps only backing playback, hole visualizer, presets, and recording/export. Advanced Mode unlocks Mix / Sections drawer (Key Helper 1–12 positions, Transpose/Tempo, Section Markers), AB Loop, Pro Metronome (Tap Tempo, clickable LED accents/mutes, 2/4 backbeat, Gap Click mute bars, Speed Trainer auto-ramp, Bar/Timer goals & Backing Tempo Sync), Multi-Track Overdubbing, and the 8-band Tone Customizer.'
                : isJa
                  ? 'シンプルモードは伴奏・穴位置・音色・録音のみを表示します。アドバンスモードではMix/セクション（移調12ポジション・速度・マーカー）、ABループ、高機能メトロノーム（Tap・LED強弱切替・2/4バックビート・ミュート小節・自動ステップ加速・タイマー・伴奏速度同期）、重ね録り、詳細トーン調整が使えます。'
                  : '「简洁模式」专注日常吹奏与快速出片；切到「高级模式」可展开波形「混音 / 段落」抽屉（含十孔 1~12 全把位换算、升降调/变速与段落标记）、AB 循环、拓展版节拍器（Tap 测速、点击 LED 改强弱/静音、2/4 反拍、Gap Click 静音稳拍、自动阶梯提速、小节/计时提醒与同步伴奏倍速）、多轨叠录机架及 8 参数调音台。'}
            </p>
          </section>

          <section className="rounded-xl border border-[#283042] bg-[#0c0e14] p-4">
            <h3 className="mb-1.5 text-sm font-bold text-sky-300">
              {isEn
                ? '3. Reed Tuner, Scales & Pitch Curve'
                : isJa
                  ? '3. 調律チューナー・音階・音程軌跡'
                  : '三、调琴监测、把位音阶与音高轨迹'}
            </h3>
            <p>
              {isEn
                ? 'Toggle Jianpu/Notes and Standard/Harmonica (-8va) octave in the stage header. Pick a Song Key to auto-compute the Position and highlight Blues/Pentatonic/Minor scales (with root dots and bend badges), and use the live Pitch Curve below to practice bends & vibrato. Switch to Reed Tuner (A4 = 440–444 Hz, ±3¢ green zone) to check reed tuning.'
                : isJa
                  ? '数字譜/音名や標準/-8va表記の切替、曲キーに応じたポジション自動計算・ブルース音階強調（ルート音・ベンド表示）、リアルタイム音程軌跡グラフでベンドやビブラートを練習できます。調律チューナー（A4=440〜444Hz、±3¢緑ゾーン）も内蔵しています。'
                  : '舞台顶部支持「简谱/音名」与「标准音高/口琴音高(-8va)」切换（半音阶 14/16 孔倍低音区以 •1~•4 标识，推杆升半音以青色显示）。选择「曲目调性」可自动计算把位并高亮布鲁斯/五声/小调音阶（标出主音圆点与压音「压」徽标），下方「实时音高轨迹」可辅助练习压音与颤音。切到「调琴频率监测」支持 A4=440~444Hz（±3 cents 内为绿区准音）。'}
            </p>
          </section>

          <section className="rounded-xl border border-[#283042] bg-[#0c0e14] p-4">
            <h3 className="mb-1.5 text-sm font-bold text-sky-300">
              {isEn
                ? '4. Studio Recording, Calibration & Video Export'
                : isJa
                  ? '4. 録音強化・遅延補正・動画書き出し'
                  : '四、专业录音、延迟校准、预录与一键出片'}
            </h3>
            <p>
              {isEn
                ? 'Select input channels (Ch1/Ch2/Mix) and WASAPI buffer size (128/256/512) in Settings. Use "Gain Check (3s)" to verify mic headroom, toggle "2s Pre-record" to catch missed starts, and enable non-destructive Noise Gate. Enable Count-in or "Auto Calibrate" to align overdubs, use "A-B Punch-In" to fix a single phrase, or run "Loop Take" to record multiple passes automatically. Recorded tracks display a live waveform strip and save your hole/bend pitch trajectory. Click "Video" to render a 720p WebM video.'
                : isJa
                  ? '「設定」で入力チャンネル（Ch1/Ch2/Mix）とWASAPIバッファ（128/256/512）を選択できます。「音量チェック(3s)」で適正入力を確認し、「2秒プリレコード」や非破壊ノイズゲートも利用可能。カウントイン・自動遅延補正・A-Bパンチインに加え、A-B区間の連続「ループTake録音」、リアルタイム録音波形、演奏孔位置の軌跡保存、720p WebM動画書き出しに対応しています。'
                  : '在右上角「全局设置」可切换声卡输入通道（Ch1/Ch2/Mix）与 WASAPI 缓冲帧数（128/256/512）。录音面板支持「3秒试音定标」、「2秒预录缓冲」、非破坏性降噪门与 Cue 监听音量调节；勾选「预备拍」与「一键校准」可自动对齐叠录延迟，高级模式支持「A-B 局部补录」与「循环多遍叠录 (Loop Take)」，录音时显示实时波形并自动保存吹奏孔位轨迹至工程。点击「720p视频」可一键出片。'}
            </p>
          </section>

          <section className="rounded-xl border border-[#283042] bg-[#0c0e14] p-4">
            <h3 className="mb-1.5 text-sm font-bold text-sky-300">
              {isEn
                ? '5. Foot Pedals & Plugin Center (Online Repo)'
                : isJa
                  ? '5. フットペダルとプラグイン（オンライン導入）'
                  : '五、MIDI / 蓝牙脚踏开关与插件中心（含在线仓库）'}
            </h3>
            <p>
              {isEn
                ? 'Open top-right "Settings" -> "Pedal Mapping" to bind USB/Bluetooth MIDI pedals or page-turner pedals. Open "Plugins" to toggle built-in modules (including the Accuracy Dashboard for 7-day trends & per-hole reed diagnostics), write JS scripts with quick templates (supports onPitchDetected, onBeat & onRecordingComplete hooks), install packs from an online repository/URL, or import/export local JSON packs.'
                : isJa
                  ? '右上の「設定」内のペダル設定からMIDI/Bluetoothペダルを学習登録できます。「プラグイン」では内蔵機能のオン/オフ（7日間推移＆ホール別調律診断の「音程ダッシュボード」含む）、テンプレート付きJSスクリプト開発（onPitchDetected / onBeat / onRecordingCompleteフック対応）、オンラインリポジトリ/URL導入、.harp-plugin.json の読込/書き出しが可能です。'
                  : '点击右上角「全局设置」进入「脚踏开关映射」，可学习绑定 MIDI 踏板或蓝牙翻谱脚踏。点击顶部「插件」可开关内置模块（含「准音仪表盘」查看近 7 天练琴趋势与各孔偏差调琴诊断），支持使用快速模板编写 JS 脚本（含 onPitchDetected / onBeat 节拍钩子 / onRecordingComplete），或通过在线仓库 URL、本地 .harp-plugin.json 扩展配置。'}
            </p>
          </section>

          <section className="rounded-xl border border-[#283042] bg-[#0c0e14] p-4">
            <h3 className="mb-1.5 text-sm font-bold text-sky-300">
              {isEn
                ? '6. Follow-Along, Ear Training, Live Tab & Smart Mastering'
                : isJa
                  ? '6. 動的譜面・聴音・リアルタイム採譜・後期処理'
                  : '六、动态简谱、听音训练、实时扒谱与智能后期'}
            </h3>
            <p>
              {isEn
                ? 'Follow-Along uses unified B/D + Slide badges and supports .txt/.json/.mid/.midi import, Fixed/Movable Do, ±24 transposition, Wait-for-Note, click-measure A-B loops (auto +5 BPM after 2 consecutive ≥90 passes), post-practice timing/cents overlay, and Space/R/Arrow shortcuts. Ear Training offers ±22¢ Bend Target Ladder, Blues Intervals, Weak-Only drills & accuracy heatmaps, while Live Tab Transcriber supports direct extraction from recorded track pitch curves, 1/4–1/16/triplet quantization & inline note editing. The rack & tone panel offers Delay/Reverb, A/B Bypass, Pan, Smart Master, Split Takes, FFT Denoise, Silence/Trim/De-Click, and -14 LUFS normalization.'
                : isJa
                  ? '動的譜面は統一B/D+Slide表記で .mid/.midi 読込、固定ド/移動ド、±24半音移調、音待ち、小節クリックA-Bループ（連続2回≥90点で+5 BPM加速）、演奏後タイミング/セント誤差表示、Space/R/ペダル操作に対応。聴音訓練は±22¢ベンドターゲット・ブルース音程・弱点集中・ヒートマップを搭載。「リアルタイム採譜」は録音トラック軌跡からの直接抽出、1/4〜1/16/3連符クオンタイズ、半音微調整/結合/削除に対応。後期処理ではDelay、3種リバーブ、A/Bバイパス、L/Rパン、マスタリング、Take分割、FFTノイズ除去、波形編集、-14 LUFS正規化が使えます。'
                  : '工作台支持单栏聚焦或全部展开：「动态简谱跟吹」采用统一 B/D + Slide 徽标，支持 .txt/.json/.mid/.midi 导入、固定调/首调、±24 半音移调、卡点等音、点击小节框选 A-B 循环（连续 2 遍 ≥90 分自动提速 +5 BPM）与练后抢拍/拖拍及音分叠加复盘；「听音找孔训练」提供压音阶梯靶心（±22¢ 稳音充能）、布鲁斯音程与「只练薄弱孔」；「实时扒谱」支持从已录音轨轨迹直读简谱、1/4~1/16/三连音量化与单音半音微调/合并/删误判，并一键送去跟吹。后期支持 Delay、3 种混响、A/B 旁路、Pan 声像、FFT 降噪、波形静音/裁剪/消咔哒、智能母带与 -14 LUFS 标准化。'}
            </p>
          </section>

          <section className="rounded-xl border border-[#283042] bg-[#0c0e14] p-4">
            <h3 className="mb-1.5 text-sm font-bold text-sky-300">
              {isEn
                ? '7. Chromatic 12-Key Mastery & Quick Shortcuts'
                : isJa
                  ? '7. クロマチック12キー基礎と便利操作'
                  : '七、半音阶 12 调基本功与快捷交互'}
            </h3>
            <p>
              {isEn
                ? 'Open "Chromatic 12-Key" to practice 27 patterns (Major/Minor, Blues, Bebop, Lydian b7, Altered, 12-Bar Blues, Rhythm Bridge, ii-V-I, Slide Trills, Modulation Sprint) across all 12 keys—including 14/16-hole Low-Octave focus, 4-beat count-in, Walking Bass + Comping backing, breath-reversal alerts, a custom Jianpu Lick Transposer (supports \'/./b/#), Guide-Tone ear drills, and stale-key review. Press F for Focus Stage or ? for keyboard shortcuts.'
                : isJa
                  ? '「クロマチック12キー」では全12キーで27種のパターン（ブルース・ビバップ・リディアンb7・オルタード・12小節ブルース・Rhythmブリッジ等）を練習可能。14/16穴の倍低音域特化、4拍カウントイン、Walking Bass伴奏、呼吸反転ヒント、カスタム数字譜フレーズ移調機（\'/./b/#対応）、和音ガイドトーン盲吹き、未復習キー抽出に対応。Fキーで集中ステージ、?キーでショートカット一覧を開けます。'
                  : '在「半音阶 12 调」选项卡中，可练习全部 12 个调的 27 种音型（含 Blues、Bebop、Lydian b7、Altered、12 小节布鲁斯、Rhythm 桥段、ii-V-I、推杆滑奏、4 调转调突击）；支持 14/16 孔「倍低音」专项、4 拍预备拍、Walking Bass + Comping 伴奏、吹吸反转卡点标示与一键顺滑、自定义简谱乐句 12 调移调机（支持 \' 高音 / . 低音 / b / #）直接开练或 12 调滚练、和弦 3/7 导音盲吹训练、以及超过 7 天未练的「复习生疏 3 调」。按 F 可切换专注舞台，按 ? 可查看全部快捷键。'}
            </p>
          </section>

          <section className="rounded-xl border border-[#283042] bg-[#0c0e14] p-4">
            <h3 className="mb-1.5 text-sm font-bold text-sky-300">
              {isEn ? '8. Why is there an echo? (Hardware Monitoring)' : isJa ? '8. エコーが聞こえる場合' : '八、常见问题：为什么耳机里有回声？'}
            </h3>
            <p>
              {isEn
                ? 'If your audio interface (e.g. Yamaha AG06mk2) already provides direct hardware monitoring to your headphones, keep Software Monitor OFF in HarpStudio.'
                : isJa
                  ? 'Yamaha AG06mk2 などのダイレクトモニター機能がある機器をご使用の場合、アプリ側の「モニター」は OFF にしてください。'
                  : '如果您使用的是雅马哈 AG06mk2 等带硬件直接监听的声卡，请保持右上角「耳返：关」，否则声卡监听与电脑延迟监听叠加会产生回声。'}
            </p>
          </section>
        </div>

        <div className="flex items-center justify-between border-t border-[#283042] px-6 py-3">
          <button
            onClick={() => {
              onClose();
              onReplayTour();
            }}
            className="text-xs font-medium text-sky-400 hover:text-sky-300"
          >
            {isEn ? 'Replay Quick Tour' : isJa ? 'クイックガイドを再表示' : '重新观看新手引导'}
          </button>
          <button
            onClick={onClose}
            className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400"
          >
            {isEn ? 'Close' : isJa ? '閉じる' : '我知道了'}
          </button>
        </div>
      </div>
    </div>
  );
};
