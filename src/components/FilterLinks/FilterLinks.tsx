import type { HTMLAttributes, ReactNode, Ref } from "react";
import { LufiaLink } from "../LufiaProvider";
import { FilterLinksScroll } from "./FilterLinksScroll";
import styles from "./FilterLinks.module.css";

export type FilterLinksItem = {
  /** Stable key, also what `value` matches against. */
  key: string;
  /** Already localised by the caller. */
  label: ReactNode;
  /** Where the link goes: the same list with this filter applied (usually a URL with a query string). */
  href: string;
  /**
   * How many results the filter has. Shown after the label. A `0` is shown; `undefined` shows nothing. Format it
   * yourself (for example `"99+"`) when it needs a cap or a locale. An element is accepted for a count that carries its own
   * emphasis or change highlight.
   */
  count?: ReactNode;
  /**
   * Render a plain `<a>` instead of going through the `LufiaProvider` link adapter. The browser follows it, so it is never
   * prefetched and never a client-side transition: use it for a link that must do a full document navigation.
   */
  native?: boolean;
};

export type FilterLinksProps = Omit<HTMLAttributes<HTMLElement>, "children"> & {
  /** Accessible name of the group ("Filter by status"). Required: a page can have more than one navigation. */
  label: string;
  /** The filters, in order. Each is a link to the same list with that filter applied. */
  items: readonly FilterLinksItem[];
  /** Key of the current filter. Its link gets `aria-current="true"`. Leave it out when none is current. */
  value?: string;
  /**
   * `"wrap"` (default) keeps each chip as wide as its text. `"grid"` lays the chips out in equal columns, each chip filling
   * its cell with the label at the start and the count at the end: use it for many filters with counts, where ragged
   * widths are hard to scan. The narrowest column is `--lufia-filter-links-column-min` (default `9rem`). `"scroll"` keeps
   * every chip on one line on narrow screens (under 40rem) and scrolls the row sideways, with a fade on the edge that has
   * more links and the current one centred on load; from 40rem up it wraps like `"wrap"`. Use it where the filters
   * should not push the list down a phone screen. The row is still a plain list of links in the same order, so keyboard
   * and screen-reader behaviour do not change (focusing a link scrolls it into view).
   */
  layout?: "wrap" | "grid" | "scroll";
  /** Ref to the `<nav>` element. */
  ref?: Ref<HTMLElement>;
};

/**
 * A labelled row of links that each apply a different filter to one list, such as "All", "Open" and "Closed" with a count.
 * The filter lives in the URL, so every chip is a real link (opened in a new tab, crawled, followed without script)
 * rendered through the `linkComponent` of `LufiaProvider` (or a plain `<a>` for an item with `native`). The current one is
 * marked `aria-current="true"`, not `"page"`: the page is the same, only the filter changes. The row wraps onto more
 * lines (or, with `layout="grid"`, forms equal columns, or with `layout="scroll"` stays on one line on phones), so the
 * page never widens. Works in a Server Component.
 */
export function FilterLinks({
  label,
  items,
  value,
  layout = "wrap",
  className,
  ref,
  ...rest
}: FilterLinksProps) {
  return (
    <nav
      {...rest}
      ref={ref}
      aria-label={label}
      data-layout={layout}
      className={[styles.root, className].filter(Boolean).join(" ")}
    >
      <ul className={styles.list}>
        {items.map((item) => {
          const current = item.key === value;
          const linkProps = {
            href: item.href,
            className: styles.chip,
            "aria-current": current ? ("true" as const) : undefined,
            "data-current": current ? "" : undefined,
          };
          const content = (
            <>
              <span className={styles.label}>{item.label}</span>
              {item.count !== undefined ? (
                <>
                  {/* A space, so the accessible name reads "Open 42" and not "Open42". */}{" "}
                  <span className={styles.count}>{item.count}</span>
                </>
              ) : null}
            </>
          );
          return (
            <li key={item.key} className={styles.entry}>
              {item.native ? (
                <a {...linkProps}>{content}</a>
              ) : (
                <LufiaLink {...linkProps}>{content}</LufiaLink>
              )}
            </li>
          );
        })}
      </ul>
      {layout === "scroll" ? <FilterLinksScroll value={value} /> : null}
    </nav>
  );
}
