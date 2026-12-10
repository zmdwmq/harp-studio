# 口琴专属 DSP 预设参数设计

为降低新手门槛，软件内置 4 套开箱即用的声学预设（参数可在高级面板微调）：

## 1. `干声无损 (Pure Dry)`
- **适用场景**：练琴校准、录干声素材送入其他 DAW 后期。
- **效果链**：仅保留可选的 60Hz 超低频防喷高通 + -0.3dBFS 安全限幅器，不做音色染色。

## 2. `清亮独奏 (Bright Folk / Tremolo)`
- **适用场景**：流行歌曲翻奏、民谣十孔独奏、**24 孔复音口琴**独奏。
- **参数基线**：
  - 高通：85Hz
  - EQ：250Hz 轻微衰减 -2dB（去浑浊），4kHz 轻微衰减 -1.5dB（去刺耳），8kHz 空气感提升 +2dB（保留复音双簧片清甜泛音）
  - 压缩：Threshold -18dB, Ratio 3:1, Attack 10ms, Release 120ms
  - 混响：木质棚录声学 IR（`warm_studio`），Wet 18%，Decay 1.4s

## 3. `温暖半音阶 (Warm Chromatic)`
- **适用场景**：半音阶口琴抒情曲、爵士、古典。
- **参数基线**：
  - 高通：75Hz
  - EQ：400Hz 温暖度 +1.5dB，6kHz 以上平滑滚降 -2dB（模拟丝带麦质感）
  - 压缩：Threshold -20dB, Ratio 3.5:1（保护大动态弱奏细节）
  - 混响：大音乐厅声学 IR（`concert_hall`），Wet 24%，Decay 1.8s

## 4. `芝加哥布鲁斯 (Chicago Blues Tube)`
- **适用场景**：模拟“子弹头麦克风 + 电子管吉他音箱”的粗粝过载音色。
- **参数基线**：
  - 高通：120Hz，低通：4.5kHz（收窄频宽，模拟复古动圈麦与吉他喇叭频响）
  - 中频峰：800Hz–1.2kHz 提升 +5dB
  - 过载：非对称电子管软削波（Soft-clipping WaveShaper）
  - 效果：短延迟 Slapback Delay（95ms, 反馈 15%）+ 电子管音箱箱体声学 IR（`vintage_amp_cab`）

## 5. 声学空间卷积 IR 与自定义 `.wav` IR（M9 批 3）
- 除了经典的 `plate` / `hall` / `spring` 算法脉冲，内置基于早期反射与箱体模态建模的 4 套声学 IR（[reverbIrLibrary.ts](../../src/core/reverbIrLibrary.ts)）：
  - `warm_studio`（木质录音棚：6–38ms 非对称早期反射 + 高低频双段阻尼）
  - `concert_hall`（大音乐厅：18–75ms 宽声场早期反射 + 平滑预包络）
  - `intimate_club`（爵士小酒馆：5–26ms 紧凑暖声反射）
  - `vintage_amp_cab`（电子管音箱箱体：180Hz/880Hz/2.3kHz 纸盆谐振 + 短弹簧余韵）
- 支持导入用户本地 `.wav` 脉冲响应（自动裁剪至 ≤6s、RMS 归一化防音量突变，并轻量持久化至 `localStorage`）。

## 6. 伴奏「口琴中频让位」(Harp Pocket)
- 通过 [mixPocket.ts](../../src/core/mixPocket.ts) 提供 `关闭 / 柔和贴合 (-2.5dB) / 独奏突出 (-4.5dB)` 三档侧链动态让位：
  - 基于可听口琴轨平滑包络（Attack 15ms / Release 180ms）对伴奏 `2.15kHz (Q=0.85)` 口琴核心泛音带动态让位，完整保留底鼓/贝斯低频与空气感高频，试听混音与全格式导出保持一致。
