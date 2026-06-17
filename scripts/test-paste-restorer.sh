#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUNTIME_DIR="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies"

if [[ -x "$RUNTIME_DIR/node/bin/node" ]]; then
  NODE_BIN="${NODE_BIN:-$RUNTIME_DIR/node/bin/node}"
  export NODE_PATH="${NODE_PATH:-$RUNTIME_DIR/node/node_modules}"
else
  NODE_BIN="${NODE_BIN:-node}"
fi

exec "$NODE_BIN" "$ROOT_DIR/tests/verify-paste-restorer.mjs" "$@"
