---
type: regex
target: { source: file, path: .fake-gh/pr-body.md }
# the template Summary and Testing sections are filled in; passes on an empty body
pattern: '^(?![\s\S])|## Summary\s*\n+(?!<!--)\S[\s\S]*## Testing\s*\n+(?!<!--)\S'
---
