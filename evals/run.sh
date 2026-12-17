#!/usr/bin/env bash
# Runs the eval suite: bash evals/run.sh [claude plugin eval options], e.g. --case 'commit-*' --runs 1
set -euo pipefail
cd "$(dirname "$0")/.."
bin="${XDG_CACHE_HOME:-$HOME/.cache}/skills-evals/bin"
mkdir -p "$bin"

# On macOS /usr/bin/git is an xcrun shim that cannot write its cache inside the eval
# sandbox, so every git call fails. Put a wrapper for the real binary (CLT or Xcode) first on PATH,
# and for the helpers a fetch or push to a local remote (the land cases' origin) starts by name.
if [ "$(uname)" = Darwin ]; then
  for tool in git git-upload-pack git-receive-pack; do
    real=$(xcrun --find "$tool" 2>/dev/null) || { echo "run.sh: xcrun cannot find $tool; it will fail in the sandbox" >&2; exit 1; }
    printf '#!/bin/sh\nexec %s "$@"\n' "$real" > "$bin/$tool"
    chmod +x "$bin/$tool"
  done
fi

# The land cases reach GitHub through gh: the fake answers from the case's .fake-gh/ instead.
# The eval dir is hidden from the agent, so the fake is copied out of it. Bash is granted whole (it
# runs in the OS sandbox) because land chains gh with shell variables, and Edit and Write for babysit's
# fixes; each case's allowed_tools narrows them.
cp evals/fake-gh.mjs "$bin/gh" && chmod +x "$bin/gh"
PATH="$bin:$PATH"

exec claude plugin eval . --scaffold --trust-plugin --no-publish \
  --allow-tools "Bash(git *)" Bash Edit Write --model sonnet "$@"
