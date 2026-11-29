import { spawn, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { compactTokens } from "./tokens.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let stage;
let entry;

// A small token set in the shape of dist/tokens.json: two shared tokens, one themed pair, two primitives.
const token = (name, value, type = "color", description = "") => ({
  name: `lufia-${name.join("-")}`,
  path: name,
  value,
  type,
  description,
});
const tokenDocs = {
  shared: {
    "space.1": token(["space", "1"], "4px", "dimension"),
    "radius.control": token(["radius", "control"], "8px", "dimension", "Corners of inputs and buttons"),
  },
  primitives: {
    "core.color.slate.50": token(["core", "color", "slate", "50"], "#f8fafc"),
    "core.color.slate.900": token(["core", "color", "slate", "900"], "#0f172a"),
  },
  themes: {
    default: {
      light: { "color.focus.ring": token(["color", "focus", "ring"], "#1d4ed8", "color", "Focus indicator") },
      dark: { "color.focus.ring": token(["color", "focus", "ring"], "#93c5fd", "color", "Focus indicator") },
    },
  },
};

// Rebuild the published layout (dist/cli, dist/ai, package.json) from the sources, exactly as postbuild copies it.
beforeAll(() => {
  stage = mkdtempSync(path.join(tmpdir(), "lufia-ai-test-"));
  mkdirSync(path.join(stage, "dist/ai"), { recursive: true });
  cpSync(path.join(ROOT, "src/cli/lufia-ai.js"), path.join(stage, "dist/cli/lufia-ai.js"));
  cpSync(path.join(ROOT, "src/cli/lufia-ai"), path.join(stage, "dist/cli/lufia-ai"), { recursive: true });
  cpSync(path.join(ROOT, "docs/ai/components.json"), path.join(stage, "dist/ai/components.json"));
  for (const file of ["llms.txt", "agent-index.md"])
    cpSync(path.join(ROOT, "docs/ai", file), path.join(stage, "dist/ai", file));
  cpSync(path.join(ROOT, "docs/ai/components"), path.join(stage, "dist/ai/components"), { recursive: true });
  cpSync(path.join(ROOT, "CHANGELOG.md"), path.join(stage, "dist/ai/CHANGELOG.md"));
  writeFileSync(path.join(stage, "dist/ai/tokens.json"), JSON.stringify(compactTokens(tokenDocs)));
  writeFileSync(
    path.join(stage, "package.json"),
    JSON.stringify({ name: "@lufia/design-system", version: "9.9.9", type: "module" }),
  );
  entry = path.join(stage, "dist/cli/lufia-ai.js");
});

afterAll(() => rmSync(stage, { recursive: true, force: true }));

const cli = (...args) => spawnSync(process.execPath, [entry, ...args], { encoding: "utf8" });

describe("lufia-ai CLI", () => {
  it("prints the installed version", () => {
    expect(cli("version").stdout.trim()).toBe("9.9.9");
  });

  it("searches, lists and shows from the shipped manifest", () => {
    const search = JSON.parse(cli("search", "searchable async", "--json", "--limit", "3").stdout);
    expect(search[0].name).toBe("Combobox");
    expect(search.length).toBeLessThanOrEqual(3);
    expect(JSON.parse(cli("list", "--json").stdout).length).toBeGreaterThan(10);
    const show = JSON.parse(cli("show", "button", "--json").stdout);
    expect(show.name).toBe("Button");
    expect(cli("show", "Button").stdout).toContain("Import: @lufia/design-system/");
  });

  it("suggests the closest components for an unknown name", () => {
    const typo = cli("show", "Buton");
    expect(typo.status).toBe(1);
    expect(typo.stderr).toContain("Unknown component: Buton. Did you mean: Button");
    const task = cli("show", "dropdown");
    expect(task.stderr).toMatch(/Did you mean: .*(Select|Combobox)/);
  });

  it("looks tokens up by query and category, marking primitives", () => {
    const focus = JSON.parse(cli("tokens", "focus ring", "--json").stdout);
    expect(focus.tokens[0]).toMatchObject({
      name: "--lufia-color-focus-ring",
      layer: "semantic",
      light: "#1d4ed8",
      dark: "#93c5fd",
      modeDependent: true,
      usable: true,
    });
    const colors = JSON.parse(cli("tokens", "--category", "color", "--json").stdout);
    expect(colors.tokens.map((t) => t.name)).toEqual([
      "--lufia-color-focus-ring",
      "--lufia-core-color-slate-50",
      "--lufia-core-color-slate-900",
    ]);
    expect(colors.tokens.at(-1)).toMatchObject({ layer: "primitive", usable: false });
    const text = cli("tokens", "slate").stdout;
    expect(text).toContain("--lufia-core-color-slate-50 (primitive, color/slate) do not use directly");
    expect(cli("tokens", "radius").stdout).toContain("value: 8px");
    expect(cli("tokens", "focus").stdout).toContain("light: #1d4ed8  dark: #93c5fd");
    expect(JSON.parse(cli("tokens", "--limit", "2", "--json").stdout)).toMatchObject({ total: 5 });
    expect(cli("tokens", "nothingmatches").stdout).toContain("No matching tokens");
    expect(cli("tokens", "--category", "nope").stderr).toContain("Known categories: color, radius, space");
    expect(cli("tokens", "--limit", "999").status).toBe(1);
  });

  it("lists the release notes newer than a version", () => {
    const result = JSON.parse(cli("changes", "0.80.0", "--json").stdout);
    expect(result.since).toBe("0.80.0");
    expect(result.entries.map((e) => e.version)).toContain("0.81.0");
    expect(result.entries.map((e) => e.version)).not.toContain("0.80.0");
    expect(result.entries[0].version).toBe(result.latest);
    const change = result.entries.find((e) => e.version === "0.81.0").sections[0].changes[0];
    expect(change.pr).toBe("#286");
    expect(change.text).toMatch(/^`Modal` phone bottom sheets/);
    expect(cli("changes", "v0.81.1").stdout).toContain("## 0.82.0");
    expect(cli("changes", "99.0.0").stdout).toContain("No changes after 99.0.0");
    // The hand-written first release has bullets under no "###" heading: they are kept.
    const first = JSON.parse(cli("changes", "0.0.9", "--json").stdout).entries.at(-1);
    expect(first.version).toBe("0.1.0");
    expect(first.sections[0].type).toBe("Changes");
    expect(first.sections[0].changes.length).toBeGreaterThan(1);
    // A prerelease sorts before its release. These read the real CHANGELOG, which grows with every release, so they
    // assert the oldest entries returned and the latest version rather than a fixed list.
    const pre = JSON.parse(cli("changes", "0.82.0-beta.1", "--json").stdout);
    expect(pre.entries.at(-1).version).toBe("0.82.0");
    expect(pre.entries.map((e) => e.version)).not.toContain("0.81.1");
    expect(JSON.parse(cli("changes", result.latest, "--json").stdout).entries).toEqual([]);
    expect(cli("changes", "banana").stderr).toContain("Invalid version: banana");
    expect(cli("changes").status).toBe(1);
  });

  it("fails with a message on bad input", () => {
    const unknown = cli("show", "Nope");
    expect(unknown.status).toBe(1);
    expect(unknown.stderr).toContain("Unknown component: Nope");
    expect(cli("search", "x", "--limit", "99").status).toBe(1);
    expect(cli("wat").status).toBe(1);
    const empty = cli("search");
    expect(empty.status).toBe(1);
    expect(empty.stderr).toContain("Missing search query");
    expect(empty.stderr).toContain("Usage:");
  });
});

/** Spawns `lufia-ai mcp`, sends each request line and resolves with the parsed stdout lines plus stderr. */
function mcpSession(lines) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [entry, "mcp"], { stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stderr.on("data", (chunk) => (err += chunk));
    child.on("error", reject);
    child.on("close", () =>
      resolve({
        stderr: err,
        stdoutLines: out.split("\n").filter(Boolean),
        messages: out
          .split("\n")
          .filter(Boolean)
          .map((line) => JSON.parse(line)),
      }),
    );
    child.stdin.end(
      lines.map((line) => (typeof line === "string" ? line : JSON.stringify(line))).join("\n") + "\n",
    );
  });
}

const rpc = (id, method, params) => ({ jsonrpc: "2.0", id, method, params });
const call = (id, name, args) => rpc(id, "tools/call", { name, arguments: args });

describe("lufia-ai mcp", () => {
  it("handshakes, lists tools and answers tools/call over stdio", async () => {
    const { messages, stderr } = await mcpSession([
      rpc(1, "initialize", {
        protocolVersion: "2025-11-25",
        capabilities: {},
        clientInfo: { name: "test", version: "0" },
      }),
      { jsonrpc: "2.0", method: "notifications/initialized" },
      rpc(2, "ping"),
      rpc(3, "tools/list"),
      call(4, "search_components", { query: "searchable async", limit: 2 }),
      call(5, "get_component", { name: "Button" }),
      call(6, "list_components", {}),
    ]);
    // The notification gets no response: six requests, six messages.
    expect(messages.map((m) => m.id)).toEqual([1, 2, 3, 4, 5, 6]);
    const [init, ping, tools, search, get, list] = messages;
    expect(init.result.protocolVersion).toBe("2025-11-25");
    expect(init.result.capabilities.tools).toBeDefined();
    expect(init.result.capabilities.resources).toEqual({ subscribe: false, listChanged: false });
    expect(init.result.serverInfo.name).toBe("lufia-ai");
    expect(ping.result).toEqual({});
    expect(tools.result.tools.map((t) => t.name)).toEqual([
      "search_components",
      "get_component",
      "list_components",
      "list_tokens",
      "changes_since",
    ]);
    const found = JSON.parse(search.result.content[0].text);
    expect(found[0].name).toBe("Combobox");
    expect(found).toHaveLength(2);
    expect(JSON.parse(get.result.content[0].text).name).toBe("Button");
    expect(JSON.parse(list.result.content[0].text).length).toBeGreaterThan(10);
    expect(stderr).toContain("ready on stdio");
  });

  it("answers list_tokens and changes_since with structured content", async () => {
    const { messages } = await mcpSession([
      call(1, "list_tokens", { query: "focus ring" }),
      call(2, "list_tokens", { category: "color" }),
      call(3, "list_tokens", { category: "nope" }),
      call(4, "changes_since", { version: "0.81.0" }),
      call(5, "changes_since", { version: "soon" }),
      call(6, "list_tokens", { query: 3 }),
      call(7, "changes_since", {}),
    ]);
    const [focus, color, badCategory, changes, badVersion, badQuery, noVersion] = messages;
    expect(focus.result.structuredContent.tokens[0]).toMatchObject({
      name: "--lufia-color-focus-ring",
      light: "#1d4ed8",
      dark: "#93c5fd",
      usable: true,
    });
    expect(JSON.parse(focus.result.content[0].text)).toEqual(focus.result.structuredContent);
    const names = color.result.structuredContent.tokens.map((t) => [t.name, t.usable]);
    expect(names).toEqual([
      ["--lufia-color-focus-ring", true],
      ["--lufia-core-color-slate-50", false],
      ["--lufia-core-color-slate-900", false],
    ]);
    expect(badCategory.result.isError).toBe(true);
    expect(badCategory.result.structuredContent.error).toContain("Known categories: color, radius, space");
    // The CHANGELOG grows with every release: the oldest two entries after 0.81.0 are fixed, the newest is the latest.
    expect(changes.result.structuredContent.entries.map((e) => e.version).slice(-2)).toEqual([
      "0.82.0",
      "0.81.1",
    ]);
    expect(changes.result.structuredContent.entries.map((e) => e.version)).not.toContain("0.81.0");
    expect(changes.result.structuredContent.since).toBe("0.81.0");
    expect(badVersion.result.isError).toBe(true);
    expect(badVersion.result.content[0].text).toContain("Invalid version: soon");
    expect(badQuery.error.code).toBe(-32602);
    expect(noVersion.error.code).toBe(-32602);
  });

  it("puts structuredContent next to the text on every tool result, and declares an output schema", async () => {
    const { messages } = await mcpSession([
      rpc(1, "tools/list"),
      call(2, "search_components", { query: "button" }),
      call(3, "get_component", { name: "Button" }),
      call(4, "list_components", {}),
      call(5, "list_tokens", {}),
      call(6, "changes_since", { version: "0.1.0" }),
      call(7, "get_component", { name: "Nope" }),
    ]);
    const [list, ...results] = messages.map((m) => m.result);
    for (const tool of list.tools) {
      expect(tool.annotations).toEqual({ readOnlyHint: true });
      expect(tool.outputSchema.type).toBe("object");
      expect(tool.outputSchema.oneOf).toHaveLength(2);
    }
    for (const result of results) {
      expect(result.content[0].type).toBe("text");
      expect(typeof result.structuredContent).toBe("object");
      expect(Array.isArray(result.structuredContent)).toBe(false);
    }
    expect(results[0].structuredContent.results[0].name).toBe("Button");
    expect(JSON.parse(results[0].content[0].text)).toEqual(results[0].structuredContent.results);
    expect(results[1].structuredContent.name).toBe("Button");
    expect(results[2].structuredContent.results.length).toBeGreaterThan(10);
    expect(results[3].structuredContent.total).toBe(5);
    expect(results[4].structuredContent.latest).toBe(results[4].structuredContent.entries[0].version);
    expect(results[5].isError).toBe(true);
    expect(results[5].structuredContent.error).toContain("Unknown component: Nope");
  });

  it("suggests the top matches for an unknown component", async () => {
    const { messages } = await mcpSession([
      call(1, "get_component", { name: "Buton" }),
      call(2, "get_component", { name: "searchable dropdown" }),
    ]);
    const [typo, task] = messages.map((m) => m.result);
    expect(typo.isError).toBe(true);
    expect(typo.structuredContent.suggestions[0]).toBe("Button");
    expect(typo.content[0].text).toBe(
      "Unknown component: Buton. Did you mean: " + typo.structuredContent.suggestions.join(", ") + "?",
    );
    expect(task.structuredContent.suggestions.length).toBeGreaterThan(0);
    expect(task.structuredContent.suggestions.length).toBeLessThanOrEqual(3);
  });

  describe("resources", () => {
    it("lists the docs, every component and the template", async () => {
      const { messages } = await mcpSession([
        rpc(1, "resources/list"),
        rpc(2, "resources/templates/list"),
        rpc(3, "resources/list", { _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28" } }),
      ]);
      const uris = messages[0].result.resources.map((r) => r.uri);
      expect(uris.slice(0, 3)).toEqual(["lufia://llms.txt", "lufia://agent-index.md", "lufia://tokens"]);
      expect(uris).toContain("lufia://component/Button");
      expect(uris.length).toBeGreaterThan(90);
      for (const resource of messages[0].result.resources) {
        expect(resource).not.toHaveProperty("file");
        expect(resource.mimeType).toBeTruthy();
      }
      expect(messages[1].result.resourceTemplates[0].uriTemplate).toBe("lufia://component/{name}");
      expect(messages[2].result).toMatchObject({
        resultType: "complete",
        ttlMs: 3_600_000,
        cacheScope: "public",
      });
    });

    it("reads llms.txt, the agent index, a component spec and the tokens", async () => {
      const { messages } = await mcpSession([
        rpc(1, "resources/read", { uri: "lufia://llms.txt" }),
        rpc(2, "resources/read", { uri: "lufia://agent-index.md" }),
        rpc(3, "resources/read", { uri: "lufia://component/Button" }),
        rpc(4, "resources/read", { uri: "lufia://component/button" }),
        rpc(5, "resources/read", { uri: "lufia://tokens" }),
      ]);
      const [llms, index, button, lower, tokens] = messages.map((m) => m.result.contents[0]);
      expect(llms).toMatchObject({ uri: "lufia://llms.txt", mimeType: "text/plain" });
      expect(llms.text).toContain("# Lufia Design System");
      expect(index.mimeType).toBe("text/markdown");
      expect(index.text).toContain("lufia-ai");
      expect(button.text).toMatch(/^# Button/);
      expect(lower.text).toBe(button.text);
      expect(tokens.mimeType).toBe("application/json");
      expect(JSON.parse(tokens.text).tokens.map((t) => t.name)).toContain("--lufia-space-1");
    });

    it("answers -32002 for an unknown resource and -32602 for a missing uri", async () => {
      const { messages } = await mcpSession([
        rpc(1, "resources/read", { uri: "lufia://component/Nope" }),
        rpc(2, "resources/read", { uri: "file:///etc/passwd" }),
        rpc(3, "resources/read", { uri: "lufia://component/..%2F..%2Fcomponents.json" }),
        rpc(4, "resources/read", {}),
      ]);
      expect(messages[0].error).toMatchObject({ code: -32002, data: { uri: "lufia://component/Nope" } });
      expect(messages[1].error.code).toBe(-32002);
      expect(messages[2].error.code).toBe(-32002);
      expect(messages[3].error.code).toBe(-32602);
    });
  });

  it("falls back to a supported version in the legacy handshake", async () => {
    const { messages } = await mcpSession([rpc(1, "initialize", { protocolVersion: "1999-01-01" })]);
    expect(messages[0].result.protocolVersion).toBe("2025-11-25");
    expect(messages[0].result).not.toHaveProperty("resultType");
  });

  // Shapes below follow the 2026-07-28 schema (schema/2026-07-28/schema.ts): `resultType` on every result (Result),
  // `ttlMs` (integer >= 0) and `cacheScope` on CacheableResult (~l.1081, used by ListToolsResult ~l.1779 and
  // DiscoverResult ~l.678), no top-level serverInfo: identity lives in result `_meta` (examples/DiscoverResultResponse).
  describe("2026-07-28 stateless mode", () => {
    const meta = { _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28" } };
    const identity = { name: "lufia-ai", version: "9.9.9" };

    it("answers discover, tools/list and tools/call without a handshake", async () => {
      const { messages } = await mcpSession([
        rpc(1, "server/discover", {}),
        rpc(2, "tools/list", meta),
        rpc(3, "tools/call", { ...meta, name: "get_component", arguments: { name: "Button" } }),
        rpc(4, "tools/call", { ...meta, name: "get_component", arguments: { name: "Nope" } }),
      ]);
      const [discover, list, get, missing] = messages.map((m) => m.result);
      for (const result of [discover, list, get, missing]) {
        expect(result.resultType).toBe("complete");
        expect(result._meta["io.modelcontextprotocol/serverInfo"]).toEqual(identity);
        expect(result).not.toHaveProperty("serverInfo");
      }
      expect(discover.supportedVersions).toContain("2026-07-28");
      expect(discover.capabilities).toEqual({ tools: {}, resources: {} });
      for (const cached of [discover, list]) {
        expect(Number.isInteger(cached.ttlMs) && cached.ttlMs >= 0).toBe(true);
        expect(["public", "private"]).toContain(cached.cacheScope);
      }
      expect(list.tools.map((t) => t.name)).toContain("search_components");
      expect(JSON.parse(get.content[0].text).name).toBe("Button");
      expect(missing.isError).toBe(true);
    });

    it("rejects an unsupported _meta version with -32022 and the supported list", async () => {
      const { messages } = await mcpSession([
        rpc(1, "tools/list", { _meta: { "io.modelcontextprotocol/protocolVersion": "2031-01-01" } }),
      ]);
      expect(messages[0].error.code).toBe(-32022);
      expect(messages[0].error.data.requested).toBe("2031-01-01");
      expect(messages[0].error.data.supported).toContain("2026-07-28");
    });

    it("no longer answers ping", async () => {
      const { messages } = await mcpSession([rpc(1, "ping", meta)]);
      expect(messages[0].error.code).toBe(-32601);
    });
  });

  it("returns JSON-RPC errors for unknown methods, tools and bad arguments", async () => {
    const { messages, stdoutLines } = await mcpSession([
      rpc(1, "prompts/list"),
      call(2, "delete_everything", {}),
      call(3, "search_components", {}),
      call(4, "search_components", { query: "x", limit: 500 }),
      call(5, "get_component", { name: 42 }),
      rpc(6, "tools/call", { arguments: {} }),
      "{not json",
      JSON.stringify([1]),
      "[]",
      call(7, "get_component", { name: "Nope" }),
    ]);
    expect(messages[0].error.code).toBe(-32601);
    for (const index of [1, 2, 3, 4, 5]) expect(messages[index].error.code).toBe(-32602);
    expect(messages[6].error.code).toBe(-32700);
    expect(messages[7]).toBeInstanceOf(Array);
    expect(messages[7][0].error.code).toBe(-32600);
    // An unknown component is a tool-level error, not a protocol error.
    expect(messages[8].error.code).toBe(-32600);
    expect(messages[9].result.isError).toBe(true);
    // Every stdout line is a protocol message.
    expect(stdoutLines.every((line) => line.startsWith("{") || line.startsWith("["))).toBe(true);
  });
});
