# 插件扩展架构 (`Plugin System`)

> 对应源码：[src/core/pluginSystem.ts](../../src/core/pluginSystem.ts)、[src/hooks/usePluginSystem.ts](../../src/hooks/usePluginSystem.ts)、[src/plugins/index.ts](../../src/plugins/index.ts)、[src/components/PluginManagerModal.tsx](../../src/components/PluginManagerModal.tsx)
> 外部开发者指南：[docs/PLUGIN_GUIDE.md](../../docs/PLUGIN_GUIDE.md)

## 1. 核心设计目标

HarpStudio 遵循「一切皆插件 · 核心能力可扩展」原则，通过 `HarpStudioPlugin` 接口开放七类扩展点，支持**内置可开关插件**、**社区目录自动扫描插件**、**零代码 `.harp-plugin.json` 导入/导出**与**用户自定义 JS 脚本插件**。

## 2. 扩展点一览

| 扩展字段 | 类型 | 说明 |
| :--- | :--- | :--- |
| `presets` | `DspPreset[]` | 注入口琴专属 DSP 音色预设 |
| `tunings` | `PluginTuningExtension[]` | 注入自定义口琴调弦（`holesC` 基于 C 调编写，系统自动按当前口琴调性半音移调） |
| `themes` | `PluginTheme[]` | 注入界面主题（8 个 `--hs-*` CSS 变量，切换时动态注入/清理） |
| `tabs` | `PluginTabSong[]` | 注入动态简谱跟吹曲目（自动映射到当前口琴类型/调性/调弦） |
| `metronomePresets` | `PluginMetronomePreset[]` | 注入节拍器节奏型预设（BPM、拍号、细分、音色） |
| `actions` | `PluginAction[]` | 注入底部工具条快捷按钮，通过 `PluginHostContext` 与宿主交互 |
| `onPitchDetected` / `onBeat` / `onRecordingComplete` | 生命周期钩子 | 实时音高帧回调、节拍器主拍回调（`beat`, `bar`, `bpm`）与录音完成事件回调 |

## 3. 内置可开关插件与状态保障

- **内置插件矩阵**：`builtin.jazz-ballad-pack`（爵士抒情音色扩展）、`builtin.theme-pack`（赛博/森林主题扩展）、`builtin.pitch-accuracy-tracker`（`v1.2.0`，跨天打卡持久化 `harpstudio_accuracy_history_v1`、Top3 易跑偏孔位及 [AccuracyTrackerModal.tsx](../../src/components/AccuracyTrackerModal.tsx) 准音仪表盘与调琴偏差诊断）、`builtin.follow-along-practice`（动态简谱跟吹）、`builtin.metronome`（`v1.1.0`，6 组节奏预设）、`builtin.multitrack-rack`（`v1.3.0`，多轨叠录机架与修音）、`builtin.ear-training`（听音找孔 & 压音阶梯靶心训练）、`builtin.chromatic-mastery`（半音阶 12 调音阶与推杆基本功，含漏按推杆诊断、3 调抽考、渐进加速与「去跟吹」联动）、`builtin.live-tab-transcriber`（实时扒谱与音轨轨迹直读转简谱）。
- **开关状态持久化**：内置与社区插件的启用/停用状态持久化至 `harpstudio_builtin_plugin_states_v1`，重启保留偏好。
- **停用自动回退**：停用或卸载当前正在使用的主题、DSP 音色或调弦插件时，自动平滑回退至 `system` 主题 / 清亮民谣预设 / 标准调弦；停用节拍器插件时自动停止发声并保留底层预备拍时钟；停用多轨机架插件时仅隐藏面板，不清空已录音轨数据。
- **在线仓库、能力标签与脚本模板**：插件中心（`PluginManagerModal.tsx`）自动汇总能力标签（含「节拍钩子」），支持在线仓库 `index.json` / `.harp-plugin.json` URL 一键安装、一键导出 `.harp-plugin.json` 模板，并提供 4 套开箱即用的 JS 脚本模板（音色预设、`onBeat` 每 4 小节呼吸提醒、Paddy Richter 调弦、`onPitchDetected` 音准飘移记录器）。

## 4. 安全边界与异常隔离

1. **钩子异常隔离**：`PluginManager.emitPitch()`、`emitBeat()` 与 `emitRecordingComplete()` 对每个插件回调均使用 `try / catch` 隔离，防止单个第三方插件抛错打断实时音频检测主循环、节拍器调度或影响后续插件。
2. **零代码 JSON 插件优先**：`parseJsonPlugin()` 与 `serializePluginToJson()` 校验并序列化纯配置字段（`presets`、`tunings`、`themes`、`tabs`、`metronomePresets`），无需执行任意 JS 即可分享主题、调弦、简谱、节奏与预设。
3. **JS 脚本风险提示**：`evaluatePluginScript()` 在渲染进程上下文运行；插件中心编辑器明确提示用户勿加载来源不明的脚本。

## 5. 社区插件自动发现

- 社区 PR 提交的 `.ts` 插件统一置于 `src/plugins/community/` 目录。
- `loadCommunityPlugins()` 使用 Vite `import.meta.glob('./community/*.ts', { eager: true })` 自动扫描并注册，无需修改 `App.tsx`。
