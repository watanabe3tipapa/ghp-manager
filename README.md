# ghp-manager

**雛形を、決めておく。必要なとき、そのまま複製。**

GitHub Projects v2 のテンプレートを「登録・一覧・複製」する個人用 Web ツールです。Astro + React で構築し、Cloudflare Workers（静的アセット + KV）にデプロイします。

GitHub の `copyProjectV2` GraphQL Mutation を使うため、複製すると **Views・カスタムフィールド・Draft Issue** がまとめて再現されます。既存の Issue / Pull Request は複製されません（テンプレート用途として意図した挙動です）。

## 特徴

- **雛形プロジェクト複製型** — 個人所有プロジェクトでは `markProjectV2AsTemplate` が使えないため、アプリ側で雛形を管理します。
- **OAuth ログイン** — `read:user` と `project` スコープのみ。アクセストークンはサーバー側の KV に保存し、ブラウザには HttpOnly Cookie のセッション ID だけを渡します。
- **GraphQL プロキシ** — ブラウザから GitHub へ直接アクセスせず、`/api/graphql` が `CopyProject` Mutation だけを中継し、引数も検証します。
- **Cloudflare KV** — セッションとテンプレート台帳を 1 つの KV ネームスペースに保存します。
- **台帳の編集と移行** — 名前・説明の編集、`mercury-projects-template/v1` JSON の書き出し / 読み込みに対応。Mercury Editor Desktop と台帳を相互移行できます。

## 技術スタック

| 層 | 技術 |
| --- | --- |
| フロントエンド | Astro 7 + React 19 |
| 実行環境 | Cloudflare Workers（`@astrojs/cloudflare`） |
| データ | Cloudflare KV（`TEMPLATES` バインディング） |
| 認証 | GitHub OAuth App |
| 外部 API | GitHub GraphQL API（`copyProjectV2`） |

> 実装プランでは Cloudflare Pages と `functions/` 配下の Pages Functions を想定していましたが、現行の `@astrojs/cloudflare` v14 は **Pages をサポートせず Workers に統合**されています。そのため API は Astro の `src/pages/api/*` として実装しています。機能とデータ構造はプラン通りです。

## セットアップ

### 1. 依存関係

```bash
npm install
```

### 2. GitHub OAuth App を作成

[GitHub の Developer settings](https://github.com/settings/developers) で **New OAuth App** を作成します。

| 項目 | ローカル開発 | 本番 |
| --- | --- | --- |
| Homepage URL | `http://localhost:4321` | デプロイ後の URL |
| Authorization callback URL | `http://localhost:4321/api/callback` | `https://<your-worker>/api/callback` |

発行された **Client ID** と **Client secret** を控えます。

### 3. 環境変数

```bash
cp .dev.vars.example .dev.vars
```

`.dev.vars` を編集します。

```dotenv
GITHUB_CLIENT_ID=your_client_id
GITHUB_CLIENT_SECRET=your_client_secret
```

### 4. 開発サーバー

```bash
npm run dev
```

`http://localhost:4321` を開き、「GitHub でログイン」から接続します。初回は Cloudflare のローカル KV が `.wrangler/state` に自動作成されます。

## デプロイ

```bash
npx wrangler login
npx wrangler secret put GITHUB_CLIENT_ID
npx wrangler secret put GITHUB_CLIENT_SECRET
npm run deploy
```

- 初回デプロイ時、`wrangler.jsonc` の `kv_namespaces` に ID が無いため、KV ネームスペースが **自動プロビジョニング** され、ID が設定ファイルへ書き戻されます。
- デプロイ後に表示される Worker の URL を OAuth App の Homepage / Callback URL に設定してください。
- カスタムドメインを使う場合は、そのオリジンで OAuth App を再設定します。

## 使い方

1. GitHub で「完璧な雛形」となる Projects v2 を 1 つ作ります。
2. `/templates/new` でプロジェクトを選び、テンプレート名と説明を入力して登録します。
3. `/` の一覧から「複製する」を選び、新しいプロジェクト名を入力します。
4. 完了後に表示されるリンクから、生成されたプロジェクトを開きます。

一覧の「編集」からテンプレート名と説明を変更できます。不要になったテンプレートは「一覧から削除」で台帳から外せます。GitHub 上のプロジェクトは削除されません。

「JSON を書き出す」で全テンプレートを `mercury-projects-template/v1` 形式で保存でき、「JSON を読み込む」で追加できます。読み込みは既存の台帳にマージされ、ID またはプロジェクト ID が同じものはスキップされます。

## デモモード

`DEMO_MODE=true` を有効にすると、GitHub ログインなしで `/demo` にサンプルテンプレートを表示できます。

- サンプルデータはブラウザ内のメモリだけに存在し、Cloudflare KV や GitHub API にはアクセスしません。
- 複製・編集・削除・JSON 入出力は画面内でシミュレートされます（実データは変更されません）。
- ローカルでは `.dev.vars` に `DEMO_MODE=true` を設定します（`.dev.vars.example` に含まれています）。本番で有効にする場合は `wrangler.jsonc` に `"vars": { "DEMO_MODE": "true" }` を追加してデプロイしてください。
- `DEMO_MODE` が無効なとき、`/demo` は `/` へリダイレクトします。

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

旧形式の `templates:<user id>`（JSON 配列）は、初回読み込み時に個別キーへ自動移行されます。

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

インポートでは `version` 付きオブジェクトのほか、`templates` 配列単体も受け付けます。読み込んだレコードの `ownerId` は現在のユーザーに差し替えられます。

## セキュリティ

- アクセストークンは KV にのみ保存し、API レスポンス・ログ・HTML には出力しません。
- セッション Cookie は `HttpOnly; Secure; SameSite=Lax`。OAuth の `state` は Cookie と KV の両方で検証します。
- 更新系 API は `Origin` ヘッダーを検証します（SameSite=Lax との二重防御）。
- 要求スコープは `read:user` と `project` のみです。プライベートリポジトリの Issue タイトルまで表示したい場合だけ `repo` を追加してください。
- `/api/graphql` は `CopyProject` Mutation のみを中継し、引数も検証します。トークンをブラウザへ渡さないための設計ですが、XSS 対策は別途必要です。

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

- 個人利用を前提としています。複数ユーザーでの同時編集は考慮していません。
- テンプレートは個別 KV キーに保存されるため、別々のテンプレートの同時登録では書き込みが失われません。ただし同じプロジェクトを同時登録すると、重複チェックをすり抜ける可能性があります。
- プロジェクト一覧は最大 10 ページ（既定 100 件/ページ）まで取得します。それを超える場合は登録画面に警告を表示します。
- JSON インポートは追加マージのみです。既存レコードの上書きや削除の同期は行いません。
- Cloudflare KV は結果整合性のため、書き込み直後にページを再読み込みすると最大 60 秒ほど古い一覧が表示されることがあります。操作後の画面には API レスポンスを即時反映します。
- GitHub Enterprise Server は対象外です。

## ドキュメント

実装プラン書は [docs/README.md](docs/README.md) にまとめています。単体で開ける静的 HTML です。

- [Web テンプレート管理ツール実装プラン](docs/plans/web-template-manager.html)
- [エディタ統合ツール実装プラン](docs/plans/editor-integration.html)（Web ツール版を含む上位版）

## Mercury Editor Desktop との関係

Mercury Editor Desktop v0.6.0 の GitHub Projects パネルとは独立して動作します。Mercury 側は OS キーチェーンに保存した PAT を使い、このツールとは実行時依存を持ちません。`mercury-projects-template/v1` JSON の入出力に対応しているため、テンプレート台帳を相互に移行できます。
