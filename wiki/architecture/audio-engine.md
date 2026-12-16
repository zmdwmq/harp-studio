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
  - `WasapiEngine`（`src-tauri/src/audio/engine.rs`）提供原生输入/输出设备枚举、同采样率协商、独立采集线程、Rust YIN 实时帧轮询（`audio_poll_meter_frame`）、原子级 XRun 统计（`audio_get_stats`）、原生测试音输出（`audio_play_test_tone`）及直接干声录制回传（`audio_stop_recording`）。

## 4. 独立节拍器与练琴辅助合成器（2026-12-04 更新）

- **前瞻节拍器引擎 (`src/audio/Metronome.ts`)**：
  - 基于 `AudioContext.currentTime` 的 25ms 轮询前瞻调度（100ms lookahead），与音频导出管线隔离（不混入成品）。
  - 支持 **自定义拍点重音矩阵**（`BeatAccentLevel`: `accent / secondary / normal / mute`）、**Gap Click 静音稳拍训练**（`gapPlayBars` / `gapMuteBars` 周期盲打）、**小节计数器**、**自动阶梯提速**（`MetronomeTrainerConfig`：每 N 小节递增 BPM 至目标速度）以及 **Count-in 录音预备拍**。
  - `drumkit` 音色针对强/次强/普通拍分别合成 **Kick 底鼓**、**Snare 军鼓（鼓体+响弦白噪）** 与 **闭合踩镲**，配合 2/4 反拍重音可形成真实架子鼓律动。
- **导音与和弦持续音 (`guideSynth.ts` / `chordDroneSynth.ts`)**：
  - `GuideMelodySynth` 提供三角波单音试听/引导与清脆柔和的强弱拍脉冲（`playMetronomeClick`）；
  - `ChordDroneSynth` 提供低通滤波温和三角/正弦和弦 Pad，支持在 `ii-V-I` 与转调突击中随步实时切换根音与和弦属性。
- **工程序列化与引擎模块化拆分（M9 批 1 更新）**：
  - [audioEngineProjectIO.ts](../../src/audio/audioEngineProjectIO.ts)：将 `.harpproj` 工程导出/导入与波形峰值计算抽离为独立纯函数模块。
  - [backingProcessor.ts](../../src/audio/backingProcessor.ts)：独立托管伴奏缓存、Mid-Side 消原唱缓存、Rust 相干相位声码器高音质变调变速缓存与 BPM 估算入口（详见 [ADR-005](../decisions/adr-005-time-stretch-engine.md)）。
  - [time_stretch.rs](../../src-tauri/src/dsp/time_stretch.rs)：Rust 原生 2048 点 Identity Phase Locking 相位声码器 + 谱通量瞬态复位 + Lanczos-4 重采样，经 Tauri 2 二进制 IPC（`dsp_process_backing_pitch_tempo`）支持后台异步渲染与旧任务即时取消；搭配升级为 4-Grain Hann 窗 + Catmull-Rom 插值的实时 Worklet（[pitchShifterWorklet.ts](../../src/audio/pitchShifterWorklet.ts)），实现「实时拖动 + 停手升格高音质 + 高音质导出」双层管线。
  - [trackEditorService.ts](../../src/audio/trackEditorService.ts)：独立托管单轨精修（降噪、静音、裁剪、消咔哒、压呼吸、防喷麦、Comping、智能母带、Take 切分）及 15 步 `TrackUndoHistory` 撤销重做栈。
  - [reverbIrLibrary.ts](../../src/core/reverbIrLibrary.ts) & [DspChain.ts](../../src/audio/DspChain.ts)：内置木质棚录/大音乐厅/爵士酒馆/电子管音箱箱体声学 IR（早期反射+模态谐振+RMS 归一化）与自定义 `.wav` IR 导入持久化。
  - [mixPocket.ts](../../src/core/mixPocket.ts) & [mixRenderer.ts](../../src/audio/mixRenderer.ts)：实现「口琴中频让位（Harp Pocket）」三档动态侧链衰减，在试听混音与全格式导出/响度自检路径一致生效。
  - [exportPipeline.ts](../../src/audio/exportPipeline.ts)：独立托管离线混音渲染、多平台 LUFS 自检/标准化与 WAV/MP3/FLAC 编码。
  - Rust 原生 WASAPI 引擎拆分为 [ring_buffer.rs](../../src-tauri/src/audio/ring_buffer.rs)（`SpscRing`）、[monitor_dsp.rs](../../src-tauri/src/audio/monitor_dsp.rs)（`MonitorDspState` 与重采样输出）与 [engine.rs](../../src-tauri/src/audio/engine.rs)（WASAPI 采集/监听调度）。

## 5. 录音管线深化与专业录棚特性（2026-12-07 更新）

- **高吞吐、低抖动双后端采集**：
  - **WebAudio (`src/audio/recorderWorklet.ts`)**：`DryRecorderProcessor` 内部按 2048 采样点聚合分块并通过 `Transferable` 零拷贝传回主线程（降低 GC 与通信开销），停止时自动 `flush` 尾帧；支持 `ch1` / `ch2` / `mix` 多通道声卡输入切换。
  - **WASAPI Rust (`src-tauri/src/audio/engine.rs`)**：`WasapiEngine` 采用无锁单生产者单消费者环形缓冲 `SpscRing`（`131072` 采样点），音频回调线程零锁零分配写入，由后台线程每 8ms 排空；支持 `cpal::BufferSize::Fixed`（`64 / 128 / 256 / 512` 帧或系统默认）与 `ch1 / ch2 / mix` 通道选择；耳返输出流优先协商与采集一致的采样率、`6.8kHz` 防刺耳柔化与欠载平滑衰减，并暴露 `captureOverruns / monitorOverruns / monitorUnderruns` 至底栏与诊断包。
  - **多频段节拍网格 ([beatGridAnalyzer.ts](../../src/core/beatGridAnalyzer.ts))**：融合 `200Hz` 低通与中高频起音包络提取 BPM、置信度与首拍相位 `firstBeatSec`，在 [WaveformPanel.tsx](../../src/components/WaveformPanel.tsx) 绘制拍点/小节线网格，支持 AB 循环按拍吸附与一键对齐节拍器/跟吹总线。
  - **WASAPI 闭环对齐**：WASAPI 后端已完整打通伴奏同步录音 `-latencyCompensationMs` 偏移补偿、一键环回延迟校准、1.2s 环境底噪采样与 A-B Punch-In 局部补录（含 `120ms` post-roll 精确采样裁剪）。
- **非破坏性降噪门与录音辅助**：
  - 干声轨始终保存 100% 原始 PCM；`NoiseGateProcessor` 通过 `applyNoiseGateToBuffer` 在回放与离线混音导出时非破坏性应用，支持事后随时调参或旁路。
  - **2 秒预录缓冲 (`Pre-record`)**：待机监听时在 WebAudio / Rust 后端均循环保留最近 2 秒干声，按下录音自动补回开头。
  - **3 秒试音定标 (`Gain Check`)**：测量最大吹奏峰值（`peakDbfs` / `rmsDbfs`），提示过载风险、电平偏低或健康状态。
  - **AB 循环多遍叠录 (`Loop Take Lanes`)**：`startLoopTakeRecording` 在 AB 区间内自动连续录制 `Take 1 / Take 2 / ...` 并静音旧 Take，配合多轨 Comping 合成最佳片段。
  - **实时录音波形与吹奏孔位轨迹 (`pitchTrack`)**：录音时在 `WaveformPanel` 下方实时渲染滚动波形条与削波告警；同时记录时间轴孔位/压音/音分包络并随 `.harpproj` 持久化，可在 `TrackListPanel` 精修抽屉中复盘。
  - **Cue 监听与防串音提示**：支持独立调节软件耳返 Cue 音量（`0% - 150%`），并在开启耳返录音时提示佩戴耳机防止声学串音。

## 6. 实时伴奏引擎（JamBandEngine）与 GS 混音空间架构（2026-12-16 更新，M35–M37）

- **纯数据风格与织体定义（[jamStyles.ts](../../src/core/jamStyles.ts)）**：
  - 共提供 **16 种伴奏风格**（含 `classic_folk` 分组 9 种经典/民谣/世界风格：`classical_piano_arp`、`baroque_canon`、`classical_march`、`viennese_waltz`、`acoustic_folk_finger`、`country_folk_strum`、`chinese_folk_guzheng`、`bossa_nova`、`folk_6_8_arpeggio`）。
  - 支持 `CompPlayMode`（`block` 柱式 / `arp_note` 分解 / `strum_down` 下扫 / `strum_up` 上扫）、`arpeggioSustain` 延音保持、`compB` 与 `sectionBStartBar` 触发的 A/B 段织体切换、`PadEvent`（Ch 3 弦乐/风琴铺底及 `enterAtBar` 晚进场），以及 `voiceLeadChordMidis()` 最小音程声部连接。
- **人工编曲库与智能生成（[songArrangements.ts](../../src/core/songArrangements.ts)、[songAccompaniment.ts](../../src/core/songAccompaniment.ts)）**：
  - 优先匹配 `CURATED_SONG_ARRANGEMENTS`（覆盖内置跟吹曲谱、36 首半音阶分级曲、6 首布鲁斯 Cross Harp 与 30 天课程核心曲目），按 `songKey` 自动移调并应用推荐 GM 音色与分轨音量（含无鼓点纯古典/原声编排）。
  - 未命中人工编曲时，根据旋律音阶特征、拍号（如 3/4 华尔兹、6/8、五声音阶古筝）与调性自动推断伴奏风格与和弦，并支持前端点击小节芯片覆盖单小节和弦（`barChordOverrides`）。
- **多通道调度与混音空间（[jamBandEngine.ts](../../src/audio/jamBandEngine.ts)、[soundFontService.ts](../../src/audio/soundFontService.ts)）**：
  - **GeneralUser GS 模式**：按 Ch 0（和弦键盘/吉他）、Ch 1（贝斯）、Ch 2（加花/点缀）、Ch 3（Pad 铺底）、Ch 9（GM 鼓组）独立调度，并在 `soundFontService` 缓存 CC7（通道音量）、CC10（声像 Pan）与 CC91（混响发送量），配合 4 小节尾奏加花与确定性人味微偏移提升自然度。
  - **Web Audio 合成器兜底**：无 GS 音色时自动切换多音色合成器（贝斯、伴奏弦/键、Woodblock/Shaker/Rimshot 打击乐），并为伴奏层接入 `ConvolverNode` 生成的房间脉冲响应混响（`createSynthRoomImpulse`）。
  - **跟吹舞台锁定联动**：暴露 `seekBar()` 与 `setLoopRange()`，与 [FollowAlongPanel.tsx](../../src/components/FollowAlongPanel.tsx) 的 A-B 循环、断点续吹及点击小节跳转保持同步。
