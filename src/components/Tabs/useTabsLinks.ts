"use client";

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

const LINK = "a[href]";
const PENDING = "data-pending";

function reducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;
}

/** A click the browser would turn into "stay in this tab and navigate": primary button, no modifier, no other target. */
function isPlainNavigation(event: MouseEvent | PointerEvent, link: HTMLAnchorElement): boolean {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return false;
  const target = link.getAttribute("target");
  if (target && target !== "_self") return false;
  return !link.hasAttribute("download") && link.getAttribute("aria-disabled") !== "true";
}

/**
 * Makes a links-mode strip answer the press, not the response.
 *
 * - **Pending.** A plain press on a link that is not the current one sets `data-pending` on it at once (mouse and pen on
 *   pointerdown, touch and keyboard on click), so the colour and the indicator move before the new page renders. It never
 *   calls `preventDefault`, so navigation is untouched; modified clicks (Ctrl, Cmd, Shift, Alt, middle button), links that
 *   open elsewhere and disabled links are ignored. It clears when `activeKey` changes (the route arrived), on `pageshow`
 *   and on `popstate`, and when a press is released away from the link.
 * - **Indicator.** One `<span>` (`indicator`) slides to the pending link, or to the current one: it is a fixed-size bar
 *   moved with `translate` and `scale` only (a FLIP-style measure, then a CSS transition), so no layout property animates.
 *   `data-indicator` on the strip is `"ready"` once placed and `"animate"` while moving between tabs; before it is set
 *   (server render, no script) the stylesheet draws the bar on the current link itself.
 *
 * Without script nothing here runs and links work as plain anchors.
 */
export function useTabsLinks(
  listRef: RefObject<HTMLElement | null>,
  indicatorRef: RefObject<HTMLElement | null>,
  orientation: "horizontal" | "vertical",
  activeKey: string | undefined,
  enabled: boolean,
) {
  const placed = useRef(false);
  const seenKey = useRef(activeKey);

  // Latest placement function, so listeners created once can call it.
  const place = useRef<(animate: boolean) => void>(() => {});

  useLayoutEffect(() => {
    const list = listRef.current;
    const indicator = indicatorRef.current;
    if (!enabled || !list || !indicator) return;
    const vertical = orientation === "vertical";
    // A strip that mounts, or comes back from a router's hidden cache on Back, cannot have a press in flight: a mark left
    // from before it was hidden is stale and would keep the old target bold and the bar on it.
    for (const link of list.querySelectorAll(`[${PENDING}]`)) link.removeAttribute(PENDING);

    place.current = (animate) => {
      const target =
        list.querySelector<HTMLElement>(`[${PENDING}]`) ??
        list.querySelector<HTMLElement>('[aria-current="page"]');
      if (!target) {
        indicator.style.setProperty("--tabs-indicator-scale", "0");
        return;
      }
      const base = (vertical ? indicator.offsetHeight : indicator.offsetWidth) || 1;
      const start = vertical ? target.offsetTop : target.offsetLeft;
      const size = vertical ? target.offsetHeight : target.offsetWidth;
      const rtl = !vertical && getComputedStyle(list).direction === "rtl";
      // In right-to-left the bar sits at the right edge of the strip's scroll origin, so it travels in the negative direction.
      const offset = rtl ? -(list.clientWidth - (start + size)) : start;
      indicator.style.setProperty("--tabs-indicator-offset", `${offset}px`);
      indicator.style.setProperty("--tabs-indicator-scale", String(size / base));
      list.dataset.indicator = animate && placed.current && !reducedMotion() ? "animate" : "ready";
      placed.current = true;
    };
    place.current(false);

    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => place.current(false));
    observer?.observe(list);
    return () => {
      observer?.disconnect();
      delete list.dataset.indicator;
      placed.current = false;
    };
  }, [listRef, indicatorRef, orientation, enabled]);

  // The route arrived (or the current link changed some other way): nothing is pending any more, and the bar settles.
  useEffect(() => {
    const list = listRef.current;
    if (!enabled || !list) return;
    const changed = seenKey.current !== activeKey;
    seenKey.current = activeKey;
    for (const link of list.querySelectorAll(`[${PENDING}]`)) link.removeAttribute(PENDING);
    if (changed) place.current(true);
  }, [listRef, enabled, activeKey]);

  useEffect(() => {
    const list = listRef.current;
    if (!enabled || !list) return;

    const clear = () => {
      const pending = list.querySelector(`[${PENDING}]`);
      if (!pending) return;
      pending.removeAttribute(PENDING);
      place.current(true);
    };

    const mark = (event: MouseEvent | PointerEvent) => {
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>(LINK);
      if (!link || !list.contains(link) || !isPlainNavigation(event, link)) return;
      if (link.hasAttribute("aria-current") || link.hasAttribute(PENDING)) return;
      for (const other of list.querySelectorAll(`[${PENDING}]`)) other.removeAttribute(PENDING);
      link.setAttribute(PENDING, "");
      place.current(true);
    };

    // A press released somewhere else is not a navigation: no click follows, so give the highlight back.
    const release = (event: PointerEvent) => {
      const link = list.querySelector(`[${PENDING}]`);
      if (link && !(event.target instanceof Node && link.contains(event.target))) clear();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "touch") return; // a touch may be the start of a scroll; the click decides
      mark(event);
      if (list.querySelector(`[${PENDING}]`)) window.addEventListener("pointerup", release, { once: true });
    };

    list.addEventListener("pointerdown", onPointerDown);
    list.addEventListener("click", mark);
    window.addEventListener("pageshow", clear);
    window.addEventListener("popstate", clear);
    return () => {
      list.removeEventListener("pointerdown", onPointerDown);
      list.removeEventListener("click", mark);
      window.removeEventListener("pageshow", clear);
      window.removeEventListener("popstate", clear);
      window.removeEventListener("pointerup", release);
    };
  }, [listRef, enabled]);
}
