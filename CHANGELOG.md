# 変更履歴

このファイルは ghp-manager の変更履歴を記録します。バージョンは GitHub のタグとリリースで管理します。

## [0.0.9] - 2026-12-26

初回のタグ付きリリースとして、現在の実装一式を登録しました。

### 追加

- GitHub OAuth ログインと Cloudflare KV によるセッション管理を追加しました。
- テンプレートの登録・一覧表示・編集・削除を追加しました。
- `copyProjectV2` による雛形プロジェクトの複製を追加しました。
- `mercury-projects-template/v1` JSON の書き出しと読み込みを追加しました。ユーザーは Mercury Editor Desktop と台帳を相互に移行します。
- ログイン不要のデモモード（`/demo`）を追加しました。
- 実装プラン書を `docs/plans/` に保管しました。

### 変更

- 本番環境を Cloudflare Workers へデプロイし、`DEMO_MODE` を有効化しました。
- GraphQL プロキシを `CopyProject` Mutation のみに限定し、引数を検証しました。
- プロジェクト一覧にページネーションと上限警告を追加しました。

### ドキュメント

- README と `docs/README.md` を能動態スタイルで書き直しました。
