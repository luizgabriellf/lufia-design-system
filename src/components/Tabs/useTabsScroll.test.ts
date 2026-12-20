import { describe, expect, it } from "vitest";
import { tabsScrollTarget, type TabSpan } from "./useTabsScroll";

/** Lays tabs of the given widths end to end, with a gap between them. */
function strip(widths: number[], gap = 4): TabSpan[] {
  let at = 0;
  return widths.map((width) => {
    const span = { start: at, end: at + width };
    at += width + gap;
    return span;
  });
}

const total = (tabs: TabSpan[]) => tabs.at(-1)!.end;

describe("tabsScrollTarget", () => {
  // A phone-width strip: 390px, a 32px fade, six labels that do not fit.
  const tabs = strip([96, 120, 88, 110, 104, 92]);
  const base = { tabs, viewport: 390, total: total(tabs), fade: 32, current: 0 };

  it("stays at the start when the chosen tab fits there, so the first tab is not cut", () => {
    expect(tabsScrollTarget({ ...base, active: 1, intent: "reveal" })).toBe(0);
    expect(tabsScrollTarget({ ...base, active: 2, intent: "reveal" })).toBe(0);
  });

  it("goes back to the start from a scrolled strip when the chosen tab fits there", () => {
    expect(tabsScrollTarget({ ...base, active: 1, current: 150, intent: "reveal" })).toBe(0);
  });

  it("lands on a tab boundary at the fade edge when it must scroll", () => {
    const target = tabsScrollTarget({ ...base, active: 3, intent: "reveal" });
    // Some tab starts exactly at the fade edge, so only the tab beneath the fade is cut.
    expect(tabs.some((tab) => tab.start - 32 === target)).toBe(true);
    const tab = tabs[3]!;
    expect(tab.start).toBeGreaterThanOrEqual(target + 32);
    expect(tab.end).toBeLessThanOrEqual(target + 390 - (target < total(tabs) - 390 ? 32 : 0));
  });

  it("picks the boundary nearest to centring the chosen tab", () => {
    // 9 tabs of 100 in a 300px window: tab 5 (500-600) centres at 400; boundaries 368 and 468 both show it.
    const even = strip(Array(9).fill(100), 0);
    expect(
      tabsScrollTarget({
        tabs: even,
        active: 5,
        viewport: 300,
        total: 900,
        fade: 32,
        current: 0,
        intent: "reveal",
      }),
    ).toBe(368);
  });

  it("uses the end of the strip for the last tab", () => {
    const max = total(tabs) - 390;
    expect(tabsScrollTarget({ ...base, active: 5, intent: "reveal" })).toBe(max);
  });

  it("does not move a focused tab that is already clear of the fades", () => {
    expect(tabsScrollTarget({ ...base, active: 2, current: 0, intent: "keep" })).toBe(0);
    expect(tabsScrollTarget({ ...base, active: 3, current: 188, intent: "keep" })).toBe(188);
  });

  it("moves a focused tab past the edge as little as possible, onto a boundary", () => {
    const even = strip(Array(9).fill(100), 0);
    // Tab 3 (300-400) from the start of a 300px window: 168 is the nearest boundary that clears both fades.
    expect(
      tabsScrollTarget({
        tabs: even,
        active: 3,
        viewport: 300,
        total: 900,
        fade: 32,
        current: 0,
        intent: "keep",
      }),
    ).toBe(168);
    // Back to tab 4 (400-500) from the far end: the boundary that puts tab 4 at the fade edge, 368.
    expect(
      tabsScrollTarget({
        tabs: even,
        active: 4,
        viewport: 300,
        total: 900,
        fade: 32,
        current: 600,
        intent: "keep",
      }),
    ).toBe(368);
    // Back to tab 1 from the far end: it fits at the start, so the strip goes all the way back.
    expect(
      tabsScrollTarget({
        tabs: even,
        active: 1,
        viewport: 300,
        total: 900,
        fade: 32,
        current: 600,
        intent: "keep",
      }),
    ).toBe(0);
  });

  it("aligns a tab wider than the clear area at the fade edge", () => {
    const wide = strip([80, 400, 80], 0);
    expect(
      tabsScrollTarget({
        tabs: wide,
        active: 1,
        viewport: 300,
        total: 560,
        fade: 32,
        current: 0,
        intent: "reveal",
      }),
    ).toBe(48);
  });

  it("does nothing when everything fits", () => {
    const few = strip([80, 80]);
    expect(
      tabsScrollTarget({
        tabs: few,
        active: 1,
        viewport: 300,
        total: 164,
        fade: 32,
        current: 0,
        intent: "reveal",
      }),
    ).toBe(0);
  });

  it("ignores an index with no tab", () => {
    expect(tabsScrollTarget({ ...base, active: 99, current: 40, intent: "reveal" })).toBe(40);
  });
});
