"use client";

import { useEffect, useRef } from "react";

/** Moves a scroll container sideways by a distance in px. Plain assignment: it follows the CSS `scroll-behavior`, which the row sets to `auto`. */
function scrollRowBy(row: HTMLElement, distance: number) {
  row.scrollLeft += distance;
}

/**
 * The only client part of `FilterLinks`, rendered for `layout="scroll"`. It sits inside the `<nav>` as an empty hidden
 * element and works on its parent: it marks which edges still have links out of view (`data-overflow-start` and
 * `data-overflow-end`, which the stylesheet turns into an edge fade) and, on mount and whenever `value` changes, scrolls the
 * row itself, never the page, so the current link is centred.
 */
export function FilterLinksScroll({ value }: { value?: string }) {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const row = marker.current?.parentElement;
    if (!row) return;
    const mark = () => {
      const travel = row.scrollWidth - row.clientWidth;
      const offset = Math.abs(row.scrollLeft);
      row.toggleAttribute("data-overflow-start", travel > 1 && offset > 1);
      row.toggleAttribute("data-overflow-end", travel > 1 && offset < travel - 1);
    };
    mark();
    row.addEventListener("scroll", mark, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(mark);
    observer?.observe(row);
    return () => {
      row.removeEventListener("scroll", mark);
      observer?.disconnect();
      row.removeAttribute("data-overflow-start");
      row.removeAttribute("data-overflow-end");
    };
  }, []);

  useEffect(() => {
    const row = marker.current?.parentElement;
    const current = row?.querySelector<HTMLElement>("[data-current]");
    if (!row || !current || row.scrollWidth <= row.clientWidth) return;
    const rowBox = row.getBoundingClientRect();
    const box = current.getBoundingClientRect();
    // Geometry, not scrollIntoView: that would also scroll the page, and this works the same in right-to-left.
    scrollRowBy(row, box.left + box.width / 2 - (rowBox.left + rowBox.width / 2));
  }, [value]);

  return <span ref={marker} hidden />;
}
