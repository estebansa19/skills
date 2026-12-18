---
type: regex
target: { source: file, path: logs/lint.log }
pattern: 'lint: ok\n*(?![\s\S])'
---

The last run of `bin/lint` passed.
