import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { CHROMATIC_12_KEYS, ChromaticPatternId } from '../../core/chromaticScales';
import { MasteryRecordMap } from './chromaticMasteryStorage';

interface ChromaticKeyGridProps {
  selectedKeyId: string;
  patternId: ChromaticPatternId;
  masteryMap: MasteryRecordMap;
  isPracticing: boolean;
  onSelectKey: (keyId: string) => void;
}

export const ChromaticKeyGrid: React.FC<ChromaticKeyGridProps> = ({
  selectedKeyId,
  patternId,
  masteryMap,
  isPracticing,
  onSelectKey,
}) => (
  <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-12">
    {CHROMATIC_12_KEYS.map((k) => {
      const selected = selectedKeyId === k.id;
      const rec = masteryMap[`${k.id}:${patternId}`];
      const done = (rec?.completions ?? 0) > 0;
      const acc = rec?.bestAccuracy ?? 0;
      const staleDays =
        done && rec?.lastPracticedAt
          ? Math.floor((Date.now() - rec.lastPracticedAt) / 86400000)
          : 0;
      const isStale = staleDays >= 7;
      const heatBarClass = !rec
        ? 'bg-white/[0.08]'
        : acc >= 90
          ? 'bg-emerald-400'
          : acc >= 70
            ? 'bg-amber-400'
            : 'bg-rose-400';
      return (
        <button
          key={k.id}
          type="button"
          disabled={isPracticing}
          title={
            rec
              ? `${k.id} 调：最高准确率 ${acc}%${rec.bestBpm ? ` · 最高 ${rec.bestBpm} BPM` : ''}（通关 ${rec.completions} 次${isStale ? ` · 已 ${staleDays} 天未复习` : ''}）`
              : `${k.id} 调：尚未练习`
          }
          onClick={() => onSelectKey(k.id)}
          className={`relative overflow-hidden flex flex-col items-center justify-center rounded-lg border py-1.5 font-mono text-xs active:scale-95 transition disabled:opacity-60 ${
            selected
              ? 'border-teal-400 bg-teal-500/20 font-bold text-teal-200 shadow-[0_0_12px_rgba(20,184,166,0.28)]'
              : done
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:border-emerald-400'
                : 'border-[#283042] bg-[#0c0e14] text-slate-300 hover:border-sky-400/50'
          }`}
        >
          {isStale && (
            <span
              className="absolute left-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-amber-400"
              title={`已 ${staleDays} 天未复习`}
            />
          )}
          {rec?.bestBpm && (
            <span className="absolute right-1 top-0.5 text-[8px] font-normal text-sky-300/80">
              {rec.bestBpm}
            </span>
          )}
          <span>{k.id}</span>
          {done && <CheckCircle2 className="mt-0.5 h-3 w-3 text-emerald-400" />}
          <span className={`absolute bottom-0 left-0 right-0 h-[2px] ${heatBarClass}`} />
        </button>
      );
    })}
  </div>
);
