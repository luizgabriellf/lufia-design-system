/**
 * Compacts `dist/tokens.json` (the full docs data the token build writes) into the small, agent-facing
 * `dist/ai/tokens.json` that `lufia-ai tokens` and the MCP `list_tokens` tool read. Plain ESM, no dependencies, so
 * `scripts/postbuild.mjs` can run it.
 *
 * One entry per `--lufia-*` custom property: the semantic ones (what components read) with their light and dark values
 * in the default theme, and the primitives (the raw palette and scales), marked `usable: false`. Brand themes live in
 * the consuming apps, so only the default theme is described.
 */
import { existsSync, readFileSync } from "node:fs";

export const LAYERS = {
  semantic: "What components and apps read. Light and dark values are those of the default theme.",
  primitive: "The raw palette and scales. Do not use directly: read the semantic token that aliases it.",
};
const DEFAULT_THEME = "default";

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function entry(token, layer, light, dark) {
  // A primitive path starts with "core": drop it, so the category reads "color", not "core".
  const path = layer === "primitive" ? token.path.slice(1) : token.path;
  return {
    name: `--${token.name}`,
    layer,
    category: path[0],
    group: path.length > 2 ? path.slice(1, -1).join(".") : null,
    type: token.type ?? null,
    light,
    dark,
    modeDependent: light !== dark,
    description: token.description ?? "",
    usable: layer === "semantic",
  };
}

/** Builds the compact token data from the parsed `dist/tokens.json`. Pure and deterministic. */
export function compactTokens(docs, packageName = "@lufia/design-system") {
  const themed = docs.themes[DEFAULT_THEME];
  // A themed token can be defined for one mode only (a dark-only shadow over a shared one): each mode falls back
  // to the shared token, then to the other mode's value.
  const semantic = new Map();
  for (const [key, token] of Object.entries(docs.shared))
    semantic.set(key, entry(token, "semantic", token.value, token.value));
  for (const key of new Set([...Object.keys(themed.light), ...Object.keys(themed.dark)])) {
    const light = themed.light[key];
    const dark = themed.dark[key];
    const base = light ?? docs.shared[key] ?? dark;
    semantic.set(
      key,
      entry(
        base,
        "semantic",
        (light ?? docs.shared[key] ?? dark).value,
        (dark ?? docs.shared[key] ?? light).value,
      ),
    );
  }
  const primitives = Object.values(docs.primitives).map((token) =>
    entry(token, "primitive", token.value, token.value),
  );
  // Semantic tokens first: they are the ones a component may read.
  const rank = (token) => (token.layer === "semantic" ? 0 : 1);
  const tokens = [...semantic.values(), ...primitives].sort(
    (a, b) => rank(a) - rank(b) || compare(a.name, b.name),
  );
  return { schema: 1, package: packageName, theme: DEFAULT_THEME, layers: LAYERS, tokens };
}

/** Reads `dist/tokens.json` (built by `npm run tokens`) and compacts it; throws a readable error when it is missing. */
export function compactTokensFromFile(file, packageName) {
  if (!existsSync(file)) throw new Error(`${file} is missing; run \`npm run tokens\` first.`);
  return compactTokens(JSON.parse(readFileSync(file, "utf8")), packageName);
}
