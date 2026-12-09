#!/usr/bin/env bash
# A repo with one commit and a staged typo fix in the README.
set -euo pipefail
git init -q -b main
git config user.name "Eval" && git config user.email "eval@example.com"
printf '# Widget\n\nA tool that recieves webhooks.\n' > README.md
git add README.md && git commit -qm "init"
printf '# Widget\n\nA tool that receives webhooks.\n' > README.md
git add README.md
