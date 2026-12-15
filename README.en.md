[中文](README.md) | **English** | [日本語](README.ja.md)

# HarpStudio

> A modern harmonica practice, backing-track transposing, and multi-track recording workstation (Windows **Tauri 2 + Rust + WASAPI** / Web).

- **Download (Windows Installer / Portable ZIP)**: Get `HarpStudio_*_x64-setup.exe` (standard NSIS installer) or `HarpStudio_*_x64-portable.zip` (extract-and-run) from [GitHub Releases](https://github.com/zmdwmq/harp-studio-releases/releases/latest).

## Features

- **Anti-Clipping & Harmonica DSP Presets**: Built-in compressor/limiter, reverb, and one-click presets including Bright Folk, Warm Chromatic, and Chicago Blues tube overdrive.
- **Collapsible Pitch & Hole Visualizer**: Real-time pitch detection with hole mapping for 10-hole diatonic (all 12 keys), 12/14/16-hole chromatic (including C6 tuning & slide indicators), and 24-hole tremolo harmonicas. Supports Jianpu (numbered notation) / note-name toggle and Standard / Harmonica (-8va) octave display.
- **Backing Track Practice Tools**: Import backing tracks, transpose pitch (semitone shift), adjust playback tempo independently, and practice with A-B looping.
- **Collapsible Multi-Track Recorder**: Multi-track overdubbing with per-track volume/pan controls and WAV/MP3 export.
- **Plugin Architecture**: Extensible via `HarpStudioPlugin` ([src/core/pluginSystem.ts](src/core/pluginSystem.ts)) for custom DSP presets, tunings, UI themes (`PluginTheme`), quick actions, and pitch/recording hooks.
- **Free vs Pro Offline License**: The Free edition includes the full hole/pitch stage, single-track recording, WAV/MP3 export, and 5 starter follow-along songs. **HarpStudio Pro ($9.9 early-bird one-time purchase, zero-backend Ed25519 offline license)** unlocks the full song library, custom score import/OCR, 12-key chromatic mastery, ear training, 3-tier rank exams, Jam band, pitch/tempo shift, multi-track DSP, and FLAC/video export. Click the top `Free` badge to copy your request code and email `support@harpstudio.app` to obtain your `.hslic` key.

## Quick Start

```bash
# Install dependencies
npm install

# Start Web dev server
npm run dev

# Start Electron desktop dev environment
npm run electron:dev

# Run unit tests
npm test

# Build for production
npm run build

# Package Windows portable (.exe)
npm run dist:win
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

## License

[MIT](LICENSE)
