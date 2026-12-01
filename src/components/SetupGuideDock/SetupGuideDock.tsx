"use client";

import { useEffect, useId, useRef, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { useControllableState } from "../FormField/useControllableState";
import { SetupGuideLauncher } from "../SetupGuideLauncher";
import { SetupGuideDockContext } from "./SetupGuideDockContext";
import styles from "./SetupGuideDock.module.css";

export type SetupGuideDockProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  /** The visible text and name of the launcher ("Setup guide"). */
  label: string;
  /** How many steps are done. */
  done: number;
  /** How many steps count: leave out the ones that are unavailable. */
  total: number;
  /** Spoken instead of the "done/total" figure ("3 of 7 steps done"). Strongly recommended. Strings come from the app. */
  valueText?: string;
  /** Shows a small dot on the launcher: something new happened, such as a step that just became done. */
  attention?: boolean;
  /** Text for assistive technology that says what the dot means ("New progress"). */
  attentionLabel?: string;
  /** Whether the panel is open (controlled). */
  open?: boolean;
  /** Start open (uncontrolled). Default `false`. */
  defaultOpen?: boolean;
  /** Called with the new value when the person opens or closes the panel. */
  onOpenChange?: (open: boolean) => void;
  /** Accessible name of the panel ("Setup guide"). */
  panelLabel: string;
  /** Accessible name of the control that closes (minimises) the panel. A `SetupGuide` inside shows it in place of its minimise button. */
  closeLabel: string;
  /** The content of the panel: normally one `SetupGuide`. */
  children: ReactNode;
};

/**
 * A setup guide that stays out of the way: a small `SetupGuideLauncher` fixed to the bottom inline-end corner of the
 * viewport shows the progress, and opens the guide in a floating panel above it. The panel is a non-modal dialog: the page
 * behind stays usable, there is no focus trap and no scroll lock, and a click outside does not close it.
 *
 * A `SetupGuide` inside drops its card chrome (the panel is the surface), replaces its minimise button with the dock's
 * close control and is never collapsed. The panel's content is mounted only while it is open. Raise the bottom offset
 * with `--lufia-setup-guide-dock-inset-block-end` to clear a bar of the app.
 */
export function SetupGuideDock({
  label,
  done,
  total,
  valueText,
  attention,
  attentionLabel,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  panelLabel,
  closeLabel,
  children,
  className,
  ...rest
}: SetupGuideDockProps) {
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const focusPanel = useRef(false);
  const [open, setOpen] = useControllableState<boolean>(openProp, defaultOpen, onOpenChange);

  const focusLauncher = () => {
    rootRef.current?.querySelector<HTMLElement>(`button[aria-controls="${CSS.escape(panelId)}"]`)?.focus();
  };

  // Only a person opening the panel moves focus into it: a panel that starts open, or is opened by the app, leaves it alone.
  useEffect(() => {
    if (!open || !focusPanel.current) return;
    focusPanel.current = false;
    panelRef.current?.focus();
  }, [open]);

  const close = () => {
    focusLauncher();
    setOpen(false);
  };

  const onPanelKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && !event.defaultPrevented) {
      event.stopPropagation();
      close();
    }
  };

  return (
    <div
      {...rest}
      ref={rootRef}
      className={[styles.root, className].filter(Boolean).join(" ")}
      data-state={open ? "open" : "closed"}
    >
      <SetupGuideLauncher
        className={styles.launcher}
        label={label}
        done={done}
        total={total}
        valueText={valueText}
        attention={attention}
        attentionLabel={attentionLabel}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          if (!open) focusPanel.current = true;
          setOpen(!open);
        }}
      />
      {open ? (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the non-modal dialog owns Escape for what is inside it
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-modal="false"
          aria-label={panelLabel}
          tabIndex={-1}
          className={styles.panel}
          onKeyDown={onPanelKeyDown}
        >
          <SetupGuideDockContext.Provider value={{ close, closeLabel }}>
            {children}
          </SetupGuideDockContext.Provider>
        </div>
      ) : null}
    </div>
  );
}
