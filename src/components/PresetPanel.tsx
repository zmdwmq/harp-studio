import React from 'react';
import { Sparkles, Sliders, Save, Trash2, Power, Upload } from 'lucide-react';
import {
  BUILTIN_DSP_PRESETS,
  BuiltInPresetId,
  DspPreset,
  DspPresetId,
  REVERB_SPACE_OPTIONS,
} from '../core/dspPresets';
import { I18nDict } from '../core/i18n';

interface PresetPanelProps {
  t: I18nDict;
  compact?: boolean;
  presets: DspPreset[];
  selectedPresetId: DspPresetId;
  editingParams: DspPreset;
  onSelectPreset: (preset: DspPreset) => void;
  onChangeParams: (next: DspPreset) => void;
  onSaveCustomPreset: (name: string) => void;
  onDeleteCustomPreset: (id: DspPresetId) => void;
  customIrInfo?: { name: string; durationSec: number } | null;
  onImportCustomIr?: () => void;
  onClearCustomIr?: () => void;
}

export const PresetPanel: React.FC<PresetPanelProps> = ({
  t,
  compact = false,
  presets,
  selectedPresetId,
  editingParams,
  onSelectPreset,
  onChangeParams,
  onSaveCustomPreset,
  onDeleteCustomPreset,
  customIrInfo = null,
  onImportCustomIr,
  onClearCustomIr,
}) => {
  const [showTuner, setShowTuner] = React.useState(false);
  const [customName, setCustomName] = React.useState('');
  const [bypassed, setBypassed] = React.useState(false);
  const savedParamsRef = React.useRef<DspPreset | null>(null);

  const toggleBypass = () => {
    if (!bypassed) {
      savedParamsRef.current = { ...editingParams };
      setBypassed(true);
      onChangeParams({
        ...BUILTIN_DSP_PRESETS.dry,
        id: editingParams.id,
        name: editingParams.name,
        subtitle: editingParams.subtitle,
        isCustom: editingParams.isCustom,
      });
    } else {
      const restore = savedParamsRef.current;
      setBypassed(false);
      savedParamsRef.current = null;
      if (restore) onChangeParams(restore);
    }
  };

  const updateField = <K extends keyof DspPreset>(key: K, val: DspPreset[K]) => {
    if (bypassed) {
      setBypassed(false);
      savedParamsRef.current = null;
    }
    onChangeParams({ ...editingParams, [key]: val });
  };

  const handleSave = () => {
    const trimmed = customName.trim();
    if (!trimmed) return;
    onSaveCustomPreset(trimmed);
    setCustomName('');
  };

  return (
    <div className="rounded-xl border border-[#283042] bg-[#141821] p-4 shadow-lg">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-sky-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t.presetsTitle}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleBypass}
            title="一键切换干声 / 效果器处理对比 (A/B Bypass)"
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              bypassed
                ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                : 'border-[#283042] bg-[#1b202c] text-slate-300 hover:border-slate-500'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            {bypassed ? '已旁路 (干声)' : 'A/B 对比'}
          </button>

          {!compact && (
            <button
              onClick={() => setShowTuner((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                showTuner
                  ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                  : 'border-[#283042] bg-[#1b202c] text-slate-300 hover:border-slate-500'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              {showTuner ? t.collapseTuner : t.toggleTuner}
            </button>
          )}
        </div>
      </div>

      {/* 预设与自定义模版网格 */}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {presets.map((p) => {
          const active = selectedPresetId === p.id;
          const builtinLoc = !p.isCustom
            ? t.builtinPresets[p.id as BuiltInPresetId]
            : undefined;
          const displayName = builtinLoc?.name ?? p.name;
          const displaySub = builtinLoc?.subtitle ?? p.subtitle;
          return (
            <div
              key={p.id}
              title={displaySub}
              onClick={() => {
                setBypassed(false);
                savedParamsRef.current = null;
                onSelectPreset(p);
              }}
              className={`group relative flex min-h-[38px] cursor-pointer items-center rounded-lg border px-2.5 py-1.5 text-left transition ${
                active
                  ? 'border-sky-400 bg-sky-500/15 shadow-[0_0_12px_rgba(56,189,248,0.2)]'
                  : 'border-white/[0.08] bg-white/[0.03] hover:border-slate-500'
              }`}
            >
              <div className="flex w-full min-w-0 items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full transition ${
                      active
                        ? p.id === 'chicago_blues'
                          ? 'bg-amber-400 shadow-[0_0_8px_#f59e0b]'
                          : 'bg-sky-400 shadow-[0_0_8px_#38bdf8]'
                        : 'bg-slate-700'
                    }`}
                  />
                  <span className="truncate text-[13px] font-semibold text-slate-100">
                    {displayName}
                  </span>
                  {p.isCustom && (
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-indigo-500/20 border border-indigo-400/30 px-1.5 py-0.5 text-[10px] font-medium text-indigo-300">
                      {t.customBadge}
                    </span>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1 whitespace-nowrap">
                  {p.reverbWet > 0 && (
                    <span className="rounded-full border border-[#283042] bg-[#0c0e14] px-1.5 py-0.5 text-[9px] font-mono text-slate-400">
                      {REVERB_SPACE_OPTIONS.find((opt) => opt.id === (p.reverbType ?? 'plate'))
                        ?.shortBadge ?? 'PLATE'}
                    </span>
                  )}
                  {(p.delayMs ?? 0) > 0 && (
                    <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-mono text-amber-300">
                      DLY {p.delayMs}ms
                    </span>
                  )}
                  {p.isCustom && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCustomPreset(p.id);
                      }}
                      className="rounded p-1 text-slate-500 opacity-0 group-hover:opacity-100 hover:bg-rose-500/20 hover:text-rose-400 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 可展开的自定义调音台（高级模式 · 分组效果机架） */}
      {!compact && showTuner && (
        <div className="mt-3 rounded-xl border border-[#283042] bg-[#0c0e14] p-3.5 space-y-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-400/80">
            1. 滤波与均衡 (Filter &amp; EQ)
          </div>
          <div className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2">
            <SliderRow
              label={t.sliderLabels.highPass}
              valueText={`${editingParams.highPassHz} Hz`}
              min={40}
              max={200}
              step={5}
              value={editingParams.highPassHz}
              onChange={(v) => updateField('highPassHz', v)}
            />
            <SliderRow
              label={t.sliderLabels.lowPass}
              valueText={`${(editingParams.lowPassHz / 1000).toFixed(1)} kHz`}
              min={3000}
              max={18000}
              step={500}
              value={editingParams.lowPassHz}
              onChange={(v) => updateField('lowPassHz', v)}
            />
            <SliderRow
              label={t.sliderLabels.eqLow}
              valueText={`${editingParams.eqLowDb >= 0 ? '+' : ''}${editingParams.eqLowDb.toFixed(1)} dB`}
              min={-6}
              max={6}
              step={0.5}
              value={editingParams.eqLowDb}
              onChange={(v) => updateField('eqLowDb', v)}
            />
            <SliderRow
              label={t.sliderLabels.eqMid}
              valueText={`${editingParams.eqMidDb >= 0 ? '+' : ''}${editingParams.eqMidDb.toFixed(1)} dB`}
              min={-6}
              max={6}
              step={0.5}
              value={editingParams.eqMidDb}
              onChange={(v) => updateField('eqMidDb', v)}
            />
            <SliderRow
              label={t.sliderLabels.eqHigh}
              valueText={`${editingParams.eqHighDb >= 0 ? '+' : ''}${editingParams.eqHighDb.toFixed(1)} dB`}
              min={-6}
              max={6}
              step={0.5}
              value={editingParams.eqHighDb}
              onChange={(v) => updateField('eqHighDb', v)}
            />
          </div>
          <div className="border-t border-[#283042] pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400/80">
            2. 动态压缩与电子管过载 (Dynamics &amp; Drive)
          </div>
          <div className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2">
            <SliderRow
              label={t.sliderLabels.compRatio}
              valueText={`${editingParams.compRatio.toFixed(1)}:1`}
              min={1}
              max={8}
              step={0.5}
              value={editingParams.compRatio}
              onChange={(v) => updateField('compRatio', v)}
            />
            <SliderRow
              label={t.sliderLabels.overdrive}
              valueText={`${Math.round(editingParams.overdriveAmount * 100)}%`}
              min={0}
              max={1}
              step={0.05}
              value={editingParams.overdriveAmount}
              onChange={(v) => updateField('overdriveAmount', v)}
            />
          </div>
          <div className="border-t border-[#283042] pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-400/80">
            3. 空间混响与延迟 (Reverb &amp; Delay)
          </div>
          <div className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2">
            <SliderRow
              label={t.sliderLabels.reverb}
              valueText={`${Math.round(editingParams.reverbWet * 100)}%`}
              min={0}
              max={0.5}
              step={0.02}
              value={editingParams.reverbWet}
              onChange={(v) => updateField('reverbWet', v)}
            />
            <SliderRow
              label="混响预延迟"
              valueText={`${Math.round(editingParams.preDelayMs ?? 15)}ms`}
              min={0}
              max={60}
              step={2}
              value={editingParams.preDelayMs ?? 15}
              onChange={(v) => updateField('preDelayMs', v)}
            />
            <SliderRow
              label="延迟回声"
              valueText={`${Math.round(editingParams.delayMs ?? 0)}ms`}
              min={0}
              max={450}
              step={5}
              value={editingParams.delayMs ?? 0}
              onChange={(v) => updateField('delayMs', v)}
            />
            <SliderRow
              label="延迟反馈"
              valueText={`${Math.round((editingParams.delayFeedback ?? 0) * 100)}%`}
              min={0}
              max={0.65}
              step={0.05}
              value={editingParams.delayFeedback ?? 0}
              onChange={(v) => updateField('delayFeedback', v)}
            />
            <div className="space-y-2 sm:col-span-2">
              <div className="flex flex-wrap items-start gap-2">
                <span className="w-20 pt-1 text-[11px] text-slate-400">声学空间</span>
                <div className="flex flex-1 flex-wrap gap-1.5">
                  {REVERB_SPACE_OPTIONS.filter((opt) => opt.category === 'acoustic').map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.description}
                      onClick={() => updateField('reverbType', opt.id)}
                      className={`rounded-md border px-2 py-0.5 text-[11px] transition ${
                        (editingParams.reverbType ?? 'plate') === opt.id
                          ? 'border-sky-400 bg-sky-500/20 text-sky-300 font-semibold'
                          : 'border-[#283042] bg-[#141821] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-start gap-2">
                <span className="w-20 pt-1 text-[11px] text-slate-400">经典算法</span>
                <div className="flex flex-1 flex-wrap gap-1.5">
                  {REVERB_SPACE_OPTIONS.filter((opt) => opt.category === 'classic').map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.description}
                      onClick={() => updateField('reverbType', opt.id)}
                      className={`rounded-md border px-2 py-0.5 text-[11px] transition ${
                        (editingParams.reverbType ?? 'plate') === opt.id
                          ? 'border-sky-400 bg-sky-500/20 text-sky-300 font-semibold'
                          : 'border-[#283042] bg-[#141821] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {onImportCustomIr && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#141821]/80 px-2.5 py-1.5 text-[11px]">
                  <span className="truncate text-slate-400">
                    {customIrInfo
                      ? `已载入 IR：${customIrInfo.name} (${customIrInfo.durationSec.toFixed(2)}s)`
                      : '可导入本地真实房间 / 音箱 .wav 脉冲响应 (≤6s)'}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onImportCustomIr}
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300 hover:bg-emerald-500/25 transition"
                    >
                      <Upload className="h-3 w-3" />
                      导入 .wav IR
                    </button>
                    {customIrInfo && onClearCustomIr && (
                      <button
                        type="button"
                        onClick={onClearCustomIr}
                        className="rounded-md border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 text-[10px] text-rose-300 hover:bg-rose-500/20 transition"
                      >
                        清除
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 保存为专属模版 */}
          <div className="flex flex-wrap items-center gap-2 border-t border-[#283042] pt-2.5">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder={t.templatePlaceholder}
              className="flex-1 min-w-[180px] rounded-lg border border-[#283042] bg-[#141821] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-sky-400"
            />
            <button
              onClick={handleSave}
              disabled={!customName.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-40 transition"
            >
              <Save className="h-3.5 w-3.5" />
              {t.saveTemplate}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const SliderRow: React.FC<{
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}> = ({ label, valueText, min, max, step, value, onChange }) => (
  <div className="flex items-center gap-2">
    <span className="w-20 text-[11px] text-slate-400">{label}</span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="flex-1"
    />
    <span className="w-14 text-right font-mono text-[11px] text-sky-300">{valueText}</span>
  </div>
);
