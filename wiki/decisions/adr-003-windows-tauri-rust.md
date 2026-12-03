# ADR-003: 聚焦 Windows 单端 · Tauri 2 + Rust 后端重构（Route B）

- **状态**: 已采纳 (2026-12-03)
- **前置决策**: [ADR-001](adr-001-tech-stack.md)、[ADR-002](adr-002-cross-platform-decoupling.md)

## 背景
前期项目采用 Electron + React/TS + Web Audio API 实现了全端同步（Windows `harp-studio`、macOS `harp-studio-mac`、Android `harp-studio-android`）。但在推进高性能实时音频处理、安装包体积优化及 WASAPI 低延迟原生音频接入时，三端同步维护成本较高，且 Electron 体积与 WebAudio 单线程计算存在瓶颈。

## 决策
1. **平台聚焦**：暂时冻结 `harp-studio-mac` 与 `harp-studio-android`（停留在 `v0.45`），集中精力仅保留 Windows 版本（`harp-studio`）继续演进。
2. **Route B 渐进式重构**：
   - **保留现有 React + TypeScript + Tailwind UI**：复用全部界面、口琴孔位映射、调性换算、简谱解析、12 调插件系统与 `.harpproj` 工程序列化逻辑。
   - **Phase 1（桌面壳迁移）**：安装 `rustc 1.100.1` + VS 2022 MSVC 工具链，搭建 `src-tauri/`（Tauri 2 + WebView2 + NSIS），将文件对话框、工程读写与无边框窗口控制迁入 Rust。
   - **Phase 2（Rust DSP + WASAPI 引擎）**：将 YIN 音高检测、STFT 频谱降噪、`-14 LUFS` 响度标准化迁入 `src-tauri/src/dsp/`，并基于 `cpal` 0.15 实现 Windows WASAPI 原生音频设备枚举、独立线程采集与测试音输出；通过 `src/adapters/tauriDspBridge.ts` 接入 `AudioEngine.ts`（浏览器独立调试时自动回退 TS 实现）。
   - **Phase 3（已完成）**：扩展 `WasapiEngine` 原生干声录音缓冲（`audio_start_recording` / `audio_stop_recording`）并接入 `AudioEngine.ts`，完成 `npm run tauri:build` Release 编译与 NSIS 安装包构建（`HarpStudio_0.45.0_x64-setup.exe`，仅 `2.29 MiB`）。

## 影响
- 安装包体积由 Electron (~100MB+) 大幅缩减，且后台重计算 DSP（STFT 降噪 / LUFS 标准化 / YIN）由原生 Rust 多线程/编译码承担。
- 保留 TS 纯核心算法与 Vitest 单元测试，确保纯 Web 调试与回归测试仍可独立运行。
