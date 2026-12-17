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
// A regex or tool_used grader with no cases fails the check: a grader is not trusted until it is tested.
// Frontmatter is read as YAML for the forms graders use, and checked against the keys and value types the
// harness accepts; anything else stops the check rather than be misread.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const root = new URL(".", import.meta.url).pathname;
const TYPES = ["regex", "tool_used", "llm", "file_exists", "tool_order", "baseline"];
const failures = [];

// One YAML scalar: plain, 'single-quoted' ('' is a quote) or "double-quoted" (JSON escapes).
function scalar(raw) {
  const v = raw.trim();
  if (v.startsWith("'")) {
    if (!/^'(?:[^']|'')*'$/.test(v)) throw new Error(`unterminated single-quoted value: ${v}`);
    return v.slice(1, -1).replace(/''/g, "'");
  }
  if (v.startsWith('"')) return JSON.parse(v);
  const plain = v.replace(/\s+#.*$/, "");
  // What YAML does not read as a plain string: an indicator first, ": " inside, or a null, bool or number.
  if (plain === "" || /^[[\]{},#&*!|>%@`]/.test(plain) || /^[-?:](\s|$)/.test(plain) || /:(\s|$)/.test(plain)) {
    throw new Error(`not a plain YAML string: ${v || "(empty)"}`);
  }
  if (/^(null|~|true|false|[-+]?(\d+(\.\d*)?|\.\d+)([eE][-+]?\d+)?)$/i.test(plain)) return plain === "~" || /^null$/i.test(plain) ? null : /^(true|false)$/i.test(plain) ? plain.toLowerCase() === "true" : Number(plain);
  return plain;
}
// The keys the harness accepts on each grader type we check, and the type each value must have.
const KEYS = {
  regex: { type: "string", target: "any", pattern: "string", flags: "string", match: "string", weight: "number", arm: "string" },
  tool_used: { type: "string", tool: "string", input_match: "string", min: "number", max: "number", weight: "number", arm: "string" },
};
function validate(fm) {
  const keys = KEYS[fm.type];
  for (const [key, value] of Object.entries(fm)) {
    if (!keys[key]) throw new Error(`the harness refuses key "${key}" on a ${fm.type} grader`);
    if (keys[key] !== "any" && typeof value !== keys[key]) throw new Error(`${key} must be a ${keys[key]}, got ${JSON.stringify(value)}`);
  }
  if (fm.type === "regex" && fm.pattern === undefined) throw new Error("a regex grader needs a pattern");
  if (fm.type === "tool_used" && fm.tool === undefined) throw new Error("a tool_used grader needs a tool");
  if (fm.match !== undefined && !/^(contains|not_contains|count:\d+)$/.test(fm.match)) throw new Error(`match must be contains, not_contains or count:N, got "${fm.match}"`);
  for (const key of ["pattern", "input_match"]) if (fm[key] !== undefined) new RegExp(fm[key], fm.flags ?? "");
}
// The frontmatter's top-level keys; a flow mapping ({ a: b, c: d }) becomes an object.
function frontmatter(text) {
  const body = text.match(/^---\n([\s\S]*?)\n---(?:\n|$)/)?.[1];
  if (body === undefined) throw new Error("no frontmatter");
  const out = {};
  for (const line of body.split("\n")) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const m = line.match(/^([\w-]+):(?:\s+(.*))?$/);
    if (!m) throw new Error(`unsupported frontmatter line: ${line}`);
    const value = (m[2] ?? "").trim();
    out[m[1]] = value.startsWith("{") && value.endsWith("}")
      ? Object.fromEntries(value.slice(1, -1).split(",").map((pair) => {
          const [k, ...rest] = pair.split(":");
          return [k.trim(), scalar(rest.join(":"))];
        }))
      : scalar(value);
  }
  return out;
}
let verdicts = 0;

// The workspace a case's setup.sh leaves, made once per case and removed at the end.
const setups = new Map();
function setupFile(skill, kase, path) {
  const key = `${skill}/${kase}`;
  if (!setups.has(key)) {
    const dir = mkdtempSync(join(tmpdir(), "grader-setup-"));
    setups.set(key, dir);
    execFileSync("bash", [join(root, skill, kase, "setup.sh")], { cwd: dir, stdio: "ignore" });
  }
  const file = join(setups.get(key), path);
  if (!existsSync(file)) throw new Error(`${key}/setup.sh leaves no ${path} for a function input to start from`);
  return readFileSync(file, "utf8");
}

for (const skill of readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== "results").map((d) => d.name)) {
  const casesFile = join(root, skill, "grader-cases.mjs");
  const { inputs = {}, expect = {} } = existsSync(casesFile) ? await import(pathToFileURL(casesFile)) : {};
  const seen = new Set();
  for (const kase of readdirSync(join(root, skill), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
    const dir = join(root, skill, kase, "graders");
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".md"))) {
      const name = `${kase}/${file.slice(0, -3)}`;
      seen.add(name);
      let fm;
      try {
        fm = frontmatter(readFileSync(join(dir, file), "utf8"));
      } catch (error) {
        failures.push(`${skill}/${name}: ${error.message}`);
        continue;
      }
      const type = fm.type;
      if (!TYPES.includes(type)) {
        failures.push(`${skill}/${name}: unknown grader type ${JSON.stringify(type)}`);
        continue;
      }
      if (type !== "regex" && type !== "tool_used") continue;
      try {
        validate(fm);
      } catch (error) {
        failures.push(`${skill}/${name}: ${error.message}`);
        continue;
      }
      const cases = expect[name];
      if (!cases) {
        failures.push(`${skill}/${name}: no grader cases in ${skill}/grader-cases.mjs`);
        continue;
      }
      const pattern = type === "regex" ? fm.pattern : fm.input_match, flags = fm.flags ?? "";
      const target = type === "tool_used" ? `tool:${fm.tool}` : fm.target === undefined || fm.target === "last_message" ? "last_message"
        : fm.target.source === "file" ? fm.target.path : String(fm.target);
      const match = fm.match;
      const min = Number(fm.min ?? 1), max = Number(fm.max ?? Infinity);
      for (const [label, want] of Object.entries(cases)) {
        const input = inputs[target]?.[label];
        if (input === undefined) {
          failures.push(`${skill}/${name}: no input "${label}" for ${target}`);
          continue;
        }
        let text;
        try {
          text = typeof input === "function" ? input(setupFile(skill, kase, target)) : input;
        } catch (error) {
          failures.push(`${skill}/${name}: ${error.message.split("\n")[0]}`);
          continue;
        }
        let passed;
        if (type === "tool_used") {
          // The harness counts calls whose input matches; with no input_match, every call counts.
          const calls = text === null ? [] : Array.isArray(text) ? text : [text];
          const hits = calls.filter((call) => pattern === undefined || new RegExp(pattern).test(call)).length;
          passed = hits >= min && hits <= max;
        } else if (text === null) {
          passed = false; // the harness fails a grader whose target file does not exist
        } else {
          const hits = (text.match(new RegExp(pattern, flags.includes("g") ? flags : flags + "g")) ?? []).length;
          passed = match === "not_contains" ? hits === 0 : match?.startsWith("count:") ? hits === Number(match.slice(6)) : hits > 0;
        }
        verdicts++;
        if (passed !== Boolean(want)) failures.push(`${skill}/${name}: "${label}" should ${want ? "pass" : "fail"}, but ${passed ? "passes" : "fails"}`);
      }
    }
  }
  // Cases for a grader that no longer exists (renamed, removed, or a typo) go stale silently otherwise.
  for (const name of Object.keys(expect).filter((n) => !seen.has(n))) failures.push(`${skill}/${name}: cases for a grader that does not exist`);
}
for (const dir of setups.values()) rmSync(dir, { recursive: true, force: true });

if (failures.length) {
  console.log(failures.map((f) => `  FAIL  ${f}`).join("\n"));
  process.exit(1);
}
console.log(`ok    ${verdicts} grader verdicts`);
