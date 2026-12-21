import { readFileSync } from "node:fs";
import { globSync } from "node:fs";

const sheets = globSync("src/components/**/*.module.css");
const flat = (path: string) => readFileSync(path, "utf8").replace(/\s+/g, " ");

describe("touch target token", () => {
  it("is always read with a fallback, so a page that has not loaded the tokens keeps the minimum", () => {
    expect(sheets.length).toBeGreaterThan(0);
    const bare = sheets.filter((path) => /var\(--lufia-target-touch\)/.test(readFileSync(path, "utf8")));
    expect(bare).toEqual([]);
  });

  it("gives the table toolbar search input and clear button the touch size at narrow widths", () => {
    const css = flat("src/components/TableToolbar/TableToolbar.module.css");
    // The whole bar (chips, dropdown, search box) takes the touch size from one property; the input sits inside the border.
    expect(css).toMatch(
      /@media \(pointer: coarse\), \(width < 40rem\) \{ \.toolbar \{ --toolbar-control-height: var\(--lufia-target-touch, 2\.75rem\); \} \.searchInput \{ min-block-size: calc\(var\(--toolbar-control-height\) - 2 \* var\(--lufia-border-width-thin\)\);/,
    );
    expect(css).toContain("min-block-size: var(--lufia-target-touch, 2.75rem); }");
  });

  it("gives the file remove button the touch size at narrow widths and a 24px floor everywhere", () => {
    const css = flat("src/components/FileField/FileField.module.css");
    expect(css).toMatch(/\.remove \{[^}]*min-block-size: 2\.25rem;/);
    expect(css).toMatch(
      /@media \(pointer: coarse\), \(width < 40rem\) \{ \.remove \{ min-inline-size: var\(--lufia-target-touch, 2\.75rem\); min-block-size: var\(--lufia-target-touch, 2\.75rem\);/,
    );
  });

  const phone = "@media \\(pointer: coarse\\), \\(width < 40rem\\) \\{";
  const touch = "var\\(--lufia-target-touch, 2\\.75rem\\)";

  it("keeps the file remove row at its desktop height with a negative block margin", () => {
    const css = flat("src/components/FileField/FileField.module.css");
    expect(css).toMatch(
      new RegExp(
        `${phone}[^@]*margin-block: calc\\(-1 \\* \\(var\\(--lufia-space-1\\) \\+ var\\(--lufia-border-width-thin\\)\\)\\);`,
      ),
    );
  });

  it("gives both sizes of segmented toggle segment the touch height", () => {
    const css = flat("src/components/SegmentedToggle/SegmentedToggle.module.css");
    expect(css).toMatch(
      new RegExp(
        `${phone} \\.segment, \\.root\\[data-size="sm"\\] \\.segment \\{ min-block-size: ${touch}; \\}`,
      ),
    );
  });

  it("gives the notification panel tabs, summary action and icon-only mark-all the touch size", () => {
    const css = flat("src/components/NotificationCenter/NotificationPanel.module.css");
    expect(css).toMatch(
      new RegExp(
        `${phone} \\.tab, \\.summaryAction \\{ min-block-size: ${touch}; \\} \\.markAll \\{ min-inline-size: ${touch}; \\}`,
      ),
    );
  });

  it("makes the checkbox row, dense size included, and the switch label the touch height", () => {
    const checkbox = flat("src/components/Checkbox/Checkbox.module.css");
    expect(checkbox).toMatch(
      new RegExp(`${phone} \\.row, \\.root\\[data-size="sm"\\] \\.row \\{ min-block-size: ${touch}; \\}`),
    );
    const sw = flat("src/components/Switch/Switch.module.css");
    expect(sw).toMatch(new RegExp(`${phone}[^@]*\\.label \\{[^}]*min-block-size: ${touch};`));
    expect(sw).toMatch(
      new RegExp(`${phone}[^@]*\\.switch::before, \\.input::before \\{ content: ""; position: absolute;`),
    );
  });

  it("keeps the radio option a touch-height row at every width", () => {
    const css = flat("src/components/RadioGroup/RadioGroup.module.css");
    expect(css).toMatch(/\.option \{[^}]*min-block-size: var\(--lufia-control-height\);/);
  });

  it("makes a clickable stepper dot a touch-size box that draws its circle with a pseudo-element", () => {
    const css = flat("src/components/Stepper/Stepper.module.css");
    expect(css).toMatch(
      new RegExp(
        `${phone}[^@]*button\\.dot \\{ inline-size: ${touch}; block-size: ${touch}; margin-block: calc\\(\\(32px - ${touch}\\) / 2\\);`,
      ),
    );
    expect(css).toMatch(/button\.dot::before \{ content: ""; position: absolute; z-index: -1;/);
  });
});
