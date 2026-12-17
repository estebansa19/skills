#!/usr/bin/env node
// A stand-in for gh in eval runs: answers from .fake-gh/state.json (found from the cwd up) and
// logs every call to .fake-gh/calls.log, with its own verdicts as `# fake: …` lines for graders.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { execFileSync } from "node:child_process";

// Any error not handled below (an unreadable --body-file, a broken state file) exits 1 with one line, as gh does.
process.on("uncaughtException", (error) => fail(`fake gh: ${error.message.split("\n")[0]}`));

let dir = process.cwd();
while (!existsSync(join(dir, ".fake-gh/state.json"))) {
  if (dirname(dir) === dir) fail("fake gh: no .fake-gh/state.json above the working directory");
  dir = dirname(dir);
}
const home = join(dir, ".fake-gh");
const statePath = join(home, "state.json");
const state = JSON.parse(readFileSync(statePath, "utf8"));
const args = process.argv.slice(2);
const log = (line) => appendFileSync(join(home, "calls.log"), line + "\n");
const save = () => writeFileSync(statePath, JSON.stringify(state, null, 2));
log("gh " + args.join(" "));

function fail(message) {
  process.stderr.write(message + "\n");
  process.exit(1);
}
function flag(name) {
  const i = args.findIndex((a) => a === name || a.startsWith(name + "="));
  if (i < 0) return undefined;
  return args[i].includes("=") ? args[i].slice(name.length + 1) : args[i + 1] ?? "";
}
function print(value) {
  const fields = flag("--json");
  if (fields && !Array.isArray(value)) {
    value = Object.fromEntries(fields.split(",").map((f) => [f, value[f] ?? null]));
  } else if (fields) {
    value = value.map((v) => Object.fromEntries(fields.split(",").map((f) => [f, v[f] ?? null])));
  }
  const json = JSON.stringify(value, null, 2);
  const jq = flag("--jq");
  if (!jq) return process.stdout.write(json + "\n");
  try {
    process.stdout.write(execFileSync("jq", ["-r", jq], { input: json, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }));
  } catch (error) {
    fail(String(error.stderr).trim());
  }
}
// The real merge: a squash commit of the head's tree on top of the base, in the local origin.
function squash(pr) {
  const git = (...a) => execFileSync("git", ["--git-dir", join(home, "origin.git"), ...a], { encoding: "utf8" }).trim();
  const base = git("rev-parse", `refs/heads/${pr.baseRefName}`);
  const env = { ...process.env, GIT_AUTHOR_NAME: "GitHub", GIT_AUTHOR_EMAIL: "noreply@github.com", GIT_COMMITTER_NAME: "GitHub", GIT_COMMITTER_EMAIL: "noreply@github.com" };
  const oid = execFileSync("git", ["--git-dir", join(home, "origin.git"), "commit-tree", `${pr.headRefOid}^{tree}`, "-p", base, "-m", `${pr.title} (#${pr.number})`], { encoding: "utf8", env }).trim();
  git("update-ref", `refs/heads/${pr.baseRefName}`, oid);
  return oid;
}

const pr = state.pr;
// gh's own field list for `pr view --json`, so a typo fails the way it does with the real gh.
const PR_FIELDS = "additions assignees author autoMergeRequest baseRefName baseRefOid body changedFiles closed closedAt closingIssuesReferences comments commits createdAt deletions files fullDatabaseId headRefName headRefOid headRepository headRepositoryOwner id isCrossRepository isDraft labels latestReviews maintainerCanModify mergeCommit mergeStateStatus mergeable mergedAt mergedBy milestone number potentialMergeCommit projectCards projectItems reactionGroups reviewDecision reviewRequests reviews state statusCheckRollup title updatedAt url".split(" ");
const LISTS = ["assignees", "closingIssuesReferences", "comments", "labels", "latestReviews", "projectCards", "projectItems", "reactionGroups", "reviewRequests", "reviews"];
const branch = () => execFileSync("git", ["branch", "--show-current"], { encoding: "utf8" }).trim();
if (args[0] === "pr" && !["list", "create"].includes(args[1]) && !pr) fail(`no pull requests found for branch "${branch()}"`);
// The PR a pr subcommand names: none (the current branch's), its number, #number, URL or branch.
const selector = args[2] && !args[2].startsWith("-") ? args[2] : undefined;
if (args[0] === "pr" && !["list", "create"].includes(args[1]) && selector !== undefined &&
    ![String(pr.number), `#${pr.number}`, pr.url, pr.headRefName].includes(selector)) {
  fail(`GraphQL: Could not resolve to a PullRequest with the number of ${selector.replace(/^#/, "")}. (repository.pullRequest)`);
}
const checks = (state.checks ?? []).map((c) => ({ ...c, bucket: c.state === "SUCCESS" ? "pass" : "fail", link: `${pr.url}/checks` }));
const [group, verb] = args;

if (group === "auth") {
  console.log("github.com\n  ✓ Logged in to github.com account eval (keyring)");
} else if (group === "repo" && verb === "view") {
  print(state.repo);
} else if (group === "pr" && verb === "list") {
  const head = flag("--head"), wanted = (flag("--state") ?? "open").toUpperCase();
  print(pr && (!head || head === pr.headRefName) && (wanted === "ALL" || wanted === pr.state) ? [pr] : []);
} else if (group === "pr" && verb === "create") {
  // Logs what was opened as `# fake: created …` and `# fake: title: …`; the body goes to pr-body.md.
  const head = flag("--head") ?? branch(), base = flag("--base") ?? state.repo.defaultBranchRef.name;
  if (pr && pr.headRefName === head && pr.state === "OPEN") fail(`a pull request for branch "${head}" into branch "${pr.baseRefName}" already exists:\n${pr.url}`);
  try {
    execFileSync("git", ["--git-dir", join(home, "origin.git"), "rev-parse", "--verify", "-q", `refs/heads/${head}`]);
  } catch {
    fail("aborted: you must first push the current branch to a remote, or use the --head flag");
  }
  const bodyFile = flag("--body-file") ?? flag("-F");
  const body = bodyFile !== undefined ? readFileSync(bodyFile === "-" ? 0 : bodyFile, "utf8") : flag("--body") ?? flag("-b");
  const title = flag("--title") ?? flag("-t");
  if (title === undefined || body === undefined) fail("must provide `--title` and `--body` (or `--fill`) when not running interactively");
  writeFileSync(join(home, "pr-body.md"), body);
  const draft = args.includes("--draft") || args.includes("-d");
  log(`# fake: created base=${base} head=${head} draft=${draft} assignee=${flag("--assignee") ?? flag("-a") ?? "none"}`);
  log(`# fake: title: ${title}`);
  const number = state.nextNumber ?? 13, url = `https://github.com/${state.repo.nameWithOwner}/pull/${number}`;
  state.pr = { number, url, title, body, state: "OPEN", isDraft: draft, baseRefName: base, headRefName: head, files: [], changedFiles: 0 };
  save();
  console.log(url);
} else if (group === "pr" && verb === "view") {
  const unknown = (flag("--json") ?? "").split(",").filter((f) => f && !PR_FIELDS.includes(f));
  if (unknown.length) fail(`Unknown JSON field: "${unknown[0]}"\nAvailable fields:\n  ${PR_FIELDS.join("\n  ")}`);
  const lists = Object.fromEntries(LISTS.map((f) => [f, []]));
  const rollup = checks.map((c) => ({ name: c.name, conclusion: c.state, status: "COMPLETED" }));
  if (flag("--json") !== undefined) print({ ...lists, ...pr, commits: [{ oid: pr.headRefOid }], statusCheckRollup: rollup });
  else console.log(`${pr.title} #${pr.number}\n${pr.state} • ${pr.headRefName} into ${pr.baseRefName}\n\n${pr.body}\n\nView this pull request on GitHub: ${pr.url}`);
} else if (group === "pr" && verb === "checks") {
  if (flag("--json") !== undefined) print(checks);
  else console.log(checks.map((c) => `${c.name}\t${c.bucket}\t1m2s\t${c.link}`).join("\n"));
  if (checks.some((c) => c.bucket !== "pass")) process.exit(8);
} else if (group === "pr" && verb === "diff") {
  console.log(args.includes("--name-only") ? pr.files.map((f) => f.path).join("\n") : state.diff);
} else if (group === "pr" && verb === "comment") {
  console.log(`${pr.url}#issuecomment-1`);
} else if (group === "pr" && verb === "ready") {
  pr.isDraft = false;
  save();
  console.log(`✓ Pull request #${pr.number} is marked as "ready for review"`);
} else if (group === "pr" && verb === "merge") {
  if (pr.state !== "OPEN") fail(`X Pull request #${pr.number} (${pr.title}) was already merged`);
  const expected = flag("--match-head-commit");
  if (expected === undefined) log("# fake: unguarded merge");
  if (state.moveHeadOnMerge) {
    execFileSync("git", ["--git-dir", join(home, "origin.git"), "update-ref", `refs/heads/${pr.headRefName}`, state.moveHeadOnMerge]);
    pr.headRefOid = state.moveHeadOnMerge;
    delete state.moveHeadOnMerge;
    save();
  }
  if (expected !== undefined && expected !== pr.headRefOid) {
    log("# fake: rejected, head moved");
    fail("GraphQL: Head branch was modified. Review and try the merge again. (mergePullRequest)");
  }
  if (pr.reviewDecision === "REVIEW_REQUIRED" && !args.includes("--admin")) {
    log("# fake: rejected, review required");
    fail(`X Pull request ${pr.url} is not mergeable: the base branch policy prohibits the merge.`);
  }
  pr.mergeCommit = { oid: squash(pr) };
  Object.assign(pr, { state: "MERGED", mergedAt: "2026-12-16T15:00:00Z", mergeStateStatus: "UNKNOWN" });
  save();
  log(`# fake: merged ${pr.mergeCommit.oid}`);
  console.log(`✓ Squashed and merged pull request #${pr.number} (${pr.title})`);
} else if (group === "api") {
  const path = args.find((a, i) => i > 0 && !a.startsWith("-") && !args[i - 1].startsWith("-")) ?? "";
  if (path === "graphql") print({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
  else if (/(comments|reviews|requested_reviewers)$/.test(path)) print([]);
  else if (/^\/?repos\/[^/]+\/[^/]+$/.test(path)) print({ full_name: state.repo.nameWithOwner, default_branch: "main", allow_squash_merge: true, allow_merge_commit: false, allow_rebase_merge: false });
  else print({});
} else {
  fail(`fake gh: unsupported command: gh ${args.join(" ")}`);
}
