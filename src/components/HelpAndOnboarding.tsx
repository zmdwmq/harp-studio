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
  ],
  en: [
    '💡 Using a hardware-monitoring interface (e.g. AG06mk2)? Keep Software Monitor OFF to avoid echo.',
    '💡 Not sure how many semitones to transpose? Switch to Advanced Mode and use the Key Helper (1–12 positions).',
    '💡 In Advanced Mode, you can overdub harmony tracks or import local audio stems into the multi-track rack.',
    '💡 Toggle between Jianpu (numbered notation) and Note Names, or switch to Reed Tuner to check reed pitch.',
    '💡 Save unfinished sessions as .harpproj files to restore your backing, tracks, and custom presets anytime.',
    '💡 Practicing Blues? Try the "Swing Shuffle" subdivision with 12/8 or 4/4 in the Metronome.',
  ],
  ja: [
    '💡 AG06mk2 などハードウェアモニター付き機器を使う場合、「モニター：OFF」にするとエコーを防げます。',
    '💡 移調の計算が難しい時は「アドバンス」モードの移調計算機能で1〜12ポジションを自動計算できます。',
    '💡 アドバンスモードでは重ね録り（オーバーダブ）やローカル音声のマルチトラック追加が可能です。',
    '💡 ステージ左上で「数字譜 / 音名」の切替や「調律チューナー（440/442/443Hz）」が使えます。',
    '💡 作業途中の曲は「保存 (.harpproj)」で伴奏・トラック・カスタム音色を丸ごと保存できます。',
    '💡 ブルースの練習にはメトロノームの「スウィング Shuffle」＋ 12/8拍子がおすすめです。',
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
      desc: '在顶部栏选择「十孔布鲁斯（12调）」「半音阶（12/14/16孔）」或「24孔复音」。舞台区默认显示爱好者熟悉的「简谱」，也可随时切换「音名」或「调琴频率监测」。',
    },
    {
      title: '2. 连接麦克风 / 桌面声卡',
      desc: '点击「开启麦克风」即可看到实时输入电平与孔位高亮。如果你使用雅马哈 AG06mk2 等自带耳机监听的声卡，保持「耳返：关」即可零延迟录音，不会产生回声。',
    },
    {
      title: '3. 导入伴奏与高级练琴工具',
      desc: '导入 MP3/WAV 伴奏后即可跟着波形录音。需要伴奏升降调、1~12 把位换算、AB 段循环、Swing 节拍器或多轨叠录时，点击顶部「高级模式」即可展开全部工具。',
    },
    {
      title: '4. 一键美声、导出与工程存档',
      desc: '录音自动挂载防爆音保护，可随时切换「清亮独奏 / 温暖半音阶 / 芝加哥布鲁斯」或保存自定义模版。完成后可导出 WAV/MP3，或保存为 .harpproj 工程下次继续制作！',
    },
  ],
  en: [
    {
      title: '1. Choose Your Harmonica & Notation',
      desc: 'Select 10-hole Diatonic (12 keys), Chromatic (12/14/16-hole), or 24-hole Tremolo at the top. Toggle between Jianpu, Note Names, or the high-precision Reed Tuner anytime.',
    },
    {
      title: '2. Connect Mic or Audio Interface',
      desc: 'Click "Enable Mic" for live VU metering and hole highlighting. If using a hardware-monitoring interface (like Yamaha AG06mk2), keep Software Monitor OFF to prevent echo.',
    },
    {
      title: '3. Backing Tracks & Advanced Tools',
      desc: 'Import MP3/WAV/FLAC backing tracks to record along. Switch to "Advanced" mode for Key Transposition (with 1–12 position helper), AB Loop, Swing Metronome, and Multi-Track Overdubbing.',
    },
    {
      title: '4. Presets, Export & Project Save',
      desc: 'Recordings include built-in pop & limiter protection. Audition with harmonica presets, export to WAV/320kbps MP3, or save as a .harpproj file to continue editing later.',
    },
  ],
  ja: [
    {
      title: '1. ハーモニカの種類と楽譜表示を選択',
      desc: '上部バーから10ホールズ（12調）、クロマチック（12/14/16穴）、24穴複音を選択できます。ステージでは数字譜・音名・調律チューナーをワンクリックで切り替え可能です。',
    },
    {
      title: '2. マイク・オーディオIFを接続',
      desc: '「マイク接続」を押すとリアルタイムに穴位置と音程が表示されます。AG06mk2 などのハードウェアモニターを使う場合は、ソフトウェアモニターを OFF のままお使いください。',
    },
    {
      title: '3. 伴奏読込とアドバンス機能',
      desc: 'MP3/WAV伴奏を読み込んで録音できます。「アドバンス」に切り替えるとキー変更（12ポジション計算）、ABループ、スウィング付きメトロノーム、マルチトラック重ね録りが使えます。',
    },
    {
      title: '4. トーン適用・書き出し・プロジェクト保存',
      desc: '録音は自動で音割れ防止が効きます。専用プリセットやカスタム音色を試聴し、WAV/MP3書き出し、または .harpproj プロジェクト保存でいつでも作業を再開できます。',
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-[#283042] bg-[#141821] p-6 shadow-2xl">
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-[#283042] bg-[#141821] shadow-2xl">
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
              {isEn ? '3. Reed Tuner & Harmonica Notation' : isJa ? '3. 調律チューナーと数字譜' : '三、调琴频率监测与图谱说明'}
            </h3>
            <p>
              {isEn
                ? 'In the stage header, toggle Jianpu/Notes or switch to Reed Tuner (A4 = 440/442/443/444 Hz). Within ±3 cents is in tune; flat reeds are raised by filing the tip, sharp reeds are lowered by filing near the base.'
                : isJa
                  ? 'ステージ上で数字譜/音名の切替や、調律チューナー（A4=440〜444Hz）が利用できます。±3セント以内が適正で、低い場合は先端側、高い場合は根元側を軽く調整します。'
                  : '半音阶 14/16 孔的倍低音区以「•1~•4」标识，推杆升半音以青色显示。切到「调琴频率监测」可选择 A4=440/442/443/444 Hz，误差 ±3 cents 内为绿区准音。'}
            </p>
          </section>

          <section className="rounded-xl border border-[#283042] bg-[#0c0e14] p-4">
            <h3 className="mb-1.5 text-sm font-bold text-sky-300">
              {isEn ? '4. Why is there an echo? (Hardware Monitoring)' : isJa ? '4. エコーが聞こえる場合' : '四、常见问题：为什么耳机里有回声？'}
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
