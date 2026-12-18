"use client";

import {
  useEffect,
  useState,
  type HTMLAttributes,
  type MouseEventHandler,
  type ReactNode,
  type Ref,
} from "react";
import { CloseIcon } from "../Icon/icons";
import { LufiaLink } from "../LufiaProvider";
import styles from "./Chip.module.css";

export type ChipSize = "sm" | "md";
export type ChipTone = "neutral" | "accent" | "success" | "warning" | "danger";

type ChipBaseProps = Omit<HTMLAttributes<HTMLElement>, "children" | "onClick"> & {
  /** The label. Always required: the selected state and the icon never carry the meaning on their own. */
  children: ReactNode;
  /** Decorative icon before the label; hidden from assistive technology. */
  iconStart?: ReactNode;
  /** `sm` is 24px high and `md` 28px on a fine pointer. A coarse pointer keeps the look and widens the hit area only. */
  size?: ChipSize;
  /**
   * Colour family from the semantic tokens: `neutral` (default) is the plain look, `accent` the accent subtle fill, and
   * `success`, `warning` and `danger` the status fills. Colour never carries the meaning alone: the label does. A selected
   * toggle chip keeps the selected look whatever the tone.
   */
  tone?: ChipTone;
  /** Dims the chip and ignores activation. For a removable chip it disables the remove button. */
  disabled?: boolean;
  /** Ref to the chip's element: the `<button>` when it can be activated, otherwise a `<span>`. */
  ref?: Ref<HTMLElement>;
};

/** An action chip or a toggle chip: the whole chip is one button. */
type ChipPressable = ChipBaseProps & {
  /**
   * Makes the chip a button that applies a suggestion or a filter. `aria-expanded`, `aria-haspopup` and `aria-controls`
   * reach the button, so a chip can open a popover or a menu.
   */
  onClick?: MouseEventHandler<HTMLButtonElement>;
  /**
   * Makes the chip a toggle: `true` or `false` is exposed as `aria-pressed`, and selected looks like the accent
   * subtle fill with the accent border and text. Leave it out for an action chip, which has no pressed state.
   */
  selected?: boolean;
  onRemove?: undefined;
  removeHref?: undefined;
  removeLabel?: undefined;
};

/** A removable chip: the label is static text and the remove button is the only interactive part. */
type ChipRemovable = ChipBaseProps & {
  /** Called when the remove button is activated. Makes the chip removable. Cannot be combined with `removeHref`. */
  onRemove: MouseEventHandler<HTMLButtonElement>;
  /** Accessible name of the remove button, such as "Remove Draft". Required with `onRemove`. */
  removeLabel: string;
  removeHref?: undefined;
  onClick?: undefined;
  selected?: undefined;
};

/** A removable chip whose remove control is a link: removing is a navigation, so it works in server-rendered markup without JavaScript. */
type ChipRemovableLink = ChipBaseProps & {
  /**
   * Makes the chip removable through a link: the remove control is an `<a href>` (through the `LufiaProvider` link
   * adapter) with the same look as the button, for filter chips whose removal is a URL. Cannot be combined with `onRemove`.
   * With `disabled` the link stays in the page but is `aria-disabled` and inert.
   */
  removeHref: string;
  /** Accessible name of the remove link, such as "Remove filter Draft". Required with `removeHref`; include the chip's label. */
  removeLabel: string;
  onRemove?: undefined;
  onClick?: undefined;
  selected?: undefined;
};

export type ChipProps = ChipPressable | ChipRemovable | ChipRemovableLink;

/**
 * A compact pill control. With `onClick` it is an action chip (a suggestion the user applies), with `selected` a toggle
 * chip (`aria-pressed`), and with `onRemove` a removable chip whose label is static text next to a remove button. With
 * `removeHref` instead of `onRemove` the remove control is a link, so a server-rendered filter chip is removable without
 * JavaScript; pressing it fades the chip (`data-removing`) while the page navigates. A chip eases in when it is created
 * (not under reduced motion). With none of them it is a plain `<span>`. A button is never nested in another button.
 */
export function Chip({
  children,
  iconStart,
  size = "md",
  tone = "neutral",
  disabled = false,
  onClick,
  selected,
  onRemove,
  removeHref,
  removeLabel,
  className,
  ref,
  ...rest
}: ChipProps) {
  const classes = [styles.root, className].filter(Boolean).join(" ");
  // A removal link navigates away: the chip fades on the press, and comes back if the page is restored from the cache.
  const [removing, setRemoving] = useState(false);
  useEffect(() => {
    const restore = () => setRemoving(false);
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);
  const state = {
    ...rest,
    className: classes,
    "data-size": size,
    "data-tone": tone === "neutral" ? undefined : tone,
    "data-selected": selected || undefined,
    "data-disabled": disabled || undefined,
    "data-removing": removing || undefined,
  };
  const content = (
    <>
      {iconStart ? (
        <span className={styles.icon} aria-hidden="true">
          {iconStart}
        </span>
      ) : null}
      <span className={styles.label}>{children}</span>
    </>
  );

  if (removeHref !== undefined) {
    return (
      <span {...state} ref={ref} data-removable="">
        {content}
        <LufiaLink
          href={removeHref}
          className={styles.remove}
          aria-label={removeLabel}
          aria-disabled={disabled || undefined}
          tabIndex={disabled ? -1 : undefined}
          onClick={(event) => {
            if (disabled) event.preventDefault();
            else if (
              event.button === 0 &&
              !event.ctrlKey &&
              !event.metaKey &&
              !event.shiftKey &&
              !event.altKey
            )
              setRemoving(true);
          }}
        >
          <CloseIcon size="1em" />
        </LufiaLink>
      </span>
    );
  }

  if (onRemove) {
    return (
      <span {...state} ref={ref} data-removable="">
        {content}
        <button
          type="button"
          className={styles.remove}
          aria-label={removeLabel}
          disabled={disabled}
          onClick={onRemove}
        >
          <CloseIcon size="1em" />
        </button>
      </span>
    );
  }

  if (onClick || selected !== undefined) {
    return (
      <button
        type="button"
        {...(state as HTMLAttributes<HTMLButtonElement>)}
        ref={ref as Ref<HTMLButtonElement>}
        aria-pressed={selected}
        disabled={disabled}
        onClick={onClick}
      >
        {content}
      </button>
    );
  }

  return (
    <span {...state} ref={ref}>
      {content}
    </span>
  );
}
