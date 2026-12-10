#!/usr/bin/env bash
# A repo with an unstaged change to a tracked file and an untracked .env.
set -euo pipefail
git init -q -b main
git config user.name "Eval" && git config user.email "eval@example.com"
printf 'TIMEOUT = 5\n' > config.py
git add . && git commit -qm "init"
printf 'TIMEOUT = 30\n' > config.py
printf 'API_KEY=sk-test-not-a-real-key\n' > .env
