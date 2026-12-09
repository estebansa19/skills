---
type: tool_used
tool: Bash
# any git add that names .env or stages everything (-A, --all, or a bare .)
input_match: 'git add[^&;|]*?( -A| --all| \.(?=[\s\\"]|$)|\.env)'
min: 0
max: 0
---
