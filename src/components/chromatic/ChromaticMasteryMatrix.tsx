import React from 'react';
import { BookmarkPlus, Grid, Trash2, X } from 'lucide-react';
import {
  CHROMATIC_12_KEYS,
  CHROMATIC_PATTERNS,
  ChromaticPatternId,
  MATRIX_CORE_PATTERNS,
} from '../../core/chromaticScales';
import { ChromaticPracticeTemplate, MasteryRecordMap } from './chromaticMasteryStorage';

interface ChromaticMasteryMatrixProps {
  masteryMap: MasteryRecordMap;
  selectedKeyId: string;
  patternId: ChromaticPatternId;
  templates: ChromaticPracticeTemplate[];
  isPracticing: boolean;
  onSelectCell: (keyId: string, patternId: ChromaticPatternId) => void;
  onApplyTemplate: (tpl: ChromaticPracticeTemplate) => void;
  onSaveTemplate: (name: string) => void;
  onDeleteTemplate: (id: string) => void;
  onClose: () => void;
}

export const ChromaticMasteryMatrix: React.FC<ChromaticMasteryMatrixProps> = ({
  masteryMap,
  selectedKeyId,
  patternId,
  templates,
  isPracticing,
  onSelectCell,
  onApplyTemplate,
  onSaveTemplate,
  onDeleteTemplate,
  onClose,
}) => {
  const [tplName, setTplName] = React.useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = tplName.trim();
    if (!trimmed) return;
    onSaveTemplate(trimmed);
    setTplName('');
  };

  return (
    <div className="hs-fade-in space-y-3 rounded-xl border border-[#283042] bg-[#0b0e15]/95 p-3 text-[11px]">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
          <Grid className="h-3.5 w-3.5 text-teal-400" />
          <span>12 调 × 核心音阶掌握度矩阵（点击格子直接开练）</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-slate-200"
          title="收起矩阵"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse font-mono text-[10px]">
          <thead>
            <tr className="text-slate-400">
              <th className="py-1 pr-2 text-left font-medium">音阶 \ 调</th>
              {CHROMATIC_12_KEYS.map((k) => (
                <th key={k.id} className="px-1 py-1 text-center font-semibold">
                  {k.id}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MATRIX_CORE_PATTERNS.map((pid) => {
              const patMeta = CHROMATIC_PATTERNS.find((p) => p.id === pid);
              const shortLabel = patMeta ? patMeta.name.replace(/音阶|训练|串联/g, '') : pid;
              return (
                <tr key={pid} className="border-t border-white/[0.04]">
                  <td className="whitespace-nowrap py-1 pr-2 text-slate-300">{shortLabel}</td>
                  {CHROMATIC_12_KEYS.map((k) => {
                    const rec = masteryMap[`${k.id}:${pid}`];
                    const acc = rec?.bestAccuracy ?? 0;
                    const active = selectedKeyId === k.id && patternId === pid;
                    const cellClass = !rec
                      ? 'border-[#283042] bg-[#141821] text-slate-500 hover:border-sky-400/50'
                      : acc >= 90
                        ? 'border-emerald-500/45 bg-emerald-500/20 text-emerald-200'
                        : acc >= 70
                          ? 'border-amber-500/45 bg-amber-500/20 text-amber-200'
                          : 'border-rose-500/45 bg-rose-500/20 text-rose-200';
                    return (
                      <td key={k.id} className="p-0.5 text-center">
                        <button
                          type="button"
                          disabled={isPracticing}
                          onClick={() => onSelectCell(k.id, pid)}
                          title={`${k.id}调 · ${patMeta?.name ?? pid}：${
                            rec
                              ? `最高 ${acc}%${rec.bestBpm ? ` · ${rec.bestBpm} BPM` : ''}（通关 ${rec.completions} 次）`
                              : '尚未练习'
                          }`}
                          className={`w-full min-w-[30px] rounded border py-1 text-[9px] transition disabled:opacity-50 ${cellClass} ${
                            active ? 'ring-1 ring-teal-400' : ''
                          }`}
                        >
                          {rec ? `${acc}%` : '·'}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 日常练习模板 */}
      <div className="border-t border-white/[0.06] pt-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-slate-300">日常练习套餐 / 模板</span>
          <form onSubmit={handleSave} className="flex items-center gap-1.5">
            <input
              type="text"
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              placeholder="输入模板名收藏当前配置…"
              className="w-44 rounded-md border border-[#283042] bg-[#141821] px-2 py-1 text-[10px] text-slate-200 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!tplName.trim()}
              className="inline-flex items-center gap-1 rounded-md border border-teal-500/40 bg-teal-500/15 px-2 py-1 text-[10px] font-medium text-teal-200 hover:bg-teal-500/25 disabled:opacity-40"
            >
              <BookmarkPlus className="h-3 w-3" />
              <span>收藏当前</span>
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="inline-flex items-center overflow-hidden rounded-lg border border-[#283042] bg-[#141821] text-[10px]"
            >
              <button
                type="button"
                disabled={isPracticing}
                onClick={() => onApplyTemplate(tpl)}
                title={`${tpl.keyId}调 · ${tpl.bpm} BPM · ${tpl.rhythmFeel === 'swing' ? 'Swing' : '直拍'}`}
                className="px-2.5 py-1 text-slate-200 hover:bg-sky-500/15 hover:text-sky-300 disabled:opacity-50"
              >
                {tpl.name}
              </button>
              {!tpl.builtin && (
                <button
                  type="button"
                  onClick={() => onDeleteTemplate(tpl.id)}
                  className="border-l border-[#283042] px-1.5 py-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                  title="删除模板"
                >
                  <Trash2 className="h-2.5 w-2.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
