"use client";

import { useEffect, useRef, type RefObject } from "react";

const SELECTED = '[data-selected], [aria-current="page"]';

/** Pixels of slack before a hidden edge counts as hidden (sub-pixel rounding of `scrollLeft`). */
const SLACK = 2;

/** Fade width when the strip's `scroll-padding` cannot be read (the CSS default of `--lufia-tabs-fade-size`, 2rem). */
const FADE = 32;

function reducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;
}

/** A tab's extent along the strip, in pixels from the start of the scrolled content, in the reading direction. */
export interface TabSpan {
  start: number;
  end: number;
}

export interface TabsScrollInput {
  /** Every tab's extent, in order. */
  tabs: readonly TabSpan[];
  /** Index in `tabs` of the tab to show. */
  active: number;
  /** Visible length of the strip. */
  viewport: number;
  /** Scrollable length of the content. */
  total: number;
  /** Width of the edge fade, drawn only on an edge that hides more. */
  fade: number;
  /** Current scroll position, counted from the start edge. */
  current: number;
  /**
   * `"reveal"`: the tab was just chosen; stay at the very start when it fits there, otherwise bring it toward the middle.
   * `"keep"`: the tab took focus; move only when it is not fully visible, and as little as possible.
   */
  intent: "reveal" | "keep";
}

/**
 * Where to scroll a tab strip so a tab is fully visible and clear of the fades, without leaving another tab cut at the
 * start edge. Pure: positions are logical (from the start edge in the reading direction), so it serves left-to-right,
 * right-to-left and vertical strips alike.
 *
 * The answer is the start of the strip when the tab fits there (and, for `"keep"`, the current position when it is
 * already visible). Otherwise it is a tab boundary: a position that puts the start of some tab exactly at the fade edge,
 * so the only cut tab is the one beneath the fade, which is there to say "more this way". The end of the strip is also a
 * candidate. Among the candidates that show the whole tab, `"reveal"` takes the one nearest to centring it and `"keep"`
 * the one nearest to where the strip is. A tab too wide for any of them is aligned at the fade edge.
 */
export function tabsScrollTarget({
  tabs,
  active,
  viewport,
  total,
  fade,
  current,
  intent,
}: TabsScrollInput): number {
  const max = Math.max(0, total - viewport);
  const tab = tabs[active];
  if (!tab || max <= SLACK) return Math.min(max, Math.max(0, current));
  const clamp = (position: number) => Math.min(max, Math.max(0, position));
  const fits = (position: number) => {
    const lead = position > SLACK ? fade : 0;
    const trail = position < max - SLACK ? fade : 0;
    return tab.start >= position + lead - SLACK && tab.end <= position + viewport - trail + SLACK;
  };
  if (intent === "keep" && fits(current)) return current;
  if (fits(0)) return 0;
  const goal = intent === "reveal" ? (tab.start + tab.end) / 2 - viewport / 2 : current;
  let best: number | undefined;
  for (const position of [0, max, ...tabs.map((other) => clamp(other.start - fade))]) {
    if (!fits(position)) continue;
    if (best === undefined || Math.abs(position - goal) < Math.abs(best - goal)) best = position;
  }
  return best ?? clamp(tab.start - fade);
}

/**
 * Keeps a scrolling tab strip honest about what it hides.
 *
 * - **Cue.** `data-more="start" | "end" | "both"` is set on the strip while tabs are hidden beyond that edge (in the
 *   reading direction, so it flips in right-to-left), and removed when everything fits. CSS fades those edges.
 * - **Reveal.** The chosen tab is brought into view on mount and whenever `activeKey` changes, and a tab that takes focus
 *   is kept clear of the fades. The strip stays at its start when the tab fits there; otherwise it settles on a tab
 *   boundary (`tabsScrollTarget`), so no tab is left cut mid-word at the start edge outside the fade. Only the strip's own
 *   `scrollLeft` / `scrollTop` is set, never `scrollIntoView`, so the page and its ancestors do not move. Mount is an
 *   instant jump; later changes animate unless the person asked for reduced motion.
 *
 * The fade width is read from the strip's `scroll-padding` (the CSS sets it to `--lufia-tabs-fade-size`), so the hook, the
 * fade and the links-mode scroll snap agree on where a tab boundary should land. Offsets come from bounding boxes,
 * converted to logical positions, and applied as a physical delta, which is right in left-to-right and right-to-left alike
 * (`scrollLeft` is zero at the start edge and grows toward the end, negative in right-to-left).
 */
export function useTabsScroll(
  ref: RefObject<HTMLElement | null>,
  orientation: "horizontal" | "vertical",
  activeKey: string | undefined,
) {
  // Whether the strip has been revealed yet: the first reveal is a jump, so a page never opens mid-animation.
  const revealed = useRef(false);
  useEffect(() => {
    const list = ref.current;
    if (!list) return;
    const vertical = orientation === "vertical";

    const mark = () => {
      const position = Math.abs(vertical ? list.scrollTop : list.scrollLeft);
      const size = vertical ? list.clientHeight : list.clientWidth;
      const total = vertical ? list.scrollHeight : list.scrollWidth;
      const start = position > SLACK;
      const end = position + size < total - SLACK;
      if (start || end) list.dataset.more = start && end ? "both" : start ? "start" : "end";
      else delete list.dataset.more;
    };

    const overflows = () =>
      vertical ? list.scrollHeight > list.clientHeight : list.scrollWidth > list.clientWidth;

    /** Scrolls so `target` is fully visible and clear of the fades, landing on a tab boundary when it can. */
    const show = (target: Element, intent: TabsScrollInput["intent"], smooth: boolean) => {
      if (!overflows()) return;
      const style = getComputedStyle(list);
      const rtl = !vertical && style.direction === "rtl";
      const viewport = vertical ? list.clientHeight : list.clientWidth;
      const current = Math.abs(vertical ? list.scrollTop : list.scrollLeft);
      const view = list.getBoundingClientRect();
      const innerStart = vertical ? view.top + list.clientTop : view.left + list.clientLeft;
      const span = (element: Element): TabSpan => {
        const rect = element.getBoundingClientRect();
        if (vertical)
          return { start: rect.top - innerStart + current, end: rect.bottom - innerStart + current };
        if (rtl) {
          const innerEnd = innerStart + viewport;
          return { start: innerEnd - rect.right + current, end: innerEnd - rect.left + current };
        }
        return { start: rect.left - innerStart + current, end: rect.right - innerStart + current };
      };
      // The sliding indicator is a child too; it is aria-hidden and is not a tab.
      const elements = Array.from(list.children).filter(
        (child) => child.getAttribute("aria-hidden") !== "true",
      );
      const active = elements.indexOf(target);
      if (active < 0) return;
      const padding = Number.parseFloat(vertical ? style.scrollPaddingTop : style.scrollPaddingInlineStart);
      const fade = Math.min(Number.isFinite(padding) ? padding : FADE, viewport / 4);
      const next = tabsScrollTarget({
        tabs: elements.map(span),
        active,
        viewport,
        total: vertical ? list.scrollHeight : list.scrollWidth,
        fade,
        current,
        intent,
      });
      const delta = next - current;
      if (Math.abs(delta) < 1) return;
      const physical = rtl ? -delta : delta;
      const behavior: ScrollBehavior = smooth && !reducedMotion() ? "smooth" : "auto";
      const options = vertical ? { top: physical, behavior } : { left: physical, behavior };
      if (typeof list.scrollBy === "function") list.scrollBy(options);
      else if (vertical) list.scrollTop += physical;
      else list.scrollLeft += physical;
    };

    const reveal = (smooth: boolean) => {
      const active = list.querySelector<HTMLElement>(SELECTED);
      if (active) show(active, "reveal", smooth);
    };

    // A click or tap that focuses a tab chooses it, which reveals it: nudging first would scroll twice.
    let pointer = false;
    let touched = false;
    const press = () => {
      pointer = true;
      touched = true;
    };
    const nudge = (event: FocusEvent) => {
      const byPointer = pointer;
      pointer = false;
      if (byPointer || !(event.target instanceof HTMLElement)) return;
      show(event.target, "keep", true);
    };

    const first = !revealed.current;
    reveal(!first);
    revealed.current = true;
    mark();
    // Mount only: measure once more after the frame. An ancestor's direction or late layout (web fonts, a wrapper whose
    // effect sets `dir` after this one ran) can change where the tab sits; landing on the same boundary is a no-op.
    const frame = first
      ? requestAnimationFrame(() => {
          // Someone already reached into the strip: their focus or press wins.
          if (touched || list.contains(document.activeElement)) return;
          reveal(false);
          mark();
        })
      : 0;
    list.addEventListener("scroll", mark, { passive: true });
    list.addEventListener("pointerdown", press);
    list.addEventListener("focusin", nudge);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(mark);
    if (observer) {
      observer.observe(list);
      for (const child of Array.from(list.children)) observer.observe(child);
    }
    return () => {
      if (frame) cancelAnimationFrame(frame);
      list.removeEventListener("scroll", mark);
      list.removeEventListener("pointerdown", press);
      list.removeEventListener("focusin", nudge);
      observer?.disconnect();
    };
  }, [ref, orientation, activeKey]);
}
