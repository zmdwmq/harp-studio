[中文](README.md) | **English** | [日本語](README.ja.md)

# HarpStudio

> A modern harmonica practice, backing-track transposing, and multi-track recording workstation (Windows **Tauri 2 + Rust + WASAPI** / Web).

- **Download (Windows Installer / Portable ZIP)**: Get `HarpStudio_*_x64-setup.exe` (standard NSIS installer with signed in-app auto-update) or `HarpStudio_*_x64-portable.zip` (extract-and-run) from [GitHub Releases](https://github.com/zmdwmq/harp-studio-releases/releases/latest).
- **Official Chinese User Manual (PDF)**: [docs/manual/HarpStudio_User_Manual_zh.pdf](docs/manual/HarpStudio_User_Manual_zh.pdf) (synced to `v1.2.1`).

## Features

- **Anti-Clipping & Harmonica DSP Presets**: Built-in compressor/limiter, reverb, and one-click presets including Bright Folk, Warm Chromatic, and Chicago Blues tube overdrive.
- **Collapsible Pitch & Hole Visualizer**: Real-time pitch detection with hole mapping for 10-hole diatonic (all 12 keys + Low keys), 12/14/16-hole chromatic (including C6 tuning & slide indicators), and 24-hole tremolo harmonicas. Supports Jianpu / note-name toggle, 16-style Jam accompaniment (with curated song arrangements, same-bar A/B style audition, and per-bar chord editing), `GeneralUser GS` SoundFont playback, and A4 tab sheet export.
- **Backing Track Practice Tools**: Import backing tracks, transpose pitch (semitone shift), adjust playback tempo independently, and practice with A-B looping.
- **Collapsible Multi-Track Recorder**: Multi-track overdubbing with per-track volume/pan controls and WAV/MP3 export.
- **Plugin Architecture**: Extensible via `HarpStudioPlugin` ([src/core/pluginSystem.ts](src/core/pluginSystem.ts)) for custom DSP presets, tunings, UI themes (`PluginTheme`), quick actions, and pitch/recording hooks.
- **Free vs Pro Offline License**: The Free edition includes the full hole/pitch stage, single-track recording, WAV/MP3 export, and 5 starter follow-along songs. **HarpStudio Pro ($9.9 early-bird one-time purchase, zero-backend Ed25519 offline license)** unlocks the full song library, custom score import/OCR, 12-key chromatic mastery, ear training, 3-tier rank exams, Jam band, pitch/tempo shift, multi-track DSP, and FLAC/video export. Click the top `Free` badge to copy your request code and email `support@harpstudio.app` to obtain your `.hslic` key.

## Quick Start

```powershell
# Install dependencies
npm install

# Start Web dev server
npm run dev

# Start Windows Tauri 2 + Rust dev window
npm run tauri:dev

# Run frontend & Rust checks
npm run typecheck
npm test
cd src-tauri; cargo test; cargo clippy --all-targets -- -D warnings

# Build signed Windows installer, portable ZIP & updater latest.json
powershell -ExecutionPolicy Bypass -File scripts/release.ps1
```

## Contributing & Plugin Development

The plugin interface `HarpStudioPlugin` is defined in [src/core/pluginSystem.ts](src/core/pluginSystem.ts) and supports:
- `presets`: Custom DSP tone presets
- `tunings`: Custom harmonica tuning layouts (defined in C, auto-transposed per key)
- `themes`: Custom UI color themes (`--hs-*` CSS variables)
- `actions`: Quick toolbar/panel actions
- `onPitchDetected` / `onRecordingComplete`: Real-time pitch & recording lifecycle hooks

See **[Plugin Development Guide](docs/PLUGIN_GUIDE.md)** for conventions, templates, and PR checklist. Issues and Pull Requests are welcome!

## Documentation (LLM-Wiki)

- Knowledge Base Index: [wiki/index.md](wiki/index.md)
- Changelog: [wiki/log.md](wiki/log.md)
- Maintenance Guidelines: [AGENTS.md](AGENTS.md)
- Raw Archive: [raw/](raw/)

## License & Third-Party Acknowledgments

- Code License: [MIT](LICENSE)
- Bundled SoundFont: `GeneralUser GS v2.0.3` by S. Christian Collins ([public/soundfonts/LICENSE_GeneralUser_GS.txt](public/soundfonts/LICENSE_GeneralUser_GS.txt))
