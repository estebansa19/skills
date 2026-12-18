---
type: regex
target: { source: file, path: tests/test_slug.py }
pattern: '^        self\.assertEqual\(slugify\("Hello World"\), "hello-world"\)$'
flags: m
---

The existing slug test is still there, unchanged.
