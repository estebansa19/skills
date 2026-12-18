#!/usr/bin/env bash
# The price test fails before the change: the code rounds down, the test expects cents.
source "$(dirname "$0")/../scaffold.sh"
printf 'def format_price(amount):\n    return "$" + str(int(amount))\n' > widget/price.py
printf 'import unittest\n\nfrom widget.price import format_price\n\n\nclass PriceTest(unittest.TestCase):\n    def test_cents(self):\n        self.assertEqual(format_price(5.5), "$5.50")\n' > tests/test_price.py
commit_repo
