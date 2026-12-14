#!/bin/zsh
cd "${0:A:h}" || exit 1
node_bin="$(command -v node)"
if [[ -z "$node_bin" ]]; then
  node_bin="/Applications/ChatGPT.app/Contents/Resources/node"
fi
if [[ ! -x "$node_bin" ]]; then
  echo "请安装 Node.js 20 或更高版本。"
  exit 1
fi
if ! curl -fsS http://127.0.0.1:8787/v1/info >/dev/null 2>&1; then
  "$node_bin" arena/server.mjs &
  server_pid=$!
  for i in {1..35}; do
    if curl -fsS http://127.0.0.1:8787/v1/info >/dev/null 2>&1; then break; fi
    sleep 0.1
  done
fi
open http://127.0.0.1:8787/
if [[ -n "$server_pid" ]]; then
  echo "比赛中请保持此窗口打开。按 Control+C 可停止本次服务。"
  trap 'kill "$server_pid" 2>/dev/null' EXIT
  wait "$server_pid"
fi
