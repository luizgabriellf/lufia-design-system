/**
 * Reads the Foundations pages (`src/docs/Foundations/*.mdx`) as agent-facing Markdown, so llms.txt can link them and
 * llms-full.txt can carry their text. The MDX is the single source: JSX (imports, `<Meta>`, the page header, demos,
 * story canvases) is dropped, a `DocTable` becomes a Markdown table and a `TokenTable` becomes a pointer to the token
 * lookup, so the text never drifts from the page.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { ROOT } from "./build-manifest.mjs";

const DIR = "src/docs/Foundations";
/** Reading order; a page not listed here follows, alphabetically. */
const ORDER = [
  "Colors",
  "Spacing",
  "Typography",
  "Radius",
  "Elevation",
  "Motion",
  "Icons",
  "CreatingATheme",
  "ThemingComponents",
];

const attribute = (source, name) => new RegExp(`${name}="([^"]*)"`).exec(source)?.[1] ?? null;
/** Storybook's id of a docs page: every title segment lowercased, runs of other characters collapsed to a dash. */
const storyId = (title) =>
  `${title
    .split("/")
    .map((segment) =>
      segment
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
    )
    .join("-")}--docs`;

const stringOf = (node) =>
  ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) ? node.text : null;
const strings = (node) => {
  if (!node || !ts.isArrayLiteralExpression(node)) return null;
  const items = node.elements.map(stringOf);
  return items.every((item) => item !== null) ? items : null;
};

/** A multi-line `<DocTable label head rows />` as `label:` and a Markdown table; null when it is not plain strings. */
function docTable(jsx, table) {
  const file = ts.createSourceFile("block.tsx", jsx, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const element = file.statements[0]?.expression;
  if (!element || !ts.isJsxSelfClosingElement(element)) return null;
  const props = new Map();
  for (const attr of element.attributes.properties) {
    if (!ts.isJsxAttribute(attr) || !attr.initializer) continue;
    props.set(
      attr.name.text,
      ts.isStringLiteral(attr.initializer) ? attr.initializer.text : attr.initializer.expression,
    );
  }
  const head = strings(props.get("head"));
  const rowsNode = props.get("rows");
  const rows = rowsNode && ts.isArrayLiteralExpression(rowsNode) ? rowsNode.elements.map(strings) : null;
  if (!head || !rows || rows.some((row) => !row)) return null;
  const label = typeof props.get("label") === "string" ? `${props.get("label")}:\n\n` : "";
  return `${label}${table(head, rows)}`;
}

/** Plain Markdown of one MDX page: the text with the JSX taken out. `table(head, rows)` renders a Markdown table. */
export function mdxToMarkdown(source, table) {
  const out = [];
  const lines = source.split("\n");
  let fenced = false;
  let importing = false;
  let tag = null;
  let lastTokenGroup = null;
  for (const line of lines) {
    if (tag) {
      tag.push(line);
      if (line.trim() === "/>" || /\/>\s*$/.test(line)) {
        const block = tag.join("\n");
        const rendered = /^<DocTable\b/.test(block) ? docTable(block, table) : null;
        if (rendered) out.push(rendered);
        tag = null;
      }
      continue;
    }
    if (/^\s*```/.test(line)) fenced = !fenced;
    if (fenced || /^\s*```/.test(line)) {
      out.push(line);
      continue;
    }
    if (importing) {
      if (/\bfrom\s+["'][^"']+["'];?\s*$/.test(line)) importing = false;
      continue;
    }
    if (/^import\b/.test(line)) {
      importing = !/(\bfrom\s+)?["'][^"']+["'];?\s*$/.test(line);
      continue;
    }
    const token =
      /^<TokenTable\b[^>]*\bgroup="([^"]+)"/.exec(line) ??
      (/^<ColorExplorer\b/.test(line) ? [null, "color"] : null);
    if (token) {
      const category = token[1].split(".")[0];
      if (category !== lastTokenGroup)
        out.push(
          `Token values: \`npx --no-install lufia-ai tokens --category ${category}\` (the \`list_tokens\` MCP tool takes the same category).`,
        );
      lastTokenGroup = category;
      continue;
    }
    if (/^<[A-Za-z]/.test(line)) {
      if (/\/>\s*$/.test(line)) {
        // A one-line element: nothing to keep.
      } else if (/^<[A-Za-z][^>]*>\s*$/.test(line) && !line.includes(" ")) {
        // An opening tag with children, such as <Section>: drop the tag and keep what is inside.
      } else tag = [line];
      continue;
    }
    if (/^<\/[A-Za-z]/.test(line)) continue;
    out.push(line);
  }
  return out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Every Foundations page as `{ file, title, summary, docsId, markdown }`, in reading order. */
export function readFoundations(table) {
  const files = readdirSync(path.join(ROOT, DIR))
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => file.replace(/\.mdx$/, ""))
    .sort((a, b) => {
      const [x, y] = [ORDER.indexOf(a), ORDER.indexOf(b)];
      return (x < 0 ? ORDER.length : x) - (y < 0 ? ORDER.length : y) || (a < b ? -1 : a > b ? 1 : 0);
    });
  return files.map((name) => {
    const source = readFileSync(path.join(ROOT, DIR, `${name}.mdx`), "utf8");
    const header = /<PatternHeader[\s\S]*?\/>/.exec(source)?.[0] ?? "";
    const title = attribute(header, "title") ?? name;
    const summary = attribute(header, "summary") ?? "";
    const pageTitle = /<Meta title="([^"]+)"/.exec(source)?.[1] ?? `Foundations/${title}`;
    return {
      file: `${DIR}/${name}.mdx`,
      title,
      summary,
      docsId: storyId(pageTitle),
      markdown: mdxToMarkdown(source, table),
    };
  });
}
