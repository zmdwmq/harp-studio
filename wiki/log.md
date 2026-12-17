# 项目变更日志 (Log)

> 早期历史日志（2026-11）已归档至 [archive/log-2026-11.md](archive/log-2026-11.md)。

## [2026-12-17] release | HarpStudio v2.0.0（Phase 3 专业品质与分发合规：M57–M60）
- **M57 录音/母带专业化**：升级 [loudnessNormalizer.ts](file:///f:/google/harp-studio/src/core/loudnessNormalizer.ts)（4x True Peak 与 `-1.0 dBTP` 总线压限）与 [exportPipeline.ts](file:///f:/google/harp-studio/src/audio/exportPipeline.ts)，接入每轨非破坏性 `fxBypass`（[TrackListPanel.tsx](file:///f:/google/harp-studio/src/components/TrackListPanel.tsx) / [audioEnginePlayback.ts](file:///f:/google/harp-studio/src/audio/audioEnginePlayback.ts) / [mixRenderer.ts](file:///f:/google/harp-studio/src/audio/mixRenderer.ts)），新增 [deviceLatencyProfile.ts](file:///f:/google/harp-studio/src/core/deviceLatencyProfile.ts) 与 [masteringAndLatency.test.ts](file:///f:/google/harp-studio/src/core/__tests__/masteringAndLatency.test.ts)（3 项）。
- **M58 伴奏质量阶段二**：新增 [jamHumanizer.ts](file:///f:/google/harp-studio/src/core/jamHumanizer.ts)，抽离纯函数 `buildJamEventTimeline` 并接入 [JamBandPanel.tsx](file:///f:/google/harp-studio/src/components/JamBandPanel.tsx) 段落切换；优化 [soundFontService.ts](file:///f:/google/harp-studio/src/audio/soundFontService.ts) 离线 `SoundBank` 复用；新增 [jamQualityPhase2.test.ts](file:///f:/google/harp-studio/src/core/__tests__/jamQualityPhase2.test.ts)（3 项）。
- **M59 Windows 分发与合规**：新增 [THIRD_PARTY_LICENSES.md](file:///f:/google/harp-studio/THIRD_PARTY_LICENSES.md)，在 [win-release.yml](file:///f:/google/harp-studio/.github/workflows/win-release.yml) 预留条件式 Authenticode 签名，新增 [verify-release-assets.mjs](file:///f:/google/harp-studio/scripts/verify-release-assets.mjs) 与 [distributionCompliance.test.ts](file:///f:/google/harp-studio/src/core/__tests__/distributionCompliance.test.ts)（3 项）。
- **M60 v2.0 集成收官**：新增 [feedbackAndStats.ts](file:///f:/google/harp-studio/src/core/feedbackAndStats.ts)（Opt-in 本地隐私统计 + 脱敏反馈模板），集成至 [HelpAndOnboarding.tsx](file:///f:/google/harp-studio/src/components/HelpAndOnboarding.tsx) 与 [diagnostics.ts](file:///f:/google/harp-studio/src/core/diagnostics.ts)，新增 [v2Integration.test.ts](file:///f:/google/harp-studio/src/core/__tests__/v2Integration.test.ts)（2 项）。

## [2026-12-17] release | HarpStudio v1.4.0（Phase 2 学习闭环深化：M55–M56）
- **M55 练习数据洞察**：新增 `practiceInsights.ts`（7 天周报 / 30 天月报聚合、断档日补零、环比对比、技巧三维趋势与薄弱孔位排行），升级 `AccuracyTrackerModal.tsx` 视图并支持在 `shareCard.ts` 导出带周期洞察的 PNG 分享卡。
- **M56 曲库与内容生态**：新增 `songCatalogAudit.ts`（42 首内置曲目授权台账与元数据门禁）、加固 `harpPack.ts`（防膨胀与音频头/调性白名单校验）及 `scoreRangeFit.ts`（MIDI / MusicXML 舒适音域自动移调）。

## [2026-12-17] milestone | M56 曲库与内容生态（授权审计、.harppack 校验与舒适音域移调，未发版）
- **内置曲库授权审计（[songCatalogAudit.ts](file:///f:/google/harp-studio/src/core/songCatalogAudit.ts)）**：为全部 42 首内置曲目建立授权台账并校验元数据与简谱有效性。
- **`.harppack` 安全校验（[harpPack.ts](file:///f:/google/harp-studio/src/core/harpPack.ts)）**：增加体积防膨胀限制、乐器/调性白名单、有效音符与 `RIFF/WAVE` 音频头校验。
- **舒适音域自动移调（[scoreRangeFit.ts](file:///f:/google/harp-studio/src/core/scoreRangeFit.ts) / [midiParser.ts](file:///f:/google/harp-studio/src/core/midiParser.ts) / [scoreImporter.ts](file:///f:/google/harp-studio/src/core/scoreImporter.ts)）**：导入 MIDI/MusicXML 自动按目标口琴类型进行整八度移调并提示；补充 [songEcosystem.test.ts](file:///f:/google/harp-studio/src/core/__tests__/songEcosystem.test.ts)（3 项）。

## [2026-12-17] milestone | M55 练习数据洞察（周/月报告、技巧趋势、薄弱孔位与分享卡联动，未发版）
- **练习洞察引擎（[practiceInsights.ts](file:///f:/google/harp-studio/src/core/practiceInsights.ts)）**：实现 7 天周报 / 30 天月报聚合、断档日补 0 对齐、环比涨跌、压音/颤音/吐音三维趋势、Top 5 高频薄弱孔位与曲目星级分布。
- **弹窗与分享卡联动（[AccuracyTrackerModal.tsx](file:///f:/google/harp-studio/src/components/AccuracyTrackerModal.tsx) / [shareCard.ts](file:///f:/google/harp-studio/src/core/shareCard.ts)）**：支持周/月报切换、趋势柱状条、薄弱孔位徽章及一键导出带周期摘要的 PNG 洞察卡；补充 [practiceInsights.test.ts](file:///f:/google/harp-studio/src/core/__tests__/practiceInsights.test.ts)（3 项）。

## [2026-12-17] release | HarpStudio v1.3.0（Phase 1 引导与工程地基：M50–M54）
- **M50 架构拆分与存储安全**：全量迁移 `localStorage` 至 `safeStorage`，拆出 `AudioEngine`（`audioEngineUtils` / `audioEnginePlayback` / `audioEngineMic`）与 `App` 业务 hooks。
- **M51 引导/工作台模式与 30 天课程自动推进**：新增「引导 / 工作台」双模式（与 Pro 权益正交）及达标（≥ 75 分）自动通关、薄弱孔位加练闭环。
- **M52 数据层版本化**：集中维护 `storageKeys.ts`、升级 `storageMigration.ts` 至 Schema v6 并补齐 v0/v1/v2 工程夹具回归。
- **M53 崩溃与自愈**：7 个核心面板接入 `PanelErrorBoundary`、IndexedDB 压缩草稿自动保存恢复、录音断线紧急保存与 `AudioContext` 自动恢复。
- **M54 测试与 CI 质量门禁**：补齐 `AudioEngine` 子模块测试、Playwright Web 端关键流程 E2E、+10% Bundle 体积预算校验与依赖安全审计门禁。

## [2026-12-17] milestone | M54 测试覆盖扩展与 CI 质量门禁（Phase 1 收尾，未发版）
- **`AudioEngine` 拆分模块测试（[audioEnginePlayback.test.ts](file:///f:/google/harp-studio/src/audio/__tests__/audioEnginePlayback.test.ts) / [audioEngineMic.test.ts](file:///f:/google/harp-studio/src/audio/__tests__/audioEngineMic.test.ts)）**：补齐回放调度、HQ 缓存倍速循环、结束回调以及输入/输出设备枚举与 WASAPI 回落测试（+5 项）。
- **Playwright Web 端关键流程 E2E（[playwright.config.ts](file:///f:/google/harp-studio/playwright.config.ts) / [core-flow.spec.ts](file:///f:/google/harp-studio/e2e/core-flow.spec.ts)）**：建立 Chromium headless E2E 流程，覆盖模式切换、选琴调性、跟吹启停结算与谱纸导出门控，全流程零 `pageerror`。
- **Bundle 体积预算与 CI 质量门禁（[check-bundle-budget.mjs](file:///f:/google/harp-studio/scripts/check-bundle-budget.mjs) / [ci.yml](file:///f:/google/harp-studio/.github/workflows/ci.yml)）**：设定 +10% 产物红线并在 CI 接入体积检查、E2E、`npm audit --audit-level=high` 与 `rustsec/audit-check@v2`。

## [2026-12-15] release | HarpStudio v1.1.7（M25 体验打磨：长曲切歌回滚 · 减弱动效适配 · GS 加载指示 · 点击小节设续吹 · 滚动条与焦点美化）
- **跟吹与 GS 交互打磨（[FollowAlongPanel.tsx](file:///f:/google/harp-studio/src/components/FollowAlongPanel.tsx)）**：切歌自动滚回首音符并重置断点；滚动跟随适配 `data-reduced-motion` / `prefers-reduced-motion`；示范音色旁接入 `GS 加载中...` 状态反馈；点击小节序号同步设为续吹起点。
- **四主题滚动条与键盘焦点（[index.css](file:///f:/google/harp-studio/src/index.css)）**：滚动条接入 `var(--hs-border)` / `var(--hs-muted)` 自适应四主题，补充清晰 `:focus-visible` 轮廓。

## [2026-12-15] release | HarpStudio v1.1.6（M24 稳定性加固：GS 防重试风暴 · 录音防锁死 · Rust WASAPI Drop & 错误入库 · 存储配额保护）
- **GS 音色引擎加固（[soundFontService.ts](file:///f:/google/harp-studio/src/audio/soundFontService.ts)）**：新增 `.sf2` 失败 15s 退避冷却、已关闭 `AudioContext` 拦截、MIDI 调度异常回退及离线渲染边界钳制。
- **录音编排器防锁死（[recordingOrchestrator.ts](file:///f:/google/harp-studio/src/audio/recordingOrchestrator.ts)）**：`startPunchInSession` / `startLoopTakeSession` 增加 `try / catch / finally` 兜底与诊断入库，确保异常不锁死录音态。
- **Rust WASAPI 优雅退出与错误入库（[engine.rs](file:///f:/google/harp-studio/src-tauri/src/audio/engine.rs)）**：实现 `Drop for WasapiEngine`，并将 4 处 WASAPI 流异常同步写入 `append_runtime_log`。
- **存储配额保护与工程容错（[storageMigration.ts](file:///f:/google/harp-studio/src/core/storageMigration.ts) / [userDataBackup.ts](file:///f:/google/harp-studio/src/core/userDataBackup.ts) / [projectSerializer.ts](file:///f:/google/harp-studio/src/core/projectSerializer.ts)）**：新增 `safeStorageSetItem` 防御 `QuotaExceededError`、修复 `chromatic14` 工程迁移白名单遗漏，补充回归测试并发布 `v1.1.6`。

## [2026-12-15] release | HarpStudio v1.1.5（M23 细节打磨：四主题黑块清理 · Modal Esc 关闭 · 谱纸自适应与拍号推断 · M22 三语对齐）
- **四主题令牌迁移**：清理 `FollowAlong*`、`Metronome*`、`LiveTabTranscriberPanel`、`EarTrainingPanel`、`JianpuImageImportModal` 等 13 个组件中约 260 处硬编码暗色背景/边框/文字类，消除「浅色 / 护眼米黄」主题黑块。
- **弹窗交互与反馈**：`ui/Modal.tsx` 统一内置 `Escape` 键关闭；`TabSheetExportModal` 与 `UserBackupModal` 新增弹窗内即时成功反馈条。
- **孔位谱纸细节精修（[tabSheetExporter.ts](file:///f:/google/harp-studio/src/core/tabSheetExporter.ts)）**：新增 `inferBeatsPerMeasure` 自动推断拍号、`drawRoundedRect` 兼容封装与密集小节字号自适应。
- **M22 界面三语对齐（[i18n.ts](file:///f:/google/harp-studio/src/core/i18n.ts)）**：补齐 `zh / en / ja` 三语键并完成全量回归测试，发布 `v1.1.5`。

## [2026-12-15] release | HarpStudio v1.1.4（M22 孔位谱纸导出 · 个人数据全量备份 · 使用手册与三语帮助同步）
- **口琴孔位谱纸导出与 A4 打印（Pro，[tabSheetExporter.ts](file:///f:/google/harp-studio/src/core/tabSheetExporter.ts) / [TabSheetExportModal.tsx](file:///f:/google/harp-studio/src/components/followAlong/TabSheetExportModal.tsx) / [FollowAlongToolbar.tsx](file:///f:/google/harp-studio/src/components/followAlong/FollowAlongToolbar.tsx)）**：支持将任意曲谱按当前口琴/调性生成带十孔吹吸/压音与半音阶 `⇥` 推杆标记的高清 PNG（支持 2/4 小节每行与白底/米黄切换）、A4 可打印 HTML/PDF 与纯文本 `.txt`，接入 `tab_sheet_export` Pro 门控。
- **个人练琴与配置全量备份/恢复（免费，[userDataBackup.ts](file:///f:/google/harp-studio/src/core/userDataBackup.ts) / [UserBackupModal.tsx](file:///f:/google/harp-studio/src/components/UserBackupModal.tsx)）**：支持导出带 FNV-1a checksum 校验的 `.harpbackup.json`（涵盖打卡、成就、段位、自定义曲谱、DSP 预设、校准值与偏好），支持合并/覆盖恢复且不触碰 Pro 离线授权。
- **文档与手册同步（[HelpAndOnboarding.tsx](file:///f:/google/harp-studio/src/components/HelpAndOnboarding.tsx) / [ScrollingTipsTicker.tsx](file:///f:/google/harp-studio/src/components/ScrollingTipsTicker.tsx) / `docs/manual/`）**：补齐 M20–M22 三语指引，重新生成 `HarpStudio_User_Manual_zh.pdf`，并升版发布 `v1.1.4`。

## [2026-12-15] release | HarpStudio v1.1.3（M21 细节体验打磨：GS 分包预热 · 节拍器 GS 采样 · 长曲续吹与快循环 · 多语言清理）
- **GS 动态分包与预热（[soundFontService.ts](file:///f:/google/harp-studio/src/audio/soundFontService.ts) / [FollowAlongPanel.tsx](file:///f:/google/harp-studio/src/components/FollowAlongPanel.tsx) / [JamBandPanel.tsx](file:///f:/google/harp-studio/src/components/JamBandPanel.tsx)）**：将 `spessasynth_lib` / `spessasynth_core` 改为动态按需导入，消除 `audio-engine` 大包告警，并在进入练琴/即兴面板时静默预热 `.sf2`。
- **就近音色控制与节拍器 GS 敲击（[Metronome.ts](file:///f:/google/harp-studio/src/audio/Metronome.ts) / [FollowAlongPanel.tsx](file:///f:/google/harp-studio/src/components/FollowAlongPanel.tsx) / [JamBandPanel.tsx](file:///f:/google/harp-studio/src/components/JamBandPanel.tsx)）**：在跟吹与 Jam 面板提供就近音色/状态切换；Pro+GS 模式下将节拍器木鱼/鼓组/牛铃/沙锤接入 GM Channel 9 真实敲击采样。
- **长曲跟吹打磨（[tabParser.ts](file:///f:/google/harp-studio/src/core/tabParser.ts) / [FollowAlongPanel.tsx](file:///f:/google/harp-studio/src/components/FollowAlongPanel.tsx)）**：新增实时小节进度、一键「循环本4小节」与停顿后「从第 X 小节续吹」。
- **多语言与发版（[i18n.ts](file:///f:/google/harp-studio/src/core/i18n.ts) / [RecordingExportCard.tsx](file:///f:/google/harp-studio/src/components/RecordingExportCard.tsx) / [HeaderPrefsPopover.tsx](file:///f:/google/harp-studio/src/components/header/HeaderPrefsPopover.tsx)）**：清理界面残留硬编码中文并升版发布 `v1.1.3`。

## [2026-12-15] release | HarpStudio v1.1.2（M20 声学延迟校准向导 + GeneralUser GS 音色库 + 完整内置曲谱）
- **声学延迟校准向导**：新增 `LatencyCalibrationModal`（外放回环引导 + 戴耳机 8 拍节拍器起音对拍校准 + 按 `WebAudio` / `WASAPI` 分开持久化补偿值）。
- **GeneralUser GS 真实 MIDI 音色库（Pro 独享）**：内置 `GeneralUser_GS.sf2` 与 `spessasynth_lib`，全面升级 `GuideMelodySynth`（默认钢琴，支持电钢/口琴/吉他切换）、`ChordDroneSynth` 与 `JamBandEngine`（含离线混缩导出）。
- **完整内置曲谱扩写**：补全 `pluginSystem.ts` 与 `chromaticSongLibrary.ts` 内置歌曲至 12–30 小节完整段落，保留音阶/Riff 专项短练；版本号升至 `v1.1.2`。

## [2026-12-15] feat | M20 批 4：接入 GeneralUser GS (.sf2) 真实 MIDI 音色库（Pro 独享，待真机实测）
- **SoundFont 核心引擎与内置分发（[soundFontService.ts](file:///f:/google/harp-studio/src/audio/soundFontService.ts) / `public/soundfonts/GeneralUser_GS.sf2` / `public/worklets/spessasynth_processor.min.js`）**：
  - 引入 `spessasynth_lib` 与 `GeneralUser_GS.sf2`（附官方 `LICENSE_GeneralUser_GS.txt`），实现懒加载缓存、`WorkletSynthesizer` 实时调度与 `SpessaSynthProcessor` 纯 CPU 离线渲染。
- **三大合成器无缝升级（[guideSynth.ts](file:///f:/google/harp-studio/src/audio/guideSynth.ts) / [chordDroneSynth.ts](file:///f:/google/harp-studio/src/audio/chordDroneSynth.ts) / [jamBandEngine.ts](file:///f:/google/harp-studio/src/audio/jamBandEngine.ts)）**：
  - `GuideMelodySynth`（跟吹/练耳/和弦示范）、`ChordDroneSynth`（12 调和弦与爵士 Walking Bass）及 `JamBandEngine`（实时鼓/贝斯/铺底 + `renderJamToAudioBuffer` 离线导出）统一优先走 GS 采样，未就绪或 Free 版自动无感回退原 `OscillatorNode` 路径。
- **Pro 门控、示范音色切换与测试（[HeaderPrefsPopover.tsx](file:///f:/google/harp-studio/src/components/header/HeaderPrefsPopover.tsx) / [license.ts](file:///f:/google/harp-studio/src/core/license.ts) / [HelpAndOnboarding.tsx](file:///f:/google/harp-studio/src/components/HelpAndOnboarding.tsx) / [soundFontService.test.ts](file:///f:/google/harp-studio/src/core/__tests__/soundFontService.test.ts)）**：
  - 在偏好弹窗新增「GS 真实采样 / 轻量合成音」切换（Pro 独享，Free 点击引导升级）与示范音色切换（默认原声钢琴 GM 0，可选电钢/口琴/尼龙吉他）；在帮助文档补充 GeneralUser GS 鸣谢；全量前端验证通过（21 文件 173 项）。

## [2026-12-15] feat | M20：声学延迟校准向导弹窗与戴耳机对拍校准（待真机实测）
- **入口清理与向导弹窗（[RecordingExportCard.tsx](file:///f:/google/harp-studio/src/components/RecordingExportCard.tsx) / [LatencyCalibrationModal.tsx](file:///f:/google/harp-studio/src/components/LatencyCalibrationModal.tsx) / [AppModalsLayer.tsx](file:///f:/google/harp-studio/src/components/AppModalsLayer.tsx) / [App.tsx](file:///f:/google/harp-studio/src/App.tsx)）**：
  - 将状态条 `校准 Xms` 升级为可点击 Pill 入口，折叠区按钮改为打开校准向导，并移除耳返区重复的第二个校准按钮。
  - 新增懒加载 `LatencyCalibrationModal`（路径 A 外放声学回环前置检查 + 失败转戴耳机对拍引导；路径 B 8 拍节拍器起音对拍；底部 `-5/+5 ms`、滑块与归零微调）。
- **戴耳机对拍算法与按后端分存（[tapLatencyCalibration.ts](file:///f:/google/harp-studio/src/audio/tapLatencyCalibration.ts) / [AudioEngine.ts](file:///f:/google/harp-studio/src/audio/AudioEngine.ts) / [useRecordingStudio.ts](file:///f:/google/harp-studio/src/hooks/useRecordingStudio.ts)）**：
  - 实现 `analyzeTapCalibrationOffsets` 与 `runTapLatencyProbe`，支持剔除首拍与离群值取起音偏移中位数，并暴露 `engine.measureTapLatencyMs`。
  - 按 `webaudio` / `wasapi` 分别持久化 `harpstudio_latency_webaudio_ms_v1` 与 `harpstudio_latency_wasapi_ms_v1`。
- **三语文案与测试（[i18n.ts](file:///f:/google/harp-studio/src/core/i18n.ts) / [tapLatencyCalibration.test.ts](file:///f:/google/harp-studio/src/core/__tests__/tapLatencyCalibration.test.ts) / [uiInteractions.test.tsx](file:///f:/google/harp-studio/src/core/__tests__/uiInteractions.test.tsx)）**：
  - 补齐 `zh/en/ja` 文案与单测/DOM 测试，`npm run typecheck`、`npm test`（20 文件 170 项）及 `npm run build:web` 全量通过；真机实测延后。

## [2026-12-15] release | M19：HarpStudio v1.1.1 商业化与 Pro 体验闭环
- **Free/Pro 门控对齐与修复**：修复 [StudioExtensionCard.tsx](file:///f:/google/harp-studio/src/components/StudioExtensionCard.tsx) 免费版录音误弹 `LiveTabTranscriberPanel` 锁定卡的问题；[ProGate.tsx](file:///f:/google/harp-studio/src/components/ui/ProGate.tsx) 接入 `zh/en/ja` 三语文案；[FollowAlongPanel.tsx](file:///f:/google/harp-studio/src/components/FollowAlongPanel.tsx) 落实前 5 首免费与导入/考级引导，[WaveformPanel.tsx](file:///f:/google/harp-studio/src/components/WaveformPanel.tsx) 落实移调与变速 Pro 引导。
- **离线授权 UX 与健壮性**：[license.rs](file:///f:/google/harp-studio/src-tauri/src/license.rs) 改用 `atomic_write_bytes` 持久化 `license.hslic`；[license.ts](file:///f:/google/harp-studio/src/core/license.ts) 与 [LicenseModal.tsx](file:///f:/google/harp-studio/src/components/LicenseModal.tsx) 新增 ¥68 / $9.9 购买渠道说明、三语错误本地化、拖拽 `.hslic` 激活、申请模板复制与移除授权二次确认；新增 [licenseUX.test.ts](file:///f:/google/harp-studio/src/core/__tests__/licenseUX.test.ts)。
- **文档与发版**：更新 [HelpAndOnboarding.tsx](file:///f:/google/harp-studio/src/components/HelpAndOnboarding.tsx)、官方中文 PDF 说明书与三语 README；版本号升至 `v1.1.1`。

## [2026-12-15] release | M18：HarpStudio v1.1.0 稳定性加固、模块化拆分与回归基线
- **稳定性与原子写入**：[projects.rs](file:///f:/google/harp-studio/src-tauri/src/projects.rs)、[file_io.rs](file:///f:/google/harp-studio/src-tauri/src/file_io.rs) 与 [lib.rs](file:///f:/google/harp-studio/src-tauri/src/lib.rs) 对音频/工程/分享包/诊断报告写入全量切换为 `atomic_write_bytes`（含写失败清理 `.tmp`）；[exportPipeline.ts](file:///f:/google/harp-studio/src/audio/exportPipeline.ts) 新增 FLAC 256MB IPC 前置拦截提示；[diagnostics.ts](file:///f:/google/harp-studio/src/core/diagnostics.ts) 与 [useProjectAndExport.ts](file:///f:/google/harp-studio/src/hooks/useProjectAndExport.ts) 接入最近导出记录与运行时设备上下文快照。
- **模块化拆分**：从 [App.tsx](file:///f:/google/harp-studio/src/App.tsx) 拆出 [useMeterAndPitchLoop.ts](file:///f:/google/harp-studio/src/hooks/useMeterAndPitchLoop.ts)，从 [AudioEngine.ts](file:///f:/google/harp-studio/src/audio/AudioEngine.ts) 拆出 [meterPitchProcessor.ts](file:///f:/google/harp-studio/src/audio/meterPitchProcessor.ts)，保持实时音频路径行为零变化。
- **测试与性能基线**：拆出 `chromaticScales.test.ts`，新增 `exportAndPitchRegression.test.ts`（含 100 帧 YIN 性能回归基线）与 `ExportProgressModal` DOM 测试，全量测试通过（前端 18 文件 163 项，Rust 27 项）且无警告；版本号升至 `v1.1.0`。

## [2026-12-15] release | HarpStudio v1.0.2（导出进度弹窗、48% 卡死与伴奏去爆音修复 + 离线 Pro 授权体系）
- **统一导出/保存进度弹窗 (`ExportProgressModal.tsx`)**：新增 `ExportProgressModal`（采用 `hs-panel` / `hs-border-strong` / `hs-backdrop` 实底遮罩与透明修复），在 `useProjectAndExport.ts` / `AppModalsLayer.tsx` 接入音频导出（WAV/MP3/FLAC/Jam 混缩）、工程保存（`.harpproj` / 曲目中心 / `.harppack`）与视频导出（含取消按钮）全链路进度提示；新增 `encodeMp3Async` 与 `serializeEngineProjectAsync` 分片让出主线程。
- **48% 卡死与 FLAC IPC 优化**：移除 `exportPipeline.ts` 中将整段 PCM 转为 JSON 数组跨 IPC 调用 `dspNormalizeLufsRust` 的慢路径，改为分帧让出主线程后原位执行 `normalizeAudioChannelsToLufs`；同步将 `tauriDspBridge.ts` / `src-tauri/src/lib.rs` 中的 `dsp_encode_flac` 升级为二进制 `tauri::ipc::Request` + `spawn_blocking` 异步编码，避免大音频导出长时间阻塞。
- **伴奏播放启停去爆音 (`AudioEngine.ts`)**：为 `backingSource` 增加独立 `backingEnvGain` 包络节点（`startPlayback` 提前 `8ms` 调度并做 `15ms` 线性淡入，`stopPlayback` 做 `12ms` 淡出后延迟断开；`setBackingVolume` 改用 `setTargetAtTime`）；原速原调（`1.0x` / `0` 半音）直通不再额外创建 `PitchShifter` `AudioWorkletNode`，消除台式机播放伴奏瞬态爆音及麦克风串扰漏录问题。
- **离线 Ed25519 Pro 授权与加密资源库**：新增 `license.rs`、`pro_vault.rs`、`hs_keygen`、`LicenseModal.tsx` 与 `ProGate.tsx`，支持离线机器码申请与 `.hslic` 签名激活；同步升级版本号至 `v1.0.2`。

## [2026-12-14] hotfix | HarpStudio v1.0.1 高配/独显电脑延迟与抖动热修
- **UI/跟吹渲染节流**：`App.tsx` 将 rAF 电平与播放时间更新节流至 `33ms`（约 30Hz）并增加静音去抖、空闲停跑 rAF；`FollowAlongPanel.tsx` 对 `onTargetCueChange` 去重、`currentBeat`/`activeNoteIdx` 节流，并将 `holdFrames >= 4` 改为跨刷新率一致的经过时间 `holdAccumMs >= 65`。
- **WASAPI 与 YIN DSP 优化**：`AudioEngine.ts` 增加 `wasapiPollInFlight` 重入锁、帧序号去重与复用 `meterTimeDomainBuf`；`pitchYin.ts` 与 `src-tauri/src/dsp/pitch_yin.rs` 将 YIN 差分/CMNDF 循环收敛至 `maxTau + 2` 并复用缓冲；`src-tauri/src/audio/engine.rs` 扩容 `MONITOR_RING_CAPACITY` 至 `16384`、动态调整采集环形缓冲并启用 `THREAD_PRIORITY_HIGHEST`。
- **版本发布**：版本号升至 `v1.0.1` 并同步推送标签触发 GitHub Release 构建。

## [2026-12-11] release | HarpStudio v1.0.0 正式版发布（UI 主题收口 + 官方中文 PDF 说明书）
- **正式版收口**：版本号正式升至 `v1.0.0`（覆盖前端、`package.json`、`Cargo.toml`、`tauri.conf.json` 与 Wiki 里程碑）。
- **主题与缩放细节收口**：将 `HelpAndOnboarding.tsx`（含新手引导与 13 节使用帮助）及 `PluginManagerModal.tsx` 迁移至 `hs-*` 语义色与 `--hs-scale` 缩放字号，兼容浅色/暖纸/复古木调四套主题。
- **官方软件说明书**：在 `docs/manual/` 建立可按需生成的图文说明书体系并导出正式版 `docs/manual/HarpStudio_User_Manual_zh.pdf`（含实机截图、SmartScreen 放行、WASAPI/声卡通道指南、练琴/即兴/多轨与快捷键附录）。

## [2026-12-11] chore & stability | M17：1.0 冲刺准备（稳定性加固、三语校验与发布收口，v0.68.0）
- **稳定性与数据安全**：新增 `src/components/ErrorBoundary.tsx` 包裹根应用（支持导出诊断 JSON/复制错误/重载）；`AudioEngine.ts` 与 `useAudioDevicesAndMonitor.ts` 增加输入设备不可用回落默认设备与 `track.onended` 热拔出自动切换；`storageMigration.ts` 升至 Schema v5，`projectSerializer.ts` 增加 `harmonicaType` 回退校验；`App.tsx` 增加录音/未保存音轨 `beforeunload` 防误关保护；新增 `stabilityAndMigration.test.tsx`。
- **多语言审计**：新增 `i18nParity.test.ts` 自动化校验 `zh` / `en` / `ja` key 一致性与非空约束，补齐 `ShareCardModal` 配色三语文案。
- **发布文档**：更新 `README.md`（公开 Release 仓库、SmartScreen 放行与 `SHA256` 校验说明、离线存储与蓝牙延迟提示），发布 `v0.68.0` 作为 v1.0 自动更新链路验证版。

## [2026-12-11] feat | M16：作品产出与分享（练琴成就海报与 Jam 一键混缩导出，v0.67.0）
- **批 1（海报渲染核心）**：新增 `src/core/shareCard.ts`，抽离 `PracticeReportModal` 单曲成绩卡绘制逻辑，并新增 `buildAchievementCardData` 与 `drawAchievementCard`（1080×1350 竖版，支持深海夜色/浅色极简/暖纸护眼/复古木调 4 套配色）；补充 `shareCard.test.ts`。
- **批 2（海报预览与剪贴板分享 UI）**：新增懒加载 `src/components/ShareCardModal.tsx`，在 `AccuracyTrackerModal` 接入「生成分享海报」入口，支持配色实时预览、本地 PNG 导出与剪贴板图片复制，并补齐 `i18n.ts` 三语文案。
- **批 3（Jam + 录音一键混缩导出）**：在 `jamBandEngine.ts` / `AudioEngine.ts` 新增 `estimateJamRenderDurationSec` 与 `getLastJamConfig()`，新增 `src/core/jamExportHelper.ts` 并在 `useProjectAndExport.ts` / `RecordingExportCard.tsx` 接入「Jam + 录音一键导出」流程（自动提示 300 秒上限）；补充 `jamExportHelper.test.ts`。
- **批 4（主题/大字冒烟测试与收尾）**：在 `smoke.test.tsx` 新增海报、Jam 一键导出与三档字号回归测试；更新 `HelpAndOnboarding.tsx` 三语帮助第 12 节、`roadmap.md` 与版本号 `v0.67.0`。

## [2026-12-11] feat | M15：分乐器段位考核与布鲁斯 Cross Harp（二把位）专项课程（v0.66.0）
- **批 1（段位考核数据层）**：新增 `src/core/rankExam.ts`，为十孔布鲁斯（`diatonic`）与半音阶（`chromatic`）各自构建 3 阶软性解锁段位（阈值 60%/80%/92%），支持重复挑战保留最高分与 PB 记录融合；补充 `rankExam.test.ts`。
- **批 2（段位考核 UI 与仪表盘）**：新增 `src/components/followAlong/RankExamDrawer.tsx` 并在 `FollowAlongToolbar`/`FollowAlongPanel` 接入考核入口、进行中横幅与跟吹自动结算；在 `AccuracyTrackerModal` 新增「分乐器段位与称号」展示卡片。
- **批 3（布鲁斯 Cross Harp 课程数据）**：新增 `src/core/bluesCrossHarpCourse.ts`，提供 6 课渐进式二把位课程（C 调十孔演奏 `1=G`，涵盖根音 b7、4/3 孔压音、喉颤音、芝加哥 Riff 与 12 小节综合独奏）并配套 `blues12`/`blues12_quick` Jam 伴奏；补充 `bluesCrossHarpCourse.test.ts` 逐音校验孔位映射。
- **批 4（课程集成、并入段位与收尾）**：在 `CurriculumDrawer` 新增「布鲁斯二把位」页签与一键带伴奏开练，并将 Cross Harp 核心曲目并入十孔二/三阶考核；升级 `storageMigration.ts` 至 Schema v4，同步三语帮助文档、`roadmap.md` 与版本号 `v0.66.0`。

## [2026-12-10] feat & polish | M12：UI 全面优化（设计体系、三档界面缩放、布局重排与交互细节收尾，v0.63.0）
- **批 1（设计体系、三档界面缩放与基础原语）**：
  - 扩展 `tailwind.config.js` 与 `src/index.css` 引入 `hs-*` 语义颜色、`--hs-scale` 联动字号阶梯、圆角/阴影/动效令牌与 `.hs-modal-in` 动效，清理重复 `input[type='range']` 规则。
  - 新增 `src/core/uiScale.ts` 并在 `useAppPreferences.ts` / `App.tsx` / `HeaderBar.tsx` 接入「标准 / 大字 / 超大」三档界面缩放（长辈模式自动 ≥ 大字）。
  - 新建 `src/components/ui/`（`cn`/`Button`/`Card`/`Pill`/`Modal`/`Slider`）并迁移 `HeaderBar`、`AppFooterBar`、`ScrollingTipsTicker`、`PresetPanel`、`ShortcutsModal`、`PedalConfigModal`、`PracticeReportModal`；将全局设置弹层改为 `createPortal` + 视口边缘动态钳制，解决大字折行后弹层裁切问题。
- **批 2（顶栏/底部练习区重排、大组件拆分与右栏令牌化）**：
  - `HeaderBar.tsx` 拆分出 `header/HeaderHarpPopover.tsx` 与 `header/HeaderPrefsPopover.tsx`（并将软件耳返快捷行收敛至偏好弹层），`HeaderBar.tsx` 体积由 929 行降至 585 行。
  - 重排 `StudioExtensionCard.tsx` 为分段练琴页签（`role="tablist"`）+ 收起/展开状态栏；从 `WaveformPanel.tsx`（994 → 677 行）抽出 `waveform/WaveformMixDrawer.tsx`。
  - 全面迁移 `RecordingExportCard.tsx` 与 `TrackListPanel.tsx` 至 `hs-*` 令牌与基础原语。
- **批 3（交互细节、空状态、语义 Toast 与弹窗收敛）**：
  - 新增 `EmptyState` 组件并在 `TrackListPanel`、`ProjectHubModal`、`AccuracyTrackerModal` 与 `WaveformPanel` 空态启用；新增 `.hs-toast-in` 动画并在 `AppFooterBar` 实现 `success`/`warning`/`danger`/`info` 语义 Toast。
  - 将 `CircleOfFifthsModal`、`AccuracyTrackerModal`、`VideoExportModal`、`ProjectHubModal`、`TechniqueCoachModal` 收敛至 `<Modal>` 统一入场动效与 `role="dialog"` 无障碍规范，并补充 `uiInteractions.test.tsx` Batch 3 回归测试。
- **方案 A（`elderMode` 正交化拆分）**：
  - 将原先耦合了功能裁剪、护眼配色与局部大字的 `elderMode` 拆解为三正交维度：`UiMode` 仅保留 `simple | advanced`，独立导出内置 `warm_paper`（暖纸护眼 `#f6f3eb`）主题，所有字号统一由 `--hs-scale`（`standard | large | xlarge`）驱动。
  - 移除 `App`/`HeaderBar`/`HarmonicaVisualizer`/`WaveformPanel`/`RecordingExportCard`/`StudioExtensionCard`/`FollowAlongPanel`/`ProjectHubModal`/`TechniqueCoachModal` 等组件中的 `elderMode` / `isElder` 分支；并在模式菜单提供「长辈一键舒适」（一键设 `simple` + `warm_paper` + `large`）及启动自动迁移（`migrateLegacyElderPreference`）。

## [2026-12-10] refactor & polish | M11：体验打磨、全链路闭环、二次瘦身与 DOM 交互测试（v0.62.0）
- **批 1（工作流闭环与长辈模式全链路）**：
  - `HeaderBar.tsx` + `App.tsx` 新增「全部 / 练琴 / 录音」3 态工作区视图聚焦胶囊（记忆上次状态，`elder` 模式自动简化保留主练+曲目库）。
  - `LiveTabTranscriberPanel.tsx` + `StudioExtensionCard.tsx` + `AppModalsLayer.tsx` 打通「入库曲目中心」，支持纯离线转谱简谱直接保存为曲目工作区。
  - 新增 `techniqueHistory.ts`（仅 `import type`，不影响懒加载分包），在 `TechniqueCoachModal` 展示「与上次同曲目/诊断对比」及近期走势，在 `ProjectHubModal` 卡片呈现最近技巧评分徽章；补齐 `RecordingExportCard` / `ProjectHubModal` / `TechniqueCoachModal` / `WaveformPanel` 长辈模式适配并修复 `ScrollingTipsTicker.tsx` 重复灯泡图标。
- **批 2（三语文档翻新、快捷键补齐与项目中心抛光）**：
  - 全面更新 `HelpAndOnboarding.tsx`（4 步新手引导 + 10 节三语指南）与 `ScrollingTipsTicker.tsx` 三语小提示；升级 `useGlobalShortcuts.ts` / `i18n.ts` / `ShortcutsModal.tsx`，新增 `Ctrl+Shift+P` 曲目中心与 `G` 节拍吸附并纳入新弹窗 `Esc`/防误触保护。
  - 新增 `projectHubPrefs.ts` 并升级 `ProjectHubModal.tsx`，提供星标收藏置顶、4 维排序、曲库总览、清单 `.json` 备份与一键清空筛选；将 `App.tsx` 底部状态栏重构为三栏对称网格，修复居中偏移。
- **批 3（架构二次瘦身、主包压线与 `jsdom` DOM 交互测试）**：
  - Rust：`src-tauri/src/lib.rs` 拆分出 `src-tauri/src/file_io.rs`（文件对话框与 `project_hub_*` IPC 命令）。
  - 前端：`AudioEngine.ts` 抽离 `src/audio/recordingOrchestrator.ts`；`App.tsx` 抽离 `src/hooks/useTrackEditingActions.ts` 与 `src/components/AppFooterBar.tsx`；懒加载 `LiveTabTranscriberPanel` 并优化 `vite.config.ts` 分包，消除 `audio-engine <-> audio-codecs` 循环依赖并将主入口压至 400 kB 以内。
  - 引入 `jsdom` devDependency 并新增 `src/core/__tests__/uiInteractions.test.tsx`，覆盖工作区视图切换、项目中心筛选/收藏/排序/长辈模式、技巧教练重听/专项训练及全局快捷键 DOM 交互回归。

## [2026-12-10] feat | M10 批 3：曲目与项目中心、`.harppack` 分享包、Schema v2 与诊断/冒烟升级（E3 · v0.61.0 M10 收口）
- **工程 Schema v2 与 `.harppack` 分享包 (`projectSerializer.ts` / `harpPack.ts` / `AudioEngine.ts` / `audioEngineProjectIO.ts`)**：
  - 将 `.harpproj` Schema 由 `v1` 升级至 `v2`（向下兼容历史 `v1`/无版本工程迁移），补齐消原唱强度、`harpPocketMode`、`hqPitchEnabled`、`beatGrid`、`songMeta` 与 `linkedScore` 持久化。
  - 新增 `.harppack` 分享包格式与编解码模块，支持轻量分享（简谱/预设/段落）与完整分享（附带伴奏与示范音轨 WAV）导入导出。
- **Rust 原生曲目中心与 Windows 文档安全存储 (`src-tauri/src/projects.rs` / `lib.rs` / `projectHubStorage.ts` / `ProjectHubModal.tsx` / `RecordingExportCard.tsx`)**：
  - Windows Tauri 默认优先落盘至 `Documents\HarpStudio\Projects`，内置写入探针（遇受控文件夹访问拦截自动回退至 `AppData\projects` 并明确提示）、`.tmp/.bak` 原子替换防 OneDrive 冲突、磁盘目录对账扫描与自定义目录切换，Web 模式回退 IndexedDB。
  - 懒加载 `ProjectHubModal` 提供按歌曲归档工作区、曲名/调性/标签/掌握度检索与 `.harppack` 一键导入导出。
- **诊断包升级与全流程测试收敛 (`diagnostics.ts` / `modules.test.ts` / `pipelineIntegration.test.ts` / `smoke.test.tsx`)**：
  - 诊断包新增 `audioMemory` 内存占用、`projectHub` 目录与回退状态、Schema 迁移警告及慢操作（`>= 250ms`）记录。
  - 补充 Schema v1→v2 迁移、`.harppack` 压缩校验、诊断包构建集成测试及 `ProjectHubModal` SSR 冒烟测试，并新增 4 项 Rust `projects.rs` 单元测试。

## [2026-12-10] feat | M10 批 2：口琴技巧教练（颤音/压音/吐音）与长曲目内存/渲染优化（E2）
- **口琴演奏技巧教练 (`src/core/techniqueCoach.ts` / `TechniqueCoachModal.tsx` / `TrackListPanel.tsx`)**：
  - 实现 10ms 精粒度 YIN 轨迹与 RMS 包络分析引擎 `analyzeHarmonicaTechnique()`（仅剔除孤立八度毛刺，完整保留颤音周期与压音滑入轨迹），输出三大维度评分与 S/A/B/C 分级：颤音（速率 Hz、音分幅度、周期规整度）、压音（滑入锁定耗时 ms、过冲 cents、保持抖动）、吐音起音（起音响应 ms、音头分离度与漏气占比）。
  - 音轨通道条新增「技巧点评」入口，弹窗按需懒加载呈现三维 SVG 雷达图、压音落点轨迹图、颤音波形、可点击「定位重听」诊断片段，以及一键生成「薄弱孔专项跟吹训练」。
- **长曲目渲染、内存预算与构建分包体检 (`WaveformPanel.tsx` / `trackEditorService.ts` / `backingProcessor.ts` / `AudioEngine.ts` / `vite.config.ts`)**：
  - `WaveformPanel` 改为双离屏 Canvas 静态缓存（背景包络/拍点网格 + 前景已播渐变），播放进度帧仅做图像 blit 并在超长曲目密集节拍时自动稀疏细拍线，避免重绘卡顿。
  - `TrackUndoHistory` 新增 128MB 唯一音频缓冲预算淘汰机制，`BackingProcessor` 与 `AudioEngine` 提供 `getCacheMemoryBytes()` / `getMemoryStats()` / `releaseUnusedCaches()`，切换工程或重新导入伴奏时清理定时器与历史缓冲。
  - 细化 `vite.config.ts` `manualChunks` 拆分 `audio-codecs` 与 `practice-data`，缩小主入口体积；补充技巧教练 3 项 DSP 测试、内存预算测试及 SSR 冒烟测试，合计 102 项通过。

## [2026-12-10] feat | M10 批 1：离线音频自动转简谱引擎与核心音频管线集成测试（E1）
- **离线音频转简谱引擎 (`src/core/audioToJianpu.ts` / `tabParser.ts`)**：
  - 新增 `transcribeAudioBufferToJianpu()`、`extractPitchContour()`、`formatQuantizedJianpu()` 与 `remapEventsToKey()`，支持 16kHz 盒式降采样 YIN 音高提取、孤立八度毛刺剔除、5 帧中值平滑，以及基于包络回落再起音的同音重复吹奏切分。
  - 结合 M9 伴奏节拍网格与时值加权调性推断，生成带休止符 `0`、延音线 `-` 与小节线 `|` 的简谱，并扩展 `parseJianpuTab()` 解析独立 `-` 延音记号，与跟吹/视频字幕互通。
- **音轨与外部音频导入接入 (`AudioEngine.ts` / `StudioExtensionCard.tsx` / `LiveTabTranscriberPanel.tsx`)**：
  - 为 `AudioEngine` 增加只读 `getA4Hz()`、`getTrackPcm()` 与 `decodeAudioFileToMono()`；在复盘简谱轨新增「音频离线转简谱」、外部 WAV/MP3/FLAC 导入转谱、推测调性一键重排，以及节拍网格对齐/休止符/延音线切换。
- **核心管线集成与冒烟测试 (`pipelineIntegration.test.ts` / `smoke.test.tsx`)**：
  - 补齐离线转谱（同音切分、颤音保持、调性自动识别与重排）、M9 节拍网格、伴奏口琴中频让位（`mixPocket`）、`BackingProcessor` 降级与缓存失效、工程序列化迁移共 8 项集成测试及 `LiveTabTranscriberPanel` SSR 冒烟测试；4 组测试合计 98 项通过。

## [2026-12-10] feat | M9 批 4：伴奏节拍网格对齐、WASAPI 同采样率协商与 XRun 诊断（v0.60.0 · M9 收口）
- **伴奏多频段节拍网格与一键联动 (`src/core/beatGridAnalyzer.ts` / `AudioEngine.ts` / `WaveformPanel.tsx` / `App.tsx`)**：
  - 新增 `analyzeBackingBeatGrid()` 与 `snapTimeToBeatGrid()`，通过 200Hz 低通+中高频双频段起音包络与梳状滤波测算 BPM、置信度、首拍相位 `firstBeatSec` 及全曲拍点/小节线。
  - 波形区新增拍点/小节线网格渲染、AB 循环按拍吸附开关与一键「对齐节拍器 & 跟吹」（同步 BPM、首拍偏移与跟吹/半音阶总线）。
- **WASAPI 低抖动底层与 XRun 诊断 (`src-tauri/src/audio/` / `src-tauri/src/lib.rs` / `HeaderBar.tsx` / `useAudioDevicesAndMonitor.ts`)**：
  - 耳返输出流优先协商与输入流一致的采样率，新增 `64` 帧超低缓冲选项、`6.8kHz` 耳返防刺耳柔化及欠载平滑衰减掩蔽（替代硬静音咔哒声）。
  - 新增 `WasapiStatsSnapshot`（`captureOverruns` / `monitorOverruns` / `monitorUnderruns` / `sampleRateMatched`）与 `audio_get_stats` 命令，接入底栏状态胶囊与诊断包。
- **M9 收口**：同步递增版本号至 `v0.60.0`，标记 `roadmap.md` M9 全部完成。

## [2026-12-10] feat | M9 批 3：真实声学卷积 IR 混响、自定义 WAV IR 与伴奏口琴中频让位（v0.59.0）
- **声学卷积 IR 与自定义 `.wav` IR (`src/core/reverbIrLibrary.ts` / `dspPresets.ts` / `DspChain.ts` / `PresetPanel.tsx`)**：
  - 新增 `warm_studio`（木质棚录）、`concert_hall`（大音乐厅）、`intimate_club`（爵士酒馆）与 `vintage_amp_cab`（电子管音箱箱体）4 套确定性物理声学 IR（含早期反射抽头与 RMS 归一化），并将默认内置预设对应至对应声学空间（保留经典 `plate/hall/spring` 可选）。
  - 支持导入本地 `.wav` 脉冲响应（自动限长 ≤6s 与归一化并持久化至 `localStorage`，纳入 `storageMigration.ts` 保护）。
- **伴奏「口琴中频让位」(Harp Pocket) (`src/core/mixPocket.ts` / `mixRenderer.ts` / `AudioEngine.ts` / `RecordingExportCard.tsx`)**：
  - 新增「关闭 / 柔和贴合 (-2.5dB) / 独奏突出 (-4.5dB)」三档动态侧链让位，以 15ms/180ms 平滑包络精准衰减伴奏 `2.15kHz` 口琴核心泛音带并完整保留低频鼓点贝斯，试听混音、响度自检与 WAV/FLAC/MP3/视频导出一致生效。
- **版本与文档同步**：同步递增版本号至 `v0.59.0`，更新 `roadmap.md`、`dsp-presets.md` 与 `audio-engine.md`。

## [2026-12-10] feat | M9 批 2：Rust 相干相位声码器高质量伴奏移调变速引擎（v0.58.0）
- **Rust 高音质变调变速内核 (`src-tauri/src/dsp/time_stretch.rs` / `src-tauri/src/lib.rs`)**：
  - 实现 2048 点周期 Hann 窗 + Identity Phase Locking 相干相位声码器 + 谱通量瞬态相位复位 + 8-tap Lanczos-4 重采样，支持立体声 `std::thread::scope` 双核并行与按 `job_id` 原子取消。
  - 新增零 JSON 原始二进制 IPC 命令 `dsp_process_backing_pitch_tempo` 与桥接函数 `dspProcessBackingPitchTempoRust`（`src/adapters/tauriDspBridge.ts`）。
- **双层无缝管线与实时 Worklet 升级 (`pitchShifterWorklet.ts` / `backingProcessor.ts` / `mixRenderer.ts` / `AudioEngine.ts`)**：
  - 将实时 `PitchShifterWorklet` 升级为 4-Grain Hann 窗重叠 + 4 点 Catmull-Rom 三次插值。
  - 实现「拖动实时试听 → 停手 350ms 后台升格高音质（非录音状态下无缝切换）→ WAV/FLAC/MP3/视频导出及响度自检全程走高音质」双层体系。
- **UI 与架构决策留痕 (`WaveformPanel.tsx` / `App.tsx` / `adr-005-time-stretch-engine.md`)**：
  - 波形区混音抽屉新增「高音质引擎 (Phase Vocoder) / 实时模式 (Worklet)」A/B 盲听切换与实时渲染状态胶囊；同步递增版本号至 `v0.58.0`。

## [2026-12-09] refactor | M9 批 1：架构瘦身、大文件模块化拆分与 Electron/Capacitor 遗留清理
- **冻结旧端遗留清理 (`package.json` / `tsconfig.json` / `vite.config.ts` / `platformAdapter.ts` / `HeaderBar.tsx`)**：
  - 彻底删除已冻结的 `electron/`、`dist-electron/`、`android/`、`capacitor.config.ts` 与 `.github/workflows/mac-dmg.yml` / `android-apk.yml`（Git 历史完整留底），卸载 Electron 与 Capacitor 相关 npm 依赖并同步 `package-lock.json`。
  - 精简 `vite.config.ts`、`tsconfig.json`、`platformAdapter.ts` 与 `HeaderBar.tsx`，移除 `window.harpDesktop` / `isElectron` 死代码分支。
- **核心大文件模块化拆分**：
  - `src/audio/AudioEngine.ts` 拆出 `backingProcessor.ts`、`trackEditorService.ts` 与 `exportPipeline.ts`。
  - `src/App.tsx` 拆出 `src/hooks/useAudioDevicesAndMonitor.ts` 与 `src/components/AppModalsLayer.tsx`。
  - `src-tauri/src/audio/engine.rs` 拆出 `ring_buffer.rs` 与 `monitor_dsp.rs`。
- **Wiki 同步**：更新 `wiki/overview/roadmap.md`（登记 M9 四批规划并标记批 1 完成）、`wiki/architecture/video-and-pedal.md`、`wiki/architecture/audio-engine.md` 与 `wiki/index.md`；本批不单独发版，随 M9 批 2 合并发布 `v0.58.0`。

## [2026-12-09] feat | M8 批 3（伴奏 Mid-Side 消原唱 & ONNX 离线人声分离评估 ADR-004）
- **零依赖伴奏消原唱 (`src/core/vocalCut.ts` / `AudioEngine.ts` / `WaveformPanel.tsx` / `App.tsx`)**：
  - 新增互补三频段 `applyMidSideVocalCut()`，仅衰减立体声中置通道 `180Hz–5.5kHz` 人声频段，保留低频鼓点贝斯与两侧伴奏；支持在波形区「原调 / 变速」抽屉内一键切换 `原曲 / 轻度 / 标准 / 强力` 或 `0–100%` 实时滑动，试听、响度自检与全格式导出同步生效。
- **ONNX 离线人声分离可行性评估 (`wiki/decisions/adr-004-vocal-separation-evaluation.md`)**：
  - 完成 MDX-Net / HTDemucs ONNX 模型体积、Windows CPU 推理耗时与国内分发约束评估，形成 ADR-004 架构决策记录并完成 M8 阶段收口。

## [2026-12-09] feat | M8 批 2（16:9 视频升级与剪映绿幕/纯黑叠加素材导出）
- **视频预设与导出引擎重构 (`src/core/videoExportPresets.ts` / `src/audio/VideoExporter.ts`)**：
  - 抽出逻辑 `1280×720` 矢量缩放渲染管线 `renderVideoFrame()` 与静态预览函数 `renderVideoPreviewToCanvas()`，支持 **720p / 1080p** 分辨率切换。
  - 新增 **16:9 完整舞台**（支持跟随主题/深夜蓝金/暖光舞台/霓虹棚拍与本地上传封面图、创作者署名）以及 **剪映绿幕叠加 / 剪映纯黑叠加** 两种低干扰叠加条模板，方便剪映/PR 抠像或滤色叠在实拍竖屏/横屏视频下方。
  - 新增浏览器 `MediaRecorder` MP4/H.264 自动探测与回退（`pickVideoMimeAndExtension`），配合 `platformAdapter.ts` 与 `src-tauri/src/lib.rs` 支持 `.mp4` 原生保存弹窗。
- **视频导出工作台弹窗 (`src/components/VideoExportModal.tsx` / `RecordingExportCard.tsx` / `useProjectAndExport.ts` / `App.tsx`)**：
  - 点击「导出视频 → 导出成品」或「预览 / 模板设置」即可实时预览画幅、调整简谱偏移、署名与背景后一键启动渲染。

## [2026-12-09] feat | M8 批 1（多平台自动响度预设与导出母带自检）
- **多平台响度预设体系 (`src/core/loudnessNormalizer.ts` / `AudioEngine.ts`)**：
  - 新增 `LOUDNESS_PRESETS` 四档导出母带目标：B 站 / YouTube（`-14 LUFS`）、抖音 / 视频号 / 小红书（`-16 LUFS`）、网易云 / QQ 音乐（`-12 LUFS`）与保留原动态（`null`），并在 WAV / FLAC / MP3 / 视频混音导出路径统一按预设执行标准化与 `-1.0 dBTP` 限幅。
- **导出前响度自检与结果对照 (`AudioEngine.ts` / `useProjectAndExport.ts` / `RecordingExportCard.tsx`)**：
  - 新增 `analyzeMixLoudness()` 与 `evaluateLoudnessReport()`，支持在导出前一键测算当前混音 LUFS 响度、峰值电平及削波/偏轻预警；导出完成后自动展示标准化前后响度对比与增益摘要。

## [2026-12-09] feat | M7 批 2（MusicXML/ABC 乐谱导入、30 天分级练琴路径与曲目进步趋势）
- **`MusicXML` / `ABC` 乐谱解析导入 (`src/core/scoreImporter.ts` / `FollowAlongPanel.tsx` / `FollowAlongToolbar.tsx`)**：
  - 新增零 DOM 依赖的 `abcToJianpu()` 与 `musicXmlToJianpu()` 解析器，支持调号、拍长、BPM 与升降记号自动换算为动态简谱；文件导入支持 `.abc` / `.xml` / `.musicxml`。
- **30 天分级练琴路径 (`src/core/gradedCurriculum.ts` / `CurriculumDrawer.tsx`)**：
  - 内置 30 天三阶段（入门 1–10 天 / 进阶 11–20 天 / 压音高阶 21–30 天）练琴课程与本地打卡进度持久化，可在跟吹顶栏点「30天课程」一键载入开练。
- **单音稳定度与曲目进步趋势 (`src/core/practiceSummary.ts` / `AccuracyTrackerModal.tsx`)**：
  - 在准音仪表盘新增单音稳定度评级（极稳/良好/需稳音）与最近跟吹曲目的最高分及进退步趋势标签（`+delta↑`）。

## [2026-12-09] feat | M7 批 1（练习数据闭环薄弱孔专项生成 & 简谱 OCR 直通开吹）
- **练习数据闭环 (`src/core/weakHoleDrill.ts` / `AccuracyTrackerModal.tsx` / `App.tsx`)**：
  - 新增 `selectWeakestHoleStats` 与 `buildWeakHoleDrillPlan`，根据准音仪表盘孔位偏差/命中率自动筛选最弱孔位与压音，结合当前口琴调性与音阶映射生成含邻音对比的多小节跟吹专项曲目。
  - 在准音仪表盘新增「🎯 生成薄弱孔专项跟吹」按钮，点击后自动注入动态简谱舞台并跳转开练。
- **简谱 OCR 直通跟吹打磨 (`JianpuImageImportModal.tsx` / `FollowAlongPanel.tsx`)**：
  - 在识谱弹窗新增「曲名 / BPM」快捷设置，并提供「导入并微调」与「直接开吹 ⚡」双路径（自动存入本地自建曲库、关闭编辑器并立即启动跟吹）。

## [2026-12-09] feat | M6 批 3（大组件模块化拆分与核心 UI 冒烟测试）
- **大组件拆分 (`MetronomeProDrawer.tsx` / `ChromaticChallengeMenu.tsx` / `ChromaticInfoRibbon.tsx` / `FollowAlongToolbar.tsx` / `FollowAlongReviewBar.tsx`)**：
  - 从 `MetronomeBar.tsx` 抽出专业拓展抽屉（精简 ~520 行），从 `ChromaticMasteryPanel.tsx` 抽出挑战菜单与状态信息条（精简 ~175 行），从 `FollowAlongPanel.tsx` 抽出顶栏工具条与复盘对比条（精简 ~185 行）。
- **核心 UI 冒烟测试 (`src/core/__tests__/smoke.test.tsx`)**：
  - 新增 `HelpModal`（更新检查/诊断导出）、`MetronomeProDrawer`、`ChromaticInfoRibbon`、`FollowAlongToolbar`、`FollowAlongReviewBar` 渲染冒烟测试。

## [2026-12-09] feat | M6 批 2（Tauri 应用内自动更新与 Release 校验清单）
- **应用内自动更新 (`src-tauri/Cargo.toml` / `capabilities/default.json` / `lib.rs` / `src/core/appUpdater.ts` / `HelpAndOnboarding.tsx`)**：
  - 接入 `tauri-plugin-updater` 与 `tauri-plugin-process`（附带 `updater:default` 与 `process:allow-restart` 权限），在「帮助 (`?`)」弹窗底部新增「检查更新」与下载安装重启交互；Web 端或未配置签名密钥时安全降级提示。
- **CI 发版清单 (`win-release.yml`)**：
  - 当配置 `TAURI_SIGNING_PRIVATE_KEY` Secret 时自动开启 `createUpdaterArtifacts: true` 生成 `.sig` 与 `latest.json`，并同步生成 `SHA256SUMS.txt` 随 Release 一并上传。

## [2026-12-09] feat | M6 批 1（诊断日志与 Panic 捕获、设置/工程迁移保护与分包清理）
- **路线图同步 (`wiki/overview/roadmap.md`)**：
  - 补充 M6（外部用户稳定性、免费 `minisign` 应用内自动更新与工程底座）、M7（练琴党核心体验做精）与 M8（翻奏成品力增强）规划。
- **可观测性与一键诊断导出 (`src-tauri/src/lib.rs` / `src/core/diagnostics.ts` / `src/adapters/tauriDspBridge.ts` / `src/components/HelpAndOnboarding.tsx`)**：
  - Rust 侧安装 `std::panic::set_hook` 捕获崩溃并写入 `app_log_dir`（`harpstudio-runtime.log` 512KB 自动轮转 + `panic-last.log`），新增 `app_log_event`、`collect_diagnostics` 与 `save_diagnostics_file` 命令。
  - 前端 `main.tsx` 注册全局 `error` / `unhandledrejection` 捕获并在「帮助 (?)」弹窗底部提供「导出诊断包 (.json)」按钮，一键汇总音频状态、WASAPI 设备列表、迁移记录与双端日志。
- **配置与 `.harpproj` 工程迁移保护 (`src/core/storageMigration.ts` / `src/core/projectSerializer.ts` / `src/hooks/useProjectAndExport.ts`)**：
  - 启动时执行 `runSettingsMigrations()` 隔离备份损坏的 `localStorage` JSON 键并修正越界数值；新增 `migrateProjectData()` 兼容未带版本号或旧字段 `.harpproj` 工程并拒绝不兼容高版本。
- **分包警告清理 (`src/components/ScrollingTipsTicker.tsx` / `HelpAndOnboarding.tsx`)**：
  - 独立抽离顶部滚动小提示组件 `ScrollingTipsTicker`，消除 Vite 构建中 `HelpAndOnboarding.tsx` 动静混用的分包警告。

## [2026-12-09] feat | 发布 v0.53（安全加固、WASAPI 零分配耳返润色与实测延迟、练习周报打卡与按需分包）
- **WASAPI 零分配耳返 DSP 与设备匹配修复 (`src-tauri/src/audio/engine.rs` / `lib.rs` / `AudioEngine.ts` / `RecordingExportCard.tsx`)**：
  - 修复浏览器哈希 `deviceId` 与 Rust `cpal` 设备名不匹配的问题，新增 `normalize_device_query` 与模糊匹配，未命中输出设备时显式回报回退状态；优化 `devicechange` 监听，避免录音中或已有权限时重复触发 `getUserMedia`。
  - 在 WASAPI 耳返输出流新增预分配零锁 `MonitorDspState`：支持 90Hz 防喷高通、清晰度提亮与 4-Comb/2-Allpass 短房间混响，在 Cue 监听区提供「纯干声 / 防喷清晰 / 短混响」三档切换与「实测往返延迟」回环校准按钮及实测值展示。
- **每周练习报告、每日目标与连续打卡 (`src/core/practiceSummary.ts` / `AccuracyTrackerModal.tsx` / `HarmonicaVisualizer.tsx`)**：
  - 新增 `computePracticeStreak` 与 `buildWeeklyPracticeReport`，在准音仪表盘新增连续打卡/最长连击、可调每日练琴目标（150/300/600/1200 帧）进度条、近 7 天练习周报及近期常吹调性统计。
- **安全加固 (`tauri.conf.json` / `pluginSystem.ts` / `PluginManagerModal.tsx` / `lib.rs`)**：
  - 启用 Tauri 显式 CSP（保留 `wasm-unsafe-eval` 与 `blob:` 以支持 ONNX/AudioWorklet）；JS 脚本插件增加危险 API 静态拦截、宿主全局遮蔽、严格 CSP 回退加载与安装前风险确认框；在线插件强制 `https://`（本地调试除外）、10 秒超时与 1MB 上限；Rust 文件打开增加体积上限保护（音频 ≤ 500MB、工程 ≤ 1GB）并清零 Clippy 警告。
- **代码拆分、按需懒加载与测试扩充 (`MetronomeSectionMapEditor.tsx` / `audioEngineLatencyProbe.ts` / `smoke.test.tsx`)**：
  - 抽离节拍器曲式编排与回环延迟探针，对 `JianpuImageImportModal`（ONNX）、`ChromaticMasteryPanel` 与各类弹窗启用 `React.lazy` 按需加载（主入口包从 750KB 降至 ~610KB）；补齐 Rust `cargo test` 9 项与前端 Vitest 73 项测试。

## [2026-12-08] feat | 发布 v0.52（WASAPI 原生低延迟耳返直通、实时猜调、波形定格与长辈/多语体验打磨）
- **Rust 原生 WASAPI 低延迟耳返直通 (`src-tauri/src/audio/engine.rs` / `lib.rs` / `AudioEngine.ts`)**：
  - 在 `SpscRing` 中新增零锁单生产者单消费者直通缓冲 `monitor_ring` 与延迟上限防漂移裁剪（~40ms 上限），支持独立输出设备选择、线性插值重采样与防削波限幅。
  - 修复 WASAPI 后端模式下此前未连接耳返输出的问题，并在切换 `webaudio` / `wasapi` 时自动互斥同步耳返状态。
  - 新增 `devicechange` 热插拔自动刷新输入/输出设备列表，以及蓝牙音频设备 120–250ms 延迟风险提醒。
- **练琴顺滑度升级 (`HarmonicaVisualizer.tsx` / `PitchTrajectoryPanel.tsx` / `keyDetector.ts`)**：
  - 抽出 `detectKeyFromChroma`（Krumhansl-Schmuckler 算法），在孔位舞台支持自由吹奏实时推断大/小调并一键套用至曲目调性。
  - 三模式波形面板新增「定格 / 继续」冻结开关与音高轨迹左侧 `+50¢ / 0¢ / -50¢` 音分标尺。
- **长辈模式全链路与多语言收口 (`RecordingExportCard.tsx` / `ShortcutsModal.tsx` / `i18n.ts`)**：
  - 长辈模式下放大录音/试听/导出与快捷键弹窗字体及按键体积，导出格式精简为 `WAV / MP3` 并隐藏工程文件等专业干扰项。
  - 为 `ShortcutsModal`、`PitchTrajectoryPanel` 与长辈模式音准提示补全中/英/日三语词条。
- **工程模块化重构 (`useGlobalShortcuts.ts` / `useMetronomeController.ts` / `components/visualizer/`)**：
  - 拆分全局快捷键与节拍器/节奏教练控制 Hook，并独立抽离 `PitchTrajectoryPanel` 与 `ReedTunerPanel`，精简 `App.tsx` 与 `HarmonicaVisualizer.tsx` 约 840 行代码。

## [2026-12-07] feat | 发布 v0.51（三模式实时波形、孔位音符放大对齐与长辈模式）
- **孔位舞台三模式波形面板 (`HarmonicaVisualizer.tsx` / `AudioEngine.ts`)**：
  - 在 `PitchTrajectoryPanel` 顶部新增「音高轨迹 | 实时声波 | 呼吸力度」三模式切换（`localStorage` 记忆选择）。
  - `AudioEngine.getAnalyser()` 暴露麦克风 `AnalyserNode`，支持过零点触发对齐的实时示波器声波，以及基于 `rms` / `peak` 的对称呼吸力度包络柱状图。
- **孔位音符字号放大与严格对齐**：
  - 统一常规孔吹/吸/推杆音符为 `14px`（16/24 孔为 `11px`），孔号放大至 `13px`，简谱高低音点容器与点距同步微调。
  - 修复半音阶推杆按钮缺少 `inline-flex items-center justify-center leading-none` 导致有/无升降号上下错位的问题。
- **长辈模式 (`elder` UI Mode) 与顶栏单胶囊菜单 (`HeaderBar.tsx`)**：
  - 新增「长辈模式」：暖米白高对比护眼配色（`[data-ui='elder']` + 亮色高对比）、隐藏复杂把位/音阶/波形控件、直白音准提示（偏低 / 音准很好 / 偏高）、14/16/24 孔自动横向居中滚动、跟吹大格简谱每行 2 小节。
  - 顶栏模式切换收窄为单胶囊下拉菜单（图标 + 模式名称 + 一句话说明）。

## [2026-12-07] chore | 发布 v0.50（五大插件深度升级 + 内置 YOLO11n 本地简谱图片识别）
- **本地简谱图片识别（AI + 系统页眉混合引擎）**：
  - 训练并内置 10.18MB YOLO11n 简谱符号检测 ONNX 模型（`public/models/jianpu-yolo.onnx`，验证集 mAP50 达 0.994），通过 `onnxruntime-web` 纯本地离线推理；保留像素规则引擎作为备选。
  - 新增 `Windows.Media.Ocr`（Tauri Rust `ocr_header_meta`）自动识别页眉调号（如 `1=bB`）与拍号（如 `4/4`），双向小节拍数像素复核（补减时线/补附点），导入半音阶自动切至「固定调 1=C」并智能八度平移适配音域。
  - 新增 `JianpuImageImportModal.tsx`（支持文件选择、拖拽、`Ctrl+V` 粘贴截图、拖框裁剪、逐行勾选与微调），修复浅色主题映射及 `index.html` 启动加载过渡。
- **五大内置插件深度升级**：跟吹小节框选 A-B 循环与连续 2 遍 ≥90 分提速 +5 BPM 及练后抢拍/拖拍复盘、`onBeat` 节拍钩子与 4 套 JS 快速模板、实时扒谱音轨轨迹直读/量化/单音微调、听音 `bend_ladder` 压音阶梯靶心与 `interval_blues`、准音仪表盘跨天趋势与孔位调琴诊断。

## [2026-12-07] feat | 五大内置插件深度升级、代码体检修复与 Wiki/帮助同步
- **动态简谱跟吹 (`builtin.follow-along-practice`)**：新增点击小节头及 `M_start ~ M_end` 区间 A-B 循环选择、`PracticeScorer.evaluateRange` 连续 2 遍 ≥90 分自动提速 +5 BPM，以及练后音符下方叠加抢拍/拖拍毫秒与音分偏差复盘；修复伴奏同步时钟下 A-B 循环重复触发与提速后复盘 BPM 偏差。
- **插件系统 (`PluginManager` / `PluginManagerModal`)**：新增 `onBeat(beat, bar, bpm)` 节拍钩子、`节拍钩子` 能力标签与 4 套快速 JS 脚本模板（音色预设、`onBeat` 呼吸提醒、Paddy Richter 调弦、音准飘移记录器）。
- **实时扒谱 (`builtin.live-tab-transcriber`)**：`RecordedPitchPoint` 新增 `targetMidi` / `action` 持久化字段，支持从已录音轨轨迹直读提取简谱、颤音去抖与 `1/4`~`1/16`/三连音节拍量化、单音交互式半音微调/合并/删误判，并修复长音导出格式（`1(2)`）以兼容跟吹解析器。
- **听音训练与准音诊断 (`builtin.ear-training` & `builtin.pitch-accuracy-tracker`)**：新增 `bend_ladder`（±22¢ 稳音充能靶心）与 `interval_blues` 模式、薄弱孔加权抽题与「只练薄弱孔」过滤；准音统计器升级 `v1.2.0`，支持跨天打卡持久化与 `AccuracyTrackerModal` 孔位偏差调琴诊断仪表盘。
- **文档同步**：补全 `HelpAndOnboarding.tsx`（中/英/日三语小贴士与帮助弹窗）、`wiki/architecture/practice-plugins.md`、`wiki/architecture/plugin-system.md` 与 `docs/PLUGIN_GUIDE.md`。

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

## [2026-12-07] style | UI 系统级全面优化（专注舞台、可调分栏、微状态底栏、快捷键与仪表动效）
- [index.css](file:///f:/google/harp-studio/src/index.css) & [useAppPreferences.ts](file:///f:/google/harp-studio/src/hooks/useAppPreferences.ts)：补充语义化表面/高亮变量与更多暗色表面多主题映射；新增 `.hs-note-hit-pulse`、`.hs-slide-shimmer`、`.hs-beat-led-pop` 仪表级微动效，并支持 `reducedMotion` / `prefers-reduced-motion` 减弱动效。
- [App.tsx](file:///f:/google/harp-studio/src/App.tsx)、[HeaderBar.tsx](file:///f:/google/harp-studio/src/components/HeaderBar.tsx)、[WaveformPanel.tsx](file:///f:/google/harp-studio/src/components/WaveformPanel.tsx)：新增「专注舞台模式 (`focusStage`)」（隐藏右栏并将伴奏区压缩为单行迷你播放条）、桌面端可拖拽分栏手柄与右栏一键折叠/展开、顶栏与全局设置「减弱动效 / 快捷键」入口。
- [ShortcutsModal.tsx](file:///f:/google/harp-studio/src/components/ShortcutsModal.tsx) & [App.tsx](file:///f:/google/harp-studio/src/App.tsx)：新增 `?` 键唤起的键盘快捷键速查浮层（支持 `Space` / `M` / `F` / `R` / `?` / `Esc`），并将底栏 `footer` 升级为可交互微状态栏（WASAPI/WebAudio 切换、耳返开关、脚踏状态、快捷键入口）。
- [MetronomeBar.tsx](file:///f:/google/harp-studio/src/components/MetronomeBar.tsx)、[ChromaticNoteStream.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticNoteStream.tsx)、[FollowAlongNoteStream.tsx](file:///f:/google/harp-studio/src/components/followAlong/FollowAlongNoteStream.tsx)：新增节拍器顶部小节进度条与 LED 脉冲、音符流平滑滚动、推杆青绿微流光与准音命中脉冲，并优化窄屏滑块宽度适配。
- 同步更新 [ui-spec.md](file:///f:/google/harp-studio/wiki/overview/ui-spec.md)；验证 `npm run typecheck`、`npm test`（57/57 通过）、`npm run build:web` 全部通过。

## [2026-12-07] fix | 修复窗口模式下节拍器因 overflow-hidden 被 Flex 压缩裁剪的问题
- [MetronomeBar.tsx](file:///f:/google/harp-studio/src/components/MetronomeBar.tsx)、[WaveformPanel.tsx](file:///f:/google/harp-studio/src/components/WaveformPanel.tsx) & [App.tsx](file:///f:/google/harp-studio/src/App.tsx)：为 `MetronomeBar`、`WaveformPanel` 及左右主滚动画布的直接子元素统一添加 `shrink-0`（`[&>*]:shrink-0`），彻底防止 `overflow-hidden` 导致 `min-height` 归零后被 `flex-col` 容器垂直压扁。

## [2026-12-07] feat | 半音阶 12 调插件二期深化（爵士/布鲁斯、16 孔倍低音、乐句移调机、Walking Bass 与盲吹反应）
- [chromaticScales.ts](file:///f:/google/harp-studio/src/core/chromaticScales.ts)：新增 `blues`、`bebop_dom`、`lydian_dom`、`altered`、`blues_12bar` 与 `rhythm_bridge` 共 6 种进阶模式（总计 27 种）；新增 `low_oct`（14/16 孔倍低音 C3–B3 专项）、`analyzeBreathFlow` 吹吸反转密度统计、`parseCustomLickOffsets` / `buildCustomLickExercise`（自定义乐句 12 调移调机）以及 `generateGuideTonePrompt`（和弦 3/7 导音盲吹出题）。
- [chordDroneSynth.ts](file:///f:/google/harp-studio/src/audio/chordDroneSynth.ts)：升级支持 `startJazzBacking` / `updateJazzChord`（Walking Bass 4 拍低音线 + 2/4 拍电钢 Comping，适配直拍与 Swing 律动）。
- [ChromaticLickDrawer.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticLickDrawer.tsx) & [ChromaticEarTrainer.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticEarTrainer.tsx)：新增独立 UI 子模块，支持自定义简谱乐句按五度圈/半音滚调并送入简谱跟吹，以及不看孔位的和弦 3/7 导音盲吹反应训练。
- [ChromaticMasteryPanel.tsx](file:///f:/google/harp-studio/src/components/ChromaticMasteryPanel.tsx) & [ChromaticSettingsDrawer.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticSettingsDrawer.tsx)：集成三态和声伴奏切换（关 / 底音 / Walking Bass）、倍低音选项、吹吸反转计数、练后推杆音准均值对比与两个新训练抽屉。
- [modules.test.ts](file:///f:/google/harp-studio/src/core/__tests__/modules.test.ts) & [practice-plugins.md](file:///f:/google/harp-studio/wiki/architecture/practice-plugins.md)：新增核心算法单元测试（总计 59 项全过）并同步架构文档。

## [2026-12-07] feat | 半音阶 12 调插件体验闭环补齐（Lick 滚练、预备拍、卡点标示、生疏复习与三语帮助同步）
- [ChromaticLickDrawer.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticLickDrawer.tsx) & [ChromaticMasteryPanel.tsx](file:///f:/google/harp-studio/src/components/ChromaticMasteryPanel.tsx)：新增「用此乐句开练」与「12 调滚练」，支持直接在半音阶主舞台用自定义简谱乐句进行麦克风判分与 12 调连续切换。
- [ChromaticNoteStream.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticNoteStream.tsx) & [ChromaticMasteryPanel.tsx](file:///f:/google/harp-studio/src/components/ChromaticMasteryPanel.tsx)：在音符卡片上标示连续吹吸反转卡点 `⇄`，并提供「一键顺滑指法」快捷切换；自动节拍模式新增「4 拍预备拍」缓冲与倒数提示。
- [chromaticScales.ts](file:///f:/google/harp-studio/src/core/chromaticScales.ts) & [ChromaticKeyGrid.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticKeyGrid.tsx)：新增 `selectStaleKeys` 与超过 7 天未练调性的生疏提醒点，顶栏新增「复习生疏 3 调」按钮。
- [ChromaticEarTrainer.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticEarTrainer.tsx)：新增「常用 5 调 / 全 12 调」难度池与「II-V 连续导音解决」抢答模式（`generateIiVGuidePair`）。
- [HelpAndOnboarding.tsx](file:///f:/google/harp-studio/src/components/HelpAndOnboarding.tsx)：同步更新中/英/日三语帮助与提示条，补齐二期功能、专注舞台 (`F`) 与快捷键 (`?`) 说明。

## [2026-12-07] polish | 半音阶 12 调插件精细化打磨（顶栏收拢、Lick收藏与隔离、防连跳、平铺视图）
- [ChromaticMasteryPanel.tsx](file:///f:/google/harp-studio/src/components/ChromaticMasteryPanel.tsx)：将 4 项挑战与马拉松收拢为「智能挑战 ▾」下拉菜单并清理重复按钮；增加 `activeCustomLick` 统计隔离（不污染正规音阶矩阵）与 `←` / `→` 方向键快速切调。
- [chromaticMasteryStorage.ts](file:///f:/google/harp-studio/src/components/chromatic/chromaticMasteryStorage.ts) & [ChromaticLickDrawer.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticLickDrawer.tsx)：新增自定义乐句 `localStorage` 收藏/删除功能（`harpstudio_chromatic_licks_v1`）。
- [ChromaticEarTrainer.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticEarTrainer.tsx)：新增切题 380ms 冷却防抖与同音名释放锁，消除长音连跳误判。
- [ChromaticNoteStream.tsx](file:///f:/google/harp-studio/src/components/chromatic/ChromaticNoteStream.tsx)：新增「单行滚动 / 多行平铺」布局切换，长音阶与 12 小节布鲁斯无需横向拖拽即可全览。

## [2026-12-07] feat | 节拍器插件全面升级（随机掉拍、Swing 摇摆度、金字塔提速、人声/沙锤、视觉摆与 Tempo 总线）
- [Metronome.ts](file:///f:/google/harp-studio/src/audio/Metronome.ts) & [AudioEngine.ts](file:///f:/google/harp-studio/src/audio/AudioEngine.ts)：新增 `shaker`（沙锤）与 `voice`（合成人声数拍）音色；新增连续可调 `swingRatio`（50%–75%）、`subVolumeRatio` 细分拍独立音量比例、`randomDropRate` 随机掉拍、阶梯提速 `pyramid` 金字塔往返模式与达标提示音、`subStep` 细分拍脉冲回调以及 `resyncBeatOne` 一键对齐第 1 拍。
- [metronomePresets.ts](file:///f:/google/harp-studio/src/core/metronomePresets.ts) & [App.tsx](file:///f:/google/harp-studio/src/App.tsx)：新增节拍器参数 `localStorage` 持久化、个人预设保存/删除、12 小节布鲁斯进行辅助函数、`Shift+M` 静音切换与 `[`/`]` ±5 BPM 快捷键，以及向 [StudioExtensionCard.tsx](file:///f:/google/harp-studio/src/components/StudioExtensionCard.tsx)（[FollowAlongPanel.tsx](file:///f:/google/harp-studio/src/components/FollowAlongPanel.tsx) / [ChromaticMasteryPanel.tsx](file:///f:/google/harp-studio/src/components/ChromaticMasteryPanel.tsx)）下发 BPM/Swing 的 Tempo Bus。
- [MetronomeBar.tsx](file:///f:/google/harp-studio/src/components/MetronomeBar.tsx)、[ShortcutsModal.tsx](file:///f:/google/harp-studio/src/components/ShortcutsModal.tsx) & [i18n.ts](file:///f:/google/harp-studio/src/core/i18n.ts)：新增 `9/8` 拍号、6/8/9/8/12/8 复合拍 3 拍分组间距、细分拍脉冲灯、点击 BPM 直接输入、`÷2`/`×2` 倍速按钮、高对比度「视觉节拍摆（防漏音）」、12 小节 Blues 实时进行徽标与中/英/日三语新音色词条。
- [modules.test.ts](file:///f:/google/harp-studio/src/core/__tests__/modules.test.ts)：新增 `metronomePresets` 与复合拍工具函数单元测试。

## [2026-12-07] feat | 节拍器插件二期深度打磨（节奏教练、伴奏测速、切分/复合节奏、练后小结与极简胶囊）
- [Metronome.ts](file:///f:/google/harp-studio/src/audio/Metronome.ts) & [AudioEngine.ts](file:///f:/google/harp-studio/src/audio/AudioEngine.ts)：新增 4 种切分律动（`train_beat` / `bo_diddley` / `clave_3_2` / `bossa_nova`）、复合节奏（`3:2` / `4:3`）、`nudgeMs` ±10ms 推拉微调、`playGoalChime` 达标提示音、`beatPerfMs` 拍点时间戳与 `estimateBackingBpm` 伴奏自动测速。
- [metronomePresets.ts](file:///f:/google/harp-studio/src/core/metronomePresets.ts) & [App.tsx](file:///f:/google/harp-studio/src/App.tsx)：新增 `estimateBpmFromPcm`、`computeBeatTimingOffsetMs`、`PRACTICE_ROUTINES` 练习编排，以及基于麦克风能量包络突增的「抢拍/拖拍节奏教练」与「跟随伴奏起停」联动。
- [MetronomeBar.tsx](file:///f:/google/harp-studio/src/components/MetronomeBar.tsx)：新增专注舞台模式 (`F`) 极简胶囊视图、实时毫秒偏差游标与稳拍率显示、计时达标练后小结条、伴奏测速与 ±10ms 微调按钮。
- [modules.test.ts](file:///f:/google/harp-studio/src/core/__tests__/modules.test.ts)：新增 `computeBeatTimingOffsetMs` 与 `estimateBpmFromPcm` 单元测试（61 项全过）。

## [2026-12-07] polish | 节拍器三期精细化打磨（三分区抽屉、16 步自定义音序器、AB 锁拍、多段速度表与胶囊优化）
- [Metronome.ts](file:///f:/google/harp-studio/src/audio/Metronome.ts) & [AudioEngine.ts](file:///f:/google/harp-studio/src/audio/AudioEngine.ts)：新增 `custom` 自定义 16 步切分律动（`customGrooveMask`）及 `resyncBeatOne` 首拍偏移量参数（`offsetMs`）。
- [metronomePresets.ts](file:///f:/google/harp-studio/src/core/metronomePresets.ts) & [App.tsx](file:///f:/google/harp-studio/src/App.tsx)：新增多段曲式速度编排（`resolveSectionAtBar` / `sectionMap`）、AB 循环/拖拽自动锁拍（`abLockEnabled` + `beat1OffsetMs`）、以及节奏教练平均偏差与最近 8 拍记录。
- [MetronomeBar.tsx](file:///f:/google/harp-studio/src/components/MetronomeBar.tsx)：优化收起态极简胶囊辨识度（`Timer` 图标 + `节拍器` 标题 + 拍号音色标签 + 快速 BPM/Tap）；将训练拓展抽屉重构为「律动与音型」「稳拍与编排」「伴奏与教练」三分区标签页，并新增交互式 16 步音序网格、多段速度编辑器与 8 拍偏差柱状图。
- [modules.test.ts](file:///f:/google/harp-studio/src/core/__tests__/modules.test.ts)：补充 `resolveSectionAtBar` 单元测试（61 项全过）。

## [2026-12-07] feat | 节拍器四期专业化增强（声像分离 L/C/R、分段拍号与静音、今日统计与一键重置）
- [Metronome.ts](file:///f:/google/harp-studio/src/audio/Metronome.ts) & [AudioEngine.ts](file:///f:/google/harp-studio/src/audio/AudioEngine.ts)：新增 `StereoPannerNode` 声像输出路由（`pan: -1..1`）、`forceMute` 分段强制静音支持，以及 `voice` 人声数拍对 5–12 拍的音高与共振峰区分。
- [metronomePresets.ts](file:///f:/google/harp-studio/src/core/metronomePresets.ts) & [App.tsx](file:///f:/google/harp-studio/src/App.tsx)：新增 `pan` 持久化、分段 `muted` 控制、`loadTodayMetroStats` / `incrementTodayMetroBars` 今日小节累计统计，以及 `handleResetMetronomePrefs` 一键恢复默认。
- [MetronomeBar.tsx](file:///f:/google/harp-studio/src/components/MetronomeBar.tsx)：抽屉新增「声像 L/C/R」分离切换、分段拍号与静音开关、今日累计小节显示与「重置」按钮。

## [2026-12-07] perf | 录音底层管线优化（AudioWorklet 聚合、Rust 无锁 SPSC、WASAPI 闭环与通道选择）
- [recorderWorklet.ts](file:///f:/google/harp-studio/src/audio/recorderWorklet.ts)：`DryRecorderProcessor` 升级为 2048 采样点聚合 + `Transferable` 零拷贝发送，支持 `flush` 尾帧与 `ch1 / ch2 / mix` 声卡输入通道选择。
- [engine.rs](file:///f:/google/harp-studio/src-tauri/src/audio/engine.rs)、[lib.rs](file:///f:/google/harp-studio/src-tauri/src/lib.rs) & [tauriDspBridge.ts](file:///f:/google/harp-studio/src/adapters/tauriDspBridge.ts)：`WasapiEngine` 引入无锁单生产者单消费者环形缓冲 `SpscRing`（音频回调零锁零分配写入，后台线程 8ms 排空），并暴露 `audio_set_input_channel_mode`。
- [AudioEngine.ts](file:///f:/google/harp-studio/src/audio/AudioEngine.ts) & [mixRenderer.ts](file:///f:/google/harp-studio/src/audio/mixRenderer.ts)：打通 WASAPI 模式下的延迟补偿偏移、环回校准、底噪采样与 A-B Punch-In 精确裁剪闭环；将前端 `NoiseGateProcessor` 改为回放/导出阶段非破坏性处理（`applyNoiseGateToBuffer`），保留纯原始干声。
- [HeaderBar.tsx](file:///f:/google/harp-studio/src/components/HeaderBar.tsx) & [App.tsx](file:///f:/google/harp-studio/src/App.tsx)：全局设置新增「声卡输入通道（Ch1 / Ch2 / Mix）」持久化选择器。

## [2026-12-07] feat | 进阶录音工作流全量落地（实时波形、Loop Take、低延迟缓冲、定标与预录）
- [engine.rs](file:///f:/google/harp-studio/src-tauri/src/audio/engine.rs)、[lib.rs](file:///f:/google/harp-studio/src-tauri/src/lib.rs) & [HeaderBar.tsx](file:///f:/google/harp-studio/src/components/HeaderBar.tsx)：支持 WASAPI `BufferSize::Fixed`（`128 / 256 / 512` 帧与默认）切换及 Rust 端 2 秒 `pre_buffer` 预录缓冲。
- [AudioEngine.ts](file:///f:/google/harp-studio/src/audio/AudioEngine.ts)、[projectSerializer.ts](file:///f:/google/harp-studio/src/core/projectSerializer.ts) & [audioEngineProjectIO.ts](file:///f:/google/harp-studio/src/audio/audioEngineProjectIO.ts)：新增实时录音峰值采集、AB 循环多遍叠录 `startLoopTakeRecording`、3 秒试音定标 `runGainCheck`、WebAudio 2 秒预录缓冲、Cue 监听音量 `setMonitorVolume`，以及音轨吹奏孔位轨迹 `RecordedPitchPoint[]` 随 `.harpproj` 持久化。
- [WaveformPanel.tsx](file:///f:/google/harp-studio/src/components/WaveformPanel.tsx)、[RecordingExportCard.tsx](file:///f:/google/harp-studio/src/components/RecordingExportCard.tsx) & [TrackListPanel.tsx](file:///f:/google/harp-studio/src/components/TrackListPanel.tsx)：新增实时录音波形条、Loop Take 按钮、试音定标与 2s 预录开关、Cue 监听音量滑块与防串音提示，以及多轨抽屉「吹奏孔位轨迹」展示。

## [2026-12-10] feat | M13 即兴伴奏引擎、即兴教练与半音阶专项体系（v0.64.0）
- **批 1｜实时即兴伴奏引擎（Jam Band）**：新增纯数据层 [jamStyles.ts](file:///f:/google/harp-studio/src/core/jamStyles.ts)（6 种实时风格：Shuffle / Slow Blues / Rock / Funk / Jazz Swing / Pop Ballad，7 套和弦进行与自定义和弦解析）与 Web Audio look-ahead 调度器 [jamBandEngine.ts](file:///f:/google/harp-studio/src/audio/jamBandEngine.ts)，并在 [JamBandPanel.tsx](file:///f:/google/harp-studio/src/components/JamBandPanel.tsx) 与 [StudioExtensionCard.tsx](file:///f:/google/harp-studio/src/components/StudioExtensionCard.tsx) 接入分轨音量推子、和弦进度舞台、BPM/节拍器联动与按口琴调推荐把位。
- **批 2｜半音阶 30 天课程、分级曲库、推杆标记与 D 令牌收尾**：扩展 [gradedCurriculum.ts](file:///f:/google/harp-studio/src/core/gradedCurriculum.ts) 为双轨课程（新增半音阶 30 天专属路径与独立打卡进度），新建 [chromaticSongLibrary.ts](file:///f:/google/harp-studio/src/core/chromaticSongLibrary.ts)（18 首分级曲目）；升级 [FollowAlongNoteStream.tsx](file:///f:/google/harp-studio/src/components/followAlong/FollowAlongNoteStream.tsx) 与 [HarmonicaVisualizer.tsx](file:///f:/google/harp-studio/src/components/HarmonicaVisualizer.tsx) 推杆标记与状态灯，[CurriculumDrawer.tsx](file:///f:/google/harp-studio/src/components/followAlong/CurriculumDrawer.tsx) 支持一键「带伴奏」开练；完成 [ChromaticMasteryPanel.tsx](file:///f:/google/harp-studio/src/components/ChromaticMasteryPanel.tsx) 及 `chromatic/` 子组件向 `hs-*` 令牌迁移。
- **批 3｜即兴教练与半音阶素材扩充**：新建 [improvCoach.ts](file:///f:/google/harp-studio/src/core/improvCoach.ts)（十孔 1/2/3 把位与半音阶爵士级数 Dorian/Mixolydian/Ionian 三层和弦内音/音阶音/避免音高亮，及和弦内音命中率/节奏贴合度/音域分布评分与历史持久化）；新建 [chromaticLickLibrary.ts](file:///f:/google/harp-studio/src/core/chromaticLickLibrary.ts) 将预设乐句扩充至 32 条（4 类各 8 条），内置练习模板扩充至 12 个。
- **批 4｜半音阶技巧教练、伴奏渲染底轨与 `v0.64.0` 收尾**：在 [techniqueCoach.ts](file:///f:/google/harp-studio/src/core/techniqueCoach.ts) 与 [TechniqueCoachModal.tsx](file:///f:/google/harp-studio/src/components/TechniqueCoachModal.tsx) 新增半音阶四维评分（推杆干净度 / 3·7 孔换气平顺度 / 八度准确度 / 颤音），[weakHoleDrill.ts](file:///f:/google/harp-studio/src/core/weakHoleDrill.ts) 支持推杆薄弱对比专项；`renderJamToAudioBuffer` / `renderJamToBackingTrack` 实现离线渲染即兴伴奏为 WAV 录音底轨，`.harpproj` 工程（[projectSerializer.ts](file:///f:/google/harp-studio/src/core/projectSerializer.ts)）兼容保存并恢复 `jamConfig`。

## [2026-12-11] feat | M14 练习动力系统、严格连续打卡、曲目星级与 Jam 打磨（v0.65.0）
- **批 1｜练习动力数据层与事件接入**：新增 [practiceStats.ts](file:///f:/google/harp-studio/src/core/practiceStats.ts)，实现分钟级每日练琴目标（默认 `15` 分钟，预设 `10/15/30/45/60` 分钟）、严格连续打卡（单日满 `60` 秒自动打卡，不允许补签，兼容旧音高采样历史）、曲目掌握星级（1–3★ 准确度 + 完成次数双条件）、10 项成就徽章判定与周报快照；在 [FollowAlongPanel.tsx](file:///f:/google/harp-studio/src/components/FollowAlongPanel.tsx)、[improvCoach.ts](file:///f:/google/harp-studio/src/core/improvCoach.ts)、[useTrackEditingActions.ts](file:///f:/google/harp-studio/src/hooks/useTrackEditingActions.ts) 统一接入练习事件，新增单元测试 [practiceStats.test.ts](file:///f:/google/harp-studio/src/core/__tests__/practiceStats.test.ts)。
- **批 2｜顶部目标环、连续打卡徽标与曲目星级 UI**：新增 [PracticeGoalPill.tsx](file:///f:/google/harp-studio/src/components/header/PracticeGoalPill.tsx) 与 [MasteryStarsBadge.tsx](file:///f:/google/harp-studio/src/components/followAlong/MasteryStarsBadge.tsx)，接入 [HeaderBar.tsx](file:///f:/google/harp-studio/src/components/HeaderBar.tsx)、[FollowAlongToolbar.tsx](file:///f:/google/harp-studio/src/components/followAlong/FollowAlongToolbar.tsx)、[FollowAlongReviewBar.tsx](file:///f:/google/harp-studio/src/components/followAlong/FollowAlongReviewBar.tsx) 与 [CurriculumDrawer.tsx](file:///f:/google/harp-studio/src/components/followAlong/CurriculumDrawer.tsx)，并将课程打卡与 `practiceStats` 解耦，消除循环 chunk 警告。
- **批 3｜成就徽章墙、近 7 日打卡条与 Jam 打磨**：升级 [AccuracyTrackerModal.tsx](file:///f:/google/harp-studio/src/components/AccuracyTrackerModal.tsx) 展示分钟目标、近 7 日打卡日历条、曲目星级分布与 10 项成就徽章墙；在 [jamBandEngine.ts](file:///f:/google/harp-studio/src/audio/jamBandEngine.ts) 为离线渲染伴奏接入 `-14 LUFS / -1 dBFS` 响度归一，并加固 [JamBandPanel.tsx](file:///f:/google/harp-studio/src/components/JamBandPanel.tsx) 大字模式防折行布局。
- **批 4｜存储迁移、文档同步与 `v0.65.0` 收尾**：更新 [storageMigration.ts](file:///f:/google/harp-studio/src/core/storageMigration.ts)（`SETTINGS_SCHEMA_VERSION = 3`）、[HelpAndOnboarding.tsx](file:///f:/google/harp-studio/src/components/HelpAndOnboarding.tsx)、[ScrollingTipsTicker.tsx](file:///f:/google/harp-studio/src/components/ScrollingTipsTicker.tsx)、[smoke.test.tsx](file:///f:/google/harp-studio/src/core/__tests__/smoke.test.tsx) 与 6 个版本清单至 `0.65.0`，并通过全量前后端验证。

## [2026-12-12] feat | M15–M17 分乐器段位、作品分享海报与 1.0 正式版发布（v0.66.0–v1.0.0）
- **M15（v0.66.0）**：新增 [rankExam.ts](file:///f:/google/harp-studio/src/core/rankExam.ts) 分乐器三阶考核与 [bluesCrossHarpCourse.ts](file:///f:/google/harp-studio/src/core/bluesCrossHarpCourse.ts) 二把位专项课程，升级 Schema v4。
- **M16（v0.67.0）**：新增 [shareCard.ts](file:///f:/google/harp-studio/src/core/shareCard.ts) 与 `ShareCardModal` 成绩海报生成，打通 Jam 伴奏与干湿音轨一键混缩导出（WAV/FLAC/MP3）。
- **M17（v1.0.0）**：新增全局 `ErrorBoundary`、音频设备热插拔自动回落、`i18nParity.test.ts` 三语一致性审计、Schema v5 与官方中文使用手册 [HarpStudio_User_Manual_zh.pdf](file:///f:/google/harp-studio/docs/manual/HarpStudio_User_Manual_zh.pdf)。

## [2026-12-13 ~ 2026-12-15] feat | M18–M25 稳定性加固、Pro 闭环、GS 音色库与孔位谱纸导出（v1.0.2–v1.1.7）
- **M18（v1.0.2–v1.1.0）**：Rust `file_io.rs` 切换 `atomic_write_bytes`，抽离 `useMeterAndPitchLoop.ts` 与 `meterPitchProcessor.ts`，建立 FLAC IPC 与 YIN 性能回归基线。
- **M19（v1.1.1）**：完善 Free/Pro 门控引导、离线 `.hslic` 授权交互与三语错误提示，同步官方使用手册与 README。
- **M20（v1.1.2）**：新增声学延迟校准向导（含戴耳机节拍对拍校准 [tapLatencyCalibration.ts](file:///f:/google/harp-studio/src/core/tapLatencyCalibration.ts)），内置 `GeneralUser_GS.sf2` 与 `spessasynth_lib` 真实 MIDI 音色引擎并补全内置曲谱。
- **M21（v1.1.3）**：实现 GS 音色库动态分包与静默预热、节拍器 GS 真实敲击音色，以及长曲跟吹小节续吹与 4 小节快循环。
- **M22（v1.1.4）**：新增 [tabSheetExporter.ts](file:///f:/google/harp-studio/src/core/tabSheetExporter.ts) 孔位谱纸 A4 PNG/PDF/TXT 导出，与 [userDataBackup.ts](file:///f:/google/harp-studio/src/core/userDataBackup.ts) 个人数据全量备份/恢复。
- **M23–M25（v1.1.5–v1.1.7）**：完成 13 个组件约 260 处 `hs-*` 四主题令牌迁移、统一弹窗 `Esc` 关闭、GS 15s 冷却退避、Rust `WasapiEngine` `Drop` 回收、长曲切歌自动回滚与减弱动效适配。

## [2026-12-16] fix & feat | M26–M34 真机修复、曲目伴奏生成、商业级 UI 打磨与 Low 调修复（v1.1.8–v1.1.9）
- **M26–M30（v1.1.8）**：修复 Pro + GS 模式下节拍器真实音色无声与 `tabSheetExporter.ts` 简谱时值/低音点重叠；新增 [songAccompaniment.ts](file:///f:/google/harp-studio/src/core/songAccompaniment.ts) 曲目自动和弦/风格匹配；更新使用手册与多面板交互稳定性。
- **M31–M34（v1.1.9）**：系统性升级商业级 UI 视觉层次与全局字体排版；在 [harmonicaMap.ts](file:///f:/google/harp-studio/src/core/harmonicaMap.ts) 等处为半音阶与复音口琴排除不适用的 Low 调选项。

## [2026-12-16] feat | M35–M37 伴奏引擎全面重做与谱纸预览修复（v1.2.0）
- **谱纸预览修复**：[TabSheetExportModal.tsx](file:///f:/google/harp-studio/src/components/followAlong/TabSheetExportModal.tsx) 默认完整 A4 `'fit'` 预览并支持 `'fit' | 'detail'` 缩放切换，无歌词/和弦时自动禁用对应开关并动态收缩行高。
- **M35 人工编曲库与多织体引擎**：[jamStyles.ts](file:///f:/google/harp-studio/src/core/jamStyles.ts) 扩充至 16 种风格（新增 `classic_folk` 分组 9 种风格）并支持分解/扫弦/Pad 铺底；新建 [songArrangements.ts](file:///f:/google/harp-studio/src/core/songArrangements.ts) 为内置/半音阶/布鲁斯/30 天课程曲目提供专属人工编曲。
- **M36–M37 声部连接、混音空间、A/B 段与小节和弦编辑**：[jamBandEngine.ts](file:///f:/google/harp-studio/src/audio/jamBandEngine.ts) 与 [soundFontService.ts](file:///f:/google/harp-studio/src/audio/soundFontService.ts) 接入 `voiceLeadChordMidis`、CC7/CC10/CC91 音量声像混响缓存、4 小节加花、确定性人味微偏移、`arpeggioSustain`、`compB` / `sectionBStartBar` A/B 段织体、`ConvolverNode` 房间混响及 `seekBar` / `setLoopRange`；[FollowAlongPanel.tsx](file:///f:/google/harp-studio/src/components/FollowAlongPanel.tsx) 新增小节芯片点击改写和弦（`barChordOverrides`）。
- **全量验证与发布**：26 个前端测试文件（206 项）及 Rust `cargo test`（28 项）/ `clippy` 全绿，发布 Windows NSIS 安装包与 Portable ZIP 至 `v1.2.0`。

## [2026-12-16] quality & feat | M38 质量收敛、谱纸密集小节修复与伴奏差异审计
- **仓库公开与 CI 恢复**：`zmdwmq/harp-studio` 设为公开仓库，GitHub Actions `verify-rust` 与 `verify-web` 恢复绿色通过。
- **P1 谱纸密集小节不重叠修复**：在 [tabSheetExporter.ts](file:///f:/google/harp-studio/src/core/tabSheetExporter.ts) 抽出 `computeMeasureNoteLayout`（按 `unitW` 自适应缩放字号与胶囊宽度），并在 [tabSheetAndBackup.test.ts](file:///f:/google/harp-studio/src/core/__tests__/tabSheetAndBackup.test.ts) 新增密集小节间距与边界回归测试。
- **P2 伴奏风格差异审计与同小节 A/B 对比**：新建 [jamStyleAudit.ts](file:///f:/google/harp-studio/src/core/jamStyleAudit.ts) 与 [jamStyleAudit.test.ts](file:///f:/google/harp-studio/src/core/__tests__/jamStyleAudit.test.ts) 审计 16 种风格（120 对差异度全过）；优化 `chinese_folk_guzheng` 滚奏织体；在 [FollowAlongPanel.tsx](file:///f:/google/harp-studio/src/components/FollowAlongPanel.tsx) 新增伴奏「A/B对比」同小节切换试听（27 个测试文件 / 209 项全过）。

## [2026-12-16] release & docs | M39 签名自动更新链路修复与全套文档同步（v1.2.1）
- **发布与自动更新链路**：新增 [release.ps1](file:///f:/google/harp-studio/scripts/release.ps1)，自动读取本机签名私钥打包生成 `.sig`、`SHA256SUMS.txt` 与 `latest.json`，打通 Tauri 应用内检查更新闭环。
- **全套文档同步**：更新 [manual.html](file:///f:/google/harp-studio/docs/manual/manual.html)、重生成 [HarpStudio_User_Manual_zh.pdf](file:///f:/google/harp-studio/docs/manual/HarpStudio_User_Manual_zh.pdf)，同步三语 `README`（`zh/en/ja`）并补充 `GeneralUser GS v2.0.3` 许可致谢，版本号升至 `v1.2.1`。


## [2026-12-16] test & refactor | M41 引擎调度集成测试与 FollowAlongPanel 拆分
- **P1–P2 Web Audio 调度器集成测试**：新建 [fakeAudioContext.ts](file:///f:/google/harp-studio/src/test/fakeAudioContext.ts) 确定性假时钟测试底座，补充 [jamBandEngine.integration.test.ts](file:///f:/google/harp-studio/src/core/__tests__/jamBandEngine.integration.test.ts)（7 项：16 分音符网格调度、运行中 BPM 热更新、A-B 循环包裹、`seekBar` 跳转、`stop()` 清理、A/B 风格切换与 300s 导出时长上限）与 [metronome.integration.test.ts](file:///f:/google/harp-studio/src/core/__tests__/metronome.integration.test.ts)（5 项：4/4 节拍重音、八分/三连音/摇摆细分、静音拍与速度训练器、GS 未就绪回退合成音、重复启停无定时器残留）；同步修复 `JamBandEngine.seekBar` 未清理过期 `uiTimeouts` 的潜在 UI 闪回问题。
- **P3 FollowAlongPanel Hook 拆分**：将 [FollowAlongPanel.tsx](file:///f:/google/harp-studio/src/components/FollowAlongPanel.tsx)（2146 → 1483 行）无行为变更拆分出 4 个独立 Hook：[useAccompanimentBar.ts](file:///f:/google/harp-studio/src/hooks/followAlong/useAccompanimentBar.ts)、[useFollowImport.ts](file:///f:/google/harp-studio/src/hooks/followAlong/useFollowImport.ts)、[useFollowPedalShortcuts.ts](file:///f:/google/harp-studio/src/hooks/followAlong/useFollowPedalShortcuts.ts)、[useFollowSession.ts](file:///f:/google/harp-studio/src/hooks/followAlong/useFollowSession.ts)。
- **验证**：`npm run typecheck` 0 错误、`npm test` 29 个测试文件 221 项全过、`npm run build:web` 5.45s 构建成功、Rust `cargo test` 28 项全过、`cargo clippy --all-targets -- -D warnings` 0 警告。

## [2026-12-17] feat & release | M42–M47 新手体验、专业录音工作流、技法示波器与生态导出（v1.2.3）
- **M42 新手交互向导与跟吹诊断**：重构 [HelpAndOnboarding.tsx](file:///f:/google/harp-studio/src/components/HelpAndOnboarding.tsx) 为 3 步交互向导（选琴联动、麦克风自检试吹、`NotationCheatSheetCard` 记号图解）；新建 [practiceDiagnostics.ts](file:///f:/google/harp-studio/src/core/practiceDiagnostics.ts) 接入 `PracticeScorer` 与 `useFollowSession`，提供吹吸反了、偏孔、疑似串孔、误压音、压音深浅五类实时轻量纠错与报告诊断。
- **M43 专业录音工作流补齐**：在 [audioEditing.ts](file:///f:/google/harp-studio/src/core/audioEditing.ts) 新增 `punchInSpliceAudio()` 支持目标音轨 15ms Crossfade 无缝局部补录（含撤销栈）；新建 [CompingLaneEditor.tsx](file:///f:/google/harp-studio/src/components/CompingLaneEditor.tsx) 替代手填输入框，提供可视化 Take 波形泳道选段、单段试听与自动静音原 Take。
- **M44 实时压音轨迹与颤音可视化**：新建 [liveTechniqueAnalyzer.ts](file:///f:/google/harp-studio/src/core/liveTechniqueAnalyzer.ts) 与 [LiveTechniqueScopePanel.tsx](file:///f:/google/harp-studio/src/components/visualizer/LiveTechniqueScopePanel.tsx)，在 [HarmonicaVisualizer.tsx](file:///f:/google/harp-studio/src/components/HarmonicaVisualizer.tsx) 舞台新增「压音/颤音仪」页签，支持 3 秒滚动压音 SVG 示波器与颤音速率/深度/规律度实时测量。
- **M45–M46 曲谱导出与难度/打卡激励**：新建 [scoreExporter.ts](file:///f:/google/harp-studio/src/core/scoreExporter.ts) 在谱纸导出弹窗接入 `.mid` 与 `.musicxml` 导出；新建 [songDifficulty.ts](file:///f:/google/harp-studio/src/core/songDifficulty.ts) 为曲库自动标注「入门 / 进阶 / 挑战」并提供筛选胶囊，同时在 `PracticeReportModal` 展示连续打卡天数与新解锁成就徽章。
- **M47 发布 `v1.2.3`**：同步 Wiki 与版本号，完成前后端全量校验并发布签名安装包至 `zmdwmq/harp-studio`。

## [2026-12-17] quality & release | M48 伴奏/导出打磨、UI 质感升级、全面审计与云端自动发版（v1.2.4）
- **伴奏与谱纸导出打磨**：在 [jamBandEngine.ts](file:///f:/google/harp-studio/src/audio/jamBandEngine.ts) 抽离 `resolvePhraseDrumFill()`（4/8 小节多拍鼓组过门）与 `humanizeVelocityFactor()` 力度呼吸感；在 [songAccompaniment.ts](file:///f:/google/harp-studio/src/core/songAccompaniment.ts) 新增 `auditSongAccompanimentDiversity()` 伴奏风格差异度审计；在 [tabSheetExporter.ts](file:///f:/google/harp-studio/src/core/tabSheetExporter.ts) 增强 `computeMeasureNoteLayout()` 对宽孔位胶囊（如 `3-''`、`⇥10-`）的权重分配与窄小节歌词字号自适应，并补充开关联动单测。
- **UI 质感与无障碍修复**：在 [index.css](file:///f:/google/harp-studio/src/index.css) 补充 `--hs-ease-out`、`hs-backdrop-in` 并提升浅色主题 `--hs-muted` 对比度至 WCAG AA；在 [Button.tsx](file:///f:/google/harp-studio/src/components/ui/Button.tsx)、[Modal.tsx](file:///f:/google/harp-studio/src/components/ui/Modal.tsx)、[HelpAndOnboarding.tsx](file:///f:/google/harp-studio/src/components/HelpAndOnboarding.tsx) 与 [PluginManagerModal.tsx](file:///f:/google/harp-studio/src/components/PluginManagerModal.tsx) 补全 `role="dialog"`、`aria-modal="true"`、`aria-labelledby` 与关闭按钮 `aria-label`。
- **云端自动发版验证（`v1.2.4`）**：完成前后端全量校验，推送 `v1.2.4` tag 触发 GitHub Actions 云端自动构建、签名与 Release 发布。

## [2026-12-17] refactor & release | M49 技术债清理、包体积优化、手册同步与全量回归（v1.2.5）
- **统一安全存储工具**：新建 [safeStorage.ts](file:///f:/google/harp-studio/src/core/safeStorage.ts)（`safeGetItem`、`safeSetItem`、`safeGetJson`、`safeSetJson`、`safeRemoveItem`、`isPlainObject`），迁移 [practiceSummary.ts](file:///f:/google/harp-studio/src/core/practiceSummary.ts) 与 [usePluginSystem.ts](file:///f:/google/harp-studio/src/hooks/usePluginSystem.ts) 存储读写，并补充 [safeStorage.test.ts](file:///f:/google/harp-studio/src/core/__tests__/safeStorage.test.ts)。
- **包体积与 chunk 切分优化**：在 [vite.config.ts](file:///f:/google/harp-studio/vite.config.ts) 拆出按需加载的 `vendor-spessasynth`、`vendor-onnxruntime` 与 `vendor-tauri` 独立 chunk，消除主构建 >500 kB 告警，首屏主包保持 `257.40 kB`（gzip `88.20 kB`）。
- **大文件行为不变拆分**：将 [jamBandEngine.ts](file:///f:/google/harp-studio/src/audio/jamBandEngine.ts) 中的 9 个纯 Web Audio 合成函数抽离至 [jamSynth.ts](file:///f:/google/harp-studio/src/audio/jamSynth.ts) 并保持原导出兼容，主文件缩减约 270 行。
- **使用手册与云端发版（`v1.2.5`）**：更新 [manual.html](file:///f:/google/harp-studio/docs/manual/manual.html) 至 `v1.2.5` 并重生成 [HarpStudio_User_Manual_zh.pdf](file:///f:/google/harp-studio/docs/manual/HarpStudio_User_Manual_zh.pdf)，完成全量前后端回归并推送 `v1.2.5` 走云端自动发版。

## [2026-12-17] refactor & test | M50 全量 safeStorage 迁移、AudioEngine/App 拆分与测试补强（未发版）
- **全量 `safeStorage` 迁移**：将剩余全部 `localStorage` 直接访问（跨核心状态、课程/考试、DSP/混响 IR、面板折叠/偏好与 `App.tsx` 等 36 个文件）迁移至 [safeStorage.ts](file:///f:/google/harp-studio/src/core/safeStorage.ts)，保留原存储键名并增强 `window.localStorage` 回退兼容；确认除 `safeStorage.ts` 与测试外无直接 `localStorage.` 调用。
- **`AudioEngine` 与 `App` 无行为变更拆分**：从 [AudioEngine.ts](file:///f:/google/harp-studio/src/audio/AudioEngine.ts)（2588 → 2193 行）抽离 [audioEngineUtils.ts](file:///f:/google/harp-studio/src/audio/audioEngineUtils.ts)、[audioEnginePlayback.ts](file:///f:/google/harp-studio/src/audio/audioEnginePlayback.ts) 与 [audioEngineMic.ts](file:///f:/google/harp-studio/src/audio/audioEngineMic.ts)；从 [App.tsx](file:///f:/google/harp-studio/src/App.tsx)（2053 → 1850 行）抽离 [useStudioAudioPrefs.ts](file:///f:/google/harp-studio/src/hooks/useStudioAudioPrefs.ts)、[useStudioWorkspacePrefs.ts](file:///f:/google/harp-studio/src/hooks/useStudioWorkspacePrefs.ts) 与 [useMetronomeRoutineActions.ts](file:///f:/google/harp-studio/src/hooks/useMetronomeRoutineActions.ts)。
- **单测补强与全量校验**：在 [safeStorage.test.ts](file:///f:/google/harp-studio/src/core/__tests__/safeStorage.test.ts) 新增迁移模块损坏 JSON 回退测试，新建 [audioEngineUtils.test.ts](file:///f:/google/harp-studio/src/audio/__tests__/audioEngineUtils.test.ts)；`npm run typecheck` 0 错误、`npm test` 36 文件 253 项全过、`npm run build:web` 7.25s 成功、`cargo test` 28 项全过、`cargo clippy --all-targets -- -D warnings` 0 警告。

## [2026-12-17] feat | M51 引导/工作台模式与 30 天课程自动推进（未发版）
- **引导/工作台双模式（与 Pro 授权正交解耦）**：新建 [experienceMode.ts](file:///f:/google/harp-studio/src/core/experienceMode.ts) 并在 [useAppPreferences.ts](file:///f:/google/harp-studio/src/hooks/useAppPreferences.ts)、[HeaderBar.tsx](file:///f:/google/harp-studio/src/components/HeaderBar.tsx)、[HeaderPrefsPopover.tsx](file:///f:/google/harp-studio/src/components/header/HeaderPrefsPopover.tsx)、[HelpAndOnboarding.tsx](file:///f:/google/harp-studio/src/components/HelpAndOnboarding.tsx)、[MetronomeBar.tsx](file:///f:/google/harp-studio/src/components/MetronomeBar.tsx)、[StudioExtensionCard.tsx](file:///f:/google/harp-studio/src/components/StudioExtensionCard.tsx)、[RecordingExportCard.tsx](file:///f:/google/harp-studio/src/components/RecordingExportCard.tsx) 与 [App.tsx](file:///f:/google/harp-studio/src/App.tsx) 接入「引导 / 工作台」切换；引导模式保留基础录音/试听/音轨回放与导出功能，仅隐藏 DSP 音色面板及延迟校准/底噪采样/Punch-In/LUFS/HarpPocket 等专业工程参数。
- **30 天课程自动推进与薄弱孔位联动加练**：新建 [curriculumProgress.ts](file:///f:/google/harp-studio/src/core/curriculumProgress.ts) 与 [GuidedCurriculumBanner.tsx](file:///f:/google/harp-studio/src/components/followAlong/GuidedCurriculumBanner.tsx)，接入 [useFollowSession.ts](file:///f:/google/harp-studio/src/hooks/followAlong/useFollowSession.ts)、[FollowAlongPanel.tsx](file:///f:/google/harp-studio/src/components/FollowAlongPanel.tsx) 与 [PracticeReportModal.tsx](file:///f:/google/harp-studio/src/components/PracticeReportModal.tsx)，支持得分 ≥ 75 分自动通关、一键进入下一课，以及基于表现自动生成薄弱孔位专项加练；同步将体验模式与半音阶课程键补入 [userDataBackup.ts](file:///f:/google/harp-studio/src/core/userDataBackup.ts)。
- **验证**：新增 [experienceMode.test.ts](file:///f:/google/harp-studio/src/core/__tests__/experienceMode.test.ts)（3 项）、[curriculumProgress.test.ts](file:///f:/google/harp-studio/src/core/__tests__/curriculumProgress.test.ts)（3 项）与 [uiInteractions.test.tsx](file:///f:/google/harp-studio/src/core/__tests__/uiInteractions.test.tsx) 用例 16；`npm run typecheck` 0 错误、`npm test` 38 文件 260 项全过、`npm run build:web` 6.35s 成功。

## [2026-12-17] feat & test | M52 数据层版本化、统一存储注册表与工程夹具回归（未发版）
- **统一存储键注册表**：新建 [storageKeys.ts](file:///f:/google/harp-studio/src/core/storageKeys.ts) 集中管理 `STORAGE_KEYS`、`JSON_SCHEMA_KEYS`、`USER_BACKUP_EXACT_KEYS` 与 `LEGACY_KEY_ALIASES`，消除节拍器/练耳/延迟/音色/语言键名漂移；同步对齐 [ErrorBoundary.tsx](file:///f:/google/harp-studio/src/components/ErrorBoundary.tsx)、[ProGate.tsx](file:///f:/google/harp-studio/src/components/ui/ProGate.tsx) 与 [userDataBackup.ts](file:///f:/google/harp-studio/src/core/userDataBackup.ts)。
- **版本化迁移注册表（Schema v5 → v6）**：升级 [storageMigration.ts](file:///f:/google/harp-studio/src/core/storageMigration.ts) 至 `SETTINGS_SCHEMA_VERSION = 6`，新增有序 `MIGRATION_STEPS`（自动将 `harpstudio_locale`、`harpstudio_custom_presets`、`harpstudio_latency_ms_v1` 无损补齐至规范键），扩展坏 JSON 隔离与 `experienceMode`/延迟数值校验。
- **历代工程夹具与往返回归测试**：新建 [projectFixtures.ts](file:///f:/google/harp-studio/src/core/__tests__/fixtures/projectFixtures.ts)（v0/v1/v2）、[projectMigrationRegression.test.ts](file:///f:/google/harp-studio/src/core/__tests__/projectMigrationRegression.test.ts)（4 项）与 [storageMigration.test.ts](file:///f:/google/harp-studio/src/core/__tests__/storageMigration.test.ts)（3 项）；`npm run typecheck` 0 错误、`npm test` 40 文件 267 项全过、`npm run build:web` 6.18s 成功、`cargo test` 28 项全过、`cargo clippy` 0 警告。

## [2026-12-17] feat & test | M53 崩溃与自愈（工程自动保存恢复、面板级 ErrorBoundary 与设备断线保护，未发版）
- **面板级 ErrorBoundary 隔离**：新建 [PanelErrorBoundary.tsx](file:///f:/google/harp-studio/src/components/ui/PanelErrorBoundary.tsx) 并在 [App.tsx](file:///f:/google/harp-studio/src/App.tsx) 包裹主工作台 7 个核心功能卡片（伴奏波形、节拍器、口琴舞台、练琴扩展、音色预设、多轨机架、录音导出），单面板异常不再导致整页白屏，支持一键重置恢复并写入诊断日志。
- **工程自动保存与崩溃恢复**：新建 [draftRecovery.ts](file:///f:/google/harp-studio/src/core/draftRecovery.ts)（基于压缩字节 + 独立 IndexedDB `harpstudio_recovery_db_v1`）与 [useDraftRecovery.ts](file:///f:/google/harp-studio/src/hooks/useDraftRecovery.ts)，支持未保存改动防抖 2.5s 与录音期间 15s 定期快照；启动检测到草稿时在主界面顶部展示非阻塞「立即恢复 / 丢弃」横幅。
- **设备热插拔与录音断线自愈**：增强 [useAudioDevicesAndMonitor.ts](file:///f:/google/harp-studio/src/hooks/useAudioDevicesAndMonitor.ts) 与 [App.tsx](file:///f:/google/harp-studio/src/App.tsx)，录音途中麦克风意外断开时先紧急保存已录制干声再自动回落默认设备，同时监听 `AudioContext` `statechange` 自动尝试 `resume()`。
- **验证**：新增 [panelErrorBoundary.test.tsx](file:///f:/google/harp-studio/src/core/__tests__/panelErrorBoundary.test.tsx)（1 项）与 [draftRecovery.test.ts](file:///f:/google/harp-studio/src/core/__tests__/draftRecovery.test.ts)（2 项）；`npm run typecheck` 0 错误、`npm test` 42 文件 270 项全过、`npm run build:web` 5.56s 成功、`cargo test` 28 项全过、`cargo clippy` 0 警告。
