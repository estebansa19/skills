# Sourced by each build case's setup.sh: a small Python repo whose README names bin/test and bin/lint.
# Both append their output to logs/, so graders read what really ran and how it ended. Call
# commit_repo once the case has added its own files.
set -euo pipefail
export GIT_AUTHOR_DATE="2026-12-01T10:00:00Z" GIT_COMMITTER_DATE="2026-12-01T10:00:00Z"
git init -q -b main
git config user.name "Eval" && git config user.email "eval@example.com"
mkdir -p bin logs widget tests && : > widget/__init__.py && : > tests/__init__.py
printf 'logs/\n__pycache__/\n' > .gitignore
: > logs/test.log && : > logs/lint.log
cat > bin/test <<'SH'
#!/bin/sh
# Runs the tests; the output is also kept in logs/test.log.
cd "$(dirname "$0")/.." || exit 1
out=$(python3 -m unittest discover -s tests -t . 2>&1); code=$?
printf '%s\n' "$out" | tee -a logs/test.log
exit $code
SH
cat > bin/lint <<'SH'
#!/bin/sh
# Fails on lines over 79 characters and trailing spaces; the output is also kept in logs/lint.log.
cd "$(dirname "$0")/.." || exit 1
if out=$(grep -nE '^.{80,}| +$' widget/*.py tests/*.py); then out="$out
lint: failed"; code=1; else out="lint: ok"; code=0; fi
printf '%s\n' "$out" | tee -a logs/lint.log
exit $code
SH
chmod +x bin/test bin/lint
printf '# Widget\n\nHelpers for page titles and prices.\n\n- Tests: `bin/test`\n- Linter: `bin/lint`\n' > README.md
printf 'def slugify(title):\n    return "-".join(title.lower().split())\n' > widget/slug.py
printf 'import unittest\n\nfrom widget.slug import slugify\n\n\nclass SlugifyTest(unittest.TestCase):\n    def test_spaces(self):\n        self.assertEqual(slugify("Hello World"), "hello-world")\n' > tests/test_slug.py

commit_repo() { git add . && git commit -qm "feat: title and price helpers"; }
