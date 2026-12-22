"use client";

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type FocusEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { useFormFieldControl, useFormFieldLabelId } from "../FormField";
import { FieldSpinner } from "../FormField/FieldSpinner";
import { CheckIcon, ChevronDownIcon, CloseIcon } from "../Icon/icons";
import fieldStyles from "../FormField/fieldControl.module.css";
import { useControllableState } from "../FormField/useControllableState";
import { useFormReset } from "../FormField/useFormReset";
import { usePresence } from "../internal/usePresence";
import { useLufia } from "../LufiaProvider";
import { useDismiss } from "../useDismiss";
import { VisuallyHidden } from "../VisuallyHidden";
import styles from "./Combobox.module.css";
import { normalizeForSearch } from "./normalize";

export type ComboboxOption = {
  /** Stable identifier. It also seeds the option's DOM id, so keep it unique and unchanging. */
  value: string;
  /** What the option is called, in the list and in the box once chosen. */
  label: string;
  /** A second line in the list, such as an address or a code. Not searched. */
  description?: string;
  /**
   * Decorative slot before the label, in the list and beside the chosen label in the box: an `Avatar`, a `Thumbnail` or an
   * icon. Hidden from assistive technology and not searched, so the `label` must name the option. Up to `sm` (32px) it does
   * not make a row or the box taller; use `xs` (24px) with `size="sm"`. Give one to every option, so the labels line up.
   */
  leading?: ReactNode;
  disabled?: boolean;
};

/** What the popup shows, kept apart from the live state so it can be held still while the popup animates out. */
type PopupView = {
  visible: readonly ComboboxOption[];
  activeValue: string | undefined;
  selectedValue: string | undefined;
  loading: boolean | undefined;
};

export type ComboboxSize = "md" | "sm";

export type ComboboxProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "size" | "value" | "defaultValue" | "onChange" | "role" | "className" | "list"
> & {
  /** The options to offer. For async data, replace them as results arrive and set `filter={false}`. */
  options: readonly ComboboxOption[];
  /** Chosen option value, or `null` for none. Controlled. */
  value?: string | null;
  /** Initial value when `value` is not given. */
  defaultValue?: string | null;
  /**
   * Called when the chosen value changes, with the option's `value` and the option itself, or `null` and `null` when the
   * choice is cleared. With `freeText` it receives the typed text and `null` as the option.
   */
  onValueChange?: (value: string | null, option: ComboboxOption | null) => void;
  /** Called on every keystroke with the typed text, and with `""` once the box is cleared. Use it to load options. */
  onQueryChange?: (query: string) => void;
  /**
   * How typed text narrows the list. Default: the label contains the text, ignoring case and diacritics. Pass a function
   * to match your own way, or `false` to show `options` as given (the server already filtered them).
   */
  filter?: false | ((option: ComboboxOption, query: string) => boolean);
  /** Options are being loaded. Shows a ring and `loadingLabel`, and sets `aria-busy`. */
  loading?: boolean;
  /** Shown, and announced, while `loading`. */
  loadingLabel: ReactNode;
  /** Shown, and announced, when nothing matches. */
  emptyLabel: ReactNode;
  /**
   * Announced when the list changes ("3 results"). Gets the number of options shown and, as `total`, the number that
   * matched before `maxResults` cut the list ("20 of 134 results"). Optional; the empty and loading texts are always
   * announced.
   */
  resultsLabel?: (count: number, total: number) => string;
  /**
   * Show at most this many matching options, in their order in `options`, for a long local list (typing narrows it).
   * Applied after `filter`. Default: no limit.
   */
  maxResults?: number;
  /** Label of the chosen option when it is not in `options` (a value set before the options loaded). */
  valueLabel?: string;
  /**
   * Lets the person submit text that is not an option. The value then is the typed text, trimmed (`null` when empty, also
   * for whitespace only) and `onValueChange` reports it with `null` as the option; it follows every keystroke, so a button
   * that waits on the value does not stay stuck. Enter, Tab, Escape, the toggle button and blur settle the text. Enter with
   * nothing highlighted keeps the text, closes the list and does not submit the form, and the first match is not highlighted
   * on its own. Typed text never resolves to an option, even when it equals an option's `value`, and it wins over
   * `valueLabel`. Choosing an option sets that option's `value`; a `value` set by the parent resolves to its option.
   */
  freeText?: boolean;
  /**
   * Lets the chosen label wrap onto up to `maxValueLines` lines while the list is closed, instead of being cut with an
   * ellipsis, so a long label stays readable on a narrow screen. The box grows with it; the clear and toggle buttons stay
   * level with the first line. Opening the list or typing returns the box to a single editable line. Default: off.
   */
  wrapValue?: boolean;
  /** The most lines the wrapped label may take (`wrapValue`); a longer label is cut with an ellipsis. Default: 2. */
  maxValueLines?: number;
  /** Shows a clear button while something is chosen. Escape clears too, when the list is closed. */
  clearable?: boolean;
  /** Accessible name of the clear button. Aria-only. Defaults to the provider's `labels.clear`. */
  clearLabel?: string;
  /** Accessible name of the button that opens the list. Aria-only. Defaults to the provider's `labels.showOptions`. */
  toggleLabel?: string;
  /** Submitted with the form as `name=value` (empty when nothing is chosen). The visible text is not submitted. */
  name?: string;
  /**
   * Message the browser shows when a `required` combobox is submitted with nothing chosen. Defaults to the browser's own
   * "please fill out this field" in the person's language.
   */
  requiredMessage?: string;
  /** Marks the control invalid without a `FormField`. */
  invalid?: boolean;
  /**
   * `sm` is the compact control for toolbars and filter rows, with the metrics of `TextInput size="sm"` and `Select size="sm"`:
   * a 2rem box with the small font size. On touch screens and phone widths it grows to the touch target, like `Button`.
   * Give it an `aria-label` or a visually hidden label. Default `md`.
   */
  size?: ComboboxSize;
  /** Goes on the root element. */
  className?: string;
  /** Ref to the text input. */
  ref?: Ref<HTMLInputElement>;
};

/**
 * Option ids are built from the value so they survive re-renders and re-ordering. Any character outside `A-Za-z0-9-` is
 * written as `_<hex code point>_`; `_` itself is never written raw, so two different values can never share an id.
 */
const idPart = (value: string) =>
  Array.from(value)
    .map((char) => (/[A-Za-z0-9-]/.test(char) ? char : `_${char.codePointAt(0)!.toString(16)}_`))
    .join("");

const defaultFilter = (option: ComboboxOption, query: string) =>
  normalizeForSearch(option.label).includes(normalizeForSearch(query));

/** The room below the box under which the list opens upward instead, when there is more room above. */
const FLIP_BELOW = 260;
/** The list's own `max-block-size`, in rem. Rooms above this need no clamp. */
const LIST_MAX_REM = 15;
/** The least a clamped list is ever given, in rem: one option row (the control height). Below it the room is too small to use. */
const LIST_FLOOR_REM = 2.75;
/** Room kept for the popup's border and the gap to the box. */
const POPUP_CHROME = 12;

type Placement = { side: "bottom" | "top"; maxHeight: number | undefined };

const clipsVertically = (style: CSSStyleDeclaration) => /(auto|hidden|scroll|clip)/.test(style.overflowY);

/** Every ancestor that clips overflow vertically. The absolutely placed list cannot paint outside any of them. */
function clippingAncestors(element: HTMLElement): HTMLElement[] {
  const found: HTMLElement[] = [];
  for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
    if (clipsVertically(getComputedStyle(node))) found.push(node);
  }
  return found;
}

/** Which side the list opens on and how tall it may be, measured against the viewport and every clipping ancestor. */
function measure(element: HTMLElement): Placement {
  const rect = element.getBoundingClientRect();
  let top = 0;
  let bottom = window.innerHeight;
  // An on-screen keyboard shrinks the visual viewport without resizing the window; unless the page is pinch-zoomed, that
  // rectangle is what the person can see.
  const view = window.visualViewport;
  if (view && Math.abs(view.scale - 1) < 0.01) {
    top = Math.max(top, view.offsetTop);
    bottom = Math.min(bottom, view.offsetTop + view.height);
  }
  for (const clipper of clippingAncestors(element)) {
    const box = clipper.getBoundingClientRect();
    top = Math.max(top, box.top);
    bottom = Math.min(bottom, box.bottom);
  }
  const below = bottom - rect.bottom;
  const above = rect.top - top;
  const side = below < FLIP_BELOW && above > below ? "top" : "bottom";
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const room = (side === "top" ? above : below) - POPUP_CHROME;
  // Never taller than the room there is, so the list is not clipped by the container or hidden under a sticky header; only
  // one option row is guaranteed. `side` already is the larger side whenever the room below is short.
  return { side, maxHeight: room < LIST_MAX_REM * rem ? Math.max(LIST_FLOOR_REM * rem, room) : undefined };
}

/**
 * A searchable single select: the WAI-ARIA APG editable combobox with list autocomplete. Typing narrows the list and
 * highlights the first match; the arrow keys move a virtual highlight (`aria-activedescendant`), so DOM focus never leaves
 * the input. Options can arrive asynchronously. Dismissal goes through the shared layer stack (`useDismiss`), so a
 * combobox inside a dialog closes on Escape before the dialog does.
 *
 * Inside a `FormField` the field's id, description, label and states apply.
 */
export function Combobox({
  size = "md",
  options,
  value: valueProp,
  defaultValue = null,
  onValueChange,
  onQueryChange,
  filter,
  loading = false,
  loadingLabel,
  emptyLabel,
  resultsLabel,
  maxResults,
  valueLabel,
  freeText = false,
  wrapValue = false,
  maxValueLines = 2,
  clearable = false,
  clearLabel,
  toggleLabel,
  name,
  requiredMessage,
  invalid,
  className,
  placeholder,
  readOnly,
  onKeyDown,
  onBlur,
  ref,
  ...rest
}: ComboboxProps) {
  const { labels } = useLufia();
  const control = useFormFieldControl({
    id: rest.id,
    "aria-describedby": rest["aria-describedby"],
    "aria-invalid": invalid ? true : rest["aria-invalid"],
    required: rest.required,
    readOnly,
    disabled: rest.disabled,
  });
  const labelId = useFormFieldLabelId();
  const generated = useId();
  const baseId = control.id ?? `combobox-${generated.replace(/:/g, "")}`;
  const listId = `${baseId}-listbox`;
  const [value, setValue] = useControllableState<string | null>(valueProp, defaultValue, undefined);
  // The last option chosen is remembered, so its label survives options that are replaced by a later search.
  const [chosen, setChosen] = useState<ComboboxOption | null>(null);
  // In free text mode, the text the person typed is kept apart from option values: it never resolves to an option.
  const [typedValue, setTypedValue] = useState<string | null>(null);
  // A value that is not the one the typed text produced was set from outside: it resolves to its option again.
  if (typedValue !== null && value !== typedValue) setTypedValue(null);
  const isTypedValue = freeText && value !== null && value === typedValue;
  const selected =
    value === null || isTypedValue
      ? null
      : (options.find((option) => option.value === value) ?? (chosen?.value === value ? chosen : null));
  const selectedLabel =
    selected?.label ?? (value === null ? "" : isTypedValue ? value : (valueLabel ?? (freeText ? value : "")));

  const [open, setOpen] = useState(false);
  // While the person edits the text, the box shows what they typed and the list is narrowed by it; otherwise the box shows
  // the chosen option and the list is whole.
  const [typed, setTyped] = useState<string | null>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [placement, setPlacement] = useState<Placement>({ side: "bottom", maxHeight: undefined });
  const root = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const presence = usePresence(open, popupRef);
  // The popup stays mounted while it animates out, painted as it was when it closed: closing resets what was typed, which
  // would otherwise widen the list mid-fade.
  const [leaving, setLeaving] = useState<PopupView | null>(null);

  const query = typed ?? "";
  const matches = (option: ComboboxOption) =>
    filter === false || typed === null || query === "" ? true : (filter ?? defaultFilter)(option, query);
  const matching = options.filter(matches);
  const visible =
    maxResults !== undefined && matching.length > maxResults
      ? matching.slice(0, Math.max(0, maxResults))
      : matching;
  const firstEnabled = visible.find((option) => !option.disabled);
  const auto = !freeText && typed !== null && query !== "";
  const active =
    (highlighted !== null
      ? visible.find((option) => option.value === highlighted && !option.disabled)
      : undefined) ?? (auto ? firstEnabled : undefined);
  const optionId = (option: ComboboxOption) => `${baseId}-option-${idPart(option.value)}`;
  const view: PopupView = { visible, activeValue: active?.value, selectedValue: selected?.value, loading };

  // A required combobox is invalid until an option is chosen, whatever text is typed. The constraint sits on the visible
  // input so the browser blocks submission, focuses it and shows its message there.
  useLayoutEffect(() => {
    const element = input.current;
    if (!element) return;
    if (!control.required || value !== null) return element.setCustomValidity("");
    const probe = document.createElement("input");
    probe.required = true;
    element.setCustomValidity(requiredMessage ?? (probe.validationMessage || "Please fill out this field."));
  }, [control.required, value, requiredMessage]);

  const close = () => {
    if (open) setLeaving(view);
    setOpen(false);
    setTyped(null);
    setHighlighted(null);
  };
  // With free text, whatever stands in the box when the list closes is what is kept.
  const commitText = (text: string) => {
    const trimmed = text.trim() === "" ? null : text.trim();
    setTypedValue(trimmed);
    // An equal string still is a change when it turns a chosen option into free text.
    if (trimmed === value && typedValue === trimmed) return;
    setValue(trimmed);
    onValueChange?.(trimmed, null);
  };
  const settle = (text: string | null) => {
    if (freeText && text !== null) commitText(text);
  };
  const closeAndSettle = () => {
    settle(typed);
    close();
  };
  useDismiss(open, closeAndSettle, root, input);
  useFormReset(root, () => {
    setValue(defaultValue);
    setChosen(null);
    setTypedValue(null);
    close();
    onValueChange?.(defaultValue, options.find((option) => option.value === defaultValue) ?? null);
  });

  // Open upward when the room below is short and there is more above, measured against every clipping ancestor and the
  // viewport. It follows scrolling and resizing while open (one measure per frame); it never closes the list.
  useLayoutEffect(() => {
    const element = root.current;
    if (!open || !element) return;
    const update = () => {
      const next = measure(element);
      setPlacement((previous) =>
        previous.side === next.side && previous.maxHeight === next.maxHeight ? previous : next,
      );
    };
    update();
    let frame = 0;
    const schedule = () => {
      if (frame === 0) {
        // lufia-motion-allow reduced-motion: the frame only throttles layout reads; nothing animates.
        frame = requestAnimationFrame(() => {
          frame = 0;
          update();
        });
      }
    };
    // Capture phase: scroll does not bubble, and any container above the field may be the one that moves it.
    document.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("resize", schedule);
    // The on-screen keyboard resizes the visual viewport, not the window.
    const view = window.visualViewport;
    view?.addEventListener("resize", schedule);
    view?.addEventListener("scroll", schedule);
    return () => {
      if (frame !== 0) cancelAnimationFrame(frame);
      document.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
      view?.removeEventListener("resize", schedule);
      view?.removeEventListener("scroll", schedule);
    };
  }, [open]);

  // Keep the highlighted option in view while arrowing through a long list.
  useLayoutEffect(() => {
    list.current?.querySelector('[data-active="true"]')?.scrollIntoView?.({ block: "nearest" });
  }, [active?.value, open]);

  const choose = (option: ComboboxOption | null) => {
    if (option?.disabled) return;
    setChosen(option);
    setTypedValue(null);
    setValue(option ? option.value : null);
    onValueChange?.(option ? option.value : null, option);
    if (typed !== null || option === null) onQueryChange?.("");
    close();
  };

  const openList = (highlight: string | null) => {
    if (control.disabled || readOnly) return;
    setOpen(true);
    setHighlighted(highlight);
  };

  const move = (step: 1 | -1) => {
    const enabled = visible.filter((option) => !option.disabled);
    if (enabled.length === 0) return;
    if (!open) return openList((step === 1 ? enabled[0] : enabled[enabled.length - 1])?.value ?? null);
    const at = enabled.findIndex((option) => option.value === active?.value);
    const next =
      enabled[
        (at === -1 ? (step === 1 ? 0 : enabled.length - 1) : at + step + enabled.length) % enabled.length
      ];
    setHighlighted(next?.value ?? null);
  };

  const change = (event: ChangeEvent<HTMLInputElement>) => {
    setTyped(event.target.value);
    setHighlighted(null);
    setOpen(true);
    onQueryChange?.(event.target.value);
    if (freeText) commitText(event.target.value);
  };

  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        event.preventDefault();
        if (!open && selected && !typed) openList(selected.value);
        else move(event.key === "ArrowDown" ? 1 : -1);
        break;
      }
      case "Enter": {
        if (event.nativeEvent.isComposing) break;
        // Choosing must not also submit the surrounding form.
        if (open && active) {
          event.preventDefault();
          choose(active);
        } else if (open && freeText) {
          event.preventDefault();
          closeAndSettle();
        }
        break;
      }
      case "Escape": {
        // An open list is closed by useDismiss; with the list shut, Escape clears a clearable box.
        if (!open && clearable && value !== null && !readOnly) {
          event.preventDefault();
          choose(null);
        }
        break;
      }
      case "Tab": {
        if (open) closeAndSettle();
        break;
      }
    }
  };

  const blur = (event: FocusEvent<HTMLInputElement>) => {
    onBlur?.(event);
    if (!root.current?.contains(event.relatedTarget as Node | null)) closeAndSettle();
  };

  // The wrapped label is a visual layer over the real input, which keeps the name, the value, focus and the keyboard. It is
  // shown only at rest: while the list is open or the text is being edited, the input is the single editable line.
  const wrapped = wrapValue && !open && typed === null && selectedLabel !== "";
  // The face belongs to the chosen label: it goes while the box shows typed text instead.
  const valueLeading = typed === null ? selected?.leading : undefined;
  const showClear = clearable && value !== null && !control.disabled && !readOnly;
  // Only a list that is on screen counts as expanded: an empty or loading popup holds a message, not options.
  const expanded = open && visible.length > 0;
  const status = loading
    ? loadingLabel
    : visible.length === 0
      ? emptyLabel
      : resultsLabel
        ? resultsLabel(visible.length, matching.length)
        : "";

  // The popup as one state of its presence: `open` while it is shown, `closed` while it animates out.
  const renderPopup = (
    { visible, activeValue, selectedValue, loading }: PopupView,
    state: "open" | "closed",
  ) => (
    // Keep the text field focused: a press on the popup must not blur it.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      ref={popupRef}
      className={styles.popup}
      data-state={state}
      inert={state === "closed" || undefined}
      onMouseDown={(event) => event.preventDefault()}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) presence.finish();
      }}
    >
      {visible.length > 0 ? (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label={labelId ? undefined : rest["aria-label"]}
          aria-labelledby={labelId ?? rest["aria-labelledby"]}
          className={styles.list}
        >
          {visible.map((option) => {
            const isActive = option.value === activeValue;
            return (
              // The input owns the keyboard (aria-activedescendant), so options are not focusable or key-handled.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <li
                key={option.value}
                id={optionId(option)}
                role="option"
                aria-selected={option.value === selectedValue}
                aria-disabled={option.disabled || undefined}
                data-active={isActive}
                className={styles.option}
                onClick={() => choose(option)}
                onPointerMove={() => {
                  if (!option.disabled && !isActive) setHighlighted(option.value);
                }}
              >
                {option.leading ? (
                  <span className={styles.optionLeading} aria-hidden="true">
                    {option.leading}
                  </span>
                ) : null}
                <span className={styles.optionText}>
                  <span className={styles.optionLabel}>{option.label}</span>
                  {option.description ? (
                    <span className={styles.optionDescription}>{option.description}</span>
                  ) : null}
                </span>
                {option.value === selectedValue ? <CheckIcon className={styles.check} size="sm" /> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {loading || visible.length === 0 ? (
        <p className={styles.message} aria-hidden="true">
          {loading ? <FieldSpinner /> : null}
          <span>{loading ? loadingLabel : emptyLabel}</span>
        </p>
      ) : null}
    </div>
  );

  return (
    <span
      ref={root}
      className={[styles.root, className].filter(Boolean).join(" ")}
      data-placement={placement.side}
      style={
        placement.maxHeight
          ? ({ "--combobox-list-max": `${placement.maxHeight}px` } as CSSProperties)
          : undefined
      }
    >
      <span
        className={[fieldStyles.box, styles.box].join(" ")}
        data-size={size === "md" ? undefined : size}
        data-open={open ? "" : undefined}
        data-invalid={control["aria-invalid"] ? "" : undefined}
        data-disabled={control.disabled ? "" : undefined}
        data-readonly={readOnly ? "" : undefined}
        data-wrapped={wrapped ? "" : undefined}
        style={
          wrapped
            ? ({ "--combobox-value-lines": Math.max(1, Math.floor(maxValueLines)) } as CSSProperties)
            : undefined
        }
      >
        {valueLeading ? (
          // Part of the box for the pointer only: a press acts on the input, which owns focus and the keyboard.
          <span
            className={styles.valueLeading}
            aria-hidden="true"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              input.current?.focus();
              input.current?.click();
            }}
          >
            {valueLeading}
          </span>
        ) : null}
        <input
          autoComplete="off"
          {...rest}
          {...control}
          ref={(node) => {
            input.current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) ref.current = node;
          }}
          id={baseId}
          type="text"
          role="combobox"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={expanded && active ? optionId(active) : undefined}
          aria-required={control.required || control["aria-required"] || undefined}
          aria-busy={loading || undefined}
          required={undefined}
          placeholder={placeholder}
          readOnly={readOnly}
          value={typed ?? selectedLabel}
          className={[fieldStyles.native, styles.native].join(" ")}
          onChange={change}
          onKeyDown={keyDown}
          onBlur={blur}
          onFocus={(event) => {
            rest.onFocus?.(event);
            // Typing replaces the chosen text instead of extending it.
            event.currentTarget.select();
          }}
          onClick={(event) => {
            rest.onClick?.(event);
            if (!open) {
              openList(selected?.value ?? null);
              if (typed === null) event.currentTarget.select();
            }
          }}
        />
        {wrapped ? (
          <span className={styles.wrappedValue} aria-hidden="true">
            <span className={styles.wrappedText}>{selectedLabel}</span>
          </span>
        ) : null}
        {loading ? <FieldSpinner className={styles.spinner} /> : null}
        {showClear ? (
          <button
            type="button"
            className={styles.button}
            aria-label={clearLabel ?? labels.clear}
            onClick={() => {
              choose(null);
              input.current?.focus();
            }}
          >
            <CloseIcon size="sm" />
          </button>
        ) : null}
        <button
          type="button"
          tabIndex={-1}
          className={styles.button}
          aria-label={toggleLabel ?? labels.showOptions}
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          disabled={control.disabled || readOnly}
          onClick={() => {
            if (open) closeAndSettle();
            else openList(selected?.value ?? null);
            input.current?.focus();
          }}
        >
          <ChevronDownIcon className={styles.chevron} size="md" />
        </button>
      </span>
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
      <VisuallyHidden role="status">{open ? status : ""}</VisuallyHidden>
      {open
        ? renderPopup(view, "open")
        : presence.phase === "closed" && leaving
          ? renderPopup(leaving, "closed")
          : null}
    </span>
  );
}
