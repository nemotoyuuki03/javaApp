# Wireshark キャプチャ手順書

チャットアプリの通信（HTTP と WebSocket）を Wireshark で観測する手順。

## 0. 前提

| 項目 | 値 |
|---|---|
| サーバ | VM 上の Docker コンテナ `chat-app` |
| クライアント | Windows の Chrome（VM から見ると「別のパソコン」扱い。IP は Windows のコマンドプロンプトで `ipconfig` を実行して確認） |
| アクセスURL | `http://172.24.6.177:3001`（IPは変わることがある。VM で `ip -4 addr show enp0s9` で確認）。`localhost:3001` は使わない |
| キャプチャするインターフェース | `enp0s9`（Windows からの通信が VM に入ってくる入口） |
| ポート | 3001/tcp（HTTP と WebSocket で同じポートを使う） |
| 暗号化 | なし（HTTP / ws）。通信の中身はそのまま読める |
| 観測用アカウント | `test` / `123456`（初期ユーザー） |

> **注意**: 暗号化していないため、ログイン時のパスワードもキャプチャにそのまま写る。観測には必ずテスト用アカウントを使い、キャプチャファイルを共有するときは中身に注意する。

## 1. 準備

### ① アプリを起動する

VM のターミナルで次を実行する（起動済みなら不要）。起動まわりの詳しい手順は [how-to-run.md](how-to-run.md) を参照。

```bash
make up
```

Windows の Chrome で `http://172.24.6.177:3001/health` を開き、`{"ok":true,"status":"healthy"}` と出れば OK。

### ② Wireshark を使える状態か確認する（最初の1回だけ）

**VM のデスクトップで**ターミナルを開き（左上「アクティビティ」→「端末」）、`id` と打つ。

```
groups=1000(student),10(wheel),980(wireshark),981(docker) ...
```

**`980(wireshark)` が出ていれば OK**。出ていなければ VM を再起動する（右上のメニュー → 電源マーク ⏻ →「再起動」）。

> VS Code のターミナルでも確認できる。ただし wireshark グループに追加する前から VS Code がつながったままだと出ない。その場合は VM を再起動して、VS Code をつなぎ直す。

## 2. キャプチャの取り方（VM の Wireshark）

VirtualBox の VM の画面（AlmaLinux のデスクトップ）で操作する。

### ① Wireshark を起動する

1. 画面の**左上**の **「アクティビティ」** をクリックする
2. 上の検索欄に `wireshark` と入力する
3. サメのヒレのアイコン（Wireshark）をクリックする

### ② インターフェースを選ぶ

起動すると、インターフェース（ネットワークの出入り口）の一覧が出る。**`enp0s9` を使う。**

- Windows の Chrome からの通信は、ネットワーク（ブリッジ接続）を通って `enp0s9` から VM に入ってくる
- 同じパソコンの Windows でも、VM から見ると「別のパソコン」扱いになる
- `any` は選ばない。VM の入口（`enp0s9`）と Docker の内部ネットワークの両方で拾われ、同じパケットが二重に表示されて見づらい

> 一覧に何も出ないときは、「1. 準備 ②」ができていない。

### ③ キャプチャを始める

1. 一覧の上の入力欄（「キャプチャフィルタを入力…」）に次を入れる（チャットアプリの通信だけに絞る）
   ```
   tcp port 3001
   ```
2. `enp0s9` を**ダブルクリック**する
3. 画面の一番上が「**enp0s9 (tcp port 3001) からキャプチャ中**」になれば記録中

### ④ チャットを操作して止める

1. Windows の Chrome で `http://172.24.6.177:3001` を開き、「3. 観測するシナリオ」の操作をする
2. Wireshark に通信が1行ずつ流れてくる
3. 終わったら、左上の **赤い四角 ■** で停止する
4. **ファイル → 名前を付けて保存** で `.pcapng` 形式で保存する

### よくある間違い

| 症状 | 原因と対処 |
|---|---|
| 下に `"port" was unexpected in this context.` と出る | 開始後の上の**緑色の欄は表示フィルタ**で、書き方が違う。✕ を押して空にする。絞り込むときは `tcp.port == 3001` のように書く（「4. 表示フィルタ」参照） |
| 「パケットなし」のまま | まだ Chrome で操作していない。`enp0s9` 以外を選んでいる。または Chrome で `172.24.6.177` 以外のアドレスで開いている |
| 同じパケットが2回ずつ出る | `any` を選んでいる。`enp0s9` で取り直す |
| ページが開けない | アプリが止まっている（`make up`）か、IP が変わっている（`ip -4 addr show enp0s9` で確認） |

## 3. 観測するシナリオ

キャプチャ中に、次の順で操作する。後で見つけやすいように、手順ごとに数秒あける。

| # | 操作 | 観測される通信 |
|---|---|---|
| 1 | トップページを開く | HTTP `GET /`、`GET /style.css`、`GET /js/...`、`GET /api/session`（未ログインなら 401） |
| 2 | `test` でログインする | HTTP `POST /api/login`（応答で `Set-Cookie: connect.sid=...`） |
| 3 | チャット画面が開く | HTTP `GET /api/rooms` など、続いて WebSocket のハンドシェイク（`GET /` に `Upgrade: websocket`、応答 `101 Switching Protocols`） |
| 4 | 自動で受信する | WebSocket（サーバ→クライアント）`{"type":"system",...}`、`{"type":"history",...}` |
| 5 | メッセージ「hello」を送る | WebSocket（クライアント→サーバ）`{"type":"message",...}`、続いてサーバからの配信 |
| 6 | 別のルームに切り替える | WebSocket `{"type":"join-room",...}` と `history` |
| 7 | Chrome のシークレットウィンドウ（`Ctrl+Shift+N`）で別のユーザー（例：`guest`）でログインしてメッセージを送る（普通のウィンドウは Cookie を共有するので同じユーザーになる） | 普通のウィンドウにもサーバから `message` が届く（複数ユーザーへの配信） |
| 8 | 空のメッセージを送る | **通信は発生しない**（ブラウザ側で止めている）。サーバ側の検証で返る `{"type":"error",...}` は通常の画面操作では観測できない |
| 9 | `docker compose restart` でサーバを再起動する | TCP の `FIN` / `RST` で切断され、数秒後に再びハンドシェイク（自動再接続） |
| 10 | ログアウトする | HTTP `POST /api/logout`、WebSocket の Close フレーム |

## 4. 表示フィルタ（Wireshark で絞り込む）

| 目的 | 表示フィルタ |
|---|---|
| HTTP だけ | `http` |
| ログイン要求 | `http.request.uri contains "/api/login"` |
| WebSocket へのアップグレード | `http.upgrade == "websocket"` または `http.response.code == 101` |
| WebSocket だけ | `websocket` |
| テキストのフレームだけ | `websocket.opcode == 1` |
| クライアント→サーバ | `websocket and tcp.dstport == 3001` |
| サーバ→クライアント | `websocket and tcp.srcport == 3001` |
| 接続の開始・終了 | `tcp.flags.syn == 1 or tcp.flags.fin == 1 or tcp.flags.reset == 1` |

> WebSocket と表示されない場合は、`分析 → 指定してデコード` で TCP ポート 3001 を `HTTP` に設定する。

## 5. 確認するポイント（分析資料に書く内容）

- **TCP 3ウェイハンドシェイク**: `SYN → SYN/ACK → ACK`
- **HTTP と WebSocket の違い**: HTTP は要求ごとに応答が返る。WebSocket は 101 の後、同じ TCP 接続の上で双方向にフレームをやり取りする
- **Cookie によるセッション**: ログインで受け取った `connect.sid` が、以降の HTTP と WebSocket のハンドシェイクで送られている
- **マスク**: クライアント→サーバのフレームはマスクされている（`Masked: True`）。サーバ→クライアントはマスクされていない
- **ペイロード**: `Line-based text data` / `JSON` の欄で `type` ごとの中身を確認する
- **暗号化されていないこと**: パスワードやメッセージ本文がそのまま読める。対策は HTTPS / wss 化（要件定義書 21章の拡張候補）
- **切断と再接続**: サーバ再起動時の `FIN` / `RST` と、その後の再ハンドシェイク

## 6. 記録の残し方

- 保存したファイル名の例: `capture_MMDD_シナリオ名.pcapng`
- `統計 → フローグラフ` の画面をスクリーンショットにすると、通信の流れの説明に使える
- 各パケットの詳細はスクリーンショットに撮り、どの操作のときの通信かをメモしておく
- キャプチャファイルには `test` のパスワードが写っているため、Git にはコミットしない（`.gitignore` で `*.pcap` / `*.pcapng` と `captures/` を除外済み）

### テキストに保存する（make capture / make export）

VS Code のターミナル（または VM のデスクトップのターミナル）で、プロジェクトのフォルダで実行する。

```bash
make capture
```

1. キャプチャが始まる（`enp0s9`、`tcp port 3001`。Wireshark の画面は開かない）
2. Windows の Chrome でチャットを操作する
3. 終わったらターミナルで **Ctrl+C** を押す
4. `captures/` に次のファイルが自動で作られる

| ファイル | 中身 |
|---|---|
| `capture_MMDD_HHMMSS.pcapng` | キャプチャそのもの（Wireshark で開ける） |
| `..._list.txt` | HTTP と WebSocket の一覧（Wireshark の画面の上の段） |
| `..._http.txt` | HTTP の詳細（ヘッダ、ログインの本文など） |
| `..._websocket.txt` | WebSocket の詳細（`Line-based text data` の下に中身の JSON） |

Wireshark の画面で保存した `.pcapng` をテキストにするときは次を実行する。

```bash
make export FILE=captures/xxx.pcapng
```

- テキストにもパスワードやメッセージがそのまま入る。`captures/` の外に移さないこと
- インターフェースを変えるときは `make capture IFACE=any`（同じパケットが二重に出るので通常は使わない）
