import React from 'react';
import { RotateCcw, Send } from 'lucide-react';
import {
  ChromaticFingeringStrategy,
  ChromaticRangeMode,
  ChromaticRhythmFeel,
} from '../../core/chromaticScales';

interface ChromaticSettingsDrawerProps {
  isPracticing: boolean;
  rangeMode: ChromaticRangeMode;
  onChangeRangeMode: (mode: ChromaticRangeMode) => void;
  notationMode: 'movable' | 'fixed' | 'note';
  onChangeNotationMode: (mode: 'movable' | 'fixed' | 'note') => void;
  fingeringStrategy: ChromaticFingeringStrategy;
  onChangeFingeringStrategy: (strategy: ChromaticFingeringStrategy) => void;
  waitForNote: boolean;
  onChangeWaitForNote: (wait: boolean) => void;
  bpm: number;
  onChangeBpm: (bpm: number) => void;
  rhythmFeel: ChromaticRhythmFeel;
  onChangeRhythmFeel: (feel: ChromaticRhythmFeel) => void;
  metronomeEnabled: boolean;
  onChangeMetronomeEnabled: (enabled: boolean) => void;
  countInEnabled: boolean;
  onChangeCountInEnabled: (enabled: boolean) => void;
  autoRampBpm: boolean;
  onChangeAutoRampBpm: (ramp: boolean) => void;
  guideAudio: boolean;
  onChangeGuideAudio: (guide: boolean) => void;
  backingMode: 'off' | 'drone' | 'jazz';
  onCycleBackingMode: () => void;
  activeChordLabel: string;
  canSendToFollowAlong: boolean;
  onSendToFollow: () => void;
  completedKeysCount: number;
  onResetMastery: () => void;
}

export const ChromaticSettingsDrawer: React.FC<ChromaticSettingsDrawerProps> = ({
  isPracticing,
  rangeMode,
  onChangeRangeMode,
  notationMode,
  onChangeNotationMode,
  fingeringStrategy,
  onChangeFingeringStrategy,
  waitForNote,
  onChangeWaitForNote,
  bpm,
  onChangeBpm,
  rhythmFeel,
  onChangeRhythmFeel,
  metronomeEnabled,
  onChangeMetronomeEnabled,
  countInEnabled,
  onChangeCountInEnabled,
  autoRampBpm,
  onChangeAutoRampBpm,
  guideAudio,
  onChangeGuideAudio,
  backingMode,
  onCycleBackingMode,
  activeChordLabel,
  canSendToFollowAlong,
  onSendToFollow,
  completedKeysCount,
  onResetMastery,
}) => (
  <div className="hs-fade-in flex flex-wrap items-center gap-3 rounded-hs-card border border-hs-border bg-hs-bg px-3 py-2 text-hs-2xs">
    <div className="inline-flex rounded-hs-control border border-hs-border bg-hs-card p-0.5 text-hs-2xs">
      {(
        [
          { id: 'low_oct', label: '倍低音' },
          { id: '1oct', label: '1八度' },
          { id: '2oct', label: '2八度' },
          { id: 'full', label: '全音域' },
        ] as const
      ).map((r) => (
        <button
          key={r.id}
          type="button"
          disabled={isPracticing}
          onClick={() => onChangeRangeMode(r.id)}
          className={`rounded px-2 py-0.5 font-medium transition disabled:opacity-50 ${
            rangeMode === r.id
              ? 'bg-teal-500/25 text-teal-300'
              : 'text-hs-muted hover:text-hs-text'
          }`}
        >
          {r.label}
        </button>
      ))}
    </div>

    <div
      className="inline-flex rounded-full border border-hs-border bg-hs-card p-0.5 text-hs-2xs"
      title="切换首调简谱（1=当前所选调）、固定调简谱（1=C）或音名"
    >
      {(
        [
          { id: 'movable', label: '首调' },
          { id: 'fixed', label: '固定调' },
          { id: 'note', label: '音名' },
        ] as const
      ).map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => onChangeNotationMode(m.id)}
          className={`rounded-full px-2.5 py-0.5 font-medium transition ${
            notationMode === m.id
              ? 'bg-sky-500/25 text-hs-accent shadow-sm'
              : 'text-hs-muted hover:text-hs-text'
          }`}
        >
          {m.label}
        </button>
      ))}
    </div>

    <div
      className="inline-flex rounded-full border border-hs-border bg-hs-card p-0.5 text-[10px]"
      title="标准指法尽量少按推杆；顺滑换气优先保持同吹/同吸方向减少换气反转"
    >
      {(
        [
          { id: 'standard', label: '标准指法' },
          { id: 'smooth_breath', label: '顺滑换气' },
        ] as const
      ).map((st) => (
        <button
          key={st.id}
          type="button"
          disabled={isPracticing}
          onClick={() => onChangeFingeringStrategy(st.id)}
          className={`rounded-full px-2 py-0.5 font-medium transition disabled:opacity-50 ${
            fingeringStrategy === st.id
              ? 'bg-teal-500/25 text-teal-300'
              : 'text-hs-muted hover:text-hs-text'
          }`}
        >
          {st.label}
        </button>
      ))}
    </div>

    <label className="flex items-center gap-1 text-hs-sub cursor-pointer">
      <input
        type="checkbox"
        checked={waitForNote}
        disabled={isPracticing}
        onChange={(e) => onChangeWaitForNote(e.target.checked)}
        className="rounded"
      />
      卡点等音（吹准跳下一音）
    </label>

    {!waitForNote && (
      <>
        <div className="flex items-center gap-1 rounded border border-hs-border bg-hs-card px-2 py-0.5 font-mono">
          <span className="text-hs-muted">BPM</span>
          <input
            type="number"
            min={40}
            max={160}
            disabled={isPracticing}
            value={bpm}
            onChange={(e) => onChangeBpm(Math.max(40, Math.min(160, Number(e.target.value) || 76)))}
            className="w-10 bg-transparent text-center text-hs-accent outline-none"
          />
        </div>
        <div className="inline-flex rounded-full border border-hs-border bg-hs-card p-0.5 text-[10px]">
          {(
            [
              { id: 'straight', label: '直拍' },
              { id: 'swing', label: 'Swing' },
            ] as const
          ).map((rf) => (
            <button
              key={rf.id}
              type="button"
              disabled={isPracticing}
              onClick={() => onChangeRhythmFeel(rf.id)}
              title="Swing 模式按 2:1 摇摆律动推进拍点"
              className={`rounded-full px-2 py-0.5 font-medium transition disabled:opacity-50 ${
                rhythmFeel === rf.id
                  ? 'bg-violet-500/25 text-violet-300'
                  : 'text-hs-muted hover:text-hs-text'
              }`}
            >
              {rf.label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1 text-hs-sub cursor-pointer" title="每拍给出清脆节拍器脉冲（强拍高音）">
          <input
            type="checkbox"
            checked={metronomeEnabled}
            onChange={(e) => onChangeMetronomeEnabled(e.target.checked)}
            className="rounded"
          />
          节拍器脉冲
        </label>
        <label className="flex items-center gap-1 text-hs-sub cursor-pointer" title="自动节拍开始前先给 4 拍预备拍缓冲">
          <input
            type="checkbox"
            checked={countInEnabled}
            disabled={isPracticing}
            onChange={(e) => onChangeCountInEnabled(e.target.checked)}
            className="rounded"
          />
          4拍预备拍
        </label>
        <label
          className="flex items-center gap-1 text-hs-sub cursor-pointer"
          title="每次通关后自动提速 +5 BPM"
        >
          <input
            type="checkbox"
            checked={autoRampBpm}
            disabled={isPracticing}
            onChange={(e) => onChangeAutoRampBpm(e.target.checked)}
            className="rounded"
          />
          渐进加速
        </label>
      </>
    )}

    <label className="flex items-center gap-1 text-hs-sub cursor-pointer">
      <input
        type="checkbox"
        checked={guideAudio}
        onChange={(e) => onChangeGuideAudio(e.target.checked)}
        className="rounded"
      />
      示范音引导
    </label>

    <button
      type="button"
      onClick={onCycleBackingMode}
      title="点击切换和声伴奏：关 → 持续音 (Drone) → Walking Bass 爵士律动伴奏"
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold active:scale-95 transition ${
        backingMode !== 'off'
          ? 'border-violet-400/50 bg-violet-500/20 text-violet-300 shadow-[0_0_10px_rgba(139,92,246,0.25)]'
          : 'border-hs-border bg-hs-card text-hs-muted hover:text-hs-text'
      }`}
    >
      <span>
        {backingMode === 'jazz'
          ? `Walking Bass: ${activeChordLabel}`
          : backingMode === 'drone'
            ? `和弦底音: ${activeChordLabel}`
            : `和声伴奏: 关`}
      </span>
    </button>

    {canSendToFollowAlong && (
      <button
        type="button"
        disabled={isPracticing}
        onClick={onSendToFollow}
        title="将当前半音阶练习发送到「动态简谱跟吹」主舞台（支持 A-B 循环与慢速）"
        className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-hs-accent-soft px-2.5 py-0.5 text-[11px] font-medium text-hs-accent hover:bg-sky-500/25 active:scale-95 transition disabled:opacity-50"
      >
        <Send className="h-3 w-3" />
        <span>去跟吹</span>
      </button>
    )}

    {completedKeysCount > 0 && (
      <button
        type="button"
        onClick={onResetMastery}
        title="重置 12 调打卡记录"
        className="inline-flex items-center gap-1 text-hs-muted hover:text-hs-danger-fg transition"
      >
        <RotateCcw className="h-3 w-3" />
        重置打卡
      </button>
    )}
  </div>
);
