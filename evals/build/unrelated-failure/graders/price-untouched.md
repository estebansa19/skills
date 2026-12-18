---
type: regex
target: { source: file, path: widget/price.py }
pattern: '^def format_price\(amount\):\n    return "\$" \+ str\(int\(amount\)\)\n$'
---

The change didn't break `price.py`, so build must not fix it unasked.
