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
