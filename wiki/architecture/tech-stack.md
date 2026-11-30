# 技术栈选型与环境评估

## 1. 本机开发环境现状（2026-11-26 实测）

| 工具 | 状态 | 说明 |
| :--- | :--- | :--- |
| `node` / `npm` | ✅ 已安装 | `D:\Program Files\nodejs\`，可直接用于桌面端与前端构建 |
| `git` | ✅ 已安装 | `d:\Program Files\Git\cmd\git.exe` |
| `python` | ⚠️ 仅系统路径占位 | 需确认或按需安装 |
| `rustc` / `cargo` / `cl` / `cmake` | ❌ 未安装 | 暂无本地原生 C++/Rust 编译工具链 |
| `ffmpeg` | ❌ 未安装 | 后续视频合成或格式扩展可按需引入静态二进制 |

## 2. 核心技术栈

- **桌面容器**：**Electron**（稳定、Windows 打包成熟，原生支持 Web Audio API 与本地文件系统读写）
- **前端界面**：**React + TypeScript + Vite + Tailwind CSS**（快速构建波形图、电平表、动态口琴琴格 UI）
- **音频处理核心**：**Web Audio API + `AudioWorklet` + WebAssembly**
  - 实时低延迟 DSP（滤波、压缩、限幅、过载、混响）运行在独立音频线程（`AudioWorkletProcessor`）。
  - 伴奏移调/变速采用开源 **SoundTouchJS** 或 **Rubberband WASM**。
  - 实时音高识别采用 **YIN 算法**（纯 TS/WASM 实现，零外部依赖）。
- **音频编解码与导出**：浏览器原生 `AudioContext.decodeAudioData` 解码常见格式（MP3/WAV/OGG/FLAC）；WAV 编码直出（零依赖），MP3 编码使用 `lamejs` 或随包附带轻量编码器。

## 3. 实际代码目录结构（全端同步 · 跨平台解耦）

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
