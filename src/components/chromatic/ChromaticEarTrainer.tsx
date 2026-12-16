import React from 'react';
import { Ear, Play, RotateCw, Volume2 } from 'lucide-react';
import { PitchMatchResult } from '../../core/harmonicaMap';
import {
  GuideTonePrompt,
  generateGuideTonePrompt,
  generateIiVGuidePair,
} from '../../core/chromaticScales';

interface ChromaticEarTrainerProps {
  match: PitchMatchResult | null;
  micActive: boolean;
  onEnsureMic: () => Promise<void>;
  onPlayChord: (midis: number[]) => void;
  onPreviewNote: (midi: number) => void;
  onStopChord: () => void;
}

const COMMON_5_KEYS = ['C', 'F', 'G', 'Bb', 'Eb'];

export const ChromaticEarTrainer: React.FC<ChromaticEarTrainerProps> = ({
  match,
  micActive,
  onEnsureMic,
  onPlayChord,
  onPreviewNote,
  onStopChord,
}) => {
  const [active, setActive] = React.useState(false);
  const [keyPoolMode, setKeyPoolMode] = React.useState<'common5' | 'all12'>('all12');
  const [drillMode, setDrillMode] = React.useState<'single' | 'ii_v'>('single');
  const [iiVPair, setIiVPair] = React.useState<[GuideTonePrompt, GuideTonePrompt]>(() =>
    generateIiVGuidePair()
  );
  const [iiVStep, setIiVStep] = React.useState<0 | 1>(0);
  const [singlePrompt, setSinglePrompt] = React.useState<GuideTonePrompt>(() =>
    generateGuideTonePrompt()
  );
  const [streak, setStreak] = React.useState(0);
  const [solved, setSolved] = React.useState(false);
  const [revealAnswer, setRevealAnswer] = React.useState(false);
  const startPerfRef = React.useRef<number>(0);
  const cooldownUntilRef = React.useRef<number>(0);
  const requirePitchReleaseRef = React.useRef<number | null>(null);
  const [lastReactionMs, setLastReactionMs] = React.useState<number | null>(null);

  const prompt = drillMode === 'ii_v' ? iiVPair[iiVStep] : singlePrompt;

  const loadNextQuestion = React.useCallback(
    (nextMode = drillMode, nextPool = keyPoolMode) => {
      const pool = nextPool === 'common5' ? COMMON_5_KEYS : undefined;
      setSolved(false);
      setRevealAnswer(false);
      startPerfRef.current = performance.now();
      cooldownUntilRef.current = performance.now() + 380;
      if (nextMode === 'ii_v') {
        const pair = generateIiVGuidePair(pool);
        setIiVPair(pair);
        setIiVStep(0);
        onPlayChord(pair[0].chordMidis);
      } else {
        const next = generateGuideTonePrompt(undefined, pool);
        setSinglePrompt(next);
        onPlayChord(next.chordMidis);
      }
    },
    [drillMode, keyPoolMode, onPlayChord]
  );

  const handleToggle = async () => {
    if (active) {
      setActive(false);
      onStopChord();
      return;
    }
    if (!micActive) await onEnsureMic();
    setActive(true);
    setStreak(0);
    setLastReactionMs(null);
    loadNextQuestion();
  };

  React.useEffect(() => {
    if (!active || solved) return;
    const targetPitchClass = prompt.targetMidi % 12;

    if (requirePitchReleaseRef.current !== null) {
      if (!match || match.targetMidi < 0 || match.targetMidi % 12 !== requirePitchReleaseRef.current) {
        requirePitchReleaseRef.current = null;
      } else {
        return;
      }
    }

    if (!match || match.targetMidi < 0) return;
    if (performance.now() < cooldownUntilRef.current) return;

    const isPitchClassMatch =
      match.targetMidi % 12 === targetPitchClass && Math.abs(match.centsOffset) <= 40;
    if (isPitchClassMatch) {
      requirePitchReleaseRef.current = targetPitchClass;
      if (drillMode === 'ii_v' && iiVStep === 0) {
        setIiVStep(1);
        setRevealAnswer(false);
        cooldownUntilRef.current = performance.now() + 360;
        onPlayChord(iiVPair[1].chordMidis);
        return;
      }
      setSolved(true);
      setStreak((s) => s + 1);
      setLastReactionMs(Math.round(performance.now() - startPerfRef.current));
      const t = window.setTimeout(() => {
        loadNextQuestion();
      }, 950);
      return () => window.clearTimeout(t);
    }
  }, [active, solved, match, prompt.targetMidi, drillMode, iiVStep, iiVPair, onPlayChord, loadNextQuestion]);

  React.useEffect(() => {
    return () => {
      onStopChord();
    };
  }, [onStopChord]);

  return (
    <div className="hs-fade-in space-y-2.5 rounded-hs-card border border-amber-500/35 bg-hs-bg p-3 text-hs-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Ear className="h-3.5 w-3.5 text-amber-400" />
          <span className="font-semibold text-amber-200">和弦导音盲吹反应训练 (Guide Tones)</span>
          <select
            value={keyPoolMode}
            onChange={(e) => {
              const v = e.target.value as 'common5' | 'all12';
              setKeyPoolMode(v);
              if (active) loadNextQuestion(drillMode, v);
            }}
            className="rounded-hs-control border border-hs-border bg-hs-card px-1.5 py-0.5 text-[10px] text-hs-text"
          >
            <option value="all12">全 12 调</option>
            <option value="common5">常用 5 调 (C/F/G/Bb/Eb)</option>
          </select>
          <select
            value={drillMode}
            onChange={(e) => {
              const v = e.target.value as 'single' | 'ii_v';
              setDrillMode(v);
              if (active) loadNextQuestion(v, keyPoolMode);
            }}
            className="rounded-hs-control border border-hs-border bg-hs-card px-1.5 py-0.5 text-[10px] text-hs-text"
          >
            <option value="single">单和弦 3/7 音</option>
            <option value="ii_v">II-V 连续导音解决</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-hs-good-fg">
            连胜 {streak}
            {lastReactionMs !== null ? ` · ${(lastReactionMs / 1000).toFixed(2)}s` : ''}
          </span>
          <button
            type="button"
            onClick={() => void handleToggle()}
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
              active
                ? 'border-rose-500/45 bg-rose-500/20 text-rose-200'
                : 'border-amber-500/45 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
            }`}
          >
            <Play className="h-3 w-3" />
            {active ? '结束盲吹' : '开始盲吹'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-hs-control border border-hs-border bg-hs-card px-3 py-2.5">
        <div className="flex items-center gap-3">
          <span className="rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 font-mono text-base font-extrabold text-violet-200">
            {prompt.chordLabel}
          </span>
          {drillMode === 'ii_v' && (
            <span className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[10px] text-hs-accent">
              {iiVStep === 0 ? `第1步: ${iiVPair[0].chordLabel} → ${iiVPair[1].chordLabel}` : '第2步: 半音解决!'}
            </span>
          )}
          <div>
            <div className="text-hs-xs font-semibold text-hs-text">
              请吹出此和弦的{' '}
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-hs-warn-fg">
                第 {prompt.targetDegree} 音
              </span>
            </div>
            <div className="mt-0.5 text-[10px] text-hs-muted">
              {solved
                ? `✓ 命中 ${prompt.targetNoteName}！即将切换下一题...`
                : revealAnswer
                  ? `提示答案：${prompt.targetNoteName}`
                  : '任意八度同名音高命中即算过关'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onPlayChord(prompt.chordMidis)}
            className="inline-flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-bg px-2 py-1 text-hs-2xs text-hs-sub hover:border-sky-400"
          >
            <Volume2 className="h-3 w-3" />
            重播和弦
          </button>
          <button
            type="button"
            onClick={() => {
              setRevealAnswer(true);
              onPreviewNote(prompt.targetMidi);
            }}
            className="rounded-hs-control border border-hs-border bg-hs-bg px-2 py-1 text-hs-2xs text-hs-warn-fg hover:border-amber-400"
          >
            听/看提示
          </button>
          <button
            type="button"
            onClick={() => loadNextQuestion()}
            className="inline-flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-bg px-2 py-1 text-hs-2xs text-hs-sub hover:border-sky-400"
          >
            <RotateCw className="h-3 w-3" />
            换一题
          </button>
        </div>
      </div>
    </div>
  );
};
