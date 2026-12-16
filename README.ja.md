[中文](README.md) | [English](README.en.md) | **日本語**

# HarpStudio · ハーモニカ録音スタジオ

> ハーモニカ奏者のために設計された、練習・伴奏トランスポーズ・マルチトラック録音ワークステーション（Windows ネイティブ **Tauri 2 + Rust + WASAPI** / Web 版）。

- **Windows 版ダウンロード（インストーラー / 解凍即実行 ZIP）**: [GitHub Releases](https://github.com/zmdwmq/harp-studio-releases/releases/latest) から `HarpStudio_*_x64-setup.exe`（署名付き自動更新対応インストーラー）または `HarpStudio_*_x64-portable.zip`（ポータブル版）を入手できます。
- **公式ユーザーマニュアル（中国語 PDF）**: [docs/manual/HarpStudio_User_Manual_zh.pdf](docs/manual/HarpStudio_User_Manual_zh.pdf)（`v1.2.1` 対応）。

## 主な機能

- **音割れ防止 & ハーモニカ専用 DSP プリセット**: コンプレッサー/リミッター、リバーブに加え、フォーク、クロマチック、ブルース（真空管オーバードライブ）などのワンクリック音色プリセットを搭載。
- **折りたたみ可能なリアルタイム音程・ホール表示**: 10 ホールズ・ブルースハープ（全 12 キー + Low 調）、12/14/16 穴クロマチック（C6 配列・スライド表示対応）、24 穴複音ハーモニカに対応。16 種類のジャム伴奏スタイル（専用アレンジ、同小節 A/B スタイル比較、小節コード編集）、`GeneralUser GS` リアル音源、A4 孔位譜面エクスポートをサポート。
- **伴奏練習ツール**: 伴奏ファイルの読み込み、キー変更（トランスポーズ）、テンポ変更（音程維持）、A-B リピート練習に対応。
- **折りたたみ可能なマルチトラック録音**: マルチトラックのオーバーダビング、トラックごとの音量・パン調整、WAV / MP3 書き出しに対応。
- **プラグイン拡張アーキテクチャ**: [src/core/pluginSystem.ts](src/core/pluginSystem.ts) の `HarpStudioPlugin` により、DSP 音色プリセット、カスタム配列（チューニング）、UI テーマ（`PluginTheme`）、クイックアクション、音程検出/録音完了フックを拡張可能。
- **無料版と Pro 買い切りオフライン認証**: 無料版ではホールステージ、単一トラック録音、WAV/MP3 書き出し、入門 5 曲が利用可能です。**HarpStudio Pro（買い切り ¥1,500 / $9.9・完全オフライン Ed25519 認証）** で全曲ライブラリ、楽譜インポート、12 調マスター、聴音訓練、3 段階検定、ジャム伴奏、移調・変速、マルチトラック DSP、FLAC/動画出力が解放されます。上部の `Free` バッジからリクエストコードをコピーし `support@harpstudio.app` へご連絡ください。

## クイックスタート

```powershell
# 依存パッケージのインストール
npm install

# Web 開発サーバー起動
npm run dev

# Windows Tauri 2 + Rust デスクトップ開発起動
npm run tauri:dev

# フロントエンド & Rust 検証
npm run typecheck
npm test
cd src-tauri; cargo test; cargo clippy --all-targets -- -D warnings

# 署名付き Windows インストーラー・ポータブル版・latest.json 生成
powershell -ExecutionPolicy Bypass -File scripts/release.ps1
```

## プラグイン開発への参加

プラグインインターフェース `HarpStudioPlugin` は [src/core/pluginSystem.ts](src/core/pluginSystem.ts) に定義されており、以下を拡張できます：
- `presets`: カスタム DSP 音色プリセット
- `tunings`: カスタム配列（C 調基準で定義し、キーに応じて自動移調）
- `themes`: カスタム UI テーマ（`--hs-*` CSS 変数）
- `actions`: クイックアクションボタン
- `onPitchDetected` / `onRecordingComplete`: リアルタイム音程検出・録音完了フック

規約・最小テンプレート・PR チェックリストは **[プラグイン開発ガイド](docs/PLUGIN_GUIDE.md)** をご覧ください。Issue や Pull Request を歓迎します！

## ドキュメント（LLM-Wiki）

- ナレッジベース入口: [wiki/index.md](wiki/index.md)
- 変更履歴: [wiki/log.md](wiki/log.md)
- 開発・運用ガイドライン: [AGENTS.md](AGENTS.md)
- 生データアーカイブ: [raw/](raw/)

## ライセンス & サードパーティ謝辞

- コードライセンス: [MIT](LICENSE)
- 同梱 SoundFont: `GeneralUser GS v2.0.3` by S. Christian Collins ([public/soundfonts/LICENSE_GeneralUser_GS.txt](public/soundfonts/LICENSE_GeneralUser_GS.txt))
