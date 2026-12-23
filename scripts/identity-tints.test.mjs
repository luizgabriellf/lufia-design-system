import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * An identity tint only tells one face from another, so the package's own themes keep each hue clear of the ones that mean
 * something. Contrast is checked by `npm run contrast`; this checks the hue, in OKLCH, where equal angles look equally far.
 */
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const palette = read("tokens/primitive/color.tokens.json");

const hexOf = (alias) =>
  alias
    .slice(1, -1)
    .split(".")
    .reduce((node, key) => node[key], palette).$value;

function hueOf(hex) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360;
}

const apart = (x, y) => Math.min(Math.abs(x - y), 360 - Math.abs(x - y));

describe("identity tints", () => {
  for (const theme of ["default", "example-brand"]) {
    for (const mode of ["light", "dark"]) {
      const { identity, status } = read(`tokens/themes/${theme}.${mode}.tokens.json`).color;
      const huesOf = (part) => ["1", "2", "3", "4"].map((tint) => hueOf(hexOf(identity[tint][part].$value)));

      it(`${theme} ${mode}: every hue is at least 30 degrees from success, warning, danger and AI`, () => {
        for (const tone of ["success", "warning", "danger", "ai"]) {
          const hue = hueOf(hexOf(status[tone].fg.$value));
          for (const tint of [...huesOf("fg"), ...huesOf("bg")]) {
            expect(apart(tint, hue), tone).toBeGreaterThanOrEqual(30);
          }
        }
      });

      it(`${theme} ${mode}: the four hues are at least 25 degrees from one another`, () => {
        for (const hues of [huesOf("fg"), huesOf("bg")]) {
          hues.forEach((hue, index) => {
            for (const other of hues.slice(index + 1)) expect(apart(hue, other)).toBeGreaterThanOrEqual(25);
          });
        }
      });
    }
  }
});
