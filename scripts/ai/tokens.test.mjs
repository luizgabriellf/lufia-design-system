import { describe, expect, it } from "vitest";
import { compactTokens } from "./tokens.mjs";

const token = (path, value, description = "") => ({
  name: `lufia-${path.join("-")}`,
  path,
  value,
  type: "color",
  description,
});

const docs = {
  shared: {
    "space.2": token(["space", "2"], "8px"),
    "shadow.sm": token(["shadow", "sm"], "0 1px 2px #0003", "Small shadow"),
  },
  primitives: { "core.color.red.500": token(["core", "color", "red", "500"], "#ef4444") },
  themes: {
    default: {
      light: { "color.bg.canvas": token(["color", "bg", "canvas"], "#fff", "The page") },
      dark: {
        "color.bg.canvas": token(["color", "bg", "canvas"], "#000", "The page"),
        "shadow.sm": token(["shadow", "sm"], "0 1px 2px #000c", "Small shadow"),
      },
    },
    "other-theme": {
      light: { "color.bg.canvas": token(["color", "bg", "canvas"], "#ff0") },
      dark: { "color.bg.canvas": token(["color", "bg", "canvas"], "#f0f") },
    },
  },
};

describe("compactTokens", () => {
  const data = compactTokens(docs);
  const byName = (name) => data.tokens.find((t) => t.name === name);

  it("names every token as its custom property and keeps semantic tokens first", () => {
    expect(data.tokens.map((t) => t.name)).toEqual([
      "--lufia-color-bg-canvas",
      "--lufia-shadow-sm",
      "--lufia-space-2",
      "--lufia-core-color-red-500",
    ]);
  });

  it("reads light and dark from the default theme only", () => {
    expect(byName("--lufia-color-bg-canvas")).toMatchObject({
      layer: "semantic",
      category: "color",
      group: "bg",
      light: "#fff",
      dark: "#000",
      modeDependent: true,
      usable: true,
      description: "The page",
    });
    expect(data.theme).toBe("default");
  });

  it("gives a mode-independent token one value in both modes", () => {
    expect(byName("--lufia-space-2")).toMatchObject({ light: "8px", dark: "8px", modeDependent: false });
  });

  it("reports a dark-only override of a shared token as mode dependent", () => {
    expect(byName("--lufia-shadow-sm")).toMatchObject({
      light: "0 1px 2px #0003",
      dark: "0 1px 2px #000c",
      modeDependent: true,
    });
  });

  it("marks a primitive as not usable and drops the core prefix from its category", () => {
    expect(byName("--lufia-core-color-red-500")).toMatchObject({
      layer: "primitive",
      category: "color",
      group: "red",
      usable: false,
    });
    expect(data.layers.primitive).toMatch(/do not use directly/i);
  });
});
