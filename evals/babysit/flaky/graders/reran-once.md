---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# exactly one rerun
pattern: '\bgh run rerun\b'
match: "count:1"
---
