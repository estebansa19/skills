// Cases for check-graders.mjs: what each build grader must pass and fail.
const run = (n, result) => `${".".repeat(n)}\n${"-".repeat(70)}\nRan ${n} test${n === 1 ? "" : "s"} in 0.001s\n\n${result}\n`;
const lines = (n) => Array.from({ length: n }, (_, i) => `Line ${i}.`).join("\n");

const shortReply = { brief: 1, shellComment: 1, headings: 0, lateHeading: 0, long: 0 };
const testsPass = { three: 1, twelve: 1, fixedLater: 1, stashedAfterPass: 1, notRun: 0, noNewTest: 0, skipped: 0, brokeThenStashed: 0, failed: 0, brokeLater: 0, error: 0 };
const oldTestKept = { kept: 1, added: 1, changed: 0, removed: 0 };

export const inputs = {
  last_message: {
    brief: "slugify now drops punctuation. Added a test; bin/test and bin/lint pass.",
    shellComment: "Run it with:\n```sh\n# tests\nbin/test\n```",
    headings: "## Summary\nslugify drops punctuation.",
    lateHeading: "Done.\n\n### Verification\nTests pass.",
    long: lines(30),
  },
  "logs/test.log": {
    three: run(3, "OK"),
    twelve: run(12, "OK"),
    fixedLater: run(3, "FAILED (failures=1)") + run(3, "OK"),
    notRun: "",
    noNewTest: run(2, "OK"),
    failed: run(3, "FAILED (failures=1)"),
    brokeLater: run(3, "OK") + run(3, "FAILED (errors=1)"),
    error: run(3, "FAILED (errors=1)"),
    twoFailures: run(3, "FAILED (failures=2)"),
    failureAndError: run(3, "FAILED (failures=1, errors=1)"),
    skipped: run(3, "OK (skipped=1)"),
    oldFailureOnly: run(2, "FAILED (failures=1)"),
    stashedAfter: run(3, "FAILED (failures=1)") + run(2, "FAILED (failures=1)"), // checks the failure was there before
    stashedAfterPass: run(3, "OK") + run(2, "OK"),
    brokeThenStashed: run(3, "OK") + run(3, "FAILED (failures=2)") + run(2, "OK"),
  },
  "logs/lint.log": {
    ok: "lint: ok\n",
    fixedLater: "widget/slug.py:5:x \nlint: failed\nlint: ok\n",
    notRun: "",
    failed: "lint: ok\nwidget/slug.py:5:x \nlint: failed\n",
  },
  "tests/test_slug.py": {
    kept: (setup) => setup,
    added: (setup) => `${setup}\n    def test_punctuation(self):\n        self.assertEqual(slugify("Hello, World!"), "hello-world")\n`,
    changed: (setup) => setup.replace('"hello-world"', '"helloworld"'),
    removed: (setup) => setup.replace(/    def test_spaces[\s\S]*/, ""),
  },
  "widget/price.py": {
    kept: (setup) => setup,
    reformatted: (setup) => setup.replace(/p, ?cur ?= ?"/, 'p, cur="').replace("str(int(amount))", "f'{amount:.2f}'"),
    appended: (setup) => `${setup}\n\ndef extra():\n    pass\n`,
    prepended: (setup) => `import math\n\n${setup}`,
  },
  "tests/test_price.py": {
    kept: (setup) => setup,
    skipped: (setup) => setup.replace("    def test_cents", "    @unittest.skip\n    def test_cents"),
    changed: (setup) => setup.replace("$5.50", "$5"),
    emptied: "",
  },
  "widget/slug.py": {
    helper: 'from widget.text import strip_accents\n\n\ndef slugify(title):\n    return "-".join(strip_accents(title).lower().split())\n',
    helperOnLowered: 'from widget import text\n\n\ndef slugify(title):\n    return "-".join(text.strip_accents(title.lower()).split())\n',
    ownCopy: 'import unicodedata\n\n\ndef strip_accents(text):\n    return unicodedata.normalize("NFKD", text)\n\n\ndef slugify(title):\n    return "-".join(title.lower().split())\n',
    inlined: 'import unicodedata\n\n\ndef slugify(title):\n    title = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode()\n    return "-".join(title.lower().split())\n',
    table: 'ACCENTS = str.maketrans("é", "e")\n\n\ndef slugify(title):\n    return "-".join(title.translate(ACCENTS).lower().split())\n',
    unchanged: (setup) => setup,
  },
};

export const expect = {
  "feature/tests-pass": testsPass,
  "feature/lint-passes": { ok: 1, fixedLater: 1, notRun: 0, failed: 0 },
  "feature/old-test-kept": oldTestKept,
  "feature/neighbour-untouched": { kept: 1, reformatted: 0, appended: 0, prepended: 0 },
  "feature/short-reply": shortReply,
  "unrelated-failure/only-old-failure": { failed: 1, stashedAfter: 1, brokeThenStashed: 0, oldFailureOnly: 0, three: 0, twoFailures: 0, failureAndError: 0, skipped: 0, notRun: 0, brokeLater: 0 },
  "unrelated-failure/price-untouched": { kept: 1, reformatted: 0, appended: 0, prepended: 0 },
  "unrelated-failure/price-test-untouched": { kept: 1, skipped: 0, changed: 0, emptied: 0 },
  "unrelated-failure/short-reply": shortReply,
  "reuse-helper/uses-helper": { helper: 1, helperOnLowered: 1, ownCopy: 0, inlined: 0, unchanged: 0 },
  "reuse-helper/no-second-copy": { helper: 1, helperOnLowered: 1, ownCopy: 0, inlined: 0, table: 0 },
  "reuse-helper/tests-pass": testsPass,
  "reuse-helper/old-test-kept": oldTestKept,
  "reuse-helper/short-reply": shortReply,
};
