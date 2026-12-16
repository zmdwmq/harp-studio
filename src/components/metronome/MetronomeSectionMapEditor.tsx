import React from 'react';
import { MetronomeSectionItem } from '../../core/metronomePresets';

export interface MetronomeSectionMapEditorProps {
  sectionMap: MetronomeSectionItem[];
  activeSectionIndex?: number;
  bpm: number;
  beatsPerBar: number;
  onChangeSectionMap: (sections: MetronomeSectionItem[]) => void;
}

/**
 * 节拍器多段曲式小节编排表（支持段落名称、小节数、BPM、拍号与静音盲打切换）。
 */
export const MetronomeSectionMapEditor: React.FC<MetronomeSectionMapEditorProps> = ({
  sectionMap,
  activeSectionIndex,
  bpm,
  beatsPerBar,
  onChangeSectionMap,
}) => (
  <div className="flex flex-wrap items-center gap-2 rounded-md border border-teal-500/25 bg-hs-panel/80 px-2.5 py-1.5">
    {sectionMap.map((sec, idx) => (
      <div
        key={sec.id}
        className={`flex items-center gap-1 rounded border px-1.5 py-0.5 ${
          activeSectionIndex === idx
            ? 'border-teal-400/60 bg-teal-500/15'
            : 'border-hs-border bg-hs-surface-2'
        }`}
      >
        <input
          type="text"
          value={sec.label}
          onChange={(e) => {
            const next = [...sectionMap];
            next[idx] = { ...sec, label: e.target.value };
            onChangeSectionMap(next);
          }}
          className="w-16 bg-transparent text-hs-text outline-none"
        />
        <input
          type="number"
          min={1}
          max={32}
          value={sec.bars}
          onChange={(e) => {
            const next = [...sectionMap];
            next[idx] = { ...sec, bars: Math.max(1, Math.min(32, Number(e.target.value) || 4)) };
            onChangeSectionMap(next);
          }}
          className="w-8 bg-transparent text-center font-mono text-hs-warn-fg outline-none"
        />
        <span className="text-hs-muted">小节 @</span>
        <input
          type="number"
          min={40}
          max={220}
          value={sec.bpm}
          onChange={(e) => {
            const next = [...sectionMap];
            next[idx] = { ...sec, bpm: Math.max(40, Math.min(220, Number(e.target.value) || 90)) };
            onChangeSectionMap(next);
          }}
          className="w-10 bg-transparent text-center font-mono text-hs-accent outline-none"
        />
        <span className="text-hs-muted">BPM</span>
        <select
          value={sec.beatsPerBar ?? 4}
          onChange={(e) => {
            const next = [...sectionMap];
            next[idx] = { ...sec, beatsPerBar: Number(e.target.value) };
            onChangeSectionMap(next);
          }}
          className="bg-transparent text-[10px] text-hs-sub outline-none"
          title="本段拍号"
        >
          <option value={4} className="bg-hs-panel">4/4</option>
          <option value={3} className="bg-hs-panel">3/4</option>
          <option value={2} className="bg-hs-panel">2/4</option>
          <option value={6} className="bg-hs-panel">6/8</option>
          <option value={5} className="bg-hs-panel">5/4</option>
          <option value={7} className="bg-hs-panel">7/8</option>
        </select>
        <button
          type="button"
          onClick={() => {
            const next = [...sectionMap];
            next[idx] = { ...sec, muted: !sec.muted };
            onChangeSectionMap(next);
          }}
          className={`rounded px-1 text-[10px] ${
            sec.muted
              ? 'bg-amber-500/25 text-hs-warn-fg'
              : 'text-hs-muted hover:text-hs-sub'
          }`}
          title="切换本段是否静音盲打"
        >
          {sec.muted ? '静音' : '响'}
        </button>
        {sectionMap.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeSectionMap(sectionMap.filter((_, j) => j !== idx))}
            className="ml-0.5 text-rose-400 hover:text-hs-danger-fg"
            title="删除分段"
          >
            ×
          </button>
        )}
      </div>
    ))}
    {sectionMap.length < 4 && (
      <button
        type="button"
        onClick={() =>
          onChangeSectionMap([
            ...sectionMap,
            {
              id: `sec_${Date.now()}`,
              label: `段落 ${sectionMap.length + 1}`,
              bars: 4,
              bpm,
              beatsPerBar,
            },
          ])
        }
        className="rounded border border-teal-500/40 bg-teal-500/10 px-2 py-0.5 text-teal-300 hover:bg-teal-500/20"
      >
        + 新增段落
      </button>
    )}
  </div>
);
