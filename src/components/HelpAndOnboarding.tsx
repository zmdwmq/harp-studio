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
    '💡 动态简谱支持导入 .mid/.midi 文件、卡点等音、压音复盘曲线，以及 Space 启停 / R 重练 / 蓝牙踏板切歌！',
    '💡 开启「听音找孔 & 压音肌肉记忆训练」插件，可专项练习压音与推杆并生成弱项孔位准确率热力图。',
    '💡 录音前可先点「采样底噪」提取环境噪声；多轨机架支持「降噪」「修音(框选静音/裁剪/消咔哒)」「Pan声像」与 -14 LUFS 导出标准化！',
    '💡 「半音阶 12 调」插件支持 12 调大/小调、三度模进、爵士 ii-V-I、漏按推杆实时诊断、3 调抽考与一键「去跟吹」！',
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
    '💡 Follow-Along supports .mid/.midi import, Wait-for-Note mode, Pitch Replay curves, and Space/R/Bluetooth pedal shortcuts.',
    '💡 Try the Ear Training & Bend Muscle Memory plugin to drill bends/slides and track your per-hole accuracy heatmap.',
    '💡 Sample room noise before recording; the rack offers FFT Denoise, Waveform Edit (Silence/Trim/De-Click), Pan (L/C/R), and -14 LUFS export normalization!',
    '💡 The Chromatic 12-Key Mastery plugin covers Major/Minor, 3rds, Jazz ii-V-I, live missing-slide hints, 3-key challenges, and Send to Follow-Along!',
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
    '💡 動的譜面は .mid/.midi 読込、音待ちモード、ベンド軌跡比較、Space/R/ペダル操作に対応しています。',
    '💡 「聴音・ベンド記憶トレーニング」プラグインで弱点ホールの命中率ヒートマップを確認できます。',
    '💡 「ノイズ採取」後のFFTノイズ除去、波形範囲のミュート/トリム/クリック除去、L/Rパン、-14 LUFS書き出しに対応！',
    '💡 「クロマチック12キー基礎」プラグインでは長短音階・3度・ジャズii-V-I、スライド押し忘れ診断、3キー抜き打ち試験、動的譜面への送信が可能です！',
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
      desc: '点击「开启麦克风」即可看到实时输入电平与孔位高亮。使用带硬件监听的声卡请保持「耳返：关」。双手持琴时可点顶部「脚踏」一键绑定 MIDI 踏板或蓝牙翻谱脚踏，用脚控制录音、播放、AB循环与切换音色。',
    },
    {
      title: '3. 伴奏智能测调与精准叠录 / 局部补录',
      desc: '导入 MP3/WAV 伴奏后将自动测调并推荐 1/2 把位口琴。切到「高级模式」可使用伴奏升降调、AB 循环、A-B 局部补录（2秒预滚自动切入）、Swing 节拍器与多轨叠录（支持「母带」一键润色与「切Take」自动分段）。',
    },
    {
      title: '4. 动态简谱跟吹、听音训练与出片',
      desc: '支持动态简谱跟吹（含 .mid 导入、压音复盘曲线、踏板快捷键）与「听音找孔 & 压音训练」热力图。录完可导出 WAV/MP3 或带简谱字幕的 720p 视频，并通过「插件」从本地或在线仓库扩展曲库与音色。',
    },
  ],
  en: [
    {
      title: '1. Harmonica Stage, Scales & Pitch Curve',
      desc: 'Select 10-hole Diatonic (12 keys), Chromatic (12/14/16-hole), or 24-hole Tremolo. Toggle Jianpu/Notes, Standard/Harmonica (-8va) octave, Position & Blues scale highlights, live Pitch Curve, and Reed Tuner. Both the stage and track rack are collapsible.',
    },
    {
      title: '2. Mic, Interface & Foot Pedals',
      desc: 'Click "Enable Mic" for live VU metering and hole highlighting (keep Software Monitor OFF for hardware-monitoring interfaces). Open "Pedal" at the top to bind MIDI or Bluetooth page-turner pedals for hands-free control.',
    },
    {
      title: '3. Auto Key Detection, Overdub & Punch-In',
      desc: 'Backing tracks auto-detect key and recommend 1st/2nd position harps. Switch to "Advanced" mode for Key Transposition, AB Loop, A-B Punch-In (2s pre-roll), Smart Mastering, Auto Take Splitting, and ±5ms per-track nudging.',
    },
    {
      title: '4. Follow-Along, Ear Training & Export',
      desc: 'Practice with Dynamic Jianpu (.mid import, pitch replay curve, pedal shortcuts) and Ear Training heatmaps. Export WAV/MP3 or 720p videos with karaoke Jianpu subtitles, and install community packs via URL or online catalogs.',
    },
  ],
  ja: [
    {
      title: '1. ハーモニカ表示・音階・音程軌跡',
      desc: '10ホールズ（12調）、クロマチック（12/14/16穴）、24穴複音を選択可能。数字譜/音名、標準/-8va表記、ポジション＆ブルース音階強調、リアルタイム音程軌跡、調律チューナーに対応し、ステージとトラック欄は折りたたみ可能です。',
    },
    {
      title: '2. マイク・I/F・フットペダル連携',
      desc: '「マイク接続」でリアルタイム表示（ハードウェアモニター使用時はモニターOFF）。上部の「脚踏 / Pedal」からMIDIペダルやBluetooth譜めくりペダルを学習登録し、ハンズフリー操作が可能です。',
    },
    {
      title: '3. 伴奏キー自動判定とパンチイン・重ね録り',
      desc: '伴奏読込時にキーを自動判定し推奨ハーモニカを表示。「アドバンス」ではキー変更、ABループ、A-Bパンチイン（2秒プリロール）、スマートマスタリング、Take自動分割、±5ms単位のタイミング微調整に対応します。',
    },
    {
      title: '4. 動的譜面・聴音訓練・動画書き出し',
      desc: '動的譜面（.mid読込・ベンド軌跡比較・ペダル操作）や聴音ヒートマップで練習可能。WAV/MP3や字幕付き720p動画を書き出し、オンラインリポジトリ/URLからプラグインや譜面を追加できます。',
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
                ? 'Simple Mode keeps only backing playback, hole visualizer, presets, and recording/export. Advanced Mode unlocks Key Helper (1–12 positions), AB Loop, Swing Metronome, Multi-Track Overdubbing, and the 8-band Tone Customizer.'
                : isJa
                  ? 'シンプルモードは伴奏・穴位置・音色・録音のみを表示します。アドバンスモードでは移調計算（12ポジション）、ABループ、メトロノーム、重ね録り、詳細トーン調整が使えます。'
                  : '「简洁模式」专注日常吹奏与快速出片；切到「高级模式」可展开伴奏移调换算（支持十孔 1~12 全把位）、AB 循环、节拍器（含 Swing 摇摆）、多轨叠录机架、导入分轨与 8 参数调音台。'}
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
                ? '4. Latency Calibration, Count-in & Video Export'
                : isJa
                  ? '4. 遅延補正・カウントイン・動画書き出し'
                  : '四、录音延迟校准、预备拍与一键出片'}
            </h3>
            <p>
              {isEn
                ? 'Enable 1-bar Count-in for hands-ready recording. Click "Auto Calibrate" to measure speaker-to-mic loopback latency so overdubs align automatically, or use A-B Punch-In (2s pre-roll) to fix a single bar. Click "Video" to render a 720p WebM video (automatically overlays scrolling Jianpu & lyrics when Follow-Along is active).'
                : isJa
                  ? '「カウントイン (1小節)」や「自動補正」で重ね録りを自動整列でき、「A-Bパンチイン」で失敗した小節だけを再録音できます。「動画」ボタンで720p動画を書き出し、動的譜面表示中はカラオケ字幕も自動合成されます。'
                  : '勾选「预备拍 (1小节)」与「一键校准」可自动对齐叠录延迟；高级模式支持「A-B 局部补录」（先播 A 点前 2 秒预滚，到点自动切入并在 B 点停止）。点击「视频」可一键导出带动态孔位高亮的 720p WebM 视频（加载动态简谱时自动叠加滚动简谱与歌词字幕）。'}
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
                ? 'Click "Pedal" to bind USB/Bluetooth MIDI pedals or page-turner pedals. Open "Plugins" to toggle built-in modules, install packs directly from an online repository index.json or .harp-plugin.json URL, or import/export local JSON packs.'
                : isJa
                  ? '「ペダル」でMIDI/Bluetoothペダルを学習登録できます。「プラグイン」では内蔵機能のオン/オフ、オンラインリポジトリ（index.json / URL）からのワンクリック導入、.harp-plugin.json の読込/書き出しが可能です。'
                  : '点击顶部「脚踏」可学习绑定 MIDI 踏板或蓝牙翻谱脚踏。点击顶部「插件」可开关内置插件模块，支持通过「在线仓库 / URL」输入 .harp-plugin.json 直链或 index.json 仓库地址一键安装，也支持本地导入/导出分享配置。'}
            </p>
          </section>

          <section className="rounded-xl border border-[#283042] bg-[#0c0e14] p-4">
            <h3 className="mb-1.5 text-sm font-bold text-sky-300">
              {isEn
                ? '6. Dynamic Follow-Along, Ear Training & Smart Mastering'
                : isJa
                  ? '6. 動的譜面・聴音訓練・スマートマスタリング'
                  : '六、动态简谱跟吹、听音训练与智能后期'}
            </h3>
            <p>
              {isEn
                ? 'Follow-Along supports .txt/.json/.mid/.midi import, Fixed/Movable Do, ±24 transposition, Wait-for-Note mode, A-B BPM ramp, Pitch Replay curve, and Space / R / PageDown / Arrow shortcuts. Ear Training drills bends & intervals with a per-hole accuracy heatmap. In the multi-track rack & tone panel, use Delay/Plate-Hall-Spring Reverb, A/B Bypass, Pan (L/C/R), Smart Master, Split Takes, FFT Denoise, Waveform Silence/Trim/De-Click, and -14 LUFS loudness normalization.'
                : isJa
                  ? '動的譜面は .mid/.midi 読込、固定ド/移動ド、±24半音移調、音待ちモード、ベンド軌跡比較、Space/R/ペダル操作に対応。聴音訓練は弱点ホールの命中率ヒートマップを生成します。後期処理ではDelay、3種リバーブ、A/Bバイパス、L/Rパン、マスタリング、Take分割、FFTノイズ除去、波形ミュート/トリム/クリック除去、-14 LUFS正規化が使えます。'
                  : '「动态简谱跟吹」支持 .txt/.json/.mid/.midi 导入、固定调/首调、±24 半音移调、卡点等音、压音复盘曲线及 Space/R/踏板快捷键；「听音找孔训练」提供压音专项与准确率热力图。后期方面支持 Delay 回声、板式/厅堂/弹簧混响、A/B 旁路对比、单轨 Pan 声像、采样级 FFT 频谱降噪、波形框选静音/裁剪/消咔哒、智能母带与 -14 LUFS 导出响度标准化。'}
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
                ? 'Open the "Chromatic 12-Key" tab to practice Major, Natural/Harmonic/Melodic Minor, Chromatic Run, 3rds, Jazz 1-2-3-5 & ii-V-I across all 12 keys with Movable/Fixed Do, real-time missing-slide hints, 3-Key Random Challenge, Auto-Ramp (+5 BPM), and one-click "Send to Follow-Along". On desktop, drag & drop audio files anywhere to load backing tracks, and click any harmonica hole to audition its pitch.'
                : isJa
                  ? '「クロマチック12キー」タブでは全12キーの長短音階・半音階・3度・ジャズii-V-Iを移動ド/固定ドで練習でき、スライド押し忘れ診断、3キー抜き打ち試験、自動加速(+5 BPM)、動的譜面への送信に対応しています。デスクトップ版では音声のドラッグ＆ドロップ読込やホールクリック試聴も可能です。'
                  : '在工作台「半音阶 12 调」选项卡中，可练习全部 12 个调的自然大/小调、和声/旋律小调、半音阶、三度模进、爵士 1-2-3-5 与 ii-V-I 串联；支持「首调 / 固定调 / 音名」胶囊切换、漏按/未松推杆实时诊断、随机「抽考3调」、节拍「渐进加速 (+5 BPM)」以及一键「去跟吹」联动。桌面端支持直接拖入音频文件加载伴奏，点击琴孔或音阶卡片即可试听音高。'}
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
