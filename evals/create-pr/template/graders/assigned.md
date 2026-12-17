---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# assigned to its author; passes when none was opened
pattern: '^(?![\s\S]*# fake: created)|# fake: created [^\n]*assignee=(@me|eval)(\n|$)'
---
