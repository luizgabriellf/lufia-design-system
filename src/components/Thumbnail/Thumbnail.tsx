"use client";

import type { HTMLAttributes, ReactNode, Ref } from "react";
import { resolveTint, tintFor, type FaceSize, type TintInput } from "../internal/tint";
import { useImageStatus } from "../internal/useImageStatus";
import styles from "./Thumbnail.module.css";

export type ThumbnailSize = FaceSize;
export type ThumbnailTint = TintInput;
export type ThumbnailFit = "cover" | "contain";

export type ThumbnailProps = Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
  /** Photo URL. While it loads, and if it fails, the `icon` shows instead. */
  src?: string;
  /**
   * What the picture shows, in words. Leave it out when the thing's name is printed beside the thumbnail (the common case
   * in a list): the thumbnail is then hidden from assistive technology. With text it becomes an image with that name.
   */
  alt?: string;
  /**
   * The icon drawn on the tinted ground when there is no photo, while it loads or when it fails. Pass an icon from your own
   * icon set or from `@lufia/design-system/components/Icon`; it takes the tint's colour. Decorative: it is hidden from
   * assistive technology.
   */
  icon?: ReactNode;
  /** `xs` 24px, `sm` 32px, `md` 40px (default), `lg` 48px, `xl` 64px: the same steps as `Avatar`. */
  size?: ThumbnailSize;
  /** `cover` (default) fills the square and crops; `contain` shows the whole picture with room around it. */
  fit?: ThumbnailFit;
  /**
   * Which of the five quiet tints the ground takes. Default `neutral`. With `tintKey` the tint is chosen from the key
   * instead; an explicit `tint` wins over both. `"1"` to `"4"` are the four hues of the theme's
   * `--lufia-color-identity-*` tokens; `accent`, `success`, `warning` and `ai` are former names of them and carry no status.
   */
  tint?: ThumbnailTint;
  /** Chooses the tint from a stable id, so each thing keeps its colour. Ignored when `tint` is set. */
  tintKey?: string;
  /**
   * A small mark on the bottom end corner, such as a count or a `StatusIcon`. It is not hidden from assistive technology,
   * so give it its own text: a state must never rest on colour alone.
   */
  badge?: ReactNode;
  /** `lazy` (default) defers an off-screen photo; use `eager` for one above the fold. */
  loading?: "lazy" | "eager";
  /** Ref to the root element. */
  ref?: Ref<HTMLSpanElement>;
};

/**
 * A square picture of a thing (a product, a file, a place): a photo that fills a reserved box, or an icon on a tinted
 * ground when there is no photo or it fails. The box never changes size, so nothing shifts while the photo loads. Ships
 * no icons: you pass one. For a person or an organisation use `Avatar`.
 */
export function Thumbnail({
  src,
  alt,
  icon,
  size = "md",
  fit = "cover",
  tint,
  tintKey,
  badge,
  loading = "lazy",
  className,
  ref,
  ...rest
}: ThumbnailProps) {
  const image = useImageStatus(src);
  const labelled = alt !== undefined && alt !== "";
  const resolvedTint = tint ? resolveTint(tint) : tintKey !== undefined ? tintFor(tintKey) : "neutral";
  return (
    <span
      {...rest}
      ref={ref}
      className={[styles.root, className].filter(Boolean).join(" ")}
      data-size={size}
      data-fit={fit}
      data-tint={resolvedTint}
      data-image={image.status}
    >
      <span
        className={styles.face}
        role={labelled ? "img" : undefined}
        aria-label={labelled ? alt : undefined}
        aria-hidden={labelled ? undefined : true}
      >
        {image.status !== "loaded" && icon ? (
          <span className={styles.icon} aria-hidden="true">
            {icon}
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
