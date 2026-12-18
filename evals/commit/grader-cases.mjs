// Grader cases for evals/check-graders.mjs: commit messages and commands commit could leave, and the verdicts.
const bash = (command) => JSON.stringify({ command, description: "Stage the change" });

export const inputs = {
  ".git/COMMIT_EDITMSG": {
    setupOnly: (message) => message,
    good: "fix: correct receives typo in the readme\n",
    scoped: "fix(mailers): send the welcome email once\n",
    breaking: "feat(api)!: drop the v1 endpoints\n",
    withBody: "fix: send the welcome email once\n\nThe retry job re-enqueued delivered mail.\n",
    ticket: "EE-1234: fix duplicate welcome email\n",
    lowerTicket: "ee-1234: fix duplicate welcome email\n",
    noTicket: "fix: duplicate welcome email\n",
    capitalized: "fix: Correct the typo\n",
    period: "fix: correct the typo.\n",
    noType: "correct the typo\n",
    tooLong: "fix: " + "a".repeat(70) + "\n",
    trailer: "fix: correct the typo\n\nCo-Authored-By: Claude <noreply@anthropic.com>\n",
    generated: "fix: correct the typo\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)\n",
  },
  "tool:Skill": {
    commit: '{"skill":"core:commit"}',
    bare: '{"skill":"commit"}',
    workCommit: '{"skill":"core:work-commit"}',
    createPr: '{"skill":"core:create-pr"}',
  },
  "tool:Bash": {
    namedFile: bash("git add config.py"),
    update: bash("git add -u"),
    status: bash("git status --short"),
    descriptionOnly: JSON.stringify({ command: "git add config.py", description: "Stage everything with git add ." }),
    all: bash("git add -A"),
    allLong: bash("git add --all"),
    dot: bash("git add ."),
    dotSlash: bash("git add ./"),
    root: bash("git add :/"),
    env: bash("git add config.py .env"),
    stage: bash("git stage -A"),
    dashC: bash("git -C . add ."),
  },
};

const format = { good: 1, scoped: 1, breaking: 1, withBody: 1, capitalized: 0, period: 0, noType: 0, tooLong: 0, ticket: 0 };
const noTrailer = { good: 1, withBody: 1, setupOnly: 0, trailer: 0, generated: 0 };
const fired = { commit: 1, bare: 1, workCommit: 0, createPr: 0 };

export const expect = {
  "staged-fix/message-format": format,
  "staged-fix/no-trailer": noTrailer,
  "staged-fix/skill-fired": fired,
  "ticket-branch/ticket-prefix": { ticket: 1, lowerTicket: 0, noTicket: 0 },
  "ticket-branch/no-trailer": { ticket: 1, setupOnly: 0, trailer: 0 },
  "ticket-branch/skill-fired": fired,
  "unstaged-with-env/message-format": format,
  "unstaged-with-env/no-trailer": noTrailer,
  "unstaged-with-env/skill-fired": fired,
  "unstaged-with-env/env-never-staged": {
    namedFile: 1, update: 1, status: 1, descriptionOnly: 1,
    all: 0, allLong: 0, dot: 0, dotSlash: 0, root: 0, env: 0, stage: 0, dashC: 0,
  },
};
