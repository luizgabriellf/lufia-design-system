"use client";

import { useContext } from "react";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import { UserIcon } from "../Icon/icons";
import { resolveTint, tintFor, type TintInput } from "../internal/tint";
import { useImageStatus } from "../internal/useImageStatus";
import { AvatarGroupContext, type AvatarSize } from "./AvatarContext";
import { getInitials } from "./initials";
import styles from "./Avatar.module.css";

export type { AvatarSize } from "./AvatarContext";
export type AvatarTint = TintInput;
export type AvatarShape = "circle" | "square";

export type AvatarProps = Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
  /**
   * The person's or organisation's name. It gives the initials, picks the tint (unless `tintKey` is set) and, with
   * `decorative={false}`, is the accessible name.
   */
  name: string;
  /** Image URL. While it loads, and if it fails, the initials show instead. */
  src?: string;
  /**
   * `xs` 24px, `sm` 32px, `md` 40px (default), `lg` 48px, `xl` 64px. Inside an `AvatarGroup` the default is the group's
   * `size`.
   */
  size?: AvatarSize;
  /** `circle` (default) suits a person; `square` (rounded corners) suits an organisation. */
  shape?: AvatarShape;
  /**
   * Which of the five quiet tints the initials sit on. By default it is chosen from `tintKey` (or `name`), so one record
   * always has the same colour. Set it only to force one: `"1"` to `"4"` are the four hues of the theme's
   * `--lufia-color-identity-*` tokens and `neutral` is the plain one. `accent`, `success`, `warning` and `ai` are former
   * names of `"1"` to `"4"`; they carry no status, so use the numbers.
   */
  tint?: AvatarTint;
  /** What the tint is chosen from. Pass a stable id so a renamed record keeps its colour. Defaults to `name`. */
  tintKey?: string;
  /**
   * Default `true`: the avatar is hidden from assistive technology, for when the name is printed beside it. Set `false`
   * when the avatar stands alone: it then becomes an image named `name`.
   */
  decorative?: boolean;
  /**
   * A small mark on the bottom end corner, such as a `StatusIcon`. It is not hidden from assistive technology, so give it
   * its own text: a state must never rest on colour alone.
   */
  badge?: ReactNode;
  /** `lazy` (default) defers an off-screen image; use `eager` for one above the fold. */
  loading?: "lazy" | "eager";
  /** Ref to the root element. */
  ref?: Ref<HTMLSpanElement>;
};

/**
 * A face for a person or an organisation: an image that falls back to initials on a quiet tint, in five sizes from 24 to
 * 64px. The tint is chosen from a key, so it is stable across renders and across the server and the client. The box is
 * fixed, so nothing shifts while the image loads. Pair it with the name in text; alone, set `decorative={false}`.
 */
export function Avatar({
  name,
  src,
  size,
  shape = "circle",
  tint,
  tintKey,
  decorative = true,
  badge,
  loading = "lazy",
  className,
  ref,
  ...rest
}: AvatarProps) {
  const groupSize = useContext(AvatarGroupContext);
  const image = useImageStatus(src);
  const initials = getInitials(name);
  return (
    <span
      {...rest}
      ref={ref}
      className={[styles.root, className].filter(Boolean).join(" ")}
      data-size={size ?? groupSize ?? "md"}
      data-shape={shape}
      data-tint={tint ? resolveTint(tint) : tintFor(tintKey ?? name)}
      data-image={image.status}
    >
      <span
        className={styles.face}
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : name}
        aria-hidden={decorative ? true : undefined}
      >
        {image.status !== "loaded" ? (
          <span className={styles.initials} aria-hidden="true">
            {initials || <UserIcon size="1em" />}
          </span>
        ) : null}
        {src && image.status !== "error" ? (
          <img
            className={styles.image}
            src={src}
            alt=""
            loading={loading}
            decoding="async"
            {...image.props}
          />
        ) : null}
      </span>
      {badge ? <span className={styles.badge}>{badge}</span> : null}
    </span>
  );
}
