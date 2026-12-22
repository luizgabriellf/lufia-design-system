"use client";

import { Children } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { AvatarGroupContext, type AvatarSize } from "./AvatarContext";
import styles from "./Avatar.module.css";

export type AvatarGroupProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  /** Names the group for assistive technology ("Assigned people"). Required: the faces themselves are decorative. */
  label: string;
  /** The `Avatar`s, in order. They keep their own `size` if they set one; otherwise they take the group's. */
  children: ReactNode;
  /** Size handed to the avatars inside. Default `md`. */
  size?: AvatarSize;
  /** How many avatars to show before folding the rest into a `+N` face. Default: all of them. */
  max?: number;
  /**
   * The full text of the `+N` face for screen readers ("3 more people"). Without it the face reads as "+3". Give the
   * count back as words in your language.
   */
  overflowLabel?: (hidden: number) => string;
};

/**
 * A short overlapping row of `Avatar`s, with the surplus folded into one `+N` face. For a handful of people on a record.
 * It is a labelled group whose members are decorative: print the names (or a count) in text next to it, since a stack of
 * faces cannot say who they are.
 */
export function AvatarGroup({
  label,
  children,
  size = "md",
  max,
  overflowLabel,
  className,
  ...rest
}: AvatarGroupProps) {
  const all = Children.toArray(children);
  const limit = max === undefined ? all.length : Math.max(1, Math.floor(max));
  const hidden = Math.max(0, all.length - limit);
  const shown = hidden > 0 ? all.slice(0, limit) : all;
  return (
    <div
      {...rest}
      role="group"
      aria-label={label}
      className={[styles.group, className].filter(Boolean).join(" ")}
      data-size={size}
    >
      <AvatarGroupContext value={size}>{shown}</AvatarGroupContext>
      {hidden > 0 ? (
        <span
          className={styles.more}
          data-size={size}
          aria-label={overflowLabel?.(hidden)}
          role={overflowLabel ? "img" : undefined}
        >
          +{hidden}
        </span>
      ) : null}
    </div>
  );
}
