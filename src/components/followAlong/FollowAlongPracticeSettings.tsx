import React from 'react';
import { Camera, Download, Edit3, Upload } from 'lucide-react';
import {
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
} from '../../core/harmonicaMap';
import { serializePluginToJson } from '../../core/pluginSystem';
import { TabNoteEvent, findBestTransposeForTab } from '../../core/tabParser';

interface FollowAlongPracticeSettingsProps {
  isPracticing: boolean;
  isCountingIn: boolean;
  onTriggerImport: () => void;
  onOpenImageImport: () => void;
  showCustomEditor: boolean;
  onToggleCustomEditor: () => void;
  parsedNotes: TabNoteEvent[];
  songTitle: string;
  bpm: number;
  onChangeBpm: (bpm: number) => void;
  harmonicaType: HarmonicaType;
  harpKey: HarmonicaKey;
  diatonicTuning: DiatonicTuning;
  chromaticTuning: ChromaticTuning;
  customHolesC?: HarmonicaHole[];
  songKey: HarmonicaKey;
  notationText: string;
  transposeSemis: number;
  onChangeTransposeSemis: React.Dispatch<React.SetStateAction<number>>;
  speedRate: 0.5 | 0.75 | 1 | 1.25;
  onChangeSpeedRate: (rate: 0.5 | 0.75 | 1 | 1.25) => void;
  layoutView: 'strip' | 'multiline';
  onToggleLayoutView: () => void;
  loopRange: { startIdx: number; endIdx: number } | null;
  loopEnabled: boolean;
  onToggleOrClearLoop: () => void;
  onSelectMeasureRange: (startMeasure: number, endMeasure: number) => void;
  waitForNote: boolean;
  onChangeWaitForNote: (v: boolean) => void;
  autoRampBpm: boolean;
  onChangeAutoRampBpm: (v: boolean) => void;
  auditionOnClick: boolean;
  onChangeAuditionOnClick: (v: boolean) => void;
  pedalShortcutsEnabled: boolean;
  onChangePedalShortcutsEnabled: (v: boolean) => void;
  guideSynthEnabled: boolean;
  onChangeGuideSynthEnabled: (v: boolean) => void;
  chordAccompEnabled: boolean;
  onChangeChordAccompEnabled: (v: boolean) => void;
  hasBackingTrack: boolean;
  syncBacking: boolean;
  onChangeSyncBacking: (v: boolean) => void;
  backingOffsetSec: number;
  onChangeBackingOffsetSec: (v: number) => void;
  backingTimeSec: number;
  useCountIn: boolean;
  onChangeUseCountIn: (v: boolean) => void;
  onStatusMessage: (msg: string) => void;
}

export const FollowAlongPracticeSettings: React.FC<FollowAlongPracticeSettingsProps> = ({
  isPracticing,
  isCountingIn,
  onTriggerImport,
  onOpenImageImport,
  showCustomEditor,
  onToggleCustomEditor,
  parsedNotes,
  songTitle,
  bpm,
  onChangeBpm,
  harmonicaType,
  harpKey,
  diatonicTuning,
  chromaticTuning,
  customHolesC,
  songKey,
  notationText,
  transposeSemis,
  onChangeTransposeSemis,
  speedRate,
  onChangeSpeedRate,
  layoutView,
  onToggleLayoutView,
  loopRange,
  loopEnabled,
  onToggleOrClearLoop,
  onSelectMeasureRange,
  waitForNote,
  onChangeWaitForNote,
  autoRampBpm,
  onChangeAutoRampBpm,
  auditionOnClick,
  onChangeAuditionOnClick,
  pedalShortcutsEnabled,
  onChangePedalShortcutsEnabled,
  guideSynthEnabled,
  onChangeGuideSynthEnabled,
  chordAccompEnabled,
  onChangeChordAccompEnabled,
  hasBackingTrack,
  syncBacking,
  onChangeSyncBacking,
  backingOffsetSec,
  onChangeBackingOffsetSec,
  backingTimeSec,
  useCountIn,
  onChangeUseCountIn,
  onStatusMessage,
}) => {
  const locked = isPracticing || isCountingIn;
  const measureCount = React.useMemo(() => {
    if (parsedNotes.length === 0) return 0;
    let maxM = 0;
    for (const n of parsedNotes) {
      if (n.measureIndex > maxM) maxM = n.measureIndex;
    }
    return maxM + 1;
  }, [parsedNotes]);
  const [barStart, setBarStart] = React.useState(0);
  const [barEnd, setBarEnd] = React.useState(0);

  React.useEffect(() => {
    if (loopRange && parsedNotes[loopRange.startIdx] && parsedNotes[loopRange.endIdx]) {
      setBarStart(parsedNotes[loopRange.startIdx].measureIndex);
      setBarEnd(parsedNotes[loopRange.endIdx].measureIndex);
    } else {
      setBarStart(0);
      setBarEnd(Math.max(0, Math.min(3, measureCount - 1)));
    }
  }, [loopRange, measureCount, parsedNotes]);

  return (
    <div className="hs-fade-in mb-2.5 space-y-2 rounded-xl border border-[#283042] bg-[#0c0e14]/80 px-3 py-2 text-[11px]">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.05] pb-2">
        <button
          type="button"
          disabled={locked}
          onClick={onTriggerImport}
          title="导入本地简谱 (.txt / .json / .mid)"
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50 transition"
        >
          <Upload className="h-3 w-3" />
          <span>导入简谱</span>
        </button>

        <button
          type="button"
          disabled={locked}
          onClick={onOpenImageImport}
          title="从本地图片 / Ctrl+V 截图识别简谱"
          className="inline-flex items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/15 px-2 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/25 disabled:opacity-50 transition"
        >
          <Camera className="h-3 w-3" />
          <span>图片识谱</span>
        </button>

        <button
          type="button"
          disabled={locked}
          onClick={onToggleCustomEditor}
          title="编辑自定义简谱"
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] transition disabled:opacity-50 ${
            showCustomEditor
              ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
              : 'border-[#283042] bg-[#141821] text-slate-300 hover:text-sky-300'
          }`}
        >
          <Edit3 className="h-3 w-3" />
          <span>编谱</span>
        </button>

        <button
          type="button"
          disabled={parsedNotes.length === 0}
          onClick={() => {
            const json = serializePluginToJson({
              id: `community.jianpu-${Date.now()}`,
              name: `${songTitle}（简谱曲谱包）`,
              version: '1.0.0',
              author: 'HarpStudio User',
              description: `导出的动态简谱练习曲：${songTitle}`,
              tabs: [
                {
                  id: `tab_${Date.now()}`,
                  title: songTitle,
                  bpm,
                  harmonicaType,
                  key: songKey,
                  notation: notationText,
                },
              ],
            });
            const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${songTitle.replace(/[^\w\u4e00-\u9fa5-]+/g, '_')}.harp-plugin.json`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 5000);
            onStatusMessage(`已导出简谱插件包：${songTitle}.harp-plugin.json`);
          }}
          title="将当前简谱导出为 .harp-plugin.json 曲谱包分享"
          className="inline-flex items-center gap-1 rounded-lg border border-[#283042] bg-[#141821] px-2 py-1 text-[11px] text-slate-300 hover:border-sky-400 hover:text-sky-300 disabled:opacity-40 transition"
        >
          <Download className="h-3 w-3" />
          <span>分享</span>
        </button>

        <div className="flex items-center gap-0.5 rounded-lg border border-[#283042] bg-[#141821] px-1.5 py-0.5 text-[11px]">
          <button
            type="button"
            disabled={locked}
            onClick={() => onChangeTransposeSemis((s) => Math.max(-24, s - 12))}
            title="整体降八度 (-12 半音)"
            className="rounded px-1 py-0.5 text-slate-400 hover:text-sky-300 disabled:opacity-40"
          >
            -8va
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => onChangeTransposeSemis((s) => Math.max(-24, s - 1))}
            title="降 1 个半音"
            className="rounded px-1 py-0.5 text-slate-400 hover:text-sky-300 disabled:opacity-40"
          >
            -1
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => onChangeTransposeSemis(0)}
            title="恢复原调 (0 半音)"
            className={`rounded px-1.5 py-0.5 font-mono ${
              transposeSemis === 0 ? 'text-slate-300' : 'font-bold text-amber-300'
            }`}
          >
            {transposeSemis === 0
              ? '原调'
              : `${transposeSemis > 0 ? '+' : ''}${transposeSemis}`}
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => onChangeTransposeSemis((s) => Math.min(24, s + 1))}
            title="升 1 个半音"
            className="rounded px-1 py-0.5 text-slate-400 hover:text-sky-300 disabled:opacity-40"
          >
            +1
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => onChangeTransposeSemis((s) => Math.min(24, s + 12))}
            title="整体升八度 (+12 半音)"
            className="rounded px-1 py-0.5 text-slate-400 hover:text-sky-300 disabled:opacity-40"
          >
            +8va
          </button>
          <button
            type="button"
            disabled={locked || parsedNotes.length === 0}
            onClick={() => {
              const best = findBestTransposeForTab(
                notationText,
                harmonicaType,
                harpKey,
                diatonicTuning,
                chromaticTuning,
                customHolesC,
                songKey
              );
              onChangeTransposeSemis(best.semitones);
              onStatusMessage(
                best.missingCount === 0
                  ? `已自动适配至 ${best.semitones >= 0 ? '+' : ''}${best.semitones} 半音（全曲可吹，无缺音）`
                  : `已适配至 ${best.semitones >= 0 ? '+' : ''}${best.semitones} 半音（仍缺 ${best.missingCount} 音）`
              );
            }}
            title="自动寻找当前口琴缺音最少的最佳调高/八度"
            className={`ml-0.5 rounded px-1.5 py-0.5 font-medium transition disabled:opacity-40 ${
              parsedNotes.some((n) => !n.mapped)
                ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                : 'text-emerald-300/90 hover:bg-emerald-500/15'
            }`}
          >
            适配
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1 rounded border border-[#283042] bg-[#141821] px-2 py-0.5 font-mono">
          <span className="text-slate-400">BPM</span>
          <input
            type="number"
            min={40}
            max={180}
            disabled={locked}
            value={bpm}
            onChange={(e) => onChangeBpm(Math.max(40, Math.min(180, Number(e.target.value) || 80)))}
            className="w-10 bg-transparent text-center text-sky-300 outline-none"
          />
        </div>

        <select
          disabled={locked}
          value={speedRate}
          onChange={(e) => onChangeSpeedRate(Number(e.target.value) as 0.5 | 0.75 | 1 | 1.25)}
          title="跟吹倍速（慢速攻克难点）"
          className="rounded border border-[#283042] bg-[#141821] px-2 py-0.5 text-slate-200 disabled:opacity-50"
        >
          <option value={0.5}>0.5x 慢练</option>
          <option value={0.75}>0.75x 慢速</option>
          <option value={1}>1.0x 原速</option>
          <option value={1.25}>1.25x 进阶</option>
        </select>

        <button
          type="button"
          onClick={onToggleLayoutView}
          title="切换单行滚动或每4小节多行谱面视图"
          className={`rounded border px-2 py-0.5 font-medium transition ${
            layoutView === 'multiline'
              ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
              : 'border-[#283042] bg-[#141821] text-slate-300 hover:border-sky-400'
          }`}
        >
          {layoutView === 'multiline' ? '多行谱面' : '单行滚动'}
        </button>

        {measureCount > 1 && (
          <div
            className="flex items-center gap-1 rounded border border-[#283042] bg-[#141821] px-1.5 py-0.5 text-[10px] text-slate-300"
            title="按小节区间框选 A-B 循环（也可直接点击下方谱面中的 M1/M2 小节号）"
          >
            <span className="text-slate-400">小节</span>
            <select
              disabled={locked}
              value={barStart}
              onChange={(e) => {
                const s = Number(e.target.value);
                const endVal = Math.max(s, barEnd);
                setBarStart(s);
                setBarEnd(endVal);
                onSelectMeasureRange(s, endVal);
              }}
              className="bg-transparent font-mono text-amber-300 outline-none disabled:opacity-50"
            >
              {Array.from({ length: measureCount }, (_, i) => (
                <option key={i} value={i} className="bg-[#141821]">
                  M{i + 1}
                </option>
              ))}
            </select>
            <span className="text-slate-500">~</span>
            <select
              disabled={locked}
              value={barEnd}
              onChange={(e) => {
                const endVal = Number(e.target.value);
                const s = Math.min(barStart, endVal);
                setBarStart(s);
                setBarEnd(endVal);
                onSelectMeasureRange(s, endVal);
              }}
              className="bg-transparent font-mono text-amber-300 outline-none disabled:opacity-50"
            >
              {Array.from({ length: measureCount }, (_, i) => (
                <option key={i} value={i} className="bg-[#141821]">
                  M{i + 1}
                </option>
              ))}
            </select>
          </div>
        )}

        {loopRange && (
          <>
            <button
              type="button"
              disabled={locked}
              onClick={onToggleOrClearLoop}
              title="切换/清除 A-B 片段循环（点击音符卡片或小节号可框选区间）"
              className={`rounded border px-2 py-0.5 font-semibold transition disabled:opacity-50 ${
                loopEnabled
                  ? 'border-amber-500/50 bg-amber-500/20 text-amber-300'
                  : 'border-[#283042] bg-[#141821] text-slate-300 hover:border-amber-400'
              }`}
            >
              {loopEnabled
                ? `A-B循环中 (${loopRange.startIdx + 1}-${loopRange.endIdx + 1})`
                : `开启循环 (${loopRange.startIdx + 1}-${loopRange.endIdx + 1})`}
            </button>
            {loopEnabled && !waitForNote && (
              <label
                className="flex items-center gap-1 text-amber-300 cursor-pointer"
                title="A-B 循环连续 2 遍达到 90 分时自动提速 +5 BPM"
              >
                <input
                  type="checkbox"
                  checked={autoRampBpm}
                  disabled={locked}
                  onChange={(e) => onChangeAutoRampBpm(e.target.checked)}
                  className="rounded"
                />
                自动提速
              </label>
            )}
          </>
        )}

        <label
          className="flex items-center gap-1 text-slate-300 cursor-pointer"
          title="新手慢练模式：只有吹出当前目标音后才自动跳到下一个音符"
        >
          <input
            type="checkbox"
            checked={waitForNote}
            disabled={locked}
            onChange={(e) => onChangeWaitForNote(e.target.checked)}
            className="rounded"
          />
          卡点等音
        </label>

        <label className="flex items-center gap-1 text-slate-300 cursor-pointer" title="非练习时点击音符卡片直接试听该音高">
          <input
            type="checkbox"
            checked={auditionOnClick}
            onChange={(e) => onChangeAuditionOnClick(e.target.checked)}
            className="rounded"
          />
          点音试听
        </label>

        <label
          className="flex items-center gap-1 text-slate-300 cursor-pointer"
          title="双手持琴快捷键 & 蓝牙翻页踏板：Space 启停 · R / PageDown 重练 · PageUp / ← / → 切歌"
        >
          <input
            type="checkbox"
            checked={pedalShortcutsEnabled}
            onChange={(e) => onChangePedalShortcutsEnabled(e.target.checked)}
            className="rounded"
          />
          踏板/快捷键
        </label>

        <label className="flex items-center gap-1 text-slate-300 cursor-pointer" title="开启后按简谱音高合成柔和旋律引导音">
          <input
            type="checkbox"
            checked={guideSynthEnabled}
            onChange={(e) => onChangeGuideSynthEnabled(e.target.checked)}
            className="rounded"
          />
          示范音
        </label>

        {parsedNotes.some((n) => Boolean(n.chord)) && (
          <label className="flex items-center gap-1 text-emerald-300 cursor-pointer" title="自动为简谱中的 [C] / [Am] 和弦记号合成柔和伴奏">
            <input
              type="checkbox"
              checked={chordAccompEnabled}
              onChange={(e) => onChangeChordAccompEnabled(e.target.checked)}
              className="rounded"
            />
            和弦伴奏
          </label>
        )}

        {hasBackingTrack && (
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="flex items-center gap-1 text-slate-300 cursor-pointer" title="与已导入的伴奏音轨同步播放与走谱">
              <input
                type="checkbox"
                checked={syncBacking}
                disabled={locked}
                onChange={(e) => onChangeSyncBacking(e.target.checked)}
                className="rounded"
              />
              伴奏同步
            </label>
            {syncBacking && (
              <div className="flex items-center gap-1 rounded border border-[#283042] bg-[#141821] px-1.5 py-0.5 font-mono text-[10px]">
                <span className="text-slate-400">前奏</span>
                <input
                  type="number"
                  step={0.1}
                  min={-10}
                  max={60}
                  disabled={locked}
                  value={backingOffsetSec}
                  onChange={(e) =>
                    onChangeBackingOffsetSec(
                      Math.max(-10, Math.min(60, Number(e.target.value) || 0))
                    )
                  }
                  title="伴奏前奏偏移秒数（例如伴奏前 3.2 秒是前奏，填入 3.2 即可在第 3.2 秒进入简谱第 1 拍）"
                  className="w-11 bg-transparent text-center text-emerald-300 outline-none"
                />
                <span className="text-slate-500">s</span>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => onChangeBackingOffsetSec(Number(backingTimeSec.toFixed(1)))}
                  title="将当前伴奏播放位置设为简谱第 1 拍起点"
                  className="rounded bg-emerald-500/15 px-1 py-0.5 text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
                >
                  对齐
                </button>
              </div>
            )}
          </div>
        )}

        <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={useCountIn}
            disabled={locked}
            onChange={(e) => onChangeUseCountIn(e.target.checked)}
            className="rounded"
          />
          预备拍
        </label>
      </div>
    </div>
  );
};
