#!/bin/sh
cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}" || exit 0
if ! sortie=$( {
  cargo fmt --check &&
  cargo clippy -q --workspace --all-targets -- -D warnings &&
  cargo test -q --workspace &&
  { [ ! -d web/node_modules ] || {
    { [ -d web/src/wasm ] || pnpm --dir web -s wasm; } &&
    pnpm --dir web -s check &&
    pnpm --dir web -s test
  }; }
} 2>&1 ); then
  printf 'Vérifications en échec (fmt / clippy / tests / web), corrige avant de terminer :\n%s\n' \
    "$(printf '%s\n' "$sortie" | tail -n 80)" >&2
  exit 2
fi
