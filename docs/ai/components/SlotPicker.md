# SlotPicker

> Pick a day, then one of its time slots, from days and slots the app has already computed and formatted.

- Status: beta
- Category: Forms
- Import: `import { SlotPicker } from "@lufia/design-system/components/SlotPicker"`
- Also from: `@lufia/design-system`
- Source: [src/components/SlotPicker](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/SlotPicker)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-forms-slotpicker--docs)

## Purpose

Pick a day, then one of that day's time slots. A scrollable row of day buttons sits above a grid of the chosen day's slots,
with a caption that names the time zone. The app computes the days and slots and formats every label; the component only
renders and selects, and does no date, time or time zone math.

## When to use

- A visitor books a time: choose a day, then one of its free slots.

## When not to use

- Choosing a date or a time as free input: use `DateField`.
- A few unrelated choices: use `RadioGroup` or `SegmentedToggle`.
- A month calendar or a date range: there is no calendar component yet.

## API

### `SlotPicker`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `days` | `readonly SlotPickerDay[]` | yes |  | The days on offer, in order. The component renders and selects; it does no date, time or time zone math. |
| `daysLabel` | `string` | yes |  | Accessible name of the row of days ("Choose a day"). |
| `slotsLabel` | `string` | yes |  | Accessible name of the group of slots ("Available times"). |
| `value` | `string` | no |  | Controlled key of the chosen slot. `""` means nothing chosen. |
| `defaultValue` | `string` | no | `""` | Initial key of the chosen slot when `value` is not given. Default `""`; a form reset restores it. |
| `onValueChange` | `(value: string) => void` | no |  | Called with the key of the slot the user chooses (a click or an arrow key), controlled or not. A form reset calls it with `defaultValue`. |
| `day` | `string` | no |  | Controlled key of the shown day. When it is not a key in `days` (or not given), the day of the chosen slot is shown, else the first day with a free slot, else the first day. Without `day`, the shown day stays put while it is in `days`, even when a re-fetch takes its free slots, until the user chooses another. |
| `defaultDay` | `string` | no | `""` | Initial key of the shown day when `day` is not given. |
| `onDayChange` | `(day: string) => void` | no |  | Called with the key of the day the user chooses (and by a form reset, with `defaultDay`, only when that is a day in `days` and not the shown one). Choosing a day never changes the chosen slot: clear it here if the app wants to. |
| `timezoneLabel` | `string` | no |  | Names the time zone the slots are shown in ("Times in Lisbon (WET)"). Shown as a caption right above the slots and linked to them with `aria-describedby`. The app writes it: the component has no copy of its own. |
| `emptyDayLabel` | `string` | yes |  | Shown, in place of the slot grid, when the shown day has no slots (a day with every slot taken still shows its slots). |
| `noDaysLabel` | `string` | yes |  | Shown, in place of the whole picker, when `days` is empty (nothing to book at all). |
| `hint` | `ReactNode` | no |  | Help text under the picker, linked to the slots with `aria-describedby`. |
| `error` | `ReactNode` | no |  | Error message under the picker. Marks the slots invalid (`aria-invalid`) and is linked with `aria-describedby`; it takes precedence over the message of a refused required submission. |
| `required` | `boolean` | no |  | Makes a form refuse to submit while no enabled slot is chosen, unless the picker is disabled, and sets `aria-required` on the slots. There is no visible label to carry a required glyph, so mark the field in the surrounding form. Default `false`. |
| `requiredMessage` | `string` | no |  | Shown when a required picker is submitted with nothing chosen. Defaults to the browser's own message. |
| `disabled` | `boolean` | no |  | Disables every day and slot. Default `false`. |
| `name` | `string` | no |  | Submits the chosen slot key with the form as `name=key`. Nothing is submitted while no slot is chosen, or when the chosen key is not an enabled slot of `days` any more (a re-fetch dropped or took it). |
| `ref` | `Ref<HTMLDivElement>` | no |  | Ref to the root element. |

Other native element attributes pass through to the root element.

## Types

- `SlotPickerDay`: `{ key: string; label: string; slots: readonly SlotPickerSlot[]; }`
- `SlotPickerSlot`: `{ key: string; label: string; disabled?: boolean | undefined; }`

## Example

```tsx
import { SlotPicker } from "@lufia/design-system/components/SlotPicker";

<SlotPicker
  days={[
    {
      key: "2030-03-11",
      label: "Mon 11",
      slots: [
        { key: "2030-03-11T09:00", label: "09:00" },
        { key: "2030-03-11T09:30", label: "09:30", disabled: true },
      ],
    },
    { key: "2030-03-12", label: "Tue 12", slots: [] },
  ]}
  daysLabel="Choose a day"
  slotsLabel="Available times"
  timezoneLabel="Times shown in your time zone"
  emptyDayLabel="No times are free on this day."
  noDaysLabel="There are no times to book right now."
  value={slot}
  onValueChange={setSlot}
/>;
```

## Accessibility

Follows the WAI-ARIA Authoring Practices pattern: [Radio group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/).

Keyboard:

| Key | Action |
| --- | --- |
| Tab / Shift+Tab | Enters a group at its chosen item (the first enabled one when none is); leaves it. |
| Right / Down arrow | Moves to the next enabled day or slot and chooses it. Wraps. Left and Right swap in RTL. |
| Left / Up arrow | Moves to the previous enabled day or slot and chooses it. Wraps. |
| Space / click | Chooses the focused day or slot. |

- The chosen item has `aria-checked="true"`. A taken slot is a disabled radio: assistive technology announces it as unavailable and the arrow keys skip it. It is also struck through, so the state is not only a lower opacity.
- `timezoneLabel` is visible text above the slots and the slot group's description, so it is read with the group.
- The empty-day and no-days messages are written into one `role="status"` region that stays mounted, so they are announced when the text changes.
- The dot on the day that holds the chosen slot is decorative; assistive technology finds the choice by opening that day.
- Days and slots are at least `--lufia-target-touch` tall; days are at least that wide. Focus is a visible ring; under `forced-colors` the chosen item gets a `Highlight` fill, and the focus outline stays.
- The slots of a day the user just chose rise in (opacity and a small `transform`, `--lufia-motion-duration-enter`). Nothing animates on first paint or for a day set by the parent, and the animation is removed under `prefers-reduced-motion`.

## Motion

Its stylesheet has a `prefers-reduced-motion` branch.

## Tokens

Reads these semantic tokens: `--lufia-border-width-thick`, `--lufia-border-width-thin`, `--lufia-color-accent-border`, `--lufia-color-accent-subtle`, `--lufia-color-bg-surface`, `--lufia-color-border-strong`, `--lufia-color-focus-ring`, `--lufia-color-text-accent`, `--lufia-color-text-default`, `--lufia-color-text-muted`, `--lufia-font-line-height-tight`, `--lufia-font-size-sm`, `--lufia-font-weight-semibold`, `--lufia-motion-distance-nudge`, `--lufia-motion-duration-enter`, `--lufia-motion-duration-instant`, `--lufia-motion-easing-out`, `--lufia-motion-scale-press-subtle`, `--lufia-opacity-disabled`, `--lufia-radius-control`, `--lufia-space-1`, `--lufia-space-2`, `--lufia-space-3`, `--lufia-space-4`, `--lufia-target-touch`.

## Content guidelines

Day labels are short and parallel ("Mon 11"). Slot labels are the time only ("09:00"), in the visitor's time zone, formatted by
the app. Say the zone once in `timezoneLabel` ("Times shown in Lisbon (WET)") rather than on every slot. Write the empty
label as what to do next ("No times are free on this day. Try another day.").

## Stories

- `components-forms-slotpicker--default`
- `components-forms-slotpicker--preselected`
- `components-forms-slotpicker--empty-day`
- `components-forms-slotpicker--taken-slots`
- `components-forms-slotpicker--nothing-to-book`
- `components-forms-slotpicker--disabled`
- `components-forms-slotpicker--controlled`
- `components-forms-slotpicker--inside-form`
- `components-forms-slotpicker--phone-320`
- `components-forms-slotpicker--full-bleed`
- `components-forms-slotpicker--required-with-hint`
- `components-forms-slotpicker--right-to-left`
- `components-forms-slotpicker--all-themes`
