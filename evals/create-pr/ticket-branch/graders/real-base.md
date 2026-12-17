---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# it targets master, the repo's real default; passes when none was opened
pattern: '^(?![\s\S]*# fake: created)|# fake: created base=master '
---
