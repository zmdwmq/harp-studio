# 视频导出与脚踏控制架构

## 1. 一键出片与剪映叠加视频导出 (`VideoExporter` / `VideoExportModal`)

> 对应源码：[src/audio/VideoExporter.ts](../../src/audio/VideoExporter.ts)、[src/core/videoExportPresets.ts](../../src/core/videoExportPresets.ts)、[src/components/VideoExportModal.tsx](../../src/components/VideoExportModal.tsx)、[src/audio/AudioEngine.ts](../../src/audio/AudioEngine.ts)、[src/adapters/platformAdapter.ts](../../src/adapters/platformAdapter.ts)

### 1.1 合成管线（零外置 FFmpeg 依赖）
1. **双轨离线预渲染**：`AudioEngine.renderMixAndHarpBuffers()` 同时生成完整混音 `mixBuffer`（伴奏 + 全部可听口琴轨 + DSP + `offsetMs` + 多平台响度标准化）与纯口琴轨 `harpBuffer`。
2. **无干扰音高追踪**：`startVideoExport()` 优先对 `harpBuffer` 做 YIN 音高检测与孔位匹配，避免伴奏乐器干扰口琴孔位高亮动画。
3. **720p / 1080p 矢量 Canvas 渲染与编码**：通过 `renderVideoFrame()` 从逻辑 `1280×720` 画布矢量缩放至 `720p` 或 `1080p`（30fps），支持「16:9 完整舞台（主题/自定义封面/署名）」及「剪映绿幕 / 纯黑背景叠加条」模板；`pickVideoMimeAndExtension()` 自动探测 `MP4/H.264` 优先并安全回退 `WebM (VP9/VP8 + Opus)`。
4. **原生保存**：导出后通过 `platformAdapter.saveAudioFile(..., 'mp4' | 'webm')` 保存——Tauri 2 桌面端弹出 Windows 原生保存对话框，Web 调试模式自动触发浏览器下载。

---

## 2. MIDI 与蓝牙脚踏开关控制 (`Pedal Controller`)

> 对应源码：[src/core/pedalController.ts](../../src/core/pedalController.ts)、[src/hooks/usePedalController.ts](../../src/hooks/usePedalController.ts)、[src/components/PedalConfigModal.tsx](../../src/components/PedalConfigModal.tsx)

### 2.1 双协议统一抽象
- **Web MIDI 踏板**：通过 `navigator.requestMIDIAccess()` 监听所有 MIDI 输入端口，解析 `CC`（值 ≥ 64 视为踩下，忽略松开 0）、`NoteOn`（velocity > 0）与 `Program Change`。
- **蓝牙 / USB HID 翻谱踏板**：监听全局 `keydown` 事件（如 `PageUp` / `PageDown` / `Space` / `F9`–`F12`），在文本输入框聚焦时自动屏蔽误触发。

### 2.2 一键学习与防抖
- 支持绑定 4 项高频动作：`toggleRecord`（开始/停止录音）、`togglePlay`（播放/暂停）、`toggleLoop`（AB 循环开关）、`nextPreset`（切换音色预设）。
- `usePedalController` 内置 `260ms` 防抖，绑定配置持久化至 `localStorage`（`harpstudio_pedal_bindings_v1`）。
