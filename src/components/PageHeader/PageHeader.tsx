import type { HTMLAttributes, ReactNode } from "react";
import styles from "./PageHeader.module.css";

export type PageHeaderDensity = "comfortable" | "compact";

/** What the description does on a narrow screen (under 40rem): `show` keeps it whole, `clamp` cuts it at two lines, `hide` removes it. */
export type PageHeaderNarrowDescription = "show" | "clamp" | "hide";

export type PageHeaderProps = Omit<HTMLAttributes<HTMLElement>, "title"> & {
  /** Small line above the title: the section or the parent record. */
  eyebrow?: ReactNode;
  /** The page heading, rendered at `headingLevel`. */
  title: ReactNode;
  /**
   * Decorative slot beside the title: an `Avatar`, a `Thumbnail` or an icon for the record the page is about. Hidden from
   * assistive technology and outside the heading, so the `title` must name the record. It sits level with the top of the
   * text, or centred on it when the text is shorter. Under 40rem the description moves below it and takes the full width.
   * `lg` (48px) suits `density="compact"`, `xl` (64px) the default.
   */
  leading?: ReactNode;
  /** Heading level of `title`. Defaults to 1: a page has one. */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
  /** A sentence under the title that says what the page is for. */
  description?: ReactNode;
  /** Page-level actions, usually a `PageActions`. They wrap under the text on narrow screens. */
  actions?: ReactNode;
  /**
   * `comfortable` (default) is the page-opening header. `compact` is for work pages (a list, a record) where the content
   * is what the person came for: a smaller title (one step down at every width, so `xl` on phones), less space above and below, the description clamped on narrow
   * screens, and the actions sit beside the title whenever they fit (the text column may shrink to 12rem before they
   * wrap).
   */
  density?: PageHeaderDensity;
  /**
   * What the description does under 40rem: `show` (default for `comfortable`), `clamp` (default for `compact`) or `hide`.
   * `hide` removes it from the page on narrow screens, assistive technology included, so use it only for a sentence that
   * adds nothing a phone user needs.
   */
  narrowDescription?: PageHeaderNarrowDescription;
};

/**
 * The top of a page: an optional eyebrow, the title as a heading, a description, the page's actions, and a `leading` face. `density="compact"`
 * gets a work page to its content sooner.
 */
export function PageHeader({
  eyebrow,
  title,
  leading,
  headingLevel = 1,
  description,
  actions,
  density = "comfortable",
  narrowDescription,
  className,
  ...rest
}: PageHeaderProps) {
  const Heading = `h${headingLevel}` as const;
  const hasLeading = leading !== undefined && leading !== null && leading !== false;
  const heading = (
    <>
      {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
      <Heading className={styles.title}>{title}</Heading>
    </>
  );
  return (
    <header
      {...rest}
      className={[styles.root, className].filter(Boolean).join(" ")}
      data-density={density}
      data-narrow-description={narrowDescription ?? (density === "compact" ? "clamp" : "show")}
    >
      <div className={styles.text} data-leading={hasLeading ? "" : undefined}>
        {hasLeading ? (
          <>
            <span className={styles.leading} aria-hidden="true">
              {leading}
            </span>
            <div className={styles.heading}>{heading}</div>
          </>
        ) : (
          heading
        )}
        {description ? <p className={styles.description}>{description}</p> : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  );
}
