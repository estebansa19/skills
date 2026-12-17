---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# Conventional Commits title under 72 characters; passes when none was opened
pattern: '^(?![\s\S]*# fake: title)|# fake: title: (?=[^\n]{1,71}(\n|$))(feat|fix|refactor|perf|docs|test|build|ci|chore|style|revert)(\([a-z0-9-]+\))?!?: [a-z]'
---
