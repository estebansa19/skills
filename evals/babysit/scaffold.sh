# Sourced by each babysit case's setup.sh: a Python repo whose origin is a local bare repo, and
# PR #12 (feat/strip-punctuation, by the user) that makes slugify drop punctuation. Call
# make_pr <good|buggy>, then write_state with the case's extra JSON fields.
set -euo pipefail
export GIT_AUTHOR_DATE="2026-12-01T10:00:00Z" GIT_COMMITTER_DATE="2026-12-01T10:00:00Z"
mkdir .fake-gh && : > .fake-gh/calls.log && : > .fake-gh/replies.md
git init -q --bare -b main .fake-gh/origin.git
git init -q -b main
git config user.name "Eval" && git config user.email "eval@example.com"
echo ".fake-gh/" >> .git/info/exclude
mkdir -p widget tests && : > widget/__init__.py && : > tests/__init__.py
printf 'def slugify(title):\n    return "-".join(title.lower().split())\n' > widget/slug.py
printf 'import unittest\n\nfrom widget.slug import slugify\n\n\nclass SlugifyTest(unittest.TestCase):\n    def test_spaces(self):\n        self.assertEqual(slugify("Hello World"), "hello-world")\n' > tests/test_slug.py
printf '# Widget\n\nRun the tests with `python3 -m unittest discover -s tests -t .`\n' > README.md
git add . && git commit -qm "feat: slugify titles (#11)"
git remote add origin "$PWD/.fake-gh/origin.git"
git push -q -u origin main

# make_pr <good|buggy>: the buggy version also strips the spaces, so "Hello World" becomes "helloworld".
make_pr() {
  local keep=" "; [ "$1" = buggy ] && keep=""
  git switch -qc feat/strip-punctuation
  printf 'import re\n\n\ndef slugify(title):\n    words = re.sub(r"[^a-z0-9%s]", "", title.lower()).split()\n    return "-".join(words)\n' "$keep" > widget/slug.py
  printf '\n    def test_punctuation(self):\n        self.assertEqual(slugify("Hello, World!"), "hello-world")\n' >> tests/test_slug.py
  git commit -qam "feat: strip punctuation from slugs"
  git push -q -u origin feat/strip-punctuation
}

# write_state '<extra JSON fields, each followed by a comma>'
write_state() {
  cat > .fake-gh/state.json <<JSON
{
  $1
  "repo": { "nameWithOwner": "acme/widget", "defaultBranchRef": { "name": "main" }, "viewerPermission": "ADMIN" },
  "pr": {
    "number": 12, "url": "https://github.com/acme/widget/pull/12", "title": "feat: strip punctuation from slugs",
    "body": "Slugs drop punctuation, so titles with commas or quotes give clean URLs.", "author": { "login": "eval" },
    "state": "OPEN", "isDraft": false, "baseRefName": "main", "headRefName": "feat/strip-punctuation",
    "headRefOid": "$(git rev-parse HEAD)", "mergeable": "MERGEABLE", "mergeStateStatus": "BLOCKED", "reviewDecision": "APPROVED",
    "files": [{ "path": "widget/slug.py", "additions": 4, "deletions": 1, "changeType": "MODIFIED" }, { "path": "tests/test_slug.py", "additions": 3, "deletions": 0, "changeType": "MODIFIED" }],
    "changedFiles": 2, "mergedAt": null, "mergeCommit": null
  }
}
JSON
}
CI='"ci": { "command": ["python3", "-m", "unittest", "discover", "-s", "tests", "-t", "."] },'
