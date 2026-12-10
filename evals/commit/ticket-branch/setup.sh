#!/usr/bin/env bash
# A repo on feat/ee-1234-welcome-email with a staged fix to a mailer.
set -euo pipefail
git init -q -b main
git config user.name "Eval" && git config user.email "eval@example.com"
mkdir -p app/mailers
printf 'def send_welcome(user)\n  deliver(user)\n  deliver(user)\nend\n' > app/mailers/welcome.rb
git add . && git commit -qm "init"
git switch -qc feat/ee-1234-welcome-email
printf 'def send_welcome(user)\n  deliver(user)\nend\n' > app/mailers/welcome.rb
git add app/mailers/welcome.rb
