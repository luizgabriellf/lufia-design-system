import type { HTMLAttributes, ReactNode } from "react";
import type { ChartTone } from "../ChartKit";
import styles from "./ProgressRing.module.css";

export type ProgressRingSize = "sm" | "md" | "lg";

export type ProgressRingProps = Omit<HTMLAttributes<HTMLDivElement>, "children" | "role"> & {
  /** Current value, from 0 to `max`. Values outside the range are clamped. */
  value: number;
  /** The value that means done. Defaults to 100. */
  max?: number;
  /** Accessible name of the ring ("Setup progress"). Required: a progress ring without a name is announced as a bare number. */
  label: string;
  /** Spoken instead of the percentage when the number alone is not enough ("3 of 7 steps"). */
  valueText?: string;
  /** Colour of the arc. Default `accent`. It only reinforces: the label and any visible figure carry the meaning. */
  tone?: ChartTone;
  /** Diameter: `sm` (1.75rem), `md` (default, 2.5rem) or `lg` (4rem). */
  size?: ProgressRingSize;
  /** Content drawn in the centre, such as a figure or a short mark. It is read as part of the ring only through `valueText`, so keep it short and visible. */
  children?: ReactNode;
  /**
   * Animate later changes of `value` with a stroke transition. Off by default: `value` then applies at once. Removed
   * under reduced motion.
   */
  animateChanges?: boolean;
};

/** The ring is drawn on a 36-unit box with `pathLength` 100, so the dash offset is the remaining percentage. */
const RADIUS = 15;

/**
 * A small circular progress indicator: a native `progressbar` role with its value, drawn as a track and an arc that
 * starts at the top and runs clockwise. It mirrors `ProgressBar`: the same `value`, `max`, `label`, `valueText`, `tone`
 * and `animateChanges`.
 *
 * It states a fraction, so print the figure beside it (or in `children`) as text. The arc draws in once on mount and
 * later changes apply at once, unless `animateChanges` is set; both are removed under reduced motion.
 */
export function ProgressRing({
  value,
  max = 100,
  label,
  valueText,
  tone = "accent",
  size = "md",
  animateChanges = false,
  children,
  className,
  ...rest
}: ProgressRingProps) {
  const top = max > 0 ? max : 100;
  const now = Math.max(0, Math.min(top, Number.isFinite(value) ? value : 0));
  const percent = (now * 100) / top;
  return (
    <div
      {...rest}
      className={[styles.root, className].filter(Boolean).join(" ")}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={top}
      aria-valuenow={now}
      aria-valuetext={valueText}
      data-tone={tone}
      data-size={size}
    >
      <svg className={styles.svg} viewBox="0 0 36 36" aria-hidden="true" focusable="false">
        <circle className={styles.track} cx="18" cy="18" r={RADIUS} />
        {percent > 0 ? (
          <circle
            className={styles.arc}
            cx="18"
            cy="18"
            r={RADIUS}
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={100 - percent}
            data-animate={animateChanges ? "" : undefined}
          />
        ) : null}
      </svg>
      {children !== undefined && children !== null && children !== false ? (
        <span className={styles.center}>{children}</span>
      ) : null}
    </div>
  );
}
