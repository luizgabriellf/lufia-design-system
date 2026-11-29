/**
 * Read-only lookup over the Lufia AI manifest (`components.json`). The single source of truth for the repository
 * script (`npm run ai:*`) and the shipped `lufia-ai` CLI and MCP server: it is copied unchanged into `dist/cli/`.
 * Plain ESM with node built-ins only. No inference: every displayed prop, type and example comes from the manifest.
 */
import { readFileSync } from "node:fs";

const STORYBOOK_URL = "https://luizgabriellf.github.io/lufia-design-system/";

const normalize = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const STOPWORDS = new Set(
  (
    "a an the and or of to in on at by for with from into onto as is are be it its this that these those " +
    "i we you my our your me do does how what which when where why can should would could want need " +
    "show display use using make build create add get give find before after over under about"
  ).split(" "),
);

/** Query terms: lowercase words, no stopwords, nothing shorter than 2 characters. */
const termsOf = (value) =>
  (normalize(value).match(/[a-z0-9]+/g) ?? []).filter((term) => term.length >= 2 && !STOPWORDS.has(term));

/** True when a query term is the start of a word in the text, so "drop" finds "dropdown" but "own" does not. */
const startsWord = (text, term) => text.split(/[^a-z0-9]+/).some((word) => word.startsWith(term));

/** Word boundaries of a PascalCase name: "ConfirmDialog" is "confirm dialog". */
const nameWords = (name) => normalize(String(name).replace(/([a-z0-9])([A-Z])/g, "$1 $2"));

export function loadManifest(manifestPath) {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  if (!Array.isArray(manifest.components)) {
    throw new Error("Invalid Lufia component manifest");
  }
  return manifest;
}

export function listComponents(manifest) {
  return manifest.components
    .map((component) => ({
      name: component.name,
      category: component.category,
      status: component.status,
      summary: component.summary,
      import: component.entry.subpath,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}

/**
 * Search across names, descriptions and usage guidance, not assumed React APIs.
 * Terms are OR-ed and weighted by where they match (name, summary, guidance, category, props), a match at the start
 * of a word counting for more than one inside a word;
 * a component matching more terms ranks higher, and an exact component name always comes first.
 */
export function searchComponents(manifest, query, limit = 8) {
  const terms = [...new Set(termsOf(query))];
  if (!terms.length) return [];
  const ranked = [];
  for (const component of manifest.components) {
    const name = normalize(component.name);
    const words = nameWords(component.name);
    const category = normalize(component.category);
    const summary = normalize(component.summary);
    const guidance = normalize(
      [
        ...(component.docs?.whenToUse ?? []),
        ...(component.docs?.whenNotToUse ?? []),
        component.docs?.overview ?? "",
      ].join(" "),
    );
    const propNames = normalize(
      component.exports
        .filter((item) => item.kind === "component")
        .flatMap((item) => item.props.map((prop) => prop.name))
        .join(" "),
    );
    let score = 0;
    let matched = 0;
    let exactName = false;
    for (const term of terms) {
      let weight = 0;
      if (name === term) {
        weight = 100;
        exactName = true;
      } else if (name.startsWith(term)) weight = 45;
      else if (startsWord(words, term)) weight = 38;
      else if (name.includes(term)) weight = 30;
      else if (startsWord(summary, term)) weight = 18;
      else if (summary.includes(term)) weight = 14;
      else if (startsWord(guidance, term)) weight = 10;
      else if (guidance.includes(term)) weight = 8;
      else if (category.includes(term)) weight = 7;
      else if (propNames.includes(term)) weight = 3;
      if (!weight) continue;
      matched += 1;
      score += weight;
    }
    if (matched) {
      // Covering more of the query beats one strong partial match.
      score += matched * 5;
      ranked.push({
        name: component.name,
        category: component.category,
        status: component.status,
        summary: component.summary,
        import: component.entry.subpath,
        score,
        exactName,
      });
    }
  }
  return ranked
    .sort(
      (a, b) =>
        Number(b.exactName) - Number(a.exactName) || b.score - a.score || a.name.localeCompare(b.name, "en"),
    )
    .slice(0, Math.min(Math.max(1, limit), 20))
    .map((entry) => {
      delete entry.exactName;
      return entry;
    });
}

export function inspectComponent(manifest, name) {
  const component = manifest.components.find((item) => normalize(item.name) === normalize(name));
  if (!component) return null;
  return {
    name: component.name,
    category: component.category,
    status: component.status,
    summary: component.summary,
    import: component.entry.subpath,
    exports: component.exports,
    aliases: component.aliases,
    usage: component.docs?.usage ?? null,
    whenToUse: component.docs?.whenToUse ?? [],
    whenNotToUse: component.docs?.whenNotToUse ?? [],
    a11y: component.a11y,
    motion: component.motion,
    tokens: component.tokens,
    storybook: component.story?.docsId ? `${STORYBOOK_URL}?path=/docs/${component.story.docsId}` : null,
    stories: component.story?.stories ?? [],
  };
}

/** Up to `count` component names for a name that matched nothing: the top search matches, then the closest spellings. */
export function suggestComponents(manifest, name, count = 3) {
  const picked = searchComponents(manifest, name, count).map((entry) => entry.name);
  if (picked.length < count) {
    const wanted = normalize(name);
    const close = manifest.components
      .map((component) => ({
        name: component.name,
        distance: editDistance(wanted, normalize(component.name)),
      }))
      .filter((entry) => entry.distance <= Math.max(2, Math.floor(wanted.length / 3)))
      .sort((a, b) => a.distance - b.distance || a.name.localeCompare(b.name, "en"));
    for (const entry of close)
      if (picked.length < count && !picked.includes(entry.name)) picked.push(entry.name);
  }
  return picked;
}

function editDistance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1)
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    previous = row;
  }
  return previous[b.length];
}

/** The message for a component name the manifest does not know, with the closest matches when there are any. */
export function unknownComponentMessage(manifest, name) {
  const suggestions = suggestComponents(manifest, name);
  return {
    text: `Unknown component: ${name}${suggestions.length ? `. Did you mean: ${suggestions.join(", ")}?` : ""}`,
    suggestions,
  };
}

/** Reads the compact token data (`dist/ai/tokens.json`). */
export function loadTokens(tokensPath) {
  const data = JSON.parse(readFileSync(tokensPath, "utf8"));
  if (!Array.isArray(data.tokens)) throw new Error("Invalid Lufia token data");
  return data;
}

const DEFAULT_TOKEN_LIMIT = 50;

/**
 * Searches the design tokens. `query` terms are OR-ed over the name, category, group and description (a match at the
 * start of a word counts for more); `category` is the first path segment (`color`, `space`, `motion`...). Semantic
 * tokens come before primitives, which are marked `usable: false`: do not use those directly.
 */
export function listTokens(data, { query, category, limit = DEFAULT_TOKEN_LIMIT } = {}) {
  const categories = [...new Set(data.tokens.map((token) => token.category))].sort();
  let pool = data.tokens;
  if (category) {
    const wanted = normalize(category);
    if (!categories.includes(wanted)) {
      throw new Error(`Unknown token category: ${category}. Known categories: ${categories.join(", ")}`);
    }
    pool = pool.filter((token) => token.category === wanted);
  }
  const terms = [...new Set(termsOf(query))];
  let matches = pool;
  if (terms.length) {
    matches = [];
    for (const token of pool) {
      const name = normalize(token.name.replace(/^--lufia-/, "")).replace(/-/g, " ");
      const meta = normalize(`${token.category} ${token.group ?? ""}`).replace(/[-.]/g, " ");
      const description = normalize(token.description);
      let score = 0;
      for (const term of terms) {
        if (startsWord(name, term)) score += 40;
        else if (name.includes(term)) score += 25;
        else if (startsWord(meta, term)) score += 15;
        else if (startsWord(description, term)) score += 10;
        else if (description.includes(term)) score += 6;
      }
      if (score) matches.push({ token, score });
    }
    matches = matches
      .sort(
        (a, b) =>
          Number(b.token.usable) - Number(a.token.usable) ||
          b.score - a.score ||
          a.token.name.localeCompare(b.token.name, "en"),
      )
      .map((match) => match.token);
  }
  return { total: matches.length, tokens: matches.slice(0, limit) };
}

/** Plain-text rendering of a `tokens` result. */
export function formatTokens(result) {
  if (!result.tokens.length) return "No matching tokens. Try a different phrase or a category.";
  const lines = result.tokens.map((token) => {
    const where = [token.category, token.group].filter(Boolean).join("/");
    const values = token.modeDependent
      ? `light: ${token.light}  dark: ${token.dark}`
      : `value: ${token.light}`;
    return [
      `${token.name} (${token.layer}, ${where})${token.usable ? "" : " do not use directly"}`,
      `  ${values}${token.description ? `\n  ${token.description}` : ""}`,
    ].join("\n");
  });
  if (result.total > result.tokens.length)
    lines.push(`\n${result.total - result.tokens.length} more: narrow the query or pass a category.`);
  return lines.join("\n");
}

/**
 * Parses the Changesets `CHANGELOG.md` into entries, newest first: `{ version, sections: [{ type, changes }] }`, where
 * `type` is the heading ("Minor Changes") and each change is `{ text, pr }`; the pull request link, commit link and
 * "Thanks" credit that Changesets prefixes are dropped from `text`.
 */
export function parseChangelog(markdown) {
  const entries = [];
  let entry = null;
  let section = null;
  let change = null;
  const flush = () => {
    if (change && section) section.changes.push(finishChange(change));
    change = null;
  };
  for (const line of markdown.split("\n")) {
    const version = /^## (\d+\.\d+\.\d+\S*)\s*$/.exec(line);
    const type = /^### (.+?)\s*$/.exec(line);
    if (version) {
      flush();
      entry = { version: version[1], sections: [] };
      section = null;
      entries.push(entry);
    } else if (type && entry) {
      flush();
      section = { type: type[1], changes: [] };
      entry.sections.push(section);
    } else if (/^- /.test(line) && entry) {
      flush();
      // A hand-written entry (the first release) has bullets under no "###" heading.
      if (!section) {
        section = { type: "Changes", changes: [] };
        entry.sections.push(section);
      }
      change = [line.slice(2)];
    } else if (change) {
      change.push(line.replace(/^ {2}/, ""));
    }
  }
  flush();
  return entries;
}

function finishChange(lines) {
  const raw = lines.join("\n").trim();
  const pr = /^\[#(\d+)\]/.exec(raw)?.[1];
  const text = raw
    .replace(
      /^(?:\[#\d+\]\([^)]*\)\s*)?(?:\[`[0-9a-f]+`\]\([^)]*\)\s*)?(?:Thanks \[@[^\]]+\]\([^)]*\)!\s*)?-?\s*/,
      "",
    )
    .trim();
  return { text, pr: pr ? `#${pr}` : null };
}

/** `x.y.z[-pre]` as numbers plus the prerelease identifiers (empty for a release). */
const parseVersion = (version) => {
  const [base, pre = ""] = String(version).replace(/^v/, "").split(/-(.*)/s);
  return { numbers: base.split(".").map(Number), pre: pre ? pre.split(".") : [] };
};
/** Semver order: a prerelease sorts before its release, identifiers compare numerically when both are numbers. */
const versionAfter = (a, b) => {
  const [x, y] = [parseVersion(a), parseVersion(b)];
  for (let i = 0; i < 3; i += 1) if (x.numbers[i] !== y.numbers[i]) return x.numbers[i] > y.numbers[i];
  if (!x.pre.length || !y.pre.length) return !x.pre.length && y.pre.length > 0;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i += 1) {
    const [p, q] = [x.pre[i], y.pre[i]];
    if (p === q) continue;
    if (p === undefined || q === undefined) return p !== undefined;
    const numeric = /^\d+$/.test(p) && /^\d+$/.test(q);
    return numeric ? Number(p) > Number(q) : p > q;
  }
  return false;
};

/** The entries newer than `since` (an `x.y.z` or `x.y.z-pre` version, a leading `v` allowed), newest first. Throws on a malformed version. */
export function changesSince(entries, since) {
  const given = String(since ?? "").trim();
  if (!/^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(given))
    throw new Error(
      `Invalid version: ${given || "(missing)"}. Use x.y.z (a prerelease suffix is allowed), for example 0.80.0.`,
    );
  const from = given.replace(/^v/, "");
  return {
    since: from,
    latest: entries[0]?.version ?? null,
    entries: entries.filter((entry) => versionAfter(entry.version, from)),
  };
}

/** Plain-text rendering of a `changes` result. */
export function formatChanges(result) {
  if (!result.entries.length)
    return `No changes after ${result.since}${result.latest ? ` (latest release in this install: ${result.latest})` : ""}.`;
  const lines = [];
  for (const entry of result.entries) {
    lines.push(`## ${entry.version}`);
    for (const section of entry.sections) {
      lines.push(`### ${section.type}`);
      for (const change of section.changes) lines.push(`- ${change.pr ? `${change.pr} ` : ""}${change.text}`);
    }
    lines.push("");
  }
  return lines.join("\n").trimEnd();
}

/** Validates a `--limit` / `limit` value; returns the integer or throws. */
export function parseLimit(value, fallback = 8, max = 20) {
  if (value === undefined || value === null) return fallback;
  const count = Number(value);
  if (!Number.isInteger(count) || count < 1 || count > max) {
    throw new Error(`limit must be an integer between 1 and ${max}`);
  }
  return count;
}

/** Plain-text rendering of a `search` or `list` result. */
export function formatList(entries) {
  if (!entries.length) return "No documented matches. Try a different phrase.";
  return entries
    .map(
      (entry) =>
        `${entry.name} (${entry.category}, ${entry.status})\n  ${entry.summary}\n  import: ${entry.import}`,
    )
    .join("\n");
}

/** Plain-text rendering of a `show` result. */
export function formatComponent(result) {
  const lines = [
    `${result.name} — ${result.summary}`,
    `Import: ${result.import}`,
    `Status: ${result.status}`,
  ];
  for (const entry of result.exports) {
    if (entry.kind !== "component") continue;
    lines.push(`\n${entry.name} props:`);
    for (const prop of entry.props) {
      lines.push(
        `  ${prop.name}${prop.required ? " (required)" : ""}: ${prop.type}${prop.description ? ` — ${prop.description}` : ""}`,
      );
    }
    if (entry.nativeProps) lines.push("  Native element attributes also apply.");
  }
  if (result.whenToUse.length) lines.push("\nUse when: " + result.whenToUse.join("; "));
  if (result.whenNotToUse.length) lines.push("Avoid when: " + result.whenNotToUse.join("; "));
  if (result.usage) lines.push(`\nExample (${result.usage.language}):\n${result.usage.code}`);
  if (result.storybook) lines.push(`\nStorybook: ${result.storybook}`);
  return lines.join("\n");
}

/** Value of `--name <value>` in `args`, or undefined. */
const flagValue = (args, name) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? args[at + 1] : undefined;
};

/**
 * Runs one lookup command and returns the text to print. Throws on bad input (the caller prints the message).
 * The files are resolved by the caller: the repo script points at `docs/ai`, the shipped CLI at `dist/ai`.
 * `manifestPath` is required; `loadTokens` (a function returning the compact token data) and `changelogPath` are needed
 * only by `tokens` and `changes`.
 */
export function execute(argv, { manifestPath, usage, loadTokens: tokensLoader, changelogPath }) {
  const [command, ...args] = argv;
  if (!command || ["--help", "-h", "help"].includes(command)) return usage;
  const json = args.includes("--json");
  const valued = ["--limit", "--category"];
  const positional = args.filter((arg, index) => !arg.startsWith("--") && !valued.includes(args[index - 1]));
  const manifest = loadManifest(manifestPath);
  let result;
  if (command === "list") {
    result = listComponents(manifest);
  } else if (command === "search") {
    const limit = parseLimit(flagValue(args, "limit"));
    if (!positional.length) throw new Error(`Missing search query.\n\n${usage}`);
    result = searchComponents(manifest, positional.join(" "), limit);
  } else if (command === "show") {
    result = inspectComponent(manifest, positional[0]);
    if (!result) throw new Error(unknownComponentMessage(manifest, positional[0] ?? "(missing)").text);
  } else if (command === "tokens") {
    if (!tokensLoader) throw new Error("Token data is not available in this install.");
    const limit = flagValue(args, "limit");
    result = listTokens(tokensLoader(), {
      query: positional.join(" "),
      category: flagValue(args, "category"),
      limit: limit === undefined ? undefined : parseLimit(limit, DEFAULT_TOKEN_LIMIT, 200),
    });
  } else if (command === "changes") {
    if (!changelogPath) throw new Error("The changelog is not available in this install.");
    result = changesSince(parseChangelog(readFileSync(changelogPath, "utf8")), positional[0]);
  } else {
    throw new Error(`Unknown command: ${command}. Run with --help.`);
  }
  if (json) return JSON.stringify(result, null, 2);
  if (command === "show") return formatComponent(result);
  if (command === "tokens") return formatTokens(result);
  if (command === "changes") return formatChanges(result);
  return formatList(result);
}
