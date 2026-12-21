import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = readFileSync(resolve(__dirname, "fieldControl.module.css"), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);
const [baseCss = "", forcedCss = ""] = source.split("@media (forced-colors: active) {");

const rules = (css: string) =>
  [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({
    selectors: (m[1] ?? "").split(/,(?![^()]*\))/).map((x) => x.trim()),
    body: m[2] ?? "",
  }));

/** The rule whose selector list is exactly `selectors`: a merged list fails the lookup. */
const rule = (css: string, ...selectors: string[]) =>
  rules(css).find(
    (r) => r.selectors.length === selectors.length && selectors.every((x) => r.selectors.includes(x)),
  )?.body ?? "";

const COVER = "var(--lufia-color-bg-field-autofill, var(--lufia-color-bg-field))";

describe("field control autofill CSS", () => {
  it.each(["-webkit-autofill", "autofill"])("covers :%s from tokens, in its own rule", (pseudo) => {
    const body = rule(baseCss, `.native:${pseudo}`);
    expect(body).toContain(`0 0 0 100rem ${COVER} inset`);
    expect(body).toContain("-webkit-text-fill-color: var(--lufia-color-text-default)");
    expect(body).toContain("filter: none");
  });

  it.each(["-webkit-autofill", "autofill"])(
    "tints the whole box, affixes included, for :%s, in its own rule",
    (pseudo) => {
      const body = rule(baseCss, `.box:not([data-readonly], [data-disabled]):has(.native:${pseudo})`);
      expect(body).toContain(`background: ${COVER}`);
    },
  );

  it("leaves the read-only and disabled boxes on their surface and never tints through :focus or invalid", () => {
    const tints = rules(baseCss).filter((r) => r.selectors.some((x) => x.includes(":has(.native:")));
    expect(tints.length).toBe(2);
    for (const r of tints) {
      expect(r.selectors.join()).toContain(":not([data-readonly], [data-disabled])");
      expect(r.body).not.toContain("border");
      expect(r.body).not.toContain("outline");
    }
    expect(rule(baseCss, ".box[data-readonly]")).toContain("background: var(--lufia-color-bg-surface)");
  });

  it.each(["-webkit-autofill", "autofill"])(
    "resets the box tint to Field under forced-colors for :%s",
    (pseudo) => {
      expect(rule(forcedCss, `.box[class]:has(.native:${pseudo})`)).toContain("background: Field");
    },
  );

  it("draws the invalid inner line once, on the box, and not through autofill rules", () => {
    const body = rule(baseCss, ".box[data-invalid]::after");
    expect(body).toContain("position: absolute");
    expect(body).toContain("pointer-events: none");
    // Border and inner line are one band over the border box, with the box's radius: no hairline at the corners.
    expect(body).toContain("inset: calc(-1 * var(--lufia-border-width-thin))");
    expect(body).toContain("border-radius: inherit");
    expect(body).toContain(
      "box-shadow: inset 0 0 0 calc(2 * var(--lufia-border-width-thin)) var(--lufia-color-status-danger-fg)",
    );
    expect(rule(baseCss, ".box[data-invalid]")).not.toContain("box-shadow");
    const invalidAutofill = rules(source).filter((r) =>
      r.selectors.some((x) => x.includes("data-invalid") && x.includes("autofill")),
    );
    expect(invalidAutofill).toEqual([]);
    expect(rule(forcedCss, ".box[data-invalid]::after")).toContain("CanvasText");
  });

  it.each(["-webkit-autofill", "autofill"])(
    "covers read-only and disabled boxes with the surface for :%s",
    (pseudo) => {
      const body = rule(
        baseCss,
        `.box[data-readonly] .native:${pseudo}`,
        `.box[data-disabled] .native:${pseudo}`,
      );
      expect(body).toContain("var(--lufia-color-bg-surface) inset");
    },
  );

  it.each(["-webkit-autofill", "autofill"])(
    "drops the cover for :%s under forced-colors, in every box state",
    (pseudo) => {
      const body = rule(forcedCss, `.box[class] .native:${pseudo}`);
      expect(body).toContain("box-shadow: none");
      expect(body).toContain("FieldText");
    },
  );

  it("squares the inner corners beside any sibling", () => {
    expect(rule(baseCss, "* + .native")).toContain("border-start-start-radius: 0");
    expect(rule(baseCss, ".native:not(:last-child)")).toContain("border-end-end-radius: 0");
  });

  it("draws one focus ring over the border, with no border colour change and no gap", () => {
    const body = rule(baseCss, ".box:has(:focus-visible)", ".box[data-open]");
    expect(body).toContain("outline: var(--lufia-border-width-thick) solid var(--lufia-color-focus-ring)");
    expect(body).toContain("outline-offset: calc(-1 * var(--lufia-border-width-thick))");
    expect(body).not.toContain("border-color");
  });

  it("draws one danger focus ring on an invalid box, joined to its danger border", () => {
    const body = rule(baseCss, ".box[data-invalid]:has(:focus-visible)", ".box[data-invalid][data-open]");
    // The ring replaces the focus-ring colour instead of adding a second outline around the danger border.
    expect(body).toContain("outline-color: var(--lufia-color-status-danger-fg)");
    expect(body).not.toContain("--lufia-color-focus-ring");
    // No gap and no seam: the ring overlaps the danger border, so border, inner line and ring read as one thicker ring.
    expect(body).toContain("outline-offset: calc(-1 * var(--lufia-border-width-thin))");
    expect(body).toContain(
      "outline-width: calc(var(--lufia-border-width-thick) + var(--lufia-border-width-thin))",
    );
    expect(body).not.toContain("box-shadow");
  });

  it("keeps the system highlight ring on a focused invalid box in forced colours", () => {
    const body = rule(forcedCss, ".box[data-invalid]:has(:focus-visible)", ".box[data-invalid][data-open]");
    expect(body).toContain("outline-color: Highlight");
  });
});

describe("field control touch target CSS", () => {
  it("gives the native input and select the full touch height, pulled over the border, on phones and touch screens", () => {
    expect(source).toMatch(
      /@media \(pointer: coarse\), \(width < 40rem\) \{\s*\.native:where\(input, select\) \{\s*min-block-size: var\(--lufia-target-touch, 2\.75rem\);\s*margin-block: calc\(-1 \* var\(--lufia-border-width-thin\)\);/,
    );
  });
});
