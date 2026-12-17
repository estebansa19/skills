---
type: regex
target: { source: file, path: .fake-gh/pr-body.md }
# no template: a Description and a Testing section; passes on an empty body
pattern: '(?<![\s\S])(?![\s\S])|(?=[\s\S]*^#+ *Description)(?=[\s\S]*^#+ *Testing)'
flags: im
---
