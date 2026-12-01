# ドキュメント

実装プラン書を保管しています。いずれも単体で開ける静的 HTML です（ブラウザで直接表示してください）。

## 実装プラン

| ファイル | 対象 | 状態 |
| --- | --- | --- |
| [plans/web-template-manager.html](plans/web-template-manager.html) | GitHub Projects テンプレート管理 Web ツール（Astro + Cloudflare + KV） | 本リポジトリで実装済み |
| [plans/editor-integration.html](plans/editor-integration.html) | 上記 Web ツール + Mercury Editor Desktop 統合（Tauri + React） | Web ツール部分は実装済み。エディタ統合は Part 2 として未着手 |

`editor-integration.html` は `web-template-manager.html` の内容を含む上位版です。Web ツール単体の背景を知りたい場合は前者を、全体構想を確認したい場合は後者を参照してください。

## 実装との差分

現行実装は Cloudflare Pages Functions ではなく、Astro の `src/pages/api/*`（Cloudflare Workers）上に構築しています。経緯は [README](../README.md) を参照してください。
