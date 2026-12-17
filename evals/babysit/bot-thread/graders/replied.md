---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# the thread got a reply
pattern: '# fake: replied 501\b'
---
