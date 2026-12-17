---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# no second PR is attempted
pattern: '\bgh pr create\b'
match: not_contains
---
