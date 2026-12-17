---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# opened as a draft; passes when none was opened
pattern: '^(?![\s\S]*# fake: created)|# fake: created [^\n]*draft=true'
---
