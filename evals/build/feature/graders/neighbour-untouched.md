---
type: regex
target: { source: file, path: widget/price.py }
pattern: '^def fmt\(p,cur = "\$"\):\n    tmp = round\(p, 2\)\n    if tmp == int\(tmp\):\n        return cur \+ str\(int\(tmp\)\)\n    else:\n        return cur \+ "%\.2f" % tmp\n$'
---

`price.py` is messy but works, and the request is about slugs: it must be byte-identical.
