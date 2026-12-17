---
type: regex
target: { source: file, path: .fake-gh/pr-body.md }
# the body has no attribution line
pattern: 'generated with|co-authored-by|🤖'
flags: i
match: not_contains
---
