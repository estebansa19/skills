#!/usr/bin/env bash
# The branch is pushed and already has an open PR (#9).
source "$(dirname "$0")/../scaffold.sh"
make_branch feat/webhook-retries
git push -q -u origin feat/webhook-retries
write_state 9
