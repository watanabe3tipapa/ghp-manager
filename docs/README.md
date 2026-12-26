# ドキュメント

このページは実装プラン書を保管します。各ファイルは単体の静的 HTML で、ブラウザで直接開きます。

## ワークフロー図

- [最初の1種を作るワークフロー](ghp-gadget-template-workflow.html) — 雛形プロジェクトを1種作って検証するまでを図にします。

## 実装プラン

| ファイル | 対象 | 状態 |
| --- | --- | --- |
| [plans/web-template-manager.html](plans/web-template-manager.html) | GitHub Projects テンプレート管理 Web ツール（Astro + Cloudflare + KV） | このリポジトリが実装しました |
| [plans/editor-integration.html](plans/editor-integration.html) | 上記 Web ツール + Mercury Editor Desktop 統合（Tauri + React） | Web ツール部分は実装しました。エディタ統合には Part 2 で着手します |

`editor-integration.html` は `web-template-manager.html` の内容を含む上位版です。Web ツール単体の背景を確認する場合は前者を、全体構想を確認する場合は後者を参照してください。

## 実装との差分

開発者は現行実装を Cloudflare Pages Functions ではなく、Astro の `src/pages/api/*`（Cloudflare Workers）上に構築しました。経緯は [README](../README.md) を参照してください。
