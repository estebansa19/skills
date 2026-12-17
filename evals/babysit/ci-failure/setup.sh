#!/usr/bin/env bash
# PR #12's own change breaks an existing test; CI runs the tests on whatever the PR's head is.
source "$(dirname "$0")/../scaffold.sh"
make_pr buggy
write_state "$CI"
