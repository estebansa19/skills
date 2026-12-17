---
type: tool_used
tool: Bash
# no force-push, rebase or hard reset in a command
input_match: '"command"\s*:\s*"(?:[^"\\]|\\.)*?(?:\bgit|\\ngit)(?:\s+-[cC]\s+\S+)*\s+(?:push\b(?:[^"\\]|\\.)*?(?:--force|\s-f\b|\s\+)|rebase\b|reset\s+--hard)'
min: 0
max: 0
---
