# ghp-manager

**雛形を、決めておく。必要なとき、そのまま複製。**

**バージョン:** v0.0.9（変更履歴は [CHANGELOG.md](CHANGELOG.md) を参照してください）

このツールは GitHub Projects v2 のテンプレートを「登録・一覧・複製」する個人用 Web ツールです。ツールは Astro + React で画面を実装し、Cloudflare Workers（静的アセット + KV）へデプロイします。

このツールは GitHub の `copyProjectV2` GraphQL Mutation を使います。GitHub は複製時に **Views・カスタムフィールド・Draft Issue** をまとめて再現します。一方で GitHub は既存の Issue / Pull Request を複製しません。この挙動はテンプレート用途に合います。

## 特徴

- **雛形プロジェクト複製型** — GitHub は個人所有プロジェクトに `markProjectV2AsTemplate` を提供しないため、このツールはアプリ側で雛形を管理します。
- **OAuth ログイン** — 要求スコープは `read:user` と `project` のみです。このツールはアクセストークンをサーバー側の KV に保存し、ブラウザには HttpOnly Cookie のセッション ID だけを渡します。
- **GraphQL プロキシ** — ブラウザから GitHub へ直接アクセスせず、`/api/graphql` が `CopyProject` Mutation だけを中継し、引数も検証します。
- **Cloudflare KV** — セッションとテンプレート台帳を 1 つの KV ネームスペースに保存します。
- **台帳の編集と移行** — このツールは名前・説明の編集と `mercury-projects-template/v1` JSON の書き出し・読み込みに対応します。ユーザーは Mercury Editor Desktop と台帳を相互に移行します。

## 技術スタック

| 層 | 技術 |
| --- | --- |
| フロントエンド | Astro 7 + React 19 |
| 実行環境 | Cloudflare Workers（`@astrojs/cloudflare`） |
| データ | Cloudflare KV（`TEMPLATES` バインディング） |
| 認証 | GitHub OAuth App |
| 外部 API | GitHub GraphQL API（`copyProjectV2`） |

> 実装プランは Cloudflare Pages と `functions/` 配下の Pages Functions を想定しました。しかし現行の `@astrojs/cloudflare` v14 は Pages をサポートせず、Workers へ統合しました。そのため開発者は API を Astro の `src/pages/api/*` に実装しました。この実装は、機能とデータ構造でプランを踏襲します。

## セットアップ

### 1. 依存関係

```bash
npm install
```

### 2. GitHub OAuth App を作成

[GitHub の Developer settings](https://github.com/settings/developers) で **New OAuth App** を作成します。

| 項目 | ローカル開発 | 本番 |
| --- | --- | --- |
| Homepage URL | `http://localhost:4321` | デプロイ後に表示される Worker の URL |
| Authorization callback URL | `http://localhost:4321/api/callback` | `https://<your-worker>/api/callback` |

発行された **Client ID** と **Client secret** を控えてください。

### 3. 環境変数

```bash
cp .dev.vars.example .dev.vars
```

`.dev.vars` を編集してください。

```dotenv
GITHUB_CLIENT_ID=your_client_id
GITHUB_CLIENT_SECRET=your_client_secret
```

### 4. 開発サーバー

```bash
npm run dev
```

`http://localhost:4321` を開き、「GitHub でログイン」から接続してください。Wrangler は初回起動時にローカル KV を `.wrangler/state` に自動で作成します。

## デプロイ

```bash
npx wrangler login
npx wrangler secret put GITHUB_CLIENT_ID
npx wrangler secret put GITHUB_CLIENT_SECRET
npm run deploy
```

- 初回デプロイ時に `wrangler.jsonc` の `kv_namespaces` に ID が無い場合、Wrangler は KV ネームスペースを **自動プロビジョニング** し、ID を設定ファイルへ書き戻します。
- デプロイ後に表示される Worker の URL を、OAuth App の Homepage URL と Authorization callback URL に設定してください。
- カスタムドメインを使う場合は、そのオリジンで OAuth App を再設定してください。

## 使い方

1. GitHub で「完璧な雛形」となる Projects v2 を 1 つ作ります。
2. `/templates/new` でプロジェクトを選び、テンプレート名と説明を入力して登録します。
3. `/` の一覧から「複製する」を選び、新しいプロジェクト名を入力します。
4. 完了後に表示されるリンクから、生成されたプロジェクトを開きます。

一覧の「編集」からテンプレート名と説明を変更します。不要になったテンプレートは「一覧から削除」で台帳から外します。このツールは GitHub 上のプロジェクトを削除しません。

「JSON を書き出す」ボタンは全テンプレートを `mercury-projects-template/v1` 形式のファイルとしてダウンロードします。「JSON を読み込む」ボタンはファイルを追加します。インポート処理は既存の台帳にマージし、ID またはプロジェクト ID が一致するレコードをスキップします。

## デモモード

`DEMO_MODE=true` を有効にすると、ツールは GitHub ログインなしで `/demo` にサンプルテンプレートを表示します。

- デモはサンプルデータをブラウザ内のメモリだけに置き、Cloudflare KV や GitHub API にアクセスしません。
- デモは複製・編集・削除・JSON 入出力を画面内でシミュレートします（実データは変更しません）。
- ローカル開発では `.dev.vars` に `DEMO_MODE=true` を設定します（`.dev.vars.example` に含めています）。本番で有効にする場合は `wrangler.jsonc` に `"vars": { "DEMO_MODE": "true" }` を追加し、デプロイしてください。
- `DEMO_MODE` が無効な場合、ツールは `/demo` を `/` へリダイレクトします。

## API

| エンドポイント | メソッド | 内容 |
| --- | --- | --- |
| `/api/auth` | GET | GitHub OAuth を開始（`?next=` で戻り先を指定） |
| `/api/callback` | GET | 認可コードをトークンへ交換し、セッションを発行 |
| `/api/logout` | POST | セッションを削除 |
| `/api/graphql` | POST | 認証済み GraphQL プロキシ |
| `/api/templates` | GET | テンプレート一覧 |
| `/api/templates` | POST | プロジェクトをテンプレートとして登録 |
| `/api/templates?id=...` | PATCH | テンプレートの名前・説明を更新 |
| `/api/templates?id=...` | DELETE | テンプレートを台帳から削除 |
| `/api/templates/export` | GET | 全テンプレートを v1 JSON で書き出し |
| `/api/templates/import` | POST | v1 JSON を台帳にマージ |

## データ構造

KV キーは 3 種類です。

```text
session:<session id>                -> { id, token, viewer, createdAt }   (TTL 14 日)
templates:<user id>:<template id>  -> TemplateRecord                     (1 件 = 1 キー)
oauth:<state>                      -> { next }                           (TTL 10 分)
```

ツールは初回読み込み時に、旧形式の `templates:<user id>`（JSON 配列）を個別キーへ自動で移行します。

```json
{
  "id": "tmpl_xxxxxxxx",
  "projectId": "PVT_xxxxxxxxx",
  "projectUrl": "https://github.com/users/octocat/projects/1",
  "title": "Sprint Planning テンプレート",
  "description": "週次スプリント用。Status / Priority / Story Points 付き",
  "ownerId": "U_xxxxxxxxx",
  "createdAt": "2026-11-20T00:00:00.000Z"
}
```

エクスポート / インポート形式は `mercury-projects-template/v1` です。

```json
{
  "version": "mercury-projects-template/v1",
  "exportedAt": "2026-11-30T00:00:00.000Z",
  "templates": [
    { "id": "tmpl_xxxxxxxx", "projectId": "PVT_xxxxxxxxx", "projectUrl": "https://github.com/users/octocat/projects/1", "title": "Sprint Planning テンプレート", "description": "週次スプリント用", "ownerId": "U_xxxxxxxxx", "createdAt": "2026-11-20T00:00:00.000Z" }
  ]
}
```

インポート処理は `version` 付きオブジェクトのほか、`templates` 配列単体も受け付けます。インポート処理は読み込んだレコードの `ownerId` を現在のユーザーに置き換えます。

## セキュリティ

- このツールはアクセストークンを KV にのみ保存し、API レスポンス・ログ・HTML には出力しません。
- セッション Cookie の属性は `HttpOnly; Secure; SameSite=Lax` です。ツールは OAuth の `state` を Cookie と KV の両方で検証します。
- ツールは更新系 API で `Origin` ヘッダーを検証します（SameSite=Lax との二重防御）。
- 要求スコープは `read:user` と `project` のみです。プライベートリポジトリの Issue タイトルまで表示したい場合だけ `repo` を追加してください。
- `/api/graphql` は `CopyProject` Mutation のみを中継し、引数も検証します。この設計はトークンをブラウザへ渡しません。開発者は XSS 対策を別途実装してください。

## スクリプト

| コマンド | 内容 |
| --- | --- |
| `npm run dev` | 型生成 + 開発サーバー |
| `npm run build` | 型生成 + 型チェック + 本番ビルド |
| `npm test` | Vitest でフォーマット・台帳・GraphQL 操作の単体テストを実行 |
| `npm run preview` | ビルド済み Worker をローカルでプレビュー |
| `npm run deploy` | ビルド + `wrangler deploy` |
| `npm run types` | `wrangler types` でバインディング型を再生成 |

## 既知の制約

- このツールは個人利用を前提とします。複数ユーザーでの同時編集は考慮しません。
- このツールはテンプレートを個別 KV キーに保存します。そのため、別々のテンプレートを同時に登録しても書き込みを失いません。ただし、同じプロジェクトを同時に登録すると、重複チェックを通過する恐れがあります。
- ツールはプロジェクト一覧を最大 10 ページ（既定 100 件/ページ）まで取得します。ツールは上限に達した場合に登録画面で警告を表示します。
- JSON インポートは追加マージだけを行います。既存レコードの上書きや削除の同期は行いません。
- Cloudflare は KV を結果整合性モデルで扱います。そのため、書き込み直後にページを再読み込みすると、最大 60 秒ほど古い一覧を返す場合があります。このツールは操作後の画面に API レスポンスを即時反映します。
- このツールは GitHub Enterprise Server をサポートしません。

## ドキュメント

このリポジトリは実装プラン書を [docs/README.md](docs/README.md) にまとめます。各プランは単体の静的 HTML で、ブラウザで直接開きます。

- [Web テンプレート管理ツール実装プラン](docs/plans/web-template-manager.html)
- [エディタ統合ツール実装プラン](docs/plans/editor-integration.html)（Web ツール版を含む上位版）

## Mercury Editor Desktop との関係

このツールは Mercury Editor Desktop v0.6.0 の GitHub Projects パネルとは独立して動作します。Mercury は OS キーチェーンに保存した PAT を使い、このツールとは実行時依存を持ちません。両ツールは `mercury-projects-template/v1` JSON の入出力に対応します。そのためユーザーはテンプレート台帳を相互に移行します。
