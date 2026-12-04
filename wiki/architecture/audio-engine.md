# 音频引擎与实时 DSP 效果链设计

## 1. 信号路由架构

```text
[麦克风输入 (MediaStream / WASAPI)]
        │
        ▼
[AudioWorklet / Rust YIN: 输入分析] ──► 实时电平 (RMS / Peak / Clipping) + YIN 音高/压音数据 ──► UI 线程
        │
        ├──► [Dry 干声录制缓冲] ──────────────────────────────────► 干声 WAV 轨
        │
        ▼
[口琴专属 DSP 效果链]
  1. High-Pass Filter (80Hz, 24dB/oct)  ── 消除手持震动与喷麦低频轰鸣
  2. Noise Gate / 轻量降噪               ── 抑制吸气间隙底噪
  3. Compressor (软拐点 3:1 ~ 4:1)       ── 平衡吹气强音与吸气/压音弱音
  4. Amp / Overdrive (WaveShaper + Tone) ── 布鲁斯模式启用，模拟电子管饱和
  5. Delay + Reverb (Plate/Hall/Spring)  ── 空间感与回声润色
  6. Brickwall Limiter (-0.5 dBFS)       ── 终极防爆音保护
        │
        ├──► [Wet 湿声录制缓冲 / 离线重渲染] ────────────────────► 湿声 WAV 轨
        │
        └──► [实时耳返开关 (Monitor)] ──► 扬声器/耳机输出（默认关闭，防止啸叫与延迟干扰；使用硬件监听如 AG06mk2 时保持关闭）
```

## 2. 关于 Windows 延迟与耳返策略

1. **硬件直通监听优先**：若用户使用带硬件监听的声卡（如 Yamaha AG06mk2、Focusrite Scarlett），建议关闭软件耳返，直接用声卡零延迟监听，软件仅负责伴奏播放、录音与压音可视化。
2. **软件耳返兜底**：对于普通 USB 麦克风用户，开启 `latencyHint: 'interactive'`，并在录音对齐时提供**延迟补偿滑块（ms）**与一键环回脉冲校准，自动抵消录制轨与伴奏轨之间的系统缓冲偏移。

## 3. Route B 原生 Rust DSP 与 WASAPI 混合路由（2026-12-03 Phase 2–3）

在 Tauri 2 Windows 桌面运行时下，重计算 DSP 与原生设备能力已逐步迁入 `src-tauri/`，前端通过 [tauriDspBridge.ts](../../src/adapters/tauriDspBridge.ts) 调用（纯浏览器模式自动回退 TS）：

- **离线/半离线重计算卸载至 Rust**：
  - 底噪采样轮廓提取：`dsp_estimate_noise_profile` / `dsp_estimate_noise_profile_auto`
  - 单轨 STFT 频谱降噪：`dsp_denoise_channel`
  - 成品导出响度标准化（`-14 LUFS` / `-1.0 dBFS` 软限幅）：`dsp_normalize_lufs`
- **WASAPI 原生音频通道与干声录制（`cpal 0.15`）**：
  - `WasapiEngine`（`src-tauri/src/audio/engine.rs`）提供原生输入/输出设备枚举、独立采集线程、Rust YIN 实时帧轮询（`audio_poll_meter_frame`）、原生测试音输出（`audio_play_test_tone`）及直接干声录制回传（`audio_stop_recording`）。

## 4. 独立节拍器与练琴辅助合成器（2026-12-04 更新）

- **前瞻节拍器引擎 (`src/audio/Metronome.ts`)**：
  - 基于 `AudioContext.currentTime` 的 25ms 轮询前瞻调度（100ms lookahead），与音频导出管线隔离（不混入成品）。
  - 支持 **自定义拍点重音矩阵**（`BeatAccentLevel`: `accent / secondary / normal / mute`）、**Gap Click 静音稳拍训练**（`gapPlayBars` / `gapMuteBars` 周期盲打）、**小节计数器**、**自动阶梯提速**（`MetronomeTrainerConfig`：每 N 小节递增 BPM 至目标速度）以及 **Count-in 录音预备拍**。
  - `drumkit` 音色针对强/次强/普通拍分别合成 **Kick 底鼓**、**Snare 军鼓（鼓体+响弦白噪）** 与 **闭合踩镲**，配合 2/4 反拍重音可形成真实架子鼓律动。
- **导音与和弦持续音 (`guideSynth.ts` / `chordDroneSynth.ts`)**：
  - `GuideMelodySynth` 提供三角波单音试听/引导与清脆柔和的强弱拍脉冲（`playMetronomeClick`）；
  - `ChordDroneSynth` 提供低通滤波温和三角/正弦和弦 Pad，支持在 `ii-V-I` 与转调突击中随步实时切换根音与和弦属性。
- **工程序列化拆分 (`audioEngineProjectIO.ts`)**：
  - 将 `AudioEngine` 中的 `.harpproj` 工程导出/导入与波形峰值计算抽离为独立纯函数模块，降低主引擎文件复杂度。
