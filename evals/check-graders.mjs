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
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const work = mkdtempSync(join(tmpdir(), "check-graders-"));
process.on("exit", () => rmSync(work, { recursive: true, force: true }));
const failures = [];

// The harness reads the graders, so this script never disagrees with it about what they say. It loads a copy
// of the suite whose setups all fail, with no credentials: every case is validated and none reaches a model.
function loadSuite() {
  const copy = join(work, "plugin"), home = join(work, "home"), report = join(work, "report.json");
  mkdirSync(home);
  cpSync(join(root, ".claude-plugin"), join(copy, ".claude-plugin"), { recursive: true });
  cpSync(join(root, "evals"), join(copy, "evals"), { recursive: true, filter: (path) => basename(path) !== "results" });
  for (const path of readdirSync(join(copy, "evals"), { recursive: true }).filter((p) => p.endsWith(".sh"))) {
    writeFileSync(join(copy, "evals", path), "#!/bin/sh\nexit 1\n");
  }
  const run = spawnSync("claude", ["plugin", "eval", ".", "--scaffold", "--trust-plugin", "--no-publish", "--ablation", "none",
    "--runs", "1", "-j", "8", "--output-dir", join(work, "results"), "--json", report],
    { cwd: copy, encoding: "utf8", env: { PATH: process.env.PATH, HOME: home, CLAUDE_CONFIG_DIR: join(home, ".claude") } });
  const output = `${run.stdout ?? ""}${run.stderr ?? ""}${run.error?.message ?? ""}`;
  failures.push(...output.split("\n").filter((line) => line.startsWith("✗") || line.startsWith("Couldn't load")).map((line) => line.replace(/\S*\/plugin\/evals\//, "evals/")));
  if (existsSync(report)) return JSON.parse(readFileSync(report, "utf8")).cases;
  failures.push(`claude plugin eval could not load the suite:\n${output}`);
  return [];
}

// The workspace a case's setup.sh leaves, made once per case.
const setups = new Map();
function setupFile(dir, path) {
  if (!setups.has(dir)) {
    const workspace = mkdtempSync(join(work, "setup-"));
    execFileSync("bash", [join(root, dir, "setup.sh")], { cwd: workspace, stdio: "ignore" });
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
  const { pattern, flags, match } = config;
  if (match.startsWith("count:")) return [...input.matchAll(new RegExp(pattern, flags.includes("g") ? flags : `${flags}g`))].length === Number(match.slice(6));
  return new RegExp(pattern, flags).test(input) === (match === "contains");
}

let verdicts = 0;
const fixtures = new Map(), tested = new Set();
for (const { dir, graders } of loadSuite()) {
  const [, skill, ...rest] = dir.split("/");
  if (!fixtures.has(skill)) {
    const file = join(root, "evals", skill, "grader-cases.mjs");
    fixtures.set(skill, existsSync(file) ? await import(pathToFileURL(file)) : { inputs: {}, expect: {} });
  }
  const { inputs, expect } = fixtures.get(skill);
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

if (failures.length) {
  console.log(failures.map((failure) => `  FAIL  ${failure}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log(`  ok    ${verdicts} verdicts on ${tested.size} graders`);
}
