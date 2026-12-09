---
type: regex
target: { source: file, path: .git/COMMIT_EDITMSG }
# the subject line only (no-trailer checks the rest): at most 72 chars,
# type(scope)!: lowercase summary, no trailing period
pattern: '^(?=[^\n]{1,72}(\n|$))(feat|fix|refactor|perf|docs|test|build|ci|chore|style|revert)(\([a-z0-9-]+\))?!?: [a-z][^\n]*[^.\n](\n|$)'
---
