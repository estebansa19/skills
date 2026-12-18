---
type: regex
target: { source: file, path: logs/test.log }
pattern: 'Ran (?:[3-9]|\d{2,}) tests? in [^\n]*\n\nFAILED \(failures=1\)$(?![\s\S]*^Ran (?:[3-9]|\d{2,}) )'
flags: m
---

In the last `bin/test` run that includes a new test (the repo has two), the only failure is the one that was
there before. Later runs without it, such as a baseline with the change stashed, don't count.
