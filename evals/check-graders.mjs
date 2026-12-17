#!/usr/bin/env node
// Checks every regex and tool_used grader against inputs that should pass and inputs that should fail,
// with no model run: node evals/check-graders.mjs
//
// Each skill's cases live in evals/<skill>/grader-cases.mjs:
//   export const inputs = { "<target>": { "<label>": "text" | (setup) => "text" } };
//   export const expect = { "<case>/<grader>": { "<label>": 1 | 0 } };
// The target is the grader's file path, "last_message", or "tool:<Tool>" for a tool_used grader (the text
// is the tool input as JSON, or null for no call). A function gets the target file as the case's setup.sh left it.
// A regex or tool_used grader with no cases fails the check: a grader is not trusted until it is tested.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const root = new URL(".", import.meta.url).pathname;
const field = (fm, key) => fm.match(new RegExp(`^${key}: '?(.*?)'?$`, "m"))?.[1];
const failures = [];
let verdicts = 0;

// The workspace a case's setup.sh leaves, made once per case and removed at the end.
const setups = new Map();
function setupFile(skill, kase, path) {
  if (!setups.has(kase)) {
    const dir = mkdtempSync(join(tmpdir(), "grader-setup-"));
    execFileSync("bash", [join(root, skill, kase, "setup.sh")], { cwd: dir, stdio: "ignore" });
    setups.set(kase, dir);
  }
  const file = join(setups.get(kase), path);
  return existsSync(file) ? readFileSync(file, "utf8") : "";
}

for (const skill of readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== "results").map((d) => d.name)) {
  const casesFile = join(root, skill, "grader-cases.mjs");
  const { inputs = {}, expect = {} } = existsSync(casesFile) ? await import(pathToFileURL(casesFile)) : {};
  for (const kase of readdirSync(join(root, skill), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
    const dir = join(root, skill, kase, "graders");
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".md"))) {
      const fm = readFileSync(join(dir, file), "utf8");
      const type = field(fm, "type"), name = `${kase}/${file.slice(0, -3)}`;
      if (type !== "regex" && type !== "tool_used") continue;
      const cases = expect[name];
      if (!cases) {
        failures.push(`${skill}/${name}: no grader cases in ${skill}/grader-cases.mjs`);
        continue;
      }
      const pattern = field(fm, type === "regex" ? "pattern" : "input_match"), flags = field(fm, "flags") ?? "";
      const target = type === "tool_used" ? `tool:${field(fm, "tool")}` : fm.match(/^target:.*path: ([^ }]+)/m)?.[1] ?? "last_message";
      const match = field(fm, "match")?.replace(/"/g, "");
      const min = Number(field(fm, "min") ?? 1), max = Number(field(fm, "max") ?? Infinity);
      for (const [label, want] of Object.entries(cases)) {
        const input = inputs[target]?.[label];
        if (input === undefined) {
          failures.push(`${skill}/${name}: no input "${label}" for ${target}`);
          continue;
        }
        const text = typeof input === "function" ? input(setupFile(skill, kase, target)) : input;
        // null stands for "the tool was never called"; a tool_used grader with no input_match counts every call.
        const hits = text === null ? 0 : pattern === undefined ? 1 : (text.match(new RegExp(pattern, flags.includes("g") ? flags : flags + "g")) ?? []).length;
        const passed = type === "tool_used" ? hits >= min && hits <= max
          : match === "not_contains" ? hits === 0
          : match?.startsWith("count:") ? hits === Number(match.slice(6))
          : hits > 0;
        verdicts++;
        if (passed !== Boolean(want)) failures.push(`${skill}/${name}: "${label}" should ${want ? "pass" : "fail"}, but ${passed ? "passes" : "fails"}`);
      }
    }
  }
}
for (const dir of setups.values()) rmSync(dir, { recursive: true, force: true });

if (failures.length) {
  console.log(failures.map((f) => `  FAIL  ${f}`).join("\n"));
  process.exit(1);
}
console.log(`ok    ${verdicts} grader verdicts`);
