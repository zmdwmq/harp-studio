# 开发路线图 (Roadmap)

## M0：项目规划与 LLM-Wiki 建立（已完成 ✅）
- [x] 本机环境与可行性评估
- [x] 建立 `AGENTS.md` 与 `raw/` + `wiki/` 知识库
- [x] 确定初始技术栈（[ADR-001](../decisions/adr-001-tech-stack.md)）与核心架构

## M1：工程初始化与核心录音/伴奏 MVP（已完成 ✅）
- [x] 初始化工程骨架，并落地 `src/core/` 与 `src/adapters/` 跨平台解耦目录（[ADR-002](../decisions/adr-002-cross-platform-decoupling.md)）
- [x] 音频设备管理：枚举麦克风输入与扬声器输出，支持输入电平表（VU Meter + 削波告警）
- [x] 伴奏播放器模块：导入 MP3/WAV/FLAC，波形渲染，AB 段循环，独立变速不变调与升降调调节
- [x] 基础录音引擎：干声采集与“独奏/伴奏同步录音”

## M2：口琴专属 DSP、多轨叠录与导出（已完成 ✅）
- [x] 实时 DSP 效果链：高通滤波 + 噪声门 + 压缩器 + 3段EQ + 电子管过载 + Delay + 3 种混响 + 防爆音限制器
- [x] 预设体系与自定义调音台：内置预设 + 自定义预设持久化 + A/B 旁路对比 + 智能母带
- [x] 实时音高与压音检测（YIN 算法）：支持十孔布鲁斯 / 半音阶 / 复音口琴，实时高亮孔位、音分偏差与调琴频率监测
- [x] 多轨叠录、波形修音（框选静音/裁剪/消咔哒）、STFT 频谱降噪、`-14 LUFS` 标准化、WAV/320kbps MP3 与 720p 视频导出

## M3：校准、工程存档与跨平台原生底座（已完成 ✅）
- [x] 录音延迟一键自动校准向导（环回脉冲测试 + 单轨 `±5ms` 偏移补偿 + 预备拍 Count-in）
- [x] 工程存档（`.harpproj` Gzip 压缩）：保存伴奏、移调/AB循环/段落标记、多轨音频与自定义预设状态
- [x] Windows Tauri 2 + Rust (`cpal` WASAPI) 原生重构与 NSIS 安装包交付（[ADR-003](../decisions/adr-003-windows-tauri-rust.md)）

## M4：练习插件体系深化与界面工程化（已完成 ✅，v0.46–v0.47）
- [x] 四大核心练习与扒谱插件：`FollowAlongPanel`（动态简谱跟吹）、`ChromaticMasteryPanel`（半音阶 12 调 + 21 种音型 + 热力矩阵 + 同音异孔 + 推杆轨迹 + Swing + 日常模板）、`EarTrainingPanel`（听音压音热力图）、`LiveTabTranscriberPanel`（实时扒谱）
- [x] 拓展版节拍器：可点击 LED 重音矩阵、2/4 反拍、Gap Click 静音稳拍、自动阶梯提速、Tap 测速与伴奏倍速同步
- [x] 核心大文件模块化拆分（`chromatic/`、`followAlong/`、`StudioExtensionCard`、`RecordingExportCard`、`audioEngineProjectIO`）与三语帮助文档同步

## M5：专业录音管线深化与工作流打磨（已完成 ✅，2026-12-07）
- [x] 底层录音管线优化：AudioWorklet 2048 帧 `Transferable` 聚合与 `flush`、Rust WASAPI 无锁 `SpscRing` 采集、非破坏性降噪门、WASAPI 延迟校准/补偿/Punch-In 闭环、`Ch1/Ch2/Mix` 多通道输入选择
- [x] 进阶录音特性：实时滚动录音波形条、AB 循环多遍叠录（Loop Take Lanes）、WASAPI 缓冲帧数调节（128/256/512）、3 秒试音定标（Gain Check）、2 秒预录缓冲（Pre-record）、吹奏孔位轨迹随轨保存与 Cue 监听音量/防串音提醒

## M6：外部用户稳定性、自动更新与工程底座（已完成 ✅，v0.51–v0.54）
- [x] `v0.51–v0.53` 前置能力：YOLO11n 简谱 OCR 导入、三模式舞台波形、长辈模式全链路、WASAPI 零分配直通耳返（含防喷清晰/短混响）与实测往返延迟、安全 CSP 与插件风险拦截、练习周报与按需分包
- [x] **批 1（可观测性与升级安全）**：本地运行日志与 Rust Panic 捕获 + 一键导出诊断包、设置与 `.harpproj` 工程文件版本号迁移/兜底保护、`HelpAndOnboarding` 分包警告清理
- [x] **批 2（应用内自动更新）**：接入 `tauri-plugin-updater`（免费 `minisign` 公私钥签名），改造 `win-release.yml` 自动生成 `latest.json`（Windows 代码签名暂缓，附带 SHA256 与 SmartScreen 引导）
- [x] **批 3（大组件拆分与测试基建）**：拆分 `MetronomeBar.tsx`、`ChromaticMasteryPanel.tsx`、`FollowAlongPanel.tsx`，补齐核心路径与轻量 E2E 冒烟测试

## M7：练琴党核心体验做精（已完成 ✅）
- [x] **练习数据闭环**：基于音准热力图与每周练习报告自动识别薄弱孔位/压音/音程，一键生成针对性专项强化训练
- [x] **简谱 OCR 直通跟吹**：将 YOLO11n 简谱识别结果一键导入 `FollowAlongPanel` 跟吹，支持曲名/BPM 透传与「直接开吹」一键开练
- [x] **系统化曲库与谱面扩展**：内置分级练琴曲库 / 30 天系统训练模板，支持导入 `MusicXML` (`.xml/.musicxml`) / `ABC` (`.abc`) / 纯文本简谱
- [x] **音准与呼吸分析深化**：单音稳定度评级与按曲目进步趋势统计（接入准音仪表盘）

## M8：翻奏成品力增强（已完成 ✅，v0.56–v0.57）
- [x] **批 1（多平台自动响度预设与母带自检）**：基于 `loudnessNormalizer.ts` 提供 B 站/YouTube（`-14 LUFS`）、抖音/视频号/小红书（`-16 LUFS`）、网易云/QQ 音乐（`-12 LUFS`）与原始动态四档预设，新增导出前 LUFS/峰值自检与标准化前后对比，统一覆盖 WAV/MP3/视频导出
- [x] **批 2（16:9 成品视频升级 + 剪映搭档叠加素材导出，方案 B）**：将现有 16:9 视频升级至 1080p 可选、静态帧预览、自定义封面/署名与简谱滚动美化，并新增「绿幕 / 纯黑背景」口琴孔位 + 滚动简谱叠加条导出（方便剪映/PR 抠像叠在实拍视频上），同时评估原生 H.264/MP4 或本机 `ffmpeg` 封装兼容
- [x] **批 3（离线伴奏人声分离可行性验证与落地）**：完成 ONNX 离线分离技术/体积/耗时评估（[ADR-004](../decisions/adr-004-vocal-separation-evaluation.md)），落地零依赖「频段限制 Mid-Side 伴奏消原唱」（`180Hz–5.5kHz` 人声衰减 + 低频鼓点贝斯保留，试听与导出同步生效）

## M9：音质与音频内核跃迁及架构减负（已完成 ✅，v0.58–v0.60）
- [x] **批 1（架构瘦身与遗留清理，不单独发版）**：彻底移除已冻结的 `electron/`、`android/`、`capacitor.config.ts`、`dist-electron/` 及旧端 workflow 与冗余依赖；拆分 `AudioEngine.ts`、`App.tsx` 与 `src-tauri/src/audio/engine.rs`；同步过时 Wiki 文档
- [x] **批 2（高质量伴奏移调变速引擎，合并批 1 发布 `v0.58.0`）**：Rust 侧实现相干相位声码器（Phase-Locked Phase Vocoder + 瞬态相位重置）后台缓存渲染与高音质导出，搭配升级后的实时 Worklet 无缝切换，补充 [ADR-005](../decisions/adr-005-time-stretch-engine.md)
- [x] **批 3（真实声学卷积 IR 混响 + 伴奏口琴中频让位，`v0.59.0`）**：内置多空间/箱体声学 IR 与自定义 `.wav` IR 导入，新增试听/导出一致的「口琴中频让位 / 智能闪避」三档控制
- [x] **批 4（伴奏节拍网格对齐 + WASAPI 低抖动底层打磨，`v0.60.0`）**：多频段谱通量自动测算 BPM + 首拍相位与波形拍点网格（对齐节拍器/跟吹/AB 循环吸附），WASAPI 同采样率协商、64 帧缓冲、XRun 统计与耳返柔化升级

## M10：AI 辅助练琴闭环、曲目项目中心与质量收敛（已完成 ✅，v0.61.0）
- [x] **批 1（离线音频自动转简谱 + 核心链路集成测试，穿插 E1）**：`audioToJianpu.ts` 离线 YIN 轨迹提取、5 帧中值平滑、同音吐音包络再起音切分、节拍网格对齐量化（含休止符 `0` / 延音线 `-` / 小节线 `|`）与时值加权调性推断；接入 `LiveTabTranscriberPanel` 支持音轨与外部音频导入转谱；补充核心管线集成与渲染冒烟测试
- [x] **批 2（口琴技巧教练：颤音 / 压音 / 吐音 + 长曲目内存与渲染体检，穿插 E2）**：基于音高与包络曲线分析颤音速率/幅度、压音过渡平滑度与吐音清晰度，提供评分卡与片段回听；优化长伴奏/多轨内存与 Canvas 渲染性能
- [x] **批 3（曲目与项目中心 + `.harppack` 分享包 + 冒烟与诊断升级，穿插 E3）**：升级 `.harpproj` Schema v2，Windows 默认存储于 `Documents\HarpStudio\Projects`（受控文件夹拦截时自动回退至 `AppData`），支持一键 `.harppack` 分享包与完整流程冒烟/诊断增强

## M11：体验打磨与质量收敛（已完成 ✅，v0.62.0）
- [x] **批 1（工作流闭环 + 长辈模式全链路 + 工作区视图聚焦）**：顶栏新增「全部 / 练琴 / 录音」3 态工作区视图胶囊；打通离线转简谱一键「入库曲目中心」；新建 `techniqueHistory.ts` 持久化技巧教练得分并联动曲目卡片徽章与进步对比；补齐 `RecordingExportCard` / `ProjectHubModal` / `TechniqueCoachModal` / `WaveformPanel` 长辈模式全链路并修复底部状态栏重复灯泡图标
- [x] **批 2（三语帮助/快捷键全面翻新 + 项目中心排序收藏抛光）**：全面升级 `HelpAndOnboarding.tsx` 与 `ScrollingTipsTicker.tsx` 三语文档（覆盖 M8–M11 全部特性与 SmartScreen/文档回退指引）；补齐 `Ctrl+Shift+P` / `G` 全局快捷键与新弹窗 `Esc`/防误触；`ProjectHubModal` 新增星标收藏、4 维排序、曲库总览、清单 `.json` 备份与筛选一键重置，修复底部状态栏三栏对称居中
- [x] **批 3（架构二次瘦身 + 主包压线 + DOM 交互测试）**：从 `lib.rs` 拆出 `file_io.rs`，从 `AudioEngine.ts` 抽离 `recordingOrchestrator.ts`，从 `App.tsx` 抽离 `useTrackEditingActions.ts` 与 `AppFooterBar.tsx`；懒加载 `LiveTabTranscriberPanel` 并优化 `vite.config.ts` 分包策略消除循环依赖且将主入口包压至 400 kB 以内；引入 `jsdom` 新增 `uiInteractions.test.tsx` 真实 DOM 交互回归测试

## M12：UI 全面优化（设计体系 + 三档缩放 + 布局重排 + 交互细节）（已完成 ✅，v0.63.0）
- [x] **批 1（设计体系、三档界面缩放与基础原语）**：扩展 `tailwind.config.js` 与 `src/index.css` 建立 `hs-*` 语义色、缩放字号阶梯、圆角/阴影/动效令牌；新增 `src/core/uiScale.ts` 实现「标准 / 大字 / 超大」三档缩放（长辈模式自动 ≥ 大字）；抽出 `src/components/ui/`（`Button`/`Card`/`Pill`/`Modal`/`Slider`）并完成 `HeaderBar`/`AppFooterBar`/`PresetPanel` 等首批迁移与 Portal 视口防溢出修复
- [x] **批 2（顶栏与底部练习区重排、大组件拆分与右栏统一）**：从 `HeaderBar.tsx` 拆出 `HeaderHarpPopover` 与 `HeaderPrefsPopover`（内置软件耳返快捷行并精简顶栏）；重构 `StudioExtensionCard` 为分段页签与清晰收起/展开条；从 `WaveformPanel.tsx` 拆出 `WaveformMixDrawer`；全面迁移 `RecordingExportCard` 与 `TrackListPanel` 至设计令牌
- [x] **批 3（交互细节、空状态、语义 Toast 与弹窗收敛 + `elderMode` 正交化拆分）**：新增 `EmptyState` 原语与 `.hs-toast-in` 动画；在 `AppFooterBar` 升级四态语义 Toast；将五大模态弹窗收敛至 `<Modal>`；完成方案 A（`UiMode` 收敛为 `simple/advanced`、`warm_paper` 独立内置主题、`--hs-scale` 统一缩放、`HeaderBar`「长辈一键舒适」预设与旧配置自动迁移），同步 `v0.63.0` 并完成全量验证

## M13：即兴伴奏引擎 + 即兴教练 + 半音阶专项体系（已完成 ✅，v0.64.0）
- [x] **批 1（即兴伴奏引擎 Backing Engine）**：新增 `jamStyles.ts` 与 `jamBandEngine.ts`，纯 Web Audio 实时合成鼓组/贝斯/和弦（6 种风格 + 7 套进行 + 自定义和弦解析 + 按口琴调推荐把位），在工作台扩展区接入懒加载 `JamBandPanel`
- [x] **批 2（半音阶 30 天课程、分级曲库、推杆标记与 D 收尾）**：`gradedCurriculum.ts` 拆为十孔/半音阶双轨 30 天课程；新增 `chromaticSongLibrary.ts`（18 首分级曲目）；跟吹谱面与孔位舞台新增实时 `⇥ 推杆` 状态指示并支持课程/曲目一键带伴奏开练；将 `ChromaticMasteryPanel` 与 `chromatic/` 子组件迁移至 `hs-*` 语义令牌
- [x] **批 3（即兴教练 + 半音阶素材扩充）**：新增 `improvCoach.ts` 在孔位舞台实现三层实时指引（和弦内音/音阶音/避免音）、十孔 1/2/3 把位与半音阶爵士级数切换，以及即兴后和弦内音命中率/节奏贴合度/音域评分卡；预设乐句由 4 条扩至 32 条（4 类分类筛选），练习模板由 2 个扩至 12 个
- [x] **批 4（半音阶技巧教练 + 伴奏渲染与工程持久化 + 收尾）**：`techniqueCoach.ts` 与 `TechniqueCoachModal` 新增半音阶四维评估（推杆干净度/3·7 孔换气/八度准度/颤音）并联动 `weakHoleDrill.ts` 推杆专项；新增 `OfflineAudioContext` 离线渲染伴奏为录音底轨与 `.harpproj` `jamConfig` 持久化；同步三语帮助、`ScrollingTipsTicker`、版本号 `0.64.0` 并通过全量验证

## M14：练习动力系统、严格连续打卡、曲目星级与 M13 打磨（已完成 ✅，v0.65.0）
- [x] **批 1（`practiceStats.ts` 数据层与事件接入）**：实现每日分钟目标、严格不可补签连续打卡、1–3★ 准确度+完成次数双条件曲目星级、10 项成就徽章与单元测试 `practiceStats.test.ts`，接入跟吹/课程/Improv/技巧教练完成事件
- [x] **批 2（顶栏目标环、Streak 徽标与曲目星级 UI）**：顶栏新增 SVG 环形目标与连击徽标 `PracticeGoalPill`；曲目列表、复盘条、半音阶曲库全面展示 `MasteryStarsBadge`，并消除 `practice-panels`/`practice-data` 循环 chunk
- [x] **批 3（成就徽章墙、7 日打卡条与 Jam 打磨）**：升级 `AccuracyTrackerModal` 为练习动力仪表盘（分钟目标预设、7 日打卡条、10 项成就徽章墙）；`renderJamToAudioBuffer` 接入 `-14 LUFS / -1 dBFS` 响度归一并加固 `JamBandPanel` 大字模式布局
- [x] **批 4（存储迁移、文档与全量验证）**：扩展 `storageMigration.ts` 至 Schema v3，同步三语帮助文档、`ScrollingTipsTicker`、UI 回归测试，版本升至 `v0.65.0` 并通过全量前端/Rust 验证

## M15：分乐器段位考核与布鲁斯 Cross Harp 专项课程（已完成 ✅，v0.66.0）
- [x] **批 1（`rankExam.ts` 段位数据层）**：实现十孔布鲁斯与半音阶独立 3 阶考核（60/80/92% 阈值、软性解锁称号、重复挑战最高分保留与 PB 融合），接入 `storageMigration.ts` 与单元测试 `rankExam.test.ts`
- [x] **批 2（段位考核 UI 与仪表盘接入）**：新增 `RankExamDrawer` 考核抽屉与 `FollowAlongPanel` 考核横幅/自动成绩结算，在 `AccuracyTrackerModal` 新增「分乐器段位与称号」展示卡片并补充冒烟测试
- [x] **批 3（布鲁斯 Cross Harp 专项课程数据）**：新增 `bluesCrossHarpCourse.ts`（C 调十孔 `1=G` 二把位 6 课渐进课程 + 4/3 孔压音/颤音/芝加哥 Riff/12 小节独奏），配套 `blues12` Jam 预设与全音符孔位映射单测
- [x] **批 4（课程抽屉集成、并入段位考核与收尾）**：在 `CurriculumDrawer` 新增「布鲁斯二把位」页签与一键带伴奏开练，将 Cross Harp 课程曲目并入十孔二/三阶考核；升级 Schema v4、三语帮助文档与版本号 `v0.66.0` 并完成全量验证

## M16：作品产出与分享（已完成 ✅，v0.67.0）
- [x] **批 1（海报渲染核心 `shareCard.ts`）**：抽出 `PracticeReportModal` 单曲成绩卡绘制并新增 `buildAchievementCardData` / `drawAchievementCard`（1080×1350 竖版、4 套主题配色），补充 `shareCard.test.ts`
- [x] **批 2（海报预览与分享 UI）**：新增懒加载 `ShareCardModal` 并在 `AccuracyTrackerModal` 接入「生成分享海报」入口，支持主题切换、本地 PNG 下载与剪贴板图片复制（纯本地生成、不联网上传）
- [x] **批 3（Jam + 录音一键混缩导出）**：在 `jamBandEngine.ts` / `AudioEngine.ts` / `jamExportHelper.ts` / `useProjectAndExport.ts` 与 `RecordingExportCard.tsx` 接入一键离线渲染 Jam 伴奏并混缩导出 WAV/FLAC/MP3（含 300 秒上限提示与单测 `jamExportHelper.test.ts`）
- [x] **批 4（主题/大字冒烟测试与文档收尾）**：在 `smoke.test.tsx` 补充海报/Jam 导出/三档字号回归校验，同步三语帮助文档、`roadmap.md`、`log.md` 与版本号 `v0.67.0` 并通过全量验证

## M17：1.0 冲刺与正式版发布（已完成 ✅，v1.0.0）
- [x] **批 1（稳定性与数据安全）**：新增全局 `ErrorBoundary`（支持一键导出 JSON 诊断报告/复制错误/重载）；`AudioEngine` 与 `useAudioDevicesAndMonitor` 增加音频设备热插拔自动回落系统默认设备及 `track.onended` 监听；`storageMigration.ts` 升至 Schema v5，`projectSerializer.ts` 增加 `harmonicaType` 回退校验；`App.tsx` 增加录音/未保存音轨 `beforeunload` 防误关提示
- [x] **批 2（三语一致性与审计）**：新增 `i18nParity.test.ts` 自动校验 `zh/en/ja` key 集合完全一致且无空串；补齐 `ShareCardModal` 四套配色名称三语文案
- [x] **批 3（发布文档、主题巡检与正式说明书）**：更新 `README.md`（公开 Release 链接、SmartScreen 放行与 SHA256 校验）；将 `HelpAndOnboarding` 与 `PluginManagerModal` 迁移至 `hs-*` 四主题/缩放令牌；编撰图文并茂的《HarpStudio 官方使用手册》`docs/manual/HarpStudio_User_Manual_zh.pdf` 并发布 `v1.0.0` 正式版

## M18：1.0 后收口、稳定性加固与架构拆分（已完成 ✅，v1.0.2–v1.1.0）
- [x] **批 0（收口并发布 `v1.0.2`）**：验证并提交工作区导出进度弹窗（`ExportProgressModal`）、48% 响度标准化卡死修复、FLAC 二进制 IPC、伴奏启停去爆音及离线 Ed25519 Pro 授权体系，推送 `v1.0.2` 标签与中文 Release 说明
- [x] **批 1（稳定性与数据安全）**：Rust 端 `file_io.rs` 与 `save_diagnostics_file` 全量切换 `atomic_write_bytes`（写失败自动清理 `.tmp` 防止半成品）；`exportPipeline.ts` 增加 FLAC 256MB IPC 前置限制提示；`diagnostics.ts` 新增导出结果记录与运行时设备上下文快照，供 `ErrorBoundary` 崩溃导出自动附带
- [x] **批 2（大文件模块化拆分）**：从 `App.tsx` 抽出 30Hz 节流轮询 hook `useMeterAndPitchLoop.ts`；从 `AudioEngine.ts` 抽出纯计算音高匹配与电平处理器 `meterPitchProcessor.ts`（行为零变化）
- [x] **批 3（测试与性能回归基线）**：从 `modules.test.ts` 拆出 `chromaticScales.test.ts`；新增 `exportAndPitchRegression.test.ts`（覆盖 FLAC IPC 上限、诊断快照、`meterPitchProcessor` 与 100 帧 YIN 性能回归基线）；补充 `ExportProgressModal` DOM 测试并消除 `ProGate` 测试 `act(...)` 警告
- [x] **批 4（文档与发布 `v1.1.0`）**：同步更新 `roadmap.md`、`log.md` 与版本号 `v1.1.0` 并通过全量前后端测试与 Clippy 校验

## M19：商业化与 Pro 体验闭环（已完成 ✅，v1.1.1）
- [x] **批 1（Free / Pro 门控体验修复与对齐）**：修复 `StudioExtensionCard` 免费版录音误弹复盘简谱轨锁定卡；`ProGate` 支持 `zh/en/ja` 三语；`FollowAlongPanel` / `FollowAlongToolbar` 接入前 5 首免费、导入与段位考核引导；`WaveformPanel` / `WaveformMixDrawer` 对移调与变速接入 Pro 引导与 `ProBadge`
- [x] **批 2（离线授权交互打磨与健壮性）**：Rust `license_activate` 切换 `atomic_write_bytes` 原子写；`license.ts` 新增三语错误本地化 `formatLicenseError`、申请模板生成与 `PRO_PURCHASE_INFO`（早鸟买断 ¥68 / $9.9 + `support@harpstudio.app`）；`LicenseModal` 新增购买引导卡片、拖拽 `.hslic` 激活与移除授权二次确认；补充 `licenseUX.test.ts` 与 `uiInteractions.test.tsx` 回归测试
- [x] **批 3（官方文档、三语 README 与发布 `v1.1.1`）**：更新 `HelpAndOnboarding` 第 14 节、官方中文说明书 `manual.html` / `HarpStudio_User_Manual_zh.pdf` 与三语 `README`；版本号升至 `v1.1.1` 并通过全量验证

## M20：声学延迟校准向导、GeneralUser GS 音色与完整内置曲库（代码已发布 v1.1.2，待真机实测 📋）
- [x] **批 1（入口清理与延迟校准向导弹窗 + 外放回环引导）**：将 `RecordingExportCard` 状态条 `校准 Xms` 改为可点击弹窗入口并移除耳返区重复校准按钮；新建 `LatencyCalibrationModal`，接入外放声学回环前置检查、实测反馈与失败转引导
- [x] **批 2（戴耳机节拍对拍校准与按后端持久化）**：新增固定节拍起音对拍校准算法（`tapLatencyCalibration.ts`）与弹窗交互（播放 8 拍节拍器采集起音时间差中位数，解决戴耳机叠录无法回环痛点），并按 WebAudio / WASAPI 分别持久化补偿值
- [x] **批 3（三语文案、单测回归）**：补齐 `zh/en/ja` 文案、对拍算法单测（`tapLatencyCalibration.test.ts`）与弹窗 DOM 回归测试（`uiInteractions.test.tsx`），全量前端测试与构建通过
- [x] **批 4（GeneralUser GS 真实 MIDI 音色库接入）**：内置 `GeneralUser_GS.sf2` 与 `spessasynth_lib`，实现 Pro 专享 GS 真实采样引擎与轻量合成音切换（含 `GuideMelodySynth`、`ChordDroneSynth`、`JamBandEngine` 实时/离线混缩导出与默认钢琴等 4 种示范音色切换）
- [ ] **真机实测收口（延后）**：待后续安排真机实测（WASAPI + WebAudio + 戴耳机叠录 + GS 真实音色试听与导出）验证对齐精度与音质

## M21：细节体验打磨（代码已发布 v1.1.3，待真机实测 📋）
- [x] **批 1（GS 音色库动态分包与静默预热）**：`soundFontService.ts` 动态导入 `spessasynth_lib` / `spessasynth_core` 消除 `audio-engine` 大包告警；在 `FollowAlongPanel` / `JamBandPanel` 挂载时按需预热 `GeneralUser_GS.sf2`
- [x] **批 2（就近音色切换 + 节拍器 GS 真实敲击采样）**：在 `FollowAlongPanel` 与 `JamBandPanel` 提供就近示范音色/GS 状态切换入口；`Metronome.ts` 的 `woodblock` / `drumkit` / `cowbell` / `shaker` 在 Pro+GS 模式下自动升级为 GM Channel 9 真实敲击音色
- [x] **批 3（长曲跟吹小节进度、续吹与 4 小节快循环）**：新增 `computeFourBarLoopRange`、实时「第 X / N 小节」进度、一键「循环本4小节」与暂停后「从第 X 小节续吹」
- [x] **批 4（多语言硬编码清理与单测回归）**：清理 `RecordingExportCard` 与 `HeaderPrefsPopover` 硬编码中文并同步 `i18n.ts` 三语键，补齐单测并发布 `v1.1.3`（使用手册暂延后更新）

## M22：口琴孔位谱纸导出、个人数据全量备份与文档手册同步（代码已发布 v1.1.4，待真机实测 📋）
- [x] **批 1（口琴孔位谱纸排版与导出引擎，Pro）**：新增 `tabSheetExporter.ts` 与懒加载 `TabSheetExportModal`，支持 A4 比例高清 PNG、A4 打印/另存为 PDF 与纯文本孔位对照 `.txt`（覆盖十孔压音与半音阶 `⇥` 推杆标记），在 `FollowAlongToolbar` 接入 `tab_sheet_export` Pro 门控
- [x] **批 2（个人练琴与配置全量备份/恢复，免费）**：新增 `userDataBackup.ts` 与懒加载 `UserBackupModal`，支持带 FNV-1a checksum 校验的 `.harpbackup.json` 导出及合并/覆盖两种安全恢复模式（不触碰离线 Pro 授权），并在 `HeaderPrefsPopover` 与 `AccuracyTrackerModal` 提供免费入口
- [x] **批 3（三语帮助中心、滚动提示与官方使用手册同步）**：在 `HelpAndOnboarding` 与 `ScrollingTipsTicker` 补齐 M20–M22 三语指引；同步更新 `docs/manual/manual.html` 与 `generate_pdf.py` 并重新生成 `HarpStudio_User_Manual_zh.pdf`
- [x] **批 4（回归测试与发版 `v1.1.4`）**：新增 `tabSheetAndBackup.test.ts` 与 `uiInteractions.test.tsx` 回归用例，版本号升至 `v1.1.4` 并完成全量验证与中文 Release 发布

## M23：细节打磨与四主题/三语一致性收口（代码已发布 v1.1.5，待真机实测 📋）
- [x] **批 1（四主题设计令牌迁移）**：将 `FollowAlong*`、`Metronome*`、`LiveTabTranscriberPanel`、`EarTrainingPanel`、`JianpuImageImportModal`、`TechniqueCoachModal`、`ReedTunerPanel` 共 13 个组件中约 260 处硬编码暗色色值迁移至 `hs-*` 语义令牌，消除浅色/护眼米黄主题黑块（保留乐器舞台/示波器高对比深底）
- [x] **批 2（公共 `Modal` `Esc` 关闭与弹窗内反馈）**：`ui/Modal.tsx` 统一支持 `closeOnEscape`（默认开启），为 `TabSheetExportModal` 与 `UserBackupModal` 增加就地成功确认条
- [x] **批 3（孔位谱纸排版与拍号自动推断）**：`tabSheetExporter.ts` 新增 `inferBeatsPerMeasure`（自动识别 3/4、4/4 等拍号）、`drawRoundedRect` 兼容封装与密集小节自适应字号排版
- [x] **批 4（M22 三语化对齐与发版 `v1.1.5`）**：将谱纸导出、个人数据备份弹窗及入口文案全面迁移至 `i18n.ts`（`zh/en/ja`），补充 `Esc` 与英文界面回归测试并发布 `v1.1.5`

## M24：稳定性加固与可观测性增强（代码已发布 v1.1.6，待真机实测 📋）
- [x] **批 1（GS 音色引擎防重试风暴与关闭保护）**：`soundFontService.ts` 新增 15s 失败冷却退避（切回 `'gs'` 时重置）、已关闭 `AudioContext` 拦截、调度异常兜底回退与离线渲染参数边界钳制
- [x] **批 2（录音编排器防状态锁死）**：为 `startPunchInSession` 与 `startLoopTakeSession` 补齐 `try / catch / finally` 与异步错误诊断入库，确保极端异常下仍恢复录音状态与原 AB 循环
- [x] **批 3（Rust WASAPI `Drop` 回收与流错误入库）**：`WasapiEngine` 实现 `Drop` 自动停止采集与耳返线程；4 处 WASAPI 流错误同步写入 `append_runtime_log` 供诊断包捕获
- [x] **批 4（存储配额保护、工程容错与发版 `v1.1.6`）**：新增 `safeStorageSetItem` 防御 `QuotaExceededError`、修复 `projectSerializer.ts` 遗漏 `chromatic14` 类型回退、补充 `stabilityHardening.test.ts` 与 Rust `Drop` 单测并发布 `v1.1.6`

## M25：日常练琴与视觉交互体验精细打磨（代码已发布 v1.1.7，待真机实测 📋）
- [x] **批 1（长曲切歌回滚、减弱动效与 GS 状态反馈）**：`FollowAlongPanel.tsx` 切歌时自动滚回第 1 音符并重置断点；实时跟随适配 `data-reduced-motion` 与系统 `prefers-reduced-motion`；示范音色旁接入 `getSoundFontLoadState()` 加载中提示
- [x] **批 2（点击小节设为续吹起点与滚动条/焦点美化）**：点击小节序号即同步设定 `resumeFromNoteIdx`，一键从选中段落续吹；`src/index.css` 升级 `var(--hs-border)` / `var(--hs-muted)` 四主题自适应细滚动条与全局 `focus-visible` 轮廓
- [x] **批 3（回归验证与发版 `v1.1.7`）**：通过全量前后端自动化校验并发布 `v1.1.7` 中文 GitHub Release

## M26–M30：真机修复、曲目伴奏生成与全面巡检（已完成 ✅，v1.1.8）
- [x] **GS 节拍器与孔位谱纸修复**：修复 Pro + GS 模式下节拍器真实音色无声问题；修复 `tabSheetExporter.ts` 标准简谱时值标记与低音点重叠
- [x] **曲目针对性伴奏生成 (`songAccompaniment.ts`)**：接入基于当前曲谱调性、拍号与旋律特征的自动和弦/风格匹配，替代单一默认模板；强化 `JamBandEngine`、`chordDroneSynth.ts` 与 `guideSynth.ts` 调度联动
- [x] **UI 细节与稳定性巡检**：对 `FollowAlongToolbar`、`MetronomeBar`、`EarTrainingPanel`、`JianpuImageImportModal` 等面板做布局与状态稳定性打磨；同步更新中文官方使用手册并发布 `v1.1.8`

## M31–M34：商业级 UI 视觉打磨与调性边界修复（已完成 ✅，v1.1.9）
- [x] **商业级 UI 统一打磨**：优化 `index.html` 字体与全局视觉层次，系统性润色 `AccuracyTrackerModal`、`ChromaticMasteryPanel`、`EarTrainingPanel`、`HarmonicaVisualizer`、`FollowAlongCustomEditor`、`FollowAlongPanel`、`AppFooterBar`、`ExportProgressModal` 等核心界面细节
- [x] **半音阶与复音口琴排除 Low 调**：在 `harmonicaMap.ts`、`App.tsx`、`HeaderHarpPopover.tsx`、`FollowAlongToolbar.tsx`、`StudioExtensionCard.tsx` 中，当选择半音阶或复音口琴时自动排除不适用的 Low 调选项并回落标准调，补充 `stabilityHardening.test.ts` 回归测试并发布 `v1.1.9`

## M35–M37：伴奏引擎全面重做与谱纸预览修复（已完成 ✅，v1.2.0）
- [x] **谱纸导出预览修复**：`TabSheetExportModal` 默认采用完整 A4 `'fit'` 自适应预览（支持 `'fit' | 'detail'` 切换）；当曲谱无歌词/和弦时自动禁用对应开关并提示；`tabSheetExporter.ts` 根据实际可见歌词/和弦动态计算行高 `ROW_H`
- [x] **M35 人工编曲库与多织体风格扩展**：`jamStyles.ts` 新增 `classic_folk` 分组及 9 种经典/民谣/世界风格（总计 16 种），引入 `CompPlayMode`（柱式/分解/上下扫弦）、`PadEvent`（Ch 3 铺底）与 `JamGmPrograms`；新建 `songArrangements.ts` 覆盖内置曲库、36 首半音阶分级曲、6 首布鲁斯 Cross Harp 及 30 天课程核心曲目人工编曲
- [x] **M36 声部连接、混音空间、加花与跟吹联动**：新增 `voiceLeadChordMidis` 平滑声部连接、`JamMixProfile` 声像（CC10）与混响（CC91）、4 小节乐句尾奏加花、确定性人味微偏移、`seekBar`/`setLoopRange` A-B 循环联动，以及 Web Audio 合成器音色升级
- [x] **M37 延音、A/B 段织体、房间混响与小节和弦编辑**：新增 `arpeggioSustain`、`compB` / `sectionBStartBar` A/B 段织体切换、`ConvolverNode` 合成器房间混响、GS 通道音量（CC7）缓存修正与小节芯片点击编辑和弦（`barChordOverrides`）；补充 `songArrangements.test.ts` 与 `jamEngineSync.test.ts`（26 个测试文件 206 项全过），发布 `v1.2.0`

## M38：质量收敛与可验证性加固（已完成 ✅）
- [x] **CI 质量门槛恢复**：仓库公开后重跑 GitHub Actions，`verify-rust` 与 `verify-web` 全量恢复绿色通过
- [x] **P1 谱纸密集小节重叠修复**：在 `tabSheetExporter.ts` 抽出 `computeMeasureNoteLayout()` 纯函数，按 `unitW` 动态缩放简谱/孔位字号并钳制胶囊最大宽度 `unitW - 3`，彻底消除密集小节相邻音符与胶囊碰撞；在 `tabSheetAndBackup.test.ts` 补充《欢乐颂》M4/M10 及 8 音符密集小节布局回归测试
- [x] **P2 伴奏风格差异审计与同小节 A/B 对比试听**：新增 `jamStyleAudit.ts` 与 `jamStyleAudit.test.ts`，对 16 种风格两两组合（120 对）做鼓组/贝斯/织体/拍号配器差异度自动审计，并优化 `chinese_folk_guzheng` 花指滚奏织体拉开与指弹民谣差异；在 `FollowAlongPanel.tsx` 新增伴奏栏「A/B对比」一键同小节风格切换试听

## M39：自动更新链路闭环与全套文档对齐（已完成 ✅，v1.2.1）
- [x] **应用内签名自动更新链路**：新增 `scripts/release.ps1` 一键发布脚本，自动加载本机 `~/.tauri/harpstudio.key` 签名私钥执行 `createUpdaterArtifacts: true` 打包、生成 `.sig`、`SHA256SUMS.txt` 与指向 `harp-studio-releases` 的 `latest.json` 并支持同步上传双仓库 Release
- [x] **全套文档对齐至 `v1.2.1`**：同步更新 `docs/manual/manual.html` 与重生成 `HarpStudio_User_Manual_zh.pdf`，对齐三语 `README`（`zh/en/ja`）的 Tauri 2 命令、M31–M38 新特性及 `GeneralUser GS` 许可致谢


## M41：引擎调度集成测试与 FollowAlongPanel 拆分（已完成 ✅）
- [x] **FakeAudioContext 测试底座与调度集成测试**：新增 `src/test/fakeAudioContext.ts`、`jamBandEngine.integration.test.ts`（7 项）与 `metronome.integration.test.ts`（5 项），覆盖实时调度网格、动态改速、A-B 循环、`seekBar`、GS 未加载回退与定时器清理，并修复 `JamBandEngine.seekBar` 未清理过期 `uiTimeouts` 的潜在闪回问题
- [x] **FollowAlongPanel.tsx 行为不变拆分**：从 2146 行拆分为 1483 行，抽离 `useAccompanimentBar`、`useFollowImport`、`useFollowPedalShortcuts`、`useFollowSession` 4 个内聚 Hook，全量 29 个测试文件 221 项测试与 Rust 校验全绿

## M42–M47：新手体验闭环、专业录音补齐、技法示波器与生态导出（已完成 ✅，v1.2.3）
- [x] **M42（新手向导与跟吹诊断）**：3 步交互式向导（选琴联动 + 麦克风自检试吹 + 记号图解）与 `practiceDiagnostics.ts` 五类问题实时轻量纠错及报告诊断
- [x] **M43（无缝 Punch-In 与可视化 Comping）**：`punchInSpliceAudio()` 支持目标音轨 15ms Crossfade 无缝补录（可撤销）+ `CompingLaneEditor` 可视化 Take 波形泳道选段与单段试听
- [x] **M44（实时压音轨迹与颤音仪）**：`liveTechniqueAnalyzer.ts` + `LiveTechniqueScopePanel` 舞台第 3 页签，提供 3 秒滚动压音曲线与颤音速率/深度/规律度实时分析
- [x] **M45（标准 MIDI & MusicXML 导出）**：`scoreExporter.ts` 在谱纸弹窗支持导出 `.mid`（SMF Format 0）与 `.musicxml`（MusicXML 3.1）
- [x] **M46（曲库难度分级与打卡激励）**：`songDifficulty.ts` 自动评估「入门 / 进阶 / 挑战」三级并支持筛选；`PracticeReportModal` 展示连续打卡与新解锁成就徽章
- [x] **M47（文档同步与发布 `v1.2.3`）**：同步 Wiki、全量前后端校验并发布签名安装包至 `zmdwmq/harp-studio`

## M48：伴奏/导出打磨、UI 质感、全面审计与云端自动发版验证（已完成 ✅，v1.2.4）
- [x] **伴奏与谱纸导出打磨**：抽离 4/8 小节多拍鼓组过门 `resolvePhraseDrumFill()` 与力度人味微调，新增 `auditSongAccompanimentDiversity()`；增强谱纸宽孔位胶囊权重与窄小节歌词字号自适应
- [x] **UI 质感与全面审计**：提升浅色主题 `--hs-muted` 对比度至 WCAG AA，完善 `Button`/`Modal` 微交互及自定义弹窗 `role="dialog"` / `aria-label` 无障碍属性
- [x] **云端自动发版验证（`v1.2.4`）**：通过 `git push origin v1.2.4` 触发 GitHub Actions 全自动构建、Tauri 签名与主仓 Release 发布

## M49：技术债清理、包体积优化、手册同步与全量回归（已完成 ✅，v1.2.5）
- [x] **统一存储工具 `safeStorage.ts`**：封装异常/损坏/配额安全的 `safeGetJson`/`safeSetJson`，迁移高风险模块并补充单元测试
- [x] **包体积与大文件优化**：`vite.config.ts` 拆出 `vendor-spessasynth` / `vendor-onnxruntime` / `vendor-tauri` 消除 >500 kB 告警；`jamBandEngine.ts` 抽离纯合成模块 `jamSynth.ts`（零行为变更）
- [x] **手册同步与发布 `v1.2.5`**：更新 `manual.html` 与重生成 `HarpStudio_User_Manual_zh.pdf`，完成全量前后端回归并走云端自动发版

## M50：全量 `safeStorage` 迁移、`AudioEngine`/`App` 拆分与测试补强（已完成 ✅，v1.3.0）
- [x] **全量 `safeStorage` 迁移**：分批迁移核心状态与全部其余模块共 36 个文件的 `localStorage` 直接调用，保留原键名并对损坏 JSON/异常存储自动回退默认值
- [x] **`AudioEngine.ts` 与 `App.tsx` 拆分**：`AudioEngine.ts`（2588 → 2193 行）抽离 `audioEngineUtils.ts` / `audioEnginePlayback.ts` / `audioEngineMic.ts`；`App.tsx`（2053 → 1850 行）抽离 `useStudioAudioPrefs.ts` / `useStudioWorkspacePrefs.ts` / `useMetronomeRoutineActions.ts`
- [x] **单测补强与全量回归**：新增 `audioEngineUtils.test.ts` 与迁移模块损坏 JSON 回退用例，全量 36 个测试文件 253 项、前端构建与 Rust 校验全绿

## M51：引导/工作台模式与 30 天课程自动推进（已完成 ✅，v1.3.0）
- [x] **「引导 / 工作台」双模式**：新增 `experienceMode.ts` 与顶栏/首启向导切换，隐藏引导模式下的底层音频工程控件并保持与 Pro 授权完全正交
- [x] **30 天课程自动推进与薄弱孔位加练**：新增 `curriculumProgress.ts` 与 `GuidedCurriculumBanner.tsx`，达标（≥ 75 分）自动通关解锁下一课，并在报告弹窗直达下一课或薄弱孔位专项加练
- [x] **全量回归与新增单测**：新增 `experienceMode.test.ts`、`curriculumProgress.test.ts` 与 `HeaderBar` 引导模式 UI 测试，全量 38 个测试文件 260 项、前端构建与 Rust 校验全绿

## M52：数据层版本化与统一存储注册表（已完成 ✅，v1.3.0）
- [x] **统一注册表 `storageKeys.ts`**：集中声明全部 `STORAGE_KEYS`、`JSON_SCHEMA_KEYS`、`USER_BACKUP_EXACT_KEYS` 与旧键别名映射，消除历史键名漂移
- [x] **有序版本迁移（Schema v6）**：升级 `storageMigration.ts` 支持增量 `MIGRATION_STEPS`，对齐 `userDataBackup.ts` 导入导出往返一致
- [x] **历代工程回归夹具**：新增 v0/v1/v2 工程夹具与 `projectMigrationRegression.test.ts`、`storageMigration.test.ts`，全量 40 个测试文件 267 项与 Rust 校验全绿

## M53：崩溃与自愈（已完成 ✅，v1.3.0）
- [x] **面板级 `PanelErrorBoundary` 隔离**：包裹 7 个核心面板卡片，局部渲染异常可一键重置恢复且不连累整页
- [x] **工程自动保存与恢复**：基于 IndexedDB 压缩草稿 + 启动非阻塞横幅，防抖保存与录音定期快照双保险
- [x] **设备热插拔与录音断线自愈**：录音中麦克风断开先紧急保存已录片段再自动回落设备，并监听 `AudioContext` 状态自动恢复；全量 42 个测试文件 270 项与 Rust 校验全绿

## M54：测试覆盖扩展与 CI 质量门禁（已完成 ✅，v1.3.0）
- [x] **`AudioEngine` 拆分模块测试**：新增 `audioEnginePlayback.test.ts`（3 项）与 `audioEngineMic.test.ts`（2 项），覆盖回放调度、循环缩放、设备枚举与 WASAPI/WebAudio 回落
- [x] **Playwright Web 端关键流程 E2E**：新增 `playwright.config.ts` 与 `e2e/core-flow.spec.ts`，验证模式切换、选琴、跟吹流程与谱纸导出入口（Chromium 稳定通过）
- [x] **Bundle 体积预算与 CI 门禁**：新增 `scripts/check-bundle-budget.mjs`（+10% 体积红线），并将 `check:bundle`、Playwright E2E、`npm audit --audit-level=high` 与 `rustsec/audit-check@v2` 接入 `.github/workflows/ci.yml`

## M55：练习数据洞察（已完成 ✅，v1.4.0）
- [x] **周/月报告聚合引擎 `practiceInsights.ts`**：统一输出 7 天/30 天时长、活跃天数、断档日补零、环比涨跌、技巧三维趋势与高频薄弱孔位 Top 5
- [x] **准音弹窗与分享卡联动**：升级 `AccuracyTrackerModal.tsx` 周/月报视图与 `shareCard.ts` 周期洞察 PNG 导出，新增 `practiceInsights.test.ts`（3 项）通过回归

## M56：曲库与内容生态（已完成 ✅，v1.4.0）
- [x] **内置曲库授权审计**：新增 `songCatalogAudit.ts`，覆盖全部 42 首内置曲目的授权台账与元数据一致性校验
- [x] **`.harppack` 导入安全校验**：加固 `harpPack.ts` 体积限制、合法类型/调性白名单、简谱有效性及 WAV 头校验
- [x] **MIDI/MusicXML 舒适音域移调**：新增 `scoreRangeFit.ts` 并在 `midiParser.ts`、`scoreImporter.ts`、`useFollowImport.ts` 自动适配目标口琴音域，新增 `songEcosystem.test.ts`（3 项）通过回归

## M57：录音/母带专业化（已完成 ✅，Phase 3）
- [x] **总线压限与 True Peak（−1 dBTP）检测**：升级 `loudnessNormalizer.ts`（4x 过采样三次 Hermite 插值 `measureTruePeakDb` 与立体声联动 `applyTruePeakBusLimiter`）及 `exportPipeline.ts`
- [x] **非破坏性每轨 FX 旁路**：为 `TrackMetaSnapshot`、`audioEnginePlayback.ts`、`mixRenderer.ts`、`TrackListPanel.tsx` 与 `projectSerializer.ts` 接入 `fxBypass`
- [x] **设备指纹自动匹配历史校准延迟**：新增 `deviceLatencyProfile.ts` 并接入 `useRecordingStudio.ts` 与 `App.tsx`，新增 `masteringAndLatency.test.ts`（3 项）

## M58：伴奏质量阶段二（已完成 ✅，Phase 3）
- [x] **Seeded 离线回归基线与人性化段落引擎**：新增 `jamHumanizer.ts`，抽离纯函数 `buildJamEventTimeline` 并接入 `JamBandPanel.tsx` 段落切换（`自动 A/B` / `A 主歌` / `B 副歌` / `C 过门`）
- [x] **SF2 内存复用与首音延迟优化**：升级 `soundFontService.ts` 缓存离线 `SoundBank` 实例并新增 `getSoundFontDiagnostics()` / `releaseSoundFontCache()`，新增 `jamQualityPhase2.test.ts`（3 项）

## M59：Windows 分发与合规（已完成 ✅，Phase 3）
- [x] **第三方许可与分发合规**：新增 `THIRD_PARTY_LICENSES.md` 并随 `tauri.conf.json` 资源与便携版 ZIP 一同分发
- [x] **条件式 Authenticode 签名与 ORT 懒加载门禁**：升级 `win-release.yml`，新增 `scripts/verify-release-assets.mjs`（`check:release-assets`）与 `distributionCompliance.test.ts`（3 项）

## M60：v2.0 集成收官（已完成 ✅，Phase 3）
- [x] **Opt-in 本地隐私统计与脱敏反馈模板**：新增 `feedbackAndStats.ts`（默认关闭、纯本机统计、自动剥离路径）并在 `HelpAndOnboarding.tsx` 与 `diagnostics.ts` 集成
- [x] **收官测试与文档同步**：新增 `v2Integration.test.ts`（2 项）并同步路线图与变更日志
