import React from 'react';
import {
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaKey,
  HarmonicaType,
  getAvailableKeysForHarmonicaType,
} from '../../core/harmonicaMap';
import { I18nDict } from '../../core/i18n';
import { PluginTuningExtension } from '../../core/pluginSystem';

const HARMONICA_TYPE_IDS: HarmonicaType[] = [
  'diatonic10',
  'chromatic12',
  'chromatic14',
  'chromatic16',
  'tremolo24',
];

export interface HeaderHarpPopoverProps {
  t: I18nDict;
  harpType: HarmonicaType;
  harpKey: HarmonicaKey;
  diatonicTuning: DiatonicTuning;
  chromaticTuning: ChromaticTuning;
  pluginTunings: PluginTuningExtension[];
  selectedPluginTuningId: string | null;
  onChangeHarpType: (type: HarmonicaType) => void;
  onChangeHarpKey: (key: HarmonicaKey) => void;
  onChangeDiatonicTuning: (tuning: DiatonicTuning) => void;
  onChangeChromaticTuning: (tuning: ChromaticTuning) => void;
  onSelectPluginTuning?: (id: string | null) => void;
}

export const HeaderHarpPopover: React.FC<HeaderHarpPopoverProps> = ({
  t,
  harpType,
  harpKey,
  diatonicTuning,
  chromaticTuning,
  pluginTunings,
  selectedPluginTuningId,
  onChangeHarpType,
  onChangeHarpKey,
  onChangeDiatonicTuning,
  onChangeChromaticTuning,
  onSelectPluginTuning,
}) => {
  return (
    <div className="hs-titlebar-no-drag hs-fade-in absolute left-0 top-full mt-2 w-72 rounded-hs-modal border border-hs-border bg-hs-panel p-3.5 shadow-hs-modal space-y-2.5 z-50">
      <div className="text-hs-xs font-semibold uppercase tracking-wider text-hs-muted">
        口琴型号与调性配置
      </div>
      <div className="space-y-2 text-hs-sm">
        <label className="block space-y-1">
          <span className="text-hs-xs text-hs-muted">口琴类型</span>
          <select
            value={harpType}
            onChange={(e) => onChangeHarpType(e.target.value as HarmonicaType)}
            className="w-full rounded-hs-control border border-hs-border bg-hs-bg px-2.5 py-1.5 text-hs-sm text-hs-text"
          >
            {HARMONICA_TYPE_IDS.map((id) => (
              <option key={id} value={id}>
                {t.harpTypes[id]}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-hs-xs text-hs-muted">口琴调性</span>
          <select
            value={harpKey}
            onChange={(e) => onChangeHarpKey(e.target.value as HarmonicaKey)}
            className="w-full rounded-hs-control border border-hs-border bg-hs-bg px-2.5 py-1.5 text-hs-sm text-hs-text"
          >
            {getAvailableKeysForHarmonicaType(harpType).map((k) => (
              <option key={k.key} value={k.key}>
                {k.key} 调
              </option>
            ))}
          </select>
        </label>

        {harpType === 'diatonic10' && (
          <label className="block space-y-1">
            <span className="text-hs-xs text-hs-muted">十孔调弦排列</span>
            <select
              value={
                selectedPluginTuningId &&
                pluginTunings.some(
                  (pt) => pt.id === selectedPluginTuningId && pt.targetType === 'diatonic10',
                )
                  ? `plugin:${selectedPluginTuningId}`
                  : diatonicTuning
              }
              onChange={(e) => {
                const v = e.target.value;
                if (v.startsWith('plugin:')) {
                  onSelectPluginTuning?.(v.slice(7));
                } else {
                  onSelectPluginTuning?.(null);
                  onChangeDiatonicTuning(v as DiatonicTuning);
                }
              }}
              className="w-full rounded-hs-control border border-hs-border bg-hs-bg px-2.5 py-1.5 text-hs-sm text-hs-text"
            >
              <option value="richter">Richter (标准)</option>
              <option value="paddy">Paddy Richter</option>
              <option value="country">Country (乡村)</option>
              <option value="melody_maker">Melody Maker (MM)</option>
              <option value="natural_minor">Natural Minor (自然小调)</option>
              {pluginTunings
                .filter((pt) => pt.targetType === 'diatonic10')
                .map((pt) => (
                  <option key={pt.id} value={`plugin:${pt.id}`}>
                    [插件] {pt.name}
                  </option>
                ))}
            </select>
          </label>
        )}

        {(harpType === 'chromatic12' ||
          harpType === 'chromatic14' ||
          harpType === 'chromatic16') && (
          <label className="block space-y-1">
            <span className="text-hs-xs text-hs-muted">半音阶调弦</span>
            <select
              value={
                selectedPluginTuningId &&
                pluginTunings.some(
                  (pt) => pt.id === selectedPluginTuningId && pt.targetType === harpType,
                )
                  ? `plugin:${selectedPluginTuningId}`
                  : chromaticTuning
              }
              onChange={(e) => {
                const v = e.target.value;
                if (v.startsWith('plugin:')) {
                  onSelectPluginTuning?.(v.slice(7));
                } else {
                  onSelectPluginTuning?.(null);
                  onChangeChromaticTuning(v as ChromaticTuning);
                }
              }}
              className="w-full rounded-hs-control border border-hs-border bg-hs-bg px-2.5 py-1.5 text-hs-sm text-hs-text"
            >
              <option value="solo">Solo (标准)</option>
              <option value="c6">C6 (爵士六和弦)</option>
              {pluginTunings
                .filter((pt) => pt.targetType === harpType)
                .map((pt) => (
                  <option key={pt.id} value={`plugin:${pt.id}`}>
                    [插件] {pt.name}
                  </option>
                ))}
            </select>
          </label>
        )}
      </div>
    </div>
  );
};
