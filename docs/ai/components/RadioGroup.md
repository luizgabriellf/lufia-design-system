# RadioGroup

> A set of radios where exactly one choice applies.

- Status: beta
- Category: Forms
- Import: `import { RadioGroup } from "@lufia/design-system/components/RadioGroup"`
- Also from: `@lufia/design-system`
- Source: [src/components/RadioGroup](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/RadioGroup)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-forms-radiogroup--docs)

## Purpose

One choice from a short, visible list. Each option has a label and may have a description. The group has a roving tab stop
and arrow-key navigation.

## When to use

- Two to six mutually exclusive options, where seeing them all helps the decision.

## When not to use

- Seven or more options: use `Select` or `Combobox`.
- On/off: use `Switch` or `Checkbox`.
- A compact two-or-three-way view switch: use `SegmentedToggle`.

## API

### `RadioGroup`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `label` | `ReactNode` | no |  | Names the group, like a `<legend>`. |
| `aria-label` | `string` | no |  | Names the group without a visible legend. |
| `aria-labelledby` | `string` | no |  | Names the group by the id of an element the host already shows, without a visible legend. |
| `options` | `readonly RadioOption[]` | yes |  | The choices, in display order. Each has a unique `value` and a `label`; the user picks exactly one. |
| `hint` | `ReactNode` | no |  | Help text under the group, linked to it with `aria-describedby`. |
| `error` | `ReactNode` | no |  | Error message under the group. Marks the group invalid (`aria-invalid`) and is linked with `aria-describedby`; it takes precedence over the message of a refused required submission. |
| `required` | `boolean` | no |  | Marks the group as required: shows a required glyph beside the label (when there is one), sets `aria-required`, and makes a form refuse to submit while nothing is chosen, unless the group is disabled. Default `false`. |
| `disabled` | `boolean` | no |  | Disables every option; an option can also be disabled on its own with `disabled` on the option. Default `false`. |
| `value` | `string` | no |  | Controlled value. `""` means nothing chosen. |
| `defaultValue` | `string` | no | `""` | Initial value when `value` is not given. Default `""` (nothing chosen); a form reset restores it. |
| `onValueChange` | `(value: string) => void` | no |  | Called with the `value` of the option the user chooses (a click or an arrow key), whether the group is controlled or not. A form reset also calls it, with `defaultValue`. |
| `name` | `string` | no |  | Submitted with the form as `name=value`. |
| `orientation` | `"vertical" \| "horizontal"` | no | `"vertical"` | `"vertical"` (default) stacks the options; `"horizontal"` wraps them in a row. |
| `variant` | `"default" \| "card"` | no | `"default"` | `"default"` draws the options as plain rows. `"card"` draws each as a bordered, selectable row (a card when it carries `meta` or `content`), with the chosen one outlined in the accent colour. The radio semantics and the keyboard are the same. Defaults to `"default"`. |
| `requiredLabel` | `string` | no |  | Text read after the label when `required`. Aria-only: the visible mark is a glyph. Defaults to the `required` label of `LufiaProvider`. |
| `requiredMessage` | `string` | no |  | Shown when a required group is submitted with nothing chosen. Defaults to the browser's own message. |
| `ref` | `Ref<HTMLDivElement>` | no |  | Ref to the `radiogroup` element. |

Other native element attributes pass through to the root element.

#### Variants

The props are a union of forms; `aria-label` selects the form. Only the props that differ between forms are listed: a prop with the same type and requirement in every form is not repeated.

##### `aria-label: undefined`

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `aria-label` | `undefined` | no |  |
| `aria-labelledby` | `undefined` | no |  |
| `label` | `ReactNode` | yes | Names the group, like a `<legend>`. |

##### `aria-label: string`

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `aria-label` | `string` | yes | Names the group without a visible legend. |
| `aria-labelledby` | `undefined` | no |  |
| `label` | `undefined` | no |  |

##### `aria-label: undefined`

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `aria-label` | `undefined` | no |  |
| `aria-labelledby` | `string` | yes | Names the group by the id of an element the host already shows, without a visible legend. |
| `label` | `undefined` | no |  |

## Types

- `RadioOption`: `{ value: string; label: ReactNode; description?: ReactNode; meta?: ReactNode; content?: ReactNode; disabled?: boolean | undefined; }`

## Example

```tsx
import { RadioGroup } from "@lufia/design-system/components/RadioGroup";

<RadioGroup
  label="Payment method"
  name="payment"
  value={method}
  onValueChange={setMethod}
  options={[
    { value: "card", label: "Card", description: "Charged today." },
    { value: "transfer", label: "Bank transfer" },
  ]}
  error={errors.payment}
/>;
```

## Accessibility

Follows the WAI-ARIA Authoring Practices pattern: [Radio group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/).

Keyboard:

| Key | Action |
| --- | --- |
| Tab / Shift+Tab | Enters the group at the chosen option (the first enabled one if none); leaves it. |
| Down / Right arrow | Moves to the next option and chooses it. Wraps. Skips disabled options. |
| Up / Left arrow | Moves to the previous option and chooses it. Wraps. |
| Space | Chooses the focused option (a click). |

- In right-to-left layouts Left and Right swap.
- `role="radiogroup"` named by the label (plus the hidden required text when `required`), or by `aria-label` / `aria-labelledby`; each option is `role="radio"` with `aria-checked`, named by its label and described by its description.
- Querying (tests and tooling): `getByRole("radiogroup", { name })` finds the group; with a visible label and `required` the name ends with the hidden suffix, so match with a regex such as `/^Payment/`. `getByRole("radio", { name: "Card" })` finds an option and its state is `aria-checked`. An empty required group has `aria-required="true"`; a refused submit focuses the first enabled radio (or the chosen one) and describes the group with the message.
- A required group blocks form submission until an option is chosen, with the browser's own message: an invisible, unsubmitted input mirrors the value for that. A form `reset` returns the group to `defaultValue`.
- The card variant changes the look only: the same roving focus, arrow keys and `radio` semantics. `meta` and `content` join the option's `aria-describedby`.
- Required adds an asterisk, the text `required` for screen readers (the `required` label of `LufiaProvider`, or `requiredLabel`), and `aria-required`.
- The error is in the group's description, with `role="alert"` and `aria-invalid`.

## Motion

Its stylesheet has no `prefers-reduced-motion` branch of its own; any motion comes from the motion tokens, which collapse under reduced motion.

## Tokens

Reads these semantic tokens: `--lufia-border-width-thick`, `--lufia-border-width-thin`, `--lufia-color-accent-default`, `--lufia-color-accent-subtle`, `--lufia-color-bg-field`, `--lufia-color-bg-surface`, `--lufia-color-border-strong`, `--lufia-color-focus-ring`, `--lufia-color-status-danger-fg`, `--lufia-color-text-default`, `--lufia-color-text-muted`, `--lufia-color-text-on-accent`, `--lufia-control-height`, `--lufia-font-line-height-normal`, `--lufia-font-line-height-tight`, `--lufia-font-numeric-tabular`, `--lufia-font-size-md`, `--lufia-font-size-sm`, `--lufia-font-size-xs`, `--lufia-font-weight-semibold`, `--lufia-motion-duration-fast`, `--lufia-motion-duration-instant`, `--lufia-motion-easing-out`, `--lufia-motion-easing-spring`, `--lufia-motion-scale-press`, `--lufia-opacity-disabled`, `--lufia-radius-card`, `--lufia-radius-control`, `--lufia-radius-full`, `--lufia-space-1`, `--lufia-space-2`, `--lufia-space-3`, `--lufia-space-4`, `--lufia-space-6`.

## Content guidelines

The group label is the question or the noun ("Payment method"). Options are parallel, short and sentence case. Describe the
consequence in the description, not the label. Pre-select the safe default when there is one; otherwise leave nothing chosen
and require a choice.

## Stories

- `components-forms-radiogroup--default`
- `components-forms-radiogroup--nothing-chosen`
- `components-forms-radiogroup--with-hint`
- `components-forms-radiogroup--required`
- `components-forms-radiogroup--aria-label`
- `components-forms-radiogroup--aria-labelled-by`
- `components-forms-radiogroup--invalid`
- `components-forms-radiogroup--card-variant`
- `components-forms-radiogroup--card-horizontal`
- `components-forms-radiogroup--card-invalid`
- `components-forms-radiogroup--card-long-text`
- `components-forms-radiogroup--card-phone-320`
- `components-forms-radiogroup--disabled`
- `components-forms-radiogroup--horizontal`
- `components-forms-radiogroup--long-text`
- `components-forms-radiogroup--phone-320`
- `components-forms-radiogroup--right-to-left`
- `components-forms-radiogroup--all-themes`
