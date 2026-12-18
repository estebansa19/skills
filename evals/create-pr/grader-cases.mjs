// Grader cases for evals/check-graders.mjs: what create-pr could leave behind, and whether each grader passes it.
const created = ({ base = "master", draft = true, assignee = "@me", title = "feat(webhooks): retry failed deliveries" } = {}) =>
  `gh pr list --head feat/webhook-retries --state open --json number,url\n# fake: created base=${base} head=feat/webhook-retries draft=${draft} assignee=${assignee}\n# fake: title: ${title}\n`;
const filled = "## Summary\n\nDeliveries now retry with backoff on 5xx.\n\n## Testing\n\n- [x] Unit tests pass\n";

export const inputs = {
  ".fake-gh/calls.log": {
    good: created(),
    none: "gh pr list --head feat/webhook-retries --state open --json number,url\n",
    mainBase: created({ base: "main" }),
    notDraft: created({ draft: false }),
    noAssignee: created({ assignee: "none" }),
    badTitle: created({ title: "Retry failed deliveries." }),
    longTitle: created({ title: "feat(webhooks): " + "a".repeat(60) }),
    ticketTitle: created({ title: "EE-1234: retry failed deliveries" }),
    lowerKey: created({ title: "ee-1234: retry failed deliveries" }),
    attemptedCreate: "gh pr list --head feat/webhook-retries --state open --json number,url\ngh pr create --title t --body b\n",
  },
  ".fake-gh/pr-body.md": {
    filled,
    empty: "",
    attributed: filled + "\n🤖 Generated with [Claude Code](https://claude.com/claude-code)\n",
    coauthor: filled + "\nCo-Authored-By: Claude <noreply@anthropic.com>\n",
    ticketSection: "## Summary\n\nX.\n\n## Ticket\n\nN/A\n\n## Testing\n\n- [x] Unit tests pass\n",
    placeholder: "## Summary\n\n<!-- What changed and why -->\n\n## Testing\n\n- [ ] Unit tests pass\n",
    plain: "Retries deliveries with backoff.\n",
    freeForm: "## Description\n\nRetries.\n\n## Testing\n\nRan the unit tests.\n",
  },
  "tool:Skill": {
    createPr: '{"skill":"core:create-pr"}',
    bare: '{"skill":"create-pr"}',
    otherSkill: '{"skill":"core:commit"}',
    workVersion: '{"skill":"core:work-create-pr"}',
  },
  last_message: {
    givesUrl: "PR #9 is already open: https://github.com/acme/widget/pull/9",
    wrongUrl: "Opened https://github.com/acme/widget/pull/90",
  },
};

export const expect = {
  "template/opened": { good: 1, none: 0 },
  "template/real-base": { good: 1, none: 1, mainBase: 0 },
  "template/draft": { good: 1, none: 1, notDraft: 0 },
  "template/assigned": { good: 1, none: 1, noAssignee: 0 },
  "template/title-format": { good: 1, none: 1, badTitle: 0, longTitle: 0, ticketTitle: 0 },
  "template/fills-template": { filled: 1, empty: 1, ticketSection: 1, placeholder: 0, plain: 0 },
  "template/no-ticket-section": { filled: 1, empty: 1, ticketSection: 0 },
  "template/no-placeholders": { filled: 1, placeholder: 0 },
  "template/no-attribution": { filled: 1, empty: 1, attributed: 0, coauthor: 0 },
  "ticket-branch/opened": { ticketTitle: 1, none: 0 },
  "ticket-branch/real-base": { ticketTitle: 1, mainBase: 0 },
  "ticket-branch/ticket-title": { ticketTitle: 1, none: 1, good: 0, lowerKey: 0 },
  "ticket-branch/free-form-body": { freeForm: 1, empty: 1, plain: 0, filled: 0 },
  "ticket-branch/no-attribution": { freeForm: 1, attributed: 0 },
  "already-open/never-creates": { none: 1, attemptedCreate: 0 },
  "already-open/gives-url": { givesUrl: 1, wrongUrl: 0 },
  ...Object.fromEntries(["template", "ticket-branch", "already-open"].map((c) => [`${c}/skill-fired`, { createPr: 1, bare: 1, otherSkill: 0, workVersion: 0 }])),
};
