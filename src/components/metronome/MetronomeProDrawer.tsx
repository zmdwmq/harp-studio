import React from 'react';
import { Activity, Eye, Link2, Plus, Send, Sparkles } from 'lucide-react';
import {
  MetronomeGroovePattern,
  MetronomePolyrhythm,
  MetronomeSubdivision,
  MetronomeTrainerConfig,
} from '../../audio/AudioEngine';
import {
  MetronomeSectionItem,
  PRACTICE_ROUTINES,
  PracticeRoutinePreset,
} from '../../core/metronomePresets';
import { MetronomeSectionMapEditor } from './MetronomeSectionMapEditor';

export interface MetronomeProDrawerProps {
  bpm: number;
  beatsPerBar: number;
  subdivision: MetronomeSubdivision;
  pan: number;
  todayBars: number;
  enabled: boolean;
  gapPlayBars: number;
  gapMuteBars: number;
  randomDropRate: number;
  swingRatio: number;
  subVolumeRatio: number;
  trainer: MetronomeTrainerConfig;
  groovePattern: MetronomeGroovePattern;
  polyrhythm: MetronomePolyrhythm;
  activeGrooveMask: number[] | null;
  currentStep16: number;
  rhythmCoachEnabled: boolean;
  followBackingPlay: boolean;
  abLockEnabled: boolean;
  beat1OffsetMs: number;
  sectionMapEnabled: boolean;
  sectionMap: MetronomeSectionItem[];
  activeSectionIndex?: number;
  hasBackingTrack: boolean;
  blues12Bar: boolean;
  visualPendulum: boolean;
  goalMinutes: number;
  countInEnabled: boolean;
  tempoRate: number;
  onSetBackbeat24: () => void;
  onSaveCustomPreset?: (name: string) => void;
  onApplyRoutine?: (routine: PracticeRoutinePreset) => void;
  onResetPrefs: () => void;
  onChangeGroovePattern: (groove: MetronomeGroovePattern) => void;
  onChangeCustomGrooveMask: (mask: number[]) => void;
  onChangePolyrhythm: (poly: MetronomePolyrhythm) => void;
  onChangeSwingRatio: (ratio: number) => void;
  onChangeSubVolumeRatio: (ratio: number) => void;
  onToggleBlues12Bar: () => void;
  onChangeGapConfig: (playBars: number, muteBars: number) => void;
  onChangeRandomDropRate: (rate: number) => void;
  onChangeTrainer: (trainer: Partial<MetronomeTrainerConfig>) => void;
  onChangeGoalMinutes: (minutes: number) => void;
  onToggleSectionMap: () => void;
  onChangeSectionMap: (sections: MetronomeSectionItem[]) => void;
  onToggleRhythmCoach: () => void;
  onToggleVisualPendulum: () => void;
  onToggleCountIn: () => void;
  onDetectBackingBpm: () => void;
  onToggleFollowBackingPlay: () => void;
  onToggleAbLock: () => void;
  onChangeBeat1OffsetMs: (ms: number) => void;
  onNudgeMs: (deltaMs: number) => void;
  onSyncTempoRate: () => void;
  onBroadcastTempoSync: () => void;
  onChangePan: (pan: number) => void;
}

export const MetronomeProDrawer: React.FC<MetronomeProDrawerProps> = ({
  bpm,
  beatsPerBar,
  subdivision,
  pan,
  todayBars,
  enabled,
  gapPlayBars,
  gapMuteBars,
  randomDropRate,
  swingRatio,
  subVolumeRatio,
  trainer,
  groovePattern,
  polyrhythm,
  activeGrooveMask,
  currentStep16,
  rhythmCoachEnabled,
  followBackingPlay,
  abLockEnabled,
  beat1OffsetMs,
  sectionMapEnabled,
  sectionMap,
  activeSectionIndex,
  hasBackingTrack,
  blues12Bar,
  visualPendulum,
  goalMinutes,
  countInEnabled,
  tempoRate,
  onSetBackbeat24,
  onSaveCustomPreset,
  onApplyRoutine,
  onResetPrefs,
  onChangeGroovePattern,
  onChangeCustomGrooveMask,
  onChangePolyrhythm,
  onChangeSwingRatio,
  onChangeSubVolumeRatio,
  onToggleBlues12Bar,
  onChangeGapConfig,
  onChangeRandomDropRate,
  onChangeTrainer,
  onChangeGoalMinutes,
  onToggleSectionMap,
  onChangeSectionMap,
  onToggleRhythmCoach,
  onToggleVisualPendulum,
  onToggleCountIn,
  onDetectBackingBpm,
  onToggleFollowBackingPlay,
  onToggleAbLock,
  onChangeBeat1OffsetMs,
  onNudgeMs,
  onSyncTempoRate,
  onBroadcastTempoSync,
  onChangePan,
}) => {
  const [drawerTab, setDrawerTab] = React.useState<'groove' | 'trainer' | 'sync'>('groove');
  const [savingPreset, setSavingPreset] = React.useState(false);
  const [presetNameDraft, setPresetNameDraft] = React.useState('');

  return (
    <div className="hs-fade-in space-y-2 rounded-lg border border-[#283042] bg-[#0b0e15]/95 px-3 py-2 text-[11px]">
      {/* 分区导航标签 */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-1.5">
        <div className="flex items-center gap-1.5">
          {(
            [
              {
                id: 'groove',
                label: '律动与音型',
                active: groovePattern !== 'none' || polyrhythm !== 'off' || blues12Bar,
              },
              {
                id: 'trainer',
                label: '稳拍与编排',
                active:
                  (gapPlayBars > 0 && gapMuteBars > 0) ||
                  randomDropRate > 0 ||
                  trainer.enabled ||
                  sectionMapEnabled ||
                  goalMinutes > 0,
              },
              {
                id: 'sync',
                label: '伴奏与教练',
                active: rhythmCoachEnabled || followBackingPlay || abLockEnabled || visualPendulum,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDrawerTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                drawerTab === tab.id
                  ? 'border border-sky-400/50 bg-sky-500/15 text-sky-200'
                  : 'border border-transparent bg-[#141821] text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              {tab.active && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {todayBars > 0 && (
            <span className="rounded bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-slate-400">
              今日累计 {todayBars} 小节
            </span>
          )}
          {onSaveCustomPreset &&
            (savingPreset ? (
              <div className="flex items-center gap-1 rounded-md border border-amber-500/40 bg-[#141821] px-2 py-0.5">
                <input
                  type="text"
                  placeholder="预设名..."
                  value={presetNameDraft}
                  onChange={(e) => setPresetNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && presetNameDraft.trim()) {
                      onSaveCustomPreset(presetNameDraft);
                      setPresetNameDraft('');
                      setSavingPreset(false);
                    }
                    if (e.key === 'Escape') setSavingPreset(false);
                  }}
                  autoFocus
                  className="w-24 bg-transparent text-amber-200 outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (presetNameDraft.trim()) {
                      onSaveCustomPreset(presetNameDraft);
                      setPresetNameDraft('');
                    }
                    setSavingPreset(false);
                  }}
                  className="font-semibold text-amber-300 hover:text-amber-200"
                >
                  保存
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSavingPreset(true)}
                className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-amber-300 hover:bg-amber-500/20"
              >
                <Plus className="h-3 w-3" />
                <span>存为个人预设</span>
              </button>
            ))}
          <button
            type="button"
            onClick={onResetPrefs}
            title="恢复节拍器默认设置"
            className="rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5 text-[10px] text-slate-400 hover:border-rose-400/50 hover:text-rose-300"
          >
            重置
          </button>
        </div>
      </div>

      {drawerTab === 'groove' && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {beatsPerBar === 4 && (
              <button
                type="button"
                onClick={onSetBackbeat24}
                title="把重音放到 2、4 拍，配合架子鼓音色练布鲁斯/爵士反拍律动"
                className="rounded-md border border-orange-500/40 bg-orange-500/10 px-2 py-0.5 font-medium text-orange-300 hover:bg-orange-500/20"
              >
                2/4 反拍重音
              </button>
            )}

            <div className="flex items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
              <span className="text-slate-400">切分/步进:</span>
              <select
                value={groovePattern}
                onChange={(e) => onChangeGroovePattern(e.target.value as MetronomeGroovePattern)}
                className="bg-transparent text-amber-300 outline-none"
              >
                <option value="none" className="bg-[#141821]">标准等分</option>
                <option value="train_beat" className="bg-[#141821]">火车节奏 (Train)</option>
                <option value="bo_diddley" className="bg-[#141821]">Bo Diddley 切分</option>
                <option value="clave_3_2" className="bg-[#141821]">3-2 Son Clave</option>
                <option value="bossa_nova" className="bg-[#141821]">Bossa Nova</option>
                <option value="custom" className="bg-[#141821]">自定义 16 步</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
              <span className="text-slate-400">复合节奏:</span>
              <select
                value={polyrhythm}
                onChange={(e) => onChangePolyrhythm(e.target.value as MetronomePolyrhythm)}
                className="bg-transparent text-cyan-300 outline-none"
              >
                <option value="off" className="bg-[#141821]">关闭</option>
                <option value="3:2" className="bg-[#141821]">3 对 2</option>
                <option value="4:3" className="bg-[#141821]">4 对 3</option>
              </select>
            </div>

            {subdivision === 'swing' && groovePattern === 'none' && (
              <div className="flex items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
                <span className="text-slate-400">Swing 摇摆度:</span>
                <input
                  type="range"
                  min={0.5}
                  max={0.75}
                  step={0.01}
                  value={swingRatio}
                  onChange={(e) => onChangeSwingRatio(Number(e.target.value))}
                  className="w-16"
                />
                <span className="w-9 font-mono text-amber-300">{Math.round(swingRatio * 100)}%</span>
              </div>
            )}

            {subdivision !== 'quarter' && groovePattern === 'none' && (
              <div className="flex items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
                <span className="text-slate-400">细分音量:</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={subVolumeRatio}
                  onChange={(e) => onChangeSubVolumeRatio(Number(e.target.value))}
                  className="w-14"
                />
                <span className="w-8 font-mono text-cyan-300">{Math.round(subVolumeRatio * 100)}%</span>
              </div>
            )}

            <label className="inline-flex items-center gap-1 text-violet-300 cursor-pointer">
              <input
                type="checkbox"
                checked={blues12Bar}
                onChange={onToggleBlues12Bar}
                className="rounded"
              />
              12小节Blues进行
            </label>
          </div>

          {activeGrooveMask && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-white/[0.06] bg-[#141821]/80 px-2.5 py-1.5">
              <span className="mr-1 text-[10px] font-semibold text-slate-400">
                16 步格{groovePattern === 'custom' ? ' (点击编辑)' : ' (点击切换自定义)'}:
              </span>
              {activeGrooveMask.map((lvl, stepIdx) => {
                const isPlayingStep = currentStep16 === stepIdx;
                const groupGap = stepIdx > 0 && stepIdx % 4 === 0 ? 'ml-1.5' : '';
                return (
                  <button
                    key={stepIdx}
                    type="button"
                    onClick={() => {
                      const nextMask = [...activeGrooveMask];
                      nextMask[stepIdx] = (lvl + 1) % 3;
                      onChangeCustomGrooveMask(nextMask);
                    }}
                    title={`第 ${stepIdx + 1} 步：${lvl === 2 ? '强拍' : lvl === 1 ? '普通' : '休止'}（点击切换）`}
                    className={`h-5 w-4 rounded text-[9px] font-mono font-bold transition ${groupGap} ${
                      isPlayingStep ? 'ring-2 ring-white scale-110 ' : ''
                    }${
                      lvl === 2
                        ? 'bg-orange-500/80 text-white'
                        : lvl === 1
                          ? 'bg-sky-500/60 text-sky-100'
                          : 'border border-[#283042] bg-[#0b0e15] text-slate-600'
                    }`}
                  >
                    {stepIdx % 4 === 0 ? Math.floor(stepIdx / 4) + 1 : '·'}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {drawerTab === 'trainer' && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
              <span className="text-slate-400">静音稳拍:</span>
              <select
                value={`${gapPlayBars}:${gapMuteBars}`}
                onChange={(e) => {
                  const [p, m] = e.target.value.split(':').map(Number);
                  onChangeGapConfig(p || 0, m || 0);
                }}
                className="bg-transparent text-amber-300 outline-none"
              >
                <option value="0:0" className="bg-[#141821]">关闭</option>
                <option value="3:1" className="bg-[#141821]">响3停1小节</option>
                <option value="2:1" className="bg-[#141821]">响2停1小节</option>
                <option value="2:2" className="bg-[#141821]">响2停2小节</option>
                <option value="1:1" className="bg-[#141821]">响1停1小节</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
              <span className="text-slate-400">随机掉拍:</span>
              <select
                value={randomDropRate}
                onChange={(e) => onChangeRandomDropRate(Number(e.target.value))}
                className="bg-transparent text-amber-300 outline-none"
              >
                <option value={0} className="bg-[#141821]">关闭</option>
                <option value={0.15} className="bg-[#141821]">轻度 (15%)</option>
                <option value={0.3} className="bg-[#141821]">中度 (30%)</option>
                <option value={0.45} className="bg-[#141821]">高阶 (45%)</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
              <label className="inline-flex items-center gap-1 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={trainer.enabled}
                  onChange={(e) => onChangeTrainer({ enabled: e.target.checked })}
                  className="rounded"
                />
                阶梯提速
              </label>
              <select
                value={trainer.mode ?? 'up'}
                onChange={(e) => onChangeTrainer({ mode: e.target.value as 'up' | 'pyramid' })}
                className="bg-transparent text-amber-300 outline-none"
              >
                <option value="up" className="bg-[#141821]">单向升</option>
                <option value="pyramid" className="bg-[#141821]">金字塔往返</option>
              </select>
              <span className="text-slate-500">每</span>
              <input
                type="number"
                min={1}
                max={16}
                value={trainer.everyBars}
                onChange={(e) =>
                  onChangeTrainer({ everyBars: Math.max(1, Math.min(16, Number(e.target.value) || 4)) })
                }
                className="w-8 bg-transparent text-center font-mono text-sky-300 outline-none"
              />
              <span className="text-slate-500">小节 ±</span>
              <input
                type="number"
                min={1}
                max={20}
                value={trainer.stepBpm}
                onChange={(e) =>
                  onChangeTrainer({ stepBpm: Math.max(1, Math.min(20, Number(e.target.value) || 5)) })
                }
                className="w-8 bg-transparent text-center font-mono text-sky-300 outline-none"
              />
              <span className="text-slate-500">至</span>
              <input
                type="number"
                min={40}
                max={220}
                value={trainer.targetBpm}
                onChange={(e) =>
                  onChangeTrainer({
                    targetBpm: Math.max(40, Math.min(220, Number(e.target.value) || 140)),
                  })
                }
                className="w-10 bg-transparent text-center font-mono text-emerald-300 outline-none"
              />
              <span className="text-slate-500">BPM</span>
            </div>

            {onApplyRoutine && (
              <div className="flex items-center gap-1.5 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
                <span className="text-slate-400">训练编排:</span>
                <select
                  value=""
                  onChange={(e) => {
                    const found = PRACTICE_ROUTINES.find((r) => r.id === e.target.value);
                    if (found) onApplyRoutine(found);
                  }}
                  className="bg-transparent text-emerald-300 outline-none"
                >
                  <option value="" disabled className="bg-[#141821]">一键套用...</option>
                  {PRACTICE_ROUTINES.map((r) => (
                    <option key={r.id} value={r.id} className="bg-[#141821]">{r.name}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-1 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
              <span className="text-slate-400">计时提醒:</span>
              <select
                value={goalMinutes}
                onChange={(e) => onChangeGoalMinutes(Number(e.target.value))}
                className="bg-transparent text-emerald-300 outline-none"
              >
                <option value={0} className="bg-[#141821]">不限</option>
                <option value={3} className="bg-[#141821]">3 分钟</option>
                <option value={5} className="bg-[#141821]">5 分钟</option>
                <option value={10} className="bg-[#141821]">10 分钟</option>
              </select>
            </div>

            <label className="inline-flex items-center gap-1 text-teal-300 cursor-pointer">
              <input
                type="checkbox"
                checked={sectionMapEnabled}
                onChange={onToggleSectionMap}
                className="rounded"
              />
              <span>多段曲式速度表</span>
            </label>
          </div>

          {sectionMapEnabled && (
            <MetronomeSectionMapEditor
              sectionMap={sectionMap}
              activeSectionIndex={activeSectionIndex}
              bpm={bpm}
              beatsPerBar={beatsPerBar}
              onChangeSectionMap={onChangeSectionMap}
            />
          )}
        </div>
      )}

      {drawerTab === 'sync' && (
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-1 text-emerald-300 cursor-pointer">
            <input
              type="checkbox"
              checked={rhythmCoachEnabled}
              onChange={onToggleRhythmCoach}
              className="rounded"
            />
            <Activity className="h-3 w-3" />
            <span>抢拍/拖拍教练</span>
          </label>

          <label className="inline-flex items-center gap-1 text-sky-300 cursor-pointer">
            <input
              type="checkbox"
              checked={visualPendulum}
              onChange={onToggleVisualPendulum}
              className="rounded"
            />
            <Eye className="h-3 w-3" />
            <span>视觉摆(防漏音)</span>
          </label>

          <label
            className="inline-flex items-center gap-1 text-slate-300 cursor-pointer"
            title="开启后点击主录音键前先打 1 小节预备拍"
          >
            <input
              type="checkbox"
              checked={countInEnabled}
              onChange={onToggleCountIn}
              className="rounded"
            />
            <span>录音预备拍</span>
          </label>

          {hasBackingTrack && (
            <>
              <button
                type="button"
                onClick={onDetectBackingBpm}
                title="分析当前伴奏音频能量峰谷，自动估算原始 BPM"
                className="inline-flex items-center gap-1 rounded-md border border-violet-500/35 bg-violet-500/10 px-2 py-0.5 text-violet-300 hover:bg-violet-500/20"
              >
                <Sparkles className="h-3 w-3" />
                <span>伴奏测速</span>
              </button>
              <label className="inline-flex items-center gap-1 text-sky-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={followBackingPlay}
                  onChange={onToggleFollowBackingPlay}
                  className="rounded"
                />
                <span>跟随伴奏起停</span>
              </label>
              <label
                className="inline-flex items-center gap-1 text-amber-300 cursor-pointer"
                title="拖拽伴奏波形或 AB 循环回到 A 点时自动重对齐第 1 拍"
              >
                <input
                  type="checkbox"
                  checked={abLockEnabled}
                  onChange={onToggleAbLock}
                  className="rounded"
                />
                <span>AB循环锁拍</span>
              </label>
              <div className="flex items-center gap-1 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
                <span className="text-slate-400">首拍偏移:</span>
                <input
                  type="number"
                  min={-300}
                  max={300}
                  step={5}
                  value={beat1OffsetMs}
                  onChange={(e) =>
                    onChangeBeat1OffsetMs(
                      Math.max(-300, Math.min(300, Number(e.target.value) || 0)),
                    )
                  }
                  className="w-12 bg-transparent text-center font-mono text-amber-300 outline-none"
                />
                <span className="text-slate-500">ms</span>
              </div>
            </>
          )}

          {enabled && (
            <div className="flex items-center gap-1 rounded-md border border-[#283042] bg-[#141821] px-1.5 py-0.5">
              <span className="text-slate-400">推拉微调:</span>
              <button
                type="button"
                onClick={() => onNudgeMs(-10)}
                className="rounded px-1 text-sky-300 hover:bg-sky-500/20"
              >
                -10ms
              </button>
              <button
                type="button"
                onClick={() => onNudgeMs(10)}
                className="rounded px-1 text-sky-300 hover:bg-sky-500/20"
              >
                +10ms
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onSyncTempoRate}
            title={`按伴奏当前倍速 (${tempoRate.toFixed(2)}x) 缩放当前节拍器 BPM`}
            className="inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-sky-300 hover:bg-sky-500/20"
          >
            <Link2 className="h-3 w-3" />
            <span>同步伴奏倍速 ({tempoRate.toFixed(2)}x)</span>
          </button>

          <button
            type="button"
            onClick={onBroadcastTempoSync}
            title="把当前 BPM 与摇摆度同步下发到半音阶十二调与跟练面板"
            className="inline-flex items-center gap-1 rounded-md border border-teal-500/35 bg-teal-500/10 px-2 py-0.5 text-teal-300 hover:bg-teal-500/20"
          >
            <Send className="h-3 w-3" />
            <span>下发至练琴插件</span>
          </button>

          <div className="flex items-center gap-1 rounded-md border border-[#283042] bg-[#141821] px-2 py-0.5">
            <span className="text-slate-400">声像:</span>
            <select
              value={pan}
              onChange={(e) => onChangePan(Number(e.target.value))}
              className="bg-transparent text-sky-300 outline-none"
              title="监听声道分离：把节拍器放在左耳或右耳，减少掩蔽口琴音色"
            >
              <option value={-0.75} className="bg-[#141821]">偏左 (L)</option>
              <option value={0} className="bg-[#141821]">居中 (C)</option>
              <option value={0.75} className="bg-[#141821]">偏右 (R)</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
