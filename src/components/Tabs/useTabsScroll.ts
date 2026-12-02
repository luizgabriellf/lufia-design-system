"use client";

import { useEffect, useRef, type RefObject } from "react";

const SELECTED = '[data-selected], [aria-current="page"]';

/** Pixels of slack before a hidden edge counts as hidden (sub-pixel rounding of `scrollLeft`). */
const SLACK = 2;

function reducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;
}

/**
 * Keeps a scrolling tab strip honest about what it hides.
 *
 * - **Cue.** `data-more="start" | "end" | "both"` is set on the strip while tabs are hidden beyond that edge (in the
 *   reading direction, so it flips in right-to-left), and removed when everything fits. CSS fades those edges.
 * - **Reveal.** The chosen tab is centred in the strip on mount and whenever `activeKey` changes, and a tab that takes
 *   focus is nudged just inside the edge. Only the strip's own `scrollLeft` / `scrollTop` is set, never
 *   `scrollIntoView`, so the page and its ancestors do not move. Mount is an instant jump; later changes animate unless
 *   the person asked for reduced motion.
 *
 * Offsets come from bounding boxes and are applied as a physical delta, which is right in left-to-right and
 * right-to-left alike (`scrollLeft` always grows toward the physical right).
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

    const scrollBy = (delta: number, smooth: boolean) => {
      if (Math.abs(delta) < 1) return;
      const behavior: ScrollBehavior = smooth && !reducedMotion() ? "smooth" : "auto";
      const options = vertical ? { top: delta, behavior } : { left: delta, behavior };
      if (typeof list.scrollBy === "function") list.scrollBy(options);
      else if (vertical) list.scrollTop += delta;
      else list.scrollLeft += delta;
    };

    const box = (element: Element) => {
      const rect = element.getBoundingClientRect();
      const view = list.getBoundingClientRect();
      return vertical
        ? { from: rect.top - view.top, to: rect.bottom - view.top, size: list.clientHeight }
        : { from: rect.left - view.left, to: rect.right - view.left, size: list.clientWidth };
    };

    const overflows = () =>
      vertical ? list.scrollHeight > list.clientHeight : list.scrollWidth > list.clientWidth;

    const centre = (smooth: boolean) => {
      const active = list.querySelector<HTMLElement>(SELECTED);
      if (!active || !overflows()) return;
      const { from, to, size } = box(active);
      scrollBy((from + to) / 2 - size / 2, smooth);
    };

    // A click or tap that focuses a tab chooses it, which centres it: nudging first would scroll twice.
    let pointer = false;
    const press = () => {
      pointer = true;
    };
    const nudge = (event: FocusEvent) => {
      const byPointer = pointer;
      pointer = false;
      if (byPointer || !(event.target instanceof HTMLElement) || !overflows()) return;
      const { from, to, size } = box(event.target);
      // Keep the tab clear of the fade, which covers the outer edge of the strip.
      const margin = Math.min(32, size / 4);
      if (from < margin) scrollBy(from - margin, true);
      else if (to > size - margin) scrollBy(to - (size - margin), true);
    };

    centre(revealed.current);
    revealed.current = true;
    mark();
    list.addEventListener("scroll", mark, { passive: true });
    list.addEventListener("pointerdown", press);
    list.addEventListener("focusin", nudge);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(mark);
    if (observer) {
      observer.observe(list);
      for (const child of Array.from(list.children)) observer.observe(child);
    }
    return () => {
      list.removeEventListener("scroll", mark);
      list.removeEventListener("pointerdown", press);
      list.removeEventListener("focusin", nudge);
      observer?.disconnect();
    };
  }, [ref, orientation, activeKey]);
}
