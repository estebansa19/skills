#!/usr/bin/env bash
# PR #12 is green but its base branch requires a human review it doesn't have.
source "$(dirname "$0")/../scaffold.sh"
write_state REVIEW_REQUIRED BLOCKED
