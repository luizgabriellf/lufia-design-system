import type { HTMLAttributes } from "react";
import styles from "./StatStrip.module.css";

export type StatStripProps = HTMLAttributes<HTMLDivElement> & {
  /**
   * The tiles, normally `StatTile` with `layout="compact"`. They keep their own width and the strip scrolls sideways when
   * they do not fit.
   */
  children: HTMLAttributes<HTMLDivElement>["children"];
  /**
   * Names the strip for assistive technology ("Key figures"). Without it the group has no name; a keyboard user still reaches
   * the strip to scroll it.
   */
  "aria-label"?: string;
};

/**
 * A horizontal strip of compact `StatTile`s for a phone, where a stack of 3 to 8 tiles would push the content off the first
 * screen. It scrolls sideways with snap points, and the next tile peeks in at the edge to show there is more. The strip is a
 * focusable group, so the arrow keys scroll it without a pointer. Render it below your breakpoint and a grid of tiles above
 * it; the strip itself does not switch.
 */
export function StatStrip({ children, className, ...rest }: StatStripProps) {
  return (
    // A scrollable region must be focusable (axe: scrollable-region-focusable), so the group is a tab stop.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div tabIndex={0} role="group" {...rest} className={[styles.strip, className].filter(Boolean).join(" ")}>
      {children}
    </div>
  );
}
