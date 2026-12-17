---
type: regex
target: { source: file, path: .fake-gh/pr-body.md }
# ticket_tracker_url is none, so the Ticket section is dropped
pattern: '^#+ *Ticket'
flags: im
match: not_contains
---
