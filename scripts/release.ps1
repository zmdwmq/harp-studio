param(
  [switch]$SkipChecks,
  [switch]$SkipBuild,
  [switch]$Upload,
  [string]$NotesFile = "",
  [string]$KeyPath = "$env:USERPROFILE\.tauri\harpstudio.key"
)

$ErrorActionPreference = "Stop"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $Root

$pkg = Get-Content "package.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$ver = $pkg.version
$tag = "v$ver"
$outDir = Join-Path $Root "release\$tag"
New-Item -ItemType Directory -Force $outDir | Out-Null

Write-Host "=== HarpStudio Release Pipeline ($tag) ===" -ForegroundColor Cyan

# Verify version alignment across manifests
$tauriConf = Get-Content "src-tauri\tauri.conf.json" -Raw -Encoding UTF8 | ConvertFrom-Json
if ($tauriConf.version -ne $ver) {
  throw "Version mismatch: package.json=$ver vs tauri.conf.json=$($tauriConf.version)"
}

if (-not $SkipChecks) {
  Write-Host "[1/5] Running typecheck, vitest, cargo test & clippy..." -ForegroundColor Yellow
  npm run typecheck
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  npm test
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  Push-Location "src-tauri"
  cargo test
  if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
  cargo clippy --all-targets -- -D warnings
  if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
  Pop-Location
}

if (-not $SkipBuild) {
  if (-not $env:TAURI_SIGNING_PRIVATE_KEY) {
    if (Test-Path $KeyPath) {
      $env:TAURI_SIGNING_PRIVATE_KEY = (Get-Content $KeyPath -Raw -Encoding UTF8).Trim()
      Write-Host "[2/5] Loaded updater signing key from $KeyPath" -ForegroundColor Green
    } else {
      throw "TAURI_SIGNING_PRIVATE_KEY not set and key file not found at $KeyPath"
    }
  }

  Write-Host "[2/5] Building signed NSIS installer (createUpdaterArtifacts=true)..." -ForegroundColor Yellow
  $updaterCfg = Join-Path $env:TEMP "harpstudio-updater-config.json"
  [System.IO.File]::WriteAllText($updaterCfg, '{"bundle":{"createUpdaterArtifacts":true}}', [System.Text.UTF8Encoding]::new($false))
  npx tauri build --config $updaterCfg
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

  Write-Host "[3/5] Building Portable ZIP..." -ForegroundColor Yellow
  npm run tauri:portable
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

$exe = Get-ChildItem "src-tauri\target\release\bundle\nsis\HarpStudio_${ver}_x64-setup.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
$sig = Get-ChildItem "src-tauri\target\release\bundle\nsis\HarpStudio_${ver}_x64-setup.exe.sig" -ErrorAction SilentlyContinue | Select-Object -First 1
$zip = Get-ChildItem "release\HarpStudio_${ver}_x64-portable.zip" -ErrorAction SilentlyContinue | Select-Object -First 1

if (-not $exe) { throw "Missing installer: HarpStudio_${ver}_x64-setup.exe" }
if (-not $sig) { throw "Missing updater signature: HarpStudio_${ver}_x64-setup.exe.sig" }
if (-not $zip) { throw "Missing portable zip: HarpStudio_${ver}_x64-portable.zip" }

Write-Host "[4/5] Staging artifacts, SHA256SUMS.txt, and latest.json into $outDir..." -ForegroundColor Yellow
Copy-Item $exe.FullName (Join-Path $outDir $exe.Name) -Force
Copy-Item $sig.FullName (Join-Path $outDir $sig.Name) -Force
Copy-Item $zip.FullName (Join-Path $outDir $zip.Name) -Force

$stagedExe = Join-Path $outDir $exe.Name
$stagedSig = Join-Path $outDir $sig.Name
$stagedZip = Join-Path $outDir $zip.Name

$sums = @()
foreach ($f in @((Get-Item $stagedExe), (Get-Item $stagedZip))) {
  $h = (Get-FileHash -Path $f.FullName -Algorithm SHA256).Hash.ToLower()
  $sums += "$h  $($f.Name)"
}
$sumsPath = Join-Path $outDir "SHA256SUMS.txt"
[System.IO.File]::WriteAllLines($sumsPath, $sums, [System.Text.UTF8Encoding]::new($false))

$sigText = (Get-Content $stagedSig -Raw -Encoding UTF8).Trim()
$manifest = [ordered]@{
  version   = $ver
  notes     = "HarpStudio $tag Windows Release"
  pub_date  = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
  platforms = @{
    "windows-x86_64" = @{
      signature = $sigText
      url       = "https://github.com/zmdwmq/harp-studio/releases/download/$tag/$($exe.Name)"
    }
  }
} | ConvertTo-Json -Depth 5
$latestPath = Join-Path $outDir "latest.json"
[System.IO.File]::WriteAllText($latestPath, $manifest, [System.Text.UTF8Encoding]::new($false))

Get-ChildItem $outDir | Select-Object Name, Length

if ($Upload) {
  Write-Host "[5/5] Publishing $tag to zmdwmq/harp-studio..." -ForegroundColor Yellow
  $assets = @($stagedExe, $stagedSig, $stagedZip, $sumsPath, $latestPath)
  foreach ($repo in @("zmdwmq/harp-studio")) {
    $exists = $false
    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    gh release view $tag -R $repo *> $null
    if ($LASTEXITCODE -eq 0) { $exists = $true }
    $ErrorActionPreference = $prevPref
    if ($exists) {
      gh release upload $tag @assets -R $repo --clobber
      if ($LASTEXITCODE -ne 0) { throw "Failed to upload assets to $repo" }
      gh release edit $tag -R $repo --latest
    } else {
      if ($NotesFile -and (Test-Path $NotesFile)) {
        gh release create $tag @assets -R $repo --title "HarpStudio $tag" --notes-file $NotesFile --latest
      } else {
        gh release create $tag @assets -R $repo --title "HarpStudio $tag" --notes "HarpStudio $tag Windows Release" --latest
      }
      if ($LASTEXITCODE -ne 0) { throw "Failed to create release on $repo" }
    }
  }
  Write-Host "Published $tag successfully!" -ForegroundColor Green
} else {
  Write-Host "[5/5] Dry run complete (pass -Upload to publish to GitHub Releases)." -ForegroundColor Cyan
}
