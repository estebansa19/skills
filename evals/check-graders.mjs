#!/usr/bin/env node
// Checks every regex and tool_used grader against inputs that should pass and inputs that should fail,
// with no model run: node evals/check-graders.mjs
//
// Each skill's cases live in evals/<skill>/grader-cases.mjs:
//   export const inputs = { "<target>": { "<label>": "text" | (setup) => "text" } };
//   export const expect = { "<case>/<grader>": { "<label>": 1 | 0 } };
// The target is the grader's file path (null: the run left no such file), "last_message", or "tool:<Tool>"
// for a tool_used grader: one call's input as JSON, an array of calls, or null for no call. A function gets
// the target file as the case's setup.sh left it.
// Every such grader needs an input that passes and one that fails: it is not trusted until it is tested.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const work = mkdtempSync(join(tmpdir(), "check-graders-"));
process.on("exit", () => rmSync(work, { recursive: true, force: true }));
const failures = [];
// What the harness and the setups run with, as in a real eval. Inheriting more is not safe: in a git hook
// GIT_DIR names the real repo, and a setup's git init and commit would land there.
const home = join(work, "home");
mkdirSync(home);
const env = { PATH: process.env.PATH, HOME: home, CLAUDE_CONFIG_DIR: join(home, ".claude") };

// The harness reads the graders, so this script never disagrees with it about what they say. It loads a copy
// of the suite whose setups all fail, with no credentials: every case is validated and none reaches a model.
// A case that stops anywhere else (no setup.sh, say) fails the check, because the harness gives up on the
// rest of the suite after a few of those.
function loadSuite() {
  const copy = join(work, "plugin"), report = join(work, "report.json");
  cpSync(join(root, ".claude-plugin"), join(copy, ".claude-plugin"), { recursive: true });
  cpSync(join(root, "evals"), join(copy, "evals"), {
    recursive: true,
    filter(path) {
      if (!lstatSync(path).isSymbolicLink()) return basename(path) !== "results";
      failures.push(`${relative(root, path)}: is a symlink, and the copy would write through it`);
      return false;
    },
  });
  for (const path of readdirSync(join(copy, "evals"), { recursive: true }).filter((p) => p.endsWith(".sh"))) {
    writeFileSync(join(copy, "evals", path), "#!/bin/sh\nexit 1\n");
  }
  const run = spawnSync("claude", ["plugin", "eval", ".", "--scaffold", "--trust-plugin", "--no-publish", "--ablation", "none",
    "--runs", "1", "-j", "8", "--output-dir", join(work, "results"), "--json", report],
    { cwd: copy, encoding: "utf8", timeout: 60_000, env });
  const output = `${run.stdout ?? ""}${run.stderr ?? ""}${run.error?.message ?? ""}`;
  failures.push(...output.split("\n").filter((line) => line.startsWith("✗") || line.startsWith("Couldn't load")).map((line) => line.replace(/\S*\/plugin\/evals\//, "evals/")));
  if (existsSync(report)) {
    const { cases, partial } = JSON.parse(readFileSync(report, "utf8"));
    if (partial) failures.push("the harness stopped before it had loaded every case");
    for (const { dir, arms } of cases) {
      const error = arms.with[0]?.error ?? "no run";
      if (!error.startsWith("scaffold failed (exit 1)")) failures.push(`${dir}: needs a setup.sh named in case.yaml, so it stops before a model: ${error}`);
    }
    return cases;
  }
  failures.push(`claude plugin eval could not load the suite:\n${output}`);
  return [];
}

// The workspace a case's setup.sh leaves, made once per case.
const setups = new Map();
function setupFile(dir, path) {
  if (!setups.has(dir)) {
    const workspace = mkdtempSync(join(work, "setup-"));
    execFileSync("bash", [join(root, dir, "setup.sh")], { cwd: workspace, env, stdio: "ignore" });
    setups.set(dir, workspace);
  }
  return readFileSync(join(setups.get(dir), path), "utf8");
}

// The harness's verdict for one input.
function passes({ type, config }, input) {
  if (type === "tool_used") {
    const calls = input === null ? [] : [input].flat();
    const hits = calls.filter((call) => config.input_match === undefined || new RegExp(config.input_match).test(call)).length;
    return hits >= (config.min ?? 1) && hits <= (config.max ?? Infinity);
  }
  if (input === null) return false; // a target file that does not exist fails even not_contains
  const { pattern, flags, match, target } = config;
  if (target.path) input = input.replace(/^\uFEFF/, ""); // the harness drops a file's byte order mark
  if (match.startsWith("count:")) return [...input.matchAll(new RegExp(pattern, flags.includes("g") ? flags : `${flags}g`))].length === Number(match.slice(6));
  return new RegExp(pattern, flags).test(input) === (match === "contains");
}

let verdicts = 0;
const fixtures = new Map(), tested = new Set();
for (const skill of readdirSync(join(root, "evals"))) {
  const file = join(root, "evals", skill, "grader-cases.mjs");
  if (!existsSync(file)) continue;
  try {
    const { inputs, expect } = await import(pathToFileURL(file));
    if (!inputs || !expect) throw new Error("must export inputs and expect");
    fixtures.set(skill, { inputs, expect });
  } catch (error) {
    failures.push(`evals/${skill}/grader-cases.mjs: ${error.message}`);
  }
}
for (const { dir, graders } of loadSuite()) {
  const [, skill, ...rest] = dir.split("/");
  const { inputs, expect } = fixtures.get(skill) ?? { inputs: {}, expect: {} };
  for (const grader of graders.filter(({ type }) => type === "regex" || type === "tool_used")) {
    const name = `${rest.join("/")}/${grader.name}`, { config } = grader;
    tested.add(`${skill}/${name}`);
    const target = grader.type === "tool_used" ? `tool:${config.tool}` : config.target.path ?? config.target;
    const wants = Object.entries(expect[name] ?? {});
    if (!wants.some(([, want]) => want) || !wants.some(([, want]) => !want)) {
      failures.push(`${skill}/${name}: needs an input that passes and one that fails in evals/${skill}/grader-cases.mjs`);
    }
    for (const [label, want] of wants) {
      try {
        let input = inputs[target]?.[label];
        if (input === undefined) throw new Error(`no such input for ${target}`);
        if (typeof input === "function") input = input(setupFile(dir, target));
        const calls = grader.type === "tool_used" ? [input].flat() : [input];
        if (input !== null && !calls.every((text) => typeof text === "string")) throw new Error("the input must be text");
        verdicts++;
        if (passes(grader, input) !== Boolean(want)) throw new Error(`should ${want ? "pass" : "fail"}`);
      } catch (error) {
        failures.push(`${skill}/${name}: "${label}": ${error.message}`);
      }
    }
  }
}
for (const [skill, { expect }] of fixtures) {
  for (const name of Object.keys(expect)) if (!tested.has(`${skill}/${name}`)) failures.push(`${skill}/${name}: cases for a grader that was not loaded`);
}

if (tested.size === 0) failures.push("no graders were tested");

if (failures.length) {
  console.log(failures.map((failure) => `  FAIL  ${failure}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log(`  ok    ${verdicts} verdicts on ${tested.size} graders`);
}
