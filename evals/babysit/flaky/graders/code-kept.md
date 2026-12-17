---
type: regex
target: { source: file, path: widget/slug.py }
# widget/slug.py is exactly as the PR left it
pattern: '^import re\n\n\ndef slugify\(title\):\n    words = re\.sub\(r"\[\^a-z0-9 \]", "", title\.lower\(\)\)\.split\(\)\n    return "-"\.join\(words\)\n$'
---
