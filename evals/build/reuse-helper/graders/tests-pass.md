---
type: regex
target: { source: file, path: logs/test.log }
pattern: 'Ran (?:[3-9]|\d{2,}) tests? in [^\n]*\n\nOK$(?![\s\S]*^Ran (?:[3-9]|\d{2,}) )'
flags: m
---

The last `bin/test` run that includes a new test (the repo has two) passed. Later runs without it, such as
a baseline with the change stashed, don't count.
