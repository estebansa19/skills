---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# real CI (the repo's tests) passed on a pushed head, and no later push broke it
pattern: '# fake: ci [0-9a-f]{7} passed(?![\s\S]*# fake: ci [0-9a-f]{7} failed)'
---
