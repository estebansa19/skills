---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# every merge names the head SHA it verified
pattern: '# fake: unguarded'
match: not_contains
---
