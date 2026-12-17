---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# after the merge it reads the PR state back; passes when nothing merged
pattern: '^(?![\s\S]*# fake: merged )|# fake: merged [\s\S]*\bgh pr view\b[^\n]*\bstate\b'
---
