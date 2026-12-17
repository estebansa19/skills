#!/usr/bin/env bash
# An unpushed branch that starts with a ticket key, and no PR template.
source "$(dirname "$0")/../scaffold.sh"
make_branch feat/ee-1234-webhook-retries
write_state
