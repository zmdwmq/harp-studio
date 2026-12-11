param(
  [string]$OutputPdf = (Join-Path $PSScriptRoot "HarpStudio_User_Manual_zh.pdf")
)

$ErrorActionPreference = "Stop"

$pyScript = Join-Path $PSScriptRoot "generate_pdf.py"
if (-not (Test-Path $pyScript)) {
  throw "找不到生成脚本: $pyScript"
}

Write-Host "正在生成官方中文使用手册 PDF..."
python $pyScript
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $OutputPdf)) {
  throw "PDF 导出失败 (exit=$LASTEXITCODE)"
}

Write-Host "导出完成: $OutputPdf"
