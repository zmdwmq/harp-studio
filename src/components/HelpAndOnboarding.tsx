import React from 'react';
import { HelpCircle, X, ChevronRight, ChevronLeft, Sparkles, FileDown, RefreshCw, Mic, CheckCircle2, Music } from 'lucide-react';
import { AppLocale } from '../core/i18n';
import {
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
  normalizeKeyForHarmonicaType,
} from '../core/harmonicaMap';
import { AppUpdateCheckResult, checkForAppUpdate, formatFriendlyUpdateError } from '../core/appUpdater';
import { getDiagnosticEvents, getDiagnosticsContextSnapshot } from '../core/diagnostics';
import {
  buildFeedbackIssueDraft,
  isLocalStatsOptIn,
  setLocalStatsOptIn,
} from '../core/feedbackAndStats';
import type { UiExperienceMode } from '../core/experienceMode';
import { APP_VERSION } from '../core/version';

export const NotationCheatSheetCard: React.FC<{
  locale: AppLocale;
  compact?: boolean;
}> = ({ locale, compact = false }) => {
  const isEn = locale === 'en';
  const isJa = locale === 'ja';

  const items: { badge: string; badgeClass: string; title: string; desc: string }[] = [
    {
      badge: '4+',
      badgeClass: 'border-sky-400/50 bg-sky-500/15 text-sky-300',
      title: isEn ? 'Blow (+)' : isJa ? '吹き (+)' : '吹气（+ / 蓝色）',
      desc: isEn
        ? 'Blow gently into hole 4.'
        : isJa ? '4番の穴をやさしく吹きます。' : '数字 + 加号代表往外吹第 4 孔，不要太用力。',
    },
    {
      badge: '4-',
      badgeClass: 'border-amber-400/50 bg-amber-500/15 text-amber-300',
      title: isEn ? 'Draw (-)' : isJa ? '吸い (-)' : '吸气（- / 橙色）',
      desc: isEn
        ? 'Draw air gently from hole 4.'
        : isJa ? '4番の穴をやさしく吸います。' : '数字 + 减号代表往里吸第 4 孔，保持口腔放松。',
    },
    {
      badge: "3-'",
      badgeClass: 'border-rose-400/50 bg-rose-500/15 text-rose-300',
      title: isEn ? "Bend (')" : isJa ? "ベンド (')" : "压音（带 ' 记号）",
      desc: isEn
        ? 'Lower the pitch with tongue/throat. Beginners can skip songs with bends first.'
        : isJa ? '舌や喉で音程を下げます。初心者はまず単音曲から始めましょう。' : "表示需要把音压低半音或全音；新手建议先练不带 ' 的入门曲。",
    },
    {
      badge: '3(1.5)',
      badgeClass: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300',
      title: isEn ? 'Beat Duration' : isJa ? '音の長さ（拍数）' : '括号数字 = 拍数',
      desc: isEn
        ? 'Number in () shows beat length; 1=C means C major key.'
        : isJa ? '()内は拍数、1=C はハ長調を意味します。' : '括号里的数字代表这个音吹几拍（如 1.5 拍）；1=C 表示 C 调简谱。',
    },
  ];

  return (
    <div className={`grid gap-2 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
      {items.map((item) => (
        <div
          key={item.badge}
          className="flex items-start gap-2.5 rounded-xl border border-hs-border bg-hs-bg/80 p-2.5"
        >
          <span
            className={`inline-flex min-w-[46px] shrink-0 items-center justify-center rounded-lg border px-1.5 py-1 font-mono text-xs font-bold ${item.badgeClass}`}
          >
            {item.badge}
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-hs-text">{item.title}</div>
            <div className="mt-0.5 text-[11px] leading-relaxed text-hs-muted">{item.desc}</div>
          </div>
        </div>
      ))}
    </div>
  );
};

export interface OnboardingModalProps {
  locale: AppLocale;
  onClose: () => void;
  harpType?: HarmonicaType;
  harpKey?: HarmonicaKey;
  onChangeHarpType?: (t: HarmonicaType) => void;
  onChangeHarpKey?: (k: HarmonicaKey) => void;
  micActive?: boolean;
  onToggleMic?: () => void;
  liveRms?: number;
  liveMatch?: PitchMatchResult | null;
  onQuickStartBeginnerSong?: () => void;
  experienceMode?: UiExperienceMode;
  onChangeExperienceMode?: (mode: UiExperienceMode) => void;
}

const WIZARD_HARP_TYPES: {
  id: HarmonicaType;
  zhTitle: string;
  zhDesc: string;
  enTitle: string;
  enDesc: string;
}[] = [
  {
    id: 'diatonic10',
    zhTitle: '十孔布鲁斯口琴',
    zhDesc: '10 个孔，体积小巧，最常见于流行/民谣/布鲁斯入门',
    enTitle: '10-Hole Diatonic',
    enDesc: 'Most common for pop, folk & blues beginners',
  },
  {
    id: 'chromatic12',
    zhTitle: '半音阶口琴',
    zhDesc: '右侧带推键，12/14/16 孔，适合古典与完整流行独奏',
    enTitle: 'Chromatic (with Slide)',
    enDesc: 'Button slide for full chromatic scales & solos',
  },
  {
    id: 'tremolo24',
    zhTitle: '24 孔复音口琴',
    zhDesc: '双排孔音色清亮，适合怀旧金曲、校园民谣与独奏',
    enTitle: '24-Hole Tremolo',
    enDesc: 'Double-row reeds with rich, shimmering folk tone',
  },
];

const BEGINNER_KEYS: HarmonicaKey[] = ['C', 'G', 'A', 'D', 'F', 'Bb'];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  locale,
  onClose,
  harpType = 'diatonic10',
  harpKey = 'C',
  onChangeHarpType,
  onChangeHarpKey,
  micActive = false,
  onToggleMic,
  liveRms = 0,
  liveMatch = null,
  onQuickStartBeginnerSong,
  experienceMode = 'guided',
  onChangeExperienceMode,
}) => {
  const [stepIdx, setStepIdx] = React.useState(0);
  const [hasHeardNote, setHasHeardNote] = React.useState(false);
  const [lastHeardSummary, setLastHeardSummary] = React.useState<string | null>(null);
  const totalSteps = 3;
  const isLast = stepIdx === totalSteps - 1;
  const isEn = locale === 'en';
  const isJa = locale === 'ja';

  React.useEffect(() => {
    if (liveMatch) {
      setHasHeardNote(true);
      const act =
        liveMatch.action === 'blow' || liveMatch.action === 'slide_blow'
          ? isEn ? 'Blow' : '吹气'
          : isEn ? 'Draw' : '吸气';
      setLastHeardSummary(`${liveMatch.holeLabel} · ${act} (${liveMatch.noteName})`);
    }
  }, [liveMatch, isEn]);

  const titleText = isEn
    ? 'Welcome to HarpStudio · Quick Setup'
    : isJa
      ? 'HarpStudio へようこそ · クイック設定'
      : '欢迎使用 HarpStudio · 3 步新手快速上手';

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="hs-titlebar-no-drag fixed inset-0 z-50 flex items-center justify-center bg-hs-backdrop p-4 pt-10 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titleText}
        className="hs-modal-in w-full max-w-lg rounded-2xl border border-hs-border bg-hs-panel p-6 shadow-hs-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-hs-accent" />
            <h2 className="text-hs-base font-bold text-hs-text">{titleText}</h2>
          </div>
          <button
            type="button"
            aria-label={isEn ? 'Close dialog' : isJa ? '閉じる' : '关闭弹窗'}
            onClick={onClose}
            className="rounded-lg p-1 text-hs-muted hover:bg-hs-bg hover:text-hs-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 步骤进度条 */}
        <div className="mb-4 flex gap-1.5">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                i <= stepIdx ? 'bg-sky-400' : 'bg-hs-border'
              }`}
            />
          ))}
        </div>

        <div className="min-h-[210px] rounded-xl border border-hs-border bg-hs-bg p-4">
          {stepIdx === 0 && (
            <div className="space-y-3">
              <div>
                <h3 className="text-hs-sm font-bold text-hs-accent">
                  {isEn ? '1. What harmonica do you have?' : '1. 我有一把什么口琴？'}
                </h3>
                <p className="mt-0.5 text-hs-xs text-hs-muted">
                  {isEn
                    ? 'Pick your harmonica type and key so the hole numbers match your instrument.'
                    : '选好你的琴型和调性，下面的谱面孔位才会和你手里的琴完全对上。'}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {WIZARD_HARP_TYPES.map((item) => {
                  const active = harpType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onChangeHarpType?.(item.id);
                        const nextKey = normalizeKeyForHarmonicaType(item.id, harpKey);
                        if (nextKey !== harpKey) onChangeHarpKey?.(nextKey);
                      }}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-sky-400 bg-sky-500/15 text-hs-text'
                          : 'border-hs-border bg-hs-panel text-hs-sub hover:border-sky-400/50'
                      }`}
                    >
                      <div className="text-xs font-bold">
                        {isEn ? item.enTitle : item.zhTitle}
                      </div>
                      <div className="mt-1 text-[11px] leading-snug text-hs-muted">
                        {isEn ? item.enDesc : item.zhDesc}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-xs text-hs-sub">
                  {isEn ? 'Key:' : '调性：'}
                </span>
                {BEGINNER_KEYS.map((k) => {
                  const active = harpKey === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => onChangeHarpKey?.(k)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        active
                          ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                          : 'border-hs-border bg-hs-panel text-hs-sub hover:border-sky-400/50'
                      }`}
                    >
                      {k === 'C' ? (isEn ? 'C (Recommended)' : 'C 调 (推荐)') : `${k} 调`}
                    </button>
                  );
                })}
              </div>
              {onChangeExperienceMode && (
                <div className="grid grid-cols-1 gap-2 border-t border-hs-border/70 pt-2.5 sm:grid-cols-2">
                  {(
                    [
                      {
                        id: 'guided' as UiExperienceMode,
                        zhTitle: '引导模式（新手推荐）',
                        zhDesc: '隐藏专业录音工程参数，聚焦 30 天课程与跟吹练习',
                        enTitle: 'Guided Mode (Recommended)',
                        enDesc: 'Clean layout focused on 30-day lessons & practice',
                      },
                      {
                        id: 'studio' as UiExperienceMode,
                        zhTitle: '完整工作台',
                        zhDesc: '开启多轨叠录、混响效果链与全套音频工程控件',
                        enTitle: 'Full Studio',
                        enDesc: 'Unlock multitrack recording, DSP & advanced audio controls',
                      },
                    ]
                  ).map((item) => {
                    const active = experienceMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onChangeExperienceMode(item.id)}
                        className={`rounded-xl border p-2 text-left transition ${
                          active
                            ? 'border-emerald-400 bg-emerald-500/15 text-hs-text'
                            : 'border-hs-border bg-hs-panel text-hs-sub hover:border-emerald-400/50'
                        }`}
                      >
                        <div className="text-[11px] font-bold">
                          {isEn ? item.enTitle : item.zhTitle}
                        </div>
                        <div className="mt-0.5 text-[10px] leading-snug text-hs-muted">
                          {isEn ? item.enDesc : item.zhDesc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {stepIdx === 1 && (
            <div className="space-y-3">
              <div>
                <h3 className="text-hs-sm font-bold text-hs-accent">
                  {isEn ? '2. Mic Self-Check & First Note' : '2. 麦克风自检 + 试吹第一个音'}
                </h3>
                <p className="mt-0.5 text-hs-xs text-hs-muted">
                  {isEn
                    ? 'Make sure the app can hear your harmonica clearly before practicing.'
                    : '先确认软件能清晰听到你的琴声，这样跟吹打分和纠错才会准。'}
                </p>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-hs-border bg-hs-panel p-3">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-full ${
                      micActive ? 'bg-emerald-500/20 text-emerald-400' : 'bg-sky-500/15 text-sky-400'
                    }`}
                  >
                    <Mic className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-hs-text">
                      {micActive
                        ? isEn ? 'Microphone is ON' : '麦克风已开启'
                        : isEn ? 'Microphone is OFF' : '麦克风尚未开启'}
                    </div>
                    <div className="text-[11px] text-hs-muted">
                      {micActive
                        ? isEn ? 'Try blowing hole 4 gently' : '对着麦克风轻轻吹响第 4 孔试试看'
                        : isEn ? 'Click to enable live pitch detection' : '点击右侧按钮开启实时收音'}
                    </div>
                  </div>
                </div>
                {onToggleMic && (
                  <button
                    type="button"
                    onClick={onToggleMic}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      micActive
                        ? 'border border-hs-border bg-hs-bg text-hs-sub hover:text-hs-text'
                        : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                    }`}
                  >
                    {micActive
                      ? isEn ? 'Turn Off' : '关闭麦克风'
                      : isEn ? 'Enable Mic' : '开启麦克风检测'}
                  </button>
                )}
              </div>

              {micActive && (
                <div className="space-y-2 rounded-xl border border-hs-border bg-hs-panel p-3">
                  <div className="flex items-center justify-between text-[11px] text-hs-muted">
                    <span>{isEn ? 'Input Level' : '实时音量'}</span>
                    <span>{liveRms > 0.015 ? (isEn ? 'Sound detected' : '已收到声音') : (isEn ? 'Waiting for sound...' : '等待吹奏...')}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-hs-bg">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all duration-75"
                      style={{ width: `${Math.min(100, Math.round(liveRms * 550))}%` }}
                    />
                  </div>
                  <div className="flex items-center gap-2 pt-1 text-xs">
                    {hasHeardNote ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        {isEn ? `Heard: ${lastHeardSummary}` : `自检通过！刚才吹响了：${lastHeardSummary}`}
                      </span>
                    ) : (
                      <span className="text-hs-muted">
                        {isEn
                          ? 'Blow any single hole gently for 1 second to verify.'
                          : '轻轻吹响任意一个单孔保持 1 秒，看到绿色提示即代表一切正常。'}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {stepIdx === 2 && (
            <div className="space-y-3">
              <div>
                <h3 className="text-hs-sm font-bold text-hs-accent">
                  {isEn ? '3. Reading Hole Tabs Made Simple' : '3. 孔位记号一看就懂'}
                </h3>
                <p className="mt-0.5 text-hs-xs text-hs-muted">
                  {isEn
                    ? 'You can reopen this cheat-sheet anytime from the Follow-Along toolbar.'
                    : '记住这 4 个符号就能看懂全部口琴谱，练琴时也可以随时点「？记号图解」查看。'}
                </p>
              </div>
              <NotationCheatSheetCard locale={locale} />
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            onClick={onClose}
            className="text-hs-xs text-hs-muted hover:text-hs-text"
          >
            {locale === 'zh' ? '跳过引导' : locale === 'en' ? 'Skip' : 'スキップ'}
          </button>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <button
                onClick={() => setStepIdx((s) => s - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-hs-border bg-hs-bg px-3 py-1.5 text-hs-xs text-hs-text hover:border-sky-400"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                {locale === 'zh' ? '上一步' : locale === 'en' ? 'Back' : '戻る'}
              </button>
            )}
            {isLast && onQuickStartBeginnerSong && (
              <button
                type="button"
                onClick={() => {
                  onQuickStartBeginnerSong();
                  onClose();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
              >
                <Music className="h-3.5 w-3.5" />
                {isEn ? 'Go to Follow-Along' : '去练入门曲'}
              </button>
            )}
            <button
              onClick={() => (isLast ? onClose() : setStepIdx((s) => s + 1))}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400"
            >
              {isLast
                ? locale === 'zh'
                  ? '进入工作台'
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
  const [localStatsEnabled, setLocalStatsEnabled] = React.useState<boolean>(() => isLocalStatsOptIn());
  const [feedbackCopied, setFeedbackCopied] = React.useState(false);

  const handleToggleLocalStats = React.useCallback((next: boolean) => {
    setLocalStatsOptIn(next);
    setLocalStatsEnabled(next);
  }, []);

  const handleCopyFeedbackTemplate = React.useCallback(async () => {
    const ctx = getDiagnosticsContextSnapshot();
    const recentWarnings = getDiagnosticEvents()
      .filter((ev) => ev.level !== 'INFO')
      .slice(-5)
      .map((ev) => `[${ev.source}] ${ev.message}`);
    const draft = buildFeedbackIssueDraft({
      runtime: typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window ? 'tauri' : 'web',
      audioBackend: ctx.audioBackend,
      sampleRate: ctx.sampleRate,
      recentWarnings,
    });
    try {
      await navigator.clipboard?.writeText(draft);
      setFeedbackCopied(true);
      window.setTimeout(() => setFeedbackCopied(false), 2500);
    } catch {
      // ignore clipboard permission errors
    }
  }, []);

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

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="hs-titlebar-no-drag fixed inset-0 z-50 flex items-center justify-center bg-hs-backdrop p-4 pt-10 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEn ? 'HarpStudio User Guide & FAQ' : isJa ? 'HarpStudio ヘルプ & FAQ' : 'HarpStudio 使用帮助与常见问题'}
        className="hs-modal-in flex max-h-[84vh] w-full max-w-2xl flex-col rounded-2xl border border-hs-border bg-hs-panel shadow-hs-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-hs-border px-6 py-4">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-hs-accent" />
            <h2 className="text-hs-base font-bold text-hs-text">
              {isEn ? 'HarpStudio User Guide & FAQ' : isJa ? 'HarpStudio ヘルプ & FAQ' : 'HarpStudio 使用帮助与常见问题'}
            </h2>
          </div>
          <button
            type="button"
            aria-label={isEn ? 'Close dialog' : isJa ? '閉じる' : '关闭弹窗'}
            onClick={onClose}
            className="rounded-lg p-1 text-hs-muted hover:bg-hs-bg hover:text-hs-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-hs-xs leading-relaxed text-hs-sub">
          <section className="rounded-xl border border-hs-border bg-hs-bg p-4">
            <h3 className="mb-1.5 text-hs-sm font-bold text-hs-accent">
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

          <section className="rounded-xl border border-hs-border bg-hs-bg p-4">
            <h3 className="mb-1.5 text-hs-sm font-bold text-hs-accent">
              {isEn
                ? '2. Workspace Modes, View Capsule & Beat-Grid HQ Backing'
                : isJa
                  ? '2. 表示モード・ビュー切替・ビートグリッド伴奏'
                  : '二、界面模式、视图聚焦与高音质节拍伴奏'}
            </h3>
            <p>
              {isEn
                ? 'Switch top "Simple / Advanced / Comfort" modes, or use the "All / Practice / Record" view capsule to focus on practice or recording without clutter. Expand "Mix / Sections" on the waveform for Phase Vocoder HQ pitch/tempo, Mid-Side Vocal Cut, Beat Grid alignment (press G to snap A-B loops), Section Markers, and Key Conversion (1–12 positions). Advanced Metronome adds Tap Tempo, clickable LED accents, 2/4 backbeat, Gap Click, and Speed Trainer.'
                : isJa
                  ? '「シンプル / アドバンス / シニア」切替に加え、上部の「全部 / 練琴 / 録音」カプセルで練習・録音どちらかに素早く集中できます。波形の「Mix / セクション」ではPhase Vocoder高音質移調・速度変更、Mid-Sideボーカル低減、ビートグリッド吸着（Gキー）、マーカー、1〜12ポジション移調計算に対応。高機能メトロノームはTap・LED強弱・2/4・ミュート小節・自動加速を搭載しています。'
                  : '顶部可切换「简洁 / 高级 / 长辈模式」，并通过「全部 / 练琴 / 录音」胶囊一键屏蔽暂不需要的半边界面。展开波形「混音 / 段落」可使用 Rust 相干相位声码器（Phase Vocoder）高音质升降调变速、Mid-Side 伴奏消原唱、自动测拍网格（按 G 切换 AB 按拍吸附，一键同步节拍器与跟吹）、段落标签与 1~12 把位换算。高级节拍器支持 Tap 测速、LED 重音矩阵、2/4 反拍、Gap Click 与自动提速。'}
            </p>
          </section>

          <section className="rounded-xl border border-hs-border bg-hs-bg p-4">
            <h3 className="mb-1.5 text-hs-sm font-bold text-hs-accent">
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

          <section className="rounded-xl border border-hs-border bg-hs-bg p-4">
            <h3 className="mb-1.5 text-hs-sm font-bold text-hs-accent">
              {isEn
                ? '4. WASAPI Recording, Convolution Reverb & 1080p/Overlay Video Export'
                : isJa
                  ? '4. WASAPI 録音・畳み込みリバーブ・1080p/合成動画出力'
                  : '四、WASAPI 专业录音、多平台响度与 1080p/剪映视频出片'}
            </h3>
            <p>
              {isEn
                ? 'Select Ch1/Ch2/Mix and WASAPI buffers (64–512 frames) with matched-rate direct monitoring (Dry/Clear/Short Hall) and XRun stats in Settings. Use Gain Check (3s), 2s Pre-record, Noise Gate, Auto Calibrate, A-B Punch-In, and Loop Take Lanes. Tone supports acoustic convolution IR reverb (with custom .wav IR import) and Harmonica Mid-Pocket ducking. Export WAV/FLAC/MP3 or 1080p/720p MP4/WebM & CapCut green/black overlay videos with -14 / -16 / -12 LUFS presets and pre-export loudness check.'
                : isJa
                  ? '「設定」でCh1/Ch2/MixやWASAPIバッファ（64〜512フレーム）、同レート直通モニター＆XRun統計を利用可能。音量チェック・2秒プリレコード・自動補正・A-Bパンチイン・Loop Take連続録音に対応。音色には畳み込みIRリバーブ（.wav IR読込可）とハーモニカ中音域ダッキングを搭載し、-14/-16/-12 LUFSプリセット＆事前チェック付きでWAV/FLAC/MP3や1080p・クロマキー動画を書き出せます。'
                  : '在右上角「全局设置」可切换输入通道（Ch1/Ch2/Mix）与 WASAPI 低抖动缓冲（64~512 帧），支持同采样率直通耳返（纯干声/防喷清晰/短混响）与 XRun 丢帧监测。支持 3 秒试音定标、2 秒预录、A-B 补录与 Loop Take 多遍叠录；调音台支持真实声学卷积 IR 混响（含自定义 .wav IR 导入）与伴奏「口琴中频让位」。导出支持 B 站 -14 / 抖音 -16 / 网易云 -12 LUFS 预设与导出前响度自检，可出片 WAV/FLAC/MP3 及 1080p 舞台 / 剪映绿幕纯黑叠加视频。'}
            </p>
          </section>

          <section className="rounded-xl border border-hs-border bg-hs-bg p-4">
            <h3 className="mb-1.5 text-hs-sm font-bold text-hs-accent">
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

          <section className="rounded-xl border border-hs-border bg-hs-bg p-4">
            <h3 className="mb-1.5 text-hs-sm font-bold text-hs-accent">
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

          <section className="rounded-xl border border-hs-border bg-hs-bg p-4">
            <h3 className="mb-1.5 text-hs-sm font-bold text-hs-accent">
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

          <section className="rounded-xl border border-hs-border bg-hs-bg p-4">
            <h3 className="mb-1.5 text-hs-sm font-bold text-hs-accent">
              {isEn
                ? '8. Offline Audio-to-Jianpu & Technique Coach'
                : isJa
                  ? '8. オフライン音声採譜 & 演奏テクニックコーチ'
                  : '八、离线音频转简谱与口琴技巧教练'}
            </h3>
            <p>
              {isEn
                ? 'Inside "Live Tab Transcriber", import WAV/MP3/FLAC harmonica solo recordings or click "Offline Transcribe" on any recorded track to extract YIN pitch contours, split repeated-note tonguing re-attacks, snap to beat grids, infer key signatures, edit notes inline, send straight to Follow-Along, or archive directly into the Song Hub. Click "Coach" on any track in the multi-track rack to score Vibrato rate/depth, Bend lock/overshoot, and Tonguing clarity, compare with previous takes, and launch weak-hole targeted drills.'
                : isJa
                  ? '「リアルタイム採譜」では WAV/MP3/FLAC ファイルや録音トラックからオフラインで数字譜を自動生成し（タンギング再アタック分割・ビートグリッド吸着・キー推定対応）、音符単位の微調整や曲ハブへの一発登録が可能です。トラック欄の「テクニック診断」ではビブラート・ベンド・タンギングを採点し、前回との成長比較や弱点ホール集中練習へ直接つなげます。'
                  : '在「复盘简谱轨」支持直接导入 WAV/MP3/FLAC 独奏音频或对已录音轨执行「离线转简谱」：自动提取 YIN 轨迹、识别同音吐音重起音、对齐伴奏拍点网格并推断调性，支持单音微调/回听、发到跟吹或点击「入库曲目中心」归档。在多轨机架点「技巧点评」可唤醒口琴技巧教练，评估颤音速率/幅度、压音落点平滑度与吐音清晰度，展示与上次成绩对比，并可一键针对薄弱孔生成专项跟吹训练。'}
            </p>
          </section>

          <section className="rounded-xl border border-hs-border bg-hs-bg p-4">
            <h3 className="mb-1.5 text-hs-sm font-bold text-hs-accent">
              {isEn
                ? '9. Song & Project Hub, .harppack Sharing & Comfort Mode'
                : isJa
                  ? '9. 曲・プロジェクトハブ、.harppack 共有とシニアモード'
                  : '九、曲目与项目中心、.harppack 分享包与长辈模式'}
            </h3>
            <p>
              {isEn
                ? 'Press Ctrl+Shift+P (or click "Song Hub") to manage one workspace per song—storing backing tracks, multi-track recordings, section markers, presets, and linked Jianpu scores. On Windows, libraries default to Documents\\HarpStudio\\Projects (with automatic safe fallback to AppData if Defender Controlled Folder Access blocks writes), support Favorites, multi-mode sorting, catalog JSON backup, and light/full .harppack sharing bundles. Comfort Mode enlarges fonts/buttons and links straight to "My Song Library".'
                : isJa
                  ? 'Ctrl+Shift+P（または「曲ハブ」）で1曲ごとのワークスペースを管理し、お気に入り・並び替え・カタログJSONバックアップ、さらに軽量/フルの .harppack 共有パッケージの入出力が可能です。Windows版は既定で Documents\\HarpStudio\\Projects に保存（フォルダ保護で書き込み制限時は自動で AppData へ安全フォールバック）。シニアモードでも「マイ曲ライブラリ」へ直接アクセスできます。'
                  : '按 Ctrl+Shift+P 或点右下角「曲目中心」，可按歌曲集中管理伴奏、多轨录音、段落标记、混音预设与关联简谱。Windows 默认安全存储在「文档\\HarpStudio\\Projects」（若系统受控文件夹拦截写入会自动回退至 AppData 并提示），支持收藏星标、多维排序、曲目目录备份、一键导出轻量/完整 .harppack 分享包与琴友互通。长辈模式亦提供大字大按钮的「我的曲目库」直达入口。'}
            </p>
          </section>

          <section className="rounded-xl border border-hs-border bg-hs-bg p-4">
            <h3 className="mb-1.5 text-hs-sm font-bold text-hs-accent">
              {isEn
                ? '10. Jam Band Backing, Improv Coach & Chromatic Specialization'
                : isJa
                  ? '10. 即興バッキングエンジン、インプロコーチ & クロマチック特化'
                  : '十、即兴伴奏引擎、即兴教练与半音阶专项体系'}
            </h3>
            <p>
              {isEn
                ? 'Open the "Jam Backing" dock tab to synthesize real-time Drums, Bass, and Comping across 6 grooves (Shuffle/Slow Blues/Rock/Funk/Jazz Swing/Pop Ballad) & custom chords, then click "Render to Backing Track" to bounce an offline WAV stem for recording & .harpproj saves. The live Improv Coach highlights Chord Tones, Scale Tones, and Avoid Notes on the stage by position or jazz chord-scale and scores every jam take. Chromatic players also get a dedicated 30-day curriculum, 18 graded pieces with slide markers, 32 preset licks, 12 templates, and 4-metric Slide/Breath/Octave/Vibrato coaching.'
                : isJa
                  ? '拡張エリアの「即興伴奏」タブではオーディオ素材なしでドラム/ベース/コードをリアルタイム合成（6スタイル＆カスタム進行対応）し、「録音トラックへ書き出し」でオフラインWAV伴奏化や .harpproj 保存が可能。即興コーチがステージ上にコードトーン/スケール音/アボイド音をリアルタイム色分け表示し演奏を採点します。クロマチック向けには専用30日カリキュラム、スライド記号付き18曲ライブラリ、32フレーズ、12テンプレート、スライド清潔度/3・7孔息継ぎ/オクターブ/ビブラート診断を追加しました。'
                  : '在工作台扩展区打开「即兴伴奏」，无需音频素材即可按调/BPM 实时合成鼓、贝斯与和弦（覆盖 Shuffle / Slow Blues / Rock / Funk / Jazz Swing / Pop Ballad 六大风格与自定义进行），并可点击「渲染为录音底轨」离线生成伴奏底轨与写入 .harpproj 工程。伴奏期间「即兴教练」会在孔位舞台实时区分和弦内音/音阶音/避免音并在结束后评分；半音阶用户还拥有专属 30 天课程、18 首带推杆标记分级曲目、32 条分类乐句、12 套模板，以及推杆干净度/3·7 孔换气/八度/颤音四维技巧诊断。'}
            </p>
          </section>

          <section className="rounded-xl border border-hs-border bg-hs-bg p-4">
            <h3 className="mb-1.5 text-hs-sm font-bold text-hs-accent">
              {isEn
                ? '11. Daily Practice Goals, Strict Streaks, Mastery Stars & Badges'
                : isJa
                  ? '11. 毎日の目標、厳格ストリーク、星ランク & バッジ'
                  : '十一、每日练琴目标、连续打卡、曲目星级与成就徽章'}
            </h3>
            <p>
              {isEn
                ? 'Click the Daily Goal Ring in the top bar to open the Practice Motivation & Accuracy Dashboard. Complete at least 1 minute of Follow-Along, Curriculum, Improv, or Recording Analysis each day to extend your strict streak (no retroactive make-up check-ins). Follow-Along songs award 1–3★ using both best score and completion count (3★ requires ≥92% and ≥3 plays), 10 achievement badges track your milestones, and separate Diatonic/Chromatic Rank Exams plus the 6-step Blues Cross Harp course (with 12-bar Jam) help guide your progression.'
                : isJa
                  ? '上部バーの目標リングをクリックすると「練習モチベーション＆音程ダッシュボード」が開きます。動的譜面・カリキュラム・即興・録音診断のいずれかを1日1分以上行うと連続記録が更新されます（過去日の補填不可）。曲ごとの星ランク（1〜3★）は最高点と完走回数の両条件（3★は92点以上かつ3回以上）で判定され、10種のバッジや10ホール/クロマチック別段位検定・ブルース2ndポジション講座（12小節Jam連動）も利用できます。'
                  : '点击顶栏「今日目标环」即可打开练习动力与音准仪表盘。完成跟吹、课程打卡、即兴伴奏或录音技巧诊断均会计入当日时长；每日累计满 1 分钟自动打卡并延续连击（严格按自然日计算，不支持补签）。跟吹曲目按「最佳得分 + 完成次数」双条件解锁 1–3★（3★ 需 ≥92 分且至少完整演奏 3 遍），支持十孔/半音阶独立段位考核（软性解锁称号）、10 项成就徽章墙，以及配套 12 小节 Jam 伴奏的「布鲁斯二把位（Cross Harp）」6 课专项课程。'}
            </p>
          </section>

          <section className="rounded-xl border border-hs-border bg-hs-bg p-4">
            <h3 className="mb-1.5 text-hs-sm font-bold text-hs-accent">
              {isEn
                ? '12. Achievement Posters & One-Click Jam Mixdown Export'
                : isJa
                  ? '12. 実績ポスター作成 & Jam＋録音ワンクリック書き出し'
                  : '十二、练琴成就海报与 Jam 一键混缩导出'}
            </h3>
            <p>
              {isEn
                ? 'Click "Share Poster" inside the Practice Motivation & Accuracy Dashboard to generate a 1080×1350 local PNG poster summarizing your streak, stars, badges, and Diatonic/Chromatic rank titles (with 4 theme palettes, PNG save, and clipboard copy—100% local, never uploaded). In the Recording & Export card, click "Jam + Recording 1-Click Export" to bounce your active Jam backing (up to 300s) and recorded harmonica tracks into WAV/FLAC/MP3 in one step.'
                : isJa
                  ? '練習ダッシュボード内の「実績ポスター作成」から、連続日数・星ランク・バッジ・各楽器の段位称号をまとめた 1080×1350 PNG ポスターを完全ローカル生成できます（4種配色・PNG保存・クリップボードコピー対応）。録音＆書き出しパネルの「Jam + 録音ワンクリック書き出し」では、即興伴奏（最大300秒）と録音を1ステップでWAV/FLAC/MP3へミックス出力できます。'
                  : '在「练习动力与音准仪表盘」右下角点击「生成分享海报」，即可纯本地生成 1080×1350 高清竖版练琴成就与段位海报（内置 4 套主题配色，支持保存 PNG 与复制到剪贴板，绝不联网上传）。此外，在「录音与成品导出」面板点击「Jam + 录音一键导出」，可自动将当前即兴伴奏（上限 300 秒）离线渲染并与录音轨一键混缩为 WAV/FLAC/MP3 成品。'}
            </p>
          </section>

          <section className="rounded-xl border border-hs-border bg-hs-bg p-4">
            <h3 className="mb-1.5 text-hs-sm font-bold text-hs-accent">
              {isEn ? '13. FAQ: Echo in Headphones & Windows SmartScreen' : isJa ? '13. よくある質問（エコー・SmartScreen）' : '十三、常见问题：耳机回声与首次安装拦截'}
            </h3>
            <p>
              {isEn
                ? '1) If your audio interface (e.g. Yamaha AG06mk2) already provides direct hardware monitoring, keep Software Monitor OFF in HarpStudio. 2) If Windows SmartScreen warns on first install (while code-signing is pending), verify the SHA256SUMS.txt checksum and choose "More info -> Run anyway".'
                : isJa
                  ? '① Yamaha AG06mk2 等のダイレクトモニター付き I/F を使用時はアプリ側のモニターを OFF にしてください。② Windows SmartScreen が表示された場合は、リリースの SHA256SUMS.txt を確認のうえ「詳細情報 → 実行」で起動できます。'
                  : '① 使用雅马哈 AG06mk2 等带硬件直通监听的声卡时，请保持右上角「耳返：关」，避免监听叠加产生回声。② 新版本未购买 EV 商业签名时若遇 Windows SmartScreen 拦截提示，可核对发布页 SHA256SUMS.txt 后点「更多信息 → 仍要运行」；如「我的文档」被安全软件保护，曲目中心会自动回退至 AppData 安全存储。'}
            </p>
          </section>

          <section className="rounded-xl border border-hs-border bg-hs-bg p-4">
            <h3 className="mb-1.5 text-hs-sm font-bold text-hs-accent">
              {isEn ? '14. Free Edition vs Pro Lifetime Offline License' : isJa ? '14. 無料版と Pro 買い切りオフライン認証' : '十四、免费版与 Pro 买断版离线激活指南'}
            </h3>
            <p>
              {isEn
                ? 'Free edition includes full hole/pitch stage, single-track recording, WAV/MP3 export, and 5 starter follow-along songs. HarpStudio Pro ($9.9 early-bird one-time purchase) unlocks the full song library, custom score import, 12-key chromatic mastery, ear training, 3-tier rank exams, Jam band, HQ pitch/tempo, FLAC & 1080p video export. Click the top Free/PRO pill to copy your Machine Request Code and send it to support@harpstudio.app; paste the HSPRO1... code or drag & drop the .hslic file to activate offline permanently.'
                : isJa
                  ? '無料版ではホールステージ、単一トラック録音、WAV/MP3 書き出し、入門 5 曲の練習が利用可能です。HarpStudio Pro（買い切り ¥1,500 / $9.9）で全曲ライブラリ、楽譜インポート、12 調マスター、聴音訓練、3 段階検定、ジャム伴奏、高音質移調/速度、FLAC・動画出力が解放されます。上部の Free/PRO バッジからリクエストコードをコピーして support@harpstudio.app へご連絡ください。受領した HSPRO1... コードまたは .hslic ファイル（ドラッグ＆ドロップ対応）で完全オフライン認証できます。'
                  : '基础免费版永久开放孔位/音高舞台、单轨录音、WAV/MP3 导出与入门 5 首跟吹。Pro 一次性买断版（早鸟价 ¥68，一机一码纯离线永久有效）解锁全量曲库、自定义识谱/导入、半音阶 12 调大师、听音找孔、3 阶段位考核、Jam 乐队、伴奏移调变速、多轨 DSP 混响及 FLAC/视频导出。点击顶栏 Free/PRO 徽章复制「本机请求码」发送至 support@harpstudio.app 获取激活码，粘贴 HSPRO1... 或直接拖入 .hslic 文件即可离线激活。'}
            </p>
            <p className="mt-1.5 text-hs-xs text-hs-muted">
              {isEn
                ? 'SoundFont Credits: GeneralUser GS SoundFont by S. Christian Collins (bundled under GeneralUser GS License, Pro exclusive MIDI/guide sound engine).'
                : isJa
                  ? '音源クレジット：GeneralUser GS SoundFont by S. Christian Collins（Pro 版専用リアル MIDI / ガイド音源として同梱）。'
                  : '音色库鸣谢：GeneralUser GS SoundFont (S. Christian Collins)，作为 Pro 专享高音质 MIDI 伴奏与示范音色引擎内置分发（详见安装包 soundfonts/LICENSE_GeneralUser_GS.txt）。'}
            </p>
          </section>

          <section className="rounded-xl border border-hs-border bg-hs-bg p-4">
            <h3 className="mb-1.5 text-hs-sm font-bold text-hs-accent">
              {isEn
                ? '15. Latency Calibration Wizard, GS Real SoundFont, Tab Sheet Print & Data Backup'
                : isJa
                  ? '15. 遅延補正ウィザード・GS リアル音源・譜面印刷・データバックアップ'
                  : '十五、声学延迟校准向导、GS 真实音色、孔位谱纸与个人数据备份'}
            </h3>
            <ul className="list-disc space-y-1.5 pl-4 text-hs-sub">
              <li>
                {isEn
                  ? 'Latency Calibration Wizard: Click the calibration pill on the Recording card to choose Path A (Speaker Loopback) or Path B (Headphone 8-Beat Tap Sync at 100 BPM); compensation is remembered separately for WebAudio and WASAPI.'
                  : isJa
                    ? '遅延補正ウィザード：録音カード上の補正バッジから「スピーカー・ループバック」または「ヘッドホン 8 拍タップ同期」を選択可能。WebAudio / WASAPI 別に補正値を記憶します。'
                    : '声学延迟校准向导：点击录音区「校准 Xms」胶囊即可打开向导，支持「外放声学回环」与「戴耳机 8 拍对拍校准（100 BPM 中位数测定）」，并按 WebAudio / WASAPI 分别记忆补偿值。'}
              </li>
              <li>
                {isEn
                  ? 'GeneralUser GS SoundFont (Pro): Enable GS Real SoundFont in Settings or Follow-Along / Jam panels for acoustic-grade Guide Melody (Piano / Electric Piano / Harmonica / Nylon Guitar), Chord Drone, Metronome GM percussion, and offline Jam stems.'
                  : isJa
                    ? 'GeneralUser GS リアル音源（Pro）：設定や練習パネルで GS 音源を有効にすると、ガイドメロディ（ピアノ/エレピ/ハーモニカ/ガットギター）・コードドローン・メトロノーム打楽器・Jam 書き出しが高品位サンプリング音になります。'
                    : 'GeneralUser GS 真实音色库（Pro）：开启后，动态简谱示范（支持钢琴/电钢琴/口琴/尼龙吉他切换）、和弦长音、节拍器真实打击乐与 Jam 离线混缩均使用真实乐器采样渲染。'}
              </li>
              <li>
                {isEn
                  ? 'Full Built-in Scores, 4-Bar Loop, Resume & Printable Tab Sheets (Pro): Built-in songs feature complete 12–30 bar arrangements with 1-click 4-bar loop and bar-level resume; Pro users can export high-DPI PNG, A4 Print/PDF, or .txt hole tab sheets.'
                  : isJa
                    ? '完全版内蔵曲・4 小節ループ・途中再開＆譜面印刷（Pro）：内蔵曲は 12〜30 小節の完全構成で、4 小節ワンクリック反復や現在小節からの再開に対応。Pro 版は高解像度 PNG / A4 印刷 / .txt 譜面を書き出せます。'
                    : '完整曲库、4 小节循环、续吹与孔位谱纸导出（Pro）：内置曲目已扩展至 12–30 小节完整编排，支持「循环本 4 小节」与「从第 X 小节续吹」；Pro 用户可一键导出高清 PNG、A4 打印 PDF 或纯文本孔位谱。'}
              </li>
              <li>
                {isEn
                  ? 'Full Personal Data Backup (Free): Open Settings -> Data Backup / Restore or the Practice Tracker footer to export/import .harpbackup.json (streaks, stars, rank exams, custom tabs, DSP presets) without touching your offline Pro license.'
                  : isJa
                    ? '個人データ完全バックアップ（無料）：設定または練習ダッシュボードから .harpbackup.json を書き出し/復元でき、連続記録・習熟度・検定・自作譜面・DSP プリセットを安全に移行できます。'
                    : '个人练琴与配置全量备份（免费）：在顶栏「设置 → 个人数据备份 / 恢复」或「练习动力仪表盘」可一键导出/合并/覆盖恢复 .harpbackup.json（含打卡、星级、段位、自定义曲谱与 DSP 预设，不影响 Pro 离线授权）。'}
              </li>
            </ul>
          </section>
        </div>

        {updateState && (
          <div className="mx-6 mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hs-border bg-hs-bg px-4 py-2.5 text-hs-xs">
            {!updateState.supported ? (
              <span className="text-hs-muted">
                {isEn
                  ? `Web preview (${APP_VERSION}). In-app auto-update is available in the Windows desktop app.`
                  : isJa
                    ? `Web 版 (${APP_VERSION})。アプリ内自動更新は Windows デスクトップ版で利用できます。`
                    : `当前为网页端（${APP_VERSION}），应用内自动更新仅在 Windows 桌面版可用。`}
              </span>
            ) : updateState.error ? (
              <span className="text-hs-warn-fg" title={updateState.error}>
                {formatFriendlyUpdateError(updateState.error, locale)}
              </span>
            ) : updateState.available ? (
              <>
                <span className="font-medium text-hs-good-fg">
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
              <span className="text-hs-sub">
                {isEn
                  ? `You are up to date (${APP_VERSION}).`
                  : isJa
                    ? `最新バージョンです (${APP_VERSION})。`
                    : `当前已是最新版本（${APP_VERSION}）。`}
              </span>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hs-border px-6 py-3">
          <div className="flex flex-wrap items-center gap-4">
            <button
              onClick={() => {
                onClose();
                onReplayTour();
              }}
              className="text-hs-xs font-medium text-hs-accent hover:opacity-80"
            >
              {isEn ? 'Replay Quick Tour' : isJa ? 'クイックガイドを再表示' : '重新观看新手引导'}
            </button>
            <button
              disabled={updateChecking || installing}
              onClick={() => void handleCheckUpdate()}
              className="inline-flex items-center gap-1 text-hs-xs font-medium text-amber-500 hover:opacity-80 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${updateChecking ? 'animate-spin' : ''}`} />
              {isEn ? 'Check Updates' : isJa ? '更新を確認' : '检查更新'}
            </button>
            {onExportDiagnostics && (
              <button
                onClick={() => void onExportDiagnostics()}
                className="inline-flex items-center gap-1 text-hs-xs font-medium text-emerald-500 hover:opacity-80"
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
            <button
              type="button"
              onClick={() => void handleCopyFeedbackTemplate()}
              className="inline-flex items-center gap-1 text-hs-xs font-medium text-sky-400 hover:opacity-80"
              title="复制脱敏后的环境信息与反馈模板（不含个人路径）"
            >
              {feedbackCopied
                ? isEn
                  ? 'Template Copied'
                  : isJa
                    ? 'コピー済み'
                    : '已复制反馈模板'
                : isEn
                  ? 'Copy Feedback Template'
                  : isJa
                    ? 'フィードバック雛形'
                    : '复制反馈模板'}
            </button>
            <label
              className="inline-flex cursor-pointer items-center gap-1.5 text-hs-xs text-hs-muted"
              title="仅在本机记录功能使用次数，绝不上传网络"
            >
              <input
                type="checkbox"
                checked={localStatsEnabled}
                onChange={(e) => handleToggleLocalStats(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-hs-border accent-sky-500"
              />
              <span>{isEn ? 'Local Stats (Opt-in)' : isJa ? 'ローカル統計' : '本地统计 (仅本机)'}</span>
            </label>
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
