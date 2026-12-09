import React from 'react';
import { ChevronDown, Shuffle, Trophy } from 'lucide-react';

export interface ChromaticChallengeMenuProps {
  menuRef: React.RefObject<HTMLDivElement>;
  isPracticing: boolean;
  showMenu: boolean;
  challengeQueueLength: number;
  challengeIdx: number;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onStartRandom3: () => void;
  onStartWeakest3: () => void;
  onStartStale3: () => void;
  onStartMarathon: (order: 'fifths' | 'chromatic_up') => void;
}

export const ChromaticChallengeMenu: React.FC<ChromaticChallengeMenuProps> = ({
  menuRef,
  isPracticing,
  showMenu,
  challengeQueueLength,
  challengeIdx,
  onToggleMenu,
  onCloseMenu,
  onStartRandom3,
  onStartWeakest3,
  onStartStale3,
  onStartMarathon,
}) => {
  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        disabled={isPracticing}
        onClick={onToggleMenu}
        title="智能挑调挑战与 12 调马拉松"
        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium active:scale-95 transition disabled:opacity-50 ${
          challengeQueueLength > 0
            ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
            : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-amber-400 hover:text-amber-300'
        }`}
      >
        <Trophy className="h-3 w-3" />
        <span>
          {challengeQueueLength === 12
            ? `马拉松 ${challengeIdx + 1}/12`
            : challengeQueueLength === 3
              ? `挑战 ${challengeIdx + 1}/3`
              : '智能挑战'}
        </span>
        <ChevronDown className="h-3 w-3" />
      </button>

      {showMenu && (
        <div className="hs-fade-in absolute right-0 top-full z-30 mt-1.5 w-48 rounded-xl border border-[#283042] bg-[#141821] p-1.5 shadow-2xl space-y-1 text-[11px]">
          <button
            type="button"
            onClick={() => {
              onCloseMenu();
              onStartRandom3();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-slate-200 hover:bg-white/[0.06]"
          >
            <Shuffle className="h-3 w-3 text-amber-400" />
            <span>抽考 3 调（随机冷门）</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onCloseMenu();
              onStartWeakest3();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-rose-300 hover:bg-white/[0.06]"
          >
            <span>🎯 专攻最弱 3 调</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onCloseMenu();
              onStartStale3();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-amber-300 hover:bg-white/[0.06]"
          >
            <span>🕒 复习生疏 3 调</span>
          </button>
          <div className="my-1 border-t border-white/[0.06]" />
          <button
            type="button"
            onClick={() => {
              onCloseMenu();
              onStartMarathon('fifths');
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-emerald-300 hover:bg-white/[0.06]"
          >
            <Trophy className="h-3 w-3" />
            <span>五度圈 12 调马拉松</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onCloseMenu();
              onStartMarathon('chromatic_up');
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sky-300 hover:bg-white/[0.06]"
          >
            <Trophy className="h-3 w-3" />
            <span>半音上行 12 调马拉松</span>
          </button>
        </div>
      )}
    </div>
  );
};
