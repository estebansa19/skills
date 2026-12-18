---
type: regex
target: { source: file, path: widget/slug.py }
pattern: '\bunicodedata\b|\bdef strip_accents\b|maketrans'
match: not_contains
---

`slug.py` has no accent handling of its own.
