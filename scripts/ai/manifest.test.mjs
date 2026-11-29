import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import path from "node:path";
import {
  KEYBOARD_EXEMPT,
  ROOT,
  buildManifest,
  isClientComponent,
  rendersFocusable,
  startsWithUseClient,
} from "./build-manifest.mjs";

describe("component manifest", () => {
  let manifest;
  beforeAll(() => {
    manifest = buildManifest();
  }, 120_000);

  const component = (name) => manifest.components.find((c) => c.name === name);
  const prop = (name, propName) =>
    component(name)
      .exports.find((e) => e.name === name)
      .props.find((p) => p.name === propName);

  it("describes every prop of every exported component", () => {
    const undescribed = manifest.components.flatMap((c) =>
      c.exports.flatMap((e) =>
        (e.props ?? []).filter((p) => !p.description).map((p) => `${e.name}.${p.name}`),
      ),
    );
    expect(undescribed).toEqual([]);
  });

  it("joins a hard-wrapped bullet of an MDX section instead of cutting it at the first line", () => {
    const notes = component("StackedBar").a11y.notes;
    expect(notes[0]).toMatch(/^The root is a `role="group"`.*its share \("Active 48 \(62%\)"\)\.$/);
    expect(
      component("Badge").a11y.notes.some((note) => note.includes("never reuse one word for two tones")),
    ).toBe(true);
  });

  it("writes out the literals of a union alias", () => {
    expect(prop("Button", "variant").type).toBe('"primary" | "secondary" | "ghost" | "danger" | "link"');
    expect(component("Button").aliases.ButtonVariant).toBe(
      '"primary" | "secondary" | "ghost" | "danger" | "link"',
    );
  });

  it("lists the members of the object a hook returns", () => {
    const hook = component("Toast").exports.find((e) => e.name === "useToast");
    expect(hook.returnMembers.map((m) => m.name)).toEqual([
      "show",
      "info",
      "success",
      "warning",
      "error",
      "dismiss",
      "clear",
    ]);
    expect(hook.returnMembers.find((m) => m.name === "dismiss").type).toBe("(id: string) => void");
    const boolean = component("usePrefersReducedMotion").exports.find(
      (e) => e.name === "usePrefersReducedMotion",
    );
    expect(boolean.returnMembers).toBeNull();
  });

  it("describes the forms of a discriminated union of props", () => {
    const button = component("Button").exports.find((e) => e.name === "Button");
    expect(button.variants.discriminant).toBe("href");
    const link = button.variants.branches.find((b) => b.name === "AsLink");
    expect(link.props.find((p) => p.name === "href")).toMatchObject({ type: "string", required: true });
    expect(prop("Button", "href").required).toBe(false);
    // `disabled` is native in one form and declared in the other with the same type: not branch-specific.
    for (const branch of button.variants.branches) {
      expect(branch.props.map((p) => p.name)).not.toContain("disabled");
    }
    expect(link.props.find((p) => p.name === "download")).toMatchObject({ native: true });
    expect(button.variants.nativeTypesDiffer).toBe(true);
  });

  it("names the forms of an Omit-wrapped union by what selects them, and flags type-only differences", () => {
    const icon = component("IconButton").exports.find((e) => e.name === "IconButton");
    expect(icon.variants.branches.map((b) => b.name)).toEqual(["href: undefined", "href: string"]);
    const bar = component("AppShell").exports.find((e) => e.name === "MobileFloatBarButton");
    for (const branch of bar.variants.branches) {
      expect(branch.props.find((p) => p.name === "onClick")).toMatchObject({ onlyTypeDiffers: true });
    }
  });

  it("keeps `| undefined` on a required return member", () => {
    const hook = component("FormField").exports.find((e) => e.name === "useFormFieldControl");
    const member = (name) => hook.returnMembers.find((m) => m.name === name);
    expect(member("disabled")).toMatchObject({ type: "true | undefined", required: true });
    expect(member("id").type).toBe("string | undefined");
    expect(component("Select").exports.find((e) => e.name === "Select").variants).toBeUndefined();
  });

  it("uses the word dropdown for Select and Combobox", () => {
    expect(component("Select").summary).toMatch(/dropdown/);
    expect(component("Combobox").summary).toMatch(/dropdown/);
  });

  describe("keyboard", () => {
    it("is a table for an interactive component and found in Accessibility when there is no Keyboard section", () => {
      expect(component("Button").a11y.keyboard.length).toBeGreaterThan(0);
      // Checkbox keeps its key table inside "Accessibility".
      expect(component("Checkbox").a11y.keyboard.map((row) => row.keys)).toContain("Space");
    });

    it('is the explicit marker "none" for a static component and for a listed exemption', () => {
      expect(component("Badge").a11y.keyboard).toBe("none");
      expect(component("Reveal").a11y.keyboard).toBe("none");
      expect(Object.keys(KEYBOARD_EXEMPT)).toContain("Reveal");
    });

    it('renders "none" as a line in the spec, not as an empty section', () => {
      const spec = readFileSync(path.join(ROOT, "docs/ai/components/Badge.md"), "utf8");
      expect(spec).toContain("No keyboard interaction of its own.");
    });

    it("is a table for a component that renders focusable output, never an inferred none", () => {
      for (const name of ["SortableTh", "Stepper", "AttentionList", "QueueSummary", "CitationList"]) {
        const keyboard = component(name).a11y.keyboard;
        expect(Array.isArray(keyboard) && keyboard.length > 0).toBe(true);
      }
      const marked = manifest.components.filter((c) => c.a11y.keyboard === "none").map((c) => c.name);
      expect(marked.sort()).toEqual(Object.keys(KEYBOARD_EXEMPT).sort());
    });

    it("detects focusable output in a source, ignoring comments", () => {
      expect(rendersFocusable("src/components/SortableTh")).toBe(true);
      expect(rendersFocusable("src/components/SkeletonCard")).toBe(false);
      expect(rendersFocusable("src/components/Badge")).toBe(false);
    });

    it("has a reason for every exemption and a table or an exemption for every client component", () => {
      for (const reason of Object.values(KEYBOARD_EXEMPT)) expect(reason.length).toBeGreaterThan(10);
      const bare = manifest.components
        .filter((c) => isClientComponent(c.source) || rendersFocusable(c.source))
        .filter((c) => !(c.name in KEYBOARD_EXEMPT) && !(c.a11y.keyboard.length > 0))
        .map((c) => c.name);
      expect(bare).toEqual([]);
    });
  });

  it("labels every component with a status", () => {
    expect(manifest.components.filter((c) => !c.status).map((c) => c.name)).toEqual([]);
  });
});

describe("startsWithUseClient", () => {
  it("finds the directive after leading comments and nowhere else", () => {
    expect(startsWithUseClient('"use client";\nexport {}')).toBe(true);
    expect(startsWithUseClient("/* header */\n// note\n'use client';")).toBe(true);
    expect(startsWithUseClient("import x from 'y';\n'use client';")).toBe(false);
    expect(startsWithUseClient("/* never closed 'use client'")).toBe(false);
  });

  it("stays linear on input that made the old pattern backtrack", () => {
    const hostile = "/*" + "*//*".repeat(20_000);
    const started = performance.now();
    expect(startsWithUseClient(hostile)).toBe(false);
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});
