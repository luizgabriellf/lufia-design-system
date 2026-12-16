"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { ChevronDownIcon } from "../Icon/icons";
import { useLufia } from "../LufiaProvider";
import { useSlidingIndicator } from "../useSlidingIndicator";
import { VisuallyHidden } from "../VisuallyHidden";
import styles from "./PeerNav.module.css";

export type PeerNavItem<Href = string> = {
  /** Stable key, also the value reported to `onValueChange`. */
  key: string;
  label: string;
  /** Secondary line under the label. Hidden on narrow screens, where the label has to be enough. */
  description?: string;
  /** Decorative icon; hidden from assistive technology. */
  icon?: ReactNode;
  /**
   * Destination. When every item has one, the nav is a list of links; otherwise it is a tablist. A string by default; a
   * different type (a router's typed route, a URL object) is allowed only when the `linkComponent` set on `LufiaProvider`
   * accepts it: it is handed to that component unchanged. `Href` defaults to `string`.
   */
  href?: Href;
  /** Id of the panel this tab controls (tabs only). */
  controls?: string;
  disabled?: boolean;
  /** Key of the `PeerNavGroup` this item sits under (links only). An item without one, or with an unknown key, comes first, under no heading. */
  group?: string;
};

export type PeerNavGroup = {
  /** Stable key that items name in `group`. */
  key: string;
  /** Short heading of the group. Plain text: it is not a link and not a tab stop. */
  label: string;
  /** One line under the heading. */
  description?: string;
};

export type PeerNavProps<Href = string> = Omit<
  HTMLAttributes<HTMLElement>,
  "children" | "onChange" | "defaultValue"
> & {
  /** Accessible name of the navigation or the tablist. Required: there is usually more than one on a page. */
  label: string;
  /** The destinations, in order. When every item has an `href` the nav is a list of links, otherwise a tablist. */
  items: readonly PeerNavItem<Href>[];
  /** Key of the current item. Controlled. For links it is the page being shown. */
  value?: string;
  /** Initial key when `value` is not given (tabs only; links follow the page). */
  defaultValue?: string;
  /**
   * Called when the person chooses another item. For links it fires on an unmodified primary click, before the
   * browser navigates; call `event.preventDefault()` to take over (it is `undefined` for keyboard-selected tabs).
   */
  onValueChange?: (key: string, event?: MouseEvent<HTMLElement>) => void;
  /**
   * `"fit"` shares the width between the items; `"scroll"` sizes each one to its text and scrolls sideways with a fade on the
   * edge that hides more. In `"scroll"` the label and the description stay on one line each, ending in an ellipsis at the
   * item's maximum width, with the full text as a tooltip. `"auto"` (default) scrolls from
   * five items.
   */
  layout?: "auto" | "fit" | "scroll";
  /**
   * Called for every click on an enabled item: the current one and modified clicks (Ctrl, Cmd, Shift, Alt, middle button)
   * included, before `onValueChange` and before the browser navigates. `onValueChange` only reports a real change.
   * Call `event.preventDefault()` to take over: `onValueChange` is not called, the indicator stays where it is, a link is not
   * followed and a tab is not selected. Links and tabs.
   */
  onItemClick?: (key: string, event: MouseEvent<HTMLElement>) => void;
  /**
   * What four items do on a phone (narrower than 35rem, `fit` layout). `"row"` (default) keeps them in one row with the icon
   * above the label; `"2x2"` wraps them into two rows of two so each label keeps its width.
   */
  phoneGrid?: "row" | "2x2";
  /**
   * Headings that split the items into groups, inside the one navigation landmark and its single `label`. Items join a group
   * with their `group` key; groups show in this order and an empty group is not rendered. Links only: a tablist cannot hold
   * headings, so tabs ignore it. A grouped nav never scrolls: groups sit side by side where there is room and stack on a
   * phone. Omit it for the plain strip.
   */
  groups?: readonly PeerNavGroup[];
  /**
   * What a grouped nav does on a phone (narrower than 35rem, the breakpoint of `phoneGrid`). `"stack"` (default) lists every
   * group with its items. `"collapse"` shows only the group that holds the current item open; each other group is a single
   * row with its label and item count that expands on press (a button with `aria-expanded`). With no current item in any
   * group, the first group starts open. Wider screens keep the full grouped layout. Needs `groups`; ignored otherwise.
   */
  phoneGroups?: "stack" | "collapse";
  /**
   * Text read to assistive technology after a collapsed group's label, next to the visible count. Receives the number of
   * items in the group. Default is English (`"3 items"`); pass your own for other languages.
   */
  groupCountLabel?: (count: number) => string;
};

const defaultGroupCountLabel = (count: number) => `${count} ${count === 1 ? "item" : "items"}`;

const SCROLL_FROM = 5;

const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * The `Href` type parameter defaults to `string`. A non-string `href` (a typed route, a URL object) needs a `linkComponent` on
 * `LufiaProvider` that accepts it; the default plain `<a>` cannot render one.
 *
 * A horizontal set of sibling views of one page (overview and work, register and deliveries), each with a label, an
 * optional description and icon, and an indicator that slides to the chosen one.
 *
 * The semantics follow what the items are. Items that navigate (every item has an `href`) render a `<nav>` of links, the
 * current one marked `aria-current="page"`. Items that switch content in place render a WAI-ARIA tablist with roving
 * focus, arrow keys, Home and End. Mixing the two in one component would promise keyboard behaviour that half the items
 * do not have, so a single missing `href` makes all of them tabs.
 */
export function PeerNav<Href = string>({
  label,
  items,
  value,
  defaultValue,
  onValueChange,
  layout = "auto",
  onItemClick,
  phoneGrid = "row",
  groups,
  phoneGroups = "stack",
  groupCountLabel = defaultGroupCountLabel,
  className,
  id,
  ...rest
}: PeerNavProps<Href>) {
  const { linkComponent: Link } = useLufia();
  const generatedId = useId();
  const baseId = id ?? generatedId;
  const asLinks = items.length > 0 && items.every((item) => item.href !== undefined);
  const navRef = useRef<HTMLDivElement>(null);
  const [inner, setInner] = useState(
    defaultValue ?? (asLinks ? undefined : items.find((i) => !i.disabled)?.key),
  );
  const current = value ?? inner;
  // The view a click is taking the person to: the indicator and the chosen styling move to it at once, before the new page
  // arrives. `aria-current` stays on the page actually shown. The pending choice dies when the page changes.
  const [pending, setPending] = useState<{ key: string; from: string | undefined } | null>(null);
  const target = pending && pending.from === current ? pending.key : current;
  const indicator = useSlidingIndicator(navRef, `[data-peer-key="${target}"]`, target);
  const grouped = asLinks && groups !== undefined && groups.length > 0;
  const collapses = grouped && phoneGroups === "collapse";
  // Groups the person opened or closed by hand. They are forgotten when the page changes, so the new page's group opens.
  const [toggled, setToggled] = useState<{ at: string | undefined; open: Record<string, boolean> }>({
    at: current,
    open: {},
  });
  const scrolls = !grouped && (layout === "scroll" || (layout === "auto" && items.length >= SCROLL_FROM));

  // A scrolling nav brings the current item into sight and fades the edge that has more items behind it.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || !scrolls) return;
    const active = nav.querySelector<HTMLElement>('[data-active="true"]');
    if (active && nav.scrollWidth > nav.clientWidth) {
      const offset = active.getBoundingClientRect().left - nav.getBoundingClientRect().left + nav.scrollLeft;
      nav.scrollLeft = offset - (nav.clientWidth - active.offsetWidth) / 2;
    }
    const mark = () => {
      const start = Math.abs(nav.scrollLeft) > 2;
      const end = Math.abs(nav.scrollLeft) + nav.clientWidth < nav.scrollWidth - 2;
      if (start || end) nav.dataset.more = start && end ? "both" : start ? "start" : "end";
      else delete nav.dataset.more;
    };
    mark();
    nav.addEventListener("scroll", mark, { passive: true });
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(mark) : null;
    observer?.observe(nav);
    return () => {
      nav.removeEventListener("scroll", mark);
      observer?.disconnect();
    };
  }, [current, scrolls]);

  const content = (item: PeerNavItem<Href>) => (
    <>
      {item.icon ? (
        <span className={styles.icon} aria-hidden="true">
          {item.icon}
        </span>
      ) : null}
      <span className={styles.labelGroup}>
        <span className={styles.label} title={scrolls ? item.label : undefined}>
          {item.label}
        </span>
        {item.description ? (
          <span className={styles.description} title={item.description}>
            {item.description}
          </span>
        ) : null}
      </span>
    </>
  );

  const rootProps = {
    ...rest,
    id,
    ref: navRef,
    className: [styles.root, className].filter(Boolean).join(" "),
    "data-layout": grouped ? "groups" : scrolls ? "scroll" : "fit",
    "data-phone-grid": phoneGrid === "2x2" && !scrolls && !grouped && items.length === 4 ? "2x2" : undefined,
    "data-phone-groups": collapses ? "collapse" : undefined,
    "data-mode": asLinks ? "links" : "tabs",
  };
  const mark = <span ref={indicator} className={styles.indicator} hidden aria-hidden="true" />;

  if (asLinks) {
    const link = (item: PeerNavItem<Href>) => {
      const isCurrent = item.key === current;
      return (
        <Link
          key={item.key}
          // The provider's link type says `string`; an app that passes another `Href` supplies a link component that takes it.
          href={item.href as string}
          data-peer-key={item.key}
          data-active={item.key === target || undefined}
          className={styles.item}
          aria-current={isCurrent ? "page" : undefined}
          aria-disabled={item.disabled || undefined}
          tabIndex={item.disabled ? -1 : undefined}
          onClick={(event) => {
            if (item.disabled) {
              event.preventDefault();
              return;
            }
            onItemClick?.(item.key, event);
            if (event.defaultPrevented) return;
            if (isCurrent || !isPlainClick(event)) return;
            onValueChange?.(item.key, event);
            if (!event.defaultPrevented) setPending({ key: item.key, from: current });
          }}
        >
          {content(item)}
        </Link>
      );
    };
    if (grouped) {
      const known = new Set(groups.map((group) => group.key));
      const loose = items.filter((item) => item.group === undefined || !known.has(item.group));
      const filled = groups.filter((group) => items.some((item) => item.group === group.key));
      const currentGroup = items.find((item) => item.key === current)?.group;
      const startOpen = filled.find((group) => group.key === currentGroup) ?? filled[0];
      const overrides = toggled.at === current ? toggled.open : {};
      const isOpen = (key: string) => overrides[key] ?? key === startOpen?.key;
      return (
        <nav {...rootProps} aria-label={label}>
          {loose.length > 0 ? <div className={styles.groupItems}>{loose.map(link)}</div> : null}
          {groups.map((group) => {
            const members = items.filter((item) => item.group === group.key);
            if (members.length === 0) return null;
            const headingId = `${baseId}-group-${group.key}`;
            const itemsId = `${headingId}-items`;
            const open = isOpen(group.key);
            return (
              <div
                key={group.key}
                role="group"
                className={styles.group}
                data-collapsed={collapses && !open ? "" : undefined}
                aria-labelledby={headingId}
                aria-describedby={group.description ? `${headingId}-description` : undefined}
              >
                {collapses ? (
                  <button
                    type="button"
                    className={styles.groupToggle}
                    aria-expanded={open}
                    aria-controls={itemsId}
                    onClick={() => setToggled({ at: current, open: { ...overrides, [group.key]: !open } })}
                  >
                    <span className={styles.groupToggleLabel}>{group.label}</span>{" "}
                    <span className={styles.groupCount}>
                      <span aria-hidden="true">{members.length}</span>
                      <VisuallyHidden>{groupCountLabel(members.length)}</VisuallyHidden>
                    </span>
                    <span className={styles.groupChevron} aria-hidden="true">
                      <ChevronDownIcon size="sm" />
                    </span>
                  </button>
                ) : null}
                <p id={headingId} className={styles.groupHeading}>
                  {group.label}
                </p>
                {group.description ? (
                  <p id={`${headingId}-description`} className={styles.groupDescription}>
                    {group.description}
                  </p>
                ) : null}
                <div id={collapses ? itemsId : undefined} className={styles.groupItems}>
                  {members.map(link)}
                </div>
              </div>
            );
          })}
          {mark}
        </nav>
      );
    }
    return (
      <nav {...rootProps} aria-label={label}>
        {items.map(link)}
        {mark}
      </nav>
    );
  }

  const enabled = items.filter((item) => !item.disabled);
  // Exactly one tab is in the tab order: the selected one, or the first enabled when the value matches none.
  const tabbable = enabled.some((item) => item.key === current) ? current : enabled[0]?.key;
  const select = (key: string) => {
    if (value === undefined) setInner(key);
    onValueChange?.(key);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(event.key) || enabled.length === 0) return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const at = enabled.findIndex((item) => item.key === current);
    let next = at;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = enabled.length - 1;
    else if (event.key === forward) next = (at + 1) % enabled.length;
    else next = (at - 1 + enabled.length) % enabled.length;
    const item = enabled[next];
    if (!item) return;
    event.preventDefault();
    select(item.key);
    navRef.current?.querySelector<HTMLElement>(`[data-peer-key="${item.key}"]`)?.focus();
  };

  return (
    // The tablist itself is not focusable by design (APG): the selected tab is, and key events bubble up from it.
    // eslint-disable-next-line jsx-a11y/interactive-supports-focus
    <div {...rootProps} role="tablist" aria-label={label} aria-orientation="horizontal" onKeyDown={onKeyDown}>
      {items.map((item) => {
        const selected = item.key === current;
        return (
          <button
            key={item.key}
            id={`${baseId}-tab-${item.key}`}
            type="button"
            role="tab"
            data-peer-key={item.key}
            data-active={item.key === target || undefined}
            className={styles.item}
            aria-selected={selected}
            aria-controls={item.controls}
            disabled={item.disabled}
            tabIndex={item.key === tabbable ? 0 : -1}
            onClick={(event) => {
              onItemClick?.(item.key, event);
              if (!event.defaultPrevented) select(item.key);
            }}
          >
            {content(item)}
          </button>
        );
      })}
      {mark}
    </div>
  );
}
