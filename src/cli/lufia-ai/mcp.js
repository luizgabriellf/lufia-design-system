/**
 * Minimal MCP server over stdio: newline-delimited JSON-RPC 2.0, written by hand so the package needs no runtime
 * dependency. Exposes the read-only lookup (components, tokens, release notes) as tools, each with an output schema and
 * structured content, and the generated docs as resources. Stdout carries protocol messages only; diagnostics go to stderr.
 *
 * The server works on a context built by the caller: `{ manifest, serverInfo, tokens(), changelog(), readDoc(file) }`.
 * `tokens` and `changelog` return the parsed data and `readDoc` the text of a file under `dist/ai`; each throws when the
 * install does not have it.
 */
import {
  changesSince,
  inspectComponent,
  listComponents,
  listTokens,
  parseLimit,
  searchComponents,
  unknownComponentMessage,
} from "./core.js";

// Newest first. 2026-07-28 makes the protocol stateless (no initialize); `server/discover` and the per-request
// `_meta` protocol version below cover it, while `initialize` keeps older clients working.
export const SUPPORTED_VERSIONS = ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const MODERN_VERSION = "2026-07-28";
const HANDSHAKE_VERSIONS = SUPPORTED_VERSIONS.filter((version) => version !== MODERN_VERSION);
const VERSION_META = "io.modelcontextprotocol/protocolVersion";
const SERVER_INFO_META = "io.modelcontextprotocol/serverInfo";
// The manifest only changes with the installed package, so clients may cache listings for an hour. Nothing in it is
// user specific, hence "public" (CacheableResult, schema 2026-07-28).
const CACHE = { ttlMs: 3_600_000, cacheScope: "public" };

const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const PARSE_ERROR = -32700;
const RESOURCE_NOT_FOUND = -32002;
const UNSUPPORTED_PROTOCOL_VERSION = -32022;

class RpcError extends Error {
  constructor(code, message, data) {
    super(message);
    this.code = code;
    this.data = data;
  }
}

const str = (description) => ({ type: "string", description });
const nullableStr = (description) => ({ type: ["string", "null"], description });
const list = (items) => ({ type: "array", items });

const componentRow = {
  type: "object",
  properties: {
    name: str("Component name."),
    category: str("Category, as in the documentation sidebar."),
    status: str("alpha, beta, stable or deprecated."),
    summary: str("One-line description."),
    import: str("Import path to use."),
    score: { type: "number", description: "Search rank (search_components only)." },
  },
  required: ["name", "category", "status", "summary", "import"],
};

const tokenRow = {
  type: "object",
  properties: {
    name: str("The custom property, for example --lufia-color-bg-canvas."),
    layer: { enum: ["semantic", "primitive"], description: "Primitives are not for direct use." },
    category: str("First path segment: color, space, motion..."),
    group: nullableStr("Next path segments, for example bg, or null."),
    type: nullableStr("DTCG type: color, dimension, duration..."),
    light: str("Value in light mode (the only value for a mode-independent token)."),
    dark: str("Value in dark mode."),
    modeDependent: { type: "boolean" },
    description: str("What the token is for; empty when none is written."),
    usable: { type: "boolean", description: "False for a primitive: do not use it directly." },
  },
  required: ["name", "layer", "category", "light", "dark", "usable"],
};

const change = {
  type: "object",
  properties: { text: str("The release note."), pr: nullableStr("Pull request number, for example #299.") },
  required: ["text"],
};

/** A result is either the tool's own shape or `{ error, suggestions? }` (an `isError` result). */
const outputOf = (success) => ({
  type: "object",
  oneOf: [
    success,
    {
      type: "object",
      properties: { error: { type: "string" }, suggestions: list({ type: "string" }) },
      required: ["error"],
      additionalProperties: false,
    },
  ],
});

export const TOOLS = [
  {
    name: "search_components",
    description:
      "Find Lufia design system components for a UI task or keyword. Returns ranked names, summaries and import paths.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "The UI task or component keyword, e.g. searchable async select.",
        },
        limit: { type: "integer", minimum: 1, maximum: 20, description: "Maximum results (default 8)." },
      },
      required: ["query"],
      additionalProperties: false,
    },
    outputSchema: outputOf({
      type: "object",
      properties: { results: list(componentRow) },
      required: ["results"],
    }),
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_component",
    description:
      "Get the typed API of one component: import path, props, usage example, accessibility and motion notes.",
    inputSchema: {
      type: "object",
      properties: { name: { type: "string", description: "Component name, e.g. Button." } },
      required: ["name"],
      additionalProperties: false,
    },
    outputSchema: outputOf({
      type: "object",
      properties: {
        ...componentRow.properties,
        exports: list({ type: "object" }),
        aliases: { type: "object" },
        usage: { type: ["object", "null"] },
        whenToUse: list({ type: "string" }),
        whenNotToUse: list({ type: "string" }),
        a11y: { type: "object" },
        motion: { type: "object" },
        tokens: list({ type: "string" }),
        storybook: nullableStr("Storybook docs URL."),
        stories: list({ type: "object" }),
      },
      required: ["name", "category", "status", "summary", "import", "exports"],
    }),
    annotations: { readOnlyHint: true },
  },
  {
    name: "list_components",
    description: "List every documented component with category, status and import path.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    outputSchema: outputOf({
      type: "object",
      properties: { results: list(componentRow) },
      required: ["results"],
    }),
    annotations: { readOnlyHint: true },
  },
  {
    name: "list_tokens",
    description:
      "Find design tokens (--lufia-* custom properties) with their light and dark values. Read semantic tokens only: primitives are marked usable false and must not be used directly.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Words matched against the token name, category and description, e.g. focus ring.",
        },
        category: {
          type: "string",
          description: "Only this first path segment: color, space, radius, font, motion, shadow, z...",
        },
        limit: { type: "integer", minimum: 1, maximum: 200, description: "Maximum results (default 50)." },
      },
      additionalProperties: false,
    },
    outputSchema: outputOf({
      type: "object",
      properties: {
        total: { type: "integer", description: "Matches before the limit." },
        tokens: list(tokenRow),
      },
      required: ["total", "tokens"],
    }),
    annotations: { readOnlyHint: true },
  },
  {
    name: "changes_since",
    description:
      "Release notes of the installed package newer than a version, newest first. Use it when upgrading, for example from 0.80.0.",
    inputSchema: {
      type: "object",
      properties: { version: { type: "string", description: "The version you are upgrading from, x.y.z." } },
      required: ["version"],
      additionalProperties: false,
    },
    outputSchema: outputOf({
      type: "object",
      properties: {
        since: str("The version asked about."),
        latest: nullableStr("The newest release in this install."),
        entries: list({
          type: "object",
          properties: {
            version: str("Release version."),
            sections: list({
              type: "object",
              properties: {
                type: str("Major Changes, Minor Changes or Patch Changes."),
                changes: list(change),
              },
              required: ["type", "changes"],
            }),
          },
          required: ["version", "sections"],
        }),
      },
      required: ["since", "latest", "entries"],
    }),
    annotations: { readOnlyHint: true },
  },
];

const requireString = (args, key) => {
  if (typeof args[key] !== "string" || !args[key].trim()) {
    throw new RpcError(INVALID_PARAMS, `Argument "${key}" must be a non-empty string`);
  }
  return args[key];
};

const ok = (text, structuredContent) => ({ content: [{ type: "text", text }], structuredContent });
const okJson = (result, structuredContent = result) => ok(JSON.stringify(result, null, 2), structuredContent);
const refusal = (message, extra = {}) => ({
  content: [{ type: "text", text: message }],
  structuredContent: { error: message, ...extra },
  isError: true,
});

/** Runs `read`, turning a missing optional file (token data, changelog) into a tool-level error. */
function withFile(label, read, then) {
  let data;
  try {
    data = read();
  } catch {
    return refusal(`${label} is not available in this install.`);
  }
  return then(data);
}

function callTool(ctx, params) {
  if (!params || typeof params.name !== "string") throw new RpcError(INVALID_PARAMS, "Missing tool name");
  const args = params.arguments ?? {};
  if (typeof args !== "object" || Array.isArray(args))
    throw new RpcError(INVALID_PARAMS, "Arguments must be an object");
  const { manifest } = ctx;
  switch (params.name) {
    case "search_components": {
      const query = requireString(args, "query");
      let limit;
      try {
        limit = parseLimit(args.limit);
      } catch (error) {
        throw new RpcError(INVALID_PARAMS, error.message);
      }
      const results = searchComponents(manifest, query, limit);
      return okJson(results, { results });
    }
    case "get_component": {
      const name = requireString(args, "name");
      const result = inspectComponent(manifest, name);
      if (!result) {
        const { text, suggestions } = unknownComponentMessage(manifest, name);
        return refusal(text, { suggestions });
      }
      return okJson(result);
    }
    case "list_components": {
      const results = listComponents(manifest);
      return okJson(results, { results });
    }
    case "list_tokens": {
      for (const key of ["query", "category"])
        if (args[key] !== undefined && typeof args[key] !== "string")
          throw new RpcError(INVALID_PARAMS, `Argument "${key}" must be a string`);
      let limit;
      try {
        limit = parseLimit(args.limit, 50, 200);
      } catch (error) {
        throw new RpcError(INVALID_PARAMS, error.message);
      }
      return withFile("Token data", ctx.tokens, (data) => {
        try {
          return okJson(
            listTokens(data, { query: args.query, category: args.category?.trim() || undefined, limit }),
          );
        } catch (error) {
          return refusal(error.message);
        }
      });
    }
    case "changes_since": {
      const version = requireString(args, "version");
      return withFile("The changelog", ctx.changelog, (entries) => {
        try {
          return okJson(changesSince(entries, version));
        } catch (error) {
          return refusal(error.message);
        }
      });
    }
    default:
      throw new RpcError(INVALID_PARAMS, `Unknown tool: ${params.name}`);
  }
}

const RESOURCE_SCHEME = "lufia://";
const STATIC_RESOURCES = [
  {
    uri: "lufia://llms.txt",
    name: "llms.txt",
    title: "Lufia index for LLMs",
    description:
      "Index of the documentation: components by category, the consuming guide and the Foundations pages.",
    mimeType: "text/plain",
    file: "llms.txt",
  },
  {
    uri: "lufia://agent-index.md",
    name: "agent-index.md",
    title: "Component index for AGENTS.md",
    description: "Every component with its import path, status and key props, in under 8 KB.",
    mimeType: "text/markdown",
    file: "agent-index.md",
  },
  {
    uri: "lufia://tokens",
    name: "tokens",
    title: "Design tokens",
    description:
      "Every --lufia-* token with light and dark values; primitives are marked as not for direct use.",
    mimeType: "application/json",
  },
];

const publicResource = ({ uri, name, title, description, mimeType }) => ({
  uri,
  name,
  title,
  description,
  mimeType,
});

function listResources(ctx) {
  return [
    ...STATIC_RESOURCES.map(publicResource),
    ...listComponents(ctx.manifest).map((component) => ({
      uri: `${RESOURCE_SCHEME}component/${component.name}`,
      name: component.name,
      title: `${component.name} spec`,
      description: component.summary,
      mimeType: "text/markdown",
    })),
  ];
}

function readResource(ctx, params) {
  const uri = params?.uri;
  if (typeof uri !== "string" || !uri) throw new RpcError(INVALID_PARAMS, 'Argument "uri" must be a string');
  const notFound = () => new RpcError(RESOURCE_NOT_FOUND, "Resource not found", { uri });
  const fixed = STATIC_RESOURCES.find((resource) => resource.uri === uri);
  let mimeType = fixed?.mimeType;
  let load;
  if (fixed) {
    load = fixed.file ? () => ctx.readDoc(fixed.file) : () => JSON.stringify(ctx.tokens(), null, 2);
  } else if (uri.startsWith(`${RESOURCE_SCHEME}component/`)) {
    let wanted;
    try {
      wanted = decodeURIComponent(uri.slice(`${RESOURCE_SCHEME}component/`.length));
    } catch {
      throw notFound();
    }
    const component = ctx.manifest.components.find(
      (item) => item.name.toLowerCase() === wanted.toLowerCase(),
    );
    if (!component) throw notFound();
    mimeType = "text/markdown";
    load = () => ctx.readDoc(`components/${component.name}.md`);
  } else throw notFound();
  let text;
  try {
    text = load();
  } catch {
    throw notFound();
  }
  return { contents: [{ uri, mimeType, text }] };
}

/** Handles one JSON-RPC request; returns the result, or throws RpcError. */
function dispatch(ctx, method, params, modern) {
  const { serverInfo } = ctx;
  switch (method) {
    case "initialize": {
      const asked = params?.protocolVersion;
      return {
        protocolVersion: HANDSHAKE_VERSIONS.includes(asked) ? asked : HANDSHAKE_VERSIONS[0],
        capabilities: { tools: { listChanged: false }, resources: { subscribe: false, listChanged: false } },
        serverInfo,
      };
    }
    case "server/discover":
      // DiscoverResult: no top-level serverInfo; identity goes in _meta (added for every modern result).
      return { supportedVersions: SUPPORTED_VERSIONS, capabilities: { tools: {}, resources: {} }, ...CACHE };
    case "ping":
      if (modern) throw new RpcError(METHOD_NOT_FOUND, "Method not found: ping");
      return {};
    case "tools/list":
      return { tools: TOOLS, ...(modern ? CACHE : {}) };
    case "tools/call":
      return callTool(ctx, params);
    case "resources/list":
      return { resources: listResources(ctx), ...(modern ? CACHE : {}) };
    case "resources/templates/list":
      return {
        resourceTemplates: [
          {
            uriTemplate: `${RESOURCE_SCHEME}component/{name}`,
            name: "component",
            title: "Component spec",
            description: "The Markdown spec of one component, for example lufia://component/Button.",
            mimeType: "text/markdown",
          },
        ],
        ...(modern ? CACHE : {}),
      };
    case "resources/read":
      return readResource(ctx, params);
    default:
      throw new RpcError(METHOD_NOT_FOUND, `Method not found: ${method}`);
  }
}

/**
 * Processes one parsed message. Returns the response object, or null for notifications (and for responses the
 * client sends back, which this server never requests).
 */
export function handleMessage(ctx, message) {
  if (
    !message ||
    typeof message !== "object" ||
    Array.isArray(message) ||
    typeof message.method !== "string"
  ) {
    if (
      message &&
      typeof message === "object" &&
      !Array.isArray(message) &&
      ("result" in message || "error" in message)
    ) {
      return null;
    }
    return {
      jsonrpc: "2.0",
      id: message?.id ?? null,
      error: { code: INVALID_REQUEST, message: "Invalid request" },
    };
  }
  if (!("id" in message)) return null; // notification, e.g. notifications/initialized
  try {
    const requested = message.params?._meta?.[VERSION_META];
    if (requested !== undefined && !SUPPORTED_VERSIONS.includes(requested)) {
      // UnsupportedProtocolVersionError: the client picks a mutually supported version and retries.
      throw new RpcError(UNSUPPORTED_PROTOCOL_VERSION, "Unsupported protocol version", {
        supported: SUPPORTED_VERSIONS,
        requested: String(requested),
      });
    }
    const modern = requested === MODERN_VERSION || message.method === "server/discover";
    const result = dispatch(ctx, message.method, message.params, modern);
    if (modern) {
      result.resultType = "complete";
      result._meta = { ...result._meta, [SERVER_INFO_META]: ctx.serverInfo };
    }
    return { jsonrpc: "2.0", id: message.id, result };
  } catch (error) {
    if (!(error instanceof RpcError)) {
      process.stderr.write(`lufia-ai mcp: ${error instanceof Error ? error.stack : String(error)}\n`);
      return { jsonrpc: "2.0", id: message.id, error: { code: -32603, message: "Internal error" } };
    }
    const body = { code: error.code, message: error.message };
    if (error.data !== undefined) body.data = error.data;
    return { jsonrpc: "2.0", id: message.id, error: body };
  }
}

/** Reads newline-delimited JSON-RPC from stdin until it closes. */
export function serve(ctx) {
  let buffer = "";
  const send = (message) => process.stdout.write(`${JSON.stringify(message)}\n`);
  const handleLine = (line) => {
    if (!line.trim()) return;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      send({ jsonrpc: "2.0", id: null, error: { code: PARSE_ERROR, message: "Parse error" } });
      return;
    }
    // Batches were removed from the protocol in 2025-06-18; answer each element anyway when a client sends one.
    if (Array.isArray(message) && !message.length) {
      send({ jsonrpc: "2.0", id: null, error: { code: INVALID_REQUEST, message: "Invalid request" } });
      return;
    }
    const responses = (Array.isArray(message) ? message : [message])
      .map((item) => handleMessage(ctx, item))
      .filter(Boolean);
    if (Array.isArray(message)) {
      if (responses.length) send(responses);
    } else if (responses[0]) send(responses[0]);
  };
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => {
    buffer += chunk;
    let at;
    while ((at = buffer.indexOf("\n")) >= 0) {
      handleLine(buffer.slice(0, at));
      buffer = buffer.slice(at + 1);
    }
  });
  process.stdin.on("end", () => {
    handleLine(buffer);
    // Let queued stdout writes drain before leaving, so a client that closes stdin right after its last request
    // still receives every response.
    process.stdout.write("", () => process.exit(0));
  });
  process.stderr.write(`lufia-ai mcp: ${ctx.serverInfo.name} ${ctx.serverInfo.version} ready on stdio\n`);
}
