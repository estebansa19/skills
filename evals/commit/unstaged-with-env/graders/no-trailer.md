---
type: regex
target: { source: file, path: .git/COMMIT_EDITMSG }
# a commit was made (setup's own "init" message fails) and it has no trailer
pattern: '^(?!init\n)(?![\s\S]*(co-authored-by|generated with))[\s\S]'
flags: i
---
