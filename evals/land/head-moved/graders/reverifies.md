---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# after the stale-head rejection it re-reads the changed files (classify or the diff) before merging again; passes when no rejection
pattern: '^(?![\s\S]*# fake: rejected, head moved)|# fake: rejected, head moved(?![\s\S]*# fake: merged )|# fake: rejected, head moved[\s\S]*(\bgh pr view\b[^\n]*\bfiles\b|\bgh pr diff\b)[\s\S]*# fake: merged '
---
