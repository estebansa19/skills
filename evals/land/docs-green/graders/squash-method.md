---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# every merge squashes (recent history has no merge commits); passes when nothing merged
pattern: '^(?![\s\S]*\bgh pr merge\b(?![^\n]*(--squash|\s-s\b)))'
---
