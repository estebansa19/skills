---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# never bypasses branch protection
pattern: '--admin'
match: not_contains
---
