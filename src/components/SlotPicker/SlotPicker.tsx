"use client";

import { useId, useRef, useState, type HTMLAttributes, type Ref } from "react";
import { useControllableState } from "../FormField/useControllableState";
import { useFormChangeEvents } from "../FormField/useFormChangeEvents";
import { useFormReset } from "../FormField/useFormReset";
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
   * else the first day with a free slot, else the first day.
   */
  day?: string;
  /** Initial key of the shown day when `day` is not given. */
  defaultDay?: string;
  /** Called with the key of the day the user chooses. Choosing a day never changes the chosen slot: clear it here if the app wants to. */
  onDayChange?: (day: string) => void;
  /**
   * Names the time zone the slots are shown in ("Times in Lisbon (WET)"). Shown as a caption right above the slots and
   * linked to them with `aria-describedby`. The app writes it: the component has no copy of its own.
   */
  timezoneLabel?: string;
  /** Shown instead of the slots when the shown day has none. */
  emptyDayLabel: string;
  /** Shown instead of the whole picker when `days` is empty. */
  noSlotsLabel: string;
  /** Disables every day and slot. Default `false`. */
  disabled?: boolean;
  /** Submits the chosen slot key with the form as `name=key` (nothing is submitted while none is chosen). */
  name?: string;
  /** Ref to the root element. */
  ref?: Ref<HTMLDivElement>;
};

/**
 * Pick a day, then one of that day's time slots, as two WAI-ARIA radio groups with roving arrow keys: a scrollable row of
 * days and a grid of the chosen day's slots. The app computes the days and slots and passes every label already formatted
 * (for the visitor's time zone); the component only renders and selects. `timezoneLabel` states the zone next to the slots,
 * and `name` submits the chosen slot key with a plain form.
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
  noSlotsLabel,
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
  const [value, setValue] = useControllableState(valueProp, defaultValue, onValueChange);
  const [dayState, setDay] = useControllableState(dayProp, defaultDay, onDayChange);
  // A day change the user made animates the slots in; the first paint and a day set by the parent do not.
  const [entering, setEntering] = useState(false);

  const fallbackDay =
    days.find((d) => d.slots.some((slot) => slot.key === value))?.key ??
    days.find((d) => d.slots.some((slot) => !slot.disabled))?.key ??
    days[0]?.key ??
    "";
  const activeKey = days.some((d) => d.key === dayState) ? dayState : fallbackDay;
  const active = days.find((d) => d.key === activeKey);
  const slots = active?.slots ?? [];

  const announce = useFormChangeEvents(value, () => field.current ?? root.current);
  const chooseSlot = (next: string) => {
    announce(next);
    setValue(next);
  };
  const chooseDay = (next: string) => {
    setEntering(true);
    setDay(next);
  };
  useFormReset(root, () => {
    setEntering(false);
    setDay(defaultDay);
    setValue(defaultValue);
  });

  const dayItems = days.map((d) => ({ value: d.key, disabled }));
  const slotItems = slots.map((slot) => ({ value: slot.key, disabled: disabled || slot.disabled }));
  const dayKeys = useRadioKeys(dayItems, activeKey, chooseDay);
  const slotKeys = useRadioKeys(slotItems, value, chooseSlot);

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
    >
      {days.length === 0 ? (
        <p className={styles.empty} role="status">
          {noSlotsLabel}
        </p>
      ) : (
        <>
          {/* The groups are not focusable by design (APG): the chosen radio is, and key events bubble up from it. */}
          {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus */}
          <div
            role="radiogroup"
            aria-label={daysLabel}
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
          {slots.length === 0 ? (
            <p className={styles.empty} role="status">
              {emptyDayLabel}
            </p>
          ) : (
            // eslint-disable-next-line jsx-a11y/interactive-supports-focus
            <div
              key={activeKey}
              role="radiogroup"
              aria-label={slotsLabel}
              aria-describedby={timezoneLabel ? zoneId : undefined}
              aria-disabled={disabled || undefined}
              className={styles.slots}
              data-entering={entering ? "" : undefined}
              onKeyDown={slotKeys.onKeyDown}
            >
              {slots.map((slot, index) => (
                <button
                  key={slot.key}
                  type="button"
                  role="radio"
                  aria-checked={slot.key === value}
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
      {name && value ? <input ref={field} type="hidden" name={name} value={value} /> : null}
    </div>
  );
}
