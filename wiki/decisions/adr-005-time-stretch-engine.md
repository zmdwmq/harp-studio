# ADR-005：高质量伴奏移调变速引擎选型（Rust Phase-Locked Phase Vocoder）

- **状态**：已采纳（M9 批 2 / `v0.58.0`）
- **日期**：2026-12-10
- **关联模块**：`src-tauri/src/dsp/time_stretch.rs`、`src-tauri/src/lib.rs`、`src/adapters/tauriDspBridge.ts`、`src/audio/backingProcessor.ts`、`src/audio/pitchShifterWorklet.ts`、`src/audio/AudioEngine.ts`

---

## 1. 背景与痛点

HarpStudio 原有伴奏移调变速完全依赖浏览器 `AudioWorklet`（`PitchShifterProcessor`）在播放时做 2048 采样点固定窗长颗粒拉伸。当玩家需要较大跨度移调（如 `±4 ~ ±12` 半音）或慢放练琴（`0.6x ~ 0.8x`）时，会出现明显的问题：
1. 固定颗粒窗产生机械金属调制感（flanging / metallic grain）；
2. 缺乏瞬态识别，鼓点（底鼓/军鼓）与钢琴起音被模糊拖尾；
3. 导出成品也走同一套 `OfflineAudioContext` Worklet，成品音质上限受限。

同时，项目遵循纯 Rust / 零外置 C++ 构建工具链原则，不适合引入依赖系统 CMake/Meson 编译或 GPL 授权冲突的外部重型 C++ 库。

---

## 2. 方案对比

| 方案 | 音质表现 | 编译与授权约束 | 交互响应 | 结论 |
| :--- | :--- | :--- | :--- | :--- |
| **A. 纯 Rust 相干相位声码器 + 瞬态重置 + Lanczos-4 重采样** | 高（消除调制金属声，鼓点瞬态清晰） | 零外部依赖、MIT/纯自研可控 | 后台异步渲染（~0.5–1.5s），需与实时试听配合 | **采纳** |
| **B. 引入 C++ RubberBand / SoundTouch FFI** | 极高 | Windows MSVC/Clang FFI 绑定复杂，SoundTouch 音质不如相干 PV，RubberBand 需 GPL 或商业授权 | 同上 | 暂不采纳 |
| **C. 仅升级前端 AudioWorklet** | 中（4-Grain Hann 可缓解，但实时单线程受 128 帧块约束难做高阶相干 PV） | 无 | 即时 | 作为实时兜底与拖动瞬时反馈保留 |

---

## 3. 核心架构设计

### 3.1 双层无缝架构（「实时拖动 + 后台升格 + 高音质导出」）
1. **即时反馈层（Worklet 4-Grain Hann + Catmull-Rom）**：用户拖动移调/变速滑块时，实时 Worklet 提供零延迟听觉反馈；
2. **后台升格层（Rust Phase-Locked Phase Vocoder）**：停手 `350ms` 防抖后，将伴奏通过 Tauri 2 **零 JSON 原始二进制 IPC**（`tauri::ipc::Request` / `tauri::ipc::Response`）送入 Rust `spawn_blocking` 后台双声道并行计算，就绪后若处于播放且**未录音**状态，自动无缝切换至高音质缓存播放；
3. **取消机制**：每次新任务生成递增 `jobId` 并写入原子槽 `LATEST_STRETCH_JOB_ID`，旧任务每 64 帧检测一次即刻中止，防止快速拖动导致 CPU 堆积；
4. **全格式导出一致**：WAV / FLAC / MP3 / 视频导出及响度自检优先渲染/复用高音质缓存，直接跳过 `PitchShifterWorklet`。

### 3.2 时间轴与录音安全约束
- 高音质缓冲已完成 `1 / tempoRate` 的真实时长缩放（`playbackRate = 1.0`），因此播放与 A-B 循环区间需将原曲时间 `t` 映射为 `t / tempoRate`；
- **严禁在录音过程中（`isRecording === true`）切换或重启伴奏源**，避免打断多轨对齐或产生爆音。
- 与 M8 Mid-Side 消原唱串联：先消原唱再做高质量变调变速，避免中置消原唱滤波相位被重复破坏。

---

## 4. 验收结论

- Rust 单元测试验证 `0.75x` 慢放时长精度误差 `<= 2` 帧且 440Hz 音高保持误差 `< 8Hz`，`+5` 半音移调目标频率误差 `< 12Hz`，取消信号可立即中止；
- 保留「高音质引擎 / 实时模式」A/B 盲听切换按钮与状态胶囊，Web 调试模式自动平滑回退至升级后的 4-Grain Hann Worklet。
