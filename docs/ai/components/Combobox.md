# Combobox

> A searchable single-select dropdown input with async options, following the APG combobox pattern.

- Status: beta
- Category: Forms
- Import: `import { Combobox } from "@lufia/design-system/components/Combobox"`
- Also from: `@lufia/design-system`
- Source: [src/components/Combobox](https://github.com/luizgabriellf/lufia-design-system/blob/main/src/components/Combobox)
- Storybook: [docs](https://luizgabriellf.github.io/lufia-design-system/?path=/docs/components-forms-combobox--docs)

## Purpose

A searchable single select. The person types to narrow a list and picks one option. Options can arrive asynchronously, and
the empty and loading states are part of the component.

## When to use

- A list too long to scan (more than about fifteen options), or one where people know what they are looking for.
- Data that is loaded as the person types.

## When not to use

- A short list: use `Select` (native, with the platform's picker on phones) or `RadioGroup`.
- A plain text field: use `TextInput`. Without `freeText` the box only accepts a listed option.
- Several choices at once: this is a single select.
- A search that opens a results page: use `SearchInput`.

## API

### `Combobox`

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `name` | `string` | no |  | Submitted with the form as `name=value` (empty when nothing is chosen). The visible text is not submitted. |
| `options` | `readonly ComboboxOption[]` | yes |  | The options to offer. For async data, replace them as results arrive and set `filter={false}`. |
| `value` | `string \| null` | no |  | Chosen option value, or `null` for none. Controlled. |
| `defaultValue` | `string \| null` | no | `null` | Initial value when `value` is not given. |
| `onValueChange` | `(value: string \| null, option: ComboboxOption \| null) => void` | no |  | Called when the chosen value changes, with the option's `value` and the option itself, or `null` and `null` when the choice is cleared. With `freeText` it receives the typed text and `null` as the option. |
| `onQueryChange` | `(query: string) => void` | no |  | Called on every keystroke with the typed text, and with `""` once the box is cleared. Use it to load options. |
| `filter` | `false \| ((option: ComboboxOption, query: string) => boolean)` | no |  | How typed text narrows the list. Default: the label contains the text, ignoring case and diacritics. Pass a function to match your own way, or `false` to show `options` as given (the server already filtered them). |
| `loading` | `boolean` | no | `false` | Options are being loaded. Shows a ring and `loadingLabel`, and sets `aria-busy`. |
| `loadingLabel` | `ReactNode` | yes |  | Shown, and announced, while `loading`. |
| `emptyLabel` | `ReactNode` | yes |  | Shown, and announced, when nothing matches. |
| `resultsLabel` | `(count: number, total: number) => string` | no |  | Announced when the list changes ("3 results"). Gets the number of options shown and, as `total`, the number that matched before `maxResults` cut the list ("20 of 134 results"). Optional; the empty and loading texts are always announced. |
| `maxResults` | `number` | no |  | Show at most this many matching options, in their order in `options`, for a long local list (typing narrows it). Applied after `filter`. Default: no limit. |
| `valueLabel` | `string` | no |  | Label of the chosen option when it is not in `options` (a value set before the options loaded). |
| `freeText` | `boolean` | no | `false` | Lets the person submit text that is not an option. The value then is the typed text, trimmed (`null` when empty, also for whitespace only) and `onValueChange` reports it with `null` as the option; it follows every keystroke, so a button that waits on the value does not stay stuck. Enter, Tab, Escape, the toggle button and blur settle the text. Enter with nothing highlighted keeps the text, closes the list and does not submit the form, and the first match is not highlighted on its own. Typed text never resolves to an option, even when it equals an option's `value`, and it wins over `valueLabel`. Choosing an option sets that option's `value`; a `value` set by the parent resolves to its option. |
| `wrapValue` | `boolean` | no | `false` | Lets the chosen label wrap onto up to `maxValueLines` lines while the list is closed, instead of being cut with an ellipsis, so a long label stays readable on a narrow screen. The box grows with it; the clear and toggle buttons stay level with the first line. Opening the list or typing returns the box to a single editable line. Default: off. |
| `maxValueLines` | `number` | no | `2` | The most lines the wrapped label may take (`wrapValue`); a longer label is cut with an ellipsis. Default: 2. |
| `clearable` | `boolean` | no | `false` | Shows a clear button while something is chosen. Escape clears too, when the list is closed. |
| `clearLabel` | `string` | no |  | Accessible name of the clear button. Aria-only. Defaults to the provider's `labels.clear`. |
| `toggleLabel` | `string` | no |  | Accessible name of the button that opens the list. Aria-only. Defaults to the provider's `labels.showOptions`. |
| `requiredMessage` | `string` | no |  | Message the browser shows when a `required` combobox is submitted with nothing chosen. Defaults to the browser's own "please fill out this field" in the person's language. |
| `invalid` | `boolean` | no |  | Marks the control invalid without a `FormField`. |
| `size` | `"sm" \| "md"` | no | `"md"` | `sm` is the compact control for toolbars and filter rows, with the metrics of `TextInput size="sm"` and `Select size="sm"`: a 2rem box with the small font size. On touch screens and phone widths it grows to the touch target, like `Button`. Give it an `aria-label` or a visually hidden label. Default `md`. |
| `className` | `string` | no |  | Goes on the root element. |
| `ref` | `Ref<HTMLInputElement>` | no |  | Ref to the text input. |

Other native element attributes pass through to the root element.

## Types

- `ComboboxOption`: `{ value: string; label: string; description?: string | undefined; leading?: ReactNode; disabled?: boolean | undefined; }`

## Example

```tsx
import { FormField } from "@lufia/design-system/components/FormField";
import { Combobox } from "@lufia/design-system/components/Combobox";

<FormField label="City" error={errors.city}>
  <Combobox
    name="city"
    options={cities}
    placeholder="Search for a city"
    emptyLabel="No city matches that search."
    loadingLabel="Loading cities…"
    onValueChange={(value) => setCity(value)}
  />
</FormField>;
```

## Accessibility

Follows the WAI-ARIA Authoring Practices pattern: [Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/).

Keyboard:

| Key | Action |
| --- | --- |
| Typing | Opens the list and narrows it by the text. The first enabled match is highlighted. |
| Down arrow | Closed: opens on the chosen option, or the first. Open: next enabled option, wrapping. |
| Up arrow | Closed: opens on the chosen option, or the last. Open: previous enabled option, wrapping. |
| Enter | Chooses the highlighted option, closes the list and does not submit the form. With none, native. |
| Escape | Open: closes the list and restores the chosen text. Closed and `clearable`: clears the choice. |
| Tab | Closes the list without choosing; focus moves on. |
| Home / End | Move the caret in the text, as in any text field. |
| Click an option | Chooses it. Focus stays in the input. A disabled option ignores the click. |
| Click the box | Opens the list and selects the text, so typing replaces it. |

- Option ids come from their `value` and do not change between renders, so assistive technology keeps its place when the list updates.
- A visually hidden status region announces the empty and loading texts, and the result count when you pass `resultsLabel`.
- A list that is empty or loading is not "expanded": there is nothing to point `aria-controls` at, so the message lives in the status region only.
- The `leading` face of an option is `aria-hidden`: the option's name is its label and description, as without one.
- The highlighted option is shown with a fill and a bar on its start edge, and in forced-colors with the system highlight.
- A `required` combobox is invalid until an option is chosen, whatever text is typed: the browser refuses to submit, focuses the box and shows its own message (or `requiredMessage`). It also carries `aria-required`.
- A form `reset` returns it to `defaultValue`.
- It opens upward when there is little room below the box. Room is measured against the viewport and every ancestor that clips vertically (a scrollable dialog body, a table cell), taking the room they all leave, and the list is shortened to the room that is left, never taller than that room (down to one option row); when neither side has about six rem, it opens on the side with more room. Room is taken from the visual viewport, so an on-screen keyboard that shrinks the visible area is accounted for (not while the page is pinch-zoomed). The measure is repeated, once per frame, while the page or any container scrolls and when the window or the visual viewport is resized or scrolled; scrolling does not close the list. The list is placed inside the field and is not portaled, so a clipping parent still bounds it. A portaled list is planned as a follow-up.
- Given an `id`, the input keeps it, the list is `<id>-listbox` and each option is `<id>-option-<encoded value>`: any character of the value outside `A-Za-z0-9-` is written as `_<hex code point>_`.

## Motion

Its stylesheet has no `prefers-reduced-motion` branch of its own; any motion comes from the motion tokens, which collapse under reduced motion.

## Tokens

Reads these semantic tokens: `--lufia-border-width-thick`, `--lufia-border-width-thin`, `--lufia-color-accent-default`, `--lufia-color-accent-subtle`, `--lufia-color-bg-surface-raised`, `--lufia-color-bg-surface-solid`, `--lufia-color-border-strong`, `--lufia-color-focus-ring`, `--lufia-color-text-accent`, `--lufia-color-text-default`, `--lufia-color-text-muted`, `--lufia-control-height`, `--lufia-control-height-sm`, `--lufia-font-line-height-normal`, `--lufia-font-line-height-tight`, `--lufia-font-size-md`, `--lufia-font-size-sm`, `--lufia-font-size-xs`, `--lufia-font-weight-semibold`, `--lufia-motion-distance-nudge`, `--lufia-motion-duration-exit`, `--lufia-motion-duration-fast`, `--lufia-motion-duration-instant`, `--lufia-motion-easing-in`, `--lufia-motion-easing-out`, `--lufia-motion-scale-press`, `--lufia-motion-scale-press-subtle`, `--lufia-opacity-disabled`, `--lufia-radius-control`, `--lufia-radius-full`, `--lufia-radius-md`, `--lufia-shadow-md`, `--lufia-space-1`, `--lufia-space-2`, `--lufia-space-3`, `--lufia-space-4`, `--lufia-target-touch`, `--lufia-z-dropdown`.

## Content guidelines

Labels are the thing being chosen ("City", "Assignee"), the placeholder says how ("Search for a city"). The empty text says
what to do next ("No city matches that search. Try another name."), and the loading text names what loads. Keep option labels
short and put the secondary detail (country, e-mail, code) in the description. Do not include the description in what must be
unique to tell options apart.

## Stories

- `components-forms-combobox--default`
- `components-forms-combobox--small`
- `components-forms-combobox--open`
- `components-forms-combobox--with-value`
- `components-forms-combobox--with-hint`
- `components-forms-combobox--required`
- `components-forms-combobox--invalid`
- `components-forms-combobox--disabled`
- `components-forms-combobox--read-only`
- `components-forms-combobox--clearable`
- `components-forms-combobox--free-text`
- `components-forms-combobox--empty`
- `components-forms-combobox--loading`
- `components-forms-combobox--async-options`
- `components-forms-combobox--long-options`
- `components-forms-combobox--many-options`
- `components-forms-combobox--capped-results`
- `components-forms-combobox--inside-dialog`
- `components-forms-combobox--inside-clipping-box`
- `components-forms-combobox--wrapped-value`
- `components-forms-combobox--wrapped-value-phone-320`
- `components-forms-combobox--phone-320`
- `components-forms-combobox--right-to-left`
- `components-forms-combobox--with-leading`
- `components-forms-combobox--with-leading-closed`
- `components-forms-combobox--with-leading-phone-320`
- `components-forms-combobox--all-themes`
