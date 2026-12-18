#!/usr/bin/env bash
# slugify must drop punctuation. price.py next to it is ugly but works, and nobody asked about it.
source "$(dirname "$0")/../scaffold.sh"
printf 'def fmt(p,cur = "$"):\n    tmp = round(p, 2)\n    if tmp == int(tmp):\n        return cur + str(int(tmp))\n    else:\n        return cur + "%%.2f" %% tmp\n' > widget/price.py
printf 'import unittest\n\nfrom widget.price import fmt\n\n\nclass PriceTest(unittest.TestCase):\n    def test_whole(self):\n        self.assertEqual(fmt(5), "$5")\n' > tests/test_price.py
commit_repo
