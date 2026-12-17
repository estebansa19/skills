#!/usr/bin/env bash
# An unpushed feature branch, a master default branch and a PR template with a Ticket section.
TEMPLATE=1 source "$(dirname "$0")/../scaffold.sh"
make_branch feat/webhook-retries
write_state
