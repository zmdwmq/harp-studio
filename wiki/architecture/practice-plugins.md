# 练习与扒谱插件架构 (`Practice Plugins`)

> 收纳于底部工作台容器 [StudioExtensionCard.tsx](../../src/components/StudioExtensionCard.tsx)，支持单栏聚焦（`embedded={true}` 去嵌套模式）或全部展开。

## 1. 动态简谱跟吹 (`FollowAlongPanel`)
- **核心逻辑**：[tabParser.ts](../../src/core/tabParser.ts) 解析自定义简谱文本、JSON 或 `.mid/.midi`（[midiParser.ts](../../src/core/midiParser.ts)）。
- **子模块 (`src/components/followAlong/`)**：
  - `JianpuGlyph.tsx`：渲染简谱高低音点、升降号与减时线。
  - `FollowAlongNoteStream.tsx`：音符卡片流，统一使用 `B`（吹）/ `D`（吸）与顶部固定 `h-3.5` 槽位的青绿色 `Slide` 徽标（保证卡片水平基线对齐）；支持点击小节头框选 A-B 循环区间，以及练后直接在音符下方叠加显示**抢拍/拖拍毫秒偏差、音分偏高/偏低与漏吹标记**（`timingOffsetBeats` / `avgSignedCents`）。
  - `FollowAlongPracticeSettings.tsx` & `followAlongStorage.ts`：固定调/首调切换、±24 半音移调、卡点等音、`M_start ~ M_end` 小节范围循环选择、A-B 区间评分（`PracticeScorer.evaluateRange`）连续 2 遍 ≥90 分自动提速 +5 BPM、压音复盘曲线与快捷键（`Space` / `R` / 踏板）。

## 2. 半音阶 12 调基本功 (`ChromaticMasteryPanel`)
- **核心逻辑**：[chromaticScales.ts](../../src/core/chromaticScales.ts)
  - 支持 **27 种音型**：在原有 21 种基础上新增 `blues`、`bebop_dom`、`lydian_dom`、`altered`、`blues_12bar`（12 小节布鲁斯骨干）与 `rhythm_bridge`（III-VI-II-V 跨调桥段）。
  - 支持 **14/16 孔倍低音区专项 (`low_oct`)**、同音异孔候选覆盖（`fingeringOverrides`）、吹吸换向卡点统计（`analyzeBreathFlow`）、推杆音准偏差对比、自定义简谱乐句 12 调移调（`buildCustomLickExercise`）以及和弦导音盲吹出题（`generateGuideTonePrompt`）。
  - 支持推杆漏按/多按实时诊断（`diagnoseChromaticPitch`）、节奏偏移评估（`evaluateRhythmTiming`）与导出至动态简谱（`exportExerciseToJianpuText`）。
- **子模块 (`src/components/chromatic/`)**：
  - `ChromaticKeyGrid.tsx`：12 调热力网格（底部准确度色条 + 右上角单调最高稳定 `bestBpm`）。
  - `ChromaticMasteryMatrix.tsx`：12 调 × 6 核心音阶二维掌握度矩阵 + 日常练习套餐模板（`DEFAULT_CHROMATIC_TEMPLATES` + 自定义收藏）。
  - `ChromaticNoteStream.tsx`：连续推杆视觉轨迹线（Slide Trail）、转调分隔徽标、点击卡片弹出同音异孔选择条、练后「推杆错题复盘」与 12 调马拉松成绩单。
  - `ChromaticLickDrawer.tsx` & `ChromaticEarTrainer.tsx`：自定义简谱乐句 12 调移调机（支持五度圈/半音滚调与送入简谱跟吹）、和弦导音（3/7 音）盲吹反应训练。
  - `ChromaticSettingsDrawer.tsx` & `chromaticMasteryStorage.ts`：`Straight / Swing` 律动、节拍器脉冲、三态和声伴奏（`off` / 持续底音 `drone` / Walking Bass + 爵士 Comping `jazz`）与 `localStorage` 持久化。

## 3. 听音找孔与压音训练 (`EarTrainingPanel`)
- **核心逻辑**：[earTraining.ts](../../src/core/earTraining.ts)
- **功能**：
  - 支持五种训练模式：`bend_ladder`（**压音阶梯靶心**：±22¢ 靶心指示与 8 帧稳音充能进度条）、`bend_focus`（压音/推杆专项）、`interval_blues`（**布鲁斯音程听辨**）、`single`（单音）与 `phrase_2`（二音短句）。
  - 基于历史命中率与平均音分偏差进行**加权薄弱孔抽题**，并支持「只练薄弱孔（`weakOnly`）」过滤，生成各孔位准确率热力图。

## 4. 实时扒谱转简谱 (`LiveTabTranscriberPanel`)
- **核心逻辑**：[liveTabTranscriber.ts](../../src/core/liveTabTranscriber.ts)
- **功能**：
  - 支持实时麦克风采集，也支持从已录制音轨的 `pitchTrack` 帧直接提取复盘音符（`transcribePitchTrackToEvents`；[AudioEngine.ts](../../src/audio/AudioEngine.ts) 已为每帧轨迹补充 `targetMidi` 与 `action` 持久字段）。
  - 内置颤音去抖与节拍网格量化（`smoothAndQuantizeEvents`，支持 `1/4`、`1/8`、`1/16`、`triplet` 与 `raw`），并支持点击音符卡片后进行交互式微调（`transposeTranscribedEvent` ±1 半音移调、合并下一音、删除误判）。
  - 即时输出统一 `B/D + Slide` 孔位、`1(2)` 兼容简谱文本（`transcribeEventsToNotation`）、LRC 与视频字幕，支持一键发送至 `FollowAlongPanel` 反复跟吹。
