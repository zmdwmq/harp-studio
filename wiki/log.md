# 项目变更日志 (Log)

## [2026-11-26] init | 项目立项、规划与 LLM-Wiki 初始化
- 完成 Windows 平台口琴录音软件可行性评估与本机开发环境检测（已具备 Node.js / npm / Git；暂无 Rust / MSVC / CMake / FFmpeg）。
- 创建项目根目录 `harp-studio`，建立 `AGENTS.md` 维护规范与 `raw/`、`wiki/` 三层知识库结构。
- 输出核心规划文档：项目章程、M0-M3 路线图、音频引擎与数据流设计、口琴声学与压音映射领域文档，以及 ADR-001 技术栈决策。
- 当前状态：**M0（规划与建库）已完成，准备进入 M1（MVP 工程初始化）**。

## [2026-11-26] update | 扩展口琴类型支持（十孔 + 半音阶 + 复音口琴）
- 更新 `domain/harmonica-acoustics.md`：补充复音口琴双簧片拍频震音的声学特性与录音/音高检测注意事项。
- 更新 `domain/pitch-and-bending.md`：新增半音阶（12/16 孔 Solo Tuning + Slide 推杆指示）与复音口琴（24 孔东方标准排列 + 帧间平滑）映射方案。
- 更新 `domain/dsp-presets.md` 与 `overview/roadmap.md`：将三类口琴纳入 M2 预设与音高可视化范围。

## [2026-11-26] update | 增加面向移动端（Android / iOS / 鸿蒙）的跨平台解耦架构
- 新增 `decisions/adr-002-cross-platform-decoupling.md`：确立 `src/core/`（零平台依赖纯 TS）+ `src/adapters/`（平台能力抽象）的分层规范，明确未来向 Capacitor（Android/iOS）与 ArkWeb/OHAudio（HarmonyOS）的迁移路径。
- 同步更新 `architecture/tech-stack.md`、`overview/roadmap.md` 与 `index.md`。

## [2026-11-26] update | 纳入 macOS 桌面端支持
- 更新 `decisions/adr-002-cross-platform-decoupling.md` 与 `overview/project-charter.md`：明确 Electron + Web Audio 架构可直接覆盖 macOS（CoreAudio 低延迟优势，需配置麦克风权限描述），与 Windows 同步支持。

## [2026-11-26] update | 纳入 Linux 桌面端支持
- 更新 `decisions/adr-002-cross-platform-decoupling.md`、`overview/project-charter.md` 与 `index.md`：将 Linux（PipeWire / PulseAudio，`.AppImage` / `.deb` 打包）纳入桌面端全平台覆盖范围。

## [2026-11-26] update | 确认 UI 风格与硬件工作流规格，启动 M1
- 新增 `overview/ui-spec.md`：确定暗色专业工作站风、一体化工作台布局、桌面声卡（如 AG06mk2）硬件监听优先策略（软件耳返默认关闭）。
- M1 优先交付：伴奏导入与升降调/变速/AB循环 + 防爆音录音与音色预设 + 导出 WAV/MP3。

## [2026-11-26] build | 完成 M1+M2 核心原型工程搭建与首次编译通过
- 初始化 Electron + Vite + React + TypeScript + Tailwind 工程骨架。
- 实现零平台依赖纯 TS 核心层（`src/core/`）：十孔/半音阶/复音口琴孔位映射、YIN 音高与音分检测、4 套口琴专属 DSP 预设、16-bit WAV 编码器。
- 实现 `AudioEngine` 与暗色一体化工作台 UI：支持伴奏波形、AB 循环、移调/变速、干声录制、实时孔位高亮、离线混音导出 WAV。

## [2026-11-26] update | 补全 14/16 孔半音阶与 10 孔全 12 调性支持
- 更新 `src/core/harmonicaMap.ts`、`src/components/HarmonicaVisualizer.tsx`、`src/App.tsx`：新增 14 孔（G3 起音）与 16 孔（C3 起音）半音阶口琴映射，以及全部 12 个调性（G/Ab/A/Bb/B/C/Db/D/Eb/E/F/F#）。
- 同步更新 `wiki/domain/pitch-and-bending.md`。

## [2026-11-26] fix | 修正 24 孔复音口琴标准音高排列
- 修复 `src/core/harmonicaMap.ts` 中 `TREMOLO_24_C` 的音高序列：改为东方标准 24 孔复音排列（1 孔 G3 起音，奇吹 `G3/C4/E4/G4...`、偶吸 `B3/D4/F4/A4/B4...`）。
- 修复 `buildChromaticC` 最高音孔吸气音高：12/14/16 孔半音阶最后一孔吸气改为 `D7`（推杆 `D#7`），匹配标准 C4–D7 / C3–D7 音域。
- 更新 `HarmonicaVisualizer.tsx`：半音阶琴格图谱补全推杆升半音音名显示（推杆吹/推杆吸），并在检测到推杆音时实时高亮对应音名。

## [2026-11-26] feat | 图谱新增「简谱 / 音名」一键切换开关
- `src/core/harmonicaMap.ts` 新增 `midiToJianpuParts`：按口琴首调简谱规则转换（十孔第4孔吹为中音1，半音阶与复音以基准C4为中音1），支持高低音点与半音阶升降号。
- `src/components/HarmonicaVisualizer.tsx` 新增 `简谱 / 音名` 切换按钮（默认简谱，更贴合国内业余爱好者读谱习惯）。

## [2026-11-26] update | 规范 14/16 孔半音阶口琴倍低音区孔号表示
- 14 孔半音阶孔号改为 `•3, •4` + `1–12`；16 孔半音阶孔号改为 `•1, •2, •3, •4` + `1–12`，与真琴琴身刻字及主流半音阶谱面一致。

## [2026-11-26] feat | 新增多轨叠录（Overdubbing）与独立分轨混音
- 升级 `src/audio/AudioEngine.ts`：由单轨改为 `HarpTrack[]` 多轨管理，支持在播放伴奏与已有未静音音轨的同时叠录新轨；支持每轨独立音色预设、音量、静音（M）、独奏（S）、删除与离线多轨混音导出 WAV。
- 新增 `src/components/TrackListPanel.tsx` 并集成至 `src/App.tsx`。

## [2026-11-26] feat | 导出新增 320kbps MP3 格式支持
- 引入 `@breezystack/lamejs`，新增纯 TS `src/core/mp3Encoder.ts`（跨平台零原生依赖）。
- 抽离 `AudioEngine.renderMixToAudioBuffer()` 共用离线混音渲染逻辑，新增 `exportMixMp3()`；主界面与桌面端保存对话框支持 WAV 与 MP3 一键导出。

## [2026-11-26] feat | 新增音色自定义调音台与专属模版保存
- 扩展 `src/core/dspPresets.ts` 与 `src/audio/AudioEngine.ts`：支持自定义预设注册、实时无爆音参数调节（低切/高切/三段EQ/压缩比/电子管过载/空间混响）。
- 新增 `src/components/PresetPanel.tsx`，并在 `App.tsx` 与 `TrackListPanel.tsx` 中打通自定义模版的持久化保存、删除与多轨独立选用。

## [2026-11-26] feat | 追加调琴专用高精度频率监测模式
- `src/core/harmonicaMap.ts` 支持 `A4` 基准频率配置（440/442/443/444 Hz），新增 `detectChromaticNote` 十二平均律高精度音分计算。
- `src/components/HarmonicaVisualizer.tsx` 新增「练琴孔位 / 调琴频率监测」切换：提供实测/目标频率（精确到 0.01 Hz）、`±0.1 cents` 标尺与簧片锉修方向提示。

## [2026-11-26] feat | 新增多主题切换（跟随系统 / 暗色 / 亮色 / 复古电子管）
- `src/index.css` 与 `src/App.tsx` 引入 CSS 变量主题系统：默认「跟随系统」，支持一键切换「暗色工作站」「极简亮色」「复古电子管」并持久化保存。

## [2026-11-26] feat | 新增高精度 Web Audio 练琴节拍器
- `src/audio/AudioEngine.ts` 新增基于 `AudioContext.currentTime` 前瞻调度的节拍器引擎（强弱拍音色区分，独立输出不混入导出成品）。
- 新增 `src/components/MetronomeBar.tsx`：支持 40–220 BPM、Tap 测速、`4/4, 3/4, 2/4, 6/8` 拍号、拍点指示灯与独立音量。

## [2026-11-26] feat | 丰富节拍器拍号、节奏细分与 4 种合成音色
- 扩展 `AudioEngine.ts` 与 `MetronomeBar.tsx`：拍号扩充至 `4/4, 3/4, 2/4, 6/8, 12/8(布鲁斯), 5/4, 7/8`，新增 5 种节奏型（四分/八分/三连音/十六分/摇摆 Shuffle），以及 4 种音色（木鱼敲击、电子滴答、架子鼓踩镲、金属牛铃）。

## [2026-11-26] feat | 优化 UI 空间留白并新增「简洁模式 / 高级模式」切换
- `src/App.tsx`、`WaveformPanel.tsx`、`PresetPanel.tsx` 支持 `simple / advanced` 双模式持久化切换：简洁模式聚焦伴奏播放、琴格显示、一键预设与录音导出，留白更舒展；高级模式展开 AB 循环、移调变速、节拍器、多轨叠录与 8 参数调音台。

## [2026-11-26] feat | 新增初学者伴奏移调调性换算助手
- `src/core/harmonicaMap.ts` 新增 `calculateBackingTransposeSemitones`：根据伴奏原调、手里口琴调性与把位（1把位直吹 / 十孔2把位布鲁斯）自动计算最短半音移调数（`-6 ~ +6`）。
- `src/components/WaveformPanel.tsx` 新增一键调性换算栏。

## [2026-11-26] update | 十孔口琴把位换算扩展至全 12 把位
- `src/core/harmonicaMap.ts` 与 `src/components/WaveformPanel.tsx` 支持十孔口琴 1~12 全把位（按五度圈 `+7*(pos-1) mod 12` 换算）。

## [2026-11-26] feat | 多轨叠录机架支持导入本地音频文件
- `AudioEngine.ts` 新增 `importTrackFromFile()`，支持将本地 MP3/WAV/FLAC/OGG/M4A 等音频文件解码并直接加入多轨机架（默认 `dry` 预设，可独立调音色、音量、M/S 与混音导出）。
- `TrackListPanel.tsx` 与 `App.tsx` 新增「导入音轨文件」入口。

## [2026-11-26] feat | 新增多语言支持（简体中文 / English / 日本語）
- 新增纯 TS 词典 `src/core/i18n.ts`，覆盖主界面、波形伴奏区、节拍器、练琴/调琴舞台、多轨机架与自定义音色调音台。
- 顶部工作栏新增语言切换下拉框，自动持久化保存。

## [2026-11-26] feat | 新增长辈大字模式（针对老花眼与中老年用户优化）
- `src/index.css`、`HarmonicaVisualizer.tsx` 与 `App.tsx` 新增长辈大字模式（`简洁 | 长辈大字 | 高级`）：全局放大字号（19px 基准）、加粗按钮与滑块热区、多排折行展示 16/24 孔大字号琴格。

## [2026-11-26] revert | 移除长辈大字模式，恢复「简洁 / 高级」双模式
- 按用户反馈移除 `elder` 模式相关样式与布局切换，恢复上一版简洁/高级双模式。

## [2026-11-26] feat | 新增 .harpproj 工程文件保存与还原打开
- 新增 `src/core/projectSerializer.ts`：自包含打包伴奏音频、多轨干声、移调/变速/AB循环参数、口琴配置与自定义音色模版。
- 扩展 `electron/main.ts`、`platformAdapter.ts`、`AudioEngine.ts` 与 `App.tsx`，支持保存与重新打开 `.harpproj` 工程继续编辑与叠录。

## [2026-11-26] feat | 新增帮助文档、初次使用引导与底部滚动小提示
- 新增 `src/components/HelpAndOnboarding.tsx`：包含中/英/日三语「新手 4 步引导弹窗（首次启动自动弹出，可从帮助重播）」、「使用帮助与常见问题弹窗」以及底部状态栏「定时滚动小提示」。

## [2026-11-26] build | 配置 electron-builder 并打包 Windows 绿色版
- 在 `package.json` 新增 `dist:win` 脚本与 `portable` / `dir` 目标配置，输出免安装单文件 `HarpStudio-Portable-0.1.0.exe` 与 `release/win-unpacked` 绿色目录。

## [2026-11-26] fix | 修复代码审查高优先级问题（独立移调变速、播放结束同步、麦克风切换重连）
- 新增 `src/audio/pitchShifterWorklet.ts`：实现立体声颗粒移调 `AudioWorklet`，将伴奏 `playbackRate`（变速）与 `pitchFactor`（移调）彻底解耦，实时播放与离线 WAV/MP3 导出均生效。
- 修复 `AudioEngine.ts` 与 `App.tsx`：新增 `onPlaybackEndedCallback` 同步自然播放结束后的按钮状态；在麦克风开启状态下切换输入设备时自动重连。

## [2026-11-26] refactor | 第二轮修复：模块拆分、AudioWorklet 录音与全量状态多语言
- 拆分 `src/audio/DspChain.ts`、`src/audio/Metronome.ts`（含 UI 定时器统一清理）与 `src/components/HeaderBar.tsx`，大幅降低 `AudioEngine.ts` 与 `App.tsx` 复杂度。
- 新增 `src/audio/recorderWorklet.ts`：优先使用 `AudioWorkletNode` 采集干声 PCM，替代已废弃的 `ScriptProcessorNode`。
- 补全 `src/core/i18n.ts` 状态栏消息的中/英/日三语翻译。

## [2026-11-26] test | 完成低优先级改进：.harpproj Gzip 压缩与核心算法单元测试
- `src/core/projectSerializer.ts`、`electron/main.ts`、`platformAdapter.ts`、`App.tsx`：接入零依赖原生 `CompressionStream('gzip')` 压缩工程文件，并自动兼容读取旧版明文 JSON 工程。
- 引入 `vitest` 并新增 `src/core/__tests__/core.test.ts`，覆盖口琴孔位映射、12 把位换算、YIN 音高检测、WAV 编码与工程压缩往返校验。

## [2026-11-26] feat | 吸收竞品 HarpMaster 3 项特色功能
- 扩展 `harmonicaMap.ts`、`HeaderBar.tsx`、`HarmonicaVisualizer.tsx`：新增十孔特殊调弦（Paddy Richter / Country / Natural Minor）、4 个低音调（Low C/D/Eb/F）与超吹/超吸（Overblow/Overdraw）识别。
- 新增 `BluesJamEngine.ts` 与 `BluesJamBar.tsx`：内置 Web Audio 12 小节布鲁斯即兴伴奏器（Walking 贝斯 + 属七和弦 + Shuffle 鼓点 + 实时小节格子高亮）。
- 新增 `CircleOfFifthsModal.tsx`：交互式五度圈 12 把位速查圆盘。

## [2026-11-26] remove | 移除 12 小节布鲁斯即兴伴奏器
- 按用户反馈删除 `BluesJamEngine.ts` 与 `BluesJamBar.tsx`，保持高级模式界面精简聚焦。

## [2026-11-26] feat | 十孔口琴新增 Melody Maker (MM) 调音
- `harmonicaMap.ts`、`HeaderBar.tsx` 与 `core.test.ts` 新增 `melody_maker` 调音支持（3孔吹升高大二度，5孔与9孔吸升高半音）。

## [2026-11-26] feat | 半音阶口琴新增 C6 调音
- `harmonicaMap.ts`、`AudioEngine.ts`、`HeaderBar.tsx`、`HarmonicaVisualizer.tsx` 与 `core.test.ts` 新增半音阶 `C6` 调音（吹气 C-E-G-A，吸气 D-F-G-B，支持 12/14/16 孔）。

## [2026-11-26] fix | 按龙登杰 C6 官方音阶图修正半音阶 C6 排列
- 修正 `harmonicaMap.ts` 与 `core.test.ts`：吹气 `1 3 5 6`（C-E-G-A），吸气 `2 4 6 7`（D-F-A-B），第 12 孔吹高八度 `1`（C7）、吸 `7`（B6）/ 推杆 `2`（D7）。

## [2026-11-26] fix | 修复半音阶推杆音识别时标题栏转行跳动问题
- 优化 `HarmonicaVisualizer.tsx` 头部音高读数与音分条的固定宽度与 `whitespace-nowrap` 布局，并固定推杆子标签的 `px-1` 占位，消除推杆音高亮时的布局抖动。

## [2026-11-26] feat | 新增「标准音高 / 口琴音高 (-8va)」显示切换开关
- `HarmonicaVisualizer.tsx` 与 `i18n.ts` 新增 `标准音高 | 口琴音高` 切换：保留底层真实声学频率识别不变，支持将图谱音名与简谱八度按口琴记谱习惯降低一个八度（-12 半音）显示。

## [2026-11-26] chore | 底部状态栏居中显示版本号（v0.11）并确立迭代递增规范
- 新增 `src/core/version.ts`（`v0.11`），同步更新 `package.json`（`0.11.0`）与 `AGENTS.md`（每迭代一次加 `0.01`）。
- 更新 `src/App.tsx` 底部状态栏为三栏布局，居中显示 `HarpStudio v0.11`。

## [2026-11-26] ui | 替换为标准简谱音符排版（v0.12）
- 升级 `HarmonicaVisualizer.tsx` 中的 `NoteOrJianpu`：采用标准简谱排版（`#` / `♭` 上标靠左，高/低音点纵向叠加并精准居中于数字 `1–7` 正上方/正下方）。
- 版本号递增至 `v0.12`（`0.12.0`）。

## [2026-11-26] fix | 修复口琴琴格孔位上下不对齐问题（v0.13）
- 将 `HarmonicaVisualizer.tsx` 单孔卡片改为三行等高网格（`grid-rows-[1fr_auto_1fr]`），确保所有孔号方框绝对水平对齐，不再因高低音点数量不同而上下错位。
- 版本号递增至 `v0.13`（`0.13.0`）。

## [2026-11-26] fix | 固定简谱高低音点占位高度，实现所有音符数字水平对齐（v0.14）
- 更新 `HarmonicaVisualizer.tsx` 中的 `NoteOrJianpu`：为数字上下方统一预留 `8px` 固定高度点位槽，使所有吹气/吸气音符数字严格保持在同一水平基线上。
- 版本号递增至 `v0.14`（`0.14.0`）。

## [2026-11-26] feat | 实时音准与孔位舞台支持折叠收起（v0.15）
- `HarmonicaVisualizer.tsx` 与 `i18n.ts` 新增舞台折叠开关（状态持久化至本地），收起后仍保留顶部实时音高与音分条，方便专注录音。
- 版本号递增至 `v0.15`（`0.15.0`）。

## [2026-11-26] feat | 开放「一切皆插件」扩展架构与插件管理中心（v0.16）
- 新增 `src/core/pluginSystem.ts`：定义 `HarpStudioPlugin` 接口、`PluginManager` 注册中心、音高/录音钩子、音色/调弦/动作扩展点与动态 JS 插件加载器；内置「爵士抒情音色扩展包」与「练琴准音率统计器」两款示例插件。
- 新增 `src/components/PluginManagerModal.tsx` 并集成至 `HeaderBar.tsx` / `App.tsx`，支持启用/禁用、查看详情及编写/安装自定义 JS 插件。
- 补充 `pluginSystem` 单元测试，版本号递增至 `v0.16`（`0.16.0`）。

## [2026-11-26] feat | 多轨叠录机架支持折叠收起（v0.17）
- 更新 `TrackListPanel.tsx`：标题栏新增折叠开关（状态持久化至本地），收起后仍保留轨道数统计与「导入音轨文件」按钮。
- 版本号递增至 `v0.17`（`0.17.0`）。

## [2026-11-26] feat | 开放插件主题扩展接口并内置「赛博 / 森林」主题包（v0.18）
- `pluginSystem.ts`、`index.css`、`HeaderBar.tsx` 与 `App.tsx` 新增 `themes?: PluginTheme[]` 扩展点，支持动态注入 CSS 变量主题并实时切换。
- 内置 `BUILTIN_THEME_PACK_PLUGIN`（赛博霓虹 & 森林墨绿），补充单元测试，版本号递增至 `v0.18`（`0.18.0`）。

## [2026-11-27] feat | 录音延迟一键校准、预备拍与单轨时间偏移微调（v0.19）
- `AudioEngine.ts`、`Metronome.ts` 与 `projectSerializer.ts`：新增单轨时间偏移 `offsetMs`（实时播放、离线混音与 `.harpproj` 存档同步支持）、声卡往返延迟脉冲测算 `measureLoopbackLatencyMs()`（叠录自动补偿）及 1 小节预备拍 `scheduleCountIn()`。
- `TrackListPanel.tsx`、`App.tsx` 与 `i18n.ts`：多轨机架新增 `-5ms / +5ms` 偏移微调与归零按钮；录音面板新增「预备拍 (1小节)」开关与「延迟补偿 + 一键校准」向导。
- 版本号递增至 `v0.19`（`0.19.0`），并更新 `wiki/overview/roadmap.md`。

## [2026-11-27] ui | 绘制矢量应用图标并配置 Electron / Windows exe 图标（v0.20）
- 新增矢量图标 `build/icon.svg`、`public/icon.svg` 及多尺寸 Windows 图标 `build/icon.ico` / `build/icon.png`。
- 配置 `package.json`（`build.win.icon`）、`electron/main.ts`（窗口图标）与 `index.html`（网页 Favicon）。
- 版本号递增至 `v0.20`（`0.20.0`）。

## [2026-11-27] feat | 一键出片：导出带动态口琴孔位动画的 720p 视频（v0.21）
- 新增 `src/audio/VideoExporter.ts`：基于 Canvas 720p + WebAudio + `MediaRecorder`（VP9/VP8 + Opus）合成 `.webm` 视频，渲染曲名/调性标题、44 段动态音频波形、口琴实时音高孔位高亮动画与进度水印。
- `AudioEngine.ts` 新增 `renderMixAndHarpBuffers()`，分离口琴纯轨用于无伴奏干扰的精准音高追踪。
- `App.tsx` 与 `i18n.ts` 新增「视频」导出按钮、实时进度百分比与一键取消支持；版本号递增至 `v0.21`（`0.21.0`）。

## [2026-11-27] feat | 实时音高轨迹图与把位/布鲁斯音阶高亮（v0.22）
- `harmonicaMap.ts`：新增 `calculatePositionFromSongKey()`（五度圈把位计算）、`getScalePitchClasses()` 与 `getHoleScaleMatches()`（支持布鲁斯音阶、大调五声与自然小调）。
- `HarmonicaVisualizer.tsx`：舞台新增曲目调性与把位自动计算、孔位音阶高亮（含主音标点与压音音阶 `压` 徽标），以及 140 帧实时滚动音高轨迹图（方便练压音与颤音稳定性）。
- 补充 `core.test.ts` 把位与音阶单元测试，版本号递增至 `v0.22`（`0.22.0`）。

## [2026-11-27] ui | 优化录音与混音导出面板按钮两行布局（v0.23）
- 调整 `App.tsx` 中录音与导出按钮组为两行：第一行放置「开始录音」与「试听成品」（`whitespace-nowrap` 防折行），第二行以 `grid-cols-3` 等宽排列 `WAV`、`MP3`、`视频` 三个导出按钮。
- 版本号递增至 `v0.23`（`0.23.0`）。

## [2026-11-27] feat | MIDI 与蓝牙脚踏开关支持（v0.24）
- 新增 `src/core/pedalController.ts` 与 `src/components/PedalConfigModal.tsx`：同时支持 Web MIDI 踏板（CC / NoteOn / ProgramChange）与蓝牙/USB 翻谱脚踏板（模拟按键），支持一键学习绑定「开始/停止录音」「播放/暂停」「AB 循环」「切换音色预设」四项高频操作。
- `HeaderBar.tsx` 与 `App.tsx`：新增「脚踏」入口（连接 MIDI 设备时亮绿点）、全局快捷键与 Web MIDI 监听（带 260ms 防抖与输入框保护）。
- 补充 `core.test.ts` 脚踏解析与匹配单元测试，版本号递增至 `v0.24`（`0.24.0`）。

## [2026-11-27] feat | 零代码 JSON 插件导入导出、社区插件自动扫描与 CI（v0.25）
- `pluginSystem.ts`、`PluginManagerModal.tsx` 与 `App.tsx`：新增 `parseJsonPlugin()` 与 `serializePluginToJson()`，插件中心支持直接导入/导出 `.harp-plugin.json`（含主题、调弦、音色预设）并持久化至本地。
- 新增 `src/plugins/index.ts` 与 `src/plugins/community/`：通过 `import.meta.glob` 自动扫描注册社区插件，无需修改 `App.tsx`。
- 新增 `.github/workflows/ci.yml`（自动校验 `typecheck` / `test` / `build`）与 `.github/PULL_REQUEST_TEMPLATE.md`。
- 补充 `core.test.ts` JSON 插件解析/序列化单元测试，版本号递增至 `v0.25`（`0.25.0`）。

## [2026-11-27] fix | 修复 P1 代码审查项：接通插件自定义调弦与补充脚本安全提示（v0.26）
- `harmonicaMap.ts`、`AudioEngine.ts`、`VideoExporter.ts`、`HeaderBar.tsx`、`HarmonicaVisualizer.tsx` 与 `App.tsx`：全链路接通 `PluginTuningExtension`（`customHolesC`），支持在顶部调弦下拉框直接选用插件提供的自定义调弦，并自动按当前口琴调性移调及参与实时音高匹配与视频导出。
- `PluginManagerModal.tsx`：在自定义 JS 脚本编辑器上方补充安全风险提示，引导普通用户优先使用零代码 JSON 插件。
- 补充 `core.test.ts` 自定义调弦移调与匹配测试，版本号递增至 `v0.26`（`0.26.0`）。

## [2026-11-27] refactor | 修复 P2 代码审查项：插件钩子异常隔离与自定义 Hook 拆分（v0.27）
- `pluginSystem.ts`：`emitPitch()` 与 `emitRecordingComplete()` 为每个插件回调添加 `try/catch` 异常隔离，防止单个插件报错中断实时音频检测循环。
- 新增 `src/hooks/usePluginSystem.ts` 与 `src/hooks/usePedalController.ts`，将插件注册/持久化与 MIDI/蓝牙脚踏监听逻辑从 `App.tsx` 抽离，显著降低主组件复杂度。
- 补充 `core.test.ts` 插件钩子异常隔离单元测试，版本号递增至 `v0.27`（`0.27.0`）。

## [2026-11-27] polish | 修复 P3 代码审查项：视频导出跟随主题/多语言并接入原生保存框（v0.28）
- `VideoExporter.ts` 与 `App.tsx`：导出 720p 视频画面支持跟随当前主题配色（内置深/浅/复古与插件主题）及中/英/日多语言提示。
- `electron/main.ts`、`electron/preload.ts`、`platformAdapter.ts` 与 `App.tsx`：`saveAudioFile` 扩展支持 `'webm'` 格式，Electron 桌面端导出视频可直接使用系统原生保存对话框选择目录。
- 版本号递增至 `v0.28`（`0.28.0`）。

## [2026-11-27] docs | 补全 wiki 专题架构与领域文档
- 新增 `wiki/architecture/plugin-system.md` 与 `wiki/architecture/video-and-pedal.md`，完整归档插件扩展架构（v0.16/v0.18/v0.25–v0.27）、720p 一键出片视频导出（v0.21/v0.28）与 MIDI/蓝牙脚踏控制（v0.24）。
- 更新 `wiki/domain/pitch-and-bending.md`（补充把位计算、音阶高亮与实时音高轨迹图）及 `wiki/index.md` 全局索引。

## [2026-11-27] docs | 补全程序内置新手引导、帮助弹窗与底部小贴士（v0.29）
- 更新 `src/components/HelpAndOnboarding.tsx`（中/英/日三语）：补全「标准/口琴高八度切换、把位与布鲁斯音阶高亮、实时音高轨迹图、可折叠舞台/多轨机架、预备拍与延迟校准、单轨 ±5ms 微调、720p 一键出片视频导出、MIDI/蓝牙脚踏控制与零代码 JSON 插件」等全部新功能说明。
- 版本号递增至 `v0.29`（`0.29.0`）。

## [2026-11-27] feat | 录音降噪与音频精修：前端噪声门与单轨淡入淡出（v0.30）
- 新增 `src/core/noiseGate.ts`（`NoiseGateProcessor`）：在录音前端平滑过滤呼吸、风扇与环境底噪，支持开关与 `-60dB ~ -25dB` 阈值调节。
- `AudioEngine.ts`、`projectSerializer.ts` 与 `TrackListPanel.tsx`：新增单轨 `fadeInMs` / `fadeOutMs` 淡入淡出包络（新录轨默认 `15ms / 30ms` 消除起音/收尾咔哒声，机架支持一键循环切换 `0~300ms`），实时试听、离线 WAV/MP3/视频导出及 `.harpproj` 存档全链路生效。
- 补充 `core.test.ts` 噪声门阈值衰减与放行单元测试，版本号递增至 `v0.30`（`0.30.0`）。

## [2026-11-27] feat | 安卓移动端 4-Tab 工作台与 Capacitor Android 工程初始化（v0.31）
- 初始化 Capacitor Android 原生工程（`capacitor.config.ts`、`android/`、`AndroidManifest.xml` 补充 `RECORD_AUDIO` 与 `MODIFY_AUDIO_SETTINGS` 权限），并新增 `.github/workflows/android-apk.yml` 实现云端自动构建 Debug APK。
- 新增 `src/components/MobileLayout.tsx`：提供顶部精简栏（口琴/调性底部选择器、电平条、开麦、桌面端切换）、底部 4-Tab 导航（舞台 / 录音 / 音色 / 更多）、大号圆形拇指录音键及全屏预备拍大字倒计时浮层。
- 更新 `HarmonicaVisualizer.tsx`、`HeaderBar.tsx` 与 `App.tsx`：窄屏或原生安卓端自动切换移动布局（支持手动切换桌面/移动视图），超过 10 孔口琴自动启用横向滑动视口并居中跟随高亮当前吹奏孔位。
- 版本号递增至 `v0.31`（`0.31.0`）。

## [2026-11-27] chore | 确立安卓版独立版本号规范（从 v0.10 起步）
- `src/core/version.ts` 新增 `ANDROID_APP_VERSION = 'v0.10'`，与桌面/Web 端 `APP_VERSION`（`v0.31`）独立迭代。
- `android/app/build.gradle` 设置 `versionCode 10`、`versionName "0.10"`；`MobileLayout.tsx` 底部显示 `HarpStudio Android v0.10`。

## [2026-11-27] ui | 强化浅色/深色全主题下口琴孔位吹奏高亮提示（桌面 v0.32 / 安卓 v0.11）
- 修复 `HarmonicaVisualizer.tsx` 在浅色/复古/插件主题下因 `bg-[#181d28]` 与 `bg-[#0c0e14]` 被 `index.css` 的 `!important` 覆盖导致孔位高亮背景失效的问题。
- 吹奏高亮时为当前孔位添加 2px 醒目边框、外发光、微放大（`scale-[1.04]`）、实心孔号底色、实心吹/吸音符胶囊与顶部方向徽标（`↑ 吹` / `↓ 吸` / `⤵ 压` / `⚡ 超` / `⇄ 推`），同步更新至桌面端（`v0.32`）与安卓端（`v0.11`）。

## [2026-11-27] feat | 插件化动态跟吹曲谱与练琴得分报告（桌面 v0.33 / 安卓 v0.12）
- 新增 `src/core/tabParser.ts`：孔位简谱解析器（`4 -4 5(2) | -3'(1.5)`）与 `PracticeScorer` 实时命中判定及 S/A/B/C 打分引擎。
- `pluginSystem.ts` 与 `usePluginSystem.ts`：新增 `tabs?: PluginTabSong[]` 扩展点（同步支持 `.harp-plugin.json` 曲谱包导入导出），并内置可开关插件 `BUILTIN_FOLLOW_ALONG_PLUGIN`（含《欢乐颂》《小星星》《布鲁斯压音练习》）。
- 新增 `src/components/FollowAlongPanel.tsx` 并接入 `HarmonicaVisualizer.tsx`、`App.tsx` 与 `MobileLayout.tsx`：支持选曲/自定义编谱、BPM 与预备拍、滚动谱面、舞台目标孔位虚线引导、练琴得分报告与一键导出 PNG 打卡图。
- 补充 `core.test.ts` 曲谱解析与评分单元测试，版本号更新为桌面 `v0.33` / 安卓 `v0.12`。

## [2026-11-27] feat | 升级为标准动态简谱跟吹，支持简谱导入与跨口琴自动孔位映射（桌面 v0.34 / 安卓 v0.13）
- `harmonicaMap.ts` 与 `tabParser.ts`：新增 `jianpuToMidi()`、`mapMidiToHarmonicaTarget()` 与 `parseJianpuTab()`，支持标准简谱（`1–7`、升降 `#/b`、低音 `,` / 高音 `'`、拍数 `(N)`、休止 `0`），按当前口琴类型、调性与调弦实时自动映射到对应孔位与吹/吸/推杆/压音动作。
- `FollowAlongPanel.tsx` 与 `pluginSystem.ts`：滚动谱面主显示标准简谱排版（带高低音点与升降号），下方显示实时映射孔位；新增「导入简谱（`.txt / .json`）」功能并持久化至本地。
- 更新 `core.test.ts` 十孔与半音阶简谱映射测试，版本号更新为桌面 `v0.34` / 安卓 `v0.13`。

## [2026-11-27] feat | 将节拍器模块插件化（builtin.metronome v1.0.0）
- `src/core/pluginSystem.ts` 与 `src/hooks/usePluginSystem.ts`：新增 `PluginMetronomePreset` 扩展点、`PluginManager.getEnabledMetronomePresets()` 及内置可开关插件 `BUILTIN_METRONOME_PLUGIN`（`builtin.metronome` v1.0.0，内置 12/8 布鲁斯 Shuffle、4/4 芝加哥摇摆、6/8 民谣摇曳三组节奏预设，同步支持 `.harp-plugin.json` 导入导出）。
- `src/components/MetronomeBar.tsx`、`src/App.tsx` 与 `src/components/MobileLayout.tsx`：桌面端（高级模式）与移动端均受 `metronomePluginEnabled` 控制显隐，关闭插件时自动停止节拍器发声，同时保留底层 `AudioEngine` 预备拍时钟以保障录音/跟吹预备拍正常运作。
- `src/core/__tests__/core.test.ts`：补充 `builtin.metronome` 开关与 `getEnabledMetronomePresets()` 单元测试；仅更新插件版本号，不递增主程序版本号。

## [2026-11-27] chore | 递增主程序版本号（桌面 v0.35 / 安卓 v0.14）
- 同步更新 `src/core/version.ts`、`package.json` 及 `harp-studio-android` 的 `package.json`、`android/app/build.gradle`（`versionCode 14`、`versionName "0.14"`）。

## [2026-11-27] feat | 新增 macOS 桌面版打包配置与 GitHub Actions 自动构建（v0.35）
- 新增 `build/entitlements.mac.plist`（启用 `com.apple.security.device.audio-input` 麦克风录音权限与 JIT/Hardened Runtime 支持）。
- `package.json` 新增 `dist:mac` 脚本及 `build.mac` / `build.dmg` 配置（支持 Apple Silicon `arm64` 与 Intel `x64`，输出 `HarpStudio-${version}-${arch}.dmg`，与桌面 Windows 版统一为 `v0.35` / `0.35.0`）。
- `electron/main.ts` 补充 macOS 首次启动麦克风权限请求（`systemPreferences.askForMediaAccess('microphone')`）。
- 新增 `.github/workflows/mac-dmg.yml`：支持手动触发或推送 `v*` 标签时在 `macos-latest` 自动构建 `.dmg` / `.zip` 并附带至 GitHub Release。

## [2026-11-27] feat | 将多轨叠录机架插件化（builtin.multitrack-rack v1.0.0）
- `src/core/pluginSystem.ts` 与 `src/hooks/usePluginSystem.ts`：新增内置可开关插件 `BUILTIN_MULTITRACK_RACK_PLUGIN`（`builtin.multitrack-rack` `v1.0.0`），并暴露 `multitrackRackPluginEnabled`。
- `src/App.tsx` 与 `src/components/MobileLayout.tsx`：桌面端（高级模式）与移动端均受 `multitrackRackPluginEnabled` 控制 `<TrackListPanel>` 显隐；停用仅隐藏面板，不清空底层 `AudioEngine` 已录制的音轨数据，单轨录制、试听与导出正常运作。
- `src/core/__tests__/core.test.ts`：补充 `builtin.multitrack-rack` 开关单元测试；仅更新插件版本号，不递增主程序版本号。

## [2026-11-27] build | 优化 Windows 打包形式为 NSIS 安装包 + 绿色解压 ZIP（v0.35）
- `package.json`：`build.win.target` 由 `["portable", "dir"]` 调整为 `["nsis", "zip"]`，新增 `nsis` 配置（支持自定义安装路径，产出 `HarpStudio-Setup-${version}.exe` 与绿色解压即用 `.zip`），消除单文件自解压带来的冷启动延迟与杀软重复扫描问题。
- 同步更新三语 `README.md` / `README.en.md` / `README.ja.md` 下载说明。

## [2026-11-30] refactor | 修复 P0 审查问题（非空断言、App.tsx Hook 拆分与 AudioEngine 解耦）
- `src/core/tabParser.ts`：消除 `PracticeScorer.recordFrame()` 中的 `match!` 非空断言，改为显式空值保护。
- 新增 `src/hooks/useAppPreferences.ts` 与 `src/hooks/useProjectAndExport.ts`：从 `src/App.tsx` 抽离界面偏好/主题/多语言持久化逻辑与工程读写/音视频导出逻辑，大幅精简 `App.tsx` 体积并稳定回调引用。
- 新增 `src/audio/mixRenderer.ts` 并更新 `src/audio/AudioEngine.ts`：抽离离线混音渲染器 `renderOfflineMix()` 与淡入淡出包络工具函数，同时为 `AudioEngine` 增加 `AudioEngineState`（`idle | ready | recording | error`）状态机、`getState()`、`getLastError()` 及 `ensureContext()` 异常捕获。

## [2026-11-30] refactor | 修复 P1 审查问题（清理旧包、扩充单元测试与 UI 组件拆分）
- 清理 `release/` 目录下 10 个已废弃的旧版 `HarpStudio-Portable-*.exe` 构建产物（释放约 820MB 空间）。
- 新增 `src/core/__tests__/modules.test.ts`：补充 `NoiseGateProcessor`、`encodeWav`、`projectSerializer` 与 `pluginSystem` JSON 边界校验单元测试。
- 新增 `src/components/MobileMoreTab.tsx` 精简 `MobileLayout.tsx`，并将 `HarmonicaVisualizer.tsx` 中的孔位高亮逻辑抽离为纯函数 `computeHoleHighlightStyle()`。

## [2026-11-30] chore | 修复 P2 审查问题（安全审计、依赖锁版、分包优化与模块警告消除）
- 通过官方源执行 `npm audit --registry https://registry.npmjs.org --omit=dev`，确认运行时依赖 0 漏洞。
- 三端 `package.json` 补充 `author` 元数据，并将桌面端（Win/Mac）`electron` 版本锁定为 `33.4.11`。
- 三端将 `postcss.config.js` 重命名为 CommonJS 格式 `postcss.config.cjs`，消除构建与测试时的 `MODULE_TYPELESS_PACKAGE_JSON` 警告。
- 三端 `vite.config.ts` 配置 `manualChunks`（独立拆分 `react` 与 `icons`），消除 Vite 500kB chunk 体积告警。
- 核查确认 `capacitor.config.ts` 仍被主仓 `.github/workflows/android-apk.yml` 引用，故予以保留以保障工作流兼容。

## [2026-11-30] chore | 发布三端新版本（桌面 Win/Mac v0.36 / 安卓 v0.15）
- 汇集 P0/P1/P2 全面审查重构与质量提升：消除 `tabParser.ts` 非空断言、拆分 `useAppPreferences` / `useProjectAndExport` / `mixRenderer` / `MobileMoreTab`、新增 `AudioEngine` 状态机与 `modules.test.ts`（总计 26 项单元测试全部通过）、锁定 `electron@33.4.11` 并优化 Vite 分包消除全部构建警告。
- 版本号递增至桌面端 `v0.36`（`0.36.0`）与安卓端 `v0.15`（`0.15.0`，`versionCode 15`）。

## [2026-11-30] chore | 统一全端版本号规范（Win / Mac / Android 统一为 v0.36）
- 不再区分桌面端与移动端独立版本号：`src/core/version.ts` 中 `ANDROID_APP_VERSION` 直接引用 `APP_VERSION`（`v0.36`）。
- 同步更新 `harp-studio-android/package.json`（`0.36.0`）与 `android/app/build.gradle`（`versionCode 36`、`versionName "0.36"`）。

## [2026-11-30] feat | 持久化内置插件开关状态并支持停用自动回退
- `src/hooks/usePluginSystem.ts`：新增 `harpstudio_builtin_plugin_states_v1` 持久化存储，启动时恢复内置与社区插件的启用/停用偏好，不再每次重启重置。
- `src/hooks/useAppPreferences.ts` 与 `src/App.tsx`：停用或卸载当前正在使用的主题、DSP 音色或调弦插件时，自动平滑回退至系统主题 / 清亮民谣预设 / 标准调弦，防止界面样式或下拉选项失效。

## [2026-11-30] ui | 打磨插件中心卡片能力标签与内置插件 JSON 模板导出
- `src/components/PluginManagerModal.tsx`：新增 `getPluginCapabilityTags()`，为每个插件展示贡献能力标签（音色 / 主题 / 调弦 / 简谱 / 节拍预设 / 快捷动作 / 音高钩子 / 工作台模块）。
- 补全 `tabs` 与 `metronomePresets` 的 `.harp-plugin.json` 导出支持，内置插件亦支持一键「导出模板」供二次创作。

## [2026-11-30] feat | 升级节拍器插件预设与激活态高亮（builtin.metronome v1.1.0）
- `src/core/pluginSystem.ts`：`BUILTIN_METRONOME_PLUGIN` 升级至 `v1.1.0`，新增 `4/4 民谣标准`（90 BPM）、`3/4 华尔兹`（108 BPM）、`4/4 放克切分`（100 BPM），共计 6 组口琴常用节奏预设。
- `src/components/MetronomeBar.tsx`：支持自动识别并高亮当前激活的节奏预设（手动修改 BPM/拍号/细分/音色后自动恢复未选中状态）；仅更新插件版本号，不递增主程序版本号。

## [2026-11-30] feat | 升级准音率统计插件支持易跑偏孔位分析（builtin.pitch-accuracy-tracker v1.1.0）
- `src/core/pluginSystem.ts`：`createAccuracyTrackerPlugin()` 升级至 `v1.1.0`，新增分孔位/吹吸动作音分偏差统计与 `weakestHoles`（Top3 易跑偏孔位及平均音分偏差），并在状态栏报告中直接展示。
- `src/core/__tests__/modules.test.ts`：补充 `createAccuracyTrackerPlugin` 易跑偏孔位统计与重置单元测试；仅更新插件版本号，不递增主程序版本号。

## [2026-11-30] fix | 修复深色模式下节拍器预设下拉菜单白底浅黄字对比度异常
- `src/index.css`：为各主题补充 `color-scheme`（暗色/复古/插件主题为 `dark`，亮色为 `light`），并统一 `select option` 使用 `--hs-panel` 背景与 `--hs-text` 前景色。
- `src/components/MetronomeBar.tsx`：为节拍预设 `<option>` 显式指定高对比度底色与文字颜色，解决 Windows Electron/Chromium 原生下拉弹出白底看不清的问题。

## [2026-11-30] docs | 同步更新 wiki 架构文档以匹配当前代码实现
- 更新 `wiki/architecture/plugin-system.md`：补全 `tabs`、`metronomePresets` 两类扩展点、6 个内置可开关插件矩阵、开关持久化与停用自动回退机制说明。
- 更新 `wiki/architecture/tech-stack.md`：将「规划目录」更新为当前实际代码结构（`src/hooks/`、`mixRenderer.ts`、`MobileMoreTab.tsx`、27 项单元测试及 Win/Mac/Android 统一 `v0.36` 三端体系）。

## [2026-11-30] chore | 发布全端 v0.37（插件能力全面打磨与深色模式修复）
- 统一递增 Windows / macOS / Android 全端版本号至 `v0.37`（`0.37.0`，安卓 `versionCode 37`）。
- 汇总发布插件打磨内容（开关状态持久化、停用自动回退、`builtin.metronome` `v1.1.0`、`builtin.pitch-accuracy-tracker` `v1.1.0`、插件中心能力标签与内置模板导出）、深色模式下拉菜单修复及 `wiki/` 架构文档同步。

## [2026-11-30] feat | 借鉴 BBQE 升级动态简谱跟吹插件（builtin.follow-along-practice v1.1.0）
- `src/components/FollowAlongPanel.tsx` 与 `src/core/tabParser.ts`：
  - 新增 **卡拉OK式音符内部扫光进度**（按音符时值从左到右实时填充 `0% → 100%`）。
  - 升级 `JianpuGlyph` **标准简谱节奏排版**：支持八分/十六分单双减时线、附点（`·`）与长音增时线（`-`）。
  - 新增 **0.5x / 0.75x / 1.0x / 1.25x 倍速跟吹**、**点击音符框选 A-B 片段循环** 与 **一键升降八度（`-8va / 原调 / +8va`）移调映射**。
- `src/core/pluginSystem.ts`：`BUILTIN_FOLLOW_ALONG_PLUGIN` 升级至 `v1.1.0`；`core.test.ts` 补充移调映射单元测试；仅更新插件版本号，不递增主程序版本号。

## [2026-11-30] feat | 完成 BBQE 动态简谱第二阶段升级（builtin.follow-along-practice v1.2.0）
- 新增 `src/audio/guideSynth.ts`（`GuideMelodySynth`）：基于 Web Audio 三角波+平滑包络合成柔和示范旋律引导音，跟吹时支持实时开关。
- `src/components/FollowAlongPanel.tsx`、`src/App.tsx` 与 `src/components/MobileLayout.tsx`：新增「伴奏同步」开关，开启后跟吹开始/结束自动联动已导入伴奏的播放与时间轴进度。
- `src/core/pluginSystem.ts`：`BUILTIN_FOLLOW_ALONG_PLUGIN` 升级至 `v1.2.0`；仅更新插件版本号，不递增主程序版本号。

## [2026-11-30] feat | 扩充内置简谱示范曲库并支持简谱包分享导出（builtin.follow-along-practice v1.3.0）
- `src/core/pluginSystem.ts`：`BUILTIN_FOLLOW_ALONG_PLUGIN` 升级至 `v1.3.0`，新增《送别》《茉莉花》《卡农主题》3 首示范简谱，共计 6 首覆盖十孔、半音阶与 24 孔复音。
- `src/components/FollowAlongPanel.tsx`：新增「分享」按钮，支持将当前/自编简谱一键导出为 `.harp-plugin.json` 曲谱包；仅更新插件版本号，不递增主程序版本号。

## [2026-11-30] feat | 完成 BBQE 动态简谱第三阶段升级（builtin.follow-along-practice v1.4.0）
- `src/core/tabParser.ts`：保留 `|` 小节分割信息（`measureIndex`），新增 `PracticeScorer.getNoteLiveStatus()` 实时返回 `hit | miss | pending`。
- `src/components/FollowAlongPanel.tsx`：新增竖向小节线与 `M1/M2` 小节号、已吹音符右上角实时 `✓/✗` 命中标记，以及一键全屏「沉浸跟吹」舞台模式（放大简谱 + 底部大字目标孔位与实时吹奏音分看板）。
- `src/core/pluginSystem.ts`：`BUILTIN_FOLLOW_ALONG_PLUGIN` 升级至 `v1.4.0`；`core.test.ts` 补充小节索引与实时命中状态测试；仅更新插件版本号，不递增主程序版本号。

## [2026-11-30] feat | 增强动态简谱移调灵活性（±1 半音、±24 跨度与一键音域适配，builtin.follow-along-practice v1.5.0）
- `src/core/tabParser.ts`：新增 `findBestTransposeForTab()`，自动评估 `-24 ~ +24` 半音候选移调，优先挑选缺音最少、压音最少且最接近原调的移调方案。
- `src/components/FollowAlongPanel.tsx`：移调工具栏新增 `-1 / +1` 逐半音微调与一键「适配」按钮（存在缺音时高亮提醒）。
- `src/core/pluginSystem.ts`：`BUILTIN_FOLLOW_ALONG_PLUGIN` 升级至 `v1.5.0`；`core.test.ts` 补充 `findBestTransposeForTab` 单元测试。

## [2026-11-30] feat | 动态简谱支持口琴调性、曲谱调性与移调联动的固定调简谱显示（builtin.follow-along-practice v1.6.0）
- `src/core/tabParser.ts`：新增 `songKey` 参数与 `fixedDo`（`1=C` 固定调简谱）字段，`parseJianpuTab()` 与 `findBestTransposeForTab()` 基于「曲谱原调 `songKey` + 移调半音 `transposeSemitones`」计算真实音高并同步映射到当前口琴调性（`harpKey`）。
- `src/components/FollowAlongPanel.tsx`、`src/App.tsx` 与 `src/components/MobileLayout.tsx`：新增「口琴调性选择」「曲谱调性（`谱 1=?`）选择」与「固定调 / 首调」切换（默认固定调），调整移调或曲谱调性时动态谱实时更新为正确的固定调简谱及对应孔位。
- `src/core/pluginSystem.ts`：`PluginTabSong` 新增可选 `key?: HarmonicaKey`，`BUILTIN_FOLLOW_ALONG_PLUGIN` 升级至 `v1.6.0`；`core.test.ts` 补充固定调转换与移调联动测试。

## [2026-11-30] feat | 新增「卡点等音」新手模式与休止符/换气可视化（builtin.follow-along-practice v1.7.0）
- `src/core/tabParser.ts`：新增休止符事件（`isRest: true`），抽离共用命中判定 `isPitchMatchForNote()`，并在 `PracticeScorer.buildReport()` 中自动跳过休止符，确保停顿不扣分。
- `src/components/FollowAlongPanel.tsx`：新增「卡点等音」模式开关（吹对目标音稳定 4 帧后自动推进下一音，遇休止符自动计时跨过），并在动态简谱上渲染虚线休止符卡片与 `换气 V` 提示。
- `src/core/pluginSystem.ts`：`BUILTIN_FOLLOW_ALONG_PLUGIN` 升级至 `v1.7.0`；`core.test.ts` 同步覆盖休止符解析与非惩罚评分测试。

## [2026-11-30] feat | 新增多行谱面/歌词、点音试听与单曲历史最佳记录（builtin.follow-along-practice v1.8.0）
- `src/core/tabParser.ts`：支持简谱音符后缀 `[歌词]` 解析（如 `1[一] 2[二]`）并在谱面卡片下方渲染。
- `src/components/FollowAlongPanel.tsx`：
  - 新增「单行滚动 / 多行谱面」视图切换（每 4 小节自动换行）。
  - 新增「点音试听」开关（默认开启，非练习状态下点击音符即可试听对应实际音高）。
  - 新增 `harpstudio_practice_pb_v1` 单曲历史最佳成绩（PB）、累计练习次数与近 5 次分数趋势展示。
- `src/core/pluginSystem.ts`：`BUILTIN_FOLLOW_ALONG_PLUGIN` 升级至 `v1.8.0`；`core.test.ts` 补充歌词解析测试。

## [2026-11-30] feat | 完善动态简谱导入导出调性、自编曲谱保存/删除与固定调报告（builtin.follow-along-practice v1.9.0）
- `src/core/tabParser.ts`：新增 `parseJianpuTextMeta()`（导入 `.txt` 简谱时自动识别 `1=G` 调号与 `BPM=96`），并更新 `PracticeScorer.buildReport()` 支持按 `fixed | movable` 模式输出对应「重点练习建议」。
- `src/components/FollowAlongPanel.tsx`：分享导出 `.harp-plugin.json` 补全 `key: songKey`；编谱区新增「保存到曲库」与自建/导入曲目「删除」按钮，形成完整曲库增删闭环。
- `src/core/pluginSystem.ts`：`BUILTIN_FOLLOW_ALONG_PLUGIN` 升级至 `v1.9.0`；`core.test.ts` 补充 `parseJianpuTextMeta` 单元测试。

## [2026-11-30] feat | 新增伴奏前奏偏移对齐与动态谱工具栏分组收纳（builtin.follow-along-practice v1.10.0）
- `src/components/FollowAlongPanel.tsx`：伴奏同步新增「前奏偏移 (s)」微调与一键「对齐」当前播放位置按钮，解决带前奏伴奏抢拍问题；将辅助参数（BPM/倍速/多行/卡点/试听/示范音/伴奏偏移/预备拍）收纳至可折叠二级工具条，手机与窄屏布局更清爽。
- `src/core/pluginSystem.ts`：`BUILTIN_FOLLOW_ALONG_PLUGIN` 升级至 `v1.10.0`；仅更新插件版本号，不递增主程序版本号。

## [2026-11-30] feat | 新增渐进加速、和弦伴奏合成与口琴技巧记号（builtin.follow-along-practice v1.11.0）
- `src/core/tabParser.ts` & `src/audio/guideSynth.ts`：支持独立和弦记号（`[C]` / `[Am]` / `[G7]`）与 `chordNameToMidiNotes()` + `playChord()` 自动和弦伴奏合成；支持震音（`5~`）、滑音（`/6` 或 `3/6`）与双音（`3+5`）技巧记号解析与渲染。
- `src/components/FollowAlongPanel.tsx`：A-B 循环新增「渐进加速」开关（单轮命中率 >= 85% 自动提速 +5 BPM），新增「和弦伴奏」开关与和弦/技巧卡片徽章。
- `src/core/pluginSystem.ts`：`BUILTIN_FOLLOW_ALONG_PLUGIN` 升级至 `v1.11.0`；`core.test.ts` 补充和弦与技巧解析单元测试。

## [2026-11-30] feat | 新增 .mid / .midi 文件直接导入转动态简谱（builtin.follow-along-practice v1.12.0）
- 新增 `src/core/midiParser.ts`（`midiBytesToJianpu`）：纯 TypeScript 零依赖解析 SMF Format 0/1 标准 MIDI 文件，自动提取主旋律音轨、过滤打击乐、提取速度 BPM、量化节拍与休止并转换为标准动态简谱文本。
- `src/components/FollowAlongPanel.tsx`：「导入简谱」支持直接选择 `.mid` / `.midi` 文件导入。
- `src/core/pluginSystem.ts`：`BUILTIN_FOLLOW_ALONG_PLUGIN` 升级至 `v1.12.0`；`src/core/__tests__/modules.test.ts` 补充 SMF MIDI 解析单元测试。

## [2026-11-30] feat | 落地五项差异化核心功能（伴奏测调、压音曲线复盘、720p 简谱字幕、在线仓库、踏板快捷键）
- 新增 `src/core/keyDetector.ts`（`detectBackingKey`）：基于 Goertzel 色度特征与 Krumhansl-Schmuckler 轮廓的纯前端伴奏自动测调，导入伴奏后在 `WaveformPanel` 推荐 1 把位 / 2 把位口琴调性并支持一键同步。
- 升级 `src/core/tabParser.ts`（`PracticeScorer.buildReport().pitchCurve`）与 `src/components/FollowAlongPanel.tsx`：跟吹报告新增「目标音高台阶线 vs 实吹音高轨迹」SVG 复盘对比图。
- 升级 `src/audio/VideoExporter.ts`、`src/hooks/useProjectAndExport.ts` 与 `src/App.tsx`：720p 导出视频支持在底部自动叠加卡拉OK滚动简谱与歌词字幕。
- 升级 `src/core/pluginSystem.ts`（`parsePluginCatalogJson`、`BUILTIN_FOLLOW_ALONG_PLUGIN` 升至 `v1.13.0`）与 `src/components/PluginManagerModal.tsx`：支持 `.harp-plugin.json` 直链与在线仓库 `index.json` 一键拉取安装。
- 升级 `src/components/FollowAlongPanel.tsx`：新增双手持琴快捷键（`Space` 启停、`R` 重练）与蓝牙翻页踏板（`PageDown`/`PageUp`/`←`/`→`）联动；`modules.test.ts` 补充相应单元测试。

## [2026-11-30] feat | 新增 Punch-In 局部补录、一键智能母带润色与多段 Take 自动切片
- 新增 `src/core/audioAnalysis.ts`：`analyzeTrackForMastering()` 自动分析干声峰值、动态范围、低频轰鸣与高频刺耳能量，生成专属母带预设；`detectAudioTakes()` 按静音停顿自动切分多遍吹奏 Take。
- 升级 `src/audio/AudioEngine.ts`：新增 `smartMasterTrack()`、`splitTrackIntoTakes()` 与 `startPunchInRecording()`（2s 预滚播放 → A 点自动切入录音 → B 点自动停止并按延迟补偿对齐）。
- 升级 `src/components/TrackListPanel.tsx` 与 `src/App.tsx`：多轨机架新增「母带」「切Take」快捷操作，录音区新增「A-B 局部补录」入口；`modules.test.ts` 补充母带分析与 Take 切分单元测试。

## [2026-11-30] feat | 新增「听音找孔 & 压音肌肉记忆训练」内置插件并发布全端 v0.38
- 新增 `src/core/earTraining.ts` 与 `src/components/EarTrainingPanel.tsx`：支持压音/推杆专项、基础单音听辨与二音短句记忆三种闯关模式，实时检测吹奏命中与压音准度，并持久化生成各孔位准确率热力图。
- 升级 `src/core/pluginSystem.ts` 与 `src/hooks/usePluginSystem.ts`：注册可开关内置插件 `BUILTIN_EAR_TRAINING_PLUGIN`（`builtin.ear-training v1.0.0`），并将 `BUILTIN_MULTITRACK_RACK_PLUGIN` 升级至 `v1.1.0`。
- 统一递增 Windows / macOS / Android 全端版本号至 `v0.38`（`0.38.0`，安卓 `versionCode 38`）；`modules.test.ts` 补充听音训练单元测试。

## [2026-11-30] fix | 修复全面审查发现的 4 项 P1 边界与三端一致性问题
- `src/components/MobileLayout.tsx` & `src/App.tsx`：对齐移动端多轨「母带」「切Take」、`EarTrainingPanel` 听音训练与 `FollowAlongPanel` 视频简谱字幕联动。
- `src/components/FollowAlongPanel.tsx`：全局快捷键/踏板监听排除打开的模态弹窗（插件中心/帮助/得分报告等），防止弹窗期间误触。
- `src/App.tsx`：`punchInPhase !== 'idle'` 时禁用主录音按钮并拦截 `handleToggleRecord`，防止局部补录预滚期间冲突。
- `src/components/PluginManagerModal.tsx` & `src/components/EarTrainingPanel.tsx`：限制在线插件仅允许 `http://` / `https://` 协议；清理听音训练二音短句定时器防止快速切题串音。

## [2026-11-30] refactor | 完成 P2 组件拆分（抽离练琴得分报告弹窗与自编简谱编辑器）
- 新增 `src/components/PracticeReportModal.tsx` 与 `src/components/FollowAlongCustomEditor.tsx`：从 `FollowAlongPanel.tsx` 中抽离打卡成绩单 Canvas 渲染、SVG 音高复盘曲线弹窗与自编简谱编辑器，精简主面板约 320 行代码。

## [2026-11-30] docs | 更新三语使用帮助、新手引导与滚动小提示至 v0.38
- 更新 `src/components/HelpAndOnboarding.tsx`：补充伴奏智能测调、Punch-In A-B 局部补录、720p 视频动态简谱字幕、在线插件仓库、动态简谱跟吹（`.mid` 导入/压音曲线/踏板快捷键）、听音找孔训练及多轨「母带」「切Take」的中/英/日三语说明。

## [2026-11-30] feat | 全面升级后期效果器链与多轨混音（Delay、三模式混响、声像 Pan、A/B 对比）
- 升级 `src/core/dspPresets.ts` 与 `src/audio/DspChain.ts`：正式接通带低通阻尼的 `DelayNode` 延迟反馈环路（芝加哥布鲁斯默认 95ms Slapback 回声），新增混响 `preDelayMs` 预延迟、高频阻尼滤波与 `plate / hall / spring` 三种脉冲空间模型。
- 升级 `src/audio/AudioEngine.ts`、`src/audio/mixRenderer.ts` 与 `src/components/TrackListPanel.tsx`：多轨机架新增单轨左右声像 `Pan (L/C/R)` 控制，实时播放与离线 WAV/MP3 混音同步生效。
- 升级 `src/components/PresetPanel.tsx`：新增「A/B 对比」干湿旁路（Bypass）一键切换，并在调音台开放混响空间、混响预延迟、延迟回声与延迟反馈参数调节。

## [2026-11-30] chore | 发布全端 v0.39（后期效果器链与多轨声像混音升级）
- 统一递增 Windows / macOS / Android 全端版本号至 `v0.39`（`0.39.0`，安卓 `versionCode 39`），同步将 `builtin.multitrack-rack` 升至 `v1.2.0`、`builtin.jazz-ballad-pack` 升至 `v1.1.0`。

## [2026-11-30] feat | 借鉴 Audacity 新增采样级 FFT 频谱降噪与导出 -14 LUFS 响度标准化
- 新增 `src/core/spectralNoiseReduction.ts`：纯前端基-2 FFT 频谱降噪（`estimateNoiseProfile`、`estimateNoiseProfileAuto`、`applySpectralNoiseReduction`），支持 1.2s 环境底噪采样与单轨 STFT 频域平滑扣除。
- 新增 `src/core/loudnessNormalizer.ts`：`measureIntegratedLufs` 与 `normalizeAudioChannelsToLufs`（-14 LUFS 标准化 + -1dB 软限幅防削波）。
- 升级 `src/audio/AudioEngine.ts`、`src/components/TrackListPanel.tsx`、`src/components/MobileLayout.tsx` 与 `src/App.tsx`：新增「采样底噪」按钮、多轨「降噪」按钮与「导出响度标准化 (-14 LUFS)」开关；`modules.test.ts` 补充对应单元测试。

## [2026-11-30] feat | 新增单轨波形框选修音、De-Clicker 消咔哒并发布全端 v0.40
- 新增 `src/core/audioEditing.ts`：`silenceAudioRegion`（选区静音）、`trimAudioRegion`（选区裁剪）与 `removeClicksDeClicker`（瞬态咔哒/口水音消除）。
- 升级 `src/audio/AudioEngine.ts`、`src/components/TrackListPanel.tsx`、`src/components/MobileLayout.tsx` 与 `src/App.tsx`：多轨机架新增「修音」波形拖拽框选条（支持选区静音、保留选区裁剪与一键「消咔哒」），`builtin.multitrack-rack` 升至 `v1.3.0`。
- 同步更新 `src/components/HelpAndOnboarding.tsx` 三语帮助与小提示，全端递增至 `v0.40`（`0.40.0`，安卓 `versionCode 40`）；`modules.test.ts` 补充相应单元测试。

## [2026-11-30] feat | 借鉴 Audacity Label Track 新增伴奏「段落标签」与一键吸附 AB 循环/补录
- 升级 `src/core/projectSerializer.ts` 与 `src/hooks/useProjectAndExport.ts`：新增 `BackingSectionMarker` 模型并支持 `.harpproj` 工程往返保存与恢复。
- 升级 `src/components/WaveformPanel.tsx`、`src/App.tsx` 与 `src/components/MobileLayout.tsx`：支持在波形上方标记「前奏 / 主歌 / 副歌 / 间奏 / Solo / 自定义」段落标签，点击标签即可一键将 A-B 循环与 Punch-In 补录区间吸附到该段落并跳转播放；`modules.test.ts` 补充工程往返单元测试。

## [2026-11-30] chore | 发布全端 v0.41（伴奏段落标签与一键吸附循环/补录）
- 统一递增 Windows / macOS / Android 全端版本号至 `v0.41`（`0.41.0`，安卓 `versionCode 41`）。

## [2026-11-30] ci | 补全全端 GitHub Actions 自动打包与 Release 发布流水线
- 新增 `.github/workflows/win-release.yml`：推送 `v*` 标签后云端自动执行 `typecheck / test / build / electron-builder --win` 并上传 `.exe` 与 `.zip` 至 GitHub Release。
- 升级 `harp-studio-android/.github/workflows/android-apk.yml`：自动构建并命名 `HarpStudio-Android-<tag>.apk`，推送 `v*` 标签后自动挂载至 GitHub Release；同步优化 `mac-dmg.yml` 自动生成 Release 说明。

## [2026-11-30] fix | 强化桌面端音频输出唤醒与新增输出设备切换 / 试音功能
- `electron/main.ts`（Win/Mac）：新增 `app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')`，避免 `AudioContext` 挂起导致 Windows 音量合成器会话置灰锁定。
- `src/audio/AudioEngine.ts`、`src/components/HeaderBar.tsx` 与 `src/App.tsx`：新增 `listOutputDevices()`、`setOutputDevice()`（`setSinkId`）与 `playTestTone()`，顶部栏新增输出设备下拉选择与「试音」按钮，并在 `startMic()` 中显式 `await ctx.resume()`。

## [2026-11-30] chore | 发布全端 v0.42（音频输出唤醒、设备切换与试音功能）
## [2026-12-02] ui | 完成桌面端 UI 美化改版（Phase 1 + Phase 2）
- 升级 `src/index.css`：引入细微玻璃高光描边（`rgba(255,255,255,0.08)`）、渐变暗色工作台卡片层次与全局自定义发光滑块样式。
- 重构 `src/components/HeaderBar.tsx`：将多组原生下拉框收纳为居中的「口琴配置胶囊」与右侧「设备/偏好」弹出面板，顶部瘦身为单行专业音频工作站工具栏。
- 升级 `src/components/WaveformPanel.tsx`：将离散柱状波形升级为高精度对称 Canvas 连续包络波形（含已播放青色渐变与段落标签轨道）。
- 升级 `src/components/HarmonicaVisualizer.tsx`：在桌面端孔位舞台上方新增拟真拉丝金属口琴 SVG 模型（支持吹气青色 / 吸气琥珀金实时光效及半音阶推杆指示）。
- 升级 `src/App.tsx`：新增「动态简谱跟吹 / 听音找孔训练 / 多轨叠录机架 / 全部平铺 / 收起专注一屏」工作台选项卡，避免纵向无限堆叠。

## [2026-12-02] ui | 深度打磨桌面端视觉细节（DSP 分组机架、音高发光曲线、紧凑录音导出坞）
- 升级 `src/components/PresetPanel.tsx`：为预设卡片新增激活态光点与混响/延迟徽章，并将展开后的调音台分为「滤波与均衡」「动态与过载」「空间混响与延迟」三组硬件机架风格。
- 升级 `src/components/HarmonicaVisualizer.tsx`：实时音高轨迹曲线增加柔和发光投影、渐变阴影填充与当前音高光点。
- 升级 `src/App.tsx` 与 `src/index.css`：将录音校准/降噪门/LUFS 参数收纳为可展开摘要条，同步适配亮色与复古主题滑块样式。

## [2026-12-02] ui | 重绘 3D 拉丝金属口琴 SVG 模型并统一孔位音符排版
- 升级 `src/components/HarmonicaVisualizer.tsx`：重写 3D 弧形拉丝金属盖板、黄铜侧耳沉头螺丝、深邃琴格音孔与径向光晕滤镜（`feGaussianBlur`），并去除桌面端多余孔位方框边框，使音符与琴孔精确对齐。

## [2026-12-02] ui | 移除孔位舞台上方 3D SVG 口琴模型并恢复清晰孔位网格卡片
- 调整 `src/components/HarmonicaVisualizer.tsx`：移除桌面端孔位舞台上方的 3D 拉丝金属口琴 SVG 渲染图，恢复带边框的紧凑孔位卡片网格样式，聚焦实时吹吸与压音指示。

## [2026-12-02] chore | 发布全端 v0.43（桌面端 UI 视觉重塑与专业工作台升级）
- 统一递增 Windows / macOS / Android 全端版本号至 `v0.43`（`0.43.0`，安卓 `versionCode 43`），同步推送三端仓库并触发 GitHub Release 自动打包。

## [2026-12-02] ui | 深度打磨桌面端 DAW 通道条、沉浸式标题栏与孔位试音交互
- 升级 `electron/main.ts`（Win/Mac）与 `src/components/HeaderBar.tsx`：启用沉浸式暗色标题栏（Windows `titleBarOverlay` / macOS `hiddenInset`）并配置拖拽区，使顶部工具栏与系统窗口按钮无缝融合。
- 重构 `src/components/TrackListPanel.tsx`：将多轨列表升级为两段式 DAW 通道条卡片，加入通道序号徽标、硬件发光感 `M / S` 按键、渐变波形轨与紧凑推子机架组。
- 升级 `src/components/HarmonicaVisualizer.tsx` 与 `src/index.css`：为激活琴孔增加吹/吸气双色呼吸光晕动画，并支持点击琴孔音符直接合成试听该孔音高。

## [2026-12-02] ui | 完善亮色/复古主题深层适配与导出坞/展开动效细节
- 升级 `src/index.css`：补全亮色（Light）与复古（Vintage）主题对新版 DAW 通道条、机架舱、琴孔卡片及悬停态的深层变量映射，并新增 `.hs-fade-in` 面板展开过渡动画。
- 优化 `src/App.tsx` 与 `src/components/TrackListPanel.tsx`：为录音/试听/WAV/MP3/视频导出按键补充按压触感反馈、阴影层次与禁用态提示，为修音展开条启用平滑过渡动画。

## [2026-12-02] fix | 前端全面体检并修复标题栏主题同步、弹窗拖拽区与亮色对比度
- 修复 `electron/main.ts`、`electron/preload.ts`、`src/adapters/platformAdapter.ts` 与 `src/components/HeaderBar.tsx`：切换亮色/复古/暗色主题时同步更新 Electron 窗口 `titleBarOverlay` 配色，并为顶部弹窗面板补充 `.hs-titlebar-no-drag` 与 `.hs-fade-in`，防止点击弹窗空白处误触发窗口拖拽。
- 修复 `src/index.css`：加深亮色（Light）模式下 `text-amber-300/400` 与 `text-violet-300/400` 的文字对比度，确保通道条与调性徽标清晰可读。

## [2026-12-02] fix | 后端（Electron 主进程与音频核心）全面检查与健壮性加固
- 审计 `src/audio/` 与 `src/core/` 核心算法模块：混音离线渲染、-14 LUFS 响度标准化、DSP 链路与 40 项单元测试全部通过，边界条件健壮。
- 加固 `electron/main.ts`（同步至 `harp-studio-mac`）：
  - 新增 `mainWindow.on('closed', ...)` 与 `getActiveWindow()`（`!isDestroyed()` 校验），防止 macOS 关窗重开后 IPC 触发 `Object has been destroyed` 异常。
  - 新增 `setWindowOpenHandler`，将外部 `http(s)://` 链接安全交由系统默认浏览器打开并拦截未受控弹窗。
  - 为 `dialog:openAudioFile` / `dialog:saveAudioFile` / `dialog:openProjectFile` / `dialog:saveProjectFile` 绑定父窗口模态引用并补充 `try/catch` 与参数判空保护。

## [2026-12-02] ui | 节拍器硬件 LED 化与五大弹窗玻璃态统一升级
- 升级 `src/components/MetronomeBar.tsx`：将拍点指示灯升级为带凹槽阴影与双色光环的硬件 LED 灯珠，BPM 控制区收纳入机架控制舱，并为 `Tap` 测速按钮增加点击瞬时脉冲反馈。
- 统一 `PluginManagerModal.tsx`、`PracticeReportModal.tsx`、`CircleOfFifthsModal.tsx`、`PedalConfigModal.tsx` 与 `HelpAndOnboarding.tsx`：全面启用 `backdrop-blur-md` 磨砂遮罩、`.hs-fade-in` 弹出过渡动画与 `border-white/[0.08]` 玻璃态微描边。

## [2026-12-02] fix | 修复亮色/复古主题下简谱设置条半透明深色背景对比度异常
- 修复 `src/index.css`：将 `bg-[#0c0e14]/80`、`bg-[#0c0e14]/98`、`bg-[#141821]/95`、`bg-[#080a0f]`、`bg-[#0f1219]` 纳入亮色/复古/插件主题变量映射，解决跟吹设置条在亮色模式下黑底深字看不清的问题。

## [2026-12-02] ui | 简谱跟吹台降噪瘦身与听音训练仪表盘升级
- 升级 `src/components/FollowAlongPanel.tsx`：精简顶栏，将低频的导入简谱、编谱、分享、八度/半音移调与重复 BPM 框统一收纳入带 `.hs-fade-in` 动画的「设置与曲谱」折叠抽屉，主操作区聚焦曲目、调性与「开始跟吹」。
- 升级 `src/components/EarTrainingPanel.tsx`：新增「总命中率 %」与发光「连胜」徽标仪表盘，为闯关、重播、跳过按钮与目标音卡片增加发光层次及按压回弹反馈。

## [2026-12-02] fix | 修复非最大化窗口下插件中心等弹窗关闭按钮无法点击的问题
- 修复 `PluginManagerModal.tsx`、`PracticeReportModal.tsx`、`CircleOfFifthsModal.tsx`、`PedalConfigModal.tsx` 与 `HelpAndOnboarding.tsx`：为全屏弹窗遮罩补充 `hs-titlebar-no-drag` 与 `pt-10` 顶部安全区（避开 Electron 36px 沉浸式标题栏热区），并为插件中心补充点击遮罩及按 `Esc` 关闭支持。

## [2026-12-02] ui | 浮动 Toast、全局拖拽伴奏、跟吹音准徽标与同屏视野压缩
- 升级 `src/App.tsx`：新增右下角浮动玻璃胶囊 Toast 通知（2.8s 自动淡出）、全局音频文件拖入半透明高光遮罩（支持直接拖入 MP3/WAV/FLAC 等加载伴奏），并收紧主工作台容器（`max-w-7xl gap-3.5 px-5 py-4`）以提升 1080p/900p 同屏视野。
- 升级 `src/components/WaveformPanel.tsx` 与 `src/components/TrackListPanel.tsx`：适度压缩波形区高度（`h-20`），并在空轨道状态卡片补充快捷键微提示（`Space`、`R`、拖拽加载）。
- 升级 `src/components/FollowAlongPanel.tsx`：为当前激活音符卡片增加脉冲外框与实时音准偏差微指示（`✓` / `▲` / `▼`）。

## [2026-12-02] chore | 发布全端 v0.44（DAW 通道条、沉浸式标题栏、主进程加固与全量 UI 打磨）
- 统一递增 Windows / macOS / Android 全端版本号至 `v0.44`（`0.44.0`，安卓 `versionCode 44`），同步推送三端仓库并触发 GitHub Release 自动打包。

## [2026-12-02] ui | 移动端 20:9 全面屏第一步优化（安全区、拇指热区、Bottom Sheet 与浮动 Toast）
- 升级 `index.html`：新增 `viewport-fit=cover` 全面屏视口支持。
- 升级 `src/components/MobileLayout.tsx` 与 `src/components/MobileMoreTab.tsx`：
  - 为顶部吸顶栏与底部抽屉补充 `env(safe-area-inset-top/bottom)` 安全区留白，并将「切换桌面布局」收纳至「更多」页以精简窄屏顶栏。
  - 在「舞台」与「录音」页底部导航上方新增 20:9 单手拇指热区悬浮快捷控制条（播放伴奏 / 一键录音 / 节拍器）。
  - 升级底部 4-Tab 导航栏（激活态顶部发光指示条）与口琴选择器 Bottom Sheet（圆角抽屉、拖拽把手、点击遮罩关闭），并新增移动端浮动玻璃胶囊 Toast 通知。

## [2026-12-02] fix | 修复简谱跟吹沉浸模式下「退出沉浸」按钮被系统标题栏遮挡的问题
- 修复 `src/components/FollowAlongPanel.tsx`：沉浸模式（`theaterMode`）容器补充 `hs-titlebar-no-drag` 与 `pt-12` 顶部安全区（避开 Electron 36px 沉浸式标题栏按钮热区），并支持按 `Esc` 键快捷退出沉浸模式。

## [2026-12-02] ui | 升级波形走带机架舱、一键归零与工作台标签栏发光质感
- 升级 `src/components/WaveformPanel.tsx`：将「播放/停止」「设 A/设 B/AB 循环」「移调/倍速」收纳入硬件机架控制舱，支持点击移调/倍速数值一键复位为 `0 半音 / 1.00x`，播放与循环激活态增加青绿发光投影与按压回弹。
- 升级 `src/App.tsx`：工作台扩展模块选项卡（跟吹/听音/多轨）新增玻璃态边框、激活发光投影与音轨数量胶囊徽标。

## [2026-12-02] feat | 新增「半音阶 12 调音阶与推杆基本功」内置插件（`builtin.chromatic-mastery`）
- 新增 `src/core/chromaticScales.ts`：覆盖 12 调自然大调、自然小调、和声小调、旋律小调（上行/下行异音程）、半音阶全音阶与大三/小三/属七琶音，支持 1 八度 / 2 八度 / 全音域映射及智能推杆/低跳转孔位选择；`modules.test.ts` 补充单元测试。
- 注册 `BUILTIN_CHROMATIC_MASTERY_PLUGIN` 至 `src/core/pluginSystem.ts` 与 `src/hooks/usePluginSystem.ts`。
- 新增 `src/components/ChromaticMasteryPanel.tsx` 并接入 `src/App.tsx` 与 `src/components/MobileLayout.tsx`：提供 12 调打卡矩阵、推杆音密度统计、「推杆」徽标音符卡片（支持点音试听）、卡点等音与节拍自动推进两种练习模式。

## [2026-12-02] fix | 修复半音阶 12 调卡片亮色可读性并新增简谱（首调/固定调）切换
- 修复 `src/index.css`：在亮色（Light）模式下加深 `text-sky-200`、`text-orange-200`、`text-teal-200/300`、`text-emerald-200`、`text-amber-200`、`text-purple-200/300` 与 `text-violet-200` 文字对比度，消除浅底浅字看不清的问题。
- 升级 `src/components/ChromaticMasteryPanel.tsx`：新增「首调简谱 / 固定调简谱 / 音名」三态切换（默认首调简谱，含高低音点、孔位吹吸、推杆徽标与音名副标），全面提升暗/亮双主题下的清晰度。

## [2026-12-02] ui | 半音阶 12 调顶栏新增固定调/首调胶囊开关
- 调整 `src/components/ChromaticMasteryPanel.tsx`：将「首调 / 固定调 / 音名」切换升级为顶部栏 `rounded-full` 胶囊开关，便于随时一键切换识谱模式。

## [2026-12-02] ui | 统一半音阶 12 调音符卡片固定宽高与基线对齐
- 调整 `src/components/ChromaticMasteryPanel.tsx`：将所有音符卡片统一为固定尺寸 `h-[96px] w-[74px]`，并为顶部「推杆」徽标预留等高占位槽，消除有/无推杆音符卡片忽大忽小、不对齐的问题。

## [2026-12-02] feat | 扩展半音阶 12 调进阶练习型（三度模进 / 1-2-3-5 / ii-V-I）与推杆诊断
- 升级 `src/core/chromaticScales.ts` 与 `modules.test.ts`：新增「三度音程模进」「爵士 1-2-3-5 动机」「爵士 ii-V-I 串联」三种核心练习型，并新增 `diagnoseChromaticPitch` 实时识别漏按推杆（`missing_slide`）与未松推杆（`extra_slide`）。
- 升级 `src/components/ChromaticMasteryPanel.tsx`：练琴中实时弹出「漏按推杆 / 推杆未松」警示胶囊，并在通关后分别报告普通音与推杆音命中率。

## [2026-12-02] feat | 完成半音阶插件渐进加速、3调冷门抽考与一键发送至跟吹舞台
- 升级 `src/core/chromaticScales.ts` 与 `modules.test.ts`：新增 `pickChallengeKeys`（优先抽取未通关调性）与 `exportExerciseToJianpuText`（按 4 拍小节生成简谱文本）及对应单元测试。
- 升级 `src/components/ChromaticMasteryPanel.tsx`、`FollowAlongPanel.tsx`、`MobileLayout.tsx` 与 `App.tsx`：
  - 新增「渐进加速」开关（节拍模式每过一遍自动 `+5 BPM`，上限 `160`）。
  - 新增「抽考3调」连续闯关模式（自动推进至下一抽考调性并提示通关进度）。
  - 新增「去跟吹」按钮：一键将当前半音阶练习转成简谱推送至「动态简谱跟吹」舞台（支持 A-B 循环与慢速）。

## [2026-12-02] docs | 更新三语帮助文档并发布全端 v0.45
- 更新 `src/components/HelpAndOnboarding.tsx`：补充「半音阶 12 调基本功与快捷交互」专题章节及中/英/日三语滚动小贴士。
- 统一递增 Windows / macOS / Android 全端版本号至 `v0.45`（`0.45.0`，安卓 `versionCode 45`），同步推送三端仓库并触发 GitHub Release 自动打包。

## [2026-12-02] docs | 全面核对并更新 Wiki 知识库文档
- 更新 `wiki/architecture/plugin-system.md`：补全 `builtin.ear-training`、`builtin.chromatic-mastery` 内置插件矩阵与在线仓库安装说明。
- 更新 `wiki/overview/ui-spec.md`：同步记录 `v0.43–v0.45` 玻璃态 DAW 桌面工作台、Electron 沉浸式标题栏、多主题适配与 20:9 移动端全面屏规范。

## [2026-12-02] feat | 扩充半音阶插件爵士调式、四度模进与八度大跳练习型
- 升级 `src/core/chromaticScales.ts` 与 `modules.test.ts`：新增 `Dorian 多利亚调式`、`Mixolydian 混合利底亚`、`全音阶 (Whole Tone)`、`半全减音阶 (Diminished)`、`四度音程模进` 与 `八度大跳训练` 共 6 种高阶练习型并补充单元测试。

## [2026-12-03] feat | 半音阶插件新增「标准指法 / 顺滑换气」策略与同音异孔替代提示
- 升级 `src/core/chromaticScales.ts` 与 `modules.test.ts`：新增 `ChromaticFingeringStrategy`（`standard` 少推杆 / `smooth_breath` 优先保持同向吹吸减少换气反转）与 `enharmonicAlt` 同音异孔替代提示；补充单元测试。
- 升级 `src/components/ChromaticMasteryPanel.tsx`：新增「标准指法 | 顺滑换气」胶囊开关，并在存在同音异孔的音符卡片右上角显示琥珀色角标与悬停替代指法提示。

## [2026-12-03] feat | 半音阶插件新增「五度圈/半音上行 12 调马拉松」与通关成绩单
- 升级 `src/core/chromaticScales.ts` 与 `modules.test.ts`：新增 `CIRCLE_OF_FIFTHS_12_KEYS`、`CHROMATIC_ASC_12_KEYS` 与 `MarathonKeyResult` 数据模型及单元测试。
- 升级 `src/components/ChromaticMasteryPanel.tsx`：新增「12调马拉松」一键连续闯关模式（按五度圈或半音上行顺次推进），通关全部 12 调后自动生成包含总耗时、均分、推杆命中率及 12 调分项色彩网格的「12 调马拉松通关成绩单」。

## [2026-12-03] feat | 半音阶插件新增「实时和弦底音 / ii-V-I 动态和弦伴奏」
- 新增 `src/audio/chordDroneSynth.ts`（`ChordDroneSynth`）：纯 Web Audio 柔和低通和弦 Pad 合成器，支持平滑淡入淡出，不干扰麦克风音高检测。
- 升级 `src/core/chromaticScales.ts`、`modules.test.ts` 与 `src/components/ChromaticMasteryPanel.tsx`：新增 `getChromaticChordForStep` 与「和弦底音」胶囊开关，练大/小调音阶时铺底主和弦，练 `ii-V-I` 时随音符进度实时切换 `ii7 → V7 → Imaj7` 和弦。

## [2026-12-03] fix | 修复半音阶插件节拍模式定时器重置与重复计分 Bug
- 修复 `src/components/ChromaticMasteryPanel.tsx`：
  - 将 `finishExercise` 移出 `setStepIdx` 状态更新器，改用 `stepIdxRef` / `hitCountRef` / `slideHitCountRef` 管理节拍推进，消除命中音符时 `setInterval` 被重置卡拍的问题。
  - 引入 `hitStepsRef`（每步最多计分一次），避免在节拍模式下长按音符导致命中率虚高超过 100%。
  - 修复「12调马拉松」按钮在五度圈与半音上行模式间的切换逻辑。

## [2026-12-03] feat | 启动 Windows 版 Tauri 2 + Rust 路线 B 重构（Phase 1 底座搭建完成）
- 战略调整：暂停 Android 与 macOS 端同步，集中精力基于 Tauri 2 + Rust 重构 Windows 版本。
- 新增 `src-tauri/`（`Cargo.toml`、`tauri.conf.json`、`capabilities/default.json`、`src/main.rs`、`src/lib.rs`）：使用 Rust 实现原生文件打开/保存对话框与 `.harpproj` 工程读写命令、无边框窗口控制命令（`window_minimize` / `window_toggle_maximize` / `window_close`）。
- 升级 `src/adapters/platformAdapter.ts` 与 `src/components/HeaderBar.tsx`：自动识别 Tauri 2 运行时并路由至 Rust `invoke` 命令，并在顶部栏接入原生窗口拖拽与最小化/最大化/关闭按键；`package.json` 新增 `tauri:dev` 与 `tauri:build` 脚本。

## [2026-12-03] feat | Route B Phase 2：Rust DSP 算法与 WASAPI 原生音频引擎接入
- 修复 `vite.config.ts`：在 Tauri 环境下禁用 `vite-plugin-electron` / `renderer` 并忽略 `src-tauri/**` 文件监听，解决 `tauri:dev` 启动 `EBUSY` 与黑屏问题。
- 新增 `src-tauri/src/dsp/`：`pitch_yin.rs`（YIN 音高检测）、`loudness.rs`（-14 LUFS 响度测量与软限幅标准化）、`denoise.rs`（Cooley-Tukey STFT 频谱降噪），含 4 项 Rust 单元测试通过。
- 新增 `src-tauri/src/audio/engine.rs`：基于 `cpal` 0.15 的 Windows WASAPI 原生音频引擎（设备枚举、独立采集线程、Rust YIN 实时电平/音高帧轮询、原生测试音输出）。
- 新增 `src/adapters/tauriDspBridge.ts` 并接入 `AudioEngine.ts` / `App.tsx`：Tauri 运行时下优先调用 Rust 后端执行底噪采样、单轨频谱降噪、导出 `-14 LUFS` 标准化与测试音输出（浏览器调试自动回退 TS）。

## [2026-12-03] feat | Route B Phase 3：WASAPI 原生干声录制接入与 Windows NSIS 安装包构建
- `src-tauri/src/audio/engine.rs` 与 `lib.rs` 新增 `audio_start_recording`、`audio_stop_recording`（`RecordedPcmPayload`），支持 WASAPI 独立线程干声缓冲采集。
- `src/adapters/tauriDspBridge.ts` 与 `src/audio/AudioEngine.ts` 新增 WASAPI 设备枚举、原生采集/录制启停与帧轮询接口。
- 执行 `npm run tauri:build` 成功产出 `src-tauri/target/release/harp-studio.exe` 与 NSIS 安装包 `src-tauri/target/release/bundle/nsis/HarpStudio_0.45.0_x64-setup.exe`（`2.29 MiB`）。
- 同步更新 `wiki/decisions/adr-003-windows-tauri-rust.md`、`wiki/architecture/audio-engine.md` 与 `wiki/log.md`。

## [2026-12-03] chore | 全量代码检查与 Rust/Tauri 健壮性加固
- `src-tauri/src/audio/engine.rs`：WASAPI 实时音频回调改用 `try_lock()`，所有互斥锁改用 `unwrap_or_else(|e| e.into_inner())` 消除毒锁 panic 风险；`play_test_tone()` 补全 `F32` / `I16` / `U16` 输出格式支持。
- `src-tauri/src/dsp/pitch_yin.rs`、`src-tauri/src/lib.rs`：消除全部 `clippy` 警告（`needless_range_loop`、`ptr_arg`）。
- `src-tauri/tauri.conf.json`：将 `identifier` 调整为 `com.harpstudio.desktop`，消除 `.app` 后缀构建警告。

## [2026-12-03] chore | 移除前端移动端入口（聚焦 Windows 桌面版）
- 移除 `src/components/MobileLayout.tsx`、`src/components/MobileMoreTab.tsx`。
- 清理 `HeaderBar.tsx`（移除「切换至手机 4-Tab 移动布局」按钮）、`useAppPreferences.ts`（移除 `@capacitor/core` 与 `layoutMode`/`useMobileLayout` 分支）与 `App.tsx` 中的移动端布局入口。

## [2026-12-03] fix | 固定 Tauri 窗口控制按钮于右上角，防止高级模式折行错位
- `src/components/HeaderBar.tsx`：外层 `<header>` 改为 `flex-nowrap`，工具栏内容放入 `flex-1 flex-wrap min-w-0` 容器，将最小化/最大化/关闭按钮固定在右上角 `shrink-0 self-start` 插槽中。

## [2026-12-03] fix | 最大化 / 还原窗口图标随窗口状态动态切换
- `src-tauri/src/lib.rs`：新增 `window_is_maximized` 命令，并让 `window_toggle_maximize` 返回最新最大化状态。
- `src/components/HeaderBar.tsx`：监听窗口 `resize` 与点击事件同步 `isMaximized` 状态，动态切换最大化方块与双重叠还原图标。

## [2026-12-03] fix | 修复窗口模式下「设备/偏好」弹窗左边缘裁切遮挡问题
- `src/components/HeaderBar.tsx`：打开「设备/偏好」弹窗时根据按钮 `getBoundingClientRect().right` 自适应切换 `left-0` / `right-0` 对齐，并限制 `max-w-[calc(100vw-2rem)]`。

## [2026-12-03] feat | 桌面端 16:9 宽屏双栏工作台布局重构
- `src/App.tsx` 与 `src/components/PresetPanel.tsx`：主容器放宽至 `max-w-[1920px]`，在 `xl:` 宽屏下切换为 `1.65fr : 1fr` 左右双栏工作台（左侧伴奏波形 + 口琴实时舞台 + 节拍器 + 练琴扩展模块；右侧停靠 DSP 音效预设 + 录音导出 + 多轨叠录机架），窄窗口自动回退单列。

## [2026-12-03] feat | 音轨撤销栈、精选拼合（Comping）、选区试听与口琴压呼吸/防喷麦
- `src/core/audioEditing.ts`：新增 `attenuateBreathSegments`（智能压呼吸声 -12dB）、`suppressAirPops`（动态防喷麦 <120Hz 抑制）与 `compAudioSegments`（15ms Crossfade 精选拼合）。
- `src/audio/AudioEngine.ts`：新增 15 步音轨编辑撤销/重做栈（`undoTrackEdit` / `redoTrackEdit`）、`previewTrackRegion`、`debreathTrack`、`depopTrack`、`compTracks`。
- `src/components/TrackListPanel.tsx` & `src/App.tsx`：新增 `Ctrl+Z` / `Ctrl+Y` 撤销重做快捷键与按钮、选区「试听」、修音栏「压呼吸」「防喷麦」、以及「精选拼合 Comping」面板。
- `src/core/__tests__/modules.test.ts`：补充 3 项单元测试，全部通过。

## [2026-12-03] feat | 新增内置插件「边录边记 · 复盘简谱轨」（builtin.live-tab-transcriber）
- 新增 `src/core/liveTabTranscriber.ts`：`LiveTabTranscriberSession` 实时去抖合并录音/吹奏音符、`transcribeEventsToNotation` 简谱生成与 `computeIntonationSummary` 音分准度统计。
- `src/core/pluginSystem.ts` & `src/hooks/usePluginSystem.ts`：注册可开关内置插件 `BUILTIN_LIVE_TAB_TRANSCRIBER_PLUGIN`。
- 新增 `src/components/LiveTabTranscriberPanel.tsx` 并接入 `App.tsx` 工作台选项卡：支持随录音后台自动采集与自由吹奏记谱、音准颜色复盘、一键复制简谱/孔位及发送至「动态简谱跟吹」舞台。
- `src/core/__tests__/modules.test.ts`：新增 `LiveTabTranscriberSession` 单元测试通过。

## [2026-12-03] feat | 底层录音链路增强：原生 WASAPI 采集切换与 Rust FLAC 无损导出
- 新增 `src-tauri/src/dsp/flac_enc.rs`（基于纯 Rust `flacenc 0.4`）与 `dsp_encode_flac` 命令，支持在 `save_audio_file` 中保存 `.flac` 无损压缩音频。
- `src/adapters/platformAdapter.ts` & `tauriDspBridge.ts` & `useProjectAndExport.ts`：接入 `flac` 导出格式与 `exportMixFlac()`。
- `src/audio/AudioEngine.ts`、`HeaderBar.tsx` 与 `App.tsx`：在 Tauri 桌面端「设备/偏好」面板中新增「音频采集引擎」切换（`WebAudio` / `原生 WASAPI`），并增加「FLAC」无损导出按钮。

## [2026-12-03] style | 宽屏工作台 4 项细节打磨（单行顶栏、右栏独立滚动、机架归位、导出双行排布）
- `src/components/HeaderBar.tsx`：`< 2xl` 宽度下将「脚踏」「插件」「帮助」自动收敛为图标+Tooltip，确保 1280px–1366px 宽屏单行不折行。
- `src/App.tsx`：右侧 `aside` 限制 `xl:max-h-[calc(100vh-7.5rem)] xl:overflow-y-auto`，固定左侧口琴主舞台；「多轨叠录机架」直接常驻右侧栏（移除左侧遥控开关）；导出区改为「WAV / FLAC / MP3」音频行 + 全宽「导出视频」按钮。

## [2026-12-03] style | 固定顶部栏与底部状态栏，统一左右双栏视口等高独立滚动
- `src/App.tsx`：根容器改为 `h-screen overflow-hidden flex-col`，固定 `HeaderBar` 与 `footer`；宽屏 `xl:` 下左右两栏统一为 `xl:h-full xl:overflow-y-auto` 等高独立滚动，彻底消除高度不一致与整页滚动错位。

## [2026-12-03] release | 发布 v0.46：Windows 原生 Tauri 2 + Rust/WASAPI 架构、宽屏双栏工作台与录音精修全套升级
- 版本号升级至 `v0.46`（`0.46.0`），更新 `README.md` 与 `.gitignore`（忽略 `src-tauri/target/`）。
- 准备发布 GitHub Release `v0.46` 并上传 `HarpStudio_0.46.0_x64-setup.exe`。

## [2026-12-03] build | 新增 Tauri 单文件绿色版打包脚本 `tauri:portable` 并补传 v0.46 Release
- `package.json`：新增 `tauri:portable` 脚本（`tauri build --no-bundle` + 自动压缩 `harp-studio.exe` 为 `release/HarpStudio_<version>_x64-portable.zip`）。
- 更新 `README.md` 下载与打包说明，生成并上传 `HarpStudio_0.46.0_x64-portable.zip` 至 GitHub Release `v0.46`。

## [2026-12-03] docs | 更新 AGENTS.md：明确不再同步 Mac 与 Android 版本至 GitHub
- `AGENTS.md`：更新版本迭代与 GitHub 同步规范，明确除非特殊说明，不再同步 `harp-studio-mac` 与 `harp-studio-android` 至 GitHub，仅维护与发布 Windows 版（`harp-studio`）。

## [2026-12-03] ci | 清理 v0.46 旧版 Release 附件并切换 GitHub Actions 至 Tauri 2 + Rust
- 删除 `v0.46` Release 上由旧版 CI 自动上传的 6 个 Electron / Mac 安装包，仅保留 `HarpStudio_0.46.0_x64-setup.exe` 与 `HarpStudio_0.46.0_x64-portable.zip`。
- 停用 `mac-dmg.yml` 与 `android-apk.yml` 的 `v*` tag 自动触发（改为仅 `workflow_dispatch` 手动触发）。
- 更新 `ci.yml`（新增 Windows Rust `clippy` + `cargo test` 任务）与 `win-release.yml`（切换为 `tauri:build` + `tauri:portable` 打包并上传）。

## [2026-12-03] fix | 修复打包 exe 首次启动默认简洁模式下叠录机架不可见的问题
- `src/App.tsx`：移除右侧栏 `<TrackListPanel />` 对 `uiMode === 'advanced'` 的隐藏限制，只要「多轨叠录机架」插件启用即常驻右侧栏（支持自身折叠开关），避免打包 exe 首次启动因无历史 `localStorage` 缓存进入简洁模式而看不到叠录机架。

## [2026-12-03] feat | 升级「边录边记」插件：支持折叠、点击音符回听、.lrc 导出与 720p 视频字幕联动
- `src/core/liveTabTranscriber.ts`：新增 `transcribeEventsToLrc` 与 `transcribeEventsToVideoNotes`，按真实录制时间轴生成 `.lrc` 字幕及 `VideoJianpuSubtitle` 事件。
- `src/components/LiveTabTranscriberPanel.tsx` & `src/App.tsx`：新增面板折叠开关（`localStorage` 记忆）、点击任意音符胶囊自动回听对应录音区间（`previewTrackRegion`）、导出 `.lrc`、以及「设为视频字幕」一键喂给 720p 视频导出。
- `src/core/__tests__/modules.test.ts`：补充 LRC 与视频字幕生成单元测试，全部通过。

## [2026-12-03] style | 统一窗口模式下「设备/偏好」按钮为仅图标展示
- `src/components/HeaderBar.tsx`：将「设备/偏好」文字加上 `hidden 2xl:inline`，与「脚踏」「插件」「帮助」在窗口模式下保持视觉一致。

## [2026-12-03] style | 界面清爽化减法重构（右栏 Tab 化、音色卡片瘦身、调性换算折叠、简洁模式精简）
- `src/App.tsx`：右侧停靠栏上方改为「口琴音色预设 | 多轨叠录机架 (N)」双 Tab 切换，下方固定录音导出卡片；简洁模式隐藏左侧扩展模块选项卡与录音参数摘要条。
- `src/components/PresetPanel.tsx`：音色预设卡片移除两行副标题正文（保留 `title` 悬停提示），卡片高度缩减近半并弱化边框。
- `src/components/WaveformPanel.tsx`：「移调换算助手」默认折叠，通过「调性换算」按钮按需展开。

## [2026-12-03] style | 第二轮视觉降噪（融合左侧扩展卡片、音轨条瘦身、导出格式合一、统一中性色调）
- `src/App.tsx`：左侧扩展模块选项卡与激活面板融合为单一卡片；导出区改为 `[WAV | FLAC | MP3 | 720p视频]` 分段选择 + 单个「导出成品」主按钮。
- `src/components/TrackListPanel.tsx`：单轨默认仅保留轨名、M/S、波形、音色、音量与「精修」按钮；声像/偏移/淡入淡出/降噪/母带/切Take 统一收入「精修」抽屉，并将辅助按钮收敛为克制的中性深灰配色。

## [2026-12-03] style | 调整右侧栏顺序：音色预设 → 多轨叠录机架 → 录音与混音导出
- `src/App.tsx`：移除右侧 `rightDockTab` 切换，将 `<TrackListPanel />` 置于 `<PresetPanel />` 与录音导出卡片之间，方便同屏操作音色、多轨与录音。

## [2026-12-03] style | 修复窗口模式下音色预设卡片名称与 DLY 徽章折行错位
- `src/components/PresetPanel.tsx`：为卡片名添加 `min-w-0 truncate`、徽章组添加 `shrink-0 whitespace-nowrap`、卡片统一单行垂直居中，消除「芝加哥布鲁斯」与 `DLY 95ms` 折行撑高相邻卡片的问题。

## [2026-12-03] fix | 修复未开启跟吹时导出 720p 视频默认带出「欢乐颂」字幕的问题
- `src/components/FollowAlongPanel.tsx`：仅在用户实际启动过跟吹或传入外部曲谱后（`hasActivatedFollow`）才同步 `onSubtitleStateChange`；未启动跟吹时导出 720p 视频将自动对实录口琴干声做逐帧 YIN 音高分析生成真实孔位与简谱（或使用「边录边记」手动设置的视频字幕）。

## [2026-12-03] style | 视觉质感美化（自定义 DAW 推子滑块、极细滚动条、卡片内高光与主按钮微渐变）
- `src/index.css`：定制 `5px` 透明轨道极细滚动条与全局 `input[type='range']` 发光推子样式，为工作台卡片叠加顶部内高光与立体投影（兼容暗色/亮色/复古主题）。
- `src/App.tsx`：为「开始录音」与「导出成品」主按钮增加细腻渐变与柔和光晕。

## [2026-12-03] style | 半音阶 12 调音符卡片吹吸标记改为 B/D（如 1B / 1D）
- `src/components/ChromaticMasteryPanel.tsx`：将音符卡片中的 `{holeLabel}孔{actionLabel}` 改为 `{holeLabel}B` / `{holeLabel}D` 国际通用口琴吹吸简写。

## [2026-12-03] style | 缩小半音阶 12 调音符卡片尺寸（h-76px × w-54px）
- `src/components/ChromaticMasteryPanel.tsx`：将音符卡片从 `96×74px` 调整为 `76×54px` 紧凑尺寸并微调字号，一排可展示更多音符。

## [2026-12-03] style | 半音阶音符卡片「推杆」徽标改为 Slide
- `src/components/ChromaticMasteryPanel.tsx`：将音符卡片上的「推杆」徽标及底部提示改为 `Slide`。

## [2026-12-03] release | 发布 v0.47：界面清爽化与视觉质感升级、半音阶 BD/Slide 卡片、720p 视频字幕修正
- 版本号同步递增至 `v0.47`（`0.47.0`）。
- 汇总本轮更新：右栏「音色预设 → 多轨叠录机架 → 录音导出」紧凑排布、单轨「精修」抽屉与中性配色、导出格式合一、DAW 推子与极细滚动条、半音阶 `1B/1D/Slide` 紧凑卡片、720p 视频字幕默认走实录音高分析，以及前后端全量检查通过。

## [2026-12-04] 半音阶 12 调插件优化（严格节拍计时 + 掌握度热力图与专攻最弱 3 调）
- 在 [chromaticScales.ts](file:///f:/google/harp-studio/src/core/chromaticScales.ts) 新增 `evaluateRhythmTiming(deltaMs)` 与 `selectWeakestKeys(masteryMap, patternId, count)`。
- 在 [ChromaticMasteryPanel.tsx](file:///f:/google/harp-studio/src/components/ChromaticMasteryPanel.tsx) 关闭“卡点等音”时记录每音节拍偏差，实时展示 `准时 +XXms` / `拖拍 +XXms`，并在结束时汇总展示节奏准点率与平均延迟。
- 为 12 调打卡矩阵按钮添加底部 2px 掌握度热力条（绿 ≥90% / 琥珀 70–89% / 玫瑰红 <70% / 未练暗色）与悬浮准确率提示，并新增「专攻最弱3调」连续闯关按钮。
- 在 [modules.test.ts](file:///f:/google/harp-studio/src/core/__tests__/modules.test.ts) 补充 `selectWeakestKeys` 与 `evaluateRhythmTiming` 单元测试。

## [2026-12-04] 半音阶 12 调插件深化（音程模进与爵士 ii-V-I 导音解决）
- 在 [chromaticScales.ts](file:///f:/google/harp-studio/src/core/chromaticScales.ts) 统一 `thirds_seq` / `fourths_seq` 并新增 `sixths_seq`（六度音程模进）与 `ii_v_i_guide`（爵士 `ii7 → V7 → Imaj7` 3-7 导音半音平滑解决），同步更新 `getChromaticChordForStep`。
- 在 [ChromaticMasteryPanel.tsx](file:///f:/google/harp-studio/src/components/ChromaticMasteryPanel.tsx) 为 `ii_v_i` 与 `ii_v_i_guide` 增加信息栏当前和弦徽标及音符流和弦切换分隔卡片（如 `Dm7 / ii7`、`G7 / V7`、`Cmaj7 / Imaj7`）。
- 在 [modules.test.ts](file:///f:/google/harp-studio/src/core/__tests__/modules.test.ts) 补充 `sixths_seq` 与 `ii_v_i_guide` 单元测试。

## [2026-12-04] 半音阶 12 调插件面板清爽化收折
- 在 [ChromaticMasteryPanel.tsx](file:///f:/google/harp-studio/src/components/ChromaticMasteryPanel.tsx) 新增 `showSettings` 折叠状态与顶部「练习设置」开关，默认仅保留 **音型选择、抽考/专攻/马拉松、开始练琴、12 调矩阵、精简状态摘要与音符卡片流**。
- 将音域、记谱模式、指法策略、卡点等音、BPM、渐进加速、示范音引导、和弦底音、去跟吹与重置打卡收进可展开的「练习设置」面板。

## [2026-12-04] refactor | 核心大文件省流化拆分改造
- **半音阶 12 调模块**（`ChromaticMasteryPanel.tsx`）：抽离出 [chromaticMasteryStorage.ts](file:///f:/google/harp-studio/src/components/chromatic/chromaticMasteryStorage.ts)、[ChromaticKeyGrid.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticKeyGrid.tsx)、[ChromaticSettingsDrawer.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticSettingsDrawer.tsx)、[ChromaticNoteStream.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticNoteStream.tsx)。
- **动态简谱跟吹模块**（`FollowAlongPanel.tsx`）：抽离出 [followAlongStorage.ts](file:///f:/google/harp-studio/src/components/followAlong/followAlongStorage.ts)、[JianpuGlyph.tsx](file:///f:/google/harp-studio/src/components/followAlong/JianpuGlyph.tsx)、[FollowAlongPracticeSettings.tsx](file:///f:/google/harp-studio/src/components/followAlong/FollowAlongPracticeSettings.tsx)、[FollowAlongNoteStream.tsx](file:///f:/google/harp-studio/src/components/followAlong/FollowAlongNoteStream.tsx)。
- **主工作台与音频引擎**：从 `App.tsx` 抽离 [StudioExtensionCard.tsx](file:///f:/google/harp-studio/src/components/StudioExtensionCard.tsx) 与 [RecordingExportCard.tsx](file:///f:/google/harp-studio/src/components/RecordingExportCard.tsx)；从 `AudioEngine.ts` 抽离 [audioEngineProjectIO.ts](file:///f:/google/harp-studio/src/audio/audioEngineProjectIO.ts)（工程序列化/反序列化与波形峰值计算）。
- 全量验证：`npm run typecheck`、`npm test`（56/56 通过）、`npm run build:web` 全部通过。

## [2026-12-04] style | UI 进一步优化（顶部栏收拢 + 伴奏波形控制分级 + 扩展面板去套娃）
- [HeaderBar.tsx](file:///f:/google/harp-studio/src/components/HeaderBar.tsx)：将「MIDI / 蓝牙脚踏开关映射」收进「全局设置」弹出面板（连接设备时顶栏图标显示绿点提示），顶部右侧精简为「插件、全局设置、帮助」三枚按钮。
- [WaveformPanel.tsx](file:///f:/google/harp-studio/src/components/WaveformPanel.tsx)：新增 `showMixDrawer` 折叠抽屉，主行仅保留「播停 + A-B 循环 + 混音/段落摘要开关」，将移调/变速滑块、调性换算与段落标签轨道收进按需展开抽屉。
- [StudioExtensionCard.tsx](file:///f:/google/harp-studio/src/components/StudioExtensionCard.tsx) 与 4 个扩展面板（[FollowAlongPanel.tsx](file:///f:/google/harp-studio/src/components/FollowAlongPanel.tsx)、[ChromaticMasteryPanel.tsx](file:///f:/google/harp-studio/src/components/ChromaticMasteryPanel.tsx)、[EarTrainingPanel.tsx](file:///f:/google/harp-studio/src/components/EarTrainingPanel.tsx)、[LiveTabTranscriberPanel.tsx](file:///f:/google/harp-studio/src/components/LiveTabTranscriberPanel.tsx)）：在单栏 Tab 聚焦模式下传入 `embedded={true}`，自动展开内容并移除内层重复卡片边框与折叠箭头，消除“框中套框”的视觉冗余。

## [2026-12-04] style | 动态简谱孔位表示统一为 B/D + Slide 徽标
- [tabParser.ts](file:///f:/google/harp-studio/src/core/tabParser.ts)：`formatMappedHoleLabel` 由 `↑` / `↓` / `⇄` 箭头改为与半音阶 12 调一致的 `B` / `D` / `· Slide` 国际通用标记（如 `1D`、`3B`、`2D'`）。
- [FollowAlongNoteStream.tsx](file:///f:/google/harp-studio/src/components/followAlong/FollowAlongNoteStream.tsx)：为推杆音符卡片统一使用青绿配色与顶部 `Slide` 徽标，底部直接展示 `{holeLabel}B` / `{holeLabel}D`。

## [2026-12-04] fix | 修复动态简谱卡片因 Slide 徽标占位导致的上下错位
- [FollowAlongNoteStream.tsx](file:///f:/google/harp-studio/src/components/followAlong/FollowAlongNoteStream.tsx)：为顶部 `Slide` 徽标预留固定 `h-3.5` 占位槽并将卡片内部改为 `flex-1 justify-between`，使所有卡片的简谱音高与底部孔位严格水平对齐。

## [2026-12-04] style | 顶部品牌图标替换为 exe 应用图标
- [HeaderBar.tsx](file:///f:/google/harp-studio/src/components/HeaderBar.tsx)：将左上角 `H` 字母占位图标替换为 [icon.png](file:///f:/google/harp-studio/public/icon.png)（与 [src-tauri/icons/icon.png](file:///f:/google/harp-studio/src-tauri/icons/icon.png) 一致）。

## [2026-12-04] feat | 半音阶 12 调插件全面升级（同音异孔切换、推杆轨迹、热力矩阵、专项模式、Swing 节拍器与日常模板）
- [chromaticScales.ts](file:///f:/google/harp-studio/src/core/chromaticScales.ts)：新增 `slide_trill`（推杆装饰滑奏）与 `modulation_sprint`（4 调转调视奏突击）练习模式；支持 `enharmonicOptions`、`fingeringOverrides` 单步同音异孔指法锁定，以及转调片段和弦随步联动。
- [ChromaticNoteStream.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticNoteStream.tsx)：新增连续推杆视觉连线（Slide Trail）、转调分隔标签卡、点击卡片弹出同音异孔切换条与恢复默认指法，以及练后「推杆错题复盘」条。
- [ChromaticMasteryMatrix.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticMasteryMatrix.tsx) & [chromaticMasteryStorage.ts](file:///f:/google/harp-studio/src/components/chromatic/chromaticMasteryStorage.ts)：新增 `12 调 × 6 核心音阶` 二维热力矩阵、单调最高稳定 `bestBpm` 记录，以及日常练习套餐/模板收藏与一键加载。
- [guideSynth.ts](file:///f:/google/harp-studio/src/audio/guideSynth.ts) & [ChromaticSettingsDrawer.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticSettingsDrawer.tsx)：新增 `Straight / Swing`（2:1 摇摆律动）切换与 Web Audio 强弱拍节拍器脉冲（`playMetronomeClick`）。

## [2026-12-04] feat | 节拍器插件全面拓展（重音矩阵、Gap Click、自动提速、预备拍与伴奏倍速联动）
- [Metronome.ts](file:///f:/google/harp-studio/src/audio/Metronome.ts) & [AudioEngine.ts](file:///f:/google/harp-studio/src/audio/AudioEngine.ts)：支持自定义每拍重音/静音数组（`beatPattern`）、Gap Click 静音稳拍训练（`gapPlayBars` / `gapMuteBars`）、小节计数、自动阶梯提速（`trainer`），并升级 `drumkit` 音色（区分底鼓 Kick、军鼓 Snare 与闭合踩镲）。
- [MetronomeBar.tsx](file:///f:/google/harp-studio/src/components/MetronomeBar.tsx) & [App.tsx](file:///f:/google/harp-studio/src/App.tsx)：LED 指示灯支持点击循环切换强/次强/普通/静音拍，新增 2/4 反拍快捷按钮、实时小节与计时显示（含 3/5/10 分钟目标提醒）、可折叠「训练拓展」抽屉，并打通录音预备拍（Count-in）与伴奏倍速（`tempoRate`）同步缩放。

## [2026-12-04] docs | 全面更新三语帮助文档、新手引导与滚动小提示
- [HelpAndOnboarding.tsx](file:///f:/google/harp-studio/src/components/HelpAndOnboarding.tsx)：同步更新中/英/日三语 `TIPS_BY_LOCALE`、`ONBOARDING_STEPS` 与 `HelpModal`，补全全局设置中的脚踏映射、波形「混音/段落」抽屉、动态简谱统一 `B/D + Slide` 表示、实时扒谱、半音阶 12 调矩阵/模板/同音异孔/Swing/转调突击，以及节拍器 Tap 测速、LED 重音编辑、Gap Click、自动阶梯提速与伴奏倍速同步说明。

## [2026-12-04] docs | Wiki 全量巡检与架构文档补全
- 更新 [ui-spec.md](file:///f:/google/harp-studio/wiki/overview/ui-spec.md)：补充 `v0.47.0` 顶部栏收拢（脚踏进入全局设置）、波形 `showMixDrawer` 抽屉、`StudioExtensionCard` 去嵌套规范、统一 `B/D + Slide` 记法、横排卡片对齐铁律与新品牌图标说明。
- 更新 [roadmap.md](file:///f:/google/harp-studio/wiki/overview/roadmap.md)：补全 M3 已完成项，并新增 **M4：练习插件体系深化与界面工程化** 里程碑。
- 更新 [tech-stack.md](file:///f:/google/harp-studio/wiki/architecture/tech-stack.md)：同步 `v0.47.0`、`src-tauri/` 与拆分后的 `chromatic/`、`followAlong/` 等真实目录结构及 57 项单测状态。
- 更新 [audio-engine.md](file:///f:/google/harp-studio/wiki/architecture/audio-engine.md)：补充 `Metronome.ts` 拓展功能（重音矩阵、Gap Click、自动提速、Kick/Snare/Hi-Hat 鼓组）、`GuideMelodySynth`、`ChordDroneSynth` 与 `audioEngineProjectIO.ts`。
- 新增 [practice-plugins.md](file:///f:/google/harp-studio/wiki/architecture/practice-plugins.md) 并注册至 [index.md](file:///f:/google/harp-studio/wiki/index.md)，沉淀四大练习与扒谱插件的模块结构、算法职责与持久化键。

## [2026-12-04] release | 版本升级至 v0.48.0 并准备 GitHub Release
- 同步升级 [package.json](file:///f:/google/harp-studio/package.json)、[tauri.conf.json](file:///f:/google/harp-studio/src-tauri/tauri.conf.json)、[Cargo.toml](file:///f:/google/harp-studio/src-tauri/Cargo.toml) 与 [version.ts](file:///f:/google/harp-studio/src/core/version.ts) 至 `0.48.0` / `v0.48`。
