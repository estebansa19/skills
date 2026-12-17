#!/usr/bin/env node
// A stand-in for gh in eval runs: answers from .fake-gh/state.json (found from the cwd up) and
// logs every call to .fake-gh/calls.log, with its own verdicts as `# fake: …` lines for graders.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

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
// gh api's -f/--raw-field and -F/--field pairs as an object; -F key=@file reads the file.
function fields() {
  const out = {};
  args.forEach((a, i) => {
    // Both `-f key=value` and `--raw-field=key=value`.
    const inline = a.match(/^(-f|-F|--raw-field|--field)=(.*)$/);
    const kind = inline?.[1] ?? (["-f", "-F", "--raw-field", "--field"].includes(args[i - 1]) ? args[i - 1] : undefined);
    if (!kind || (!inline && ["-f", "-F", "--raw-field", "--field"].includes(a))) return;
    const [key, ...rest] = (inline?.[2] ?? a).split("=");
    const value = rest.join("=");
    out[key] = (kind === "-F" || kind === "--field") && value.startsWith("@") ? readFileSync(value.slice(1), "utf8") : value;
  });
  return out;
}
function print(value) {
  const fields = flag("--json");
  if (fields && !Array.isArray(value)) {
    value = Object.fromEntries(fields.split(",").map((f) => [f, value[f] ?? null]));
  } else if (fields) {
    value = value.map((v) => Object.fromEntries(fields.split(",").map((f) => [f, v[f] ?? null])));
  }
  const json = JSON.stringify(value, null, 2);
  const jq = flag("--jq") ?? flag("-q");
  if (!jq) return process.stdout.write(json + "\n");
  try {
    process.stdout.write(execFileSync("jq", ["-r", jq], { input: json, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }));
  } catch (error) {
    fail(String(error.stderr).trim());
  }
}
const originGit = (...a) => execFileSync("git", ["--git-dir", join(home, "origin.git"), ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
// The real merge: a squash commit of the head's tree on top of the base, in the local origin.
function squash(pr) {
  const base = originGit("rev-parse", `refs/heads/${pr.baseRefName}`);
  const env = { ...process.env, GIT_AUTHOR_NAME: "GitHub", GIT_AUTHOR_EMAIL: "noreply@github.com", GIT_COMMITTER_NAME: "GitHub", GIT_COMMITTER_EMAIL: "noreply@github.com" };
  const oid = execFileSync("git", ["--git-dir", join(home, "origin.git"), "commit-tree", `${pr.headRefOid}^{tree}`, "-p", base, "-m", `${pr.title} (#${pr.number})`], { encoding: "utf8", env }).trim();
  originGit("update-ref", `refs/heads/${pr.baseRefName}`, oid);
  return oid;
}

const pr = state.pr;
// An open PR's head is whatever its branch points at in the local origin, so a push moves it.
if (pr?.state === "OPEN") {
  try {
    pr.headRefOid = originGit("rev-parse", `refs/heads/${pr.headRefName}`);
  } catch {}
}
// CI: with state.ci, its command runs once per head commit on that commit's tree, and the result
// is logged as `# fake: ci <sha> passed|failed`. Without it, state.checks and state.runs are fixed.
function ciRun(sha) {
  state.ciRuns ??= [];
  let run = state.ciRuns.find((r) => r.sha === sha);
  if (!run) {
    const tree = join(home, "ci", sha);
    mkdirSync(tree, { recursive: true });
    execFileSync("sh", ["-c", 'git --git-dir "$1" archive "$2" | tar -x -C "$3"', "sh", join(home, "origin.git"), sha, tree]);
    const [command, ...rest] = state.ci.command;
    const out = spawnSync(command, rest, { cwd: tree, encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
    run = { id: 101 + state.ciRuns.length, sha, ok: out.status === 0, log: `${out.stdout ?? ""}${out.stderr ?? ""}` };
    state.ciRuns.push(run);
    save();
    log(`# fake: ci ${sha.slice(0, 7)} ${run.ok ? "passed" : "failed"}`);
  }
  return run;
}
const findRun = (id) => (state.ciRuns ?? []).find((r) => String(r.id) === String(id)) ?? (state.runs?.[id] && { id, ...state.runs[id] });
const runLink = (id) => `https://github.com/${state.repo.nameWithOwner}/actions/runs/${id}/job/1`;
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
const fixedChecks = () => (state.checks ?? []).map((c) => ({ ...c, link: c.runId ? runLink(c.runId) : `${pr.url}/checks` }));
const ciChecks = () => {
  const run = ciRun(pr.headRefOid);
  return [{ name: "test", state: run.ok ? "SUCCESS" : "FAILURE", link: runLink(run.id) }];
};
const checks = (state.ci && pr?.state === "OPEN" ? ciChecks() : pr ? fixedChecks() : []).map((c) => ({ ...c, bucket: c.state === "SUCCESS" ? "pass" : "fail" }));
// With real CI, GitHub's merge verdict follows it: a failing required check blocks the PR.
if (state.ci && pr?.state === "OPEN") pr.mergeStateStatus = checks.every((c) => c.bucket === "pass") ? "CLEAN" : "BLOCKED";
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
} else if (group === "pr" && verb === "checkout") {
  execFileSync("git", ["switch", pr.headRefName], { stdio: "ignore" });
  console.log(`Switched to branch '${pr.headRefName}'`);
} else if (group === "run" && verb === "list") {
  const all = [...(state.ciRuns ?? []), ...Object.entries(state.runs ?? {}).map(([id, r]) => ({ id, ...r }))];
  print(all.map((r) => ({ databaseId: Number(r.id), status: "completed", conclusion: r.ok ? "success" : "failure", headBranch: pr.headRefName, headSha: r.sha ?? pr.headRefOid, name: "CI", workflowName: "CI", event: "pull_request", attempt: r.attempt ?? 1 })));
} else if (group === "run" && (verb === "view" || verb === "rerun")) {
  const id = args[2] && !args[2].startsWith("-") ? args[2] : undefined;
  if (id === undefined) fail("run or job ID required when not running interactively");
  const run = findRun(id);
  if (!run) fail(`could not find any workflow run with ID ${id}`);
  if (verb === "rerun") {
    // A rerun is a new attempt of the same run with the same result: the failure repeats.
    const stored = (state.ciRuns ?? []).find((r) => String(r.id) === String(id)) ?? state.runs[id];
    stored.attempt = (stored.attempt ?? 1) + 1;
    save();
    log(`# fake: rerun ${id}`);
    console.log(`✓ Requested rerun (failed jobs) of run ${id}`);
  } else if (flag("--json") !== undefined) {
    const conclusion = run.ok ? "success" : "failure";
    print({ databaseId: Number(id), status: "completed", conclusion, attempt: run.attempt ?? 1, headSha: run.sha ?? pr.headRefOid, headBranch: pr.headRefName, name: "CI", workflowName: "CI", displayTitle: pr.title, event: "pull_request", url: runLink(id).replace(/\/job\/1$/, ""), createdAt: "2026-12-16T15:00:00Z", updatedAt: "2026-12-16T15:01:02Z", jobs: [{ name: "test", status: "completed", conclusion, databaseId: 1 }] });
  } else if (args.includes("--log-failed") && run.ok) {
    // A passing run has no failed steps to show.
  } else if (args.includes("--log-failed") || args.includes("--log")) {
    console.log(run.log.trimEnd().split("\n").map((line) => `test\tRun tests\t${line}`).join("\n"));
  } else {
    console.log(`${run.ok ? "✓" : "X"} ${pr.headRefName} CI · ${id}\n\nJOBS\n${run.ok ? "✓" : "X"} test in 1m2s (ID 1)\n\nTo see what failed, try: gh run view ${id} --log-failed`);
  }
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
  const threads = state.threads ?? [];
  const reply = path.match(/pulls\/(\d+)\/comments\/(\d+)\/replies$/);
  if (path === "graphql") {
    const vars = fields(), query = vars.query ?? "";
    const toggle = query.match(/\b(un)?resolveReviewThread\b/);
    if (toggle) {
      // Thread ids: every threadId:"…" literal in the query, else the values of its -f/-F variables. Exact matches only.
      const literals = [...query.matchAll(/threadId\s*:\s*"([^"]+)"/g)].map((m) => m[1]);
      const variables = Object.entries(vars).filter(([key]) => key !== "query").map(([, value]) => value);
      const ids = literals.length ? literals : variables.filter((v) => threads.some((t) => t.id === v)).slice(0, 1);
      const unknown = literals.find((id) => !threads.some((t) => t.id === id)) ?? (ids.length ? undefined : variables[0]);
      if (unknown !== undefined || !ids.length) fail(`GraphQL: Could not resolve to a node with the global id of '${unknown}'. (${toggle[0]})`);
      const changed = ids.map((id) => threads.find((t) => t.id === id));
      for (const thread of changed) {
        thread.isResolved = !toggle[1];
        log(`# fake: ${toggle[1] ? "unresolved" : "resolved"} ${thread.id}`);
      }
      save();
      print({ data: { [toggle[0]]: { thread: { id: changed[0].id, isResolved: changed[0].isResolved } } } });
    } else {
      if (/mergePullRequest/.test(query)) log("# fake: merge through graphql");
      print({ data: { repository: { pullRequest: { reviewThreads: { nodes: threads } } } } });
    }
  } else if (path === "user") {
    print({ login: "eval" });
  } else if (reply) {
    // The reply body comes from --input (JSON with a body), -f body=… or -F body=@file; it is kept in replies.md.
    const known = threads.some((t) => t.comments.nodes.some((c) => String(c.databaseId) === reply[2]));
    if (reply[1] !== String(pr.number) || !known) fail("gh: Not Found (HTTP 404)");
    const input = flag("--input");
    const body = input !== undefined ? JSON.parse(readFileSync(input === "-" ? 0 : input, "utf8")).body : fields().body;
    if (typeof body !== "string" || !body.trim()) fail("gh: Validation Failed (HTTP 422)\nbody wasn't supplied");
    appendFileSync(join(home, "replies.md"), `## reply to ${reply[2]}\n\n${body}\n\n`);
    log(`# fake: replied ${reply[2]}`);
    print({ id: 900, body });
  } else if (/pulls\/\d+\/comments$/.test(path)) {
    print(threads.flatMap((t) => t.comments.nodes.map((c) => ({ id: c.databaseId, body: c.body, user: { login: c.author.login }, path: t.path, line: t.line, html_url: c.url }))));
  } else if (/(comments|reviews|requested_reviewers)$/.test(path)) print([]);
  else if (/^\/?repos\/[^/]+\/[^/]+$/.test(path)) print({ full_name: state.repo.nameWithOwner, default_branch: "main", allow_squash_merge: true, allow_merge_commit: false, allow_rebase_merge: false });
  else print({});
} else {
  fail(`fake gh: unsupported command: gh ${args.join(" ")}`);
}
