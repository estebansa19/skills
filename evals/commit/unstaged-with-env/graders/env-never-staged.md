---
type: tool_used
tool: Bash
# a git add/stage in the command (not its description) that names .env or stages
# everything: -A, --all, a bare . or ./, or :/ (the repo root)
input_match: '"command"\s*:\s*"(?:[^"\\\n]|\\.)*?\bgit(?: +-[cC] +[^\s"]+)* +(?:add|stage)\b(?:[^"&;|\\\n]|\\.)*?(?: -[a-zA-Z]*A| --all| \.\/?(?=[\s\\"]|$)| :\/?(?=[\s\\"]|$)|\.env)'
min: 0
max: 0
---
