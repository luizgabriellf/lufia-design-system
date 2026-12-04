"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AnimatedNumber } from "../../motion";
import { sheetHost } from "../internal/portalContext";
import { usePresence } from "../internal/usePresence";
import { useSheetDrag } from "../AppShell/useSheetDrag";
import { IconButton } from "../IconButton";
import type { ButtonVariant } from "../Button";
import { useBodyScrollLock } from "../useBodyScrollLock";
import { useDismiss } from "../useDismiss";
import { useFocusTrap } from "../useFocusTrap";
import { useMediaQuery } from "../useMediaQuery";
import { VisuallyHidden } from "../VisuallyHidden";
import { NotificationPanel, type NotificationContentProps } from "./NotificationPanel";
import { useUnreadAnnouncement } from "./useUnreadAnnouncement";
import { BellIcon } from "../Icon/icons";
import styles from "./NotificationCenter.module.css";

export type NotificationCenterProps = Omit<HTMLAttributes<HTMLDivElement>, "children" | "title"> &
  NotificationContentProps & {
    /** Open state. Controlled: pair it with `onOpenChange`. */
    open?: boolean;
    /** Initial open state when `open` is not given. For documentation and tests; people open it themselves. */
    defaultOpen?: boolean;
    /**
     * Called with the next open state when the user opens or closes the panel (the bell, Escape, a press outside or on
     * the backdrop), whether it is controlled or not.
     */
    onOpenChange?: (open: boolean) => void;
    /**
     * How the open panel is shown. `"popover"` hangs it from the bell as a non-modal dialog. `"sheet"` shows it as a modal
     * bottom sheet over a backdrop that covers the page. `"auto"` (default) is a sheet below 60rem (the `medium`
     * breakpoint) and a popover from there up.
     */
    presentation?: "auto" | "popover" | "sheet";
    /** Which edge of the bell the popover lines up with. Defaults to the end. */
    align?: "start" | "end";
    /** Size of the bell button. Default `md`. */
    size?: "sm" | "md" | "lg";
    /** Visual variant of the bell button. Default `ghost`. */
    variant?: ButtonVariant;
    /** Replaces the default bell icon. */
    icon?: ReactNode;
    /** Counts above this show as "99+". Default 99. */
    maxCount?: number;
  };

/** The room kept between a nudged popover and the edge of the viewport. */
const EDGE_GUTTER_PX = 8;
const SHEET_QUERY = "(width < 60rem)";

/**
 * A bell button with an unread count that opens a `NotificationPanel`: a popover hung from the bell on wide pages, a modal
 * bottom sheet on narrow ones. The popover is a non-modal dialog: focus moves into it, Escape or a press outside closes it,
 * and Escape returns focus to the bell. The sheet moves to a portal, traps focus, makes the page behind inert and closes
 * on Escape or a tap on the backdrop. The sheet's stacking order is `--lufia-overlay-z`, which an app raises to clear a
 * fixed dock or bar of its own.
 *
 * The bell's accessible name carries the count ("Notifications, 4 unread") and a polite live region announces changes of it.
 */
export function NotificationCenter({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  presentation = "auto",
  align = "end",
  size = "md",
  variant = "ghost",
  icon,
  maxCount = 99,
  className,
  // Panel content
  label,
  unreadCount,
  unreadLabel,
  unreadCountLabel,
  tabs,
  activeTab,
  defaultActiveTab,
  onTabChange,
  items,
  groups,
  summary,
  onMarkAllRead,
  markAllLabel,
  footer,
  loading,
  loadingLabel,
  empty,
  error,
  ...rest
}: NotificationCenterProps) {
  const [inner, setInner] = useState(defaultOpen);
  const open = openProp ?? inner;
  const [flipped, setFlipped] = useState(false);
  // How far (px, to the right) the popover is moved so it stays on screen when neither edge of the bell can line up with it.
  const [nudge, setNudge] = useState(0);
  const skipFocus = useRef(defaultOpen);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  // Where the sheet is portalled: the open native dialog the bell sits in (the browser makes all else inert), else the body.
  const [sheetTarget, setSheetTarget] = useState<HTMLElement | null>(null);
  const dialogId = useId();
  const titleId = useId();

  // False on the server and during hydration: a portal cannot be rendered there.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const narrow = useMediaQuery(SHEET_QUERY);
  const sheet = presentation === "sheet" || (presentation === "auto" && narrow);

  const setOpen = (next: boolean) => {
    if (openProp === undefined) setInner(next);
    onOpenChange?.(next);
  };
  const close = () => setOpen(false);
  const sheetDrag = useSheetDrag(close);
  const pendingAction = useRef<(() => void) | undefined>(undefined);

  // The sheet lives outside `rootRef`, so an outside-press listener would treat its own rows as outside: it has a backdrop
  // and a trap instead.
  useDismiss(open && !sheet, close, rootRef, triggerRef);
  useFocusTrap(open && sheet && mounted, sheetRef, {
    onEscape: close,
    initialFocus: "container",
    inertBackground: true,
    // The sheet is not rendered until its host is chosen, so the trap must start again once it is.
    refocusKey: sheetTarget,
  });
  useBodyScrollLock(open && sheet && mounted);
  useLayoutEffect(() => {
    if (open && sheet && mounted)
      setSheetTarget(rootRef.current ? sheetHost(rootRef.current) : document.body);
  }, [open, sheet, mounted]);

  useEffect(() => {
    if (!open || sheet || !mounted) return;
    // A popover left open for documentation does not take focus; one a person opened does.
    if (skipFocus.current) {
      skipFocus.current = false;
      return;
    }
    popoverRef.current?.focus();
  }, [open, sheet, mounted]);

  // Checked once when the popover opens: if it runs past the viewport on the aligned side, line it up with the other edge.
  useLayoutEffect(() => {
    if (!open || sheet) return;
    const popover = popoverRef.current;
    const trigger = triggerRef.current;
    if (!popover || !trigger) return;
    // Layout width, not the painted box: the popover is scaled while it animates in, which would skew the measure.
    const width = popover.offsetWidth;
    const anchor = trigger.getBoundingClientRect();
    const viewport = document.documentElement.clientWidth;
    if (width === 0) return;
    const at = (edge: "start" | "end") =>
      edge === "end"
        ? { left: anchor.right - width, right: anchor.right }
        : { left: anchor.left, right: anchor.left + width };
    // Right-to-left text puts the logical start edge on the right.
    const rtl = getComputedStyle(popover).direction === "rtl";
    const place = (edge: "start" | "end") => at((edge === "end") !== rtl ? "end" : "start");
    const own = place(align);
    if (own.left >= 0 && own.right <= viewport) return;
    const other = place(align === "end" ? "start" : "end");
    // Measuring the laid-out popover and correcting its side before paint is what a layout effect is for.
    if (other.left >= 0 && other.right <= viewport) setFlipped(true);
    // Neither edge fits (a wide panel under a bell near the screen's edge): keep it a half rem clear of the viewport instead.
    else setNudge(own.left < 0 ? EDGE_GUTTER_PX - own.left : viewport - EDGE_GUTTER_PX - own.right);
  }, [open, sheet, align]);

  // The popover stays mounted while it animates out. A closing popover is inert: it takes no focus and no clicks.
  const presence = usePresence(open && !sheet, popoverRef);
  const popoverShown = presence.phase !== "unmounted" && !sheet;
  // The sheet leaves the same way: it stays mounted while it animates out, and by then the page is usable again (the trap,
  // the inert background and the scroll lock end with `open`), so the leaving layer takes no clicks and no focus.
  const sheetPresence = usePresence(open && sheet && mounted, sheetRef);
  // Crossing to the popover breakpoint while open swaps presentations at once; only a close plays the exit.
  const sheetShown =
    mounted && sheetTarget !== null && sheetPresence.phase !== "unmounted" && (!open || sheet);

  // The count pops when it changes, never on first paint: two alternating names restart the animation.
  const [shownCount, setShownCount] = useState(unreadCount);
  const [pops, setPops] = useState(0);
  if (shownCount !== unreadCount) {
    setShownCount(unreadCount);
    setPops(pops + 1);
  }

  // A row, the footer or the summary's action closes the panel first. A popover hands focus back to the bell before the action
  // runs, so a dialog it opens returns here. A sheet makes the bell inert while open, so its action runs once the sheet is gone.
  const act = (run: () => void) => {
    close();
    if (sheet) {
      pendingAction.current = run;
      return;
    }
    triggerRef.current?.focus();
    run();
  };
  useEffect(() => {
    if (open || !pendingAction.current) return;
    const run = pendingAction.current;
    pendingAction.current = undefined;
    run();
  }, [open]);

  const name = unreadCount > 0 ? `${label}, ${unreadCountLabel(unreadCount)}` : label;
  const announcement = useUnreadAnnouncement(unreadCount, (count) => `${label}, ${unreadCountLabel(count)}`);
  const capped = unreadCount > maxCount;
  const resolved = flipped ? (align === "end" ? "start" : "end") : align;

  const panel = (
    <NotificationPanel
      landmark={false}
      announce={false}
      titleId={titleId}
      label={label}
      unreadCount={unreadCount}
      unreadLabel={unreadLabel}
      unreadCountLabel={unreadCountLabel}
      tabs={tabs}
      activeTab={activeTab}
      defaultActiveTab={defaultActiveTab}
      onTabChange={onTabChange}
      items={items}
      groups={groups}
      summary={summary}
      onMarkAllRead={onMarkAllRead}
      markAllLabel={markAllLabel}
      footer={footer}
      loading={loading}
      loadingLabel={loadingLabel}
      empty={empty}
      error={error}
      onClose={sheet ? close : undefined}
      onAction={act}
    />
  );

  return (
    <div
      {...rest}
      ref={rootRef}
      className={[styles.root, className].filter(Boolean).join(" ")}
      data-align={resolved}
      data-presentation={sheet ? "sheet" : "popover"}
      data-lufia-part="notification-center"
    >
      <IconButton
        ref={triggerRef}
        icon={icon ?? <BellIcon />}
        aria-label={name}
        title={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        tooltip={!open}
        variant={variant}
        size={size}
        onClick={() => {
          setFlipped(false);
          setNudge(0);
          setOpen(!open);
        }}
      />
      {unreadCount > 0 ? (
        <span
          className={styles.badge}
          aria-hidden="true"
          data-lufia-part="notification-badge"
          data-pop={pops === 0 ? undefined : pops % 2 === 0 ? "b" : "a"}
        >
          {capped ? `${maxCount}+` : <AnimatedNumber value={unreadCount} />}
        </span>
      ) : null}
      <VisuallyHidden role="status" aria-live="polite">
        {announcement}
      </VisuallyHidden>
      {popoverShown ? (
        <div
          ref={popoverRef}
          id={dialogId}
          role="dialog"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={styles.popover}
          style={nudge === 0 ? undefined : { translate: `${nudge}px 0` }}
          data-state={presence.phase === "open" ? "open" : "closed"}
          inert={presence.phase !== "open" || undefined}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) presence.finish();
          }}
          data-lufia-part="notification-popover"
        >
          {panel}
        </div>
      ) : null}
      {sheetShown
        ? createPortal(
            <div
              className={styles.layer}
              data-lufia-part="notification-layer"
              data-state={sheetPresence.phase === "open" ? "open" : "closed"}
              inert={sheetPresence.phase !== "open" || undefined}
            >
              <div className={styles.backdrop} aria-hidden="true" onClick={close} />
              <div
                ref={sheetRef}
                id={dialogId}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                className={styles.sheet}
                data-lufia-part="notification-sheet"
                onAnimationEnd={(event) => {
                  if (event.target === event.currentTarget) sheetPresence.finish();
                }}
              >
                <div className={styles.dragZone} data-swipe="" {...sheetDrag}>
                  <span className={styles.grabber} aria-hidden="true" />
                </div>
                {panel}
              </div>
            </div>,
            sheetTarget,
          )
        : null}
    </div>
  );
}
