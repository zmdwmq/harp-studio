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
import { Button, Card, CardHeader, Pill, Slider } from './ui';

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
    <Card variant="panel" padding="md">
      <CardHeader
        className="mb-3"
        icon={<Sparkles className="h-4 w-4 text-sky-400" />}
        title={t.presetsTitle}
        actions={
          <>
            <Button
              type="button"
              size="sm"
              variant={bypassed ? 'warning' : 'secondary'}
              onClick={toggleBypass}
              title="一键切换干声 / 效果器处理对比 (A/B Bypass)"
              leftIcon={<Power className="h-3.5 w-3.5" />}
            >
              {bypassed ? '已旁路 (干声)' : 'A/B 对比'}
            </Button>

            {!compact && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                active={showTuner}
                onClick={() => setShowTuner((v) => !v)}
                leftIcon={<Sliders className="h-3.5 w-3.5" />}
              >
                {showTuner ? t.collapseTuner : t.toggleTuner}
              </Button>
            )}
          </>
        }
      />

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
              className={`group relative flex min-h-[38px] cursor-pointer items-center rounded-hs-control border px-2.5 py-1.5 text-left transition duration-hs-fast ${
                active
                  ? 'border-sky-400 bg-hs-accent-soft shadow-hs-glow'
                  : 'border-hs-border bg-white/[0.03] hover:border-hs-border-strong'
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
                  <span className="truncate text-hs-body font-semibold text-hs-text">
                    {displayName}
                  </span>
                  {p.isCustom && (
                    <Pill variant="indigo" size="2xs">
                      {t.customBadge}
                    </Pill>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1 whitespace-nowrap">
                  {p.reverbWet > 0 && (
                    <Pill variant="neutral" size="2xs" mono>
                      {REVERB_SPACE_OPTIONS.find((opt) => opt.id === (p.reverbType ?? 'plate'))
                        ?.shortBadge ?? 'PLATE'}
                    </Pill>
                  )}
                  {(p.delayMs ?? 0) > 0 && (
                    <Pill variant="warning" size="2xs" mono>
                      DLY {p.delayMs}ms
                    </Pill>
                  )}
                  {p.isCustom && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCustomPreset(p.id);
                      }}
                      className="rounded p-1 text-hs-muted opacity-0 group-hover:opacity-100 hover:bg-rose-500/20 hover:text-rose-400 transition duration-hs-fast"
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
        <Card variant="inset" padding="sm" className="mt-3 p-3.5 space-y-3">
          <div className="text-hs-2xs font-semibold uppercase tracking-wider text-sky-400/80">
            1. 滤波与均衡 (Filter &amp; EQ)
          </div>
          <div className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2">
            <Slider
              label={t.sliderLabels.highPass}
              valueText={`${editingParams.highPassHz} Hz`}
              min={40}
              max={200}
              step={5}
              value={editingParams.highPassHz}
              onChange={(v) => updateField('highPassHz', v)}
            />
            <Slider
              label={t.sliderLabels.lowPass}
              valueText={`${(editingParams.lowPassHz / 1000).toFixed(1)} kHz`}
              min={3000}
              max={18000}
              step={500}
              value={editingParams.lowPassHz}
              onChange={(v) => updateField('lowPassHz', v)}
            />
            <Slider
              label={t.sliderLabels.eqLow}
              valueText={`${editingParams.eqLowDb >= 0 ? '+' : ''}${editingParams.eqLowDb.toFixed(1)} dB`}
              min={-6}
              max={6}
              step={0.5}
              value={editingParams.eqLowDb}
              onChange={(v) => updateField('eqLowDb', v)}
            />
            <Slider
              label={t.sliderLabels.eqMid}
              valueText={`${editingParams.eqMidDb >= 0 ? '+' : ''}${editingParams.eqMidDb.toFixed(1)} dB`}
              min={-6}
              max={6}
              step={0.5}
              value={editingParams.eqMidDb}
              onChange={(v) => updateField('eqMidDb', v)}
            />
            <Slider
              label={t.sliderLabels.eqHigh}
              valueText={`${editingParams.eqHighDb >= 0 ? '+' : ''}${editingParams.eqHighDb.toFixed(1)} dB`}
              min={-6}
              max={6}
              step={0.5}
              value={editingParams.eqHighDb}
              onChange={(v) => updateField('eqHighDb', v)}
            />
          </div>
          <div className="border-t border-hs-border pt-2.5 text-hs-2xs font-semibold uppercase tracking-wider text-amber-400/80">
            2. 动态压缩与电子管过载 (Dynamics &amp; Drive)
          </div>
          <div className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2">
            <Slider
              label={t.sliderLabels.compRatio}
              valueText={`${editingParams.compRatio.toFixed(1)}:1`}
              min={1}
              max={8}
              step={0.5}
              value={editingParams.compRatio}
              onChange={(v) => updateField('compRatio', v)}
            />
            <Slider
              label={t.sliderLabels.overdrive}
              valueText={`${Math.round(editingParams.overdriveAmount * 100)}%`}
              min={0}
              max={1}
              step={0.05}
              value={editingParams.overdriveAmount}
              onChange={(v) => updateField('overdriveAmount', v)}
            />
          </div>
          <div className="border-t border-hs-border pt-2.5 text-hs-2xs font-semibold uppercase tracking-wider text-emerald-400/80">
            3. 空间混响与延迟 (Reverb &amp; Delay)
          </div>
          <div className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2">
            <Slider
              label={t.sliderLabels.reverb}
              valueText={`${Math.round(editingParams.reverbWet * 100)}%`}
              min={0}
              max={0.5}
              step={0.02}
              value={editingParams.reverbWet}
              onChange={(v) => updateField('reverbWet', v)}
            />
            <Slider
              label="混响预延迟"
              valueText={`${Math.round(editingParams.preDelayMs ?? 15)}ms`}
              min={0}
              max={60}
              step={2}
              value={editingParams.preDelayMs ?? 15}
              onChange={(v) => updateField('preDelayMs', v)}
            />
            <Slider
              label="延迟回声"
              valueText={`${Math.round(editingParams.delayMs ?? 0)}ms`}
              min={0}
              max={450}
              step={5}
              value={editingParams.delayMs ?? 0}
              onChange={(v) => updateField('delayMs', v)}
            />
            <Slider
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
                <span className="w-20 pt-1 text-hs-xs text-hs-muted">声学空间</span>
                <div className="flex flex-1 flex-wrap gap-1.5">
                  {REVERB_SPACE_OPTIONS.filter((opt) => opt.category === 'acoustic').map((opt) => (
                    <Button
                      key={opt.id}
                      type="button"
                      size="xs"
                      variant="secondary"
                      active={(editingParams.reverbType ?? 'plate') === opt.id}
                      title={opt.description}
                      onClick={() => updateField('reverbType', opt.id)}
                      className="text-hs-xs"
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-start gap-2">
                <span className="w-20 pt-1 text-hs-xs text-hs-muted">经典算法</span>
                <div className="flex flex-1 flex-wrap gap-1.5">
                  {REVERB_SPACE_OPTIONS.filter((opt) => opt.category === 'classic').map((opt) => (
                    <Button
                      key={opt.id}
                      type="button"
                      size="xs"
                      variant="secondary"
                      active={(editingParams.reverbType ?? 'plate') === opt.id}
                      title={opt.description}
                      onClick={() => updateField('reverbType', opt.id)}
                      className="text-hs-xs"
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              </div>

              {onImportCustomIr && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-hs-control border border-hs-border bg-hs-panel px-2.5 py-1.5 text-hs-xs">
                  <span className="truncate text-hs-muted">
                    {customIrInfo
                      ? `已载入 IR：${customIrInfo.name} (${customIrInfo.durationSec.toFixed(2)}s)`
                      : '可导入本地真实房间 / 音箱 .wav 脉冲响应 (≤6s)'}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      variant="success"
                      onClick={onImportCustomIr}
                      leftIcon={<Upload className="h-3 w-3" />}
                    >
                      导入 .wav IR
                    </Button>
                    {customIrInfo && onClearCustomIr && (
                      <Button
                        type="button"
                        size="xs"
                        variant="danger"
                        onClick={onClearCustomIr}
                      >
                        清除
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 保存为专属模版 */}
          <div className="flex flex-wrap items-center gap-2 border-t border-hs-border pt-2.5">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder={t.templatePlaceholder}
              className="flex-1 min-w-[180px] rounded-hs-control border border-hs-border bg-hs-panel px-3 py-1.5 text-hs-sm text-hs-text placeholder:text-hs-muted outline-none focus:border-sky-400"
            />
            <Button
              variant="primary"
              size="md"
              onClick={handleSave}
              disabled={!customName.trim()}
              leftIcon={<Save className="h-3.5 w-3.5" />}
            >
              {t.saveTemplate}
            </Button>
          </div>
        </Card>
      )}
    </Card>
  );
};
