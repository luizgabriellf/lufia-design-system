/**
 * Drift gate for the AI layer (`npm run verify:ai-docs`). Fails when:
 *  - a generated file under docs/ai differs from a fresh regeneration, or is missing, or is stale;
 *  - a component exported from src/index.ts is missing from the committed manifest or has no spec;
 *  - an exported component has a prop with no JSDoc description in the committed manifest;
 *  - the export names of src/index.ts and the names in the manifest differ (either way);
 *  - a component with `"use client"` or focusable output has no keyboard table and no KEYBOARD_EXEMPT entry (with a reason), or "none" lacks an entry, or an entry is stale;
 *  - a `usage` snippet of a component does not type-check against the package source;
 *  - the agent entry files reference a path or an npm script that does not exist.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { KEYBOARD_EXEMPT, ROOT, isClientComponent, rendersFocusable } from "./build-manifest.mjs";
import { OUT, generate } from "./render.mjs";
import { checkUsageSnippets } from "./usage-check.mjs";

const problems = [];
const fail = (message) => problems.push(message);
const read = (file) => readFileSync(path.join(ROOT, file), "utf8");
const exists = (file) => existsSync(path.join(ROOT, file));

// 1. Regenerate and compare.
const expected = generate();
for (const [file, content] of expected) {
  if (!exists(file)) fail(`${file} is missing`);
  else if (read(file) !== content) fail(`${file} is out of date`);
}
const specDir = path.join(ROOT, OUT, "components");
if (existsSync(specDir)) {
  for (const name of readdirSync(specDir)) {
    if (!expected.has(`${OUT}/components/${name}`))
      fail(`${OUT}/components/${name} is stale (no such component)`);
  }
}

for (const name of readdirSync(path.join(ROOT, OUT))) {
  if (/^llms-.+\.txt$/.test(name) && !expected.has(`${OUT}/${name}`))
    fail(`${OUT}/${name} is stale (no such category)`);
}

// 2. Coverage of src/index.ts, read independently of the generator.
const exportedNames = [];
for (const m of read("src/index.ts").matchAll(/export \* from "\.\/(components|motion)(?:\/([^"]+))?";/g)) {
  if (m[2]) exportedNames.push(m[2]);
  else {
    for (const inner of read(`src/${m[1]}/index.ts`).matchAll(/export \* from "\.\/([^"]+)";/g))
      exportedNames.push(inner[1]);
  }
}
const committedManifest = exists(`${OUT}/components.json`)
  ? JSON.parse(read(`${OUT}/components.json`))
  : null;
const committed = committedManifest ? committedManifest.components.map((c) => c.name) : [];
for (const name of exportedNames) {
  if (!committed.includes(name))
    fail(`${name} is exported from src/index.ts but missing from ${OUT}/components.json`);
  if (!exists(`${OUT}/components/${name}.md`))
    fail(`${name} is exported from src/index.ts but has no ${OUT}/components/${name}.md`);
}

// 2b. Every prop of an exported component carries a JSDoc description: the manifest is how an agent learns what a prop does.
const undescribed = [];
for (const component of committedManifest?.components ?? []) {
  for (const entry of component.exports) {
    for (const prop of entry.props ?? []) {
      if (!prop.description) undescribed.push(`${entry.name}.${prop.name}`);
    }
  }
}
if (undescribed.length > 0)
  fail(
    `${undescribed.length} prop(s) have no JSDoc description (add a comment on the prop in its props type, then run \`npm run build:ai-docs\`): ${undescribed.join(", ")}`,
  );

// 2c. The names src/index.ts exports and the names the manifest documents are the same set, both ways.
{
  const config = ts.parseJsonConfigFileContent(
    ts.readConfigFile(path.join(ROOT, "tsconfig.json"), ts.sys.readFile).config,
    ts.sys,
    ROOT,
  );
  const entry = path.join(ROOT, "src/index.ts");
  const program = ts.createProgram([entry], { ...config.options, noEmit: true });
  const checker = program.getTypeChecker();
  const moduleSymbol = checker.getSymbolAtLocation(program.getSourceFile(entry));
  const exported = new Set(checker.getExportsOfModule(moduleSymbol).map((symbol) => symbol.name));
  const documented = new Set(
    (committedManifest?.components ?? []).flatMap((c) => c.exports.map((e) => e.name)),
  );
  for (const name of [...exported].sort())
    if (!documented.has(name))
      fail(`${name} is exported from src/index.ts but missing from ${OUT}/components.json`);
  for (const name of [...documented].sort())
    if (!exported.has(name)) fail(`${name} is in ${OUT}/components.json but not exported from src/index.ts`);
}

// 2d. Keyboard: a component has a keyboard table, or is listed in KEYBOARD_EXEMPT with a reason. A client component, or
// one whose source renders something focusable, needs a table (prose notes are enough only for a static one); a
// static component's "none" is never inferred.
for (const component of committedManifest?.components ?? []) {
  const { keyboard, keyboardNotes } = component.a11y;
  const table = Array.isArray(keyboard) && keyboard.length > 0;
  const exempt = component.name in KEYBOARD_EXEMPT;
  const heavy = isClientComponent(component.source) || rendersFocusable(component.source);
  const fix = `add a "Keyboard" section (or a Key table in "Accessibility") to its MDX, or list it in KEYBOARD_EXEMPT in scripts/ai/build-manifest.mjs with a reason`;
  if (!table && !exempt && heavy)
    fail(`${component.name} has "use client" or renders focusable output but has no keyboard table: ${fix}`);
  else if (!table && !exempt && !keyboardNotes)
    fail(`${component.name} has no keyboard table and is not listed as having none: ${fix}`);
  if (exempt && !KEYBOARD_EXEMPT[component.name].trim())
    fail(`KEYBOARD_EXEMPT.${component.name} has no reason`);
  if (exempt && table)
    fail(`KEYBOARD_EXEMPT lists ${component.name}, which has a keyboard table: remove the entry`);
  if (keyboard === "none" && !exempt)
    fail(`${component.name} is marked "none" without a KEYBOARD_EXEMPT entry`);
}
for (const name of Object.keys(KEYBOARD_EXEMPT))
  if (!committedManifest?.components.some((c) => c.name === name))
    fail(`KEYBOARD_EXEMPT lists ${name}, which is not a component: remove the entry`);

// 2e. Every usage snippet type-checks against the package source.
const usage = checkUsageSnippets(committedManifest ?? { components: [] });
for (const problem of usage.problems) fail(problem);

// 3. Agent entry files: pointers, paths and scripts.
const scripts = JSON.parse(read("package.json")).scripts;
const IGNORED = /^(dist|storybook-static|coverage|node_modules|src\/tokens\/generated|\.husky\/_)(\/|$)/;
const checkReferences = (file) => {
  if (!exists(file)) return fail(`${file} is missing`);
  const text = read(file);
  const refs = new Set();
  for (const m of text.matchAll(/`([^`\n]+)`/g)) refs.add(m[1]);
  for (const m of text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) if (!/^[a-z]+:/.test(m[1])) refs.add(m[1]);
  for (const ref of refs) {
    const script = /^npm run ([\w:-]+)/.exec(ref);
    if (script) {
      if (!(script[1] in scripts)) fail(`${file} references missing npm script "${script[1]}"`);
      continue;
    }
    const target = ref.replace(/^\.\//, "").replace(/[.,;:]+$/, "");
    const base = path.dirname(file);
    const looksLikePath =
      /^[\w.@-][\w./@-]*$/.test(target) &&
      (target.includes("/") || /\.(md|mdx|json|mjs|ts|tsx|css|yml|yaml|txt|mdc)$/.test(target));
    if (
      !looksLikePath ||
      /[*<>{}]/.test(target) ||
      IGNORED.test(target) ||
      /^@[\w-]+\//.test(target) ||
      /^(https?:|\/|@|\.\w)/.test(target)
    )
      continue;
    if (/^(?:tsx?|node|npx|git|gh)\b/.test(target)) continue;
    const candidates = [target, path.posix.normalize(path.posix.join(base, target))];
    if (!candidates.some(exists)) fail(`${file} references missing path "${target}"`);
  }
  return undefined;
};
for (const file of [
  "AGENTS.md",
  `${OUT}/README.md`,
  `${OUT}/CONSUMING.md`,
  ".github/copilot-instructions.md",
])
  checkReferences(file);
if (!exists("CLAUDE.md") || read("CLAUDE.md").trim() !== "@AGENTS.md")
  fail("CLAUDE.md must contain exactly `@AGENTS.md`");
if (!exists(".cursor/rules/design-system.mdc")) fail(".cursor/rules/design-system.mdc is missing");
else if (!read(".cursor/rules/design-system.mdc").includes("AGENTS.md"))
  fail(".cursor/rules/design-system.mdc must point to AGENTS.md");
if (
  exists(".github/copilot-instructions.md") &&
  !read(".github/copilot-instructions.md").includes("AGENTS.md")
)
  fail(".github/copilot-instructions.md must point to AGENTS.md");

if (problems.length > 0) {
  console.error(
    `verify:ai-docs failed:\n${problems.map((p) => `  - ${p}`).join("\n")}\nRun \`npm run build:ai-docs\` and commit the result.`,
  );
  process.exit(1);
}
console.log(
  `verify:ai-docs ok (${expected.size} generated files, ${exportedNames.length} exported components, ${usage.checked} usage snippets type-checked${usage.skipped.length ? `; no snippet to check for ${usage.skipped.join(", ")}` : ""})`,
);
