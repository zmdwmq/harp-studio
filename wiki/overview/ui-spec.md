# UI 设计规格与用户偏好 (UI Spec)

> 基于 2026-11-26 初始定调，并结合 `v0.43–v0.45` 桌面端 DAW 重塑与移动端 20:9 全面屏适配持续演进。

## 1. 视觉风格与主题体系
- **玻璃态暗色专业工作站（默认）**：深邃背景（`#080b11` / `#101520`）、微高光玻璃描边（`rgba(255,255,255,0.08)`）+ 霓虹荧光点缀（吹气蓝 `#38bdf8`、吸气琥珀橙 `#fb923c`、半音阶推杆青 `#2dd4bf`、录音红 `#f43f5e`、准音绿 `#34d399`）。
- **多主题深层适配**：完整支持「跟随系统 / 暗色 / 亮色（高对比度日光工作台）/ 复古（暖胡桃木电子管风）」及插件扩展主题；Electron Windows `titleBarOverlay` 随主题实时切换配色。

## 2. 默认硬件工作流适配
- **默认硬件**：桌面声卡 + 麦克风（如 **Yamaha AG06mk2**，声卡自带零延迟硬件监听）。
- **默认策略**：软件耳返（Software Monitor）**默认关闭**，防止与声卡硬件监听叠加产生回声/相位抵消；保留一键开关供普通 USB 麦用户按需开启。

## 3. 桌面端一体化工作台布局
1. **沉浸式顶部栏 (`HeaderBar`)**：Windows `titleBarOverlay` / macOS `hiddenInset` 原生融合；居中「口琴配置胶囊」与右侧「设备与偏好」弹出面板。
2. **上方区 (`WaveformPanel`)**：Canvas 连续对称包络波形、段落标签轨（Label Track）、硬件走带机架舱（播放/AB 循环/点击复位的高精度移调与变速）及全局音频拖入遮罩。
3. **中间区 (`HarmonicaVisualizer`)**：紧凑孔位卡片网格（支持呼吸光效、点击琴孔试听音高）、把位音阶高亮与发光实时音高轨迹图。
4. **扩展工作台选项卡 (`FollowAlongPanel` / `ChromaticMasteryPanel` / `EarTrainingPanel` / `TrackListPanel`)**：按需切换或平铺；多轨采用两段式 DAW 通道条，右侧/底部配备浮动玻璃胶囊 Toast 通知与分组硬件 DSP 机架。

## 4. 移动端 20:9 全面屏规范 (`MobileLayout`)
- **安全区适配**：`viewport-fit=cover` + `env(safe-area-inset-top/bottom)` 避开挖孔与手势条。
- **单手拇指热区**：在「舞台」与「录音」页底部 4-Tab Dock 上方提供悬浮快捷控制条（播放 / 一键录音 / 节拍器），配合圆角 Bottom Sheet 抽屉与移动端浮动 Toast。
