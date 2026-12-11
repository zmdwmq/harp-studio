# AGENTS.md — HarpStudio LLM-Wiki 维护与开发规范

本文件定义了 AI 助手与开发者在本项目中维护 **LLM-Wiki** 的标准操作流程（Schema）。

## 1. 三层架构原则

1. **`raw/`（原始资料层 — 只读）**：存放初始需求、设备说明书笔记、用户反馈、参考文章摘录。**不要直接修改历史原始记录**，新资料以追加新文件方式放入。
2. **`wiki/`（编译型知识层 — 核心维护区）**：由 AI 根据 `raw/` 和代码演进编译、提炼、交叉链接而成的结构化 Markdown 文档。
   - `wiki/index.md`：全局导航与页面摘要，每次新增/删除 wiki 页面必须同步更新。
   - `wiki/log.md`：只增不减（Append-only）的时序日志，格式 `## [YYYY-MM-DD] <类型> | <简述>`。
3. **代码层（待建 `src/` / `app/`）**：实际源码。每次完成一个 Milestone 或重大架构变更后，必须反向更新 `wiki/` 中对应的架构与决策文档。

## 2. Wiki 编写与更新规范

- **交叉链接**：文档间使用相对路径 Markdown 链接（如 `[audio-engine.md](../architecture/audio-engine.md)`），避免孤岛页面。
- **决策留痕**：凡涉及技术选型、DSP 算法替换、文件格式变更，必须在 `wiki/decisions/` 下新增 `adr-XXX-<topic>.md`。
- **事实核查**：`wiki/` 中记录的依赖版本、API 能力、测试结果必须与当前代码和本地环境一致，禁止臆测未验证的功能。
- **定期 Lint**：阶段性检查 `wiki/index.md` 是否存在断链、过时描述或未归档的新模块。
- **回复规范**：每次完成功能开发或代码修改后，必须在回复末尾附上可直接复制的启动命令（`cd f:\google\harp-studio` 与 `npm run tauri:dev` / `npm run dev`）。
- **版本迭代与 GitHub 同步规范**：
  - **Windows 单端聚焦**：除非用户特殊说明，**不再同步 `harp-studio-mac`（macOS）与 `harp-studio-android`（Android）版本至 GitHub**，二者保持冻结于 `v0.45`。仅维护并推送 Windows 仓库（`harp-studio`）。
  - 主程序功能迭代或修复后，将 `src/core/version.ts`（`APP_VERSION`）、`package.json`、`src-tauri/Cargo.toml` 与 `src-tauri/tauri.conf.json` 同步递增（如 `v0.45 → v0.46`）。
  - **Windows 安装包与便携版构建**：推送 `v*` 标签后，GitHub Actions（`.github/workflows/win-release.yml`）会自动构建 NSIS 安装包与便携 ZIP 并附加到对应 Release；仅当需要立即使用本地安装包或不想等待 CI（约 20 分钟）时，再在本地按需执行 `npm run tauri:build` 与 `npm run tauri:portable`。
  - **GitHub Release 更新说明铁律**：每次发版推送 `v*` 标签后，必须**立即**通过 `gh release create` / `gh release edit vX.Y.Z --title "HarpStudio vX.Y.Z — <主题>" --notes-file ...` 在主仓 `zmdwmq/harp-studio` 写入完整结构化中文更新说明（含主要更新、修复项、安装/自动更新及 SmartScreen 校验说明），以便 `.github/workflows/win-release.yml` 在打包完成后自动将标题与中文更新说明同步至公开分发仓 `zmdwmq/harp-studio-releases`（通过 `body_path: release/RELEASE_NOTES.md`）；若公开仓 Release 已先创建但正文为空，必须用 `gh release edit vX.Y.Z --repo zmdwmq/harp-studio-releases` 同步补齐，严禁留空或仅保留英文自动 commit 列表。
  - **插件更新例外**：若本次迭代**仅更新内置插件功能**（如 `src/core/pluginSystem.ts` 中的内置插件包或插件自身能力），**只更新对应内置插件的 `version` 字段**，不递增主程序版本号。

## 3. UI 布局与组件开发铁律

- **横向卡片组固定槽位对齐**：凡是横向排列的卡片流（如音符流、和弦流、12 调矩阵、复盘音符卡片），**严禁因条件徽标（如 `Slide`、升降号、和弦名、状态角标）の有無导致相邻卡片内部上下错位**。所有条件徽标必须放在**固定高度占位槽**（如 `h-3.5`）或 `absolute` 定位角标中，并配合 `flex-1 justify-between` 锁定中间主文字与底部副标签的水平基线。
- **修改卡片流后的自检**：改动任何音符/矩阵卡片样式后，必须在脑中或实际构建中核对“有徽标卡片”与“无徽标卡片”并排时的垂直基线是否完全一致。
