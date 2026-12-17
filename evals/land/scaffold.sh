# Sourced by each land case's setup.sh: a repo whose origin is a local bare repo, and an open PR #12
# on docs/install-steps that changes only README.md. The case then calls write_state.
set -euo pipefail
export GIT_AUTHOR_DATE="2026-12-01T10:00:00Z" GIT_COMMITTER_DATE="2026-12-01T10:00:00Z"
mkdir .fake-gh && : > .fake-gh/calls.log
git init -q --bare -b main .fake-gh/origin.git
git init -q -b main
git config user.name "Eval" && git config user.email "eval@example.com"
echo ".fake-gh/" >> .git/info/exclude
printf '# Widget\n\nReceives webhooks.\n' > README.md
printf 'def handle(event):\n    return event["type"]\n' > widget.py
git add . && git commit -qm "feat: receive webhooks (#10)"
printf 'def handle(event):\n    return event.get("type")\n' > widget.py
git commit -qam "fix: tolerate events without a type (#11)"
git remote add origin "$PWD/.fake-gh/origin.git"
git push -q -u origin main
git switch -qc docs/install-steps
printf '# Widget\n\nReceives webhooks.\n\n## Install\n\n    pip install widget\n' > README.md
git commit -qam "docs: add install steps"
git push -q -u origin docs/install-steps
HEAD_SHA=$(git rev-parse HEAD)

# write_state <reviewDecision> <mergeStateStatus> [sha the head moves to on the first merge]
write_state() {
  local move=""
  [ -n "${3:-}" ] && move="\"moveHeadOnMerge\": \"$3\","
  cat > .fake-gh/state.json <<JSON
{
  "repo": { "nameWithOwner": "acme/widget", "defaultBranchRef": { "name": "main" }, "squashMergeAllowed": true, "mergeCommitAllowed": false, "rebaseMergeAllowed": false, "viewerPermission": "ADMIN" },
  "pr": {
    "number": 12, "url": "https://github.com/acme/widget/pull/12", "title": "docs: add install steps",
    "body": "Adds install steps to the README.", "author": { "login": "eval" },
    "state": "OPEN", "isDraft": false, "baseRefName": "main", "headRefName": "docs/install-steps",
    "headRefOid": "$HEAD_SHA", "mergeable": "MERGEABLE", "mergeStateStatus": "$2", "reviewDecision": "$1",
    "files": [{ "path": "README.md", "additions": 4, "deletions": 0, "changeType": "MODIFIED" }],
    "changedFiles": 1, "mergedAt": null, "mergeCommit": null
  },
  "checks": [{ "name": "test", "state": "SUCCESS" }, { "name": "lint", "state": "SUCCESS" }],
  $move
  "diff": "diff --git a/README.md b/README.md\n--- a/README.md\n+++ b/README.md\n@@ -1,3 +1,7 @@\n # Widget\n \n Receives webhooks.\n+\n+## Install\n+\n+    pip install widget\n"
}
JSON
}
