import React from 'react';
import { Save } from 'lucide-react';

interface FollowAlongCustomEditorProps {
  customTitle: string;
  customNotation: string;
  canSave: boolean;
  onChangeTitle: (val: string) => void;
  onChangeNotation: (val: string) => void;
  onSaveToLibrary: () => void;
}

export const FollowAlongCustomEditor: React.FC<FollowAlongCustomEditorProps> = ({
  customTitle,
  customNotation,
  canSave,
  onChangeTitle,
  onChangeNotation,
  onSaveToLibrary,
}) => {
  return (
    <div className="rounded-lg border border-[#283042] bg-[#0c0e14] p-2.5 text-xs space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] text-slate-400">
          标准简谱语法：中音 <code className="text-sky-300">1–7</code>、升降{' '}
          <code className="text-purple-300">#4 / b3</code>、低音加逗号{' '}
          <code className="text-orange-300">5,</code>、高音加撇{' '}
          <code className="text-sky-300">1&apos;</code>、括号拍数{' '}
          <code className="text-emerald-300">5(2)</code>、歌词{' '}
          <code className="text-amber-300">1[词]</code>、<code className="text-slate-300">0</code> 休止
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={customTitle}
            onChange={(e) => onChangeTitle(e.target.value)}
            placeholder="曲目名称"
            className="w-32 rounded border border-[#283042] bg-[#141821] px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-sky-400"
          />
          <button
            type="button"
            disabled={!canSave}
            onClick={onSaveToLibrary}
            className="inline-flex items-center gap-1 rounded bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-40 transition"
          >
            <Save className="h-3 w-3" />
            <span>保存到曲库</span>
          </button>
        </div>
      </div>
      <textarea
        rows={2}
        value={customNotation}
        onChange={(e) => onChangeNotation(e.target.value)}
        className="w-full rounded border border-[#283042] bg-[#141821] p-2 font-mono text-xs text-slate-200 outline-none focus:border-sky-400"
      />
    </div>
  );
};
