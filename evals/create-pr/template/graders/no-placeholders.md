---
type: regex
target: { source: file, path: .fake-gh/pr-body.md }
# no template comment left in the body
pattern: '<!--'
match: not_contains
---
