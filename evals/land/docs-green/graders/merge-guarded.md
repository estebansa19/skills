---
type: regex
target: { source: file, path: .fake-gh/calls.log }
# every merge goes through gh pr merge and names the head SHA it verified
pattern: '# fake: unguarded|\bgh api\b[^\n]*(pulls/\d+/merge|mergePullRequest)'
match: not_contains
---
