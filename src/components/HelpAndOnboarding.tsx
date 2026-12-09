import React from 'react';
import { HelpCircle, X, ChevronRight, ChevronLeft, Sparkles, FileDown, RefreshCw } from 'lucide-react';
import { AppLocale } from '../core/i18n';
import { AppUpdateCheckResult, checkForAppUpdate } from '../core/appUpdater';
import { APP_VERSION } from '../core/version';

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
  onExportDiagnostics?: () => Promise<void> | void;
}> = ({ locale, onClose, onReplayTour, onExportDiagnostics }) => {
  const isEn = locale === 'en';
  const isJa = locale === 'ja';
  const [updateChecking, setUpdateChecking] = React.useState(false);
  const [updateState, setUpdateState] = React.useState<AppUpdateCheckResult | null>(null);
  const [installProgress, setInstallProgress] = React.useState<number | null>(null);
  const [installing, setInstalling] = React.useState(false);

  const handleCheckUpdate = React.useCallback(async () => {
    setUpdateChecking(true);
    try {
      const res = await checkForAppUpdate();
      setUpdateState(res);
    } finally {
      setUpdateChecking(false);
    }
  }, []);

  const handleInstallUpdate = React.useCallback(async () => {
    if (!updateState?.install) return;
    setInstalling(true);
    setInstallProgress(0);
    try {
      await updateState.install((pct) => setInstallProgress(pct));
    } catch (err) {
      setUpdateState((prev) =>
        prev
          ? {
              ...prev,
              error: err instanceof Error ? err.message : String(err),
            }
          : prev,
      );
      setInstalling(false);
    }
  }, [updateState]);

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

        {updateState && (
          <div className="mx-6 mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#283042] bg-[#0c0e14] px-4 py-2.5 text-xs">
            {!updateState.supported ? (
              <span className="text-slate-400">
                {isEn
                  ? `Web preview (${APP_VERSION}). In-app auto-update is available in the Windows desktop app.`
                  : isJa
                    ? `Web 版 (${APP_VERSION})。アプリ内自動更新は Windows デスクトップ版で利用できます。`
                    : `当前为网页端（${APP_VERSION}），应用内自动更新仅在 Windows 桌面版可用。`}
              </span>
            ) : updateState.error ? (
              <span className="text-amber-300">
                {isEn
                  ? `Update check notice: ${updateState.error}`
                  : isJa
                    ? `更新確認メモ: ${updateState.error}`
                    : `更新检查提示：${updateState.error}`}
              </span>
            ) : updateState.available ? (
              <>
                <span className="font-medium text-emerald-300">
                  {isEn
                    ? `New version available: v${updateState.version}`
                    : isJa
                      ? `新しいバージョン v${updateState.version} が利用可能です`
                      : `发现新版本 v${updateState.version}`}
                </span>
                <button
                  disabled={installing}
                  onClick={() => void handleInstallUpdate()}
                  className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  {installing
                    ? installProgress !== null
                      ? `${installProgress}%`
                      : isEn
                        ? 'Installing...'
                        : '下载安装中...'
                    : isEn
                      ? 'Install & Restart'
                      : isJa
                        ? '更新して再起動'
                        : '立即更新并重启'}
                </button>
              </>
            ) : (
              <span className="text-slate-300">
                {isEn
                  ? `You are up to date (${APP_VERSION}).`
                  : isJa
                    ? `最新バージョンです (${APP_VERSION})。`
                    : `当前已是最新版本（${APP_VERSION}）。`}
              </span>
            )}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[#283042] px-6 py-3">
          <div className="flex flex-wrap items-center gap-4">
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
              disabled={updateChecking || installing}
              onClick={() => void handleCheckUpdate()}
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-300 hover:text-amber-200 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${updateChecking ? 'animate-spin' : ''}`} />
              {isEn ? 'Check Updates' : isJa ? '更新を確認' : '检查更新'}
            </button>
            {onExportDiagnostics && (
              <button
                onClick={() => void onExportDiagnostics()}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
                title={
                  isEn
                    ? 'Export runtime log & audio diagnostics JSON for troubleshooting'
                    : isJa
                      ? 'トラブルシューティング用の診断ログ(.json)を書き出す'
                      : '导出运行日志与音频设备诊断包 (.json)，便于排查问题'
                }
              >
                <FileDown className="h-3.5 w-3.5" />
                {isEn ? 'Export Diagnostics' : isJa ? '診断ログ出力' : '导出诊断包'}
              </button>
            )}
          </div>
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
