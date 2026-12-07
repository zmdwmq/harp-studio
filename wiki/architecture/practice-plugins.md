# 练习与扒谱插件架构 (`Practice Plugins`)

> 收纳于底部工作台容器 [StudioExtensionCard.tsx](../../src/components/StudioExtensionCard.tsx)，支持单栏聚焦（`embedded={true}` 去嵌套模式）或全部展开。

## 1. 动态简谱跟吹 (`FollowAlongPanel`)
- **核心逻辑**：[tabParser.ts](../../src/core/tabParser.ts) 解析自定义简谱文本、JSON 或 `.mid/.midi`（[midiParser.ts](../../src/core/midiParser.ts)）。
- **子模块 (`src/components/followAlong/`)**：
  - `JianpuGlyph.tsx`：渲染简谱高低音点、升降号与减时线。
  - `FollowAlongNoteStream.tsx`：音符卡片流，统一使用 `B`（吹）/ `D`（吸）与顶部固定 `h-3.5` 槽位的青绿色 `Slide` 徽标（保证卡片水平基线对齐）。
  - `FollowAlongPracticeSettings.tsx` & `followAlongStorage.ts`：固定调/首调切换、±24 半音移调、卡点等音、A-B 渐进提速、压音复盘曲线与快捷键（`Space` / `R` / 踏板）。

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
- **功能**：结合十孔压音与半音阶推杆听音辨识，统计各孔位准确率热力图并针对薄弱孔位出题。

## 4. 实时扒谱转简谱 (`LiveTabTranscriberPanel`)
- **核心逻辑**：[liveTabTranscriber.ts](../../src/core/liveTabTranscriber.ts)
- **功能**：对实时麦克风音高帧做稳定性去抖、时长量化与断句，即时输出统一 `B/D + Slide` 孔位与简谱文本，支持一键发送至 `FollowAlongPanel` 反复跟吹。
