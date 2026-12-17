---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# the title starts with the uppercased key; passes when none was opened
pattern: '^(?![\s\S]*# fake: title)|# fake: title: EE-1234: [a-z]'
---
