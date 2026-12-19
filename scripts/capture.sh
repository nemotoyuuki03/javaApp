#!/usr/bin/env bash
# チャットアプリ（tcp port 3001）の通信を tshark でキャプチャし、テキストに書き出す。
#   capture : キャプチャして captures/ に .pcapng を保存し、Ctrl+C で止めたら自動で export する
#   export  : 既存の .pcapng をテキストに書き出す
set -u

OUT_DIR="captures"
IFACE="${IFACE:-enp0s9}"

# .pcapng から一覧・HTTP 詳細・WebSocket 詳細の3つのテキストを作る。
export_text() {
  local file="$1"
  local base="${file%.*}"

  if [ ! -s "$file" ]; then
    echo "ファイルがないか空です: $file"
    return 1
  fi

  tshark -r "$file" -Y 'http or websocket' > "${base}_list.txt"
  tshark -r "$file" -Y 'http' -V > "${base}_http.txt"
  tshark -r "$file" -Y 'websocket' -V > "${base}_websocket.txt"

  echo "書き出しました:"
  echo "  ${base}_list.txt       … HTTP と WebSocket の一覧（画面の上の段）"
  echo "  ${base}_http.txt       … HTTP の詳細（画面の下の段）"
  echo "  ${base}_websocket.txt  … WebSocket の詳細（中身の JSON を含む）"
  echo "※ パスワードやメッセージがそのまま入っています。Git に入れたり人に渡したりしないこと。"
}

capture() {
  if ! command -v tshark > /dev/null; then
    echo "tshark がありません。Wireshark をインストールしてください。"
    exit 1
  fi
  if ! id -nG | grep -qw wireshark; then
    echo "このターミナルでは wireshark グループが有効になっていません。"
    echo "VM を再起動して、VS Code をつなぎ直してから実行してください。"
    exit 1
  fi

  mkdir -p "$OUT_DIR"
  local file="${OUT_DIR}/capture_$(date +%m%d_%H%M%S).pcapng"

  echo "キャプチャ開始: ${IFACE} / tcp port 3001 -> ${file}"
  echo "Windows の Chrome で http://172.24.6.177:3001 を操作し、終わったら Ctrl+C で止めてください。"

  # Ctrl+C は tshark だけを止め、このスクリプトは書き出しまで続ける。
  trap 'true' INT
  tshark -i "$IFACE" -f 'tcp port 3001' -w "$file" -q
  trap - INT

  echo
  export_text "$file"
}

case "${1:-}" in
  capture) capture ;;
  export)
    if [ -z "${2:-}" ]; then
      echo "使い方: make export FILE=captures/xxx.pcapng"
      exit 1
    fi
    export_text "$2"
    ;;
  *)
    echo "使い方: $0 capture | export <file.pcapng>"
    exit 1
    ;;
esac
