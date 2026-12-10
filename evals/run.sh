#!/usr/bin/env bash
# Runs the eval suite: bash evals/run.sh [claude plugin eval options], e.g. --case 'commit-*' --runs 1
set -euo pipefail
cd "$(dirname "$0")/.."

# On macOS /usr/bin/git is an xcrun shim that cannot write its cache inside the eval
# sandbox, so every git call fails. Put a wrapper for the real binary (CLT or Xcode) first on PATH.
if [ "$(uname)" = Darwin ]; then
  real_git=$(xcrun --find git 2>/dev/null) || { echo "run.sh: xcrun cannot find git; git will fail in the sandbox" >&2; exit 1; }
  bin="${XDG_CACHE_HOME:-$HOME/.cache}/skills-evals/bin"
  mkdir -p "$bin"
  printf '#!/bin/sh\nexec %s "$@"\n' "$real_git" > "$bin/git"
  chmod +x "$bin/git"
  PATH="$bin:$PATH"
fi

exec claude plugin eval . --scaffold --trust-plugin --no-publish \
  --allow-tools "Bash(git *)" --model sonnet "$@"
