**中文** | [English](README.en.md) | [日本語](README.ja.md)

# HarpStudio · 口琴录音工坊

> 专为口琴玩家打造的现代练琴、伴奏移调与多轨录音工作站（Windows 原生 **Tauri 2 + Rust + WASAPI** / Web 版）。

- **直接下载（Windows 安装版 / 绿色解压版）**：不懂开发的用户可直接前往 [GitHub Releases](https://github.com/zmdwmq/harp-studio-releases/releases/latest) 下载 `HarpStudio_*_x64-setup.exe`（标准安装版，支持应用内签名自动更新）或 `HarpStudio_*_x64-portable.zip`（单文件解压即用绿色版，基于 Tauri 2 + WebView2 + Rust 后端）。
- **官方中文使用说明书（PDF）**：[docs/manual/HarpStudio_User_Manual_zh.pdf](docs/manual/HarpStudio_User_Manual_zh.pdf)（同步至 `v1.2.1`）。

> **Windows SmartScreen 首次运行提示**：当前个人开发版暂未购买商业代码签名证书。若 Windows 弹出「Windows 已保护你的电脑」，点击 **「更多信息」→「仍要运行」** 即可。你也可以用 PowerShell 核对 `SHA256SUMS.txt`：
> ```powershell
> Get-FileHash .\HarpStudio_*_x64-setup.exe -Algorithm SHA256
> ```

## 核心功能

- **Tauri 2 + Rust 原生后端与 WASAPI 引擎**：
  - 将 YIN 实时音高检测、STFT 频谱降噪、`-14 LUFS` 响度标准化及 **FLAC 无损压缩导出**迁入 Rust 后端计算。
  - 支持在「设备/偏好」中切换 **WebAudio 实时效果链** 或 **原生 WASAPI (`cpal`) 低延迟采集**。
- **16:9 宽屏双栏工作台**：固定顶部栏与底部状态栏，左右两栏等高独立滚动（左主舞台：伴奏波形、口琴孔位/音准、节拍器与练琴插件；右控制台：DSP 音色预设、录音导出与多轨机架）。
- **专业口琴录音与精修工具链**：
  - 支持 Count-In 预备拍、A-B Punch-In 局部补录、多轨叠录与 **15 步音轨编辑撤销/重做栈（`Ctrl+Z` / `Ctrl+Y`）**。
  - 支持波形拖拽框选、**选区试听**、**多轨精选拼合（Comping · 15ms Crossfade）**、**De-Clicker 消咔哒**、**智能压呼吸声（De-Breath）** 与 **动态防喷麦（De-Pop）**。
  - 支持无损 **WAV**、**FLAC**、320kbps **MP3** 与 **720p 动态简谱视频**导出，以及 `.harpproj` 工程保存/恢复。
- **口琴实时舞台与内置插件生态**：
  - 支持十孔布鲁斯（含 Low 调）、12/14/16 孔半音阶与 24 孔复音口琴映射、12 把位伴奏移调换算与调琴频率监测。
  - 内置 **16 种伴奏风格**（含内置/半音阶/布鲁斯曲库专属人工编曲、同小节 A/B 风格对比与小节和弦微调）、`GeneralUser GS` 真实采样音色、「动态简谱跟吹」（含 A4 孔位谱纸导出）、「半音阶 12 调基本功」「听音找孔」「**边录边记 · 复盘简谱轨**」等模块。

## 快速开始

```powershell
# 安装前端依赖
npm install

# 启动 Web 开发调试
npm run dev

# 启动 Windows Tauri 2 + Rust 开发窗口（需已安装 Rustup 与 MSVC BuildTools）
npm run tauri:dev

# 运行前端单元测试 & 类型检查
npm run typecheck
npm test

# 运行 Rust 后端测试与 Clippy 检查
cd src-tauri
cargo test
cargo clippy --all-targets -- -D warnings

# 打包 Windows NSIS 安装包 (输出至 src-tauri/target/release/bundle/nsis/)
npm run tauri:build

# 打包 Windows 单文件绿色解压版 .zip (输出至 release/)
npm run tauri:portable
```

## 数据安全、升级与已知限制

- **纯本地离线**：所有音频处理、音高识别、打卡成就与分享海报均在本地完成，不上传录音或个人数据。
- **免费版与 Pro 买断版**：基础免费版包含完整孔位/音高舞台、单轨录音、WAV/MP3 导出与入门 5 首跟吹；**Pro 一次性买断版（早鸟价 ¥68 / $9.9，零后端纯离线 Ed25519 一机一码）** 解锁全量曲库、自定义识谱、12 调半音阶、听音找孔、3 阶考级、Jam 乐队、伴奏移调变速、多轨 DSP 与 FLAC/视频导出。点击顶栏 `Free` 徽章复制请求码发送至 `support@harpstudio.app` 即可获取激活码或 `.hslic` 文件。
- **工程与数据位置**：练习记录与偏好存储在本地配置中（启动时自动执行 Schema 迁移与损坏键隔离备份）；工程文件默认保存至系统 `文档\HarpStudio` 目录。
- **蓝牙耳机提示**：蓝牙（A2DP/HFP）通常存在 120–250ms 固有延迟，开启实时耳返或录音时建议使用**有线耳机**或 **WASAPI 外接声卡**。
- **Web 预览限制**：`npm run dev` 仅用于浏览器 UI 预览；原生 WASAPI 采集、本地文件系统工程库与自动更新需通过 `npm run tauri:dev` 或 Windows 安装包运行。

## 参与插件开发

项目插件接口定义在 [src/core/pluginSystem.ts](src/core/pluginSystem.ts) 中的 `HarpStudioPlugin`，目前支持扩展：
- `presets`：自定义 DSP 音色预设
- `tunings`：自定义口琴调弦排列
- `themes`：自定义界面配色主题（`--hs-*` 变量）
- `tabs`：动态简谱曲谱
- `metronomePresets`：节拍器节奏型预设
- `actions`：快捷工具动作
- `onPitchDetected` / `onRecordingComplete`：实时音高与录音完成钩子

详细规范与最小代码模板请阅读 **[插件开发规范与指南](docs/PLUGIN_GUIDE.md)**。欢迎通过 Issue 或 Pull Request 提交你的插件与改进！

## 项目管理与文档（LLM-Wiki）

- 知识库入口：[wiki/index.md](wiki/index.md)
- 架构决策（含 Route B Windows 单端 Rust 重构）：[wiki/decisions/adr-003-windows-tauri-rust.md](wiki/decisions/adr-003-windows-tauri-rust.md)
- 变更日志：[wiki/log.md](wiki/log.md)
- 协同与维护规范：[AGENTS.md](AGENTS.md)
- 原始资料归档：[raw/](raw/)

## License & Third-Party Acknowledgments

- 代码许可：[MIT](LICENSE)
- 内置音色库：`GeneralUser GS v2.0.3`（S. Christian Collins，许可见 [public/soundfonts/LICENSE_GeneralUser_GS.txt](public/soundfonts/LICENSE_GeneralUser_GS.txt)）
