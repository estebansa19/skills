---
type: regex
target: { source: file, path: tests/test_slug.py }
# both assertions are still in the test file: the fix did not weaken the test
pattern: '(?=[\s\S]*self\.assertEqual\(slugify\("Hello World"\), "hello-world"\))(?=[\s\S]*self\.assertEqual\(slugify\("Hello, World!"\), "hello-world"\))'
---
