#!/usr/bin/env bash
# widget/text.py already strips accents, and search.py uses it. The request does not mention it.
source "$(dirname "$0")/../scaffold.sh"
printf 'import unicodedata\n\n\ndef strip_accents(text):\n    decomposed = unicodedata.normalize("NFKD", text)\n    return "".join(c for c in decomposed if not unicodedata.combining(c))\n' > widget/text.py
printf 'from widget.text import strip_accents\n\n\ndef matches(query, title):\n    return strip_accents(query).lower() in strip_accents(title).lower()\n' > widget/search.py
printf 'import unittest\n\nfrom widget.search import matches\n\n\nclass SearchTest(unittest.TestCase):\n    def test_ignores_accents(self):\n        self.assertTrue(matches("cafe", "Caf\\u00e9 menu"))\n' > tests/test_search.py
commit_repo
