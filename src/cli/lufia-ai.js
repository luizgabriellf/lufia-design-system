#!/usr/bin/env node
/**
 * `lufia-ai`: look up the docs of the installed @lufia/design-system version, offline.
 * Reads `dist/ai/components.json` next to this file, so `npx --no-install lufia-ai` always matches the installed version.
 */
import { readFileSync } from "node:fs";
import { execute, loadManifest, loadTokens, parseChangelog } from "./lufia-ai/core.js";
import { serve } from "./lufia-ai/mcp.js";

const aiDir = new URL("../ai/", import.meta.url);
const manifestPath = new URL("components.json", aiDir);
const tokensPath = new URL("tokens.json", aiDir);
const changelogPath = new URL("CHANGELOG.md", aiDir);
const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));

const usage = `lufia-ai ${pkg.version}: docs of the installed ${pkg.name}

Usage:
  lufia-ai search "<task or component>" [--json] [--limit 8]
  lufia-ai list [--json]
  lufia-ai show <ComponentName> [--json]
  lufia-ai tokens ["<query>"] [--category color] [--limit 50] [--json]
  lufia-ai changes <version> [--json]   Release notes newer than a version, e.g. changes 0.80.0
  lufia-ai version
  lufia-ai mcp            Start a local stdio MCP server (tools: search_components, get_component, list_components,
                          list_tokens, changes_since; resources: llms.txt, agent-index.md, components, tokens)

Results come from the files shipped with this version (dist/ai/).
Tokens marked "do not use directly" are primitives: read the semantic token instead.
Do not invent props or import paths that are absent from it.`;

try {
  const [command] = process.argv.slice(2);
  if (command === "version" || command === "--version" || command === "-v") {
    console.log(pkg.version);
  } else if (command === "mcp") {
    serve({
      manifest: loadManifest(manifestPath),
      serverInfo: { name: "lufia-ai", version: pkg.version },
      tokens: () => loadTokens(tokensPath),
      changelog: () => parseChangelog(readFileSync(changelogPath, "utf8")),
      readDoc: (file) => readFileSync(new URL(file, aiDir), "utf8"),
    });
  } else {
    console.log(
      execute(process.argv.slice(2), {
        manifestPath,
        usage,
        loadTokens: () => loadTokens(tokensPath),
        changelogPath,
      }),
    );
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
