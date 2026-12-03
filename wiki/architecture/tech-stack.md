# 技术栈选型与环境评估

## 1. 本机开发环境现状（2026-12-03 更新）

| 工具 | 状态 | 说明 |
| :--- | :--- | :--- |
| `node` / `npm` | ✅ 已安装 | `D:\Program Files\nodejs\`，用于前端构建与 Tauri CLI |
| `git` | ✅ 已安装 | `d:\Program Files\Git\cmd\git.exe` |
| `rustc` / `cargo` / `MSVC` | ✅ 已安装 | `rustc 1.100.1` + VS 2022 BuildTools (`MSVC 14.44.35207`)，用于 Tauri 2 与 Rust DSP/WASAPI 编译 |
| `ffmpeg` | ❌ 未安装 | 后续视频合成或格式扩展可按需引入静态二进制 |

## 2. 核心技术栈（Route B：Tauri 2 + Rust + React，2026-12-03 起聚焦 Windows）

- **桌面容器**：**Tauri 2**（Windows WebView2 + NSIS，替代 Electron 作为主桌面容器；详见 [ADR-003](../decisions/adr-003-windows-tauri-rust.md)）
- **前端界面**：**React + TypeScript + Vite + Tailwind CSS**（保留现有 UI 工作台、`src/core/` 与插件生态）
- **原生音频与 DSP 后端 (`src-tauri/`)**：**Rust + `cpal` (WASAPI)**
  - `src-tauri/src/dsp/`：YIN 音高检测（`pitch_yin.rs`）、Cooley-Tukey STFT 频谱降噪（`denoise.rs`）、EBU R128 `-14 LUFS` 响度标准化（`loudness.rs`）。
  - `src-tauri/src/audio/engine.rs`：基于 `cpal 0.15` 的 Windows WASAPI 原生输入/输出设备枚举、独立采集线程、实时电平/音高帧轮询与测试音输出。
- **Web Audio 兼容层**：`AudioContext` + `AudioWorklet` + 纯 TS DSP 作为浏览器独立调试回退及多轨混音管线。
- **音频编解码与导出**：`AudioContext.decodeAudioData` 解码常见格式（MP3/WAV/OGG/FLAC）；WAV 编码直出（零依赖），MP3 编码使用 `lamejs`（320kbps）。

## 3. 实际代码目录结构（Windows Tauri 2 单端主力，Mac/Android 冻结于 v0.45）

> 遵循 [ADR-002](../decisions/adr-002-cross-platform-decoupling.md)：`src/core/` 与 `src/components/` 严禁直接调用 Node.js 或 Electron API，所有系统能力通过 `src/adapters/` 注入；Windows（`harp-studio`，NSIS 安装包 + 绿色 ZIP）、macOS（`harp-studio-mac`，`arm64`/`x64` DMG/ZIP）与 Android（`harp-studio-android`，Capacitor APK）共享同一套 `src/` 与统一版本号（当前 `v0.36`）。

```text
harp-studio/
├── AGENTS.md
├── raw/
├── wiki/
├── package.json            # 锁定 electron@33.4.11，含 dist:win / dist:mac
├── postcss.config.cjs
├── vite.config.ts          # manualChunks 分包（react / icons）
├── electron/               # 桌面壳（main.ts含macOS麦克风授权、preload.ts）
├── src/
│   ├── core/               # 【100% 跨平台纯 TS】零平台依赖
│   │   ├── harmonicaMap.ts # 十孔 / 半音阶 / 复音口琴孔位、简谱与频率映射
│   │   ├── tabParser.ts    # 动态简谱解析与练琴打分引擎
│   │   ├── pitchYin.ts     # YIN 音高与压音音分计算
│   │   ├── dspPresets.ts   # 口琴专属预设参数模型
│   │   ├── noiseGate.ts    # 录音前端噪声门
│   │   ├── pluginSystem.ts # 七类扩展点、内置插件与 JSON 导入导出校验
│   │   ├── projectSerializer.ts # .harpproj Gzip 工程序列化
│   │   ├── pedalController.ts   # MIDI / 蓝牙脚踏控制映射
│   │   ├── wavEncoder.ts / mp3Encoder.ts # 纯 TS WAV / MP3 编码器
│   │   └── __tests__/      # core.test.ts + modules.test.ts（27 项单测）
│   ├── adapters/           # 平台抽象接口 + Electron / Web / Capacitor 实现
│   ├── audio/              # AudioEngine（含状态机）、mixRenderer、DspChain、Metronome、VideoExporter
│   ├── hooks/              # useAppPreferences、useProjectAndExport、usePluginSystem、usePedalController
│   ├── plugins/            # community/ 社区插件自动扫描入口
│   └── components/         # React + Canvas UI（HarmonicaVisualizer、FollowAlongPanel、MobileLayout、MobileMoreTab 等）
```
