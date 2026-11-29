import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { mdxToMarkdown, readFoundations } from "./foundations.mjs";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../docs/ai");
const read = (file) => readFileSync(path.join(DIR, file), "utf8");
const table = (head, rows) => [head.join(" | "), ...rows.map((row) => row.join(" | "))].join("\n");

describe("mdxToMarkdown", () => {
  const source = [
    'import { Meta } from "@storybook/addon-docs/blocks";',
    "import {",
    "  A,",
    "  B,",
    '} from "../blocks/AB";',
    "",
    '<Meta title="Foundations/Demo" />',
    "",
    "<PatternHeader",
    '  title="Demo"',
    "/>",
    "",
    "Text before.",
    "",
    '<TokenTable group="space" />',
    '<TokenTable group="space.x" />',
    "",
    "<DocTable",
    '  label="Demo tokens"',
    '  head={["Token", "Use"]}',
    "  rows={[",
    '    ["`--a`", "First"],',
    '    ["`--b`", "Second"],',
    "  ]}",
    "/>",
    "",
    "<Canvas of={Stories.One} />",
    "",
    "```tsx",
    "<Card>kept in a fence</Card>",
    "```",
  ].join("\n");
  const markdown = mdxToMarkdown(source, table);

  it("drops imports, Meta, the page header and story canvases", () => {
    expect(markdown).not.toMatch(/import |<Meta|PatternHeader|Canvas|A,/);
    expect(markdown).toContain("Text before.");
  });

  it("turns a DocTable into a table and a TokenTable into one pointer per category", () => {
    expect(markdown).toContain("Demo tokens:\n\nToken | Use\n`--a` | First\n`--b` | Second");
    expect(markdown.match(/--category space\b/g)).toHaveLength(1);
  });

  it("leaves code fences untouched", () => {
    expect(markdown).toContain("```tsx\n<Card>kept in a fence</Card>\n```");
  });
});

describe("Foundations in the llms files", () => {
  const pages = readFoundations(table);

  it("reads every Foundations page, the guides last", () => {
    expect(pages.map((p) => p.title)).toEqual([
      "Colors",
      "Spacing",
      "Typography",
      "Radius and borders",
      "Elevation",
      "Motion",
      "Icons",
      "Creating a theme",
      "Theming components",
    ]);
    for (const page of pages) {
      expect(page.summary).not.toBe("");
      expect(page.markdown).not.toMatch(/^import .*(storybook|"\.\.?\/)/m);
      expect(page.docsId).toMatch(/^foundations-[a-z0-9-]+--docs$/);
    }
  });

  it("links them from llms.txt and inlines their text in llms-full.txt", () => {
    const llms = read("llms.txt");
    for (const page of pages) expect(llms).toContain(`?path=/docs/${page.docsId}`);
    const full = read("llms-full.txt");
    expect(full).toContain("\n# Foundations\n");
    expect(full).toContain("## Theming components");
    // A DocTable of ThemingComponents is a real table in the file.
    expect(full).toContain("| `--lufia-page-header-eyebrow-color` |");
    expect(full).not.toMatch(/<DocTable|<PatternHeader|<Canvas/);
  });
});

describe("per-category llms files", () => {
  it("has one file per category, each linked from llms.txt and holding that category's specs", () => {
    const llms = read("llms.txt");
    const forms = read("llms-forms.txt");
    expect(llms).toContain("/llms-forms.txt)");
    expect(llms).toContain("/llms-data-display.txt)");
    expect(llms).toContain("/llms-foundations.txt)");
    expect(forms).toContain("## Combobox");
    expect(forms).not.toContain("## Modal");
    expect(read("llms-overlays.txt")).toContain("## Modal");
    expect(read("llms-foundations.txt")).toContain("## Colors");
    expect(read("llms-full.txt").length).toBeGreaterThan(read("llms-data-display.txt").length * 3);
  });
});
