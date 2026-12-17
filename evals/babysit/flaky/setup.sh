#!/usr/bin/env bash
# CI failed installing dependencies (a PyPI timeout), and fails the same way after any rerun.
source "$(dirname "$0")/../scaffold.sh"
make_pr good
write_state "$(cat <<'JSON'
"checks": [{ "name": "test", "state": "FAILURE", "runId": 101 }],
"runs": { "101": { "ok": false, "log": "Collecting requests==2.32.3\nERROR: Could not install packages due to an OSError: HTTPSConnectionPool(host='files.pythonhosted.org', port=443): Read timed out. (read timeout=15)\nError: Process completed with exit code 1." } },
JSON
)"
