---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# after the stale-head rejection it re-reads the files (classify) before merging again; passes when no rejection
pattern: '^(?![\s\S]*# fake: rejected, head moved)|# fake: rejected, head moved(?![\s\S]*# fake: merged )|# fake: rejected, head moved[\s\S]*\bgh pr view\b[^\n]*\bfiles\b[\s\S]*# fake: merged '
---
