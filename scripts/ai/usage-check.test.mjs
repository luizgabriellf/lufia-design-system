import { describe, expect, it } from "vitest";
import { checkUsageSnippets } from "./usage-check.mjs";

const manifest = (...snippets) => ({
  components: snippets.map(([name, code]) => ({ name, docs: code === null ? null : { usage: { code } } })),
});
const button = 'import { Button } from "@lufia/design-system/components/Button";\n';

// Each case builds a TypeScript program over the package source: seconds, and slower under the coverage run in CI.
describe("checkUsageSnippets", { timeout: 60_000 }, () => {
  it("accepts a fragment that leaves app code and sibling roots undeclared", () => {
    const { problems, checked, skipped } = checkUsageSnippets(
      manifest(
        ["Ok", `${button}\n<Button onClick={save}>One</Button>\n<Button href="/x">Two</Button>`],
        ["None", null],
      ),
    );
    expect(problems).toEqual([]);
    expect(checked).toBe(1);
    expect(skipped).toEqual(["None"]);
  });

  it("fails on a prop that does not exist, a wrong value and a removed import", () => {
    const { problems } = checkUsageSnippets(
      manifest(
        ["NoProp", `${button}\n<Button flavour="x">A</Button>;`],
        ["BadValue", `${button}\n<Button variant="loud">A</Button>;`],
        ["NoExport", 'import { Nope } from "@lufia/design-system/components/Button";\n<Nope />;'],
      ),
    );
    expect(problems.join("\n")).toMatch(/NoProp usage snippet.*TS2322/);
    expect(problems.join("\n")).toMatch(/BadValue usage snippet.*TS2322/);
    expect(problems.join("\n")).toMatch(/NoExport usage snippet.*TS2305/);
  });

  it("fails on a package export used without its import, but not on a name that belongs to the app", () => {
    const { problems } = checkUsageSnippets({
      components: [
        {
          name: "Button",
          exports: [{ name: "Button" }],
          docs: { usage: { code: "<Button onClick={save}>x</Button>;" } },
        },
      ],
    });
    expect(problems.join("\n")).toMatch(/TS2304 Cannot find name 'Button'/);
    expect(problems.join("\n")).not.toMatch(/'save'/);
  });

  it("ignores an import from the app's own modules", () => {
    expect(
      checkUsageSnippets(manifest(["App", 'import Link from "next/link";\n<Link href="/">x</Link>;']))
        .problems,
    ).toEqual([]);
  });
});
