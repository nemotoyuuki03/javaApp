# 詳細開発ルール

このファイルはプロジェクトの詳細な開発規約を定義する。
実装・修正時は関連する項目を確認し、既存の設計と整合性を保つこと。

---

## 1. プロジェクト構成

- `src/server.js`：Express（HTTP API）、WebSocket、セッション管理、ルーム参加、配信。
- `src/db.js`：SQLite へのアクセスをすべて集約する。SQL はこのファイルだけに記述する。
- `src/logger.js`：`data/logs/` へのカテゴリ別ログ出力。
- `public/`：フレームワークなしの HTML / CSS / JavaScript。
- `tests/`：`node:test` と `node:assert/strict` によるテスト。
- `scripts/`：開発用のスクリプト（`capture.sh`：通信のキャプチャ）。
- `data/`：SQLite の DB とログ（Git 管理外）。
- `captures/`：通信のキャプチャ結果（Git 管理外）。

### docs の構成

| フォルダ | 内容 |
|---|---|
| `docs/specs/` | 要件定義書、アプリケーション仕様書、開発ガイド |
| `docs/guides/` | 起動・実行手順、Wireshark キャプチャ手順 |
| `docs/analysis/` | 通信内容の分析資料 |
| `docs/daily/` | 日付別の作業記録（`MM.DD.md`） |
| `docs/notes/` | メモ（HTTP と WebSocket の使い分けなど） |
| `docs/images/` | システム構成図などの画像 |

### フロントエンドの役割

| ファイル | 責務 |
|---|---|
| `js/chat/roomState.js` | 未読数・ルーム状態の計算を行う純粋関数 |
| `js/chat/chatState.js` | アプリケーション状態管理 |
| `js/chat/chatView.js` | DOM 描画のみ |
| `js/chat/httpClient.js` | fetch ラッパー |
| `js/chat/app.js` | イベント処理・各モジュールの連携 |

- 各 JS ファイルは IIFE 形式にする。
- `window` に公開するオブジェクトは各ファイル1つだけ。
- ファイルの読み込み順は `index.html` の `<script>` の順番に従う。
- 役割の異なる処理を1つのファイルに集中させない。

---

## 2. 通信設計

### HTTP

以下の処理に使用する。

- 認証
- ユーザー登録
- ルーム一覧取得
- 未読数取得
- 閲覧位置の取得・保存

### WebSocket

以下の処理に使用する。

- メッセージ送受信
- ルーム参加
- チャット履歴送信
- 未読数のプッシュ通知

新しい機能を追加するときは、既存の通信区分に従う。
HTTP と WebSocket の役割を不必要に重複させない。

---

## 3. 命名規則

| 対象 | 規則 | 例 |
|---|---|---|
| 変数・関数 | camelCase | `saveMessage` |
| クラス・公開オブジェクト | PascalCase | `ChatState` |
| モジュール直下の定数 | UPPER_SNAKE_CASE | `DB_PATH` |
| JS ファイル | camelCase | `chatView.js` |
| HTML id / class | kebab-case | `message-list` |
| CSS | kebab-case | `unread-badge` |
| DB テーブル・カラム | snake_case | `user_last_view` |
| JSON キー | camelCase | `roomId` |
| API パス | kebab-case | `/api/unread-counts` |
| WebSocket type | kebab-case | `join-room` |

### DB と JavaScript の変換

DB のカラム名は snake_case とする。
JavaScript に返す値は SQL の `AS` を使って camelCase に変換する。

例：

```sql
created_at AS createdAt
```

### 関数名

関数名は動詞から始める。

| 動詞 | 用途 |
|---|---|
| `get` | 取得 |
| `save` | 保存・更新 |
| `create` | 新規作成 |
| `broadcast` | 複数クライアントへの送信 |
| `render` | 描画 |
| `update` | 更新 |
| `normalize` | 入力の整形 |

### 送信者名

- 送信者名の JSON キーは `username` に統一する。
- WS の `message` イベントでも `user` を使用しない。
- 既存の `user` を変更する場合は、サーバーとクライアントの両方を確認する。

### 日時

- UTC の ISO 8601 文字列を使用する。
- 保存・送受信には `new Date().toISOString()` を基本とする。

---

## 4. コーディング規約

- CommonJS（`require` / `module.exports`）を使用する。
- Node.js 組み込みモジュールは `node:` プレフィックスを付ける。
- インデントは2スペース。
- セミコロンを付ける。
- 文字列はシングルクォート。
- 複数行の配列・オブジェクトには末尾カンマを付ける。
- HTML の属性値もシングルクォートにする。
- 関数の直前に、その関数の役割を説明する日本語1行のコメントを書く。
- 早期 return を使用し、ネストを浅くする。
- ユーザー向けメッセージは日本語にする。
- ログメッセージは英語にする。

---

## 5. セキュリティ

### XSS 対策

ユーザー入力を `innerHTML` に直接入れない。

対象：

- メッセージ本文
- ユーザー名
- ルーム名

DOM の生成には `textContent` または `createElement` を使用する。

### SQL インジェクション対策

- SQL は必ずプレースホルダ `?` を使用する。
- SQL の文字列連結による組み立ては禁止。
- `src/server.js` に SQL を直接記述しない。
- DB 操作は `src/db.js` に集約する。

### ログの機密情報対策

以下の情報をログに出力しない。

- パスワード
- `password_hash`
- セッショントークン（`chat_session` の値）
- メッセージ本文

メッセージに関するログが必要な場合は `contentLength` などの長さだけを記録する。

### エラー情報

- API のエラー応答に `stack` や SQL などの内部情報を含めない。
- 詳細な例外情報は `error.log` にのみ記録する。
- ユーザーには安全な日本語のエラーメッセージを返す。

### 認証

- 認証が必要な HTTP API には `requireAuth` を設定する。
- WebSocket は接続時に必ずセッションを確認する。
- 認証処理を迂回できる実装にしない。

---

## 6. ログ設計

ログは `src/logger.js` を通して出力する。

書式：

```js
logger.<category>.<info|warn|error>('English message', { userId, roomId, ... })
```

| カテゴリ | 記録内容 |
|---|---|
| `logger.auth` | ログイン成功・失敗、ログアウト、WebSocket 接続・切断 |
| `logger.message` | ルーム入退室、メッセージ受信・保存・配信、履歴送信 |
| `logger.http` | HTTP リクエスト・レスポンス |
| `logger.error` | 例外、HTTP 4xx / 5xx（401 を除く） |

ログのルール：

- メッセージは英語にする。
- パスワードやトークンを出力しない。
- メッセージ本文を出力しない。
- 必要な情報だけを記録する。

---

## 7. Express のミドルウェア登録順

必ず以下の順番にする。

1. パーサー
2. 静的ファイル
3. ログ
4. ルート
5. SPA フォールバック
6. エラーハンドラ

エラーハンドラは引数4つを持つ関数とし、必ず最後に登録する。

---

## 8. テスト

- テストには `node:test` と `node:assert/strict` を使用する。
- DB を使用するテストでは `DB_PATH` を一時ディレクトリに設定する。
- テスト間で実際の DB データを共有しない。
- 変更した機能だけでなく、影響する既存機能も確認する。
- コードを変更したら必ず `make test` を実行する。
- テストが失敗した場合は原因を調査・修正して再実行する。
- テストを通さずに完了と判断しない。

---

## 9. コマンド

| 目的 | コマンド |
|---|---|
| ローカル起動（ポート3001） | `make start` |
| テスト | `make test` |
| Docker 起動 | `make up` |
| Docker 更新反映 | `make update` |
| Docker 停止 | `make down` |
| DB データ初期化（テーブル保持） | `make reset-db` |
| ログ削除 | `make reset-logs` |

`make test` は `npm test` を実行し、Node.js 標準の `node --test` を使用する。

---

## 10. Git・データ管理

- コミットメッセージは英語の命令形にする。
  - 例：`Fix chat messaging and unread tracking`
- `data/` 内の DB とログはコミットしない。
- `.gitignore` の設定を維持する。
- 作業内容は `docs/daily/MM.DD.md` に日付別で記録する。

---

## 11. 開発作業の進め方

1. `CLAUDE.md` を確認する。
2. 関連する既存コードを読む。
3. 関連する要件・仕様を確認する。
4. 影響範囲を整理する。
5. 既存設計に従って必要最小限の変更を行う。
6. セキュリティと命名規則を確認する。
7. `make test` を実行する。
8. 失敗した場合は修正して再実行する。
9. `docs/daily/MM.DD.md` に作業内容を記録する。

---

## 12. 最重要原則

- 既存設計を尊重する。
- 要件・仕様を推測しない。
- 責務の分離を維持する。
- セキュリティを優先する。
- 不必要なリファクタリングをしない。
- テストを必ず実行する。
- 作業記録を残す。

判断に迷った場合は、既存コード・要件・仕様を確認してから実装する。
