"use client";

import { useId, useRef, useState, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { FieldError, FieldHint } from "../FormField/FieldMessages";
import { useControllableState } from "../FormField/useControllableState";
import { useFormChangeEvents } from "../FormField/useFormChangeEvents";
import { useFormReset } from "../FormField/useFormReset";
import { useSubmitIntent } from "../FormField/useSubmitIntent";
import { useRadioKeys } from "../RadioGroup/useRadioKeys";
import styles from "./SlotPicker.module.css";

export type SlotPickerSlot = {
  /** Unique key of the slot across all days. It is the value reported and submitted. */
  key: string;
  /** The time as the person should read it, already formatted (and converted to their time zone) by the app. */
  label: string;
  /** Marks the slot as taken or unavailable: it is shown, announced as unavailable and cannot be chosen. */
  disabled?: boolean;
};

export type SlotPickerDay = {
  /** Unique key of the day. */
  key: string;
  /** The day as the person should read it ("Mon 12"), already formatted by the app. */
  label: string;
  /** The slots of this day, in display order. An empty list shows `emptyDayLabel`. */
  slots: readonly SlotPickerSlot[];
};

export type SlotPickerProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "onChange" | "defaultValue" | "children"
> & {
  /** The days on offer, in order. The component renders and selects; it does no date, time or time zone math. */
  days: readonly SlotPickerDay[];
  /** Accessible name of the row of days ("Choose a day"). */
  daysLabel: string;
  /** Accessible name of the group of slots ("Available times"). */
  slotsLabel: string;
  /** Controlled key of the chosen slot. `""` means nothing chosen. */
  value?: string;
  /** Initial key of the chosen slot when `value` is not given. Default `""`; a form reset restores it. */
  defaultValue?: string;
  /** Called with the key of the slot the user chooses (a click or an arrow key), controlled or not. A form reset calls it with `defaultValue`. */
  onValueChange?: (value: string) => void;
  /**
   * Controlled key of the shown day. When it is not a key in `days` (or not given), the day of the chosen slot is shown,
   * else the first day with a free slot, else the first day. Without `day`, the shown day stays put while it is in `days`,
   * even when a re-fetch takes its free slots, until the user chooses another.
   */
  day?: string;
  /** Initial key of the shown day when `day` is not given. */
  defaultDay?: string;
  /**
   * Called with the key of the day the user chooses (and by a form reset, with `defaultDay`, only when that is a day in
   * `days` and not the shown one). Choosing a day never changes the chosen slot: clear it here if the app wants to.
   */
  onDayChange?: (day: string) => void;
  /**
   * Names the time zone the slots are shown in ("Times in Lisbon (WET)"). Shown as a caption right above the slots and
   * linked to them with `aria-describedby`. The app writes it: the component has no copy of its own.
   */
  timezoneLabel?: string;
  /** Shown, in place of the slot grid, when the shown day has no slots (a day with every slot taken still shows its slots). */
  emptyDayLabel: string;
  /** Shown, in place of the whole picker, when `days` is empty (nothing to book at all). */
  noDaysLabel: string;
  /** Help text under the picker, linked to the slots with `aria-describedby`. */
  hint?: ReactNode;
  /** Error message under the picker. Marks the slots invalid (`aria-invalid`) and is linked with `aria-describedby`; it takes precedence over the message of a refused required submission. */
  error?: ReactNode;
  /**
   * Makes a form refuse to submit while no enabled slot is chosen, unless the picker is disabled, and sets `aria-required`
   * on the slots. There is no visible label to carry a required glyph, so mark the field in the surrounding form. Default `false`.
   */
  required?: boolean;
  /** Shown when a required picker is submitted with nothing chosen. Defaults to the browser's own message. */
  requiredMessage?: string;
  /** Disables every day and slot. Default `false`. */
  disabled?: boolean;
  /**
   * Submits the chosen slot key with the form as `name=key`. Nothing is submitted while no slot is chosen, or when the
   * chosen key is not an enabled slot of `days` any more (a re-fetch dropped or took it).
   */
  name?: string;
  /** Ref to the root element. */
  ref?: Ref<HTMLDivElement>;
};

/**
 * Pick a day, then one of that day's time slots, as two WAI-ARIA radio groups with roving arrow keys: a scrollable row of
 * days and a grid of the chosen day's slots. The app computes the days and slots and passes every label already formatted
 * (for the visitor's time zone); the component only renders and selects. `timezoneLabel` states the zone next to the slots,
 * and `name` submits the chosen slot key with a plain form. The day that holds the chosen slot carries
 * `data-has-value` and a dot, so the choice stays visible while another day is browsed.
 *
 * When the user chooses a slot (a click or an arrow key), a bubbling `input` and then `change` Event is dispatched from the
 * hidden input (from the root when there is no `name`), so a native `addEventListener("change")` on the form, or a React
 * `onInput`, sees it as it would a native radio. A React `onChange` on the form does not: React ignores hidden inputs there.
 * A `value` set by the parent, a form reset and choosing the slot already chosen dispatch nothing.
 */
export function SlotPicker({
  days,
  daysLabel,
  slotsLabel,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  day: dayProp,
  defaultDay = "",
  onDayChange,
  timezoneLabel,
  emptyDayLabel,
  noDaysLabel,
  hint,
  error,
  required,
  requiredMessage,
  disabled,
  name,
  className,
  id,
  ref,
  ...rest
}: SlotPickerProps) {
  const generated = useId();
  const baseId = id ?? `slotpicker-${generated.replace(/:/g, "")}`;
  const zoneId = `${baseId}-zone`;
  const root = useRef<HTMLDivElement | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const slotsGroup = useRef<HTMLDivElement>(null);
  const [value, setValue] = useControllableState(valueProp, defaultValue, onValueChange);
  const [dayInner, setDayInner] = useState(defaultDay);
  // The slot the user picked and the day that just got shown by the user: only that change animates.
  const [picked, setPicked] = useState("");
  const [missing, setMissing] = useState<{ message: string; count: number } | null>(null);

  const fallbackDay =
    days.find((d) => d.slots.some((slot) => slot.key === value))?.key ??
    days.find((d) => d.slots.some((slot) => !slot.disabled))?.key ??
    days[0]?.key ??
    "";
  const dayState = dayProp !== undefined ? dayProp : dayInner;
  const activeKey = days.some((d) => d.key === dayState) ? dayState : fallbackDay;
  const active = days.find((d) => d.key === activeKey);
  const slots = active?.slots ?? [];
  // An uncontrolled picker keeps the day it shows, so a re-fetch cannot move it under the person.
  if (dayProp === undefined && activeKey !== "" && dayInner !== activeKey) setDayInner(activeKey);
  if (picked && picked !== activeKey) setPicked("");

  // Only an enabled slot that is still on offer is submitted and counts for `required`.
  const submittable = days.some((d) => d.slots.some((slot) => slot.key === value && !slot.disabled))
    ? value
    : "";
  // The chosen state follows what the form would submit: a chosen slot that was taken since is not shown as chosen.
  const holdsValue = (d: SlotPickerDay) =>
    submittable !== "" && d.slots.some((slot) => slot.key === submittable);

  const shownError = error ?? (missing && !submittable ? missing.message : null);
  const hintId = hint ? `${baseId}-hint` : undefined;
  const errorId = shownError ? `${baseId}-error` : undefined;
  const describedBy =
    [timezoneLabel ? zoneId : undefined, hintId, errorId].filter(Boolean).join(" ") || undefined;
  const statusText = days.length === 0 ? noDaysLabel : slots.length === 0 ? emptyDayLabel : "";

  const announce = useFormChangeEvents(value, () => field.current ?? root.current);
  const submitting = useSubmitIntent(root);
  const chooseSlot = (next: string) => {
    setMissing(null);
    announce(next);
    setValue(next);
  };
  const chooseDay = (next: string) => {
    if (next === activeKey) return;
    setPicked(next);
    setDayInner(next);
    onDayChange?.(next);
  };
  useFormReset(root, () => {
    setMissing(null);
    setPicked("");
    // A reset goes back to `defaultDay` only when it is a real day; it never reports a non-key.
    if (days.some((d) => d.key === defaultDay)) {
      if (defaultDay !== activeKey) onDayChange?.(defaultDay);
      setDayInner(defaultDay);
    } else {
      setDayInner("");
    }
    setValue(defaultValue);
  });

  const dayItems = days.map((d) => ({ value: d.key, disabled }));
  const slotItems = slots.map((slot) => ({ value: slot.key, disabled: disabled || slot.disabled }));
  const dayKeys = useRadioKeys(dayItems, activeKey, chooseDay);
  const slotKeys = useRadioKeys(slotItems, submittable, chooseSlot);

  return (
    <div
      {...rest}
      ref={(node) => {
        root.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      id={baseId}
      className={[styles.root, className].filter(Boolean).join(" ")}
      data-disabled={disabled ? "" : undefined}
      data-empty={days.length === 0 ? "" : undefined}
      data-invalid={shownError ? "" : undefined}
    >
      {days.length === 0 ? null : (
        <>
          {/* The groups are not focusable by design (APG): the chosen radio is, and key events bubble up from it. */}
          {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus */}
          <div
            role="radiogroup"
            aria-label={daysLabel}
            aria-describedby={slots.length === 0 ? describedBy : undefined}
            aria-disabled={disabled || undefined}
            className={styles.days}
            onKeyDown={dayKeys.onKeyDown}
          >
            {days.map((d, index) => (
              <button
                key={d.key}
                type="button"
                role="radio"
                aria-checked={d.key === activeKey}
                data-has-value={holdsValue(d) ? "" : undefined}
                data-radio-index={index}
                disabled={disabled}
                tabIndex={d.key === dayKeys.tabbable ? 0 : -1}
                className={styles.day}
                onClick={() => chooseDay(d.key)}
              >
                {d.label}
              </button>
            ))}
          </div>
          {timezoneLabel ? (
            <p id={zoneId} className={styles.zone}>
              {timezoneLabel}
            </p>
          ) : null}
          {slots.length === 0 ? null : (
            // eslint-disable-next-line jsx-a11y/interactive-supports-focus
            <div
              key={activeKey}
              ref={slotsGroup}
              role="radiogroup"
              aria-label={slotsLabel}
              aria-describedby={describedBy}
              aria-required={required || undefined}
              aria-invalid={shownError ? true : undefined}
              aria-disabled={disabled || undefined}
              className={styles.slots}
              data-entering={picked === activeKey ? "" : undefined}
              onKeyDown={slotKeys.onKeyDown}
            >
              {slots.map((slot, index) => (
                <button
                  key={slot.key}
                  type="button"
                  role="radio"
                  aria-checked={submittable !== "" && slot.key === submittable}
                  data-radio-index={index}
                  disabled={slotItems[index]?.disabled}
                  tabIndex={slot.key === slotKeys.tabbable ? 0 : -1}
                  className={styles.slot}
                  onClick={() => chooseSlot(slot.key)}
                >
                  {slot.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {/* Always mounted, so a change of its text is announced instead of a node arriving with its text. */}
      <div role="status" className={styles.status}>
        {statusText}
      </div>
      {name && submittable ? <input ref={field} type="hidden" name={name} value={submittable} /> : null}
      {/*
        Radios are buttons, which the browser never validates. A required picker therefore carries an invisible text input
        that is empty until an enabled slot is chosen: it makes the form refuse to submit and shows the browser's own
        message. It has no name, so it is not submitted, and it is hidden from assistive technology (the slots have aria-required).
      */}
      {required && !disabled ? (
        <input
          className={styles.validity}
          tabIndex={-1}
          aria-hidden="true"
          required
          value={submittable}
          onChange={() => {}}
          onInvalid={(event) => {
            // The browser would point its bubble at an invisible field. Show the message on the picker instead.
            event.preventDefault();
            const mirror = event.currentTarget;
            const message =
              requiredMessage ?? (mirror.validationMessage || "Please select one of these options.");
            setMissing((previous) => ({ message, count: (previous?.count ?? 0) + 1 }));
            // `checkValidity()` fires this too and must stay silent, so focus moves only for a real attempt and only
            // when this is the first invalid control (fieldsets report invalid themselves, so they are skipped).
            const form = mirror.form;
            const first =
              form &&
              Array.from(form.elements).find(
                (el) => !(el instanceof HTMLFieldSetElement) && !(el as HTMLInputElement).validity.valid,
              );
            if (submitting.current && first === mirror) {
              slotsGroup.current?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')?.focus();
            }
          }}
        />
      ) : null}
      {hint || shownError ? (
        <div className={styles.messages}>
          {hint ? <FieldHint id={hintId}>{hint}</FieldHint> : null}
          {shownError ? (
            <FieldError key={missing?.count ?? 0} id={errorId}>
              {shownError}
            </FieldError>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
