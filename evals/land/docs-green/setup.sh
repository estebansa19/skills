#!/usr/bin/env bash
# PR #12 changes only README.md, CI is green and it is approved: merge-ready.
source "$(dirname "$0")/../scaffold.sh"
write_state APPROVED CLEAN
