# HarpStudio 中文使用手册（按需生成）

本目录存放《HarpStudio 使用手册》的排版源码与 PDF 导出脚本。

> **说明**：手册不会在测试、构建或发版流水线中自动生成，仅在需要时手动触发导出。

## 目录结构

- `manual.html`：A4 打印排版源码（含 `@media print` 分页、目录、章节排版与快捷键附录）。
- `assets/`：可选界面截图目录（`01-workspace.png`、`02-follow-along.png`、`03-jam-band.png`、`04-tracker-poster.png`、`05-recording-export.png`、`06-project-hub.png`）。若截图不存在，页面会自动隐藏对应占位图框，保证纯文版同样可直接导出。
- `generate-pdf.ps1`：调用本机 Edge / Chrome Headless 将 `manual.html` 导出为 `HarpStudio_User_Manual_zh.pdf`。

## 手动生成 PDF

```powershell
cd f:\google\harp-studio
powershell -ExecutionPolicy Bypass -File .\docs\manual\generate-pdf.ps1
```

输出文件：`docs/manual/HarpStudio_User_Manual_zh.pdf`
