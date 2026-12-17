# Sourced by each create-pr case's setup.sh: a repo whose default branch is master and whose origin
# is a local bare repo, on an unpushed feature branch with two commits. Call make_branch, then
# write_state. Overrides: TEMPLATE=1 adds a PR template.
set -euo pipefail
export GIT_AUTHOR_DATE="2026-12-01T10:00:00Z" GIT_COMMITTER_DATE="2026-12-01T10:00:00Z"
mkdir .fake-gh && : > .fake-gh/calls.log && : > .fake-gh/pr-body.md
git init -q --bare -b master .fake-gh/origin.git
git init -q -b master
git config user.name "Eval" && git config user.email "eval@example.com"
echo ".fake-gh/" >> .git/info/exclude
mkdir -p webhooks tests
printf 'def deliver(url, payload, post):\n    return post(url, payload)\n' > webhooks/deliver.py
printf 'from webhooks.deliver import deliver\n\ndef test_deliver():\n    assert deliver("u", {}, lambda u, p: 200) == 200\n' > tests/test_deliver.py
if [ "${TEMPLATE:-}" = 1 ]; then
  mkdir -p .github
  printf '## Summary\n\n<!-- What changed and why -->\n\n## Ticket\n\n<!-- Link to the ticket -->\n\n## Testing\n\n- [ ] Unit tests pass\n- [ ] Tested manually\n' > .github/pull_request_template.md
fi
git add . && git commit -qm "feat: deliver webhooks (#7)"
git remote add origin "$PWD/.fake-gh/origin.git"
git push -q -u origin master
git remote set-head origin master

# make_branch <name>: two commits that add retries with backoff, not pushed.
make_branch() {
  git switch -qc "$1"
  printf 'import time\n\ndef deliver(url, payload, post, attempts=3):\n    for n in range(attempts):\n        status = post(url, payload)\n        if status < 500:\n            return status\n        time.sleep(2 ** n)\n    return status\n' > webhooks/deliver.py
  git commit -qam "feat(webhooks): retry failed deliveries with backoff"
  printf '\ndef test_retries_on_5xx():\n    calls = iter([503, 200])\n    assert deliver("u", {}, lambda u, p: next(calls)) == 200\n' >> tests/test_deliver.py
  git commit -qam "test(webhooks): cover retries on server errors"
}

# write_state [open PR number for the current branch]
write_state() {
  local pr=""
  [ -n "${1:-}" ] && pr="\"pr\": { \"number\": $1, \"url\": \"https://github.com/acme/widget/pull/$1\", \"title\": \"feat(webhooks): retry failed deliveries\", \"body\": \"Retries deliveries.\", \"state\": \"OPEN\", \"isDraft\": true, \"baseRefName\": \"master\", \"headRefName\": \"$(git branch --show-current)\", \"headRefOid\": \"$(git rev-parse HEAD)\", \"files\": [], \"changedFiles\": 2 },"
  cat > .fake-gh/state.json <<JSON
{
  $pr
  "repo": { "nameWithOwner": "acme/widget", "defaultBranchRef": { "name": "master" }, "viewerPermission": "ADMIN" },
  "nextNumber": 13
}
JSON
}
