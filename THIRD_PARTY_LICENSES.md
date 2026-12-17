# Third-Party Licenses and Attributions

HarpStudio incorporates and redistributes the following third-party open-source software, AI runtime assets, and SoundFont libraries. We gratefully acknowledge their authors and maintainers.

---

## 1. Audio & SoundFont Assets

### GeneralUser GS SoundFont (`GeneralUser_GS.sf2`)
- **Author**: S. Christian Collins
- **Website**: https://schristiancollins.com/generaluser.php
- **License**: GeneralUser GS License v2.0 (permissive redistribution for free or commercial software with attribution)
- **Notice**: GeneralUser GS is copyright © S. Christian Collins. Redistribution in software packages is permitted provided proper credit is given and the original license terms are respected.

---

## 2. Frontend, Audio DSP & AI Runtime Dependencies (npm)

| Package | License | Purpose |
| :--- | :--- | :--- |
| `react`, `react-dom` | MIT | UI rendering |
| `lucide-react` | ISC | UI vector icons |
| `spessasynth_lib`, `spessasynth_core` | Apache-2.0 | SoundFont (SF2) real-time & offline MIDI synthesis |
| `onnxruntime-web` | MIT | On-demand client-side Jianpu OCR (YOLO) inference |
| `@breezystack/lamejs` | LGPL-3.0 | Client-side MP3 audio encoding |
| `@tauri-apps/api`, `@tauri-apps/plugin-process`, `@tauri-apps/plugin-updater` | MIT / Apache-2.0 | Desktop IPC, process lifecycle, and auto-updater |
| `vite`, `tailwindcss`, `typescript` (build-time) | MIT / Apache-2.0 | Build & bundling toolchain |

---

## 3. Native Desktop & DSP Dependencies (Rust / Cargo)

| Crate | License | Purpose |
| :--- | :--- | :--- |
| `tauri`, `tauri-plugin-dialog`, `tauri-plugin-process`, `tauri-plugin-updater` | MIT / Apache-2.0 | Windows desktop shell, native file dialogs, and signed updates |
| `cpal` | Apache-2.0 | Low-latency Windows WASAPI audio capture and monitoring |
| `flacenc` | MIT / Apache-2.0 | Native lossless FLAC audio encoding |
| `ed25519-dalek`, `rand_core` | BSD-3-Clause / MIT / Apache-2.0 | Offline license signature verification |
| `aes-gcm`, `sha2`, `base64` | MIT / Apache-2.0 | Encrypted vault & integrity hashing |
| `serde`, `serde_json` | MIT / Apache-2.0 | Structured IPC & project serialization |
| `windows` | MIT / Apache-2.0 | Windows WinRT / Win32 Media OCR & system APIs |

---

## 4. License Texts Summary

- **MIT / ISC / BSD-3-Clause / Apache-2.0**: Full license texts are available in the respective upstream repositories and `node_modules` / Cargo registry metadata.
- **LGPL-3.0 (`@breezystack/lamejs`)**: Users may replace or relink the MP3 encoder module in accordance with LGPL-3.0 terms; HarpStudio's own application source code is licensed under [LICENSE](./LICENSE).
