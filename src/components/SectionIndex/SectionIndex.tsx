"use client";

import type { HTMLAttributes, MouseEvent, ReactNode, Ref } from "react";
import { usePrefersReducedMotion } from "../../motion/usePrefersReducedMotion";
import styles from "./SectionIndex.module.css";

export type SectionIndexItem = {
  /** Id of the element on this page the link jumps to (usually a section heading). Without the `#`. */
  id: string;
  /** Already localised by the caller. */
  label: ReactNode;
};

export type SectionIndexProps = Omit<HTMLAttributes<HTMLElement>, "children"> & {
  /** Accessible name of the navigation ("On this page"). Required: a page can have more than one navigation. */
  label: string;
  /** The sections, in page order. Each links to the element on the same page with that `id`. */
  items: readonly SectionIndexItem[];
  /** Short visible lead above the links ("On this page"). It is text, not a heading: it does not enter the page outline. */
  title?: ReactNode;
  /** Ref to the `<nav>` element. */
  ref?: Ref<HTMLElement>;
};

const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * A row of links to the sections of the page you are on, for a long page such as a report: a table of contents that wraps
 * instead of scrolling. A plain click scrolls to the section (smoothly, unless the person asked for reduced motion), moves
 * focus to it so keyboard and screen-reader users land there, and records the `#id` in the address bar. A modified click, or
 * an `id` that is not on the page, is left to the browser, so "open in new tab" and the native jump keep working.
 *
 * The target must be able to take focus: the component sets `tabindex="-1"` on a target that is not focusable already. Give
 * the target a `scroll-margin-block-start` to keep it clear of a sticky header. Not sticky itself.
 */
export function SectionIndex({ label, items, title, className, ref, ...rest }: SectionIndexProps) {
  const reduced = usePrefersReducedMotion();

  const jump = (id: string, event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || !isPlainClick(event)) return;
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    if (
      !target.hasAttribute("tabindex") &&
      !target.matches("a[href], button, input, select, textarea, summary")
    ) {
      target.setAttribute("tabindex", "-1");
    }
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    target.focus({ preventScroll: true });
    window.history.pushState(window.history.state, "", `#${encodeURIComponent(id)}`);
  };

  return (
    <nav
      {...rest}
      ref={ref}
      aria-label={label}
      className={[styles.root, className].filter(Boolean).join(" ")}
    >
      {title ? <p className={styles.title}>{title}</p> : null}
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.id} className={styles.entry}>
            <a className={styles.link} href={`#${item.id}`} onClick={(event) => jump(item.id, event)}>
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
