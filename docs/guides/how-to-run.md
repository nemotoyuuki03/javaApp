# 起動・実行手順

チャットアプリを起動して使うまでの手順。

## 0. 想定する環境

```
Windows パソコン
 ├─ Chrome ……………………… チャットを使う（クライアント）
 └─ VirtualBox
     └─ VM（AlmaLinux）……… アプリ（Docker コンテナ chat-app）と Wireshark が動く
```

- コマンドは VM のターミナル（VS Code のターミナルでも可）で、プロジェクトのフォルダ `~/projects/chat-app-development` で実行する
- **Windows の Chrome は、同じパソコンでも VM から見ると「別のパソコン」扱い**になる。通信はネットワーク（ブリッジ接続 `enp0s9`）を通って VM に届く
- Chrome では `http://172.24.6.177:3001` を開く。Windows の `localhost` は Windows 自身を指すので、`localhost:3001` では開けない（アプリは VM の中で動いているため）

## 1. アプリを起動する

```bash
make up
```

- Docker でアプリ（コンテナ `chat-app`）をビルドして、裏側で起動する
- すでに起動していても、もう一度実行して問題ない

### 起動できたか確認する

```bash
docker ps
```

`chat-app` が `Up ...` と表示されていれば起動中。

Windows の Chrome で `http://172.24.6.177:3001/health` を開き、`{"ok":true,"status":"healthy"}` と出れば OK。

## 2. チャットを使う（Windows の Chrome）

| 項目 | 内容 |
|---|---|
| URL | `http://172.24.6.177:3001` |
| 初期アカウント | `admin` / `admin123`、`guest` / `guest123`、`test` / `123456` |
| 新規登録 | ログイン画面の「ユーザー登録画面へ」から |

1. Chrome で URL を開いてログインする
2. ルームを選び、メッセージを入力して送信する

### 1台の Windows で複数ユーザーを試す

同じ Chrome の普通のウィンドウを2つ開いても、ログイン情報（Cookie）を共有するため同じユーザーになる。2人目は次のどちらかで開く。

- **シークレットウィンドウ**（Chrome で `Ctrl+Shift+N`）で開いて、別のユーザーでログインする
- Edge など、別のブラウザで開いて、別のユーザーでログインする

例：普通のウィンドウで `test`、シークレットウィンドウで `guest` にログインし、同じルームでメッセージを送り合う。

## 3. コードを変更したとき

```bash
make test     # テストを実行する（すべて pass になることを確認）
make update   # 変更をコンテナに反映して起動し直す
```

- `make update` の後、ブラウザは **Ctrl+F5** で再読み込みする（古い画面が残るため）
- 作り直している間は、サイトが一時的に止まる

## 4. よく使うコマンド

| やりたいこと | コマンド |
|---|---|
| 起動する | `make up` |
| 変更を反映して起動し直す | `make update` |
| 再起動する（コードの変更なし） | `make restart` |
| 止める | `make down` |
| テストを実行する | `make test` |
| ログを見る（Ctrl+C で抜ける） | `make logs` |
| 起動状態を見る | `docker ps` |
| 通信をキャプチャしてテキストに保存する（Ctrl+C で停止） | `make capture` |
| 保存済みのキャプチャをテキストにする | `make export FILE=captures/xxx.pcapng` |
| コマンド一覧を見る | `make help` |

アプリのログは `data/logs/`（`auth.log`、`message.log`、`http.log`、`error.log`）にも保存される。

## 5. VM を再起動したとき

1. `docker ps` で `chat-app` が動いているか確認する
2. 動いていなければ `make up` を実行する
3. IP アドレスが変わっていないか確認する（次の章）

## 6. 困ったとき

| 症状 | 確認すること・対処 |
|---|---|
| ページが開けない | `docker ps` で起動しているか確認し、止まっていれば `make up` |
| Chrome で開けない | VM の IP が変わっていないか、VM で `ip -4 addr show enp0s9` を実行して確認し、表示された IP で開く |
| `localhost:3001` で開けない | 正常。アプリは VM の中で動いているので、Windows からは `172.24.6.177:3001` で開く（VS Code がポートを転送している場合だけ開けることがあるが、その通信は `enp0s9` を通らず観測に向かない） |
| 2人目でログインすると1人目も切り替わる | 同じ Chrome の普通のウィンドウでは Cookie を共有する。2人目はシークレットウィンドウか別のブラウザで開く |
| 変更が画面に出ない | `make update` をしたか確認し、ブラウザを Ctrl+F5 で再読み込み |
| 接続状態が「切断」のまま | アプリが止まっていないか確認する（起動すれば自動で再接続する） |
| ポート 3001 が使われていると出る | `make up` が自動で止めてくれる。それでもだめなら `ss -lntp \| grep 3001` で使っているプログラムを確認 |

## 7. 通信を観測する（Wireshark）

1. アプリを起動しておく（`make up`）
2. VM のデスクトップで「アクティビティ」→ `wireshark` で起動する
3. キャプチャフィルタに `tcp port 3001` を入れ、`enp0s9` をダブルクリックする
4. Windows の Chrome で `http://172.24.6.177:3001` を開いてチャットを操作し、終わったら ■ で止める

詳しい手順、観測するシナリオ、フィルタの使い方は [wireshark-capture-guide.md](wireshark-capture-guide.md) を参照。
