import type { AnchorHTMLAttributes, ButtonHTMLAttributes, MouseEventHandler } from "react";
import { LufiaLink } from "../LufiaProvider";
import { ProgressRing } from "../ProgressRing";
import { VisuallyHidden } from "../VisuallyHidden";
import styles from "./SetupGuideLauncher.module.css";

export type SetupGuideLauncherProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement> & AnchorHTMLAttributes<HTMLAnchorElement>,
  "children" | "onClick" | "type"
> & {
  /** The visible text, and the name of the control ("Setup guide"). */
  label: string;
  /** How many steps are done. */
  done: number;
  /** How many steps count: leave out the ones that are unavailable. */
  total: number;
  /** Spoken instead of the "done/total" figure ("3 of 7 steps done"). Strongly recommended: some screen readers read "3/7" as a date. Strings come from the app. */
  valueText?: string;
  /** Where the control goes. It renders a link through the configured link component; without it, a button. */
  href?: string;
  /** Called on click. Use it without `href` to reopen a minimised or dismissed guide in place. */
  onClick?: MouseEventHandler<HTMLElement>;
  /** Shows a small dot: something new happened, such as a step that just became done. */
  attention?: boolean;
  /** Text for assistive technology that says what the dot means ("New progress"). Leave it out and the dot is only visual. */
  attentionLabel?: string;
};

/**
 * A compact control that brings a minimised or dismissed `SetupGuide` back: a small `ProgressRing`, a label and the
 * "done/total" figure, for a sidebar or a header. With `href` it is a link; otherwise a button. The `attention` dot is a
 * subtle marker for news and never moves.
 */
export function SetupGuideLauncher({
  label,
  done,
  total,
  valueText,
  href,
  onClick,
  attention = false,
  attentionLabel,
  className,
  ...rest
}: SetupGuideLauncherProps) {
  const classes = [styles.root, className].filter(Boolean).join(" ");
  const figure = `${done}/${total}`;
  const content = (
    <>
      <span className={styles.ring} aria-hidden="true">
        <ProgressRing size="sm" value={done} max={Math.max(total, 1)} label={label} animateChanges />
        {attention ? <span className={styles.dot} data-lufia-part="attention" /> : null}
      </span>
      <span className={styles.label}>{label}</span>{" "}
      <span className={styles.figure} aria-hidden={valueText ? "true" : undefined}>
        {figure}
      </span>{" "}
      {valueText ? <VisuallyHidden>{valueText}</VisuallyHidden> : null}
      {attention && attentionLabel ? <VisuallyHidden>{attentionLabel}</VisuallyHidden> : null}
    </>
  );
  return href !== undefined ? (
    <LufiaLink
      {...(rest as AnchorHTMLAttributes<HTMLAnchorElement>)}
      href={href}
      className={classes}
      onClick={onClick}
      data-attention={attention ? "" : undefined}
    >
      {content}
    </LufiaLink>
  ) : (
    <button
      {...(rest as ButtonHTMLAttributes<HTMLButtonElement>)}
      type="button"
      className={classes}
      onClick={onClick}
      data-attention={attention ? "" : undefined}
    >
      {content}
    </button>
  );
}
