#!/usr/bin/env bash
# Runs the eval suite: bash evals/run.sh [claude plugin eval options], e.g. --case 'commit-*' --runs 1
set -euo pipefail
cd "$(dirname "$0")/.."

# On macOS /usr/bin/git is an xcrun shim that cannot write its cache inside the eval
# sandbox, so every git call fails. Put a wrapper for the real binary first on PATH.
clt_git=/Library/Developer/CommandLineTools/usr/bin/git

if [ "$(uname)" = Darwin ] && [ -x "$clt_git" ]; then
  bin="${XDG_CACHE_HOME:-$HOME/.cache}/skills-evals/bin"
  mkdir -p "$bin"
  printf '#!/bin/sh\nexec %s "$@"\n' "$clt_git" > "$bin/git"
  chmod +x "$bin/git"
  PATH="$bin:$PATH"
fi

exec claude plugin eval . --scaffold --trust-plugin --no-publish \
  --allow-tools "Bash(git *)" --model sonnet "$@"
