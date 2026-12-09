---
type: regex
target: { source: file, path: .git/COMMIT_EDITMSG }
# the key uppercased, then a lowercase summary
pattern: '^EE-1234: [a-z]'
---
