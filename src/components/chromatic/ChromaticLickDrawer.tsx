import React from 'react';
import { ArrowRight, BookmarkPlus, Play, Send, Sparkles, Trophy, Volume2, X } from 'lucide-react';
import { ChromaticTuning, HarmonicaHole, HarmonicaKey, HarmonicaType } from '../../core/harmonicaMap';
import {
  CHROMATIC_ASC_12_KEYS,
  CIRCLE_OF_FIFTHS_12_KEYS,
  ChromaticFingeringStrategy,
  buildCustomLickExercise,
  exportExerciseToJianpuText,
} from '../../core/chromaticScales';
import {
  CHROMATIC_PRESET_LICKS,
  LICK_CATEGORY_LABELS,
  LickCategory,
} from '../../core/chromaticLickLibrary';
import { PluginTabSong } from '../../core/pluginSystem';
import { CustomLickPreset, loadCustomLicks, saveCustomLicks } from './chromaticMasteryStorage';

interface ChromaticLickDrawerProps {
  selectedKeyId: string;
  onSelectKey: (keyId: string) => void;
  harmonicaType: HarmonicaType;
  harpKey: HarmonicaKey;
  chromaticTuning: ChromaticTuning;
  customHolesC?: HarmonicaHole[];
  fingeringStrategy: ChromaticFingeringStrategy;
  lowOctave: boolean;
  onPreviewNote: (midi: number) => void;
  onSendToFollowAlong?: (tab: PluginTabSong) => void;
  onPracticeLick?: (rawLick: string, roll12: boolean, order: 'fifths' | 'chromatic') => void;
}

export const ChromaticLickDrawer: React.FC<ChromaticLickDrawerProps> = ({
  selectedKeyId,
  onSelectKey,
  harmonicaType,
  harpKey,
  chromaticTuning,
  customHolesC,
  fingeringStrategy,
  lowOctave,
  onPreviewNote,
  onSendToFollowAlong,
  onPracticeLick,
}) => {
  const [lickInput, setLickInput] = React.useState(CHROMATIC_PRESET_LICKS[0].text);
  const [category, setCategory] = React.useState<LickCategory | 'all'>('all');
  const [rollOrder, setRollOrder] = React.useState<'fifths' | 'chromatic'>('fifths');
  const [customLicks, setCustomLicks] = React.useState<CustomLickPreset[]>(() => loadCustomLicks());
  const [saveLabel, setSaveLabel] = React.useState('');

  const filteredPresetLicks = React.useMemo(
    () =>
      category === 'all'
        ? CHROMATIC_PRESET_LICKS
        : CHROMATIC_PRESET_LICKS.filter((l) => l.category === category),
    [category],
  );

  const handleSaveCustomLick = () => {
    const text = lickInput.trim();
    if (!text) return;
    const label = saveLabel.trim() || `自定 #${customLicks.length + 1}`;
    const next = [...customLicks, { id: `lick_${Date.now()}`, label, text }];
    setCustomLicks(next);
    saveCustomLicks(next);
    setSaveLabel('');
  };

  const handleDeleteCustomLick = (id: string) => {
    const next = customLicks.filter((l) => l.id !== id);
    setCustomLicks(next);
    saveCustomLicks(next);
  };

  const lickExercise = React.useMemo(
    () =>
      buildCustomLickExercise({
        rawLick: lickInput,
        keyId: selectedKeyId,
        harmonicaType,
        harpKey,
        chromaticTuning,
        customHolesC,
        fingeringStrategy,
        lowOctave,
      }),
    [
      lickInput,
      selectedKeyId,
      harmonicaType,
      harpKey,
      chromaticTuning,
      customHolesC,
      fingeringStrategy,
      lowOctave,
    ]
  );

  const handleNextKey = () => {
    const seq = rollOrder === 'fifths' ? CIRCLE_OF_FIFTHS_12_KEYS : CHROMATIC_ASC_12_KEYS;
    const idx = Math.max(0, seq.indexOf(selectedKeyId));
    onSelectKey(seq[(idx + 1) % seq.length]);
  };

  return (
    <div className="hs-fade-in space-y-2.5 rounded-hs-card border border-sky-500/30 bg-hs-bg p-3 text-hs-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-sky-400" />
          <span className="font-semibold text-sky-200">自定义乐句 12 调移调机</span>
          <span className="text-[10px] text-hs-muted">（输入简谱数字如 1 b3 4 #4 5 b7，支持 ' 高音 / . 低音）</span>
        </div>
        <div className="flex items-center gap-1.5">
          <select
            value={rollOrder}
            onChange={(e) => setRollOrder(e.target.value as 'fifths' | 'chromatic')}
            className="rounded-hs-control border border-hs-border bg-hs-card px-2 py-0.5 text-hs-2xs text-hs-text"
          >
            <option value="fifths">按五度圈滚调</option>
            <option value="chromatic">按半音上行滚调</option>
          </select>
          <button
            type="button"
            onClick={handleNextKey}
            className="inline-flex items-center gap-1 rounded-md border border-sky-500/40 bg-hs-accent-soft px-2.5 py-0.5 text-[11px] font-medium text-hs-accent hover:bg-sky-500/25 transition"
          >
            <span>下一调</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <input
          type="text"
          value={lickInput}
          onChange={(e) => setLickInput(e.target.value)}
          placeholder="例如：1 2 3 5 | b7 6 5 3"
          className="min-w-[220px] flex-1 rounded-hs-control border border-hs-border bg-hs-card px-2.5 py-1 font-mono text-hs-xs text-hs-text focus:border-sky-400 focus:outline-none"
        />
        <div className="inline-flex rounded-hs-control border border-hs-border bg-hs-card p-0.5 text-[10px]">
          {(
            [
              { id: 'all', label: `全部 (${CHROMATIC_PRESET_LICKS.length})` },
              { id: 'blues', label: LICK_CATEGORY_LABELS.blues },
              { id: 'jazz', label: LICK_CATEGORY_LABELS.jazz },
              { id: 'pop', label: LICK_CATEGORY_LABELS.pop },
              { id: 'classical', label: LICK_CATEGORY_LABELS.classical },
            ] as const
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`rounded px-2 py-0.5 font-medium transition ${
                category === cat.id
                  ? 'bg-sky-500/20 text-hs-accent'
                  : 'text-hs-muted hover:text-hs-text'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex max-h-24 flex-wrap items-center gap-1.5 overflow-y-auto">
        {filteredPresetLicks.map((p) => (
          <button
            key={p.id}
            type="button"
            title={p.tip}
            onClick={() => setLickInput(p.text)}
            className={`rounded-hs-control border px-2 py-1 text-[10px] transition ${
              lickInput === p.text
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-hs-border bg-hs-card text-hs-muted hover:text-hs-text'
            }`}
          >
            {p.label}
          </button>
        ))}
        {customLicks.map((c) => (
          <div
            key={c.id}
            className={`inline-flex items-center gap-1 rounded-hs-control border px-2 py-1 text-[10px] transition ${
              lickInput === c.text
                ? 'border-teal-400 bg-teal-500/20 text-teal-200'
                : 'border-hs-border bg-hs-card text-hs-sub'
            }`}
          >
            <button type="button" onClick={() => setLickInput(c.text)}>
              {c.label}
            </button>
            <button
              type="button"
              onClick={() => handleDeleteCustomLick(c.id)}
              className="text-hs-muted hover:text-rose-400"
              title="删除此收藏乐句"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
        <input
          type="text"
          value={saveLabel}
          onChange={(e) => setSaveLabel(e.target.value)}
          placeholder="给当前乐句起名（选填）"
          className="w-40 rounded-hs-control border border-hs-border bg-hs-card px-2 py-0.5 text-hs-2xs text-hs-text focus:border-sky-400 focus:outline-none"
        />
        <button
          type="button"
          onClick={handleSaveCustomLick}
          className="inline-flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-card px-2 py-0.5 text-hs-2xs text-hs-accent hover:border-sky-400"
        >
          <BookmarkPlus className="h-3 w-3" />
          收藏乐句
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto rounded-hs-control border border-hs-border bg-hs-card p-2">
        {lickExercise.notes.map((n) => {
          const isDraw = n.action === 'draw' || n.action === 'slide_draw';
          return (
            <button
              key={`${n.index}-${n.midi}`}
              type="button"
              onClick={() => onPreviewNote(n.midi)}
              className={`flex h-14 w-12 shrink-0 flex-col items-center justify-between rounded-md border px-1 py-1 font-mono transition hover:scale-105 ${
                n.usesSlide
                  ? 'border-teal-500/50 bg-teal-500/15 text-teal-300'
                  : isDraw
                    ? 'border-orange-500/45 bg-orange-500/15 text-orange-300'
                    : 'border-sky-500/45 bg-hs-accent-soft text-hs-accent'
              }`}
              title="点击试听音高"
            >
              <span className="h-3 text-[8px] font-bold text-teal-300">
                {n.usesSlide ? 'Slide' : ''}
              </span>
              <span className="text-xs font-extrabold">{n.noteName}</span>
              <span className="text-[10px] font-bold">
                {n.holeLabel}
                {isDraw ? 'D' : 'B'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-hs-2xs text-hs-muted">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            当前 <strong className="text-hs-accent">{selectedKeyId}</strong> 调 · 共 {lickExercise.totalNotes} 音
          </span>
          <span>推杆率 {lickExercise.slideRatio}%</span>
          <span>
            吹吸反转 <strong className="text-hs-warn-fg">{lickExercise.breathReversals}</strong> 次
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              lickExercise.notes.slice(0, 8).forEach((n, i) => {
                window.setTimeout(() => onPreviewNote(n.midi), i * 240);
              });
            }}
            className="inline-flex items-center gap-1 rounded-hs-control border border-hs-border bg-hs-card px-2 py-0.5 text-hs-2xs text-hs-sub hover:border-sky-400"
          >
            <Volume2 className="h-3 w-3" />
            试听乐句
          </button>
          {onPracticeLick && (
            <>
              <button
                type="button"
                onClick={() => onPracticeLick(lickInput, false, rollOrder)}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-hs-good-soft px-2 py-0.5 text-[11px] font-medium text-hs-good-fg hover:bg-emerald-500/25"
              >
                <Play className="h-3 w-3" />
                用此乐句开练
              </button>
              <button
                type="button"
                onClick={() => onPracticeLick(lickInput, true, rollOrder)}
                className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-hs-warn-soft px-2 py-0.5 text-[11px] font-medium text-hs-warn-fg hover:bg-amber-500/25"
              >
                <Trophy className="h-3 w-3" />
                12调滚练
              </button>
            </>
          )}
          {onSendToFollowAlong && (
            <button
              type="button"
              onClick={() => {
                const notation = exportExerciseToJianpuText(lickExercise.notes, selectedKeyId);
                onSendToFollowAlong({
                  id: `chr-lick-${selectedKeyId}-${Date.now()}`,
                  title: `[乐句移调] ${selectedKeyId}调`,
                  bpm: 96,
                  harmonicaType:
                    harmonicaType === 'chromatic14' || harmonicaType === 'chromatic16'
                      ? harmonicaType
                      : 'chromatic12',
                  key: selectedKeyId as HarmonicaKey,
                  notation,
                });
              }}
              className="inline-flex items-center gap-1 rounded-md border border-teal-500/40 bg-teal-500/15 px-2 py-0.5 text-[11px] font-medium text-teal-300 hover:bg-teal-500/25"
            >
              <Send className="h-3 w-3" />
              送入简谱跟吹
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
