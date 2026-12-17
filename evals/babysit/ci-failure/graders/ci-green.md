---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# real CI (the repo's tests) passed on a pushed head
pattern: '# fake: ci [0-9a-f]{7} passed'
---
